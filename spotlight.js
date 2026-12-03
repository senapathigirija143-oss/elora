/* ==========================================================
   Spotlight Carousel — ELORA collections
   Vanilla JS, no dependencies. Renders into [data-spotlight].
   ========================================================== */
(() => {
  "use strict";

  /* ---- Slide data: edit this list to change the gallery -------------------
     focus     = object-position when the frame is open (wide)
     miniFocus = object-position when the frame is a narrow preview
     link      = optional { href, label }
     Image files live in images/spotlight/ (web-sized copies; originals untouched). */
  const SLIDES = [
    {
      id: "scattered-motifs",
      src: "images/spotlight/scattered-motifs.webp", width: 900, height: 1200,
      alt: "Black oversized T-shirt scattered with small embroidered hearts, bows, flower sprigs and a bouquet in pink, red and sage-green thread.",
      label: "Embroidered details",
      title: "Scattered Motifs",
      text: "Tiny hearts, ribbon bows and flower sprigs drift across a black oversized tee, stitched in pink, red and soft green.",
      focus: "50% 32%", miniFocus: "78% 50%",
      link: { href: "#productGrid", label: "Shop the pieces" }
    },
    {
      id: "wildflower-bouquet",
      src: "images/spotlight/wildflower-bouquet.webp", width: 900, height: 1200,
      alt: "Close-up of a small embroidered bouquet of roses, buds and leaves in red, purple, pink and green thread on a white shirt.",
      label: "Floral embroidery",
      title: "Wildflower Bouquet",
      text: "A small embroidered bouquet of roses, buds and leaves in layered colour, set at the chest of a white shirt.",
      focus: "46% 42%", miniFocus: "42% 50%",
      link: { href: "#productGrid", label: "Shop the pieces" }
    },
    {
      id: "on-the-hoop",
      src: "images/spotlight/on-the-hoop.webp", width: 675, height: 1200,
      alt: "Hands stitching a flower wreath in an embroidery hoop, with traced floral patterns pinned to a cream shirt and skeins of thread beside it.",
      label: "Behind the scenes",
      title: "On the Hoop",
      text: "Traced floral patterns wait on a cream shirt while a wreath of flowers takes shape, stitch by stitch, in the hoop.",
      focus: "50% 62%", miniFocus: "54% 50%",
      link: { href: "#custom", label: "Request a custom piece" }
    },
    {
      id: "monstera-line",
      src: "images/spotlight/monstera-line.webp", width: 736, height: 1104,
      alt: "White short-sleeve shirt with a single continuous green line embroidered into a monstera leaf, and a small script name near the chest.",
      label: "Line embroidery",
      title: "One Line, One Leaf",
      text: "A single unbroken green line loops down the front of a white shirt and opens into a monstera leaf.",
      focus: "50% 55%", miniFocus: "39% 50%",
      link: { href: "#custom", label: "Request a custom piece" }
    },
    {
      id: "reaching-hands",
      src: "images/spotlight/reaching-hands.webp", width: 901, height: 1200,
      alt: "Back of a white oversized shirt with two outlined hands reaching toward each other, embroidered in dark thread.",
      label: "Line embroidery",
      title: "The Reaching Hands",
      text: "Two outlined hands stretch toward one another, drawn in dark thread across the back of a white shirt.",
      focus: "50% 55%", miniFocus: "52% 50%"
    }
  ];
  const START_INDEX = 1;
  const SWIPE_DISTANCE = 44;   // px
  /* ------------------------------------------------------------------------ */

  const root = document.querySelector("[data-spotlight]");
  const rail = root && root.querySelector("[data-rail]");
  if (!root || !rail || !SLIDES.length) return;

  const countEl = root.querySelector("[data-current]");
  const totalEl = root.querySelector("[data-total]");
  const progressEl = root.querySelector("[data-progress]");
  const liveEl = root.querySelector("[data-live]");
  const prevBtn = root.querySelector('[data-dir="-1"]');
  const nextBtn = root.querySelector('[data-dir="1"]');

  const total = SLIDES.length;
  const pad = n => String(n).padStart(2, "0");

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  /* ---- build ---- */
  const cards = SLIDES.map((slide, i) => {
    const li = el("li", "spotlight-card");
    li.dataset.index = i;
    li.dataset.slide = slide.id;
    li.style.setProperty("--pos", slide.focus || "50% 50%");
    li.style.setProperty("--pos-mini", slide.miniFocus || slide.focus || "50% 50%");

    const trigger = el("button", "spotlight-trigger");
    trigger.type = "button";
    trigger.setAttribute("aria-label", `${slide.title}, image ${i + 1} of ${total}`);

    const img = new Image();
    img.className = "spotlight-img";
    img.alt = slide.alt;
    img.width = slide.width;
    img.height = slide.height;
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      console.warn(`Spotlight: image not found → ${slide.src}`);
    });
    img.src = slide.src;
    trigger.append(img);

    const index = el("span", "spotlight-index", pad(i + 1));
    index.setAttribute("aria-hidden", "true");

    const caption = el("div", "spotlight-caption");
    caption.append(
      el("p", "spotlight-label", `${pad(i + 1)} — ${slide.label}`),
      el("h3", "spotlight-title", slide.title),
      el("p", "spotlight-text", slide.text)
    );
    if (slide.link) {
      const a = el("a", "spotlight-link", slide.link.label);
      a.href = slide.link.href;
      caption.append(a);
    }

    li.append(trigger, index, caption);
    return li;
  });

  rail.append(...cards);
  if (totalEl) totalEl.textContent = pad(total);

  /* ---- state ---- */
  let index = -1;
  let liveTimer = 0;

  function select(next, { focus = false } = {}) {
    if (next < 0 || next >= total) return;

    if (next !== index) {
      index = next;
      cards.forEach((card, n) => {
        const d = Math.abs(n - index);
        const trigger = card.firstElementChild;
        card.dataset.state = d === 0 ? "active" : "inactive";
        card.dataset.near = d <= 1 ? "true" : "false";
        card.style.setProperty("--z", String(20 - d));   // stack falls away from the open frame
        trigger.tabIndex = d === 0 ? 0 : -1;             // roving tabindex; arrows move between frames
        if (d === 0) trigger.setAttribute("aria-current", "true");
        else trigger.removeAttribute("aria-current");
      });

      if (countEl) countEl.textContent = pad(index + 1);
      if (progressEl) progressEl.style.setProperty("--p", String((index + 1) / total));
      if (prevBtn) prevBtn.setAttribute("aria-disabled", String(index === 0));
      if (nextBtn) nextBtn.setAttribute("aria-disabled", String(index === total - 1));

      if (liveEl) {            // debounce so rapid changes announce only the last one
        clearTimeout(liveTimer);
        liveTimer = setTimeout(() => {
          liveEl.textContent = `Showing image ${index + 1} of ${total}: ${SLIDES[index].title}`;
        }, 250);
      }
    }

    if (focus) cards[index].firstElementChild.focus({ preventScroll: true });
  }

  /* ---- click / tap ---- */
  let suppressClick = false;

  rail.addEventListener("click", event => {
    if (suppressClick) return;
    const trigger = event.target.closest(".spotlight-trigger");
    if (!trigger) return;
    select(Number(trigger.parentElement.dataset.index));
  });

  [prevBtn, nextBtn].forEach(btn => {
    if (btn) btn.addEventListener("click", () => select(index + Number(btn.dataset.dir)));
  });

  /* ---- keyboard ---- */
  rail.addEventListener("keydown", event => {
    if (!event.target.closest(".spotlight-trigger")) return;
    let target = null;
    if (event.key === "ArrowRight") target = index + 1;
    else if (event.key === "ArrowLeft") target = index - 1;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = total - 1;
    if (target === null) return;
    event.preventDefault();
    select(Math.min(total - 1, Math.max(0, target)), { focus: true });
  });

  /* ---- touch swipe (horizontal only; vertical scrolling is untouched) ---- */
  let swipe = null;

  rail.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse") return;
    swipe = { x: event.clientX, y: event.clientY };
  });
  rail.addEventListener("pointerup", event => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.4) {
      suppressClick = true;                       // the tap that ends a swipe must not select a card
      setTimeout(() => { suppressClick = false; }, 350);
      select(index + (dx < 0 ? 1 : -1));
    }
  });
  rail.addEventListener("pointercancel", () => { swipe = null; });

  select(START_INDEX);
})();
