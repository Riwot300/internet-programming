DISCOVER BAHIR DAR – AUTH-PROTECTED TOURISM PORTAL
==================================================

IMPORTANT
---------
Do NOT open HTML files by double-clicking them for the full auth experience.
You must start the Node server so login, registration, sessions, and page
protection work correctly.

How to run
----------
Option A (easiest on this project):
  1. Double-click start.bat
  2. Open http://localhost:3000
  3. You will see the Login / Register page first

Option B (if system Node.js is installed):
  npm install
  npm start
  Open http://localhost:3000

User flow
---------
1. Visitor opens the site → Login page (first page)
2. New visitors Register an account
3. Existing users Login
4. After success → existing homepage (index.html) and all current pages
5. Logout returns to Login
6. Unauthenticated visitors are redirected to Login for protected pages
7. Only Admin can open dashboard.html

Admin account
-------------
On first server start, if no admin exists, the server creates one and prints
the password in the terminal. Save it.

You can also set credentials in a .env file (copy from .env.example):
  ADMIN_EMAIL=admin@bahirdar.et
  ADMIN_USERNAME=admin
  ADMIN_PASSWORD=your-strong-password
  SESSION_SECRET=long-random-string

Security
--------
- Passwords hashed with bcrypt (not stored in plain text)
- HTTP-only session cookies
- Server-side route protection for HTML pages and admin APIs
- Input validation on register/login
- Inactive accounts cannot sign in
- Normal users cannot access Admin dashboard

Project structure
-----------------
server.js          Express + SQLite auth server
package.json       Dependencies
login.html         Login + Register (entry page)
index.html         Existing homepage (protected)
dashboard.html     Admin only
data/portal.db     Created automatically (user database)
style.css / script.js / images / other pages preserved

Existing pages kept
-------------------
about, services, destinations, experiences, accommodation,
departments, news, gallery, contact — all still available after login.
