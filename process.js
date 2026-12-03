/* ==========================================================
   "How your piece is made" — scroll-scrubbed scenes.
   Nothing here runs on a timer: each picture is drawn from the
   scroll position, so it moves only while the visitor scrolls.
   ========================================================== */
(() => {
  "use strict";
  const section = document.getElementById("process");
  const track = section && section.querySelector("[data-process-track]");
  const stage = track && track.querySelector("[data-process]");
  if (!section || !track || !stage) return;

  const scenes = [...section.querySelectorAll(".proc-scene")];
  const steps = [...section.querySelectorAll(".proc-step")];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const $ = id => document.getElementById(id);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (q, a, b) => clamp((q - a) / (b - a));
  const smooth = t => t * t * (3 - 2 * t);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const backOut = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---- 1 · stitching: a needle draws stem, leaves and petals ---- */
  const scene1 = (() => {
    const stem = $("s1-stem"), leafL = $("s1-leafL"), leafR = $("s1-leafR"), center = $("s1-center");
    const needle = $("s1-needle"), thread = $("s1-thread");
    const petals = [...document.querySelectorAll("#s1-petals .petal")];
    const len = { stem: stem.getTotalLength(), l: leafL.getTotalLength(), r: leafR.getTotalLength() };
    [[stem, len.stem], [leafL, len.l], [leafR, len.r]].forEach(([p, l]) => { p.style.strokeDasharray = l; });
    const petalAt = petals.map((_, k) => { const a = k * 72 * Math.PI / 180; return [300 + 32 * Math.sin(a), 190 - 32 * Math.cos(a)]; });
    const EYE = [52.2, -58.0], SPOOL = [508, 70];

    return q => {
      const tStem = seg(q, .08, .38), tL = seg(q, .38, .52), tR = seg(q, .52, .66);
      stem.style.strokeDashoffset = len.stem * (1 - tStem);
      leafL.style.strokeDashoffset = len.l * (1 - tL);
      leafR.style.strokeDashoffset = len.r * (1 - tR);
      leafL.setAttribute("fill-opacity", (seg(q, .46, .56) * .85).toFixed(3));
      leafR.setAttribute("fill-opacity", (seg(q, .6, .7) * .85).toFixed(3));
      petals.forEach((p, k) => {
        const t = smooth(seg(q, .66 + k * .05, .73 + k * .05));
        p.setAttribute("ry", (4 + 26 * t).toFixed(2)); p.setAttribute("cy", (188 - 30 * t).toFixed(2)); p.style.opacity = t > 0 ? 1 : 0;
      });
      center.setAttribute("r", (14 * smooth(seg(q, .92, .97))).toFixed(2));

      let x, y;
      if (q < .08) { const t = smooth(seg(q, 0, .08)); x = lerp(480, 300, t); y = lerp(390, 342, t); }
      else if (q < .38) { const p = stem.getPointAtLength(len.stem * tStem); x = p.x; y = p.y; }
      else if (q < .52) { const p = leafL.getPointAtLength(len.l * tL); x = p.x; y = p.y; }
      else if (q < .66) { const p = leafR.getPointAtLength(len.r * tR); x = p.x; y = p.y; }
      else {
        const k = Math.min(4, Math.floor((q - .66) / .05)); [x, y] = petalAt[k];
        if (q > .94) { const t = smooth(seg(q, .94, 1)); x = lerp(x, x + 110, t); y = lerp(y, y - 70, t); }
      }
      const stitching = q > .08 && q < .94;
      const bob = stitching ? Math.sin(q * 150) * 5 : 0;
      const alpha = Math.min(seg(q, 0, .04), 1 - seg(q, .96, 1));
      needle.setAttribute("transform", `translate(${x.toFixed(1)} ${(y + bob).toFixed(1)})`);
      needle.style.opacity = alpha;
      const ex = x + EYE[0], ey = y + bob + EYE[1];
      thread.setAttribute("d", `M${ex.toFixed(1)} ${ey.toFixed(1)} Q${((ex + SPOOL[0]) / 2).toFixed(1)} ${(Math.max(ey, SPOOL[1]) + 36).toFixed(1)} ${SPOOL[0]} ${SPOOL[1]}`);
      thread.setAttribute("stroke", q < .66 ? "#3d6b55" : "#d99a94");
      thread.style.opacity = alpha;
    };
  })();

  /* ---- 2 · printing: a screen lowers, a squeegee pulls ink across, the design appears ---- */
  const scene2 = (() => {
    const clipRect = $("s2-clipRect"), screen = $("s2-screen"), squeegee = $("s2-squeegee");
    return q => {
      const down = clamp(smooth(seg(q, 0, .18)) - smooth(seg(q, .8, .95)));
      const lift = -90 * (1 - down);
      screen.setAttribute("transform", `translate(0 ${lift.toFixed(1)})`);
      const x = lerp(222, 378, smooth(seg(q, .2, .74)));
      squeegee.setAttribute("transform", `translate(${x.toFixed(1)} ${(186 + lift).toFixed(1)})`);
      squeegee.style.opacity = clamp(down * 1.6);
      clipRect.setAttribute("width", clamp(x - 226, 0, 148).toFixed(1));
    };
  })();

  /* ---- 3 · packing: tee, tissue and note go in, the box closes and is taped ---- */
  const scene3 = (() => {
    const flapL = $("s3-flapL"), flapR = $("s3-flapR"), items = $("s3-items");
    const tee = $("s3-tee"), card = $("s3-card"), tissue = $("s3-tissue");
    const tape = $("s3-tapeRect"), sticker = $("s3-sticker");
    return q => {
      tee.setAttribute("transform", `translate(0 ${lerp(-130, 238, easeOut(seg(q, 0, .28))).toFixed(1)})`);
      const ts = smooth(seg(q, .24, .36));
      tissue.setAttribute("transform", `translate(0 ${(254 * (1 - ts)).toFixed(1)}) scale(1 ${Math.max(ts, .001).toFixed(3)})`);
      card.setAttribute("transform", `translate(0 ${lerp(-100, 234, easeOut(seg(q, .34, .48))).toFixed(1)})`);
      card.style.opacity = q > .335 ? 1 : 0;
      const closing = smooth(seg(q, .5, .74)), a = lerp(-118, 0, closing);
      flapL.setAttribute("transform", `translate(170 250) rotate(${a.toFixed(1)})`);
      flapR.setAttribute("transform", `translate(430 250) scale(-1 1) rotate(${a.toFixed(1)})`);
      items.style.opacity = clamp(1 - (closing - .5) * 4);
      tape.setAttribute("height", (76 * smooth(seg(q, .76, .9))).toFixed(1));
      sticker.setAttribute("transform", `translate(372 336) scale(${Math.max(backOut(seg(q, .9, .99)), 0.001).toFixed(3)})`);
    };
  })();

  /* ---- 4 · delivery: the van drives past houses and leaves a parcel ---- */
  const scene4 = (() => {
    const houses = $("s4-houses"), lane = $("s4-lane"), van = $("s4-van"), w1 = $("s4-w1"), w2 = $("s4-w2");
    const parcel = $("s4-parcel"), done = $("s4-done");
    return q => {
      houses.setAttribute("transform", `translate(${(-300 * smooth(seg(q, 0, .8))).toFixed(1)} 0)`);
      lane.style.strokeDashoffset = (-q * 700).toFixed(1);
      const drive = easeOut(seg(q, 0, .8));
      const bob = q < .8 ? Math.sin(q * 110) * 1.3 : 0;
      van.setAttribute("transform", `translate(${lerp(-240, 215, drive).toFixed(1)} ${(366 + bob).toFixed(1)})`);
      const deg = (q * 1300) % 360;
      w1.setAttribute("transform", `translate(40 6) rotate(${deg.toFixed(1)})`);
      w2.setAttribute("transform", `translate(150 6) rotate(${deg.toFixed(1)})`);
      const pt = easeOut(seg(q, .8, .9));
      parcel.setAttribute("transform", `translate(528 ${lerp(270, 322, pt).toFixed(1)})`);
      parcel.style.opacity = pt;
      done.setAttribute("transform", `translate(300 70) scale(${Math.max(backOut(seg(q, .9, .99)), 0.001).toFixed(3)})`);
    };
  })();

  const updaters = [scene1, scene2, scene3, scene4];

  /* ---- scroll → progress ---- */
  const stickyTop = () => parseFloat(getComputedStyle(stage).top) || 0;
  function progress() {
    const t = track.getBoundingClientRect(), s = stage.getBoundingClientRect();
    const total = t.height - s.height;
    return total > 0 ? clamp((stickyTop() - t.top) / total) : 0;
  }
  function render(P) {
    const k = P * 4;
    updaters.forEach((fn, i) => fn(clamp(k - i)));
    const active = Math.min(3, Math.max(0, Math.floor(k - 1e-6)));
    scenes.forEach((s, i) => s.classList.toggle("is-active", i === active));
    steps.forEach((s, i) => s.classList.toggle("is-active", i === active));
    stage.style.setProperty("--p", P.toFixed(3));
  }

  if (reduceMotion) {
    section.classList.add("is-static");
    updaters.forEach(fn => fn(1));
    steps.forEach(s => s.classList.add("is-active"));
    return;
  }

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; render(progress()); });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });

  steps.forEach((step, i) => step.querySelector(".proc-step-btn").addEventListener("click", () => {
    const t = track.getBoundingClientRect(), s = stage.getBoundingClientRect();
    const top = window.scrollY + t.top - stickyTop() + ((i + .55) / 4) * (t.height - s.height);
    window.scrollTo({ top, behavior: "smooth" });
  }));

  render(progress());
})();
