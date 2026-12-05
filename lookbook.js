/* ==========================================================
   Lookbook hero — ELORA collections
   Scrolling through .lookbook-track steps through the looks:
   the open look is large and sharp in front, earlier looks recede
   behind it (smaller, softer, fainter). Prev/next buttons, arrow keys,
   a horizontal swipe and clicking a figure all just scroll to a step,
   so the scroll position is the single source of truth.
   ========================================================== */
(async () => {
  "use strict";

  async function loadLooks() {
    const fallback = Array.isArray(window.ELORA_LOOKS) ? window.ELORA_LOOKS : [];
    if (window.location.protocol === "file:") return fallback;

    try {
      const response = await fetch("/api/catalog", { signal: AbortSignal.timeout(2000) });
      if (response.ok) {
        const { looks } = await response.json();
        if (Array.isArray(looks) && looks.length) return looks;
      }
    } catch {
      return fallback;
    }
    return fallback;
  }

  const AUTOPLAY_MS = typeof window.ELORA_AUTOPLAY_MS === "number" ? window.ELORA_AUTOPLAY_MS : 3600;   // 0 = off
  const IDLE_MS = 6000;   // after you scroll, click or swipe, the loop waits this long before moving again

  /* Depth slots, measured from the reference recording (front figure first).
     x = centre as a share of the stage width, y = top edge as a share of its height. */
  const SLOTS = {
    desktop: { x: [.29, .60, .76, .86, .92, .96], y: [.11, .19, .25, .30, .34, .37] },
    phone:   { x: [.36, .68, .82, .91, .97, 1.0], y: [.15, .22, .27, .31, .34, .36] }
  };
  const SCALE   = [1, .667, .475, .37, .30, .24];
  const BLUR    = [0, 0, .6, 1.8, 3.2, 4.6];
  const OPACITY = [1, 1, .95, .7, .5, .35];

  const track = document.querySelector("[data-lookbook-track]");
  const root = track && track.querySelector("[data-lookbook]");
  if (!track || !root) return;
  const LOOKS = await loadLooks();
  if (!LOOKS.length) { console.warn("Lookbook: no looks found — is looks.js loaded before lookbook.js?"); return; }
  const stage = root.querySelector("[data-stage]");
  const figuresEl = root.querySelector("[data-figures]");
  const productsEl = root.querySelector("[data-products]");
  const captionsEl = root.querySelector("[data-captions]");
  const progressEl = root.querySelector("[data-progress]");
  const liveEl = root.querySelector("[data-live]");
  const prevBtn = root.querySelector('[data-dir="-1"]');
  const nextBtn = root.querySelector('[data-dir="1"]');

  const n = LOOKS.length;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pad = v => String(v).padStart(2, "0");
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const liked = new Set();
  track.style.setProperty("--n", n);

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  const svg = d => {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); s.append(p); return s;
  };
  const HEART = "M12 20.5S4 15.2 4 9.4A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.4c0 5.8-8 11.1-8 11.1z";
  const PLUS = "M12 5v14M5 12h14";
  const money = v => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v);

  function loadPhoto(image, source, fallback) {
    if (source) image.addEventListener("error", () => { image.src = fallback; }, { once: true });
    image.src = source || fallback;
  }

  /* ---- build ---- */
  const figures = LOOKS.map((look, i) => {
    const b = el("button", "lb-figure");
    b.type = "button";
    b.setAttribute("aria-label", `Look ${pad(i + 1)}: ${look.product.name}`);
    const img = new Image();
    img.alt = look.alt; img.width = look.w; img.height = look.h; img.decoding = "async"; img.draggable = false;
    loadPhoto(img, look.figureSource, look.figure);
    b.append(img); figuresEl.append(b); return b;
  });

  const pairs = LOOKS.map(look => {
    const pair = el("div", "lb-pair");
    // product card
    const card = el("div", "lb-card");
    const heart = el("button", "lb-icon-btn lb-heart"); heart.type = "button";
    heart.setAttribute("aria-label", `Save ${look.product.name}`); heart.setAttribute("aria-pressed", "false"); heart.append(svg(HEART));
    heart.addEventListener("click", () => {
      const on = !liked.has(look.product.id); on ? liked.add(look.product.id) : liked.delete(look.product.id);
      heart.setAttribute("aria-pressed", String(on));
    });
    const imgWrap = el("div", "lb-card-img"); const pi = new Image(); pi.alt = ""; pi.loading = "lazy"; imgWrap.append(pi);
    loadPhoto(pi, look.figureSource, look.product.image);
    const info = el("div", "lb-card-info"); const txt = el("div");
    txt.append(el("p", "lb-card-name", look.product.name), el("p", "lb-card-price", money(look.product.price)));
    const add = el("button", "lb-icon-btn"); add.type = "button"; add.setAttribute("aria-label", `Add ${look.product.name} to bag`); add.append(svg(PLUS));
    add.addEventListener("click", () => {
      if (window.eloraCart) window.eloraCart.add(
        { id: look.product.id, name: look.product.name, price: look.product.price, image: look.product.image },
        document.querySelector('.lb-figure[aria-current="true"] img')
      );
    });
    info.append(txt, add); card.append(heart, imgWrap, info);
    // detail card
    const dcard = el("div", "lb-card"); const dWrap = el("div", "lb-card-img"); const di = new Image(); di.alt = look.detail.alt; di.loading = "lazy"; dWrap.append(di);
    loadPhoto(di, look.detail.imageSource, look.detail.image);
    const dInfo = el("div", "lb-card-info"); const dTxt = el("div"); dTxt.append(el("p", "lb-card-name", look.detail.label), el("p", "lb-card-text", look.detail.text)); dInfo.append(dTxt);
    dcard.append(dWrap, dInfo);
    pair.append(card, dcard); productsEl.append(pair); return pair;
  });

  const captions = LOOKS.map((look, i) => {
    const c = el("div", "lb-caption");
    const link = el("a", "lb-link", "Shop the look ↓"); link.href = "#productGrid";
    c.append(el("p", "lb-script", look.caption), el("p", "lb-number", `LOOK ${pad(i + 1)}`), link);
    captionsEl.append(c); return c;
  });

  /* ---- geometry ---- */
  let W = 0, H = 0, phone = false;
  const aspectMax = Math.max(...LOOKS.map(l => l.w / l.h));

  function measure() {
    const r = stage.getBoundingClientRect(); W = r.width; H = r.height;
    phone = window.matchMedia("(max-width: 800px)").matches;
    const byHeight = H * (phone ? .62 : .68);
    const byWidth = (W * (phone ? .66 : .56)) / aspectMax;
    stage.style.setProperty("--fh", Math.round(Math.min(byHeight, byWidth)));
  }

  function slotPose(d) {
    const s = SLOTS[phone ? "phone" : "desktop"]; const k = Math.min(d, 5);
    const hidden = d > 5;
    return { x: s.x[k] * W, y: s.y[k] * H, s: SCALE[k], blur: BLUR[k], op: hidden ? 0 : OPACITY[k], z: 20 - d };
  }
  const enterPose = () => ({ x: -.2 * W, y: (SLOTS[phone ? "phone" : "desktop"].y[0] - .05) * H, s: 1.3, blur: 12, op: 0 });

  function apply(fig, p, instant) {
    if (instant) fig.style.transition = "none";
    fig.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translateX(-50%) scale(${p.s})`;
    fig.style.filter = `blur(${p.blur}px)`;
    fig.style.opacity = p.op;
    if (p.z !== undefined) fig.style.zIndex = p.z;
    if (instant) { void fig.offsetWidth; fig.style.transition = ""; }
  }

  /* ---- state ---- */
  let index = -1;
  const timers = new Map();
  let liveTimer = 0;

  function show(next, step) {
    if (next === index) return;
    const prev = index;
    const first = prev < 0;
    index = next;
    const delta = first ? 0 : (step === undefined ? next - prev : step);   // signed number of steps around the loop

    figures.forEach((fig, i) => {
      const dNew = (next - i + n) % n;
      const pose = slotPose(dNew);
      clearTimeout(timers.get(fig));
      if (first || reduceMotion) { apply(fig, pose, true); }
      else {
        const dOld = (prev - i + n) % n;
        if (delta > 0 && dOld + delta >= n) {            // wraps to the front: glide in from the left
          apply(fig, enterPose(), true); apply(fig, pose, false);
        } else if (delta < 0 && dOld + delta < 0) {      // wraps to the back: fade out, travel, fade back in
          const target = pose.op; apply(fig, { ...pose, op: 0 }, false);
          timers.set(fig, setTimeout(() => { fig.style.opacity = target; }, 520));
        } else apply(fig, pose, false);
      }
      fig.setAttribute("aria-current", String(dNew === 0));
      fig.tabIndex = dNew === 0 ? -1 : 0;
    });
    pairs.forEach((p, i) => p.classList.toggle("is-active", i === next));
    captions.forEach((c, i) => c.classList.toggle("is-active", i === next));
    if (progressEl) progressEl.style.setProperty("--p", String((next + 1) / n));
    if (liveEl && !first) {
      clearTimeout(liveTimer);
      liveTimer = setTimeout(() => { liveEl.textContent = `Look ${next + 1} of ${n}: ${LOOKS[next].product.name}`; }, 300);
    }
  }

  /* ---- scroll position and index stay in sync ---- */
  let lockUntil = 0;        // ignore scroll events caused by our own scrollTo
  let pausedUntil = 0;      // the loop waits while the visitor is interacting

  function stickyTop() { return parseFloat(getComputedStyle(root).top) || 0; }
  function isPinned() { return Math.abs(root.getBoundingClientRect().top - stickyTop()) < 1.5; }
  function progress() {
    const t = track.getBoundingClientRect(), s = root.getBoundingClientRect();
    const total = t.height - s.height;
    return total > 0 ? clamp01((stickyTop() - t.top) / total) : 0;
  }
  function indexFromScroll() { return Math.round(progress() * (n - 1)); }
  function targetTop(i) {
    const t = track.getBoundingClientRect(), s = root.getBoundingClientRect();
    return window.scrollY + t.top - stickyTop() + (i / Math.max(1, n - 1)) * (t.height - s.height);
  }
  // While the stage is pinned, moving the page is invisible, so we keep scroll matched to the look.
  function syncScroll(i, auto) {
    const pinned = isPinned();
    if (auto && !pinned) return;                       // the loop never scrolls the page by itself
    lockUntil = performance.now() + (pinned ? 250 : 1100);
    window.scrollTo({ top: targetTop(i), behavior: pinned || reduceMotion ? "instant" : "smooth" });
  }
  // One step around the loop: after the last look comes the first, and before the first comes the last.
  function go(step, { auto = false } = {}) {
    if (n < 2) return;
    if (!auto) pausedUntil = performance.now() + IDLE_MS;
    const next = (index + step + n) % n;
    show(next, step);
    syncScroll(next, auto);
  }

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (performance.now() < lockUntil) return;
    pausedUntil = performance.now() + IDLE_MS;
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; const i = indexFromScroll(); if (i !== index) show(i, i - index); });
  }, { passive: true });

  function relayout() { measure(); const i = index; figures.forEach((f, k) => apply(f, slotPose((i - k + n) % n), true)); }
  window.addEventListener("resize", relayout, { passive: true });

  /* ---- input: buttons, figures, keys, swipe ---- */
  prevBtn && prevBtn.addEventListener("click", () => go(-1));
  nextBtn && nextBtn.addEventListener("click", () => go(1));
  figures.forEach((fig, i) => fig.addEventListener("click", () => {
    if (i === index) return;
    const behind = (index - i + n) % n;                // how many places back this look is
    go(-behind);                                       // bring it to the front
  }));

  root.addEventListener("keydown", e => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  });

  let swipe = null;
  stage.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") { swipe = { x: e.clientX, y: e.clientY }; pausedUntil = performance.now() + IDLE_MS; } });
  stage.addEventListener("pointerup", e => {
    if (!swipe) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y; swipe = null;
    if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
  });
  stage.addEventListener("pointercancel", () => { swipe = null; });

  /* ---- the loop: keeps going round while the stage is pinned and nobody is interacting ---- */
  let inView = false, hovering = false;
  if (window.IntersectionObserver) new IntersectionObserver(entries => { inView = entries[0].isIntersecting; }, { threshold: .4 }).observe(root);
  else inView = true;
  root.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") hovering = true; });
  root.addEventListener("pointerleave", () => { hovering = false; });
  root.addEventListener("focusin", () => { hovering = true; });
  root.addEventListener("focusout", () => { hovering = false; });

  if (AUTOPLAY_MS > 0 && !reduceMotion && n > 1) {
    setInterval(() => {
      if (document.hidden || !inView || hovering) return;
      if (performance.now() < pausedUntil || !isPinned()) return;
      go(1, { auto: true });
    }, AUTOPLAY_MS);
  }

  measure();
  show(Math.min(n - 1, Math.max(0, indexFromScroll())));
  if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  if (window.ResizeObserver) new ResizeObserver(() => relayout()).observe(stage);
})();
