/* Discover Bahir Dar – shared frontend
   Demonstration login uses sessionStorage only. It is not real authentication. */

const SESSION_KEY = "dbd_demo_session";
const DEMO_USERS_KEY = "dbd_demo_users";
const DEMO_CONTENT_KEY = "dbd_demo_content";
const DEMO_ACTIVITY_KEY = "dbd_demo_activity";

const DEMO_ACCOUNTS = [
  { username: "admin", password: "admin123", role: "admin", fullName: "Portal Admin" },
  { username: "user", password: "user123", role: "user", fullName: "Visitor" }
];

document.addEventListener("DOMContentLoaded", () => {
  initMobileNav();
  initDropdowns();
  initHeaderScroll();
  initBackToTop();
  initImageFallback();
  initContactForm();
  initPasswordToggles();
  initLoginForm();
  initAuthUI();
  initDashboard();
  initDemoAdmin();
});

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  let data = null;
  const text = await response.text();
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: text || "Unexpected response" }; }

  if (!response.ok) {
    const error = new Error((data && data.error) || "Request failed");
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showAlert(el, message, type) {
  if (!el) return;
  el.hidden = false;
  el.className = `alert alert--${type}`;
  el.textContent = message;
}

function clearFieldErrors(root) {
  root.querySelectorAll(".field-error").forEach((el) => { el.textContent = ""; });
}

function applyFieldErrors(errors = {}) {
  Object.entries(errors).forEach(([key, message]) => {
    const map = {
      fullName: "reg-fullname-error",
      email: "reg-email-error",
      username: "reg-username-error",
      password: "reg-password-error",
      confirmPassword: "reg-confirm-error",
      identifier: "login-identifier-error"
    };
    const id = map[key];
    if (id) {
      const el = document.getElementById(id);
      if (el) el.textContent = message;
    }
  });
}

function safeNextPath() {
  const params = new URLSearchParams(window.location.search);
  const next = params.get("next") || "/index.html";
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("://")) {
    return "/index.html";
  }
  if (next.toLowerCase().includes("login.html")) return "/index.html";
  return next;
}

/* ---------- UI chrome ---------- */

function initMobileNav() {
  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".nav-toggle");
  if (!header || !toggle) return;

  toggle.addEventListener("click", () => {
    const isOpen = header.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  header.querySelectorAll(".nav-links a").forEach((link) => {
    link.addEventListener("click", () => {
      if (window.innerWidth <= 980) {
        header.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  });
}

function initDropdowns() {
  document.querySelectorAll(".has-dropdown").forEach((item) => {
    const trigger = item.querySelector(".nav-trigger");
    if (!trigger) return;

    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      const open = item.classList.toggle("open");
      trigger.setAttribute("aria-expanded", String(open));
      document.querySelectorAll(".has-dropdown").forEach((other) => {
        if (other !== item) {
          other.classList.remove("open");
          const otherTrigger = other.querySelector(".nav-trigger");
          if (otherTrigger) otherTrigger.setAttribute("aria-expanded", "false");
        }
      });
    });
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".has-dropdown")) {
      document.querySelectorAll(".has-dropdown").forEach((item) => {
        item.classList.remove("open");
        const trigger = item.querySelector(".nav-trigger");
        if (trigger) trigger.setAttribute("aria-expanded", "false");
      });
    }
  });
}

function initHeaderScroll() {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const update = () => header.classList.toggle("scrolled", window.scrollY > 40);
  update();
  window.addEventListener("scroll", update, { passive: true });
}

function initBackToTop() {
  const button = document.querySelector(".back-to-top");
  if (!button) return;
  window.addEventListener("scroll", () => {
    button.classList.toggle("show", window.scrollY > 600);
  }, { passive: true });
  button.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function initImageFallback() {
  document.querySelectorAll("img").forEach((img) => {
    const hide = () => { img.style.display = "none"; };
    img.addEventListener("error", hide);
    if (img.complete && img.naturalWidth === 0) hide();
  });
}

function initContactForm() {
  const form = document.querySelector("#contactForm");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const body = `Name: ${data.get("name")}\nEmail: ${data.get("email")}\n\n${data.get("message")}`;
    const mailto = `mailto:aemromanie@gmail.com?subject=${encodeURIComponent(data.get("subject"))}&body=${encodeURIComponent(body)}`;
    const status = document.querySelector("#formStatus");
    if (status) status.textContent = "Opening your email application...";
    window.location.href = mailto;
  });
}

function initPasswordToggles() {
  document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.getAttribute("data-toggle-password"));
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.textContent = show ? "Hide" : "Show";
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
  });
}

function readSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || (session.role !== "admin" && session.role !== "user")) return null;
    if (!session.username || !session.fullName) return null;
    return session;
  } catch {
    return null;
  }
}

function writeSession(account) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({
    username: account.username,
    role: account.role,
    fullName: account.fullName
  }));
}

function homeFor(session) {
  return session && session.role === "admin" ? "admin-dashboard.html" : "index.html";
}

function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  window.location.href = "login.html";
}

function bindLogout(root = document) {
  root.querySelectorAll("[data-logout]").forEach((btn) => {
    if (btn.dataset.bound === "1") return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      logout();
    });
  });
}

/* ---------- Demo login ---------- */

function initLoginForm() {
  const form = document.getElementById("loginForm");
  if (!form || !document.getElementById("login-username")) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearFieldErrors(form);
    const alertBox = document.getElementById("authAlert");
    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;
    let valid = true;

    if (!username) {
      document.getElementById("login-username-error").textContent = "Please enter a username.";
      valid = false;
    }
    if (!password) {
      document.getElementById("login-password-error").textContent = "Please enter a password.";
      valid = false;
    }
    if (!valid) {
      showAlert(alertBox, "Please enter both a username and a password.", "error");
      return;
    }

    const account = DEMO_ACCOUNTS.find((item) => item.username === username && item.password === password);
    if (!account) {
      showAlert(alertBox, "Incorrect username or password. Please use one of the demonstration accounts.", "error");
      return;
    }

    writeSession(account);
    const destination = account.role === "admin" ? "admin-dashboard.html" : "index.html";
    showAlert(alertBox, `Welcome, ${account.fullName}. Opening your page...`, "success");
    window.setTimeout(() => { window.location.href = destination; }, 400);
  });
}

function initAuthUI() {
  const session = readSession();
  const onLoginPage = Boolean(document.getElementById("login-username"));

  if (onLoginPage && session) {
    window.location.href = homeFor(session);
    return;
  }

  document.querySelectorAll("[data-auth-slot]").forEach((slot) => {
    if (!session) {
      slot.innerHTML = `<a class="auth-link" href="login.html">Login</a>`;
      return;
    }
    const dashboardLink = session.role === "admin"
      ? `<a class="auth-link" href="admin-dashboard.html">Dashboard</a>`
      : "";
    slot.innerHTML = `
      <span class="auth-link">${escapeHtml(session.fullName)}</span>
      ${dashboardLink}
      <button type="button" class="auth-logout" data-logout>Logout</button>
    `;
  });

  document.querySelectorAll(".nav-cta").forEach((link) => {
    if (!session) return;
    link.textContent = "Logout";
    link.setAttribute("href", "login.html");
    link.addEventListener("click", (event) => {
      event.preventDefault();
      logout();
    });
  });

  bindLogout();
}

/* ---------- Admin dashboard ---------- */

function initDashboard() {
  const root = document.querySelector("[data-dashboard]");
  if (!root || root.hasAttribute("data-demo-admin")) return;
  window.location.replace("admin-dashboard.html");
}

/* ---------- Demo admin dashboard ---------- */

const SEED_USERS = [
  { id: 1, fullName: "Portal Admin", username: "admin", email: "admin@bahirdar.demo", role: "admin", status: "active", joined: "01 Jan 2026" },
  { id: 2, fullName: "Visitor", username: "user", email: "visitor@bahirdar.demo", role: "user", status: "active", joined: "12 Feb 2026" },
  { id: 3, fullName: "Sara Bekele", username: "sara", email: "sara@bahirdar.demo", role: "user", status: "active", joined: "03 Mar 2026" },
  { id: 4, fullName: "Jonah Tesfaye", username: "jonah", email: "jonah@bahirdar.demo", role: "user", status: "active", joined: "18 Mar 2026" },
  { id: 5, fullName: "Helen Assefa", username: "helen", email: "helen@bahirdar.demo", role: "user", status: "inactive", joined: "02 Apr 2026" }
];

const SEED_CONTENT = [
  { id: 1, title: "Home", kind: "Page", status: "Published", updated: "12 Mar 2026" },
  { id: 2, title: "Destinations", kind: "Page", status: "Published", updated: "28 Feb 2026" },
  { id: 3, title: "Blue Nile Falls day-trip checklist", kind: "News", status: "Published", updated: "28 Feb 2026" },
  { id: 4, title: "Lakeside promenade visitor guide", kind: "News", status: "Draft", updated: "12 Mar 2026" }
];

const SEED_ACTIVITY = [
  { text: "Lakeside promenade guide saved as a draft", time: "12 Mar 2026 · 09:40" },
  { text: "Sara Bekele opened the destinations page", time: "11 Mar 2026 · 16:05" },
  { text: "Blue Nile Falls checklist published", time: "28 Feb 2026 · 11:20" },
  { text: "Gallery photos refreshed for Lake Tana", time: "20 Feb 2026 · 14:10" }
];

function readList(key, seed) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) {
      sessionStorage.setItem(key, JSON.stringify(seed));
      return seed.map((item) => ({ ...item }));
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : seed.map((item) => ({ ...item }));
  } catch {
    return seed.map((item) => ({ ...item }));
  }
}

function writeList(key, items) {
  sessionStorage.setItem(key, JSON.stringify(items));
}

function stampNow() {
  const now = new Date();
  return now.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function initDemoAdmin() {
  const root = document.querySelector("[data-demo-admin]");
  if (!root) return;

  const session = readSession();
  if (!session || session.role !== "admin") {
    window.location.replace("login.html");
    return;
  }

  document.querySelectorAll("[data-session-name]").forEach((el) => {
    el.textContent = session.fullName;
  });
  document.querySelectorAll("[data-session-role]").forEach((el) => {
    el.textContent = session.role;
  });

  const users = readList(DEMO_USERS_KEY, SEED_USERS);
  const content = readList(DEMO_CONTENT_KEY, SEED_CONTENT);
  const activity = readList(DEMO_ACTIVITY_KEY, SEED_ACTIVITY);

  const menuBtn = document.querySelector("[data-dash-menu]");
  const sidebar = document.querySelector(".dash-sidebar");
  if (menuBtn && sidebar) {
    menuBtn.addEventListener("click", () => {
      const open = sidebar.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
  }

  document.querySelectorAll("[data-dash-view]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      showDashView(link.getAttribute("data-dash-view"));
      if (sidebar) sidebar.classList.remove("is-open");
      if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
    });
  });

  const search = document.getElementById("adminSearch");
  const roleFilter = document.getElementById("adminRoleFilter");
  const statusFilter = document.getElementById("adminStatusFilter");
  [search, roleFilter, statusFilter].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", () => renderUsers());
    el.addEventListener("change", () => renderUsers());
  });

  const contentForm = document.getElementById("contentForm");
  if (contentForm) {
    contentForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const titleInput = document.getElementById("contentTitle");
      const bodyInput = document.getElementById("contentBody");
      const kindInput = document.getElementById("contentKind");
      const statusBox = document.getElementById("contentStatus");
      const title = titleInput.value.trim();
      const body = bodyInput.value.trim();
      if (!title || !body) {
        showAlert(statusBox, "Please enter a title and a short description.", "error");
        return;
      }
      content.unshift({
        id: Date.now(),
        title,
        kind: kindInput.value,
        status: "Draft",
        updated: stampNow(),
        body
      });
      writeList(DEMO_CONTENT_KEY, content);
      activity.unshift({ text: `Draft saved: ${title}`, time: stampNow() });
      writeList(DEMO_ACTIVITY_KEY, activity);
      contentForm.reset();
      showAlert(statusBox, "Draft saved in this browser session. The live website pages were not changed.", "success");
      renderContent();
      renderActivity();
      renderStats();
    });
  }

  bindLogout(root);
  renderStats();
  renderUsers();
  renderContent();
  renderActivity();
  showDashView("overview");

  function showDashView(name) {
    document.querySelectorAll("[data-dash-panel]").forEach((panel) => {
      panel.hidden = panel.getAttribute("data-dash-panel") !== name;
    });
    document.querySelectorAll("[data-dash-view]").forEach((link) => {
      link.classList.toggle("active", link.getAttribute("data-dash-view") === name);
    });
    const titles = {
      overview: "Dashboard overview",
      users: "User management",
      content: "Content management",
      activity: "Recent activity"
    };
    const heading = document.getElementById("dashHeading");
    if (heading) heading.textContent = titles[name] || "Dashboard";
  }

  function renderStats() {
    const active = users.filter((user) => user.status === "active").length;
    const admins = users.filter((user) => user.role === "admin").length;
    const pages = content.filter((item) => item.kind === "Page").length;
    const map = {
      users: users.length,
      active,
      admins,
      records: content.length,
      pages
    };
    Object.entries(map).forEach(([key, value]) => {
      const el = document.querySelector(`[data-stat="${key}"]`);
      if (el) el.textContent = String(value);
    });
  }

  function renderUsers() {
    const tbody = document.getElementById("adminUsersBody");
    if (!tbody) return;
    const q = (search?.value || "").trim().toLowerCase();
    const role = roleFilter?.value || "all";
    const status = statusFilter?.value || "all";
    const rows = users.filter((user) => {
      const haystack = `${user.fullName} ${user.username} ${user.email}`.toLowerCase();
      if (q && !haystack.includes(q)) return false;
      if (role !== "all" && user.role !== role) return false;
      if (status !== "all" && user.status !== status) return false;
      return true;
    });

    tbody.innerHTML = rows.map((user) => `
      <tr>
        <td>${user.id}</td>
        <td>${escapeHtml(user.fullName)}</td>
        <td>${escapeHtml(user.username)}</td>
        <td>${escapeHtml(user.email)}</td>
        <td><span class="badge badge--${user.role}">${escapeHtml(user.role)}</span></td>
        <td><span class="badge badge--${user.status}">${escapeHtml(user.status)}</span></td>
        <td>${escapeHtml(user.joined)}</td>
        <td>
          <div class="row-actions">
            ${user.username === "admin"
              ? `<span class="badge badge--admin">Protected</span>`
              : `<button type="button" data-toggle-status="${user.id}">${user.status === "active" ? "Deactivate" : "Activate"}</button>`}
          </div>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="8">No matching users.</td></tr>`;

    tbody.querySelectorAll("[data-toggle-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-toggle-status"));
        const user = users.find((item) => item.id === id);
        if (!user || user.username === "admin") return;
        user.status = user.status === "active" ? "inactive" : "active";
        writeList(DEMO_USERS_KEY, users);
        activity.unshift({
          text: `${user.fullName} marked ${user.status}`,
          time: stampNow()
        });
        writeList(DEMO_ACTIVITY_KEY, activity);
        renderUsers();
        renderStats();
        renderActivity();
      });
    });
  }

  function renderContent() {
    const tbody = document.getElementById("contentBodyRows");
    if (!tbody) return;
    tbody.innerHTML = content.map((item) => `
      <tr>
        <td>${escapeHtml(item.title)}</td>
        <td>${escapeHtml(item.kind)}</td>
        <td><span class="badge ${item.status === "Published" ? "badge--active" : "badge--inactive"}">${escapeHtml(item.status)}</span></td>
        <td>${escapeHtml(item.updated)}</td>
        <td>
          <div class="row-actions">
            <button type="button" data-toggle-content="${item.id}">
              ${item.status === "Published" ? "Move to draft" : "Publish"}
            </button>
          </div>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="5">No content yet.</td></tr>`;

    tbody.querySelectorAll("[data-toggle-content]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-toggle-content"));
        const item = content.find((entry) => entry.id === id);
        if (!item) return;
        item.status = item.status === "Published" ? "Draft" : "Published";
        item.updated = stampNow();
        writeList(DEMO_CONTENT_KEY, content);
        activity.unshift({
          text: `${item.title} marked ${item.status.toLowerCase()}`,
          time: stampNow()
        });
        writeList(DEMO_ACTIVITY_KEY, activity);
        renderContent();
        renderStats();
        renderActivity();
      });
    });
  }

  function renderActivity() {
    const list = document.getElementById("activityList");
    const preview = document.getElementById("activityPreview");
    const html = activity.slice(0, 8).map((item) => `
      <li>
        <strong>${escapeHtml(item.text)}</strong>
        <time>${escapeHtml(item.time)}</time>
      </li>
    `).join("") || "<li>No activity yet.</li>";
    if (list) list.innerHTML = html;
    if (preview) preview.innerHTML = activity.slice(0, 4).map((item) => `
      <li>
        <strong>${escapeHtml(item.text)}</strong>
        <time>${escapeHtml(item.time)}</time>
      </li>
    `).join("") || "<li>No activity yet.</li>";
  }
}

async function initDashboardRemoved() {
  const root = document.querySelector("[data-dashboard-unused]");
  if (!root) return;

  let me;
  try {
    me = await api("/api/me");
  } catch {
    window.location.href = "/login.html?next=/dashboard.html";
    return;
  }

  if (me.user.role !== "admin") {
    root.innerHTML = `<div class="dash-content"><div class="alert alert--error">Admin access required. <a href="/index.html">Return home</a></div></div>`;
    return;
  }

  currentUser = me.user;
  document.querySelectorAll("[data-session-name]").forEach((el) => {
    if (el.tagName === "INPUT") el.value = me.user.fullName;
    else el.textContent = me.user.fullName;
  });
  document.querySelectorAll("[data-session-role]").forEach((el) => {
    if (el.tagName === "INPUT") el.value = me.user.role;
    else el.textContent = me.user.role;
  });
  document.querySelectorAll("[data-session-email]").forEach((el) => {
    if (el.tagName === "INPUT") el.value = me.user.email;
    else el.textContent = me.user.email;
  });

  document.querySelectorAll("[data-logout]").forEach((btn) => {
    btn.addEventListener("click", logout);
  });

  await refreshStats();
  await refreshUsersTable();
  await refreshContent();

  const search = document.getElementById("adminSearch");
  const roleFilter = document.getElementById("adminRoleFilter");
  const statusFilter = document.getElementById("adminStatusFilter");
  [search, roleFilter, statusFilter].forEach((el) => {
    if (!el) return;
    el.addEventListener("input", () => refreshUsersTable());
    el.addEventListener("change", () => refreshUsersTable());
  });

  const contentForm = document.getElementById("contentForm");
  if (contentForm) {
    contentForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const title = document.getElementById("contentTitle").value.trim();
      const body = document.getElementById("contentBody").value.trim();
      const status = document.getElementById("contentStatus");
      try {
        await api("/api/admin/content", {
          method: "POST",
          body: JSON.stringify({ title, body })
        });
        contentForm.reset();
        showAlert(status, "Content note saved.", "success");
        await refreshContent();
        await refreshStats();
      } catch (err) {
        showAlert(status, err.message, "error");
      }
    });
  }
}

async function refreshStats() {
  try {
    const stats = await api("/api/admin/stats");
    const map = {
      users: stats.totalUsers,
      active: stats.activeUsers,
      admins: stats.adminUsers,
      records: stats.contentNotes,
      pages: stats.pages
    };
    Object.entries(map).forEach(([key, value]) => {
      const el = document.querySelector(`[data-stat='${key}']`);
      if (el) el.textContent = String(value);
    });
  } catch (_) { /* ignore on non-admin */ }
}

async function refreshUsersTable() {
  const tbody = document.querySelector("#adminUsersBody");
  if (!tbody) return;

  const q = document.getElementById("adminSearch")?.value.trim() || "";
  const role = document.getElementById("adminRoleFilter")?.value || "all";
  const status = document.getElementById("adminStatusFilter")?.value || "all";
  const params = new URLSearchParams({ q, role, status });

  try {
    const data = await api(`/api/admin/users?${params}`);
    tbody.innerHTML = data.users.map((user) => `
      <tr>
        <td>${user.id}</td>
        <td>${escapeHtml(user.fullName)}</td>
        <td>${escapeHtml(user.username)}</td>
        <td>${escapeHtml(user.email)}</td>
        <td><span class="badge badge--${user.role}">${user.role}</span></td>
        <td><span class="badge badge--${user.status}">${user.status}</span></td>
        <td>${escapeHtml(user.createdAt || "")}</td>
        <td>
          <div class="row-actions">
            <button type="button" data-toggle-status="${user.id}" data-next-status="${user.status === "active" ? "inactive" : "active"}">
              ${user.status === "active" ? "Deactivate" : "Activate"}
            </button>
          </div>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="8">No users found.</td></tr>`;

    tbody.querySelectorAll("[data-toggle-status]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-toggle-status");
        const nextStatus = btn.getAttribute("data-next-status");
        try {
          await api(`/api/admin/users/${id}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status: nextStatus })
          });
          await refreshUsersTable();
          await refreshStats();
        } catch (err) {
          alert(err.message);
        }
      });
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function refreshContent() {
  const list = document.getElementById("contentList");
  if (!list) return;
  try {
    const data = await api("/api/admin/content");
    list.innerHTML = data.notes.map((note) => `
      <li>
        <strong>${escapeHtml(note.title)}</strong>
        <div>${escapeHtml(note.body)}</div>
        <time>${escapeHtml(note.updated_at || "")}${note.updated_by_name ? ` · ${escapeHtml(note.updated_by_name)}` : ""}</time>
      </li>
    `).join("") || "<li>No content notes yet.</li>";
  } catch (err) {
    list.innerHTML = `<li>${escapeHtml(err.message)}</li>`;
  }
}
