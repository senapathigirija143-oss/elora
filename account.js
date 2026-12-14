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
  let pendingSignup = null; // { email, name, phone, place }
  let pendingResetEmail = "";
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
  const views = {
    signin: $("signinForm"),
    signup: $("signupForm"),
    verifySignup: $("verifySignupForm"),
    forgotPassword: $("forgotForm"),
    account: $("accountView")
  };
  const tabs = [...dialog.querySelectorAll("[data-tab]")];
  const title = $("authTitle");
  const forgotStepEmail = $("forgotStepEmail");
  const forgotStepReset = $("forgotStepReset");

  function setError(el, msg) {
    if (!el) return;
    const err = el.matches?.(".auth-error") ? el : el.querySelector?.(".auth-error");
    if (err) err.textContent = msg || "";
  }

  function show(view) {
    Object.entries(views).forEach(([k, el]) => { if (el) el.hidden = k !== view; });
    if ($("authTabs")) $("authTabs").hidden = !(view === "signin" || view === "signup");
    tabs.forEach(t => t.setAttribute("aria-selected", String(t.dataset.tab === view)));

    if (title) {
      if (view === "signup") title.textContent = "Create your account";
      else if (view === "verifySignup") title.textContent = "Verify your email";
      else if (view === "forgotPassword") title.textContent = "Reset password";
      else if (view === "account") title.textContent = "My account";
      else title.textContent = "Welcome back";
    }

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
    const target = view || (user ? "account" : "signin");
    if (target === "forgotPassword" && forgotStepEmail && forgotStepReset) {
      forgotStepEmail.hidden = false;
      forgotStepReset.hidden = true;
    }
    show(target);
    if (!dialog.open) dialog.showModal();
    const first = dialog.querySelector(`[data-view="${target}"] input:not([readonly]):not([type="hidden"])`);
    if (first) setTimeout(() => first.focus(), 30);
  }

  signinBtn.addEventListener("click", () => open());
  fab && fab.addEventListener("click", () => open());
  dialog.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => dialog.close()));
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  tabs.forEach(t => t.addEventListener("click", () => show(t.dataset.tab)));

  dialog.addEventListener("click", e => {
    const btn = e.target.closest("[data-toggle-pass]");
    if (!btn) return;
    const input = btn.parentElement?.querySelector("input");
    if (!input) return;
    const showing = input.type === "text";
    input.type = showing ? "password" : "text";
    btn.textContent = showing ? "Show" : "Hide";
    btn.setAttribute("aria-pressed", String(!showing));
  });

  /* ---------- validation ---------- */
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const OTP_PATTERN = /^\d{6,8}$/;

  function check(form) {
    const f = Object.fromEntries(new FormData(form).entries());
    if (form.id === "signupForm") {
      if ((f.name || "").trim().length < 2) return ["Please enter your name.", "name"];
      const d = (f.phone || "").replace(/\D/g, "");
      if (d.length < 7 || d.length > 15) return ["Please enter a valid phone number.", "phone"];
      if ((f.place || "").trim().length < 2) return ["Please enter your place (town or city).", "place"];
      if (!f.email || !EMAIL.test(f.email.trim())) return ["Please enter a valid email address.", "email"];
      if ((f.password || "").length < 8) return ["Password must be at least 8 characters.", "password"];
    }
    if (form.id === "signinForm") {
      if (!(f.email || "").trim() || !f.password) {
        return ["Enter your email and password.", (f.email || "").trim() ? "password" : "email"];
      }
    }
    if (form.id === "verifySignupForm") {
      if (!OTP_PATTERN.test((f.otp || "").trim())) return ["Enter the OTP from your email.", "otp"];
    }
    if (form.id === "detailsForm") {
      if ((f.name || "").trim().length < 2) return ["Please enter your name.", "name"];
      const d = (f.phone || "").replace(/\D/g, "");
      if (d.length < 7 || d.length > 15) return ["Please enter a valid phone number.", "phone"];
      if ((f.place || "").trim().length < 2) return ["Please enter your place (town or city).", "place"];
    }
    return null;
  }

  async function submit(form, work) {
    const err = form.querySelector(".auth-error");
    const btn = form.querySelector("[type=submit]");
    if (err) err.textContent = "";
    if (!available || !sb) {
      if (err) err.textContent = "Supabase is not configured yet in supabase-config.js.";
      return;
    }
    const bad = check(form);
    if (bad) {
      if (err) err.textContent = bad[0];
      form.elements[bad[1]]?.focus();
      return;
    }
    if (btn) btn.disabled = true;
    try { await work(Object.fromEntries(new FormData(form).entries())); }
    catch (e) { if (err) err.textContent = e.message || "Authentication failed."; }
    if (btn) btn.disabled = false;
  }

  function toast(msg) { if (typeof showToast === "function") showToast(msg); }

  async function upsertCustomerProfile(authUser, details) {
    if (!authUser || !sb || !details) return;
    await sb.from("profiles").upsert({
      id: authUser.id,
      email: details.email,
      name: details.name,
      phone: details.phone,
      place: details.place,
      role: "customer",
      is_admin: false
    }, { onConflict: "id" });
  }

  async function completeAuth(authUser, welcomeMsg) {
    user = await loadProfile(authUser);
    renderButtons();
    emit();
    dialog.close();
    if (welcomeMsg) toast(welcomeMsg);
  }

  /* ---------- 1. Create account -> sends OTP ---------- */
  views.signup?.addEventListener("submit", e => {
    e.preventDefault();
    submit(views.signup, async f => {
      const cleanEmail = f.email.trim().toLowerCase();
      const details = {
        email: cleanEmail,
        name: f.name.trim(),
        phone: f.phone.trim(),
        place: f.place.trim()
      };

      const { data, error } = await sb.auth.signUp({
        email: cleanEmail,
        password: f.password,
        options: {
          data: {
            name: details.name,
            phone: details.phone,
            place: details.place
          }
        }
      });
      if (error) throw error;

      pendingSignup = details;
      views.signup.reset();

      // If email confirmation is turned off and Supabase returned an active session right away:
      if (data.session && data.user) {
        await upsertCustomerProfile(data.user, details);
        pendingSignup = null;
        await completeAuth(data.user, `Welcome, ${firstName(details)}! Your account is ready.`);
        return;
      }

      // Normal OTP flow: show OTP input inside the modal
      const hint = $("signupOtpHint");
      if (hint) hint.textContent = `Enter the verification code sent to ${cleanEmail}.`;
      views.verifySignup?.reset();
      show("verifySignup");
      setError(views.verifySignup, "OTP sent! Check your email inbox.");
    });
  });

  /* ---------- 2. Verify sign-up OTP ---------- */
  views.verifySignup?.addEventListener("submit", e => {
    e.preventDefault();
    submit(views.verifySignup, async f => {
      if (!pendingSignup?.email) throw new Error("Sign-up session expired. Please fill out Create account again.");
      const token = f.otp.trim();
      const { data, error } = await sb.auth.verifyOtp({
        email: pendingSignup.email,
        token,
        type: "signup"
      });
      if (error) throw error;

      const signedInUser = data?.user || (await sb.auth.getUser())?.data?.user;
      if (signedInUser) {
        await upsertCustomerProfile(signedInUser, pendingSignup);
      }
      const welcomeName = firstName(pendingSignup);
      pendingSignup = null;
      views.verifySignup.reset();
      await completeAuth(signedInUser, `Email verified! Welcome, ${welcomeName}.`);
    });
  });

  $("resendSignupOtpBtn")?.addEventListener("click", async () => {
    if (!pendingSignup?.email || !sb) return;
    const btn = $("resendSignupOtpBtn");
    btn.disabled = true;
    try {
      const { error } = await sb.auth.resend({ type: "signup", email: pendingSignup.email });
      if (error) throw error;
      setError(views.verifySignup, "A new OTP has been sent to your email.");
    } catch (e) {
      setError(views.verifySignup, e.message || "Could not resend OTP.");
    }
    btn.disabled = false;
  });

  /* ---------- 3. Sign in with Email + Password ---------- */
  views.signin?.addEventListener("submit", e => {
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

  /* ---------- 4. Forgot password: Send OTP -> Verify OTP + New Password Twice ---------- */
  $("openForgotBtn")?.addEventListener("click", () => {
    const typedEmail = views.signin?.elements?.email?.value.trim().toLowerCase() || "";
    views.forgotPassword?.reset();
    if (views.forgotPassword?.elements?.email) {
      views.forgotPassword.elements.email.value = typedEmail;
    }
    pendingResetEmail = "";
    open("forgotPassword");
  });

  $("backToSigninBtn")?.addEventListener("click", () => {
    pendingResetEmail = "";
    show("signin");
  });

  $("sendResetOtpBtn")?.addEventListener("click", async () => {
    if (!available || !sb || !views.forgotPassword) return;
    const emailInput = views.forgotPassword.elements.email;
    const cleanEmail = (emailInput?.value || "").trim().toLowerCase();
    setError(views.forgotPassword, "");

    if (!cleanEmail || !EMAIL.test(cleanEmail)) {
      setError(views.forgotPassword, "Enter your registered email address.");
      emailInput?.focus();
      return;
    }

    const sendBtn = $("sendResetOtpBtn");
    sendBtn.disabled = true;
    try {
      const { error } = await sb.auth.resetPasswordForEmail(cleanEmail);
      if (error) throw error;
      pendingResetEmail = cleanEmail;
      if (forgotStepEmail) forgotStepEmail.hidden = true;
      if (forgotStepReset) forgotStepReset.hidden = false;
      const hint = $("resetOtpHint");
      if (hint) hint.textContent = `Enter the OTP sent to ${cleanEmail} and enter your new password twice.`;
      setError(views.forgotPassword, "Recovery OTP sent! Check your email.");
      views.forgotPassword.elements.otp?.focus();
    } catch (e) {
      setError(views.forgotPassword, e.message || "Could not send recovery OTP.");
    }
    sendBtn.disabled = false;
  });

  $("confirmResetBtn")?.addEventListener("click", async () => {
    if (!available || !sb || !views.forgotPassword) return;
    const f = views.forgotPassword.elements;
    const token = (f.otp?.value || "").trim();
    const p1 = f.newPassword1?.value || "";
    const p2 = f.newPassword2?.value || "";
    setError(views.forgotPassword, "");

    if (!pendingResetEmail) {
      setError(views.forgotPassword, "Please enter your email and request a reset OTP first.");
      return;
    }
    if (!OTP_PATTERN.test(token)) {
      setError(views.forgotPassword, "Enter the recovery OTP from your email.");
      f.otp?.focus();
      return;
    }
    if (p1.length < 8) {
      setError(views.forgotPassword, "New password must be at least 8 characters.");
      f.newPassword1?.focus();
      return;
    }
    if (p1 !== p2) {
      setError(views.forgotPassword, "Both new passwords must match. Please enter them again.");
      f.newPassword2?.focus();
      return;
    }

    const confirmBtn = $("confirmResetBtn");
    confirmBtn.disabled = true;
    try {
      const { error: otpErr } = await sb.auth.verifyOtp({
        email: pendingResetEmail,
        token,
        type: "recovery"
      });
      if (otpErr) throw otpErr;

      const { error: upErr } = await sb.auth.updateUser({ password: p1 });
      if (upErr) throw upErr;

      const savedEmail = pendingResetEmail;
      pendingResetEmail = "";
      await sb.auth.signOut();
      user = null;
      renderButtons();
      emit();

      views.signin?.reset();
      if (views.signin?.elements?.email) views.signin.elements.email.value = savedEmail;
      show("signin");
      setError(views.signin, "Password updated! Sign in with your new password.");
      toast("Password updated.");
    } catch (e) {
      setError(views.forgotPassword, e.message || "Password reset failed.");
    }
    confirmBtn.disabled = false;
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

  $("detailsForm")?.addEventListener("submit", e => {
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

  $("signOutBtn")?.addEventListener("click", async () => {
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