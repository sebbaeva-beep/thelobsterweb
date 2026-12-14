/* =========================================================
   "take a pic" try-out page (photo.html)
   1. turns on the front camera
   2. replaces the background with white (passport photo),
      using MediaPipe's selfie segmenter, served from this site
   3. TAKE A PIC → 3-2-1 → flash → the photo is clipped to the file
   The photo never leaves the browser: it is kept in
   sessionStorage ("lobster.state".photo) together with the answers.
   ========================================================= */
const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const pp = $("#pp");
const video = $("#video");
const live = $("#live");
const photo = $("#photo");
const btnShot = $("#btn-shot");
const btnRetake = $("#btn-retake");
const msg = $("#msg");
const caption = $("#caption");

/* ---------- personal file (from the earlier screens) ---------- */
const STORAGE_KEY = "lobster.state";
const state = Object.assign({ idNumber: "", preferences: [] }, JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}"));
const save = () => {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch { /* storage full: keep the photo on screen only */ }
};

const TRAITS = {
  physical: "Physical activity", technology: "Technology", creativity: "Creativity",
  communication: "Communication", organization: "Organization", people: "Working with people",
};
// placeholder until the catalogue (where the profession is chosen) exists
const PROFESSIONS = {
  physical: "Construction worker", technology: "Machine operator", creativity: "Poster painter",
  communication: "Radio announcer", organization: "Archive clerk", people: "Social worker",
};
const id = state.idNumber || "0000";
$("#f-id").textContent = id;
$("#f-id2").textContent = id;
$("#f-traits").textContent = state.preferences.length ? state.preferences.map((k) => TRAITS[k] || k).join(", ") : "—";
$("#f-profession").textContent = state.profession || PROFESSIONS[state.preferences[0]] || "To be assigned";
const today = new Date().toLocaleDateString("en-GB").replace(/\//g, ".");

/* ---------- shutter sound (synthesised, follows the site's sound switch) ---------- */
let actx = null;
function shutter() {
  if (localStorage.getItem("lobster.sound") === "off") return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const now = actx.currentTime;
    [0, 0.07].forEach((dt, i) => {
      const len = 0.05, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate);
      const d = buf.getChannelData(0);
      for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / d.length, 3);
      const src = actx.createBufferSource(); src.buffer = buf;
      const f = actx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = i ? 1800 : 3200; f.Q.value = 0.8;
      const g = actx.createGain(); g.gain.value = i ? 0.35 : 0.5;
      src.connect(f).connect(g).connect(actx.destination); src.start(now + dt);
    });
  } catch { /* no sound */ }
}

/* ---------- background removal ---------- */
let segmenter = null;
async function loadSegmenter() {
  try {
    const { FilesetResolver, ImageSegmenter } = await import("../vendor/mediapipe/vision_bundle.mjs");
    const files = await FilesetResolver.forVisionTasks(new URL("../vendor/mediapipe/wasm", import.meta.url).href);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: new URL("../assets/models/selfie_segmenter.tflite", import.meta.url).href, delegate },
      runningMode: "VIDEO", outputConfidenceMasks: true, outputCategoryMask: false,
    });
    try { segmenter = await ImageSegmenter.createFromOptions(files, opts("GPU")); }
    catch { segmenter = await ImageSegmenter.createFromOptions(files, opts("CPU")); }
  } catch (e) {
    console.warn("background removal unavailable", e);   // the photo is still taken, just without the white background
  }
}

const maskCanvas = document.createElement("canvas");
const maskCtx = maskCanvas.getContext("2d");
let maskData = null;
const W = 700, H = 900;                  // 7:9 passport proportion
live.width = W; live.height = H;
const ctx = live.getContext("2d");

function crop() {
  // centre crop of the camera picture to 7:9
  const vw = video.videoWidth, vh = video.videoHeight;
  const target = W / H;
  let sw = vw, sh = vh;
  if (vw / vh > target) sw = vh * target; else sh = vw / target;
  return { sx: (vw - sw) / 2, sy: (vh - sh) / 2, sw, sh };
}

function drawFrame(now) {
  if (!video.videoWidth) return;
  const { sx, sy, sw, sh } = crop();
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.translate(W, 0); ctx.scale(-1, 1);           // mirror, like a real mirror
  ctx.filter = "brightness(1.06) contrast(1.04)";
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, W, H);
  ctx.filter = "none";
  if (segmenter) {
    let mask = null;
    try {
      segmenter.segmentForVideo(video, now, (res) => {
        const m = res.confidenceMasks && res.confidenceMasks[0];
        if (!m) return;
        const mw = m.width, mh = m.height, arr = m.getAsFloat32Array();
        if (maskCanvas.width !== mw || maskCanvas.height !== mh) {
          maskCanvas.width = mw; maskCanvas.height = mh; maskData = maskCtx.createImageData(mw, mh);
        }
        const px = maskData.data;
        for (let i = 0; i < arr.length; i++) {
          // soft edge: 0.35…0.75 confidence fades from background to person
          const a = Math.min(1, Math.max(0, (arr[i] - 0.35) / 0.4));
          px[i * 4 + 3] = a * 255;
        }
        maskCtx.putImageData(maskData, 0, 0);
        mask = { mw, mh };
      });
    } catch { /* skip this frame */ }
    if (mask) {
      // the mask covers the whole camera picture: cut the same crop out of it
      const kx = mask.mw / video.videoWidth, ky = mask.mh / video.videoHeight;
      ctx.globalCompositeOperation = "destination-in";
      ctx.filter = `blur(${Math.round(W / 220)}px)`;
      ctx.drawImage(maskCanvas, sx * kx, sy * ky, sw * kx, sh * ky, 0, 0, W, H);
      ctx.filter = "none";
    }
  }
  ctx.restore();
  // white passport background behind the person
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
}

let running = false;
function loop() {
  if (!running) return;
  if (video.readyState >= 2) drawFrame(performance.now());
  requestAnimationFrame(loop);
}

/* ---------- camera ---------- */
let stream = null;
async function startCamera() {
  pp.dataset.state = "loading";
  msg.textContent = "turning on the camera…";
  btnShot.disabled = true;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    pp.dataset.state = "denied";
    msg.textContent = "camera is not available in this browser";
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false,
    });
  } catch (e) {
    pp.dataset.state = "denied";
    msg.textContent = "camera access denied. allow the camera for this site and press TAKE A PIC";
    btnShot.disabled = false;
    return;
  }
  video.srcObject = stream;
  await video.play().catch(() => {});
  if (!segmenter) { msg.textContent = "preparing the photo booth…"; await loadSegmenter(); }
  pp.dataset.state = "live";
  caption.textContent = "look into the camera";
  btnShot.disabled = false;
  running = true;
  loop();
}
function stopCamera() {
  running = false;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}

async function takePic() {
  if (pp.dataset.state === "denied") { startCamera(); return; }
  if (pp.dataset.state !== "live") return;
  pp.dataset.state = "counting";
  const count = $("#count");
  for (const n of ["3", "2", "1"]) { count.textContent = n; await wait(800); }
  count.textContent = "";
  drawFrame(performance.now());
  const url = live.toDataURL("image/jpeg", 0.88);
  shutter();
  const flash = $("#flash");
  flash.classList.remove("is-on"); void flash.offsetWidth; flash.classList.add("is-on");
  photo.src = url;
  stopCamera();
  await wait(250);
  attach(url);
}

function attach(url) {
  photo.src = url;
  pp.dataset.state = "attached";
  caption.textContent = `${id} · ${today}`;
  $("#f-status").textContent = "Photo attached";
  state.photo = url;
  save();
}

btnShot.addEventListener("click", takePic);
btnRetake.addEventListener("click", () => {
  delete state.photo; save();
  $("#f-status").textContent = "Awaiting photo";
  startCamera();
});

// arriving from the questionnaire: the page opens out of a glowing point
if (sessionStorage.getItem("lobster.enter") === "dot") {
  sessionStorage.removeItem("lobster.enter");
  document.body.classList.add("from-dot");
  setTimeout(() => document.body.classList.remove("from-dot"), 1300);
}

if (state.photo) attach(state.photo);
else startCamera();
