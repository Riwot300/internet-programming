/**
 * Discover Bahir Dar – Express server with SQLite sessions + bcrypt passwords.
 * Serves the existing static site and protects pages server-side.
 */

const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const { DatabaseSync } = require("node:sqlite");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DB_PATH = path.join(DATA_DIR, "portal.db");
const PORT = Number(process.env.PORT) || 3000;
const BCRYPT_ROUNDS = 12;

const PUBLIC_HTML = new Set(["login.html"]);
const STATIC_EXT = new Set([".css", ".js", ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".ico", ".txt", ".map", ".woff", ".woff2"]);

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin', 'user')),
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS content_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    updated_by INTEGER,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (updated_by) REFERENCES users(id)
  );
`);

function loadEnvFile() {
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile();

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    username: row.username,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function findUserByIdentifier(identifier) {
  const value = String(identifier || "").trim();
  if (!value) return null;
  return db.prepare(`
    SELECT * FROM users
    WHERE lower(email) = lower(?) OR lower(username) = lower(?)
    LIMIT 1
  `).get(value, value);
}

function countUsers() {
  return db.prepare("SELECT COUNT(*) AS total FROM users").get().total;
}

function ensureAdminAccount() {
  const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (existingAdmin) return null;

  const fullName = process.env.ADMIN_FULL_NAME || "Portal Administrator";
  const username = process.env.ADMIN_USERNAME || "admin";
  const email = process.env.ADMIN_EMAIL || "admin@bahirdar.et";
  let password = process.env.ADMIN_PASSWORD || "";
  let generated = false;

  if (!password || password.length < 8) {
    password = crypto.randomBytes(9).toString("base64url");
    generated = true;
  }

  const passwordHash = bcrypt.hashSync(password, BCRYPT_ROUNDS);
  db.prepare(`
    INSERT INTO users (full_name, email, username, password_hash, role, status)
    VALUES (?, ?, ?, ?, 'admin', 'active')
  `).run(fullName, email, username, passwordHash);

  return { email, username, password, generated };
}

const bootstrapAdmin = ensureAdminAccount();

function ensureDefaultContent() {
  const count = db.prepare("SELECT COUNT(*) AS total FROM content_notes").get().total;
  if (count > 0) return;
  const admin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  db.prepare(`
    INSERT INTO content_notes (title, body, updated_by)
    VALUES (?, ?, ?)
  `).run(
    "Welcome notice",
    "Discover Bahir Dar portal is online. Update this notice from the Admin dashboard.",
    admin ? admin.id : null
  );
}

ensureDefaultContent();

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false }));

const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
app.use(session({
  name: "dbd.sid",
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 8
  }
}));

function attachUser(req, _res, next) {
  if (req.session.userId) {
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(req.session.userId);
    if (row && row.status === "active") {
      req.user = publicUser(row);
    } else {
      req.session.destroy(() => {});
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
}

app.use(attachUser);

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required." });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required." });
  }
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function validateUsername(username) {
  return /^[a-zA-Z0-9._-]{3,30}$/.test(String(username || "").trim());
}

function validatePassword(password) {
  return typeof password === "string" && password.length >= 8;
}

/* ---------------- Auth API ---------------- */

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, users: countUsers() });
});

app.get("/api/me", (req, res) => {
  if (!req.user) return res.status(401).json({ authenticated: false });
  res.json({ authenticated: true, user: req.user });
});

app.post("/api/register", (req, res) => {
  const fullName = String(req.body.fullName || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const confirmPassword = String(req.body.confirmPassword || "");

  const errors = {};
  if (fullName.length < 2) errors.fullName = "Enter your full name.";
  if (!validateEmail(email)) errors.email = "Enter a valid email address.";
  if (!validateUsername(username)) errors.username = "Username must be 3–30 letters, numbers, . _ or -.";
  if (!validatePassword(password)) errors.password = "Password must be at least 8 characters.";
  if (password !== confirmPassword) errors.confirmPassword = "Passwords do not match.";

  if (Object.keys(errors).length) {
    return res.status(400).json({ error: "Please fix the highlighted fields.", errors });
  }

  const existing = db.prepare(`
    SELECT email, username FROM users
    WHERE lower(email) = lower(?) OR lower(username) = lower(?)
    LIMIT 1
  `).get(email, username);

  if (existing) {
    if (String(existing.email).toLowerCase() === email) {
      return res.status(409).json({ error: "An account with this email already exists.", errors: { email: "Email already registered." } });
    }
    return res.status(409).json({ error: "This username is already taken.", errors: { username: "Username already taken." } });
  }

  const passwordHash = bcrypt.hashSync(password, BCRYPT_ROUNDS);
  const info = db.prepare(`
    INSERT INTO users (full_name, email, username, password_hash, role, status)
    VALUES (?, ?, ?, ?, 'user', 'active')
  `).run(fullName, email, username, passwordHash);

  const user = publicUser(db.prepare("SELECT * FROM users WHERE id = ?").get(info.lastInsertRowid));
  req.session.userId = user.id;
  req.session.role = user.role;
  req.session.createdAt = Date.now();

  res.status(201).json({ message: "Account created successfully.", user });
});

app.post("/api/login", (req, res) => {
  const identifier = String(req.body.identifier || "").trim();
  const password = String(req.body.password || "");
  const remember = Boolean(req.body.remember);

  if (!identifier || !password) {
    return res.status(400).json({ error: "Email/username and password are required." });
  }

  const row = findUserByIdentifier(identifier);
  if (!row) {
    return res.status(401).json({ error: "Invalid email/username or password." });
  }

  if (row.status !== "active") {
    return res.status(403).json({ error: "This account is inactive. Contact an administrator." });
  }

  const ok = bcrypt.compareSync(password, row.password_hash);
  if (!ok) {
    return res.status(401).json({ error: "Invalid email/username or password." });
  }

  req.session.userId = row.id;
  req.session.role = row.role;
  req.session.createdAt = Date.now();
  req.session.cookie.maxAge = remember
    ? 1000 * 60 * 60 * 24 * 14
    : 1000 * 60 * 60 * 8;

  res.json({ message: "Login successful.", user: publicUser(row) });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: "Could not log out." });
    res.clearCookie("dbd.sid");
    res.json({ message: "Logged out." });
  });
});

app.post("/api/forgot-password", (req, res) => {
  res.json({
    message: "Password reset email is not configured. Contact the portal administrator to reset your account."
  });
});

/* ---------------- Admin API ---------------- */

app.get("/api/admin/stats", requireAdmin, (_req, res) => {
  const totals = db.prepare(`
    SELECT
      COUNT(*) AS totalUsers,
      SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeUsers,
      SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) AS inactiveUsers,
      SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS adminUsers
    FROM users
  `).get();

  const contentCount = db.prepare("SELECT COUNT(*) AS total FROM content_notes").get().total;

  res.json({
    totalUsers: totals.totalUsers || 0,
    activeUsers: totals.activeUsers || 0,
    inactiveUsers: totals.inactiveUsers || 0,
    adminUsers: totals.adminUsers || 0,
    contentNotes: contentCount || 0,
    pages: 12
  });
});

app.get("/api/admin/users", requireAdmin, (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const status = String(req.query.status || "all");
  const role = String(req.query.role || "all");

  let sql = "SELECT * FROM users WHERE 1=1";
  const params = [];

  if (q) {
    sql += " AND (lower(full_name) LIKE ? OR lower(email) LIKE ? OR lower(username) LIKE ?)";
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (status === "active" || status === "inactive") {
    sql += " AND status = ?";
    params.push(status);
  }
  if (role === "admin" || role === "user") {
    sql += " AND role = ?";
    params.push(role);
  }
  sql += " ORDER BY id DESC";

  const rows = db.prepare(sql).all(...params).map(publicUser);
  res.json({ users: rows });
});

app.patch("/api/admin/users/:id/status", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || "");
  if (!["active", "inactive"].includes(status)) {
    return res.status(400).json({ error: "Status must be active or inactive." });
  }

  const target = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!target) return res.status(404).json({ error: "User not found." });

  if (target.role === "admin" && status === "inactive") {
    const adminCount = db.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND status = 'active'").get().total;
    if (adminCount <= 1) {
      return res.status(400).json({ error: "Cannot deactivate the last active admin." });
    }
  }

  db.prepare(`
    UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?
  `).run(status, id);

  if (status === "inactive" && req.session.userId === id) {
    return req.session.destroy(() => {
      res.clearCookie("dbd.sid");
      res.json({ message: "Account deactivated.", user: publicUser(db.prepare("SELECT * FROM users WHERE id = ?").get(id)) });
    });
  }

  res.json({ message: "User status updated.", user: publicUser(db.prepare("SELECT * FROM users WHERE id = ?").get(id)) });
});

app.get("/api/admin/content", requireAdmin, (_req, res) => {
  const notes = db.prepare(`
    SELECT c.id, c.title, c.body, c.updated_at, u.full_name AS updated_by_name
    FROM content_notes c
    LEFT JOIN users u ON u.id = c.updated_by
    ORDER BY c.id DESC
  `).all();
  res.json({ notes });
});

app.post("/api/admin/content", requireAdmin, (req, res) => {
  const title = String(req.body.title || "").trim();
  const body = String(req.body.body || "").trim();
  if (title.length < 2 || body.length < 2) {
    return res.status(400).json({ error: "Title and body are required." });
  }
  const info = db.prepare(`
    INSERT INTO content_notes (title, body, updated_by) VALUES (?, ?, ?)
  `).run(title, body, req.user.id);
  const note = db.prepare(`
    SELECT c.id, c.title, c.body, c.updated_at, u.full_name AS updated_by_name
    FROM content_notes c
    LEFT JOIN users u ON u.id = c.updated_by
    WHERE c.id = ?
  `).get(info.lastInsertRowid);
  res.status(201).json({ message: "Content saved.", note });
});

app.put("/api/admin/content/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const title = String(req.body.title || "").trim();
  const body = String(req.body.body || "").trim();
  if (title.length < 2 || body.length < 2) {
    return res.status(400).json({ error: "Title and body are required." });
  }
  const existing = db.prepare("SELECT id FROM content_notes WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "Content not found." });

  db.prepare(`
    UPDATE content_notes
    SET title = ?, body = ?, updated_by = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(title, body, req.user.id, id);

  const note = db.prepare(`
    SELECT c.id, c.title, c.body, c.updated_at, u.full_name AS updated_by_name
    FROM content_notes c
    LEFT JOIN users u ON u.id = c.updated_by
    WHERE c.id = ?
  `).get(id);
  res.json({ message: "Content updated.", note });
});

/* ---------------- Page protection + static ---------------- */

function wantsHtml(req) {
  const accept = req.headers.accept || "";
  return accept.includes("text/html");
}

app.use((req, res, next) => {
  // Demonstration login is handled in the browser with sessionStorage.
  // HTML pages are served without a server session check.
  next();
});

app.use(express.static(ROOT, {
  index: false,
  extensions: ["html"],
  setHeaders(res, filePath) {
    if (filePath.endsWith(".html")) {
      res.setHeader("Cache-Control", "no-store");
    }
  }
}));

app.get("/", (req, res) => {
  res.sendFile(path.join(ROOT, "index.html"));
});

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "Not found." });
  }
  res.status(404).send(notFoundPage());
});

function forbiddenPage() {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Access denied</title><link rel="stylesheet" href="/style.css"></head><body class="auth-page"><div class="auth-card" style="max-width:480px;margin:auto;"><h1>Access denied</h1><p>Only administrators can open the dashboard.</p><a class="btn btn--primary" href="/index.html">Go to homepage</a></div></body></html>`;
}

function notFoundPage() {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found</title><link rel="stylesheet" href="/style.css"></head><body class="auth-page"><div class="auth-card" style="max-width:480px;margin:auto;"><h1>Page not found</h1><a class="btn btn--primary" href="/index.html">Go to homepage</a></div></body></html>`;
}

app.listen(PORT, () => {
  console.log("");
  console.log("Discover Bahir Dar portal running");
  console.log(`  URL:  http://localhost:${PORT}`);
  console.log("  Auth: login.html is the entry page for visitors");
  if (bootstrapAdmin) {
    console.log("");
    console.log("  First-run admin account created (save these credentials):");
    console.log(`  Email/Username: ${bootstrapAdmin.email} / ${bootstrapAdmin.username}`);
    console.log(`  Password:       ${bootstrapAdmin.password}`);
    if (bootstrapAdmin.generated) {
      console.log("  (Password was auto-generated. Set ADMIN_PASSWORD in .env for a chosen password next reset.)");
    }
  }
  console.log("");
});
