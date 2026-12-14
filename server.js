/* ==========================================================
   ELORA — tiny website + upload server (no packages needed)
   Run:   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=your-secret node server.js
   Then:  open http://localhost:3000        (the shop: customers sign up / sign in here)
          open http://localhost:3000/admin.html   (admin: add clothes, see customers)
   Needs Node.js 18 or newer.
   ========================================================== */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

/* Optional settings file: a private ".env" next to server.js (made by `node setup-admin.js`).
   Real environment variables always win. Dotfiles are never served to the web. */
try {
  for (const line of fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
} catch { /* no .env file: fine */ }

const ROOT = process.env.SITE_ROOT ? path.resolve(process.env.SITE_ROOT) : __dirname;
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_ID = String(process.env.ADMIN_EMAIL || "admin").trim().toLowerCase();
let ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) {
  ADMIN_PASSWORD = crypto.randomBytes(6).toString("base64url");
  console.log(`\n  No ADMIN_PASSWORD set. Temporary admin login for this run:\n    id: ${ADMIN_ID}\n    password: ${ADMIN_PASSWORD}\n`);
}

const DATA_DIR = path.join(ROOT, "data");
const LOOKS_JSON = path.join(DATA_DIR, "looks.json");
const LOOKS_JS = path.join(ROOT, "looks.js");
const USERS_JSON = path.join(DATA_DIR, "users.json");
const SESSIONS_JSON = path.join(DATA_DIR, "sessions.json");
const IMG_DIR = path.join(ROOT, "images", "lookbook");
const MAX_BODY = 40 * 1024 * 1024;          // whole request
const MAX_IMAGE = 5 * 1024 * 1024;          // one image
const MAX_LOOKS = 80;

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8"
};
const BLOCKED = [/^\/data(\/|$)/i, /^\/server\.js$/i, /^\/package(-lock)?\.json$/i, /^\/node_modules(\/|$)/i, /\/\./];

/* ---------- data ---------- */
function parseLooksJs(text) {
  const arr = text.match(/ELORA_LOOKS\s*=\s*(\[[\s\S]*\])\s*;?\s*$/m);
  const ms = text.match(/ELORA_AUTOPLAY_MS\s*=\s*(\d+)/);
  return { autoplayMs: ms ? Number(ms[1]) : 3600, looks: arr ? JSON.parse(arr[1]) : [] };
}
function readData() {
  try { return JSON.parse(fs.readFileSync(LOOKS_JSON, "utf8")); } catch { /* seed from looks.js */ }
  try { return parseLooksJs(fs.readFileSync(LOOKS_JS, "utf8")); } catch { return { autoplayMs: 3600, looks: [] }; }
}
function atomicWrite(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content); fs.renameSync(tmp, file);
}
function writeData(data) {
  atomicWrite(LOOKS_JSON, JSON.stringify(data, null, 2));
  atomicWrite(LOOKS_JS,
    `/* Lookbook data — ELORA collections. Written by the admin page. */\n` +
    `window.ELORA_AUTOPLAY_MS = ${data.autoplayMs};   // 0 = no automatic loop\n` +
    `window.ELORA_LOOKS = ${JSON.stringify(data.looks, null, 2)};\n`);
}

/* ---------- validation ---------- */
const IMG_PATH = /^images\/lookbook\/[a-z0-9][a-z0-9._-]{0,80}\.(webp|png|jpe?g)$/;
const FILE_NAME = /^[a-z0-9][a-z0-9._-]{0,80}\.(webp|png|jpe?g)$/;
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
function cleanLook(l) {
  if (!l || typeof l !== "object") throw new Error("Bad look entry.");
  const p = l.product || {}, d = l.detail || {};
  const out = {
    id: str(l.id, 80), figure: str(l.figure, 120), w: Math.max(1, Math.round(Number(l.w) || 0)), h: Math.max(1, Math.round(Number(l.h) || 0)),
    alt: str(l.alt, 300), caption: str(l.caption, 120),
    product: { id: Math.round(Number(p.id)), name: str(p.name, 120), price: Math.max(0, Math.round(Number(p.price) || 0)), image: str(p.image, 120) },
    detail: { image: str(d.image, 120), alt: str(d.alt, 300), label: str(d.label, 40) || "Detail", text: str(d.text, 400) }
  };
  if (!out.id || !out.product.name || !Number.isFinite(out.product.id)) throw new Error("Each look needs an id, a name and a product id.");
  for (const f of [out.figure, out.product.image, out.detail.image]) if (!IMG_PATH.test(f)) throw new Error(`Bad image path: ${f}`);
  return out;
}
function decodeImage(name, dataUrl) {
  if (!FILE_NAME.test(name)) throw new Error(`Bad file name: ${name}`);
  const m = /^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || "");
  if (!m) throw new Error(`Bad image data for ${name}`);
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > MAX_IMAGE) throw new Error(`${name} is larger than 5 MB.`);
  const ok = (m[1] === "webp" && buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP") ||
             (m[1] === "png" && buf.slice(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) ||
             (m[1] === "jpeg" && buf[0] === 0xff && buf[1] === 0xd8);
  if (!ok) throw new Error(`${name} is not a real ${m[1]} image.`);
  return buf;
}

/* ---------- users, passwords, sessions ---------- */
const sha256 = s => crypto.createHash("sha256").update(String(s)).digest();
const sha256hex = s => sha256(s).toString("hex");
const scrypt = (pw, salt) => new Promise((res, rej) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))));
async function hashPassword(pw) { const salt = crypto.randomBytes(16); return `${salt.toString("hex")}:${(await scrypt(pw, salt)).toString("hex")}`; }
async function verifyPassword(pw, stored) {
  const [salt, key] = String(stored).split(":"); if (!salt || !key) return false;
  const got = await scrypt(pw, Buffer.from(salt, "hex")); const want = Buffer.from(key, "hex");
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
const adminHash = hashPassword(ADMIN_PASSWORD);

function readUsers() { try { return JSON.parse(fs.readFileSync(USERS_JSON, "utf8")); } catch { return []; } }
function writeUsers(list) { atomicWrite(USERS_JSON, JSON.stringify(list, null, 2)); }
const publicUser = u => ({ id: u.id, name: u.name, phone: u.phone, place: u.place, email: u.email, role: u.role || "customer", createdAt: u.createdAt });
const ADMIN_USER = { id: "admin", name: "Shop admin", phone: "", place: "", email: ADMIN_ID, role: "admin", createdAt: null };

const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function cleanText(v, min, max, label) {
  const t = String(v ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim();
  if (t.length < min || t.length > max) throw new Error(`${label} must be ${min}–${max} characters.`);
  return t;
}
function cleanPhone(v) {
  const raw = String(v ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  if (!/^\+?[0-9\s()-]{7,22}$/.test(raw) || digits.length < 7 || digits.length > 15) throw new Error("Enter a valid phone number.");
  return (raw.startsWith("+") ? "+" : "") + digits;
}
function cleanEmail(v) {
  const e = String(v ?? "").trim().toLowerCase();
  if (e.length > 120 || !EMAIL_RX.test(e)) throw new Error("Enter a valid email address.");
  return e;
}

let sessions = {};                         // sha256(token) -> { uid, role, exp }
try { sessions = JSON.parse(fs.readFileSync(SESSIONS_JSON, "utf8")); } catch { sessions = {}; }
for (const k of Object.keys(sessions)) if (!sessions[k] || sessions[k].exp < Date.now()) delete sessions[k];
let saveTimer = 0;
function saveSessions() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { atomicWrite(SESSIONS_JSON, JSON.stringify(sessions)); } catch {} }, 400); }
function newSession(uid, role) {
  const token = crypto.randomBytes(32).toString("base64url");
  sessions[sha256hex(token)] = { uid, role, exp: Date.now() + 30 * 86400_000 }; saveSessions(); return token;
}
function sessionOf(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || ""); if (!m) return null;
  const key = sha256hex(m[1]), s = sessions[key]; if (!s) return null;
  if (s.exp < Date.now()) { delete sessions[key]; saveSessions(); return null; }
  return { ...s, key };
}
function currentUser(req) {                // -> { session, user } or null
  const s = sessionOf(req); if (!s) return null;
  if (s.role === "admin") return { session: s, user: ADMIN_USER };
  const u = readUsers().find(x => x.id === s.uid);
  if (!u) { delete sessions[s.key]; saveSessions(); return null; }
  return { session: s, user: publicUser(u) };
}

const loginFails = new Map(), signups = new Map();     // ip -> timestamps
function recent(map, ip, windowMs) { const now = Date.now(), l = (map.get(ip) || []).filter(t => now - t < windowMs); map.set(ip, l); return l; }

/* ---------- http helpers ---------- */
function send(res, status, body, headers = {}) {
  const isObj = typeof body === "object" && !Buffer.isBuffer(body);
  res.writeHead(status, { "X-Content-Type-Options": "nosniff", ...(isObj ? { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } : {}), ...headers });
  res.end(isObj ? JSON.stringify(body) : body);
}
function readBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", c => { size += c.length; if (size > limit) { reject(new Error("Upload too large.")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function api(req, res, url) {
  const { pathname } = url, method = req.method, ip = req.socket.remoteAddress || "?";
  const json = async (limit = 20_000) => { try { return JSON.parse(await readBody(req, limit)); } catch { throw Object.assign(new Error("Bad request."), { status: 400 }); } };
  const guard = fn => fn().catch(e => send(res, e.status || 400, { error: e.message || "Bad request." }));

  if (pathname === "/api/status" && method === "GET") return send(res, 200, { ok: true });
  if (pathname === "/api/looks" && method === "GET") return send(res, 200, readData());

  /* ----- customers: create account ----- */
  if (pathname === "/api/signup" && method === "POST") return guard(async () => {
    if (recent(signups, ip, 3600_000).length >= 8) return send(res, 429, { error: "Too many sign-ups from this device. Try again later." });
    const b = await json();
    const name = cleanText(b.name, 2, 80, "Name"), place = cleanText(b.place, 2, 80, "Place"), phone = cleanPhone(b.phone), email = cleanEmail(b.email);
    const password = String(b.password ?? ""); if (password.length < 8 || password.length > 100) throw new Error("Password must be 8–100 characters.");
    const users = readUsers();
    if (email === ADMIN_ID || users.some(u => u.email === email)) throw new Error("That email is already registered. Try signing in.");
    const user = { id: crypto.randomUUID(), name, phone, place, email, pass: await hashPassword(password), role: "customer", createdAt: new Date().toISOString() };
    users.push(user); writeUsers(users); signups.get(ip).push(Date.now());
    return send(res, 200, { token: newSession(user.id, "customer"), user: publicUser(user) });
  });

  /* ----- everyone: sign in (admin uses the same form) ----- */
  if (pathname === "/api/login" && method === "POST") return guard(async () => {
    if (recent(loginFails, ip, 60_000).length >= 8) return send(res, 429, { error: "Too many attempts. Wait a minute." });
    const b = await json(); const id = String(b.email ?? "").trim().toLowerCase(), password = String(b.password ?? "");
    const fail = () => { loginFails.get(ip).push(Date.now()); return send(res, 401, { error: "Wrong email or password." }); };
    if (!id || !password || password.length > 100) return fail();
    if (id === ADMIN_ID) {
      if (!(await verifyPassword(password, await adminHash))) return fail();
      return send(res, 200, { token: newSession("admin", "admin"), user: ADMIN_USER });
    }
    const user = readUsers().find(u => u.email === id);
    if (!user || !(await verifyPassword(password, user.pass))) return fail();
    return send(res, 200, { token: newSession(user.id, "customer"), user: publicUser(user) });
  });

  if (pathname === "/api/logout" && method === "POST") {
    const s = sessionOf(req); if (s) { delete sessions[s.key]; saveSessions(); }
    return send(res, 200, { ok: true });
  }

  if (pathname === "/api/me" && method === "GET") {
    const c = currentUser(req); return c ? send(res, 200, { user: c.user }) : send(res, 401, { error: "Please sign in." });
  }
  if (pathname === "/api/me" && method === "PUT") return guard(async () => {
    const c = currentUser(req); if (!c) return send(res, 401, { error: "Please sign in." });
    if (c.user.role === "admin") return send(res, 400, { error: "The admin account is set on the server." });
    const b = await json(); const users = readUsers(), u = users.find(x => x.id === c.user.id);
    u.name = cleanText(b.name, 2, 80, "Name"); u.place = cleanText(b.place, 2, 80, "Place"); u.phone = cleanPhone(b.phone);
    writeUsers(users); return send(res, 200, { user: publicUser(u) });
  });

  /* ----- admin only ----- */
  const needAdmin = () => {
    const c = currentUser(req);
    if (!c) { send(res, 401, { error: "Please sign in again." }); return false; }
    if (c.user.role !== "admin") { send(res, 403, { error: "Admins only." }); return false; }
    return true;
  };

  if (pathname === "/api/users" && method === "GET") {
    if (!needAdmin()) return;
    const list = readUsers().map(publicUser).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return send(res, 200, { users: list });
  }
  const del = /^\/api\/users\/([0-9a-f-]{36})$/.exec(pathname);
  if (del && method === "DELETE") {
    if (!needAdmin()) return;
    const users = readUsers(), rest = users.filter(u => u.id !== del[1]);
    if (rest.length === users.length) return send(res, 404, { error: "Customer not found." });
    writeUsers(rest);
    for (const k of Object.keys(sessions)) if (sessions[k].uid === del[1]) delete sessions[k];
    saveSessions(); return send(res, 200, { ok: true });
  }

  if (pathname === "/api/looks" && method === "POST") {
    if (!needAdmin()) return;
    let body; try { body = JSON.parse(await readBody(req)); } catch (e) { return send(res, 400, { error: e.message || "Bad request." }); }
    try {
      if (!Array.isArray(body.looks) || body.looks.length > MAX_LOOKS) throw new Error("Bad list of looks.");
      const looks = body.looks.map(cleanLook);
      const ids = new Set(); for (const l of looks) { if (ids.has(l.product.id)) throw new Error("Two pieces share a product id."); ids.add(l.product.id); }
      const autoplayMs = Math.min(60000, Math.max(0, Math.round(Number(body.autoplayMs) || 0)));
      const images = body.images && typeof body.images === "object" ? body.images : {};
      const decoded = Object.entries(images).map(([name, data]) => [name, decodeImage(name, data)]);   // validate everything first
      fs.mkdirSync(IMG_DIR, { recursive: true });
      for (const [name, buf] of decoded) fs.writeFileSync(path.join(IMG_DIR, name), buf);
      for (const l of looks) for (const f of [l.figure, l.product.image, l.detail.image]) {
        if (!fs.existsSync(path.join(ROOT, f))) throw new Error(`Missing image file: ${f}`);
      }
      writeData({ autoplayMs, looks });
      return send(res, 200, { ok: true, count: looks.length, savedImages: decoded.length });
    } catch (e) { return send(res, 400, { error: e.message }); }
  }
  return send(res, 404, { error: "Not found." });
}

function serveStatic(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed");
  let rel; try { rel = decodeURIComponent(url.pathname); } catch { return send(res, 400, "Bad request"); }
  if (rel.endsWith("/")) rel += "index.html";
  if (BLOCKED.some(rx => rx.test(rel))) return send(res, 404, "Not found");
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT + path.sep)) return send(res, 404, "Not found");
  const type = MIME[path.extname(file).toLowerCase()];
  if (!type) return send(res, 404, "Not found");
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, "Not found");
    const noCache = /\.(html|js|json)$/.test(file);
    send(res, 200, req.method === "HEAD" ? "" : buf, { "Content-Type": type, "Cache-Control": noCache ? "no-cache" : "public, max-age=3600" });
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) return api(req, res, url).catch(e => send(res, 500, { error: "Server error." }));
  serveStatic(req, res, url);
}).listen(PORT, () => console.log(`ELORA server running on http://localhost:${PORT}  (admin: /admin.html)`));

// Example if server.js checks an allowed file list:
const ALLOWED_FILES = new Set([
  "index.html",
  "admin.html",
  "admin-carousel.html",
  "admin-products.html",
  "customer-auth.html",
  // ...keep your other css/js/image files
]);