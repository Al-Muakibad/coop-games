// «Красный фонарь» v2 — картинка. Рисует «вид мира» (V) — одинаковый у хозяина и гостей.
// Стиль: мультяшный свет + обводка, тёплый интерьер 1920-х, плашки состояния над мебелью.
import { THREE, renderer, resize, mat, person, animPerson, label, ring, coinMesh, bottle, brickTex, canvasTex, cobbleTex, clamp, lerp, angLerp, rnd, GLOW, outline } from "./c3d.js?v=5";
import { GIRL, CLIENTS, TYPES } from "./data.js?v=5";
import { ST, QUEUE, PADS, front, placeSpot, canPlace, grabbable } from "./sim.js?v=5";

export const PCOL = ["#e8344c", "#3aa0e8", "#4ec26a", "#f2b01e"];
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s);
function M(geo, col, x = 0, y = 0, z = 0, o) { const m = new THREE.Mesh(geo, typeof col === "string" ? mat(col, o) : col); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }

export function createView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#120810");
  scene.fog = new THREE.Fog("#120810", 26, 48);
  const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 140);
  const R = rnd(5);

  /* ---------- свет ---------- */
  scene.add(new THREE.HemisphereLight("#ffe2c8", "#4a2030", 1.25));
  const sun = new THREE.DirectionalLight("#ffe6c8", 1.0); sun.position.set(-5, 16, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); sun.shadow.bias = -0.0015; scene.add(sun);
  for (const [x, z] of [[-3, -1.2], [3, -1.2], [0, 3.2]]) {
    const l = new THREE.PointLight("#ffb070", 9, 9, 1.5); l.position.set(x, 3.2, z); scene.add(l);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 28), new THREE.MeshBasicMaterial({ map: GLOW, color: "#ffb070", transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.015, z); scene.add(pool);
  }

  /* ---------- зал ---------- */
  const parquet = canvasTex(256, 256, (g, w, h) => { const r = rnd(9); g.fillStyle = "#3a1e12"; g.fillRect(0, 0, w, h); const s = 32; for (let y = -s; y < h + s; y += s) for (let x = -s * 2; x < w + s; x += s * 2) { const off = ((y / s) % 2) * s; for (const [dx, dy, ww, hh] of [[0, 0, s, s / 2], [s, 0, s / 2, s]]) { g.fillStyle = `hsl(${20 + r() * 8},${42 + r() * 10}%,${24 + r() * 9}%)`; g.fillRect(x + off + dx + 1, y + dy + 1, ww - 2, hh - 2); } } }, [5, 5]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 12.4), new THREE.MeshStandardMaterial({ map: parquet, roughness: 0.32, metalness: 0.05 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 0.6); floor.receiveShadow = true; scene.add(floor);
  const rugT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#6a0f22"; g.fillRect(0, 0, w, h); g.strokeStyle = "#d9a93a"; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 3; g.strokeRect(24, 24, w - 48, h - 48); g.fillStyle = "#8a1a32"; g.beginPath(); g.ellipse(w / 2, h / 2, 70, 70, 0, 0, 7); g.fill(); g.strokeStyle = "#d9a93a"; g.beginPath(); g.ellipse(w / 2, h / 2, 50, 50, 0, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.fillStyle = "#d9a93a"; g.beginPath(); g.ellipse(w / 2 + Math.cos(a) * 90, h / 2 + Math.sin(a) * 90, 8, 8, 0, 0, 7); g.fill(); } });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), new THREE.MeshLambertMaterial({ map: rugT })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, 0.3); rug.receiveShadow = true; scene.add(rug);
  const runT = canvasTex(64, 256, (g, w, h) => { g.fillStyle = "#7a0f26"; g.fillRect(0, 0, w, h); g.fillStyle = "#d9a93a"; g.fillRect(4, 0, 4, h); g.fillRect(w - 8, 0, 4, h); });
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3), new THREE.MeshLambertMaterial({ map: runT })); runner.rotation.x = -Math.PI / 2; runner.position.set(0, 0.012, 5.4); scene.add(runner);
  // улица
  const street = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), new THREE.MeshStandardMaterial({ map: cobbleTex(), roughness: 0.45 })); street.rotation.x = -Math.PI / 2; street.position.set(0, -0.01, 12.2); scene.add(street);
  for (const x of [-3.2, 3.2]) { scene.add(M(cyl(0.06, 0.09, 3.2, 8), "#1c1c22", x, 1.6, 8.2)); const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffcf8a" })); h.position.set(x, 3.3, 8.2); scene.add(h); const l = new THREE.PointLight("#ffcf8a", 5, 7, 1.6); l.position.set(x, 3, 8.4); scene.add(l); }
  // северная стена: обои, панели, окна, картины, вывеска, бра
  const wallpaper = canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#5a1428"; g.fillRect(0, 0, w, h); g.fillStyle = "#6e1e34"; for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) { g.beginPath(); g.moveTo(x + 8, y + 4); g.quadraticCurveTo(x + 16, y + 16, x + 8, y + 28); g.quadraticCurveTo(x, y + 16, x + 8, y + 4); g.fill(); } g.fillStyle = "rgba(217,169,58,.25)"; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 1, h); }, [7, 1.6]);
  const wN = new THREE.Group(); wN.position.set(0, 0, -5.8); scene.add(wN);
  wN.add(M(box(13, 5, 0.3), "#3a1220", 0, 2.5, 0));
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 3.2), new THREE.MeshLambertMaterial({ map: wallpaper })); paper.position.set(0, 3.0, 0.16); wN.add(paper);
  wN.add(M(box(12.6, 1.3, 0.12), "#4a2414", 0, 0.65, 0.2)); wN.add(M(box(12.6, 0.1, 0.18), "#d9a93a", 0, 1.32, 0.2));
  wN.add(M(box(12.8, 0.25, 0.3), "#2a0e14", 0, 4.9, 0.2));
  for (const x of [-4.6, 4.6]) {
    wN.add(M(box(1.6, 1.9, 0.12), "#d9a93a", x, 3.1, 0.22));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.65), new THREE.MeshBasicMaterial({ color: "#243a74" })); gl.position.set(x, 3.1, 0.29); wN.add(gl);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), new THREE.MeshBasicMaterial({ color: "#f2ecd0" })); moon.position.set(x + 0.3, 3.5, 0.3); wN.add(moon);
    for (const s of [-1, 1]) wN.add(M(box(0.45, 2.2, 0.08), "#9a1028", x + s * 0.95, 3.0, 0.34));
  }
  const paint = (seed, col) => canvasTex(96, 72, (g, w, h) => { const r = rnd(seed); g.fillStyle = col; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { g.fillStyle = `hsla(${r() * 360},50%,60%,.6)`; g.beginPath(); g.ellipse(r() * w, r() * h, 10 + r() * 20, 6 + r() * 14, r() * 3, 0, 7); g.fill(); } });
  for (const [x, s, c] of [[-1.6, 3, "#e8c890"], [1.6, 7, "#9ac8e8"]]) { wN.add(M(box(1.3, 1.0, 0.08), "#b8862a", x, 3.2, 0.22)); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshLambertMaterial({ map: paint(s, c) })); p.position.set(x, 3.2, 0.27); wN.add(p); }
  const neonT = canvasTex(1024, 200, (g, w, h) => { g.font = "900 92px Rubik, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#ff2a5a"; g.shadowBlur = 30; g.fillStyle = "#ff6a8a"; g.fillText("КРАСНЫЙ ФОНАРЬ", w / 2, h / 2); g.shadowBlur = 6; g.fillStyle = "#ffe0e8"; g.fillText("КРАСНЫЙ ФОНАРЬ", w / 2, h / 2); });
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.06), new THREE.MeshBasicMaterial({ map: neonT, transparent: true, depthWrite: false })); neon.position.set(0, 4.35, 0.3); wN.add(neon);
  const neonL = new THREE.PointLight("#ff3a6a", 6, 7, 1.6); neonL.position.set(0, 3.6, 1.4); wN.add(neonL);
  for (const x of [-3, 3]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffd8a0" })); b.position.set(x, 2.2, 0.4); wN.add(b); const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: "#ffb070", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.8 })); gs.scale.set(1.6, 1.6, 1); gs.position.copy(b.position); wN.add(gs); }
  outline(wN);
  // боковые и передние стены — низкие, с латунными перилами
  const brick = new THREE.MeshLambertMaterial({ map: brickTex("#6a2a2a") });
  for (const sx of [-1, 1]) { scene.add(M(box(0.3, 1.3, 12.4), brick, sx * 6.45, 0.65, 0.6)); scene.add(M(box(0.42, 0.1, 12.5), "#d9a93a", sx * 6.45, 1.33, 0.6)); }
  for (const sx of [-1, 1]) { scene.add(M(box(5.2, 1.3, 0.3), brick, sx * 3.9, 0.65, 6.95)); scene.add(M(box(5.3, 0.1, 0.42), "#d9a93a", sx * 3.9, 1.33, 6.95)); }
  for (const sx of [-1, 1]) scene.add(M(box(0.3, 2.8, 0.3), "#2a0e14", sx * 1.3, 1.4, 6.95));
  scene.add(M(box(2.9, 0.35, 0.36), "#2a0e14", 0, 2.85, 6.95));
  const doorSign = label("ВХОД ДЛЯ ГОСТЕЙ", { fs: 30, size: 0.26, bg: "#2a0a12", col: "#ffd34d", stroke: "#d9a93a" }); doorSign.position.set(0, 3.3, 7.0); scene.add(doorSign);
  function plant(x, z) { const g = new THREE.Group(); g.add(M(cyl(0.28, 0.2, 0.5), "#b8862a", 0, 0.25, 0)); for (let i = 0; i < 7; i++) { const l = M(new THREE.SphereGeometry(0.22, 8, 6), ["#2f7a3a", "#3a8a44", "#256a30"][i % 3], (R() - 0.5) * 0.5, 0.7 + R() * 0.5, (R() - 0.5) * 0.5); l.scale.y = 1.4; g.add(l); } g.position.set(x, 0, z); outline(g); scene.add(g); }
  plant(-6.0, -5.2); plant(6.0, -5.2); plant(6.0, 6.3);

  // площадки: Контора и Гардероб
  const pads = {};
  for (const [k, t, c, ic] of [["office", "КОНТОРА", "#ffd34d", "📒"], ["ward", "ГАРДЕРОБ", "#c08aff", "👔"]]) {
    const P = PADS[k], g = new THREE.Group(); g.position.set(P.x, 0, P.z);
    if (k === "office") { g.add(M(box(0.9, 0.9, 0.5), "#5a3a22", 0, 0.45, -0.7)); g.add(M(box(0.5, 0.05, 0.35), "#7a1a1a", 0, 0.93, -0.7)); g.add(M(cyl(0.04, 0.06, 0.4, 8), "#2a4a2a", 0.3, 1.1, -0.75)); }
    else { g.add(M(cyl(0.05, 0.05, 1.6, 8), "#d9a93a", 0, 0.8, -0.7)); for (const s of [-1, 1]) g.add(M(box(0.35, 0.5, 0.08), s < 0 ? "#3a2a6a" : "#8a1a3a", s * 0.22, 1.25, -0.7)); }
    outline(g);
    const r = ring(0.85, c, { op: 0.8 }); r.position.y = 0.02; g.add(r);
    const lb = label(ic + " " + t, { fs: 30, size: 0.26, bg: "rgba(20,8,20,.9)", stroke: c }); lb.position.set(0, 1.9, -0.6); g.add(lb);
    scene.add(g); pads[k] = { g, r };
  }
  // очередь у входа: стойки с канатом
  const qr = ring(1.0, "#ff8fc7", { op: 0.5 }); qr.position.set(QUEUE.x + 0.6, 0.02, QUEUE.z); scene.add(qr);
  for (const sx of [0, 3.6]) { const g = new THREE.Group(); g.add(M(cyl(0.05, 0.08, 0.9, 8), "#d9a93a", 0, 0.45, 0)); g.add(M(new THREE.SphereGeometry(0.08, 8, 6), "#d9a93a", 0, 0.92, 0)); g.position.set(QUEUE.x - 0.4 + sx, 0, QUEUE.z - 0.55); outline(g); scene.add(g); }
  const rope = M(new THREE.TorusGeometry(1.8, 0.03, 5, 20, Math.PI), "#b0102a", QUEUE.x + 1.4, 0.85, QUEUE.z - 0.55); rope.rotation.z = Math.PI; scene.add(rope);
  const qLabel = label("👥 ОЧЕРЕДЬ ГОСТЕЙ", { fs: 28, size: 0.24, bg: "rgba(90,10,40,.9)", stroke: "#ff8fc7" }); qLabel.position.set(QUEUE.x + 1.4, 1.5, QUEUE.z - 0.55); scene.add(qLabel);

  /* ---------- плашки (перерисовываются только при смене текста) ---------- */
  function badge(parent, y, z = 0) { return { parent, y, z, key: null, s: null }; }
  function setBadge(b, text, bg, col = "#fff") {
    const key = text + bg;
    if (b.key === key) return; b.key = key;
    if (b.s) { b.parent.remove(b.s); b.s.material.map.dispose(); b.s = null; }
    if (!text) return;
    b.s = label(text, { fs: 30, size: 0.22, bg, col, stroke: "rgba(255,255,255,.35)" }); b.s.position.set(0, b.y, b.z); b.parent.add(b.s);
  }

  /* ---------- мебель ---------- */
  const SM = {}, PM = {}, CM = {};
  const fx = [];
  const linenG = new THREE.BoxGeometry(0.4, 0.13, 0.3);
  function item(k) { if (k === "b") return bottle(); if (k === "c") return coinMesh(); return new THREE.Mesh(linenG, mat("#f6f2ea")); }
  function stack(g, k, n, at) { const arr = []; for (let i = 0; i < n; i++) { const m = item(k); m.position.set(at.x + (k === "b" ? (i % 4) * 0.22 : 0), at.y + (k === "b" ? 0 : i * 0.14), at.z); m.visible = false; g.add(m); arr.push(m); } return arr; }
  function stationMesh(s) {
    const g = new THREE.Group(); const k = s.k; const o = { g, k };
    if (k === "room") {
      // альков с кроватью под балдахином
      g.add(M(box(2, 2.1, 0.14), "#3a1222", 0, 1.05, -0.88));
      g.add(M(box(1.8, 1.6, 0.04), "#7a1a34", 0, 1.2, -0.8));
      for (const sx of [-1, 1]) { g.add(M(box(0.12, 1.2, 1.7), "#4a1628", sx * 0.96, 0.6, -0.05)); g.add(M(box(0.16, 0.08, 1.74), "#d9a93a", sx * 0.96, 1.22, -0.05)); }
      g.add(M(box(1.5, 0.35, 1.15), "#5a2a1a", 0, 0.2, -0.2));
      o.sheet = M(box(1.46, 0.14, 1.1), "#f2e6ea", 0, 0.44, -0.22); g.add(o.sheet);
      o.cover = M(box(1.5, 0.1, 0.65), "#b0102a", 0, 0.5, 0.05); g.add(o.cover);
      for (const sx of [-0.4, 0.4]) g.add(M(new THREE.SphereGeometry(0.2, 10, 8).scale(1.3, 0.5, 0.8), "#fff2f4", sx, 0.58, -0.6));
      for (const [sx, sz] of [[-0.72, -0.75], [0.72, -0.75], [-0.72, 0.35], [0.72, 0.35]]) g.add(M(cyl(0.04, 0.04, 1.9, 8), "#d9a93a", sx, 0.95, sz));
      g.add(M(box(1.6, 0.06, 1.2), "#9a1028", 0, 1.9, -0.2));
      o.curt = [];
      for (const sx of [-1, 1]) { const c = M(box(0.9, 1.75, 0.05), "#c01838", sx * 0.82, 0.95, 0.42); c.scale.x = 0.3; g.add(c); o.curt.push(c); }
      o.ns = M(box(0.4, 0.5, 0.4), "#5a3a22", 0.75, 0.25, 1.15); g.add(o.ns);
    }
    if (k === "laundry") {
      g.add(M(cyl(0.42, 0.38, 0.75), "#c8d0d8", 0, 0.38, -0.05));
      const rim = M(new THREE.TorusGeometry(0.42, 0.04, 6, 18), "#8a9098", 0, 0.76, -0.05); rim.rotation.x = Math.PI / 2; g.add(rim);
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.38, 18), mat("#7ab8e8")); water.rotation.x = -Math.PI / 2; water.position.set(0, 0.73, -0.05); g.add(water);
      o.drum = M(box(0.9, 0.08, 0.08), "#d9a93a", 0, 1.0, -0.05); g.add(o.drum);
      g.add(M(cyl(0.03, 0.03, 0.5, 6), "#d9a93a", 0, 0.75, -0.05));
      g.add(M(box(0.8, 0.06, 0.45), "#6a4a2a", 0, 0.62, 0.42));
      o.stack = stack(g, "l", 6, { x: 0, y: 0.72, z: 0.42 });
      o.steam = 0;
    }
    if (k === "bar") {
      g.add(M(box(1.2, 0.95, 0.7), "#6a3a22", 0, 0.48, 0));
      g.add(M(box(1.3, 0.07, 0.8), "#2a140c", 0, 0.98, 0));
      g.add(M(box(1.2, 0.08, 0.06), "#d9a93a", 0, 0.82, 0.36));
      g.add(M(cyl(0.16, 0.13, 0.25), "#b8b8c8", -0.45, 1.13, 0.1));
      o.stack = stack(g, "b", 4, { x: -0.2, y: 1.17, z: 0.05 });
    }
    if (k === "shelf") {
      g.add(M(box(0.95, 1.7, 0.55), "#7a4a2a", 0, 0.85, -0.05));
      g.add(M(box(0.85, 1.5, 0.05), "#3a2010", 0, 0.88, 0.2));
      for (const y of [0.55, 1.05]) g.add(M(box(0.85, 0.04, 0.45), "#9a6a3a", 0, y, 0));
      for (const sd of [-1, 1]) { const d = M(box(0.42, 1.55, 0.05), "#8a5a32", sd * 0.62, 0.88, 0.3); d.rotation.y = sd * 0.9; g.add(d); }
      o.stack = stack(g, "l", 6, { x: 0, y: 0.62, z: 0.08 });
    }
    if (k === "post") {
      g.add(M(box(0.6, 0.9, 0.45), "#b8862a", 0, 0.45, 0, { std: true, m: 0.8, r: 0.3 }));
      g.add(M(cyl(0.12, 0.12, 2.2, 12), "#d9a93a", 0, 2.0, -0.05, { std: true, m: 0.9, r: 0.25 }));
      g.add(M(new THREE.TorusGeometry(0.17, 0.035, 6, 14), "#8a5a1a", 0, 0.62, 0.24));
      o.dial = M(cyl(0.12, 0.12, 0.03, 14), "#f2ead0", 0, 0.62, 0.23); o.dial.rotation.x = Math.PI / 2; g.add(o.dial);
    }
    if (k === "lift") {
      g.add(M(box(0.75, 1.7, 0.7), "#2a2228", 0, 0.85, 0));
      for (const [x, z] of [[-0.36, 0.34], [0.36, 0.34], [-0.36, -0.34], [0.36, -0.34]]) g.add(M(box(0.06, 1.75, 0.06), "#d9a93a", x, 0.88, z));
      o.cage = M(box(0.6, 0.35, 0.55), "#d9a93a", 0, 0.5, 0, { std: true, m: 0.85, r: 0.3 }); g.add(o.cage);
    }
    if (k === "carpet") {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), new THREE.MeshLambertMaterial({ map: runT })); c.rotation.x = -Math.PI / 2; c.position.y = 0.016; c.receiveShadow = true; g.add(c);
      for (const sx of [-0.65, 0.65]) { g.add(M(cyl(0.04, 0.07, 0.8, 8), "#d9a93a", sx, 0.4, -0.6)); g.add(M(new THREE.SphereGeometry(0.07, 8, 6), "#d9a93a", sx, 0.82, -0.6)); }
    }
    if (k === "crate") {
      g.add(M(box(0.9, 0.75, 0.9), "#b07a42", 0, 0.38, 0));
      for (const y of [0.1, 0.66]) g.add(M(box(0.94, 0.07, 0.94), "#7a4a22", 0, y, 0));
      g.add(M(box(0.12, 0.78, 0.95), "#d91a3a", 0, 0.39, 0)); g.add(M(box(0.95, 0.78, 0.12), "#d91a3a", 0, 0.39, 0));
    }
    outline(g);
    // то, что не обводим: персонажи (у них своя обводка), подписи, круги
    if (k === "room") {
      const heart = label("♥", { fs: 60, size: 0.42, bg: false, col: "#ff4a7a" }); heart.position.set(0, 2.25, -0.85); g.add(heart); o.heart = heart;
      const def = GIRL[s.girl];
      if (def) {
        const p = person("girl", { dress: def.dress, hair: def.hair, style: def.style }); p.root.position.set(-0.6, 0, 1.15); g.add(p.root); o.girl = p;
        o.nm = def.n + " " + TYPES[def.t].ic;
      }
      o.champ = bottle(); o.champ.position.set(0.75, 0.62, 1.15); o.champ.visible = false; g.add(o.champ);
      o.coins = []; o.cashV = -1;
      o.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: "#ff2a4a", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); o.glow.scale.set(3.2, 3.2, 1); o.glow.position.set(0, 1.4, 0); g.add(o.glow);
      o.st = badge(g, 2.75, -0.2); o.cash = badge(g, 1.5, 1.3);
    } else if (k === "crate") {
      const lb = label("📦 " + (ST[s.as] ? ST[s.as].n : "") + (s.as === "room" && GIRL[s.girl] ? ": " + GIRL[s.girl].n : "") + "\nвозьми и поставь", { fs: 26, size: 0.22, bg: "rgba(40,20,10,.9)", stroke: "#ffd34d" }); lb.position.y = 1.45; g.add(lb); o.lb = lb;
    } else o.st = badge(g, k === "carpet" ? 1.4 : k === "post" ? 2.4 : k === "laundry" || k === "bar" ? 2.0 : 2.3);
    const RR = ST[k] && ST[k].R;
    if (RR) { o.range = ring(RR, k === "post" ? "#ffd34d" : k === "lift" || k === "carpet" ? "#ff6a8a" : "#8fd8ff", { op: 0.25 }); o.range.position.y = 0.02; g.add(o.range); }
    scene.add(g);
    return o;
  }

  function playerMesh(p) {
    const P = person("man", { coat: ["#4a2440", "#24385a", "#244a34", "#5a4218"][p.c], hatType: "none", hair: ["#2a1a12", "#5a3a1a", "#1a1a1a", "#8a5a2a"][p.c], pants: "#1c1824", scarf: PCOL[p.c], tieC: PCOL[p.c], must: p.c % 2 === 1 });
    scene.add(P.root);
    const tag = label(p.name, { fs: 30, size: 0.28, bg: PCOL[p.c], stroke: "#fff" }); tag.position.y = 2.45; P.root.add(tag);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), new THREE.MeshBasicMaterial({ map: GLOW, color: PCOL[p.c], blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.55 }));
    glow.rotation.x = -Math.PI / 2; scene.add(glow);
    const lt = new THREE.PointLight(PCOL[p.c], 2.5, 3.5, 1.6); scene.add(lt);
    return { P, tag, glow, lt, hands: [], handsKey: "", x: p.x, z: p.z, yaw: p.yaw, mv: 0, squash: 0 };
  }
  function clientMesh(c) {
    const d = CLIENTS[c.type];
    const p = person("man", { coat: d.coat, hat: d.hat, hatType: c.type === "sailor" ? "sailor" : c.type === "rich" || c.type === "vip" ? "top" : "cap", pants: "#222", must: c.id % 3 === 0, fat: c.type === "rich" && c.id % 2 === 0, skin: ["#f4cfb2", "#e8b896", "#cf9670", "#a8714c"][c.id % 4] });
    p.root.scale.setScalar(0.92); scene.add(p.root);
    const bub = label(d.ic + (c.type === "vip" ? "🍾" : "") + " → " + TYPES[d.likes].ic, { fs: 34, size: 0.28, bg: c.type === "vip" ? "#5a1f2a" : "rgba(255,255,255,.94)", col: c.type === "vip" ? "#fff" : "#111", stroke: TYPES[d.likes].col }); bub.position.y = 2.45; p.root.add(bub);
    return { p, bub, x: c.x, z: c.z, yaw: c.yaw || 0, mood: 0, jump: 0 };
  }
  function floatText(t, x, z, col, big) { const s = label(t, { fs: big ? 56 : 44, size: big ? 0.55 : 0.42, bg: false, col }); s.position.set(x, 2.4, z); scene.add(s); fx.push({ m: s, vy: 1.3, t: 1.3, txt: true, pop: 0, base: s.scale.clone() }); }
  function burst(x, z, cols, n = 14, y = 1) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.07 + R() * 0.05), new THREE.MeshBasicMaterial({ color: cols[i % cols.length] })); m.position.set(x, y, z); scene.add(m); fx.push({ m, vx: (R() - 0.5) * 5, vy: 2 + R() * 4, vz: (R() - 0.5) * 5, t: 0.9 }); } }
  function hearts(x, z) { for (let i = 0; i < 5; i++) { const s = label("❤", { fs: 50, size: 0.35, bg: false, col: "#ff4a7a" }); s.position.set(x + (R() - 0.5) * 0.8, 1.6, z + (R() - 0.5) * 0.4); scene.add(s); fx.push({ m: s, vy: 1 + R(), t: 1.2 + R() * 0.4, txt: true, wob: R() * 6 }); } }
  function flyItem(k, from, to, h = 1.5, delay = 0) { const m = item(k); m.position.set(from.x, 1.2, from.z); m.visible = delay <= 0; scene.add(m); fx.push({ m, fly: { x: to.x, z: to.z }, t: 0.6 + delay, T: 0.6, sx: from.x, sz: from.z, h }); }

  // призрак расстановки и подсветка того, что можно взять
  const ghost = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: "#7ed957", transparent: true, opacity: 0.4, depthWrite: false })); ghost.rotation.x = -Math.PI / 2; ghost.visible = false; scene.add(ghost);
  const ghostR = ring(1, "#fff", { op: 0.5 }); ghostR.visible = false; scene.add(ghostR);
  let ghostL = null, ghostKey = "";
  const hiRing = ring(1.1, "#ffd34d", { op: 0.95 }); hiRing.visible = false; scene.add(hiRing);
  // стрелка «что делать дальше»
  const guide = new THREE.Group(); scene.add(guide);
  const gArrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 4), mat("#ffd34d", { e: "#5a4000", ei: 0.6 })); gArrow.rotation.x = Math.PI; guide.add(gArrow); outline(gArrow);
  const gRing = ring(0.9, "#ffd34d", { op: 0.9 }); gRing.position.y = 0.03; guide.add(gRing);
  let gKey = "", gLabel = null;

  let lastEv = 0, shake = 0;
  const handlers = {};
  /* ---------- кадр ---------- */
  // gd — подсказка для своего игрока: { x, z, t } или null
  function draw(V, me, dt, gd) {
    const meP = V.P[me];
    const now = performance.now();
    const ease = (r) => 1 - Math.exp(-dt * r);
    // мебель
    const seen = new Set();
    for (const s of V.S) {
      seen.add(s.id);
      let o = SM[s.id];
      const key = s.k + "|" + (s.girl || "") + "|" + (s.as || "");
      if (o && o.key !== key) { scene.remove(o.g); o = null; }
      if (!o) { o = SM[s.id] = stationMesh(s); o.key = key; o.g.position.set(s.x, 0, s.z); o.pop = 1; }
      const holder = s.carried && Object.values(V.P).find((p) => p.holding === s.id);
      if (holder) { const pm = PM[holder.id]; const hx = pm ? pm.x : holder.x, hz = pm ? pm.z : holder.z, hy = pm ? pm.yaw : holder.yaw; o.g.position.set(hx + Math.sin(hy) * 0.9, 1.0 + Math.sin(now / 150) * 0.05, hz + Math.cos(hy) * 0.9); o.g.scale.setScalar(0.55); }
      else {
        o.g.position.x = lerp(o.g.position.x, s.x, ease(14)); o.g.position.z = lerp(o.g.position.z, s.z, ease(14));
        o.g.position.y = s.k === "crate" ? Math.abs(Math.sin(now / 300)) * 0.08 : 0;
        o.pop = Math.max(0, (o.pop || 0) - dt * 3); const q = Math.sin(o.pop * Math.PI); o.g.scale.set(1 + q * 0.15, 1 - q * 0.1, 1 + q * 0.15);
      }
      if (o.lb) o.lb.visible = !holder;
      if (o.stack) o.stack.forEach((m, i) => (m.visible = i < s.stock));
      if (s.k === "laundry") {
        const washing = s.stock < ST.laundry.max; o.drum.rotation.y += dt * (washing ? 3 : 0);
        setBadge(o.st, s.stock ? `🧺 бельё ×${s.stock}` : "🫧 стирает…", s.stock ? "#2a6aa8" : "#4a4a5a");
        if (washing && (o.steam -= dt) < 0) { o.steam = 0.5; const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.6, depthWrite: false })); m.position.set(s.x + (R() - 0.5) * 0.4, 0.9, s.z); scene.add(m); fx.push({ m, vy: 0.8, t: 1.2, steam: true }); }
      }
      if (s.k === "bar") setBadge(o.st, s.stock ? `🍾 ×${s.stock} для VIP` : "🍾 наливают…", s.stock ? "#7a1030" : "#4a4a5a");
      if (s.k === "shelf") setBadge(o.st, s.stock ? `🧺 ${s.stock}/${ST.shelf.max} стелет сам` : "🧺 пусто: принеси", s.stock ? "#2a6aa8" : "#8a2020");
      if (s.k === "post") { setBadge(o.st, "📮 сама собирает 💰", "#7a5a10"); o.dial.rotation.y += dt; }
      if (s.k === "lift") { setBadge(o.st, "🛗 сам носит 🍾", "#5a1030"); o.cage.position.y = 0.5 + Math.abs(Math.sin(now / 900)) * 0.8; }
      if (s.k === "carpet") setBadge(o.st, "🟥 гости идут сами", "#7a1020");
      if (s.k === "room") {
        const busy = s.st === "room", dirty = s.st === "dirty", wait = s.st === "wait";
        o.champ.visible = s.bottle;
        o.sheet.material = mat(dirty ? "#a89a8a" : "#f2e6ea"); o.cover.material = mat(dirty ? "#6a5a50" : "#b0102a");
        o.curt.forEach((c, i) => { c.scale.x = lerp(c.scale.x, busy ? 1 : 0.3, ease(8)); c.position.x = (i ? 1 : -1) * lerp(Math.abs(c.position.x), busy ? 0.45 : 0.82, ease(8)); });
        if (o.girl) { o.girl.root.visible = !busy && !wait; if (o.girl.root.visible) { animPerson(o.girl, dt, 0, dirty ? "idle" : "lean"); o.girl.root.rotation.y = 0.25; } }
        o.glow.material.opacity = lerp(o.glow.material.opacity, busy ? 0.75 : 0, ease(6));
        o.heart.material.opacity = busy ? 0.6 + Math.sin(now / 160) * 0.4 : 0.35;
        const pr = Math.min(5, Math.ceil((s.prog || 0) * 5));
        const nm = o.nm ? o.nm + "\n" : "";
        if (s.carried) setBadge(o.st, "", "");
        else if (wait) setBadge(o.st, nm + "👋 гость идёт", "#5a3a6a");
        else if (dirty) setBadge(o.st, nm + "🧺 нужно бельё", "#1a5aa8");
        else if (busy) setBadge(o.st, nm + "⏳ " + "▮".repeat(pr) + "▯".repeat(5 - pr), "#7a1030");
        else setBadge(o.st, nm + "✓ свободно" + (s.bottle ? " 🍾" : ""), "#2a7a3a");
        if (dirty && o.st.s) o.st.s.position.y = 2.75 + Math.sin(now / 200) * 0.08;
        setBadge(o.cash, s.cash ? `💰 ${s.cash}` : "", "#8a6a10", "#fff6c8");
        const n = Math.min(12, Math.ceil(s.cash / 10));
        if (n !== o.cashV) { o.cashV = n; o.coins.forEach((m) => o.g.remove(m)); o.coins = []; for (let j = 0; j < n; j++) { const m = coinMesh(); m.position.set(0.75 + ((j % 3) - 1) * 0.1, 0.55 + Math.floor(j / 3) * 0.065, 1.15); o.g.add(m); o.coins.push(m); } }
      }
      if (o.range) {
        const near = meP && (meP.holding === s.id || Math.hypot(meP.x - s.x, meP.z - s.z) < ST[s.k].R + 1);
        o.range.children[0].material.opacity = near ? 0.85 : 0.25; o.range.children[1].material.opacity = near ? 0.14 : 0.05;
      }
    }
    for (const id in SM) if (!seen.has(+id)) { scene.remove(SM[id].g); delete SM[id]; }

    // игроки
    const pseen = new Set();
    for (const p of Object.values(V.P)) {
      pseen.add(p.id);
      let o = PM[p.id]; if (!o) o = PM[p.id] = playerMesh(p);
      const local = p.id === me;
      const k = local ? 1 : ease(12);
      const ox = o.x, oz = o.z;
      o.x = lerp(o.x, p.x, k); o.z = lerp(o.z, p.z, k); o.yaw = local ? p.yaw : angLerp(o.yaw, p.yaw, k);
      const sp = Math.hypot(o.x - ox, o.z - oz) / Math.max(dt, 0.001);
      o.mv = lerp(o.mv, sp, 0.3);
      o.squash = Math.max(0, o.squash - dt * 4);
      const sq = Math.sin(o.squash * Math.PI) * 0.18;
      o.P.root.position.set(o.x, 0, o.z); o.P.root.rotation.y = o.yaw; o.P.root.scale.set(1 + sq, 1 - sq, 1 + sq);
      animPerson(o.P, dt, o.mv / 5, p.hands.length || p.holding ? "carry" : p.carryN ? "wave" : "idle");
      o.glow.position.set(o.x, 0.02, o.z); o.lt.position.set(o.x, 2, o.z + 0.4);
      const hk = p.hands.join("");
      if (hk !== o.handsKey) { if (hk.length !== o.handsKey.length) o.squash = 1; o.handsKey = hk; o.hands.forEach((h) => scene.remove(h.m)); o.hands = p.hands.map((h) => { const m = item(h); scene.add(m); return { k: h, m }; }); }
      let y = 1.2; for (const h of o.hands) { h.m.position.set(o.x + Math.sin(o.yaw) * 0.4, y, o.z + Math.cos(o.yaw) * 0.4); h.m.rotation.y = o.yaw; y += h.k === "b" ? 0.34 : 0.15; }
    }
    for (const id in PM) if (!pseen.has(id)) { scene.remove(PM[id].P.root); scene.remove(PM[id].glow); scene.remove(PM[id].lt); PM[id].hands.forEach((h) => scene.remove(h.m)); delete PM[id]; }

    // клиенты
    const cseen = new Set();
    for (const c of V.C) {
      cseen.add(c.id);
      let o = CM[c.id]; if (!o) o = CM[c.id] = clientMesh(c);
      const k = ease(10);
      o.x = lerp(o.x, c.x, k); o.z = lerp(o.z, c.z, k); o.yaw = angLerp(o.yaw, c.yaw || 0, k);
      o.jump = Math.max(0, o.jump - dt * 2.5);
      o.p.root.position.set(o.x, Math.sin(o.jump * Math.PI) * 0.5, o.z); o.p.root.rotation.y = c.st === "wait" ? Math.PI : o.yaw;
      o.p.root.visible = c.st !== "inRoom";
      animPerson(o.p, dt, Math.min(1, (c.mv || 0) / 3), "idle");
      if (c.mood !== o.mood) { if (c.mood > 0) { o.jump = 1; if (c.mood === 2) hearts(o.x, o.z); } o.mood = c.mood; o.p.root.remove(o.bub); o.bub = label(c.mood === 2 ? "😍" : c.mood === 1 ? "🙂" : "😤 ушёл", { fs: 44, size: 0.36, bg: false }); o.bub.position.y = 2.45; o.p.root.add(o.bub); }
      if (c.st === "wait" && c.pat < 8) o.bub.material.opacity = 0.45 + 0.55 * Math.abs(Math.sin(now / 140)); else o.bub.material.opacity = 1;
    }
    for (const id in CM) if (!cseen.has(+id)) { scene.remove(CM[id].p.root); delete CM[id]; }

    // события
    for (const e of V.ev) {
      if (e.i <= lastEv) continue; lastEv = e.i;
      if (e.to && e.to !== me) continue;
      if (e.k === "pay") { floatText((e.match ? "❤️ +" : "+") + e.v, e.x, e.z + 1, e.match ? "#ff8fc7" : "#7ed957", e.match || e.vip); if (e.vip) burst(e.x, e.z + 0.5, ["#ffd34d", "#fff", "#ff6a8a"], 22, 1.6); }
      if (e.k === "cash") { floatText("💰 +" + e.v, e.x + 0.7, e.z + 1.3, "#ffd34d"); const to = e.to2 && PM[e.to2] ? { x: PM[e.to2].x, z: PM[e.to2].z } : { x: e.x, z: e.z + 3 }; for (let i = 0; i < 4; i++) flyItem("c", { x: e.x + 0.75, z: e.z + 1.15 }, to, 1 + i * 0.3, i * 0.07); }
      if (e.k === "clean") { floatText("✨ чисто", e.x, e.z + 1, "#8fd8ff"); burst(e.x, e.z + 0.3, ["#ffffff", "#bfe8ff"], 12, 0.8); }
      if (e.k === "poof") burst(e.x, e.z, ["#ff6a8a", "#ffd34d", "#fff"], 18);
      if (e.k === "auto") { const a = V.S.find((s) => s.id === e.a), b = V.S.find((s) => s.id === e.b); if (a && b) flyItem(e.it, front(a), front(b), 2.2); }
      if (e.k === "raid") shake = 0.6;
      if (e.k === "raidEnd" && e.n) shake = 0.8;
      (handlers[e.k] || []).forEach((f) => f(e));
      (handlers["*"] || []).forEach((f) => f(e));
    }

    // расстановка: призрак с подписью «сюда / нельзя»
    ghost.visible = ghostR.visible = hiRing.visible = false; if (ghostL) ghostL.visible = false;
    if (meP && meP.holding) {
      const s = V.S.find((x) => x.id === meP.holding);
      if (s) {
        const sp = placeSpot(V, meP); const ok = canPlace(V, s.k, sp.x, sp.z, s.id); const r = ST[s.k].r + 0.2;
        ghost.visible = true; ghost.scale.setScalar(r); ghost.position.set(sp.x, 0.03, sp.z); ghost.material.color.set(ok ? "#7ed957" : "#ff4a4a"); ghost.material.opacity = 0.3 + Math.sin(now / 150) * 0.12;
        const kk = s.k === "crate" ? s.as : s.k, RR = ST[kk] && ST[kk].R;
        if (RR) { ghostR.visible = true; ghostR.scale.setScalar(RR); ghostR.position.set(sp.x, 0.03, sp.z); }
        const gk = ok ? "⬇ можно ставить" + (RR ? " · работает в круге" : "") : "✗ тут занято";
        if (gk !== ghostKey) { ghostKey = gk; if (ghostL) { scene.remove(ghostL); ghostL.material.map.dispose(); } ghostL = label(gk, { fs: 28, size: 0.24, bg: ok ? "#2a7a3a" : "#8a1a1a" }); scene.add(ghostL); }
        ghostL.visible = true; ghostL.position.set(sp.x, 1.3, sp.z);
      }
    } else if (meP) { const g = grabbable(V, meP); if (g) { hiRing.visible = true; hiRing.scale.setScalar((ST[g.k].r + 0.3) * (1 + Math.sin(now / 180) * 0.06)); hiRing.position.set(g.x, 0.04, g.z); } }

    // подсказка «что дальше»
    guide.visible = !!gd;
    if (gd) {
      guide.position.set(gd.x, 0, gd.z); gArrow.position.y = 2.9 + Math.sin(now / 200) * 0.25; gArrow.rotation.y += dt * 3; gRing.scale.setScalar(1 + Math.sin(now / 250) * 0.08);
      if ((gd.t || "") !== gKey) { gKey = gd.t || ""; if (gLabel) guide.remove(gLabel); gLabel = gd.t ? label(gd.t, { fs: 28, size: 0.25, bg: "rgba(255,211,77,.95)", col: "#2a1406" }) : null; if (gLabel) { gLabel.position.y = 3.6; guide.add(gLabel); } }
    }

    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t -= dt;
      if (f.fly) { if (f.t > f.T) continue; f.m.visible = true; const q = clamp(1 - f.t / f.T, 0, 1); f.m.position.set(lerp(f.sx, f.fly.x, q), 1.2 + Math.sin(q * Math.PI) * f.h, lerp(f.sz, f.fly.z, q)); f.m.rotation.y += dt * 8; }
      else if (f.steam) { f.m.position.y += f.vy * dt; f.m.scale.multiplyScalar(1 + dt * 0.8); f.m.material.opacity = Math.max(0, f.t / 2); }
      else {
        if (!f.txt) f.vy -= 9 * dt;
        f.m.position.x += (f.vx || 0) * dt + (f.wob ? Math.sin(f.t * 6 + f.wob) * dt * 0.6 : 0); f.m.position.y += f.vy * dt; f.m.position.z += (f.vz || 0) * dt;
        if (f.txt) { f.m.material.opacity = Math.min(1, f.t * 2); if (f.base) { f.pop = Math.min(1, f.pop + dt * 6); const q = 0.3 + 0.7 * f.pop + Math.sin(f.pop * Math.PI) * 0.35; f.m.scale.set(f.base.x * q, f.base.y * q, 1); } }
      }
      if (f.t <= 0) { scene.remove(f.m); fx.splice(i, 1); }
    }
    const fl = Math.random() < 0.015 ? 0.3 : 1; neon.material.opacity = fl; neonL.intensity = 6 * fl;
    pads.office.r.rotation.y += dt * 0.5; pads.ward.r.rotation.y -= dt * 0.5;

    // камера: следим за своим, зал в кадре; тряска на облаве
    if (meP && PM[me]) {
      const o = PM[me]; const portrait = window.innerWidth / window.innerHeight < 1;
      const fov = portrait ? 50 : 42; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
      const cx = clamp(o.x * 0.5, portrait ? -2.2 : -0.8, portrait ? 2.2 : 0.8), cz = clamp(o.z * 0.6, -2.2, 2.6);
      const H = portrait ? 19 : 15, BZ = portrait ? 7.5 : 7.5;
      cam.position.x = lerp(cam.position.x, cx, ease(4)); cam.position.y = H; cam.position.z = lerp(cam.position.z, cz + BZ, ease(4));
      cam.lookAt(cam.position.x, 0, cam.position.z - BZ);
      if (shake > 0) { shake -= dt; cam.position.x += (R() - 0.5) * shake * 0.4; cam.position.z += (R() - 0.5) * shake * 0.4; }
    }
    renderer.render(scene, cam);
  }
  cam.position.set(0, 24, 9);
  // экранные координаты точки мира (для стрелки к цели за краем экрана)
  const v3 = new THREE.Vector3();
  function toScreen(x, y, z) { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2 * window.innerWidth, y: (1 - v3.y) / 2 * window.innerHeight, on: Math.abs(v3.x) < 0.95 && Math.abs(v3.y) < 0.95 && v3.z < 1 }; }
  return { draw, resize: () => resize(cam), on: (k, f) => (handlers[k] ||= []).push(f), cam, scene, toScreen };
}
