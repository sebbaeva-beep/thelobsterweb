/* =========================================================
   45. your new life — interactions (Figma frames 01–10)
   One continuous experience in three scenes:
     #login       frames 01 Identification · 02 Decoding · 03 Verified
     #folder      frames 04 Folder · 05 Evasive button · 06 Message · 07 Letter
     #assessment  frames 08 Initialisation · 09 Questionnaire · 10 Selected
   While editing you can jump to a scene: index.html#folder, #assessment
   ========================================================= */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const t = (ms) => (reduced ? Math.min(ms, 200) : ms);
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const phoneLayout = matchMedia("(max-aspect-ratio: 4/5), (max-width: 700px)");
  // one Figma pixel in CSS px (same as --u in css/base.css)
  const unitPx = () => (phoneLayout.matches ? innerWidth / 900 : Math.min(innerWidth / 1728, innerHeight / 1117));

  /* ---------- touch: a tap always counts as a click ----------
     Mobile browsers sometimes swallow the click right after a swipe;
     if a finger taps a button and no click follows, we send it ourselves. */
  (() => {
    const TAPPABLE = "button, .logo, .id-field";
    let down = null, pending = null;
    addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      const el = e.target.closest(TAPPABLE);
      down = el ? { el, x: e.clientX, y: e.clientY } : null;
    }, true);
    addEventListener("pointerup", (e) => {
      if (!down || e.pointerType === "mouse") return;
      const el = e.target.closest(TAPPABLE);
      if (el === down.el && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 14) {
        const target = el;
        pending = target;
        setTimeout(() => { if (pending === target) { pending = null; if (!target.disabled) target.click(); } }, 320);
      }
      down = null;
    }, true);
    addEventListener("click", (e) => { if (pending && pending.contains(e.target)) pending = null; }, true);
  })();

  /* ---------- application state ---------- */
  const STORAGE_KEY = "lobster.state";
  const state = Object.assign(
    { idNumber: "", preferences: [] },
    JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}")
  );
  const save = () => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.lobster = { state };                     // for future questionnaire stages

  /* ---------- sound ----------------------------------------------
     Old mechanical computer keyboard, synthesised with Web Audio
     (no audio files). Browsers only allow sound after the first
     click / key press, so it starts then. SOUND switch = on/off. */
  const sound = (() => {
    const toggle = $("#sound-toggle");
    let on = localStorage.getItem("lobster.sound") !== "off";
    let ctx = null, noise = null, master = null, unlocked = false;

    function init() {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.08), ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    // one short filtered noise burst
    function burst(at, freq, q, peak, decay, rate = 1) {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.playbackRate.value = rate;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(peak, at + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      src.connect(f).connect(g).connect(master);
      src.start(at); src.stop(at + decay + 0.01);
    }
    function thock(at, freq, peak, decay) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, at);
      o.frequency.exponentialRampToValueAtTime(freq * 0.5, at + decay);
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      o.connect(g).connect(master);
      o.start(at); o.stop(at + decay + 0.01);
    }
    function key(ch = "a") {
      if (!on || !unlocked || !ctx) return;
      const now = ctx.currentTime + 0.005;
      const r = Math.random();
      if (ch === " ") {
        // big space bar: hollow clack with a little stabiliser rattle
        burst(now, 1400, 0.9, 0.35, 0.03);
        burst(now + 0.028, 700, 0.8, 0.45, 0.07, 0.8);
        thock(now + 0.028, 140, 0.25, 0.07);
        burst(now + 0.06, 2600, 3, 0.08, 0.02);
        return;
      }
      // switch click (spring buckling) …
      burst(now, 3800 + r * 1400, 2.5, 0.35, 0.012, 1.2);
      // … then the key cap bottoming out on the plate
      const out = now + 0.022 + r * 0.012;
      burst(out, 1500 + r * 500, 1.1, 0.5, 0.045);
      thock(out, 210 + r * 60, 0.22, 0.045);
    }
    function render() {
      toggle.textContent = on ? "SOUND: ON" : "SOUND: OFF";
      toggle.setAttribute("aria-pressed", String(on));
    }
    function unlock() {
      init();
      if (ctx && ctx.state !== "running") ctx.resume();
      unlocked = true;
    }
    ["pointerdown", "keydown", "touchstart", "touchend", "click"].forEach((ev) => addEventListener(ev, unlock, { capture: true, passive: true }));
    toggle.addEventListener("click", () => {
      on = !on;
      localStorage.setItem("lobster.sound", on ? "on" : "off");
      unlock();
      render();
    });
    render();
    return { key };
  })();

  /* ---------- old-terminal typewriter (dark screens) ----------
     Every element with data-type starts empty and is typed out
     character by character. The untyped rest stays in the layout,
     invisible, so nothing jumps while typing. */
  const esc = (x) => x.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  function twRender(el, n, caret) {
    const full = el.dataset.full;
    el.innerHTML = esc(full.slice(0, n)) + (caret ? '<span class="tw-caret"></span>' : "") +
                   '<span class="tw-rest">' + esc(full.slice(n)) + "</span>";
  }
  function twPrepare(root) {
    $$("[data-type]", root).forEach((el) => {
      if (el.dataset.full == null) el.dataset.full = el.textContent;
      twRender(el, 0, false);
    });
    $$(".status__dot", root).forEach((d) => d.classList.add("tw-hidden"));
  }
  async function type(el, speed = 42) {
    const full = el.dataset.full;
    if (reduced) { el.textContent = full; return; }
    for (let i = 1; i <= full.length; i++) {
      twRender(el, i, true);
      sound.key(full[i - 1]);
      const ch = full[i - 1];
      await wait(speed * (0.55 + Math.random() * 0.9) + (ch === " " ? speed * 0.6 : 0) + (/[:.?,]/.test(ch) ? speed * 3 : 0));
    }
    await wait(speed * 2);
    el.textContent = full;
  }
  async function typeHeader(root) {
    await type($(".tagline", root));
    await wait(t(150));
    await type($(".status__title [data-type]", root), 48);
    await wait(t(120));
    const [label, value] = $$(".status__line [data-type]", root);
    await type(label);
    $(".status__dot", root).classList.remove("tw-hidden");
    await wait(t(160));
    await type(value);
  }
  twPrepare($("#login"));
  twPrepare($("#assessment"));

  /* ---------- scene switching ---------- */
  const scenes = { login: $("#login"), folder: $("#folder"), assessment: $("#assessment") };
  const onEnter = { folder: enterFolder, assessment: enterAssessment };
  let current = "login";

  function show(name) {
    current = name;
    document.body.dataset.scene = name;
    Object.entries(scenes).forEach(([key, el]) => el.classList.toggle("is-active", key === name));
    $('meta[name="theme-color"]').setAttribute("content", name === "folder" ? "#e1e1d7" : "#323c41");
    onEnter[name]?.();
  }

  /* =======================================================
     01 IDENTIFICATION → 02 DECODING → 03 VERIFIED
     ======================================================= */
  const login = scenes.login;
  const form = $("#login-form");
  const idInput = $("#id-number");
  const idValue = $(".id-field__value");
  const verifyBtn = $(".btn-verify");
  const codeEl = $(".code");

  const idField = $(".id-field");
  const idHint = $("#id-hint");
  let emptyTries = 0, hintTimer = 0;
  const hideHint = () => { idHint.classList.remove("is-on"); clearTimeout(hintTimer); };
  idInput.addEventListener("input", (e) => {
    idValue.textContent = idInput.value; sound.key(e.data || "a");
    if (idInput.value.trim()) { hideHint(); emptyTries = 0; }
  });
  // VERIFY with an empty ID: nothing happens except a small nudge;
  // after a few tries a clicking mouse shows where the ID goes
  function emptyTry() {
    emptyTries++;
    idField.classList.remove("is-empty-try"); void idField.offsetWidth; idField.classList.add("is-empty-try");
    if (finePointer) idInput.focus({ preventScroll: true });
    if (emptyTries >= 3) {
      idHint.classList.add("is-on");
      clearTimeout(hintTimer);
      hintTimer = setTimeout(hideHint, 7000);
    }
  }

  // 01: the screen appears first, then the system types its words
  (async () => {
    if (location.hash.length > 1) return;
    await wait(t(700));
    await typeHeader(login);
    await wait(t(350));
    await type($(".login-form h1 [data-type]"), 55);
    await wait(t(250));
    await type($(".login-form label [data-type]"));
    $(".id-field").classList.remove("tw-hidden");
    if (finePointer) idInput.focus({ preventScroll: true });
    await wait(t(300));
    await type($(".btn-verify [data-type]"), 60);
  })();
  $(".id-field").addEventListener("click", () => idInput.focus());

  const WORD = "VERIFIED";
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const rnd = () => LETTERS[Math.floor(Math.random() * LETTERS.length)];

  // random letters that resolve into VERIFIED one character at a time
  function decode() {
    return new Promise((done) => {
      const start = performance.now();
      const lead = t(700), step = t(190);
      const frame = (now) => {
        const elapsed = now - start;
        const fixed = clamp(Math.floor((elapsed - lead) / step) + 1, 0, WORD.length);
        codeEl.textContent = [...WORD].map((ch, i) => (i < fixed ? ch : rnd())).join(" ");
        if (fixed < WORD.length) setTimeout(() => requestAnimationFrame(frame), 55);
        else done();
      };
      requestAnimationFrame(frame);
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (login.dataset.state !== "input") return;
    if (!idInput.value.trim()) { emptyTry(); return; }
    hideHint();
    state.idNumber = idInput.value.trim();
    save();
    idInput.blur();
    verifyBtn.disabled = true;
    login.dataset.state = "decoding";            // 02
    await decode();
    await wait(t(250));
    login.dataset.state = "verified";            // 03: brackets contract
    await wait(t(2000));
    if (reduced) { show("folder"); return; }
    // the screen narrows into one point…
    const dot = document.createElement("div");
    dot.className = "collapse-dot";
    document.body.append(dot);
    document.body.classList.add("is-collapsing");
    login.classList.add("is-collapsing");
    dot.classList.add("is-on");
    await wait(1000);
    // …and the folder screen opens out of it
    scenes.folder.classList.add("is-emerging");
    show("folder");                               // 04
    await wait(1050);
    scenes.folder.classList.remove("is-emerging");
    document.body.classList.remove("is-collapsing");
    dot.remove();
  });

  /* =======================================================
     04 FOLDER · 05 EVASIVE BUTTON · 06 MESSAGE · 07 LETTER
     ======================================================= */
  const folderScene = scenes.folder;
  const folderEl = $(".folder");
  const paper = $("#paper");
  const trashBtn = $("#btn-trash");
  const openBtn = $("#btn-open");
  const logoBits = $$(".logo, .tagline", folderScene);

  /* --- 04: folder follows the cursor (3D tilt + parallax) --- */
  const tilt = { x: 0, y: 0, tx: 0, ty: 0, active: true };
  folderScene.addEventListener("pointermove", (e) => {
    if (!tilt.active) return;
    tilt.tx = (e.clientX / innerWidth) * 2 - 1;
    tilt.ty = (e.clientY / innerHeight) * 2 - 1;
  });
  folderScene.addEventListener("pointerleave", () => { tilt.tx = 0; tilt.ty = 0; });

  let touching = false;
  folderScene.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") touching = true; });
  addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") { touching = false; tilt.tx = 0; tilt.ty = 0; } });

  function renderTilt() {
    // touch screens: the folder floats slowly by itself and follows the finger while touching
    let fx = 0, fy = 0;
    if (!finePointer && tilt.active && !touching) {
      const tm = performance.now();
      fx = Math.sin(tm / 1700) * 0.45; fy = Math.cos(tm / 2300) * 0.35;
    }
    tilt.x += (tilt.tx + fx - tilt.x) * 0.08;
    tilt.y += (tilt.ty + fy - tilt.y) * 0.08;
    const s = folderScene.style;
    s.setProperty("--ry", `${(tilt.x * 7).toFixed(3)}deg`);
    s.setProperty("--rx", `${(-tilt.y * 5).toFixed(3)}deg`);
    s.setProperty("--fold-dx", `${(tilt.x * 6).toFixed(2)}px`);
    s.setProperty("--fold-dy", `${(tilt.y * 4).toFixed(2)}px`);
    s.setProperty("--paper-dx", `${(tilt.x * 14).toFixed(2)}px`);
    s.setProperty("--paper-dy", `${(tilt.y * 9).toFixed(2)}px`);
  }

  /* --- 05: SEND TO TRASH escapes whenever the cursor gets close --- */
  const grow = (r, m) => ({ left: r.left - m, top: r.top - m, right: r.right + m, bottom: r.bottom + m });
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  function moveTrash(px, py) {
    const b = trashBtn.getBoundingClientRect();
    const margin = Math.max(16, innerWidth * 0.015);
    const blocked = [folderEl, paper, openBtn, ...logoBits].map((el) => grow(el.getBoundingClientRect(), margin));
    const minDist = Math.max(b.width, 220);
    let best = null, bestDist = -1;
    for (let i = 0; i < 120; i++) {
      const left = margin + Math.random() * (innerWidth - b.width - margin * 2);
      const top = margin + Math.random() * (innerHeight - b.height - margin * 2);
      const r = { left, top, right: left + b.width, bottom: top + b.height };
      if (blocked.some((o) => overlaps(r, o))) continue;
      if (overlaps(r, grow({ left: px, top: py, right: px, bottom: py }, reach(b)))) continue;
      const dist = Math.hypot(left + b.width / 2 - px, top + b.height / 2 - py);
      if (dist > bestDist) { best = r; bestDist = dist; }
      if (dist > minDist * 2) break;
    }
    if (!best) return;
    folderScene.classList.add("trash-moved");
    trashBtn.style.left = `${best.left}px`;      // instant jump, no animation
    trashBtn.style.top = `${best.top}px`;
  }

  function trashActive() { return current === "folder" && folderScene.dataset.state === "closed"; }

  // "danger zone" around the button the cursor may not enter
  const reach = (r) => Math.max(r.height * 0.75, 50);
  function segmentHitsRect(x1, y1, x2, y2, r) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 6));
    for (let i = 0; i <= steps; i++) {
      const x = x1 + ((x2 - x1) * i) / steps, y = y1 + ((y2 - y1) * i) / steps;
      if (x > r.left && x < r.right && y > r.top && y < r.bottom) return true;
    }
    return false;
  }

  let last = null;
  const flee = (e) => {
    if (!trashActive() || e.pointerType === "touch") return;
    const r = trashBtn.getBoundingClientRect();
    const zone = grow(r, reach(r));
    const from = last || { x: e.clientX, y: e.clientY };
    // also catches very fast movements that jump over the zone between two events
    if (segmentHitsRect(from.x, from.y, e.clientX, e.clientY, zone)) moveTrash(e.clientX, e.clientY);
    last = { x: e.clientX, y: e.clientY };
  };
  const moveEvent = "onpointerrawupdate" in window ? "pointerrawupdate" : "pointermove";
  folderScene.addEventListener(moveEvent, flee);
  folderScene.addEventListener("pointerleave", () => { last = null; });
  // safety net: if the cursor ever lands on it, it leaves at once
  trashBtn.addEventListener("pointerenter", (e) => { if (trashActive()) moveTrash(e.clientX, e.clientY); });
  // touch screens: a finger landing near the button makes it jump first
  folderScene.addEventListener("pointerdown", (e) => {
    if (!trashActive() || e.pointerType === "mouse") return;
    const r = trashBtn.getBoundingClientRect();
    const zone = grow(r, reach(r) * 1.2);
    if (e.clientX > zone.left && e.clientX < zone.right && e.clientY > zone.top && e.clientY < zone.bottom) {
      e.preventDefault();
      moveTrash(e.clientX, e.clientY);
    }
  }, { capture: true });
  // and if it is tapped directly
  trashBtn.addEventListener("pointerdown", (e) => {
    if (!trashActive()) return;
    e.preventDefault();
    moveTrash(e.clientX, e.clientY);
  });
  trashBtn.addEventListener("click", (e) => { e.preventDefault(); if (trashActive()) moveTrash(e.clientX, e.clientY); });
  addEventListener("resize", () => {
    if (!trashBtn.style.left) return;
    const r = trashBtn.getBoundingClientRect();
    if (r.right > innerWidth || r.bottom > innerHeight) { trashBtn.style.left = ""; trashBtn.style.top = ""; }
  });

  /* --- 06: OPEN MESSAGE --- */
  function openFolder() {
    if (folderScene.dataset.state !== "closed") return;
    folderScene.dataset.state = "open";
    openBtn.disabled = true;
    trashBtn.disabled = true;
    trashBtn.style.left = ""; trashBtn.style.top = "";
    tilt.active = false; tilt.tx = 0; tilt.ty = 0;   // folder returns to rest
    scroll.target = scroll.d = 0;
    scroll.lockUntil = performance.now() + t(1100);   // let the sheet finish sliding up
  }
  // reverse of 06: the sheet goes back into the folder (frame 04)
  function closeFolder() {
    if (folderScene.dataset.state !== "open") return;
    folderScene.dataset.state = "closed";
    openBtn.disabled = false;
    trashBtn.disabled = false;
    tilt.active = true;
    scroll.target = scroll.d = 0;
    scroll.lockUntil = performance.now() + t(900);
  }
  openBtn.addEventListener("click", openFolder);

  /* --- 06 ⇄ 07 ⇄ 08: one reversible scroll timeline ------------------
     REVEAL  frame 06 → 07: the letter opens, the folder leaves by mid-way
     READ    nothing moves: time to finish reading
     SCAN ↓  a glowing blue scan line runs top → bottom over the letter
     SCAN ↑  the line runs back bottom → top, pulling the dark assessment (08) behind it
     Scrolling up plays everything backwards; scrolling up past the
     start puts the sheet back into the folder (frame 04).
     ------------------------------------------------------------------ */
  const scroll = { target: 0, d: 0, lockUntil: 0, upPush: 0 };
  const travel = () => innerHeight * 1.1;
  const SEG = { reveal: 1, read: 0.7, scanDown: 0.6, scanUp: 0.8 };   // lengths, × travel
  const maxDist = () => travel() * (SEG.reveal + SEG.read + SEG.scanDown + SEG.scanUp);

  function addScroll(dy) {
    if (performance.now() < scroll.lockUntil) return;
    const inTimeline = folderScene.dataset.state === "open" && (current === "folder" || current === "assessment");
    if (inTimeline) {
      if (dy < 0 && scroll.target <= 0 && scroll.d < 2) {
        scroll.upPush += -dy;                         // keep pushing up at the very start → close
        if (scroll.upPush > 140) { scroll.upPush = 0; closeFolder(); }
        return;
      }
      scroll.upPush = 0;
      scroll.target = clamp(scroll.target + dy, 0, maxDist());
    }
    // frames 04–05: no scrolling until OPEN MESSAGE is clicked
  }
  addEventListener("wheel", (e) => {
    const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    addScroll(dy);
  }, { passive: true });

  let touchY = null;
  addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (touchY == null) return;
    const y = e.touches[0].clientY;
    addScroll((touchY - y) * 1.6);
    touchY = y;
  }, { passive: true });
  addEventListener("touchend", () => { touchY = null; });

  addEventListener("keydown", (e) => {
    if (e.target === idInput) return;
    const step = { ArrowDown: 80, PageDown: innerHeight * 0.6, " ": innerHeight * 0.6, ArrowUp: -80, PageUp: -innerHeight * 0.6 }[e.key];
    if (step) addScroll(step);
  });

  $("#letter-next").addEventListener("click", () => {
    if (current === "folder" && scroll.d > travel() * 0.9) scroll.target = maxDist();
  });

  const meta = $('meta[name="theme-color"]');
  const scanLine = $("#scanline");
  let lastScan = null;
  function renderScroll() {
    scroll.d += (scroll.target - scroll.d) * 0.12;
    if (Math.abs(scroll.target - scroll.d) < 0.5) scroll.d = scroll.target;
    const T = travel();
    const p = clamp(scroll.d / (T * SEG.reveal), 0, 1);
    const down = clamp((scroll.d - T * (SEG.reveal + SEG.read)) / (T * SEG.scanDown), 0, 1);
    const up = clamp((scroll.d - T * (SEG.reveal + SEG.read + SEG.scanDown)) / (T * SEG.scanUp), 0, 1);
    folderScene.style.setProperty("--p", p.toFixed(4));
    folderScene.style.setProperty("--fp", clamp(p / 0.55, 0, 1).toFixed(4));   // folder gone by mid-way
    if (up > 0.85) enterAssessment();

    const key = `${down.toFixed(4)}|${up.toFixed(4)}`;
    if (key === lastScan) return;
    lastScan = key;

    // scan line: down first, then back up
    const scanning = down > 0 && up < 1;
    const y = up > 0 ? 1 - up : down;
    scanLine.style.visibility = scanning ? "visible" : "hidden";
    scanLine.style.transform = `translateY(${(y * innerHeight).toFixed(1)}px)`;
    scanLine.classList.toggle("is-up", up > 0);

    // the dark assessment appears behind the line on its way up
    assessment.style.transition = "none";
    assessment.style.opacity = "1";
    assessment.style.visibility = up > 0 ? "visible" : "hidden";
    assessment.style.clipPath = up >= 1 ? "none" : `inset(${((1 - up) * 100).toFixed(3)}% 0 0 0)`;
    folderScene.style.visibility = up < 1 ? "visible" : "hidden";
    folderScene.style.opacity = up < 1 ? "1" : "";
    folderScene.style.transition = "none";
    folderScene.style.pointerEvents = up < 0.5 ? "" : "none";
    assessment.style.pointerEvents = up >= 0.5 ? "" : "none";
    meta.setAttribute("content", up < 0.5 ? "#e1e1d7" : "#323c41");
    const now = up >= 0.5 ? "assessment" : "folder";
    if (now !== current) {
      current = now;
      document.body.dataset.scene = now;
      folderScene.classList.toggle("is-active", now === "folder");
      assessment.classList.toggle("is-active", now === "assessment");
    }
  }

  /* --- 07: faint pixel images appear where the cursor moves ---
     Images and their Figma-grid positions are in index.html (data-images on #reveal).
     The cursor paints a soft mask that slowly fades away again. */
  const reveal = (() => {
    const canvas = $("#reveal");
    const ctx = canvas.getContext("2d");
    const mask = document.createElement("canvas");
    const mctx = mask.getContext("2d");
    const load = (list) => JSON.parse(list).map((it) => { const img = new Image(); img.src = it.src; return { ...it, img }; });
    const itemsDesk = load(canvas.dataset.images);
    const itemsPhone = load(canvas.dataset.imagesPhone || canvas.dataset.images);
    let w = 0, h = 0, dpr = 1, last = null, activeUntil = 0;

    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = mask.width = Math.round(w * dpr);
      canvas.height = mask.height = Math.round(h * dpr);
    }
    addEventListener("resize", resize);
    resize();

    const unit = unitPx;
    function brush(x, y) {
      const r = 170 * unit() * dpr;
      const g = mctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(0,0,0,.55)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      mctx.fillStyle = g;
      mctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    folderScene.addEventListener("pointermove", (e) => {
      if (scroll.d < travel() * 0.8 || scroll.d > travel() * (SEG.reveal + SEG.read + SEG.scanDown)) { last = null; return; }
      const x = e.clientX * dpr, y = e.clientY * dpr;
      mctx.globalCompositeOperation = "source-over";
      if (last) {                                   // fill the gaps of fast moves
        const steps = Math.ceil(Math.hypot(x - last.x, y - last.y) / (30 * dpr));
        for (let i = 1; i <= steps; i++) brush(last.x + ((x - last.x) * i) / steps, last.y + ((y - last.y) * i) / steps);
      } else brush(x, y);
      last = { x, y };
      activeUntil = performance.now() + 4000;
    });
    folderScene.addEventListener("pointerleave", () => { last = null; });

    return function draw() {
      if (performance.now() > activeUntil) return;
      if (canvas.clientWidth !== w || canvas.clientHeight !== h) resize();
      mctx.globalCompositeOperation = "destination-out";   // the trail slowly disappears
      mctx.fillStyle = "rgba(0,0,0,.025)";
      mctx.fillRect(0, 0, mask.width, mask.height);
      const u = unit() * dpr, cx = mask.width / 2, cy = mask.height / 2;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      (phoneLayout.matches ? itemsPhone : itemsDesk).forEach(({ img, x, y, w: iw }) => {
        if (!img.complete || !img.naturalWidth) return;
        const dw = iw * u, dh = dw * (img.naturalHeight / img.naturalWidth);
        ctx.drawImage(img, cx + (x - 864) * u, cy + (y - 558.5) * u, dw, dh);
      });
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mask, 0, 0);
    };
  })();

  function loop() {
    if (current === "folder" || current === "assessment") {
      if (current === "folder") { renderTilt(); reveal(); }
      renderScroll();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function enterFolder() { tilt.tx = 0; tilt.ty = 0; }

  /* =======================================================
     08 INITIALISATION · 09 QUESTIONNAIRE · 10 SELECTED
     ======================================================= */
  const assessment = scenes.assessment;
  const MAX = 3;
  const chooseEl = $("#choose");
  const connectors = $("#connectors");
  const qFrame = $("#question-frame");
  const options = $$(".option", assessment);
  const lines = new Map();                       // key → connector element

  let assessmentStarted = false;
  async function enterAssessment() {
    if (assessmentStarted) return;
    assessmentStarted = true;
    await wait(t(500));
    await typeHeader(assessment);                 // 08: screen first, then the words
    await wait(t(500));
    assessment.dataset.state = "question";        // brackets expand
    await wait(t(1200));
    for (const el of $$(".question [data-type]", assessment)) await type(el, 55);
    await wait(t(400));
    for (const li of options) {                   // 09: options one after another
      li.classList.add("is-shown");
      await wait(t(250));
      await type($(".option__label", li), 38);
      await wait(t(120));
    }
    assessment.dataset.state = "choose";
    await type($(".choose [data-type]", assessment), 50);
    restoreSelection();
  }

  // dotted glowing line from the question to a chosen circle
  function drawConnector(btn) {
    const box = assessment.getBoundingClientRect();
    const f = qFrame.getBoundingClientRect();
    const d = btn.querySelector(".option__dot").getBoundingClientRect();
    const cx = f.left + f.width / 2, cy = f.top + f.height / 2;
    const dx = d.left + d.width / 2 - cx, dy = d.top + d.height / 2 - cy;
    const angle = Math.atan2(dy, dx);
    const rx = f.width * 0.35, ry = f.height * 0.28;          // start at the edge of the question
    const r0 = (rx * ry) / Math.hypot(ry * Math.cos(angle), rx * Math.sin(angle));
    const len = Math.hypot(dx, dy) - r0 - d.width / 2;
    if (len <= 0) return null;
    // connector-line.svg: 309.4 px of line inside 392 × 84.6 px including the glow
    const pad = (len * (392.012 / 309.412) - len) / 2;
    const img = new Image();
    img.src = "assets/img/connector-line.svg";
    img.alt = "";
    img.className = "connector";
    img.style.width = `${len + pad * 2}px`;
    img.style.left = `${cx + Math.cos(angle) * (r0 - pad) - box.left}px`;
    img.style.top = `${cy + Math.sin(angle) * (r0 - pad) - box.top}px`;
    img.style.transform = `translateY(-50%) rotate(${angle}rad)`;
    connectors.appendChild(img);
    return img;
  }

  function select(li, on) {
    const btn = $("button", li), key = li.dataset.key;
    btn.setAttribute("aria-pressed", String(on));
    if (on) {
      lines.set(key, drawConnector(btn));
      if (!state.preferences.includes(key)) state.preferences.push(key);
    } else {
      const line = lines.get(key);
      if (line) { line.classList.add("is-leaving"); setTimeout(() => line.remove(), 300); }
      lines.delete(key);
      state.preferences = state.preferences.filter((k) => k !== key);
    }
    save();
    assessment.dispatchEvent(new CustomEvent("preferences", { detail: [...state.preferences] }));
  }

  options.forEach((li) => {
    $("button", li).addEventListener("click", () => {
      if (assessment.dataset.state !== "choose") return;
      const isOn = state.preferences.includes(li.dataset.key);
      if (isOn) select(li, false);
      else if (state.preferences.length < MAX) select(li, true);
      else { chooseEl.classList.remove("shake"); void chooseEl.offsetWidth; chooseEl.classList.add("shake"); }
      afterChoice();
    });
  });

  /* TRY-OUT: three options chosen → the screen collapses into a point
     and the "take a pic" page (photo.html) opens out of it.
     To remove: delete this block and the afterChoice() call above. */
  let goTimer = 0;
  function afterChoice() {
    clearTimeout(goTimer);
    if (state.preferences.length === MAX) goTimer = setTimeout(goToPhoto, t(2200));
  }
  function goToPhoto() {
    if (state.preferences.length !== MAX) return;
    sessionStorage.setItem("lobster.enter", "dot");
    if (reduced) { location.href = "photo.html"; return; }
    const dot = document.createElement("div");
    dot.className = "collapse-dot is-on";
    document.body.append(dot);
    document.body.classList.add("is-collapsing");
    assessment.classList.add("is-collapsing");
    setTimeout(() => { location.href = "photo.html"; }, 1050);
  }

  function restoreSelection() {
    const saved = state.preferences.slice(0, MAX);
    state.preferences = [];
    saved.forEach((key) => { const li = options.find((o) => o.dataset.key === key); if (li) select(li, true); });
  }

  addEventListener("resize", () => {
    lines.forEach((line, key) => {
      line?.remove();
      const li = options.find((o) => o.dataset.key === key);
      lines.set(key, drawConnector($("button", li)));
    });
  });

  /* ---------- the "45." logo always takes you back to frame 01 ---------- */
  $$(".logo").forEach((logo) => {
    logo.setAttribute("role", "link");
    logo.setAttribute("tabindex", "0");
    logo.setAttribute("aria-label", "45. — back to the start");
    const restart = () => {
      sessionStorage.removeItem(STORAGE_KEY);       // forget ID and chosen options
      document.body.classList.add("is-leaving");
      setTimeout(() => { location.href = location.pathname; }, t(450));
    };
    logo.addEventListener("click", restart);
    logo.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); restart(); } });
  });

  /* ---------- start (optional #scene in the address for editing) ---------- */
  const start = location.hash.slice(1);
  if (start === "folder" || start === "assessment") {
    $$("#login [data-type]").forEach((el) => { el.textContent = el.dataset.full; });
    $$("#login .tw-hidden").forEach((el) => el.classList.remove("tw-hidden"));
    login.dataset.state = "verified";
    verifyBtn.disabled = true;
    show("folder");
    if (start === "assessment") { openFolder(); scroll.lockUntil = 0; scroll.target = scroll.d = maxDist(); }
  }
})();
