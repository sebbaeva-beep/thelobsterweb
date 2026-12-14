/* =========================================================
   45. your new life — interactions
   Scenes: #login → #folder → #assessment
   Jump straight to a scene while editing: add #folder or
   #assessment to the address (e.g. index.html#assessment).
   ========================================================= */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const t = (ms) => (reduced ? Math.min(ms, 300) : ms);

  /* ---------- scene switching ---------- */
  const scenes = { login: $("#login"), folder: $("#folder"), assessment: $("#assessment") };
  const enter = { assessment: startAssessment };

  function show(name) {
    Object.entries(scenes).forEach(([key, el]) => el.classList.toggle("is-active", key === name));
    document.querySelector('meta[name="theme-color"]')
      .setAttribute("content", name === "folder" ? "#e1e1d7" : "#323c41");
    if (enter[name]) enter[name]();
  }

  /* =======================================================
     1. LOGIN
     ======================================================= */
  const login = scenes.login;
  const form = $("#login-form");
  const idInput = $("#id-number");
  const mask = $(".id-field__mask");
  const verifyBtn = $(".btn-verify");
  const codeEl = $(".code");

  idInput.addEventListener("input", () => {
    const n = idInput.value.length;
    mask.textContent = n ? "*".repeat(n) : "*****";
  });

  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const randomCode = () => Array.from({ length: 8 }, () => LETTERS[Math.floor(Math.random() * 26)]).join(" ");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (login.dataset.state !== "input") return;
    verifyBtn.disabled = true;
    login.dataset.state = "scan";

    // scrambling code, ends on the code from the design
    const end = performance.now() + t(1800);
    await new Promise((done) => {
      const tick = () => {
        if (performance.now() >= end) { codeEl.textContent = "Z T Y D I S P W"; return done(); }
        codeEl.textContent = randomCode();
        setTimeout(tick, 70);
      };
      tick();
    });
    await wait(t(700));
    login.dataset.state = "verified";
    await wait(t(1800));
    show("folder");
  });

  /* =======================================================
     2. FOLDER + LETTER
     ======================================================= */
  const folder = scenes.folder;
  const trashBtn = $("#btn-trash");
  const openBtn = $("#btn-open");
  const paper = $("#paper");

  // "send to trash" escapes the first time you get close to it
  const escape = () => {
    if (folder.dataset.state !== "closed") return;
    if (!folder.classList.contains("trash-escaped")) {
      folder.classList.add("trash-escaped");
    } else {
      trashBtn.classList.remove("shake"); void trashBtn.offsetWidth; trashBtn.classList.add("shake");
    }
  };
  trashBtn.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") escape(); });
  trashBtn.addEventListener("click", escape);

  openBtn.addEventListener("click", () => {
    if (folder.dataset.state !== "closed") return;
    folder.classList.add("trash-escaped");
    folder.dataset.state = "paper";
    openBtn.disabled = true;
  });

  const openLetter = () => {
    if (folder.dataset.state === "paper") folder.dataset.state = "letter";
  };
  paper.addEventListener("click", openLetter);
  // swipe / scroll up on the sheet
  let touchY = null;
  folder.addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  folder.addEventListener("touchend", (e) => {
    if (touchY == null) return;
    const dy = touchY - e.changedTouches[0].clientY;
    touchY = null;
    if (dy > 40) openLetter();
  });
  folder.addEventListener("wheel", (e) => {
    if (folder.dataset.state === "paper" && Math.abs(e.deltaY) > 8) openLetter();
  }, { passive: true });

  $("#letter-next").addEventListener("click", (e) => { e.stopPropagation(); show("assessment"); });

  /* =======================================================
     3. PERSONAL ASSESSMENT
     ======================================================= */
  const assessment = scenes.assessment;
  const MAX = 3;
  const chosen = [];
  const countEl = $("#choose-count");
  const chooseEl = $("#choose");
  const connectors = $("#connectors");
  const qFrame = $("#question-frame");

  async function startAssessment() {
    if (assessment.dataset.state !== "intro") return;
    await wait(t(1600));
    assessment.dataset.state = "choose";
    updateCount();
  }

  function updateCount() { countEl.textContent = `${chosen.length}/${MAX}`; }

  // dashed glowing line from the question to the chosen dot
  function drawConnector(btn) {
    const sceneBox = assessment.getBoundingClientRect();
    const f = qFrame.getBoundingClientRect();
    const d = btn.querySelector(".option__dot").getBoundingClientRect();
    const cx = f.left + f.width / 2, cy = f.top + f.height / 2;
    const dx = d.left + d.width / 2 - cx, dy = d.top + d.height / 2 - cy;
    const angle = Math.atan2(dy, dx);
    const rx = f.width * 0.35, ry = f.height * 0.28;            // start just outside the text
    const r0 = (rx * ry) / Math.hypot(ry * Math.cos(angle), rx * Math.sin(angle));
    const len = Math.hypot(dx, dy) - r0 - d.width / 2;
    if (len <= 0) return null;

    // connector-line.svg = 309.4 px of line inside 392 × 84.6 px of glow
    const img = document.createElement("img");
    img.src = "assets/img/connector-line.svg";
    img.alt = "";
    img.className = "connector";
    const pad = (len * (392.012 / 309.412) - len) / 2;
    const w = len + pad * 2;
    img.style.width = `${w}px`;
    const sx = cx + Math.cos(angle) * (r0 - pad) - sceneBox.left;
    const sy = cy + Math.sin(angle) * (r0 - pad) - sceneBox.top;
    img.style.left = `${sx}px`;
    img.style.top = `${sy}px`;
    img.style.transform = `translateY(-50%) rotate(${angle}rad)`;
    connectors.appendChild(img);
    return img;
  }

  function redrawConnectors() {
    connectors.innerHTML = "";
    chosen.forEach((c) => { c.line = drawConnector(c.btn); });
  }
  addEventListener("resize", redrawConnectors);

  $$(".option button", assessment).forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = chosen.findIndex((c) => c.btn === btn);
      if (i >= 0) {                                   // un-choose
        chosen[i].line?.remove();
        chosen.splice(i, 1);
        btn.setAttribute("aria-pressed", "false");
      } else if (chosen.length < MAX) {
        btn.setAttribute("aria-pressed", "true");
        chosen.push({ btn, key: btn.closest(".option").dataset.key, line: drawConnector(btn) });
      } else {
        chooseEl.classList.remove("shake"); void chooseEl.offsetWidth; chooseEl.classList.add("shake");
      }
      updateCount();
      assessment.dispatchEvent(new CustomEvent("choice", { detail: chosen.map((c) => c.key) }));
    });
  });

  /* ---------- start ---------- */
  const start = location.hash.slice(1);
  if (scenes[start] && start !== "login") {
    if (start === "folder" || start === "assessment") login.dataset.state = "verified";
    show(start);
  }
  addEventListener("hashchange", () => { const s = location.hash.slice(1); if (scenes[s]) show(s); });
})();
