"use strict";
{
const $ = (id) => document.getElementById(id);
const MARS_KM = 3389.5, RAD = Math.PI / 180, SHEET = 25, NEAR = 1.3, HALF = Math.tan(16 * RAD);
const START = { country: "Türkiye", town: "Tarsus" };
const NOTES = { Jezero: "NASA’s Perseverance rover landed in this crater in February 2021." };
const still = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = $("globe"), stage = canvas.parentElement;

let towns = [], country = START.country, chosen = null, over = null;
let W = 1, H = 1, started = false, asked = false, flight = null, three = null;
const view = { lat: 12, lon: -25, d: 4.3 };                 // camera above this point, d = distance in Mars radii

const place = (lat, lon, r = 1) => [r * Math.cos(lat * RAD) * Math.cos(lon * RAD), r * Math.sin(lat * RAD), -r * Math.cos(lat * RAD) * Math.sin(lon * RAD)];
/* On wide screens the globe moves left to leave room for the road sign. */
const aside = () => matchMedia("(min-width: 821px)").matches ? W * 0.09 : 0;
/* Distance at which the whole planet fits. */
const whole = () => 1.16 / Math.sin(Math.atan(HALF * Math.min(1, (W - 2 * aside()) / H)));
const wrap = (lon) => ((lon + 540) % 360) - 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const km = (n) => n < 1 ? Math.round(n * 1000) + " m" : n.toLocaleString("en") + " km";

/* ---------- globe ---------- */
function build() {
  const T = THREE, renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 0.05, 20);
  const load = new T.TextureLoader();
  const ready = (t) => { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); draw(); };
  const map = load.load("img/mars.jpg", (t) => { ready(t); $("wait").hidden = true; }, undefined, () => { $("wait").textContent = "The map of Mars did not load. Please reload the page."; });
  map.colorSpace = T.SRGBColorSpace;
  const slopes = load.load("img/slopes.jpg", ready);
  const ball = new T.Mesh(new T.SphereGeometry(1, 192, 96), new T.MeshStandardMaterial({ map, normalMap: slopes, roughness: 1 }));
  const sun = new T.DirectionalLight(0xffe9cf, 4.6);
  scene.add(ball, sun, new T.AmbientLight(0xffd2a6, 1.25));

  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(towns.flatMap((t) => place(t.lat, t.lon, 1.0015)), 3));
  g.setAttribute("width", new T.Float32BufferAttribute(towns.map((t) => t.km / MARS_KM), 1));
  g.setAttribute("kind", new T.Float32BufferAttribute(towns.map(() => 0), 1));
  const dots = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { scale: { value: 1 }, dpr: { value: 1 } },
    vertexShader: `attribute float width; attribute float kind; uniform float scale, dpr; varying float vKind, vSize;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vKind = kind;
        float least = (kind > 1.5 ? 17.0 : kind > 0.5 ? 12.0 : 5.0) * dpr;
        vSize = max(least, 1.2 * width * scale / -p.z); gl_PointSize = vSize; gl_Position = projectionMatrix * p;
        if (dot(position, cameraPosition) < 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform float dpr; varying float vKind, vSize;
      void main() { float r = length(gl_PointCoord - 0.5) * vSize, edge = vSize * 0.5 - 0.5;
        if (r > edge + 0.5) discard;
        bool ring = vSize > (vKind > 0.5 ? 19.0 : 9.0) * dpr;
        float line = (vKind > 0.5 ? 2.5 : 1.6) * dpr;
        if (ring && r < edge - line) discard;
        vec3 white = vec3(1.0, 0.97, 0.91), blue = vec3(0.04, 0.29, 0.62), gold = vec3(1.0, 0.82, 0.24);
        vec3 c = vKind > 1.5 ? gold : (vKind > 0.5 && !ring && r < edge - 2.0 * dpr) ? blue : white;
        if (vKind > 1.5 && !ring && r < edge - 3.0 * dpr) c = blue;
        gl_FragColor = vec4(c, (vKind > 0.5 ? 1.0 : 0.8) * clamp(edge + 0.5 - r, 0.0, 1.0)); }`,
  }));
  scene.add(dots);
  return { renderer, scene, camera, sun, dots };
}

function paintKinds() {
  if (!three) return;
  const kind = three.dots.geometry.attributes.kind;
  towns.forEach((t, i) => kind.setX(i, t === chosen ? 2 : t.country === country ? 1 : 0));
  kind.needsUpdate = true;
}

function draw() { if (!asked) { asked = true; requestAnimationFrame(frame); } }

function frame(now) {
  asked = false;
  if (flight) {
    const p = clamp((now - flight.t0) / flight.ms, 0, 1), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
    view.lat = flight.from.lat + (flight.to.lat - flight.from.lat) * e;
    view.lon = wrap(flight.from.lon + flight.turn * e);
    view.d = flight.from.d + (flight.to.d - flight.from.d) * e + flight.lift * Math.sin(Math.PI * e);
    if (p < 1) draw(); else flight = null;
  }
  if (!three) return;
  const { renderer, scene, camera, sun, dots } = three;
  camera.position.set(...place(view.lat, view.lon, view.d));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  sun.position.set(-1.6, 1.3, 1.9).applyQuaternion(camera.quaternion);   // light always comes from the upper left
  dots.material.uniforms.scale.value = renderer.domElement.height / 2 / HALF;
  dots.material.uniforms.dpr.value = renderer.getPixelRatio();
  renderer.render(scene, camera);
  names();
}

/* Screen position of a town, or null when it is behind the planet. */
function onScreen(t) {
  const { camera } = three, v = new THREE.Vector3(...place(t.lat, t.lon));
  if (v.dot(camera.position) < 1.02) return null;
  v.project(camera);
  return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
}

function names() {
  const wanted = [...new Set([chosen, over, ...towns.filter((t) => t.country === country)])].filter(Boolean);
  const taken = [], out = [], spots = wanted.map((t) => [t, onScreen(t)]).filter((s) => s[1]);
  for (const t of wanted) {
    const at = onScreen(t);
    if (!at || out.length > 30) continue;
    const w = t.name.length * 8.2 + 16, half = t.km / MARS_KM * H / 2 / HALF / (view.d - 1) / 2;
    const x = at[0] - w / 2, off = Math.max(12, Math.min(half * 1.2, H / 2 - 40));
    const free = (y) => !taken.some((b) => x < b[0] + b[2] && x + w > b[0] && y < b[1] + 24 && y + 24 > b[1])
      && !spots.some(([o, p]) => o !== t && p[0] > x - 7 && p[0] < x + w + 7 && p[1] > y - 7 && p[1] < y + 31);
    let y = at[1] - off - 25;                               // above the crater, or below it when that spot is taken
    if (!free(y)) y = at[1] + off;
    if (!free(y)) { if (t !== over && t !== chosen) continue; y = at[1] - off - 25; }
    taken.push([x, y, w]);
    const s = document.createElement("span");
    s.textContent = t.name;
    s.className = t === chosen ? "main" : "";
    s.style.transform = `translate(${Math.round(at[0])}px, ${Math.round(y)}px) translateX(-50%)`;
    out.push(s);
  }
  $("names").replaceChildren(...out);
}

function fly(to) {
  const turn = wrap(to.lon - view.lon), far = Math.hypot(turn, to.lat - view.lat);
  if (still.matches || !three) { Object.assign(view, to); flight = null; draw(); return; }
  flight = { from: { ...view }, to, turn, lift: Math.min(far / 90, 1) * 0.9, ms: 900 + Math.min(far, 180) * 8, t0: performance.now() };
  draw();
}

/* ---------- choosing ---------- */
function choose(t, move = true) {
  chosen = t;
  if (t.country !== country) setCountry(t.country, false);
  const i = towns.indexOf(t), k = i % SHEET, across = Math.max(3.2 * t.km, 26);
  $("name").textContent = t.name;
  $("origin").textContent = t.origin;
  $("width").textContent = km(t.km);
  $("year").textContent = t.year;
  $("note").textContent = NOTES[t.name] || "";
  $("photo").style.backgroundImage = `url(img/closeups/${Math.floor(i / SHEET)}.jpg)`;
  $("photo").style.backgroundPosition = `${k % 5 * 25}% ${Math.floor(k / 5) * 25}%`;
  $("ring").style.width = t.km / across * 112 + "%";
  $("ring").hidden = t.km > 8;
  $("caption").textContent = t.km < 1 ? "The crater is too small to see in this picture. The circle shows where it is."
    : `Seen from orbit in infrared. The picture is ${Math.round(across)} km wide.`;
  $("sign").hidden = false;
  document.querySelectorAll("#towns button").forEach((b) => b.setAttribute("aria-current", b.dataset.i === String(i)));
  paintKinds();
  if (move) fly({ lat: clamp(t.lat, -84, 84), lon: t.lon, d: clamp(1 + t.km / MARS_KM * 9, 1.5, 1.9) }); else draw();
}

function setCountry(c, move = true) {
  country = c;
  $("country").value = c;
  const own = towns.filter((t) => t.country === c).sort((a, b) => a.name.localeCompare(b.name));
  $("towns").replaceChildren(...own.map((t) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.dataset.i = towns.indexOf(t); b.textContent = t.name; b.onclick = () => choose(t);
    b.setAttribute("aria-current", t === chosen);
    li.append(b); return li;
  }));
  if (move && own.length === 1) { choose(own[0]); return; }
  if (move && chosen && chosen.country !== c) { chosen = null; $("sign").hidden = true; }
  paintKinds();
  if (move) {                                               // turn to the middle of this country's towns
    const s = own.map((t) => place(t.lat, t.lon)).reduce((a, p) => a.map((x, i) => x + p[i]), [0, 0, 0]);
    fly({ lat: clamp(Math.atan2(s[1], Math.hypot(s[0], s[2])) / RAD, -60, 60), lon: Math.atan2(-s[2], s[0]) / RAD, d: whole() });
  }
}

/* ---------- hands ---------- */
const hands = new Map();
let moved = 0, gap = 0;
function nearest(x, y) {
  let best = null, least = 20;
  for (const t of towns) {
    const at = onScreen(t);
    if (!at) continue;
    const d = Math.hypot(at[0] - x, at[1] - y) - (t.country === country ? 4 : 0);
    if (d < least) { least = d; best = t; }
  }
  return best;
}
const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function zoom(f) { flight = null; view.d = clamp(1 + (view.d - 1) * f, NEAR, whole() * 1.2); draw(); }
function turn(dx, dy) {
  const k = 57 * (view.d - 1) * 2 * HALF / H;
  flight = null;
  view.lon = wrap(view.lon - dx * k / Math.max(.25, Math.cos(view.lat * RAD)));
  view.lat = clamp(view.lat + dy * k, -88, 88);
  draw();
}
canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); hands.set(e.pointerId, spot(e)); moved = hands.size > 1 ? 99 : 0; gap = 0; };
canvas.onpointermove = (e) => {
  if (!three) return;
  const at = spot(e), was = hands.get(e.pointerId);
  if (!was) {
    const t = nearest(...at);
    if (t !== over) { over = t; canvas.classList.toggle("over", !!t); draw(); }
    return;
  }
  hands.set(e.pointerId, at);
  if (hands.size === 1) {
    moved += Math.hypot(at[0] - was[0], at[1] - was[1]);
    if (moved > 4) turn(at[0] - was[0], at[1] - was[1]);
  } else {
    const [a, b] = [...hands.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (gap) zoom(gap / now);
    gap = now;
  }
};
canvas.onpointerup = (e) => {
  const tap = hands.has(e.pointerId) && moved <= 4;
  hands.delete(e.pointerId); gap = 0;
  if (tap && three) { const t = nearest(...spot(e)); if (t) choose(t); }
};
canvas.onpointercancel = (e) => { hands.delete(e.pointerId); gap = 0; };
canvas.onpointerleave = () => { if (over) { over = null; draw(); } };
canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0022)); }, { passive: false });
canvas.onkeydown = (e) => {
  const step = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
  if (step) turn(...step); else if (e.key === "+" || e.key === "=") zoom(.8); else if (e.key === "-") zoom(1.25); else return;
  e.preventDefault();
};
$("in").onclick = () => zoom(.7);
$("out").onclick = () => zoom(1.4);
$("any").onclick = () => choose(towns[Math.floor(Math.random() * towns.length)]);
$("country").onchange = (e) => setCountry(e.target.value);
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLowerCase().trim();
$("find").oninput = (e) => { const t = towns.find((x) => plain(x.name) === plain(e.target.value)); if (t && t !== chosen) choose(t); };
$("find").onkeydown = (e) => {
  if (e.key !== "Enter" || !e.target.value.trim()) return;
  const t = towns.find((x) => plain(x.name).startsWith(plain(e.target.value)));
  if (t) { e.target.value = t.name; choose(t); }
};

/* ---------- start ---------- */
const size = new ResizeObserver(() => {
  W = stage.clientWidth; H = stage.clientHeight;
  if (!three || !W || !H) return;
  three.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  three.renderer.setSize(W, H, false);
  three.camera.aspect = W / H;
  three.camera.setViewOffset(W, H, aside(), 0, W, H);
  if (!started) { started = true; view.d = whole(); }
  three.camera.updateProjectionMatrix();
  frame(performance.now());
});

fetch("towns.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((rows) => {
  towns = rows;
  const count = new Map();
  for (const t of towns) count.set(t.country, (count.get(t.country) || 0) + 1);
  $("total").textContent = towns.length;
  $("country").replaceChildren(...[...count].sort((a, b) => a[0].localeCompare(b[0])).map(([c, n]) => new Option(`${c} (${n})`, c)));
  $("all").replaceChildren(...towns.map((t) => new Option(t.name)));
  try { three = build(); } catch (e) { $("wait").textContent = "This browser cannot show the 3D globe. You can still choose towns from the list."; }
  setCountry(START.country, false);
  choose(towns.find((t) => t.name === START.town), false);
  size.observe(stage);
}).catch(() => { $("wait").textContent = "The list of towns did not load. Please reload the page."; });
}
