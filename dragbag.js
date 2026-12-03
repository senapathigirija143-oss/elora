/* ==========================================================
   Drag a piece onto the Bag.
   Mouse: press, drag, drop on the Bag button (navbar or floating).
   Touch: press and hold a moment, then drag.
   Works on the product grid and on the lookbook garment.
   The + / Add to bag buttons keep working exactly as before.
   ========================================================== */
(() => {
  "use strict";
  const MOVE = 7;            // px before a press becomes a drag
  const HOLD_MS = 320;       // touch: hold this long before dragging
  const HIT_PAD = 22;        // forgiving drop area around the Bag button
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let drag = null;           // the drag in progress
  let swallowClick = false;

  /* ---- what is under the pointer, and which product is it? ---- */
  function resolve(target) {
    if (!(target instanceof Element)) return null;

    const gridImage = target.closest(".product-image");
    if (gridImage && !target.closest(".add-button")) {
      const btn = gridImage.querySelector("[data-add]"), img = gridImage.querySelector("img");
      if (btn && img) return { img, wrap: gridImage, add: () => window.addToCart(Number(btn.dataset.add)) };
    }

    const looks = window.ELORA_LOOKS, figures = [...document.querySelectorAll(".lb-figure")];
    const activeIdx = figures.findIndex(f => f.getAttribute("aria-current") === "true");
    const product = looks && activeIdx >= 0 && looks[activeIdx] && looks[activeIdx].product;
    if (!product || !window.eloraCart) return null;

    const fig = target.closest('.lb-figure[aria-current="true"]');
    const card = target.closest(".lb-pair.is-active .lb-card:first-child .lb-card-img");
    const wrap = fig || card, img = wrap && wrap.querySelector("img");
    if (!wrap || !img) return null;
    return { img, wrap, add: () => window.eloraCart.add({ id: product.id, name: product.name, price: product.price, image: product.image }) };
  }

  /* ---- where can it be dropped? ---- */
  function targets() {
    const list = [], nav = document.getElementById("cartToggle"), fab = document.getElementById("bagFab");
    if (nav) { const r = nav.getBoundingClientRect(); if (r.bottom > 0 && r.top < window.innerHeight) list.push(nav); }
    if (fab && fab.classList.contains("show")) list.push(fab);
    return list;
  }
  const inside = (r, x, y) => x >= r.left - HIT_PAD && x <= r.right + HIT_PAD && y >= r.top - HIT_PAD && y <= r.bottom + HIT_PAD;
  const overTarget = (x, y) => drag.targets.find(t => inside(t.getBoundingClientRect(), x, y)) || null;

  /* ---- pointer handling ---- */
  document.addEventListener("pointerdown", e => {
    if (drag || (e.pointerType === "mouse" && e.button !== 0)) return;
    const hit = resolve(e.target); if (!hit) return;
    const touch = e.pointerType !== "mouse";
    drag = { hit, pid: e.pointerId, x0: e.clientX, y0: e.clientY, touch, armed: !touch, started: false, ghost: null, hover: null, targets: [], pressed: e.target };
    if (touch) drag.timer = setTimeout(() => { if (drag) { drag.armed = true; if (navigator.vibrate) navigator.vibrate(12); } }, HOLD_MS);
  }, true);

  document.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const dist = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0);
    if (!drag.started) {
      if (!drag.armed) { if (drag.touch && dist > MOVE) cancel(); return; }       // moved before the hold: it is a scroll or swipe
      if (dist < MOVE) return;
      begin(e);
    }
    placeGhost(e.clientX, e.clientY);
    const over = overTarget(e.clientX, e.clientY);
    if (over !== drag.hover) {
      if (drag.hover) drag.hover.classList.remove("bag-drop-hover");
      if (over) over.classList.add("bag-drop-hover");
      drag.hover = over;
      drag.ghost.style.setProperty("--s", over ? ".55" : ".9");
      placeGhost(e.clientX, e.clientY);
    }
  });

  // capture phase: when a drag ends, other pointerup listeners (such as the lookbook swipe) never see it
  document.addEventListener("pointerup", e => {
    if (!drag || e.pointerId !== drag.pid) return;
    if (!drag.started) { cancel(); return; }
    e.stopPropagation();
    finish(e.clientX, e.clientY);
  }, true);
  document.addEventListener("pointercancel", e => { if (drag && e.pointerId === drag.pid) cancel(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && drag) cancel(); });
  window.addEventListener("blur", () => { if (drag) cancel(); });

  // keep the page from scrolling, and the browser from starting its own image drag, while carrying a piece
  document.addEventListener("touchmove", e => { if (drag && drag.started) e.preventDefault(); }, { passive: false });
  document.addEventListener("contextmenu", e => { if (drag && drag.touch) e.preventDefault(); });
  document.addEventListener("dragstart", e => { if (e.target instanceof Element && e.target.closest(".product-image, .lb-figure, .lb-card-img")) e.preventDefault(); });
  document.addEventListener("click", e => { if (swallowClick) { e.stopPropagation(); e.preventDefault(); swallowClick = false; } }, true);

  // small tooltip so people discover the feature
  document.addEventListener("pointerover", e => {
    const hit = resolve(e.target);
    if (hit && !hit.wrap.title) hit.wrap.title = "Drag onto the Bag to add";
  });

  /* ---- drag lifecycle ---- */
  function begin(e) {
    const { img, wrap } = drag.hit, r = img.getBoundingClientRect();
    const k = Math.min(1, 150 / Math.max(r.width, r.height));
    const ghost = new Image();
    ghost.src = img.currentSrc || img.src; ghost.alt = ""; ghost.className = "drag-ghost";
    Object.assign(ghost.style, { width: r.width * k + "px", height: r.height * k + "px" });
    ghost.style.setProperty("--s", ".9");
    document.body.append(ghost);
    drag.ghost = ghost; drag.size = [r.width * k, r.height * k]; drag.srcRect = r;
    drag.targets = targets();
    drag.targets.forEach(t => t.classList.add("bag-drop-ready"));
    wrap.classList.add("drag-src");
    document.body.classList.add("is-dragging-bag");
    drag.started = true;
    try { drag.pressed.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  }
  function placeGhost(x, y) {
    const [w, h] = drag.size;
    drag.ghost.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px) scale(var(--s, .9)) rotate(-4deg)`;
  }
  function cleanup() {
    if (!drag) return;
    clearTimeout(drag.timer);
    drag.targets.forEach(t => t.classList.remove("bag-drop-ready", "bag-drop-hover"));
    if (drag.hit) drag.hit.wrap.classList.remove("drag-src");
    document.body.classList.remove("is-dragging-bag");
    try { drag.pressed.releasePointerCapture(drag.pid); } catch { /* ignore */ }
    drag = null;
  }
  function cancel() {
    if (!drag) return;
    const d = drag, ghost = d.ghost; cleanup();
    if (ghost) ghost.remove();
    if (d.started) swallowClick = true, setTimeout(() => { swallowClick = false; }, 0);
  }
  function finish(x, y) {
    const d = drag, target = overTarget(x, y), ghost = d.ghost;
    cleanup();
    swallowClick = true; setTimeout(() => { swallowClick = false; }, 0);

    if (target) {                                           // dropped on the Bag: squeeze in
      d.hit.add();
      if (reduceMotion || !ghost.animate) { ghost.remove(); return; }
      const t = target.getBoundingClientRect(), [w, h] = d.size;
      const cx = t.left + t.width / 2 - w / 2, cy = t.top + t.height / 2 - h / 2;
      ghost.animate([
        { transform: ghost.style.transform },
        { transform: `translate(${cx}px, ${cy}px) scale(.3, .42) rotate(5deg)`, opacity: 1, offset: .65 },
        { transform: `translate(${cx}px, ${cy}px) scale(.06, .14) rotate(0deg)`, opacity: .1 }
      ], { duration: 420, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }).onfinish = () => ghost.remove();
    } else {                                                // dropped elsewhere: float back
      if (reduceMotion || !ghost.animate) { ghost.remove(); return; }
      const r = d.srcRect, [w, h] = d.size;
      ghost.animate([
        { transform: ghost.style.transform },
        { transform: `translate(${r.left + (r.width - w) / 2}px, ${r.top + (r.height - h) / 2}px) scale(1) rotate(0deg)`, opacity: .7 }
      ], { duration: 320, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" }).onfinish = () => ghost.remove();
    }
  }
})();
