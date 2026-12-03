/* ==========================================================
   Sign in / create account / my details — ELORA
   Talks to server.js (/api/signup, /api/login, /api/me …).
   Exposes window.eloraAuth { user, token, ready, onChange(fn) }.
   ========================================================== */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const dialog = $("authDialog");
  const signinBtn = $("signinBtn");
  if (!dialog || !signinBtn) return;

  const TOKEN_KEY = "elora_token";
  let user = null;
  let serverOk = false;
  const listeners = [];
  const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; } };
  const setToken = v => { try { v ? localStorage.setItem(TOKEN_KEY, v) : localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } };

  async function api(url, { method = "GET", body } = {}) {
    const headers = {}; const t = getToken();
    if (body) headers["Content-Type"] = "application/json";
    if (t) headers.Authorization = `Bearer ${t}`;
    const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong."), { status: res.status });
    return data;
  }

  /* ---------- public state ---------- */
  const auth = {
    get user() { return user; },
    get token() { return getToken(); },
    get available() { return serverOk; },
    onChange(fn) { listeners.push(fn); fn(user); }
  };
  window.eloraAuth = auth;
  const emit = () => listeners.forEach(fn => { try { fn(user); } catch (e) { console.error(e); } });

  /* ---------- buttons ---------- */
  const fab = $("accountFab");
  const firstName = u => (u.name || "").split(" ")[0] || "Account";
  function renderButtons() {
    const label = user ? `Hi, ${firstName(user)}` : "Sign in";
    signinBtn.textContent = label; if (fab) fab.textContent = label;
    const aria = user ? `Open my account (${user.name})` : "Sign in or create an account";
    signinBtn.setAttribute("aria-label", aria); if (fab) fab.setAttribute("aria-label", aria);
  }
  if (fab) {
    const sync = () => fab.classList.toggle("show", window.scrollY > 140);
    window.addEventListener("scroll", sync, { passive: true }); sync();
  }

  /* ---------- dialog views ---------- */
  const views = { signin: $("signinForm"), signup: $("signupForm"), account: $("accountView") };
  const tabs = [...dialog.querySelectorAll("[data-tab]")];
  const title = $("authTitle");
  function show(view) {
    Object.entries(views).forEach(([k, el]) => { el.hidden = k !== view; });
    $("authTabs").hidden = view === "account";
    tabs.forEach(t => t.setAttribute("aria-selected", String(t.dataset.tab === view)));
    title.textContent = view === "signup" ? "Create your account" : view === "account" ? "My account" : "Welcome back";
    $("authUnavailable").hidden = serverOk;
    dialog.querySelectorAll(".auth-error").forEach(e => { e.textContent = ""; });
    if (view === "account") fillAccount();
  }
  function open(view) {
    show(view || (user ? "account" : "signin"));
    if (!dialog.open) dialog.showModal();
    const first = dialog.querySelector(`[data-view="${view || (user ? "account" : "signin")}"] input:not([readonly])`);
    if (first) setTimeout(() => first.focus(), 30);
  }
  signinBtn.addEventListener("click", () => open());
  fab && fab.addEventListener("click", () => open());
  dialog.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => dialog.close()));
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });        // click on the backdrop
  tabs.forEach(t => t.addEventListener("click", () => show(t.dataset.tab)));

  document.querySelectorAll("[data-toggle-pass]").forEach(btn => btn.addEventListener("click", () => {
    const input = btn.parentElement.querySelector("input"); const showing = input.type === "text";
    input.type = showing ? "password" : "text"; btn.textContent = showing ? "Show" : "Hide";
    btn.setAttribute("aria-pressed", String(!showing));
  }));

  /* ---------- validation (the server checks again) ---------- */
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function check(form) {
    const f = Object.fromEntries(new FormData(form).entries());
    if ("name" in f && f.name.trim().length < 2) return ["Please enter your name.", "name"];
    if ("phone" in f) { const d = f.phone.replace(/\D/g, ""); if (d.length < 7 || d.length > 15) return ["Please enter a valid phone number.", "phone"]; }
    if ("place" in f && f.place.trim().length < 2) return ["Please enter your place (town or city).", "place"];
    if ("email" in f && f.email.trim() && !EMAIL.test(f.email.trim()) && form.id === "signupForm") return ["Please enter a valid email address.", "email"];
    if (form.id === "signupForm" && f.password.length < 8) return ["Password must be at least 8 characters.", "password"];
    if (form.id === "signinForm" && (!f.email.trim() || !f.password)) return ["Enter your email and password.", f.email.trim() ? "password" : "email"];
    return null;
  }
  async function submit(form, work) {
    const err = form.querySelector(".auth-error"), btn = form.querySelector("[type=submit]");
    err.textContent = "";
    if (!serverOk) { err.textContent = "The ELORA server is not running, so this cannot be used yet."; return; }
    const bad = check(form);
    if (bad) { err.textContent = bad[0]; form.elements[bad[1]]?.focus(); return; }
    btn.disabled = true;
    try { await work(Object.fromEntries(new FormData(form).entries())); }
    catch (e) { err.textContent = e.message; }
    btn.disabled = false;
  }
  function toast(msg) { if (typeof showToast === "function") showToast(msg); }
  function signedIn(data, welcome) {
    setToken(data.token); user = data.user; renderButtons(); emit(); dialog.close(); toast(welcome);
  }

  views.signup.addEventListener("submit", e => { e.preventDefault(); submit(views.signup, async f => {
    const d = await api("/api/signup", { method: "POST", body: { name: f.name, phone: f.phone, place: f.place, email: f.email, password: f.password } });
    views.signup.reset(); signedIn(d, `Welcome, ${firstName(d.user)}! Your account is ready.`);
  }); });
  views.signin.addEventListener("submit", e => { e.preventDefault(); submit(views.signin, async f => {
    const d = await api("/api/login", { method: "POST", body: { email: f.email, password: f.password } });
    views.signin.reset(); signedIn(d, `Welcome back, ${firstName(d.user)}.`);
  }); });

  /* ---------- my account ---------- */
  function fillAccount() {
    if (!user) return;
    const f = $("detailsForm");
    f.elements.name.value = user.name; f.elements.phone.value = user.phone; f.elements.place.value = user.place; f.elements.email.value = user.email;
    const isAdmin = user.role === "admin";
    $("authWho").innerHTML = ""; $("authWho").append(document.createTextNode(user.email));
    if (isAdmin) { const b = document.createElement("span"); b.className = "auth-badge"; b.textContent = "Admin"; $("authWho").append(b); }
    $("adminLink").hidden = !isAdmin; $("detailsFields").hidden = isAdmin;
  }
  $("detailsForm").addEventListener("submit", e => { e.preventDefault(); submit($("detailsForm"), async f => {
    const d = await api("/api/me", { method: "PUT", body: { name: f.name, phone: f.phone, place: f.place } });
    user = d.user; renderButtons(); emit(); toast("Your details were saved.");
  }); });
  $("signOutBtn").addEventListener("click", async () => {
    try { await api("/api/logout", { method: "POST" }); } catch { /* ignore */ }
    setToken(""); user = null; renderButtons(); emit(); dialog.close(); toast("You have signed out.");
  });

  /* ---------- fill the custom-order form for signed-in customers ---------- */
  auth.onChange(u => {
    const form = $("customForm"); if (!form || !u || u.role === "admin") return;
    if (form.elements.name && !form.elements.name.value) form.elements.name.value = u.name;
    if (form.elements.contact && !form.elements.contact.value) form.elements.contact.value = u.phone || u.email;
  });

  /* ---------- start ---------- */
  renderButtons();
  (async () => {
    try {
      const r = await fetch("/api/status", { cache: "no-store" });
      serverOk = r.ok && (await r.json()).ok === true;
    } catch { serverOk = false; }
    if (serverOk && getToken()) {
      try { user = (await api("/api/me")).user; } catch (e) { if (e.status === 401) setToken(""); }
    }
    renderButtons(); emit();
  })();
})();
