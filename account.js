/* ==========================================================
   Sign in / create account / my details — ELORA (Supabase)
   Exposes window.eloraAuth { user, available, onChange(fn), client }.
   ========================================================== */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const dialog = $("authDialog");
  const signinBtn = $("signinBtn");
  if (!dialog || !signinBtn) return;

  const sb = typeof window.getEloraSupabase === "function" ? window.getEloraSupabase() : null;
  const available = Boolean(sb);

  let user = null;
  const listeners = [];

  const auth = {
    get user() { return user; },
    get available() { return available; },
    get client() { return sb; },
    onChange(fn) { listeners.push(fn); fn(user); }
  };
  window.eloraAuth = auth;
  const emit = () => listeners.forEach(fn => { try { fn(user); } catch (e) { console.error(e); } });

  /* ---------- profile loader ---------- */
  async function loadProfile(authUser) {
    if (!authUser || !sb) return null;
    const { data, error } = await sb
      .from("profiles")
      .select("id, email, name, phone, place, role, is_admin, created_at")
      .eq("id", authUser.id)
      .maybeSingle();

    if (error) console.warn("Profile fetch warning:", error.message);

    const isAdmin = Boolean(data?.is_admin) || data?.role === "admin";
    return {
      id: authUser.id,
      email: data?.email || authUser.email || "",
      name: data?.name || authUser.user_metadata?.name || "",
      phone: data?.phone || authUser.user_metadata?.phone || "",
      place: data?.place || authUser.user_metadata?.place || "",
      role: isAdmin ? "admin" : (data?.role || "customer"),
      is_admin: isAdmin,
      createdAt: data?.created_at || authUser.created_at || ""
    };
  }

  /* ---------- buttons ---------- */
  const fab = $("accountFab");
  const firstName = u => ((u?.name || u?.email || "").trim().split(/[\s@]+/)[0]) || "Account";
  function renderButtons() {
    const label = user ? `Hi, ${firstName(user)}` : "Sign in";
    signinBtn.textContent = label;
    if (fab) fab.textContent = label;
    const aria = user ? `Open my account (${user.name || user.email})` : "Sign in or create an account";
    signinBtn.setAttribute("aria-label", aria);
    if (fab) fab.setAttribute("aria-label", aria);
  }
  if (fab) {
    const sync = () => fab.classList.toggle("show", window.scrollY > 140);
    window.addEventListener("scroll", sync, { passive: true });
    sync();
  }

  /* ---------- dialog views ---------- */
  const views = { signin: $("signinForm"), signup: $("signupForm"), account: $("accountView") };
  const tabs = [...dialog.querySelectorAll("[data-tab]")];
  const title = $("authTitle");

  function show(view) {
    Object.entries(views).forEach(([k, el]) => { if (el) el.hidden = k !== view; });
    if ($("authTabs")) $("authTabs").hidden = view === "account";
    tabs.forEach(t => t.setAttribute("aria-selected", String(t.dataset.tab === view)));
    title.textContent = view === "signup" ? "Create your account" : view === "account" ? "My account" : "Welcome back";
    if ($("authUnavailable")) {
      $("authUnavailable").hidden = available;
      if (!available) {
        $("authUnavailable").textContent = "Add your Supabase URL and anon key in supabase-config.js to enable sign-in.";
      }
    }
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
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  tabs.forEach(t => t.addEventListener("click", () => show(t.dataset.tab)));

  document.querySelectorAll("[data-toggle-pass]").forEach(btn => btn.addEventListener("click", () => {
    const input = btn.parentElement.querySelector("input");
    const showing = input.type === "text";
    input.type = showing ? "password" : "text";
    btn.textContent = showing ? "Show" : "Hide";
    btn.setAttribute("aria-pressed", String(!showing));
  }));

  /* ---------- validation ---------- */
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function check(form) {
    const f = Object.fromEntries(new FormData(form).entries());
    if ("name" in f && f.name.trim().length < 2) return ["Please enter your name.", "name"];
    if ("phone" in f) {
      const d = f.phone.replace(/\D/g, "");
      if (d.length < 7 || d.length > 15) return ["Please enter a valid phone number.", "phone"];
    }
    if ("place" in f && f.place.trim().length < 2) return ["Please enter your place (town or city).", "place"];
    if (form.id === "signupForm" && (!f.email || !EMAIL.test(f.email.trim()))) return ["Please enter a valid email address.", "email"];
    if (form.id === "signupForm" && f.password.length < 8) return ["Password must be at least 8 characters.", "password"];
    if (form.id === "signinForm" && (!f.email.trim() || !f.password)) return ["Enter your email and password.", f.email.trim() ? "password" : "email"];
    return null;
  }

  async function submit(form, work) {
    const err = form.querySelector(".auth-error");
    const btn = form.querySelector("[type=submit]");
    err.textContent = "";
    if (!available || !sb) {
      err.textContent = "Supabase is not configured yet in supabase-config.js.";
      return;
    }
    const bad = check(form);
    if (bad) { err.textContent = bad[0]; form.elements[bad[1]]?.focus(); return; }
    btn.disabled = true;
    try { await work(Object.fromEntries(new FormData(form).entries())); }
    catch (e) { err.textContent = e.message || "Authentication failed."; }
    btn.disabled = false;
  }

  function toast(msg) { if (typeof showToast === "function") showToast(msg); }

  async function completeAuth(authUser, welcomeMsg) {
    user = await loadProfile(authUser);
    renderButtons();
    emit();
    dialog.close();
    if (welcomeMsg) toast(welcomeMsg);
  }

  views.signup.addEventListener("submit", e => {
    e.preventDefault();
    submit(views.signup, async f => {
      const cleanEmail = f.email.trim().toLowerCase();
      const { data, error } = await sb.auth.signUp({
        email: cleanEmail,
        password: f.password,
        options: {
          data: {
            name: f.name.trim(),
            phone: f.phone.trim(),
            place: f.place.trim()
          }
        }
      });
      if (error) throw error;

      if (data.user) {
        await sb.from("profiles").upsert({
          id: data.user.id,
          email: cleanEmail,
          name: f.name.trim(),
          phone: f.phone.trim(),
          place: f.place.trim(),
          role: "customer",
          is_admin: false
        }, { onConflict: "id" });
      }

      views.signup.reset();
      if (data.session && data.user) {
        await completeAuth(data.user, `Welcome, ${firstName({ name: f.name.trim(), email: cleanEmail })}! Your account is ready.`);
      } else {
        show("signin");
        views.signin.querySelector(".auth-error").textContent = "Account created! Check your email to confirm (or disable email confirmation in Supabase Auth settings).";
      }
    });
  });

  views.signin.addEventListener("submit", e => {
    e.preventDefault();
    submit(views.signin, async f => {
      const { data, error } = await sb.auth.signInWithPassword({
        email: f.email.trim().toLowerCase(),
        password: f.password
      });
      if (error) throw error;
      views.signin.reset();
      await completeAuth(data.user, `Welcome back, ${firstName(await loadProfile(data.user))}.`);
    });
  });

  /* ---------- my account ---------- */
  function fillAccount() {
    if (!user) return;
    const f = $("detailsForm");
    f.elements.name.value = user.name;
    f.elements.phone.value = user.phone;
    f.elements.place.value = user.place;
    f.elements.email.value = user.email;
    const isAdmin = Boolean(user.is_admin) || user.role === "admin";
    $("authWho").innerHTML = "";
    $("authWho").append(document.createTextNode(user.email));
    if (isAdmin) {
      const b = document.createElement("span");
      b.className = "auth-badge";
      b.textContent = "Admin";
      $("authWho").append(b);
    }
    $("adminLink").hidden = !isAdmin;
    $("detailsFields").hidden = isAdmin;
  }

  $("detailsForm").addEventListener("submit", e => {
    e.preventDefault();
    submit($("detailsForm"), async f => {
      if (!user) throw new Error("Not signed in.");
      const { error } = await sb
        .from("profiles")
        .update({
          name: f.name.trim(),
          phone: f.phone.trim(),
          place: f.place.trim()
        })
        .eq("id", user.id);
      if (error) throw error;
      user = { ...user, name: f.name.trim(), phone: f.phone.trim(), place: f.place.trim() };
      renderButtons();
      emit();
      toast("Your details were saved.");
    });
  });

  $("signOutBtn").addEventListener("click", async () => {
    try { if (sb) await sb.auth.signOut(); } catch { /* ignore */ }
    user = null;
    renderButtons();
    emit();
    dialog.close();
    toast("You have signed out.");
  });

  /* ---------- fill the custom-order form for signed-in customers ---------- */
  auth.onChange(u => {
    const form = $("customForm");
    if (!form || !u || u.role === "admin") return;
    if (form.elements.name && !form.elements.name.value) form.elements.name.value = u.name;
    if (form.elements.contact && !form.elements.contact.value) form.elements.contact.value = u.phone || u.email;
  });

  /* ---------- start ---------- */
  renderButtons();
  (async () => {
    if (!sb) {
      renderButtons();
      emit();
      return;
    }
    const { data: { session } } = await sb.auth.getSession();
    if (session?.user) {
      user = await loadProfile(session.user);
    }
    renderButtons();
    emit();

    sb.auth.onAuthStateChange(async (_event, nextSession) => {
      user = nextSession?.user ? await loadProfile(nextSession.user) : null;
      renderButtons();
      emit();
    });
  })();
})();