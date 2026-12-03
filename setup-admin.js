/* ==========================================================
   Creates the admin login for the ELORA shop.
   Run once:      node setup-admin.js
   Your own pick: node setup-admin.js you@example.com "your-long-password"
   It writes a private .env file (never uploaded, never served) and prints the login.
   ========================================================== */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const file = path.join(__dirname, ".env");
const email = (process.argv[2] || "admin").trim();
let password = process.argv[3];
const generated = !password;
if (generated) {
  // 18 letters and digits, no look-alike characters
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  password = Array.from(crypto.randomBytes(18), b => chars[b % chars.length]).join("");
}
if (password.length < 10) { console.error("Please use a password of at least 10 characters."); process.exit(1); }
if (/[\r\n]/.test(email + password)) { console.error("Email and password must be on one line."); process.exit(1); }

let existing = "";
try { existing = fs.readFileSync(file, "utf8"); } catch { /* new file */ }
if (/^ADMIN_PASSWORD=/m.test(existing) && !process.argv[3]) {
  console.log("\n  An admin login already exists in .env, so nothing was changed.\n  To set a new one, run:  node setup-admin.js you@example.com \"new-long-password\"\n");
  process.exit(0);
}
const kept = existing.split(/\r?\n/).filter(l => l && !/^ADMIN_(EMAIL|PASSWORD)=/.test(l));
fs.writeFileSync(file, [...kept, `ADMIN_EMAIL=${email}`, `ADMIN_PASSWORD=${password}`, ""].join("\n"), { mode: 0o600 });

console.log(`
  Admin login created.

    Email / ID : ${email}
    Password   : ${password}${generated ? "   (random; change it any time by running this command again)" : ""}

  Saved in ".env" in this folder. Keep that file private: do not upload it or share it.
  Now start the shop:  node server.js   then sign in at the top right of the site.
`);
