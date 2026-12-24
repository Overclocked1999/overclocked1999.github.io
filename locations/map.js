// Draws every published location, a million of them if there are that many: each
// one is counted into its pixel, and brighter pixels hold more.
const map = document.getElementById("map"), base = document.getElementById("base"), fx = document.getElementById("fx");
const ctx = base.getContext("2d"), fc = fx.getContext("2d");
const counter = document.getElementById("count"), goal = Number(counter.dataset.total);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let pts = null, land = null, w = 0, h = 0, cx = 0.5, cy = 0.4, size = 0, shown = 0, queued = false;

const py = (lat) => { const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
// Dark cyan through white, by the logarithm of the count.
const RAMP = new Uint32Array(256).map((_, i) => {
  const t = i / 255, c = (a, b, d) => Math.round(t < 0.6 ? a + ((b - a) * t) / 0.6 : b + ((d - b) * (t - 0.6)) / 0.4);
  return (255 << 24) | (c(110, 224, 245) << 16) | (c(88, 201, 255) << 8) | c(14, 54, 250);
});

function resize() {
  const first = !w;
  w = map.clientWidth; h = map.clientHeight;
  for (const c of [base, fx]) { c.width = w; c.height = h; }
  size = first ? Math.max(w, 1) : Math.max(size, w);
  draw();
}

function draw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; paint(); });
}

function paint() {
  const hw = w / 2 / size, hh = h / 2 / size;
  cx = Math.max(hw, Math.min(1 - hw, cx));
  cy = hh >= 0.5 ? 0.5 : Math.max(hh, Math.min(1 - hh, cy));
  const ox = w / 2 - cx * size, oy = h / 2 - cy * size;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#14191c"; ctx.fillRect(0, 0, w, h);
  if (land) {
    ctx.setTransform(size, 0, 0, size, ox, oy);
    ctx.fillStyle = "#0b0d0e"; ctx.fill(land, "evenodd");
    ctx.strokeStyle = "#313a3f"; ctx.lineWidth = 0.7 / size; ctx.stroke(land);
  }
  if (!pts) return;
  const n = Math.floor((pts.length / 2) * shown), all = pts.length / 2;
  const hits = new Uint16Array(w * h), k = size / 65535;
  // A stride through the list, so that a partial picture covers the world.
  const stride = all > 2 ? coprime(Math.floor(all * 0.618), all) : 1;
  for (let i = 0, j = 0; i < n; i++, j = (j + stride) % all) {
    const x = (pts[2 * j] * k + ox) | 0, y = (pts[2 * j + 1] * k + oy) | 0;
    if (x >= 0 && y >= 0 && x < w && y < h) { const p = y * w + x; if (hits[p] < 65535) hits[p]++; }
  }
  let top = 1;
  for (const v of hits) if (v > top) top = v;
  const img = ctx.getImageData(0, 0, w, h), out = new Uint32Array(img.data.buffer), f = 235 / Math.log1p(top);
  for (let p = 0; p < hits.length; p++) if (hits[p]) out[p] = RAMP[20 + ((Math.log1p(hits[p]) * f) | 0)];
  ctx.putImageData(img, 0, 0);
}
function coprime(a, n) { const g = (x, y) => (y ? g(y, x % y) : x); while (g(a, n) !== 1) a++; return a; }

const rings = [];
function effects(t) {
  fc.clearRect(0, 0, w, h);
  if (pts && rings.length < 14 && Math.random() < 0.25) {
    const j = Math.floor(Math.random() * (pts.length / 2));
    rings.push({ x: pts[2 * j] / 65535, y: pts[2 * j + 1] / 65535, t });
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i], a = (t - r.t) / 1600;
    if (a >= 1) { rings.splice(i, 1); continue; }
    const x = (r.x - cx) * size + w / 2, y = (r.y - cy) * size + h / 2;
    fc.strokeStyle = `rgba(95,211,216,${1 - a})`; fc.lineWidth = 1.5;
    fc.beginPath(); fc.arc(x, y, 2 + 20 * a, 0, 7); fc.stroke();
  }
  requestAnimationFrame(effects);
}

function reveal(t0) {
  const step = (t) => {
    const a = Math.min(1, (t - t0) / 3500);
    shown = 1 - (1 - a) ** 3;
    counter.textContent = Math.round(goal * shown).toLocaleString("en");
    paint();
    if (a < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const zoom = (f, x, y) => {
  const wx = cx + (x - w / 2) / size, wy = cy + (y - h / 2) / size;
  size = Math.max(w, Math.min(w * 200, size * f));
  cx = wx - (x - w / 2) / size; cy = wy - (y - h / 2) / size;
  draw();
};
map.addEventListener("wheel", (e) => { e.preventDefault(); const b = map.getBoundingClientRect(); zoom(2 ** (-Math.sign(e.deltaY) * 0.4), e.clientX - b.left, e.clientY - b.top); }, { passive: false });
map.addEventListener("dblclick", (e) => { const b = map.getBoundingClientRect(); zoom(2, e.clientX - b.left, e.clientY - b.top); });
map.addEventListener("pointerdown", (e) => map.setPointerCapture(e.pointerId));
map.addEventListener("pointermove", (e) => { if (!e.buttons) return; cx -= e.movementX / size; cy -= e.movementY / size; draw(); });

counter.textContent = goal.toLocaleString("en");
new ResizeObserver(resize).observe(map);
const [world, bin] = await Promise.all([fetch("world.json").then((r) => r.json()), fetch("points.bin").then((r) => (r.ok ? r.arrayBuffer() : new ArrayBuffer(0)))]);
land = new Path2D();
for (const r of world.land.flatMap((c) => c.p)) {
  let x = 0, y = 0;
  for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; land[i ? "lineTo" : "moveTo"]((x / 100 + 180) / 360, py(y / 100)); }
  land.closePath();
}
pts = new Uint16Array(bin);
if (still) { shown = 1; draw(); } else { reveal(performance.now()); requestAnimationFrame(effects); }
