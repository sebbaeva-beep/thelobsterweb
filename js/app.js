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

  /* ---------- application state ---------- */
  const STORAGE_KEY = "lobster.state";
  const state = Object.assign(
    { idNumber: "", preferences: [] },
    JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}")
  );
  const save = () => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.lobster = { state };                     // for future questionnaire stages

  /* ---------- scene switching ---------- */
  const scenes = { login: $("#login"), folder: $("#folder"), assessment: $("#assessment") };
  const onEnter = { folder: enterFolder, assessment: enterAssessment };
  let current = "login";

  function show(name) {
    current = name;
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

  idInput.addEventListener("input", () => { idValue.textContent = idInput.value; });
  $(".id-field").addEventListener("click", () => idInput.focus());
  if (finePointer) idInput.focus({ preventScroll: true });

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
    state.idNumber = idInput.value.trim();
    save();
    idInput.blur();
    verifyBtn.disabled = true;
    login.dataset.state = "decoding";            // 02
    await decode();
    await wait(t(250));
    login.dataset.state = "verified";            // 03: brackets contract
    await wait(t(2300));
    show("folder");                               // 04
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

  function renderTilt() {
    tilt.x += (tilt.tx - tilt.x) * 0.08;
    tilt.y += (tilt.ty - tilt.y) * 0.08;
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
  // touch screens: the button jumps away when you try to tap it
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
  openBtn.addEventListener("click", () => {
    if (folderScene.dataset.state !== "closed") return;
    folderScene.dataset.state = "open";
    openBtn.disabled = true;
    trashBtn.disabled = true;
    trashBtn.style.left = ""; trashBtn.style.top = "";
    tilt.active = false; tilt.tx = 0; tilt.ty = 0;   // folder returns to rest
    scroll.enabled = false;
    setTimeout(() => { scroll.enabled = true; }, t(1100));
  });

  /* --- 07: the letter follows the scroll (reversible) --- */
  const scroll = { target: 0, p: 0, enabled: false, distance: 0, over: 0 };
  const travel = () => innerHeight * 1.1;          // scroll distance for the whole reveal
  const OVERSCROLL = 1.35;                         // keep scrolling past the letter → frame 08

  function addScroll(dy) {
    if (current !== "folder" || folderScene.dataset.state !== "open" || !scroll.enabled) return;
    scroll.distance = clamp(scroll.distance + dy, 0, travel() * OVERSCROLL);
    scroll.target = clamp(scroll.distance / travel(), 0, 1);
    if (scroll.distance >= travel() * OVERSCROLL - 1 && scroll.p > 0.98) {
      scroll.enabled = false;
      show("assessment");
    }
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
    const step = { ArrowDown: 80, PageDown: innerHeight * 0.6, " ": innerHeight * 0.6, ArrowUp: -80, PageUp: -innerHeight * 0.6 }[e.key];
    if (step && current === "folder") addScroll(step);
  });

  $("#letter-next").addEventListener("click", () => {
    if (current === "folder" && scroll.p > 0.9) { scroll.enabled = false; show("assessment"); }
  });

  function renderScroll() {
    scroll.p += (scroll.target - scroll.p) * 0.12;
    if (Math.abs(scroll.target - scroll.p) < 0.0005) scroll.p = scroll.target;
    folderScene.style.setProperty("--p", scroll.p.toFixed(4));
  }

  function loop() {
    if (current === "folder") { renderTilt(); renderScroll(); }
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

  async function enterAssessment() {
    if (assessment.dataset.state !== "init") return;
    await wait(t(1300));                          // only the small brackets
    assessment.dataset.state = "question";        // brackets expand, question appears
    await wait(t(1500));
    for (const li of options) { li.classList.add("is-shown"); await wait(t(220)); }
    await wait(t(300));
    assessment.dataset.state = "choose";          // 09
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
    });
  });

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

  /* ---------- start (optional #scene in the address for editing) ---------- */
  const start = location.hash.slice(1);
  if (start === "folder" || start === "assessment") {
    login.dataset.state = "verified";
    verifyBtn.disabled = true;
    show(start);
  }
})();
