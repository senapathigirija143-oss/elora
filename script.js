const WHATSAPP_NUMBER = "916302026938"; // Add your WhatsApp number with country code, e.g. 919876543210
const CURRENCY = "INR";

// Fallback starter products (used only if Supabase public.products is empty/unreachable)
let products = [
  {
    id: 1,
    name: "The Heritage Blouse",
    category: "Handcrafted Embroidery",
    price: 2499,
    tag: "HAND EMBROIDERED",
    image: "https://i.ibb.co/S4DKHGTD/sabze-asemooni-pindown-io-1792752158.webp"
  },
  {
    id: 2,
    name: "The Art Tee",
    category: "Handcrafted Embroidery",
    price: 899,
    tag: "PAINTED BY HAND",
    image: "https://i.ibb.co/TDPsRr21/humairaus91-pindown-io-1792752241.webp"
  },
  {
    id: 3,
    name: "The Botanical Edit",
    category: "Handcrafted Embroidery",
    price: 1899,
    tag: "MADE WITH CARE",
    image: "https://i.ibb.co/WpxcshzF/maryroseb2-pindown-io-1792752182.jpg"
  },
  {
    id: 4,
    name: "WOLF & FEATURE TEE",
    category: "Custom Printed Shirts",
    price: 1099,
    tag: "PRINT YOU CAN WEAR",
    image: "https://i.ibb.co/S4nMhQWL/kabhiraj131-pindown-io-1792752319.webp"
  },
  {
    id: 5,
    name: "The Signature Stitch",
    category: "Custom Printed Shirts",
    price: 1599,
    tag: "SMALL-BATCH CRAFT",
    image: "https://i.ibb.co/HLxHcDWB/josimabout-pindown-io-1792752272.jpg"
  },
  {
    id: 6,
    name: "Your Own Creation",
    category: "Custom Printed Shirts",
    price: 1499,
    tag: "MADE FOR YOU",
    image: "https://i.ibb.co/Fk1gRBK1/Whats-App-Image-2026-12-03-at-6-37-29-AM.jpg"
  }
];

const cart = new Map();
const money = value => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: CURRENCY, maximumFractionDigits: 0
}).format(value);

const productGrid = document.getElementById("productGrid");
const cartPanel = document.getElementById("cartPanel");
const cartBackdrop = document.getElementById("cartBackdrop");
const cartItems = document.getElementById("cartItems");
const toast = document.getElementById("toast");

document.getElementById("year").textContent = new Date().getFullYear();

let activeCategory = "all";
let searchQuery = "";

function renderProducts() {
  const q = searchQuery.trim().toLowerCase();
  const filtered = products.filter(product => {
    const cat = String(product.category || "").trim().toLowerCase();
    const matchesCategory = activeCategory === "all" || cat === activeCategory || cat.includes(activeCategory);
    const hay = `${product.name || ""} ${product.category || ""} ${product.tag || ""}`.toLowerCase();
    const matchesSearch = !q || hay.includes(q);
    return matchesCategory && matchesSearch;
  });

  if (!filtered.length) {
    productGrid.innerHTML = `<p class="empty-cart" style="grid-column:1/-1;text-align:center;padding:32px 0">No matching clothes found.</p>`;
    return;
  }

  productGrid.innerHTML = filtered.map(product => `
    <article class="product-card">
      <div class="product-image">
        <img src="${product.image}" alt="${product.name}" loading="lazy">
        <span class="product-tag">${product.tag}</span>
        <button class="add-button" data-add="${product.id}">
          ADD TO BAG   +
        </button>
      </div>
      <div class="product-info">
        <div>
          <h3>${product.name}</h3>
          <p>${product.category}</p>
        </div>
        <span class="product-price">${money(product.price)}</span>
      </div>
    </article>
  `).join("");
}

document.getElementById("productSearch")?.addEventListener("input", e => {
  searchQuery = e.target.value || "";
  renderProducts();
});

document.getElementById("categoryFilters")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-category]");
  if (!btn) return;
  activeCategory = btn.dataset.category || "all";
  document.querySelectorAll("#categoryFilters .cat-btn").forEach(b => {
    b.classList.toggle("is-active", b === btn);
  });
  renderProducts();
});

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toast.classList.remove("show"), 2400);
}

// ---- "Add to bag": the garment squeezes down and flies into the bag button ----
function bagTarget() {
  const nav = document.getElementById("cartToggle");
  const r = nav.getBoundingClientRect();
  const navVisible = r.bottom > 0 && r.top < window.innerHeight;
  return navVisible ? nav : (document.getElementById("bagFab") || nav);
}

function bumpBag() {
  [document.getElementById("cartToggle"), document.getElementById("bagFab")].forEach(btn => {
    if (!btn) return;
    btn.classList.remove("bump");
    void btn.offsetWidth;                       // restart the animation if it is already running
    btn.classList.add("bump");
    btn.addEventListener("animationend", () => btn.classList.remove("bump"), { once: true });
  });
}

function flyToBag(sourceEl) {
  if (!sourceEl || prefersReducedMotion || !sourceEl.animate) { bumpBag(); return; }
  const s = sourceEl.getBoundingClientRect();
  if (!s.width || !s.height) { bumpBag(); return; }

  const target = bagTarget();
  const t = target.getBoundingClientRect();
  const k = Math.min(1, 180 / Math.max(s.width, s.height));      // fly a compact copy
  const w = s.width * k, h = s.height * k;
  const x = s.left + (s.width - w) / 2, y = s.top + (s.height - h) / 2;
  const dx = t.left + t.width / 2 - (x + w / 2);
  const dy = t.top + t.height / 2 - (y + h / 2);

  const ghost = new Image();
  ghost.src = sourceEl.currentSrc || sourceEl.src;
  ghost.alt = "";
  ghost.className = "fly-item";
  Object.assign(ghost.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
  document.body.append(ghost);

  ghost.animate([
    { transform: "translate(0, 0) scale(1, 1) rotate(0deg)", opacity: 1, offset: 0, easing: "cubic-bezier(.3,.6,.4,1)" },
    { transform: `translate(${dx * .3}px, ${dy * .3 - 90}px) scale(.78, .86) rotate(-7deg)`, opacity: 1, offset: .34, easing: "cubic-bezier(.5,0,.7,.4)" },
    { transform: `translate(${dx * .9}px, ${dy * .9}px) scale(.26, .34) rotate(6deg)`, opacity: 1, offset: .8, easing: "cubic-bezier(.3,0,.5,1)" },
    { transform: `translate(${dx}px, ${dy}px) scale(.07, .15) rotate(0deg)`, opacity: .1, offset: 1 }
  ], { duration: 950, fill: "forwards" }).onfinish = () => { ghost.remove(); bumpBag(); };
}
window.eloraFlyToBag = flyToBag;

function addToCart(id, sourceEl) {
  const product = products.find(item => item.id === id);
  if (!product) return;

  const current = cart.get(id);
  cart.set(id, { product, quantity: (current?.quantity || 0) + 1 });
  renderCart();
  flyToBag(sourceEl);
  showToast(`${product.name} added to your bag.`);
}

function removeFromCart(id) {
  cart.delete(id);
  renderCart();
}

function renderCart() {
  const entries = [...cart.values()];
  const count = entries.reduce((sum, item) => sum + item.quantity, 0);
  const total = entries.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  document.getElementById("cartCount").textContent = count;
  const fabCount = document.getElementById("cartCountFab");
  if (fabCount) fabCount.textContent = count;
  document.getElementById("cartHeadingCount").textContent = `(${count})`;
  document.getElementById("cartTotal").textContent = money(total);

  cartItems.innerHTML = entries.length ? entries.map(({ product, quantity }) => `
    <div class="cart-row">
      <img src="${product.image}" alt="">
      <div>
        <h3>${product.name}</h3>
        <p>${money(product.price)} × ${quantity}</p>
        <button data-remove="${product.id}">Remove</button>
      </div>
      <strong>${money(product.price * quantity)}</strong>
    </div>
  `).join("") : `<p class="empty-cart">Your bag is waiting for a little art.</p>`;
}

function openCart() {
  cartPanel.classList.add("open");
  cartBackdrop.classList.add("open");
  cartPanel.setAttribute("aria-hidden", "false");
  document.body.classList.add("cart-open");
}

function closeCart() {
  cartPanel.classList.remove("open");
  cartBackdrop.classList.remove("open");
  cartPanel.setAttribute("aria-hidden", "true");
  document.body.classList.remove("cart-open");
}

productGrid.addEventListener("click", event => {
  const addButton = event.target.closest("[data-add]");
  if (addButton) addToCart(Number(addButton.dataset.add), addButton.closest(".product-card")?.querySelector(".product-image img"));
});

cartItems.addEventListener("click", event => {
  const removeButton = event.target.closest("[data-remove]");
  if (removeButton) removeFromCart(Number(removeButton.dataset.remove));
});

document.getElementById("cartToggle").addEventListener("click", openCart);
const bagFab = document.getElementById("bagFab");
if (bagFab) {
  bagFab.addEventListener("click", openCart);
  // The navbar scrolls away, so a floating Bag button takes over once you leave the top of the page.
  const syncFab = () => bagFab.classList.toggle("show", window.scrollY > 140);
  window.addEventListener("scroll", syncFab, { passive: true });
  syncFab();
}
document.getElementById("cartClose").addEventListener("click", closeCart);
cartBackdrop.addEventListener("click", closeCart);

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeCart();
});

const customerLines = () => {
  const u = window.eloraAuth && window.eloraAuth.user;
  return u && u.role !== "admin" ? ["", `Customer: ${u.name}`, `Phone: ${u.phone}`, `Place: ${u.place}`, `Email: ${u.email}`] : [];
};

// Demo checkout: sends an order enquiry to WhatsApp, not a payment.
document.getElementById("checkoutButton").addEventListener("click", () => {
  const entries = [...cart.values()];
  if (!entries.length) {
    showToast("Add a creation to your bag first.");
    return;
  }

  const lines = entries.map(({ product, quantity }) =>
    `${product.name} × ${quantity} — ${money(product.price * quantity)}`
  );
  const total = entries.reduce((sum, item) =>
    sum + item.product.price * item.quantity, 0);

  const message = [
    "Hello ELORA ART & THREAD! I'd like to enquire about this order:",
    "",
    ...lines,
    "",
    `Estimated total: ${money(total)}`,
    "Please confirm availability, sizes, shipping and payment options.",
    ...customerLines()
  ].join("\n");

  if (!WHATSAPP_NUMBER) {
    showToast("Add your WhatsApp number in script.js to enable order enquiries.");
    return;
  }

  window.open(
    `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,
    "_blank",
    "noopener,noreferrer"
  );
});

// Custom order form: requires your own WhatsApp number.
document.getElementById("customForm").addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);

  if (!WHATSAPP_NUMBER) {
    showToast("Add your WhatsApp number in script.js to receive enquiries.");
    return;
  }

  const message = [
    "Hello ELORA ART & THREAD! I'd like a custom creation.",
    `Name: ${data.get("name")}`,
    `Contact: ${data.get("contact")}`,
    `Creation: ${data.get("type")}`,
    `Idea: ${data.get("idea")}`,
    ...customerLines()
  ].join("\n");

  window.open(
    `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,
    "_blank",
    "noopener,noreferrer"
  );
});

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function showWithoutMotion() {
  document.body.classList.add("no-js");
  document.getElementById("loader").classList.add("done");
  document.querySelectorAll(".reveal").forEach(el => {
    el.style.opacity = "1";
    el.style.transform = "none";
  });
}

function initAnimations() {
  if (prefersReducedMotion || !window.gsap || !window.ScrollTrigger) {
    showWithoutMotion();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  const loader = document.getElementById("loader");

  gsap.to(loader, {
    delay: 0.4,
    autoAlpha: 0,
    duration: 0.8,
    onComplete: () => loader.classList.add("done")
  });

  gsap.from(".navbar", {
    y: -25, opacity: 0, duration: 0.8, delay: 0.5, ease: "power2.out"
  });


  gsap.utils.toArray(".reveal").forEach(element => {
    gsap.fromTo(element,
      { y: 30, opacity: 0 },
      {
        y: 0, opacity: 1, duration: 0.85, ease: "power2.out",
        scrollTrigger: { trigger: element, start: "top 88%", once: true }
      }
    );
  });

  gsap.to(".thread-drawing path", {
    strokeDashoffset: 0,
    ease: "none",
    scrollTrigger: {
      trigger: ".thread-drawing",
      start: "top 85%",
      end: "bottom 55%",
      scrub: 1
    }
  });

  gsap.utils.toArray(".craft-image img, .paint-image img").forEach(img => {
    gsap.fromTo(img, { scale: 1.13 }, {
      scale: 1,
      ease: "none",
      scrollTrigger: {
        trigger: img,
        start: "top bottom",
        end: "bottom top",
        scrub: 1
      }
    });
  });

  gsap.from(".manifesto h2", {
    y: 50, opacity: 0, duration: 1,
    scrollTrigger: { trigger: ".manifesto", start: "top 70%", once: true }
  });

  gsap.from(".product-card", {
    y: 35, opacity: 0, duration: 0.7, stagger: 0.12,
    scrollTrigger: { trigger: ".product-grid", start: "top 80%", once: true }
  });

  gsap.from(".custom-visual img", {
    scale: 1.12, duration: 1.2,
    scrollTrigger: { trigger: ".custom-section", start: "top 75%", once: true }
  });
}

// --- Scroll-driven image sequence (hero) ---
function initScrollSequence() {
  const canvas = document.getElementById("heroCanvas");
  const hero = document.querySelector(".hero");
  const stage = hero && hero.querySelector(".hero-stage");
  const progressEl = document.getElementById("loadProgress");
  const loaderEl = document.getElementById("sequenceLoader");
  if (!canvas || !hero || !stage) return;

  const ctx = canvas.getContext("2d");
  const TOTAL_FRAMES = 32;
  // Tried in order; the first folder whose first frame loads is used.
  const FOLDERS = ["sequence", "seqence"];
  const framePath = (folder, n) =>
    `${folder}/ezgif-frame-${String(n).padStart(3, "0")}.jpg`;

  // Share of the hero's scroll distance (0–1) over which frames play.
  // The small margins hold the first/last frame briefly.
  const PLAY_START = 0.03;
  const PLAY_END = 0.92;

  const images = new Array(TOTAL_FRAMES).fill(null);
  let settled = 0;
  let currentIndex = 0;
  let ticking = false;
  let cssW = 0, cssH = 0, dpr = 1;
  let lastDrawn = null;

  if (prefersReducedMotion) hero.classList.add("is-static");

  const clamp01 = v => Math.min(1, Math.max(0, v));

  function getFrameIndex() {
    if (prefersReducedMotion) return 0;
    const scrollable = hero.offsetHeight - stage.offsetHeight;
    if (scrollable <= 0) return 0;
    const raw = clamp01(-hero.getBoundingClientRect().top / scrollable);
    const t = clamp01((raw - PLAY_START) / (PLAY_END - PLAY_START));
    return Math.round(t * (TOTAL_FRAMES - 1));
  }

  // Closest frame that has actually loaded, so scrolling never shows a blank canvas.
  function nearestLoaded(index) {
    for (let offset = 0; offset < TOTAL_FRAMES; offset++) {
      const before = images[index - offset];
      if (before) return before;
      const after = images[index + offset];
      if (after) return after;
    }
    return null;
  }

  function resizeCanvas() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h || (w === cssW && h === cssH && ratio === dpr)) return false;
    cssW = w; cssH = h; dpr = ratio;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    lastDrawn = null;
    return true;
  }

  function draw() {
    const img = nearestLoaded(currentIndex);
    if (!img || !cssW || img === lastDrawn) return;
    lastDrawn = img;

    const scale = Math.max(cssW / img.naturalWidth, cssH / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.drawImage(img, (cssW - w) / 2, (cssH - h) / 2, w, h);
  }

  function hideLoader() {
    if (loaderEl) loaderEl.style.display = "none";
  }

  function settle() {
    settled++;
    if (progressEl) progressEl.textContent = Math.round((settled / TOTAL_FRAMES) * 100);
    if (settled === TOTAL_FRAMES) {
      hideLoader();
      if (!images.some(Boolean)) {
        console.warn(`Hero sequence: no frames found. Looked for ${FOLDERS.map(f => framePath(f, 1)).join(" or ")}.`);
      }
    }
  }

  function loadFrames(folder) {
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => { images[i] = img; settle(); draw(); };
      img.onerror = settle;
      img.src = framePath(folder, i + 1);
    }
  }

  function findFolder() {
    return FOLDERS.reduce((chain, folder) => chain.then(found => found || new Promise(resolve => {
      const probe = new Image();
      probe.onload = () => resolve(folder);
      probe.onerror = () => resolve(null);
      probe.src = framePath(folder, 1);
    })), Promise.resolve(null));
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const next = getFrameIndex();
      if (next !== currentIndex) {
        currentIndex = next;
        draw();
      }
    });
  }

  function onResize() {
    currentIndex = getFrameIndex();
    if (resizeCanvas()) draw();
  }

  resizeCanvas();
  currentIndex = getFrameIndex();

  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("load", onResize);

  // Failsafe: on slow connections don't keep the hero covered; frames keep arriving.
  setTimeout(hideLoader, 6000);

  findFolder().then(folder => {
    if (folder) {
      loadFrames(folder);
    } else {
      settled = TOTAL_FRAMES - 1;
      settle();
    }
  });
}

renderProducts();
renderCart();
initAnimations();
initScrollSequence();

// Lets other scripts (the lookbook) add their own items to the bag.
window.eloraCart = {
  add(product, sourceEl) {
    cart.set(product.id, { product, quantity: (cart.get(product.id)?.quantity || 0) + 1 });
    renderCart();
    flyToBag(sourceEl);
    showToast(`${product.name} added to your bag.`);
  }
};

(async () => {
  if (typeof window.loadEloraStorefrontLooks !== "function") return;
  const looks = await window.loadEloraStorefrontLooks();
  if (!Array.isArray(looks) || !looks.length) return;

  const existingIds = new Set(products.map(p => String(p.id)));
  looks.forEach(look => {
    const item = look && look.product;
    if (!item || existingIds.has(String(item.id))) return;
    existingIds.add(String(item.id));
    products.push({
      id: item.id,
      name: item.name || look.caption || "Elora Piece",
      category: "Lookbook edit",
      price: Number(item.price) || 0,
      tag: "NEW LOOK",
      image: item.image || look.figure
    });
  });

  renderProducts();
  async function loadProductsFromSupabase() {
  const sb = typeof window.getEloraSupabase === "function" ? window.getEloraSupabase() : null;
  if (!sb) return;
  const { data, error } = await sb
    .from("products")
    .select("id, position, name, category, price, tag, image_path")
    .order("position", { ascending: true });

  if (!error && Array.isArray(data) && data.length > 0) {
    products = data.map((row, idx) => ({
      id: row.id ?? idx + 1,
      name: row.name || "",
      category: row.category || "Handcrafted Embroidery",
      price: Number(row.price) || 0,
      tag: row.tag || "MADE WITH CARE",
      image: row.image_path || ""
    }));
    renderProducts();
  }
}

loadProductsFromSupabase();
  if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh();
})();

async function syncCustomerAccountUI() {
  const link = document.getElementById("accountLink");
  const sb = typeof window.getEloraSupabase === "function" ? window.getEloraSupabase() : null;
  if (!link || !sb) return;

  const { data: { session } } = await sb.auth.getSession();
  const user = session?.user;
  if (user) {
    const label = user.user_metadata?.full_name || user.email || "Account";
    link.textContent = label;
    const nameInput = document.querySelector('input[name="customerName"], #customerName');
    const phoneInput = document.querySelector('input[name="customerPhone"], #customerPhone');
    if (nameInput && !nameInput.value && user.user_metadata?.full_name) {
      nameInput.value = user.user_metadata.full_name;
    }
    if (phoneInput && !phoneInput.value && user.user_metadata?.phone) {
      phoneInput.value = user.user_metadata.phone;
    }
  } else {
    link.textContent = "Sign In";
  }
}

syncCustomerAccountUI();