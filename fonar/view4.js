// «Красный фонарь» v8 — картинка. Чистый стиль как в «Промысле». Зал строится по раскладке района (sim4.layout),
// при переезде в новый район пересобирается. Цены — табличками над кругами, их ничто не закрывает.
import { THREE, renderer, resize, mat, person, animPerson, label, coinMesh, bottle, canvasTex, cobbleTex, clamp, lerp, angLerp, rnd, setClean } from "./c3d.js?v=11";
import { STATIONS, GUESTS, HELPERS, girlsOf, GIRL_XP } from "./data4.js?v=11";
import { layout, padsOf, FRONT_Z, ZONE_R, ZONE_DX, QUEUE, DOOR, PAD_R, girlLv, STREET, lureOf } from "./sim4.js?v=11";

setClean(true);
export const PCOL = ["#e8344c", "#3aa0e8", "#4ec26a", "#f2b01e"];
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
function M(geo, col, x = 0, y = 0, z = 0, o) { const m = new THREE.Mesh(geo, typeof col === "string" ? mat(col, o) : col); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const flat = (m) => { m.rotation.x = -Math.PI / 2; return m; };
const BASIC = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });
const EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
function floorTex(icon, text, o = {}) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = o.bg || "rgba(255,255,255,.16)"; g.strokeStyle = o.stroke || "rgba(255,255,255,.9)"; g.lineWidth = 10;
    g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 46); g.fill(); g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    if (icon) { g.font = `${text ? 96 : 120}px ${EMO}`; g.fillText(icon, w / 2, text ? h / 2 - 22 : h / 2 + 4); }
    if (text) { g.font = "900 34px Rubik, Nunito, sans-serif"; g.fillStyle = o.col || "#fff"; g.fillText(text, w / 2, h / 2 + 70); }
  });
}
// предметы в руках и в номерах
const linenG = new THREE.BoxGeometry(0.46, 0.14, 0.36);
export function item(k) {
  if (k === "b") { const b = bottle(); b.scale.setScalar(1.4); return b; }
  if (k === "c") return coinMesh();
  if (k === "d") { const g = new THREE.Group(); g.add(M(cyl(0.24, 0.2, 0.04, 18), "#ffffff", 0, 0.02, 0)); g.add(M(new THREE.SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#d8d8e0", 0, 0.04, 0, { std: true, m: 0.8, r: 0.25 })); g.add(M(new THREE.SphereGeometry(0.03, 8, 6), "#d8d8e0", 0, 0.23, 0)); return g; }
  if (k === "f") { const g = new THREE.Group(); g.add(M(new THREE.ConeGeometry(0.12, 0.34, 10), "#f4f0e0", 0, 0.12, 0)).rotation.x = Math.PI; for (let i = 0; i < 5; i++) g.add(M(new THREE.SphereGeometry(0.08, 8, 6), ["#ff4a7a", "#ffd34d", "#ff8fc7", "#ff6a4a", "#c08aff"][i], Math.cos(i * 1.26) * 0.08, 0.32, Math.sin(i * 1.26) * 0.08)); return g; }
  if (k === "s") { const g = new THREE.Group(); g.add(M(box(0.4, 0.1, 0.26), "#6a3a1a", 0, 0.05, 0)); g.add(M(box(0.38, 0.02, 0.2), "#d9a93a", 0, 0.11, 0)); return g; }
  const m = new THREE.Mesh(linenG, mat("#ffffff")); m.castShadow = true; return m;
}
const ITEM_H = { l: 0.15, b: 0.42, d: 0.26, f: 0.4, s: 0.13, c: 0.08 };

export function createView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#2a1018");
  scene.fog = new THREE.Fog("#2a1018", 32, 64);
  const cam = new THREE.PerspectiveCamera(40, 1, 0.5, 120);
  const R = rnd(7);
  scene.add(new THREE.HemisphereLight("#fff0e0", "#7a4a3a", 1.5));
  const sun = new THREE.DirectionalLight("#fff2e0", 1.6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);

  /* ---------- мир района ---------- */
  let world = null, W = null, curD = -1;
  const WALL_Z = -0.55, BACK_Z = -4.4, WH = 4.8, PH = 1.1;
  function build(d) {
    if (world) { scene.remove(world); world.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    world = new THREE.Group(); scene.add(world); curD = d;
    const L = layout(d), D = L.D, half = L.half + 0.4;
    const add = (m) => (world.add(m), m);
    W = { rooms: [], st: {}, L };
    const trimM = mat("#e0b040", { std: true, m: 0.5, r: 0.35 }), wallM = mat(D.wall);
    // пол и улица
    const planks = canvasTex(256, 256, (g, w, h) => { const r = rnd(4 + d); for (let y = 0; y < h; y += 32) { let x = -r() * 120; while (x < w) { const l = 90 + r() * 110; g.fillStyle = `hsl(${D.floor + r() * 6},${44 + r() * 8}%,${42 + r() * 7}%)`; g.fillRect(x + 1, y + 1, l - 2, 30); x += l; } } }, [half / 2, 3]);
    add(flat(M(new THREE.PlaneGeometry(half * 2, 10), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.55 }), 0, 0, 4.2)));
    const runT = canvasTex(64, 64, (g, w, h) => { g.fillStyle = D.carpet; g.fillRect(0, 0, w, h); g.fillStyle = "#e0b040"; g.fillRect(0, 4, w, 3); g.fillRect(0, h - 7, w, 3); }, [half / 1.8, 1]);
    add(flat(M(new THREE.PlaneGeometry(half * 2 - 2, 1.7), new THREE.MeshStandardMaterial({ map: runT, roughness: 0.9 }), 0, 0.012, 2.3)));
    const runV = canvasTex(64, 64, (g, w, h) => { g.fillStyle = D.carpet; g.fillRect(0, 0, w, h); g.fillStyle = "#e0b040"; g.fillRect(4, 0, 3, h); g.fillRect(w - 7, 0, 3, h); }, [1, 4]);
    add(flat(M(new THREE.PlaneGeometry(1.7, 6), new THREE.MeshStandardMaterial({ map: runV, roughness: 0.9 }), 0, 0.011, 6.3)));
    add(flat(M(new THREE.PlaneGeometry(half * 2 + 30, 14), new THREE.MeshStandardMaterial({ map: cobbleTex(), roughness: 0.7, color: "#c8b8b0" }), 0, -0.02, 16)));
    for (const sx of [-1, 1]) {
      const w = half - 1.4; add(M(box(w, 0.7, 0.4), wallM, sx * (1.4 + w / 2), 0.35, 9.25)); add(M(box(w + 0.2, 0.1, 0.5), trimM, sx * (1.4 + w / 2), 0.72, 9.25));
      const lamp = new THREE.Group(); lamp.add(M(cyl(0.07, 0.1, 2.2, 8), "#2a2228", 0, 1.1, 0)); lamp.add(M(new THREE.SphereGeometry(0.24, 14, 10), "#ff4060", 0, 2.35, 0, { std: true, e: "#ff2040", ei: 1.6 })); lamp.position.set(sx * 2.9, 0, 9.25); add(lamp);
      add(M(box(0.4, 0.7, 10), wallM, sx * half, 0.35, 4.2));
    }
    add(flat(M(new THREE.PlaneGeometry(2.8, 1.0), mat("#5a3a2a"), 0, 0.015, 8.6)));
    const neonT = canvasTex(1024, 200, (g, w, h) => { g.fillStyle = "#2a0812"; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 40); g.fill(); g.strokeStyle = "#e0b040"; g.lineWidth = 8; g.stroke(); g.font = "900 100px Rubik, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#ff2a5a"; g.shadowBlur = 24; g.fillStyle = "#ff7a96"; g.fillText("КРАСНЫЙ ФОНАРЬ", w / 2, h / 2 + 4); g.shadowBlur = 0; g.fillStyle = "#fff0f4"; g.fillText("КРАСНЫЙ ФОНАРЬ", w / 2, h / 2 + 4); });
    W.neon = add(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.9), new THREE.MeshBasicMaterial({ map: neonT, transparent: true }))); W.neon.position.set(0, 2.9, 9.3); W.neon.rotation.x = -0.75;
    for (const sx of [-1, 1]) add(M(cyl(0.06, 0.06, 2.6, 8), "#2a2228", sx * 2.1, 1.3, 9.3));
    // задняя стена и перегородки
    const paperT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = D.wall; g.fillRect(0, 0, w, h); g.fillStyle = D.wall2; for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) { g.beginPath(); g.moveTo(x + 8, y + 4); g.quadraticCurveTo(x + 16, y + 16, x + 8, y + 28); g.quadraticCurveTo(x, y + 16, x + 8, y + 4); g.fill(); } }, [half, 2.4]);
    add(M(box(half * 2, WH, 0.3), new THREE.MeshStandardMaterial({ map: paperT, roughness: 0.85 }), 0, WH / 2, BACK_Z - 0.15)); add(M(box(half * 2, 0.18, 0.4), trimM, 0, WH, BACK_Z - 0.1)); add(M(box(half * 2, 0.1, 0.36), trimM, 0, 3.3, BACK_Z - 0.05));
    const edges = []; for (const s of L.slots) edges.push([s.x - (s.k === "room" ? 1.55 : 1.8), s.x + (s.k === "room" ? 1.55 : 1.8)]);
    let x0 = -half;
    for (const [a, b] of edges.concat([[half, half]])) {
      if (a - x0 > 0.01) { const cx = (x0 + a) / 2, ww = a - x0; add(M(box(ww, PH, -BACK_Z + WALL_Z), wallM, cx, PH / 2, (BACK_Z + WALL_Z) / 2)); add(M(box(Math.min(ww, 0.16), 0.07, -BACK_Z + WALL_Z + 0.04), trimM, cx, PH + 0.035, (BACK_Z + WALL_Z) / 2)); const sc = M(new THREE.SphereGeometry(0.15, 12, 8), "#ffe0b0", cx, 3.95, BACK_Z + 0.12, { std: true, e: "#ffb060", ei: 1.5 }); add(sc); }
      x0 = b;
    }
    for (const x of [-half + 0.6, half - 0.6]) { const pl = new THREE.Group(); pl.add(M(cyl(0.28, 0.22, 0.45), "#d0a040", 0, 0.22, 0)); for (let i = 0; i < 6; i++) { const l = M(new THREE.SphereGeometry(0.26, 10, 8), ["#3a8a44", "#2f7a3a"][i % 2], (R() - 0.5) * 0.4, 0.65 + R() * 0.45, (R() - 0.5) * 0.3); l.scale.y = 1.3; pl.add(l); } pl.position.set(x, 0, 8.6); add(pl); }
    // очередь
    add(flat(new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), BASIC({ map: floorTex("👥", "ГОСТИ", { bg: "rgba(255,120,180,.22)", stroke: "#ff9ccc" }) })))).position.set(QUEUE.zx, 0.03, QUEUE.z);
    for (let i = 0; i < 6; i++) { const p = new THREE.Group(); p.add(M(cyl(0.05, 0.09, 0.9, 10), "#e0b040", 0, 0.45, 0, { std: true, m: 0.6, r: 0.3 })); p.add(M(new THREE.SphereGeometry(0.08, 10, 8), "#e0b040", 0, 0.92, 0)); p.position.set(QUEUE.zx + 1.5 + i * 0.95, 0, QUEUE.z - 0.6); add(p); if (i) add(M(box(0.95, 0.05, 0.05), "#b0102a", QUEUE.zx + 1.5 + (i - 0.5) * 0.95, 0.75, QUEUE.z - 0.6)); }
    // улица: где зазывать прохожих
    const sz = add(flat(new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3), BASIC({ map: canvasTex(512, 256, (g, w, h) => { g.fillStyle = "rgba(255,211,77,.18)"; g.strokeStyle = "#ffd34d"; g.lineWidth = 10; g.setLineDash([26, 16]); g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 50); g.fill(); g.stroke(); g.textAlign = "center"; g.textBaseline = "middle"; g.font = `86px ${EMO}`; g.fillText("📣", w / 2, 92); g.font = "900 40px Rubik, sans-serif"; g.fillStyle = "#fff"; g.fillText("ЗАЗЫВАЙ ПРОХОЖИХ", w / 2, 190); }) }))));
    sz.position.set(STREET.zone.x, 0.02, STREET.zone.z);
    // номера
    const girls = girlsOf(d);
    L.roomX.forEach((x, i) => {
      const g = new THREE.Group(); g.position.set(x, 0, 0); add(g); const o = { g, i, gdef: girls[i] };
      const furn = new THREE.Group(); g.add(furn); o.furn = furn;
      furn.add(flat(M(new THREE.PlaneGeometry(3.1, 3.85), mat("#d86a8a"), 0, 0.01, -2.47)));
      furn.add(M(box(3.1, 3.2, 0.05), mat("#f4c0cc"), 0, 1.6, BACK_Z + 0.03));
      const bed = new THREE.Group(); bed.position.set(0, 0, -3.25); furn.add(bed);
      bed.add(M(box(2.0, 1.3, 0.18), "#6a2a1a", 0, 0.65, -0.95)); bed.add(M(box(2.0, 0.35, 2.0), "#7a3a24", 0, 0.2, 0));
      o.sheet = M(box(1.9, 0.18, 1.9), "#fff4f6", 0, 0.46, 0); bed.add(o.sheet);
      o.cover = M(box(1.96, 0.12, 1.15), "#c0183a", 0, 0.52, 0.4); bed.add(o.cover);
      for (const sx of [-0.45, 0.45]) bed.add(M(new THREE.SphereGeometry(0.28, 14, 10).scale(1.2, 0.45, 0.7), "#ffffff", sx, 0.62, -0.62));
      for (const sx of [-1.15, 1.15]) { furn.add(M(box(0.5, 0.55, 0.5), "#6a3a22", sx, 0.28, -4.0)); }
      furn.add(M(new THREE.SphereGeometry(0.16, 12, 8), "#ffd8a0", 1.15, 0.75, -4.0, { std: true, e: "#ffb060", ei: 1.4 }));
      for (const sx of [-1.15, 1.15]) for (const z of [-4.1, -2.0]) furn.add(M(cyl(0.04, 0.04, 2.2, 8), "#e0b040", sx, 1.1, z));
      for (const z of [-4.1, -2.0]) furn.add(M(box(2.36, 0.07, 0.07), "#e0b040", 0, 2.2, z));
      o.curt = [-1, 1].map((sx) => { const c = M(box(1.2, 1.9, 0.06), mat("#c0183a"), sx * 1.1, 1.2, -1.98); c.scale.x = 0.25; furn.add(c); return c; });
      // что стоит в номере (шампанское, ужин, цветы, сигары) — на столике у входа
      o.table = M(box(0.9, 0.5, 0.5), "#6a3a22", 1.05, 0.25, -0.95); furn.add(o.table);
      o.hasM = {}; "bdfs".split("").forEach((it, k) => { const m = item(it); m.position.set(0.8 + (k % 2) * 0.45, 0.5, -1.05 + Math.floor(k / 2) * -0.0); m.position.x = 0.7 + k * 0.22; m.scale.multiplyScalar(0.75); m.visible = false; furn.add(m); o.hasM[it] = m; });
      o.plate = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ transparent: true })); o.plate.position.set(0, 2.85, BACK_Z + 0.07); g.add(o.plate); o.plateK = "";
      o.boards = new THREE.Group(); g.add(o.boards);
      o.boards.add(flat(M(new THREE.PlaneGeometry(3.1, 3.85), mat("#3a2a2a"), 0, 0.02, -2.47)));
      o.boards.add(M(box(3.1, 3.2, 0.05), mat("#5a4444"), 0, 1.6, BACK_Z + 0.04));
      const lk = label("🔒", { fs: 60, size: 0.55, bg: false }); lk.position.set(0, 1.6, -2.6); o.boards.add(lk);
      for (const [y, r] of [[0.35, 0.06], [0.85, -0.05]]) { const b = M(box(3.2, 0.3, 0.12), mat("#a0703a"), 0, y, -0.6); b.rotation.z = r; o.boards.add(b); }
      o.girlK = ""; o.girl = null;
      o.zone = flat(new THREE.Mesh(new THREE.PlaneGeometry(ZONE_R * 1.9, ZONE_R * 1.9), BASIC({ opacity: 0.95 }))); o.zone.position.set(ZONE_DX, 0.03, FRONT_Z); g.add(o.zone); o.zk = "";
      o.coins = []; o.cashN = -1;
      o.bar = new THREE.Group(); o.bar.position.set(0, 2.7, -1.6); g.add(o.bar);
      o.bar.add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.2), BASIC({ color: "#2a0a12", opacity: 0.85 })));
      o.barF = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.12), BASIC({ color: "#ff5a80" })); o.barF.position.z = 0.01; o.bar.add(o.barF);
      o.glow = new THREE.PointLight("#ff3060", 0, 6, 1.5); o.glow.position.set(0, 1.8, -1.6); g.add(o.glow);
      o.bub = null; o.bubK = "";
      W.rooms.push(o);
    });
    // станции
    for (const k in L.st) {
      const S = STATIONS[k], x = L.st[k].x, g = new THREE.Group(); g.position.set(x, 0, 0); add(g); const o = { g, k };
      g.add(flat(M(new THREE.PlaneGeometry(3.6, 3.85), mat(S.floor), 0, 0.01, -2.47)));
      g.add(M(box(3.6, 3.2, 0.05), mat(S.col), 0, 1.6, BACK_Z + 0.03));
      const on = new THREE.Group(); g.add(on); o.on = on;
      o.spin = [];
      if (k === "laundry") for (const sx of [-0.8, 0.8]) { const w = new THREE.Group(); w.position.set(sx, 0, -3.5); w.add(M(box(1.3, 1.4, 1.1), "#f4f6f8", 0, 0.7, 0)); const dd = M(cyl(0.42, 0.42, 0.06, 24), "#5a7a90", 0, 0.75, 0.56, { std: true, m: 0.3, r: 0.2 }); dd.rotation.x = Math.PI / 2; w.add(dd); const dr = M(box(0.5, 0.08, 0.04), "#9ab", 0, 0.75, 0.6); w.add(dr); o.spin.push(dr); on.add(w); }
      if (k === "bar") { on.add(M(box(3.0, 0.08, 0.5), "#7a4a2a", 0, 1.9, -4.1)); on.add(M(box(3.0, 0.08, 0.5), "#7a4a2a", 0, 2.6, -4.1)); for (let i = 0; i < 10; i++) { const b = bottle(); b.scale.setScalar(1.3); b.position.set(-1.3 + (i % 5) * 0.62, i < 5 ? 2.05 : 2.75, -4.1); on.add(b); } }
      if (k === "kitchen") { on.add(M(box(2.6, 0.9, 0.9), "#2a2a2e", 0, 0.45, -3.8)); for (const sx of [-0.7, 0.7]) { on.add(M(cyl(0.3, 0.28, 0.4, 16), "#b8b8c0", sx, 1.1, -3.8, { std: true, m: 0.8, r: 0.3 })); } const st = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), BASIC({ color: "#fff", opacity: 0.35 })); st.position.set(-0.7, 1.5, -3.8); on.add(st); o.steam = st; }
      if (k === "flowers") for (let i = 0; i < 6; i++) { const p = new THREE.Group(); p.add(M(cyl(0.22, 0.16, 0.35), "#b0603a", 0, 0.18, 0)); for (let j = 0; j < 4; j++) p.add(M(new THREE.SphereGeometry(0.12, 8, 6), ["#ff4a7a", "#ffd34d", "#ff8fc7", "#c08aff"][(i + j) % 4], (R() - 0.5) * 0.3, 0.5 + R() * 0.2, (R() - 0.5) * 0.3)); p.position.set(-1.2 + (i % 3) * 1.2, i < 3 ? 0 : 0.9, i < 3 ? -3.4 : -4.1); if (i >= 3) on.add(M(box(3.2, 0.08, 0.6), "#7a5a3a", 0, 0.88, -4.1)); on.add(p); }
      if (k === "cigars") { on.add(M(box(2.8, 1.6, 0.6), "#5a3a22", 0, 0.8, -4.0)); for (let i = 0; i < 8; i++) on.add(M(box(0.5, 0.12, 0.35), "#8a5a2a", -1.0 + (i % 4) * 0.66, 0.5 + Math.floor(i / 4) * 0.5, -3.6)); on.add(M(cyl(0.35, 0.35, 0.7, 16), "#3a2a1a", 1.1, 0.35, -2.6)); }
      on.add(M(box(2.6, 0.7, 0.9), "#8a6a4a", 0, 0.35, -0.95));
      o.stack = []; for (let i = 0; i < S.max; i++) { const m = item(S.it); m.position.set(-1.0 + (i % 4) * 0.66, 0.72 + Math.floor(i / 4) * ITEM_H[S.it], -0.95); on.add(m); o.stack.push(m); }
      o.zone = flat(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), BASIC({ map: floorTex(S.ic, S.itN.toUpperCase(), { bg: "rgba(255,255,255,.18)", stroke: "#ffffff" }) }))); o.zone.position.set(0, 0.03, 1.0); g.add(o.zone);
      const off = new THREE.Group(); g.add(off); o.off = off;
      off.add(M(box(3.4, 2.0, 2.4), mat("#4a3a34"), 0, 1.0, -3.0));
      for (const [y, r] of [[0.35, 0.06], [0.85, -0.05]]) { const b = M(box(3.6, 0.3, 0.12), mat("#a0703a"), 0, y, -0.6); b.rotation.z = r; off.add(b); }
      const sg = label(S.ic + " " + S.n.toUpperCase(), { fs: 30, size: 0.3, bg: "rgba(20,10,10,.8)" }); sg.position.set(0, 3.7, BACK_Z + 0.3); g.add(sg);
      W.st[k] = o;
    }
  }

  /* ---------- площадки: круг на полу + табличка с ценой над ним ---------- */
  const pads = {};
  function padMesh(p) {
    const g = new THREE.Group(); g.position.set(p.x, 0.04, p.z); scene.add(g);
    g.add(flat(new THREE.Mesh(new THREE.CircleGeometry(PAD_R, 40), BASIC({ color: "#1a0a12", opacity: 0.72 }))));
    const rim = flat(new THREE.Mesh(new THREE.RingGeometry(PAD_R - 0.09, PAD_R, 48), BASIC({ color: "#ffffff", opacity: 0.95 }))); rim.position.y = 0.002; g.add(rim);
    const prog = flat(new THREE.Mesh(new THREE.RingGeometry(PAD_R - 0.09, PAD_R + 0.06, 48, 1, Math.PI / 2, 0.001), BASIC({ color: "#7ed957" }))); prog.position.y = 0.004; g.add(prog);
    const ic = flat(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), BASIC({ map: canvasTex(128, 128, (c, w, h) => { c.textAlign = "center"; c.textBaseline = "middle"; c.font = `92px ${EMO}`; c.fillText(p.ic, w / 2, h / 2 + 4); }) }))); ic.position.y = 0.006; g.add(ic);
    const sg = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true })); sg.renderOrder = 20; sg.position.y = 1.35; g.add(sg);
    return { g, prog, rim, sg, key: "", f: -1, pop: 1 };
  }
  function signTex(p, left, can) {
    const lvl = p.lv != null ? `  ★${p.lv}→${p.lv + 1}` : "";
    const grp = { ward: "ГАРДЕРОБ", crew: "ПЕРСОНАЛ", room: "НОМЕР", helper: "ПОВЫСИТЬ", step: "" }[p.kind] || "";
    const t1 = p.n + lvl, t2 = "💵 " + fmt(left), top = grp ? 26 : 0;
    const c = document.createElement("canvas"), g = c.getContext("2d"); g.font = "900 34px Rubik, Nunito, sans-serif";
    const w = Math.ceil(Math.max(g.measureText(t1).width, g.measureText(t2).width * 1.1, grp ? g.measureText(grp).width * 0.62 : 0)) + 36, h = 100 + top; c.width = w; c.height = h + 14;
    g.fillStyle = can ? "#2a7a3a" : "rgba(30,10,20,.92)"; g.beginPath(); g.roundRect(0, 0, w, h, 22); g.fill(); g.beginPath(); g.moveTo(w / 2 - 12, h); g.lineTo(w / 2 + 12, h); g.lineTo(w / 2, h + 14); g.fill();
    g.textAlign = "center"; g.textBaseline = "middle";
    if (grp) { g.font = "900 20px Rubik, Nunito, sans-serif"; g.fillStyle = can ? "#c8ffc8" : "#d9a8c0"; g.fillText(grp, w / 2, 18); }
    g.font = "900 30px Rubik, Nunito, sans-serif"; g.fillStyle = "#fff"; g.fillText(t1, w / 2, 30 + top);
    g.font = "900 36px Rubik, Nunito, sans-serif"; g.fillStyle = can ? "#ffffff" : "#ffd34d"; g.fillText(t2, w / 2, 72 + top);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { t, w, h: h + 14 };
  }
  const fmt = (v) => (v >= 1e6 ? (v / 1e6).toFixed(1).replace(".0", "") + "М" : v >= 1e4 ? Math.round(v / 1e3) + "К" : String(v));

  /* ---------- люди ---------- */
  const PM = {}, CM = {}, HM = {}, WM = {};
  const lureRing = flat(new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), BASIC({ color: "#ffd34d", opacity: 0.5 }))); lureRing.visible = false;
  function stackOn(o, list, x, z, yaw) {
    const key = list.join("");
    if (key !== o.sk) { if (key.length > (o.sk || "").length) o.squash = 1; o.sk = key; (o.items || []).forEach((m) => scene.remove(m)); o.items = list.map((k) => { const m = item(k); scene.add(m); return m; }); }
    let y = 1.05; o.items.forEach((m, i) => { m.position.set(x + Math.sin(yaw) * 0.42, y, z + Math.cos(yaw) * 0.42); m.rotation.y = yaw; y += ITEM_H[list[i]] || 0.15; });
  }
  function ringUnder(col, r = 0.6) { const m = flat(new THREE.Mesh(new THREE.RingGeometry(r * 0.72, r, 32), BASIC({ color: col, opacity: 0.9 }))); scene.add(m); return m; }
  function playerMesh(p) {
    const P = person("man", { coat: ["#5a2440", "#24406a", "#245a3a", "#6a4a18"][p.c], hatType: "top", hat: "#1a1418", bandC: PCOL[p.c], hair: "#2a1a12", pants: "#1c1824", tieC: PCOL[p.c], must: p.c % 2 === 1 });
    scene.add(P.root);
    const tag = label(p.name, { fs: 30, size: 0.26, bg: PCOL[p.c] }); tag.position.y = 2.55; P.root.add(tag);
    return { P, ring: ringUnder(PCOL[p.c], 0.62), x: p.x, z: p.z, yaw: p.yaw, mv: 0, squash: 0, sk: "", items: [] };
  }
  function helperMesh(h) {
    const d = HELPERS[h.k]; const P = d.girl ? person("girl", { dress: d.dress, hair: d.hair, style: d.style, sash: "#ffffff" }) : person("man", { ...d, pants: "#1a1a1a" });
    P.root.scale.setScalar(0.95); scene.add(P.root);
    return { P, x: h.x, z: h.z, yaw: h.yaw, mv: 0, squash: 0, sk: "", items: [], tag: null, tagK: "" };
  }
  function clientMesh(c, V) {
    const d = GUESTS[c.type];
    const P = person("man", { coat: d.coat, hat: d.hat, hatType: d.hatType, bandC: d.req ? "#ffd34d" : undefined, pants: "#2a2a30", must: c.id % 3 === 0, fat: d.fat || (c.type === "rich" && c.id % 2 === 0), skin: ["#f4cfb2", "#e8b896", "#cf9670", "#a8714c"][c.id % 4] });
    P.root.scale.setScalar(0.9); scene.add(P.root);
    let bub = null;
    if (c.type === "special") { const g = girlsOf(V.d)[c.wr]; bub = label("⭐ к " + (g ? g.n : ""), { fs: 32, size: 0.3, bg: "#8a1a2a" }); }
    else if (d.req) bub = label(d.ic + " нужно: " + [...d.req].map((it) => STATIONS[Object.keys(STATIONS).find((k) => STATIONS[k].it === it)].ic).join(""), { fs: 30, size: 0.28, bg: "rgba(60,20,30,.92)" });
    if (bub) { bub.position.y = 2.5; P.root.add(bub); }
    return { P, bub, x: c.x, z: c.z, yaw: c.yaw, mood: 0, jump: 0, warn: null };
  }

  /* ---------- эффекты ---------- */
  const fx = [];
  function floatText(t, x, y, z, col, big) { const s = label(t, { fs: big ? 60 : 48, size: big ? 0.6 : 0.45, bg: false, col }); s.position.set(x, y, z); scene.add(s); fx.push({ m: s, vy: 1.4, t: 1.2, txt: true, pop: 0, base: s.scale.clone() }); }
  function burst(x, z, cols, n = 16, y = 1) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.03), new THREE.MeshBasicMaterial({ color: cols[i % cols.length] })); m.position.set(x, y, z); scene.add(m); fx.push({ m, vx: (R() - 0.5) * 6, vy: 3 + R() * 4, vz: (R() - 0.5) * 6, t: 1.0, spin: R() * 10 }); } }
  function hearts(x, z) { for (let i = 0; i < 4; i++) { const s = label("❤", { fs: 50, size: 0.35, bg: false, col: "#ff4a7a" }); s.position.set(x + (R() - 0.5) * 0.8, 1.8, z); scene.add(s); fx.push({ m: s, vy: 1 + R(), t: 1.1 + R() * 0.4, txt: true, wob: R() * 6 }); } }
  function fly(k, from, toFn, delay = 0) { const m = item(k); m.position.set(from.x, 1, from.z); m.visible = false; scene.add(m); fx.push({ m, fly: toFn, t: 0.55 + delay, T: 0.55, sx: from.x, sz: from.z }); }

  const gArrow = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.7, 4), mat("#ffd34d", { std: true, e: "#806000", ei: 0.8 })); gArrow.rotation.x = Math.PI; scene.add(gArrow);
  const footArrow = flat(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.55), new THREE.Vector2(0.32, 0), new THREE.Vector2(0.12, 0), new THREE.Vector2(0.12, -0.3), new THREE.Vector2(-0.12, -0.3), new THREE.Vector2(-0.12, 0), new THREE.Vector2(-0.32, 0)])), BASIC({ color: "#ffd34d", opacity: 0.95, side: THREE.DoubleSide })));
  scene.add(footArrow); scene.add(lureRing);

  function plateTex(gd, lv, rlv) {
    return canvasTex(512, 128, (c, w, h) => { c.fillStyle = "#3a0a16"; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 30); c.fill(); c.strokeStyle = "#e0b040"; c.lineWidth = 6; c.stroke(); c.textAlign = "center"; c.textBaseline = "middle"; c.font = "900 50px Rubik, sans-serif"; c.fillStyle = "#ff8fb0"; c.fillText("♥ " + gd.n + " · ур." + lv, w / 2, 44); c.font = "34px sans-serif"; c.fillStyle = "#ffd34d"; c.fillText("★".repeat(rlv) + "☆".repeat(5 - rlv), w / 2, 94); });
  }

  let lastEv = 0;
  const handlers = {};
  const camT = { x: 0, z: 4 };
  function draw(V, me, dt, gd) {
    if (V.d !== curD) { build(V.d); for (const id in pads) { scene.remove(pads[id].g); delete pads[id]; } for (const id in HM) { scene.remove(HM[id].P.root); HM[id].items.forEach((m) => scene.remove(m)); delete HM[id]; } for (const id in CM) { scene.remove(CM[id].P.root); delete CM[id]; } for (const id in WM) { scene.remove(WM[id].P.root); delete WM[id]; } }
    const now = performance.now(), ease = (r) => 1 - Math.exp(-dt * r), meP = V.P[me], L = W.L;
    // номера
    for (const o of W.rooms) {
      const r = V.rooms[o.i]; if (!r) continue; const open = r.open, glv = girlLv(r.xp);
      o.boards.visible = !open; o.furn.visible = open; o.zone.visible = open; o.plate.visible = open;
      const gk = open ? (glv >= 5 ? "c" : glv >= 3 ? "b" : "a") : "";
      if (gk !== o.girlK) { o.girlK = gk; if (o.girl) o.g.remove(o.girl.root); o.girl = null; if (gk) { const g = o.gdef; o.girl = person("girl", { dress: gk === "a" ? g.dress : g.dress2, hair: g.hair, style: g.style, sash: gk === "c" ? "#ffd34d" : undefined, gloves: gk === "c" ? "#ffffff" : undefined }); o.girl.root.position.set(0.55, 0, -1.75); o.girl.root.rotation.y = -0.2; o.g.add(o.girl.root); if (o.pk) burst(L.roomX[o.i], -0.6, ["#ffd34d", "#ff8fc7", "#fff"], 24, 1.4); } o.pk = 1; }
      const pk = gk + glv + "_" + r.lvl; if (open && pk !== o.plateK) { o.plateK = pk; if (o.plate.material.map) o.plate.material.map.dispose(); o.plate.material.map = plateTex(o.gdef, glv, r.lvl); o.plate.material.needsUpdate = true; }
      const busy = r.st === "busy" || r.st === "resv";
      if (o.girl) { o.girl.root.visible = !busy; if (!busy) animPerson(o.girl, dt, 0, r.st === "idle" ? "wave" : "idle"); }
      o.curt.forEach((c, k) => { c.scale.x = lerp(c.scale.x, busy ? 1 : 0.25, ease(7)); c.position.x = (k ? 1 : -1) * (1.25 - 0.65 * c.scale.x); });
      o.glow.intensity = lerp(o.glow.intensity, r.st === "busy" ? 5 : 0, ease(5));
      o.sheet.material = mat(r.st === "dirty" ? "#b8a898" : "#fff4f6"); o.cover.material = mat(r.st === "dirty" ? "#7a6a60" : "#c0183a");
      for (const it in o.hasM) o.hasM[it].visible = r.has.includes(it);
      o.bar.visible = r.st === "busy"; if (o.bar.visible) { o.barF.scale.x = Math.max(0.02, r.prog); o.barF.position.x = -0.75 * (1 - r.prog); }
      const zk = !open ? "" : r.st === "dirty" ? "dirty" : busy ? "busy" : "free";
      if (zk !== o.zk) { o.zk = zk; if (zk) { o.zone.material.map = ZT[zk]; o.zone.material.needsUpdate = true; } }
      o.zone.material.opacity = zk === "dirty" ? 0.7 + Math.sin(now / 160) * 0.3 : 0.95;
      const bk = open && r.st === "dirty" ? "🧺" : "";
      if (bk !== o.bubK) { o.bubK = bk; if (o.bub) o.g.remove(o.bub); o.bub = bk ? label(bk, { fs: 56, size: 0.5, bg: "rgba(255,255,255,.95)" }) : null; if (o.bub) o.g.add(o.bub); }
      if (o.bub) o.bub.position.set(0, 2.2 + Math.sin(now / 220) * 0.1, -1.2);
      const n = Math.min(15, Math.ceil(r.cash / (8 * L.D.mult)));
      if (n !== o.cashN) { o.cashN = n; o.coins.forEach((m) => o.g.remove(m)); o.coins = []; for (let k = 0; k < n; k++) { const m = coinMesh(); m.scale.setScalar(1.2); m.position.set(0.85 + ((k % 2) - 0.5) * 0.36, 0.04 + Math.floor(k / 2) * 0.075, FRONT_Z + 0.2); o.g.add(m); o.coins.push(m); } }
    }
    for (const k in W.st) { const o = W.st[k], s = V.st[k]; const open = s && s.open; o.on.visible = open; o.off.visible = !open; o.zone.visible = open; o.stack.forEach((m, i) => (m.visible = open && i < s.stock)); o.spin.forEach((m) => (m.rotation.z += dt * 6)); if (o.steam) { o.steam.position.y = 1.4 + ((now / 900) % 1) * 0.8; o.steam.material.opacity = 0.4 * (1 - ((now / 900) % 1)); } }

    // площадки
    const seen = new Set();
    for (const p of padsOf(V)) {
      seen.add(p.key); let o = pads[p.key]; if (!o) { o = pads[p.key] = padMesh(p); }
      const paid = V.paid[p.key] || 0, left = Math.max(0, Math.ceil(p.cost - paid)), can = V.money >= left;
      const key = left + "_" + can + "_" + p.lv; if (key !== o.key) { o.key = key; const s = signTex(p, left, can); if (o.sg.material.map) o.sg.material.map.dispose(); o.sg.material.map = s.t; o.sg.material.needsUpdate = true; o.sg.scale.set((s.w / s.h) * 0.8 * (s.h / 114), 0.8 * (s.h / 114), 1); }
      const f = paid / p.cost; if (Math.abs(f - o.f) > 0.005) { o.f = f; o.prog.geometry.dispose(); o.prog.geometry = new THREE.RingGeometry(PAD_R - 0.09, PAD_R + 0.06, 48, 1, Math.PI / 2, -Math.max(0.001, f * Math.PI * 2)); }
      o.rim.material.color.set(can ? "#7ed957" : "#ffffff");
      const dme = meP ? Math.hypot(meP.x - p.x, meP.z - p.z) : 0;
      o.sg.material.opacity = p.kind === "step" || can || dme < 4 ? 1 : 0.55;
      o.pop = Math.max(0, o.pop - dt * 2.5); const sc = 1 + Math.sin(o.pop * Math.PI) * 0.3 + (can ? Math.sin(now / 250) * 0.04 : 0); o.g.scale.set(sc, 1, sc);
    }
    for (const id in pads) if (!seen.has(id)) { scene.remove(pads[id].g); pads[id].sg.material.map && pads[id].sg.material.map.dispose(); delete pads[id]; }

    // игроки
    const ps = new Set();
    for (const p of Object.values(V.P)) {
      ps.add(p.id); let o = PM[p.id]; if (!o) o = PM[p.id] = playerMesh(p);
      const local = p.id === me, k = local ? 1 : ease(12), ox = o.x, oz = o.z;
      o.x = lerp(o.x, p.x, k); o.z = lerp(o.z, p.z, k); o.yaw = local ? p.yaw : angLerp(o.yaw, p.yaw, k);
      o.mv = lerp(o.mv, Math.hypot(o.x - ox, o.z - oz) / Math.max(dt, 0.001), 0.3);
      o.squash = Math.max(0, o.squash - dt * 4); const sq = Math.sin(o.squash * Math.PI) * 0.15;
      o.P.root.position.set(o.x, 0, o.z); o.P.root.rotation.y = o.yaw; o.P.root.scale.set(1 + sq, 1 - sq, 1 + sq);
      animPerson(o.P, dt, o.mv / 5, p.stack.length ? "carry" : p.z > 10.2 && o.mv < 0.5 ? "wave" : "idle");
      o.ring.position.set(o.x, 0.03, o.z);
      stackOn(o, p.stack, o.x, o.z, o.yaw);
    }
    for (const id in PM) if (!ps.has(id)) { scene.remove(PM[id].P.root); scene.remove(PM[id].ring); PM[id].items.forEach((m) => scene.remove(m)); delete PM[id]; }
    // помощники
    const hs = new Set();
    for (const h of V.H) {
      hs.add(h.id); let o = HM[h.id]; if (!o) { o = HM[h.id] = helperMesh(h); burst(h.x, h.z, ["#ffd34d", "#fff", "#ff6a8a"], 18); }
      const k = ease(10); o.x = lerp(o.x, h.x, k); o.z = lerp(o.z, h.z, k); o.yaw = angLerp(o.yaw, h.yaw, k);
      o.P.root.position.set(o.x, 0, o.z); o.P.root.rotation.y = o.yaw; animPerson(o.P, dt, h.mv ? 0.7 : 0, h.stack.length ? "carry" : "idle");
      const tk = HELPERS[h.k].ic + " " + "★".repeat(h.lv); if (tk !== o.tagK) { o.tagK = tk; if (o.tag) o.P.root.remove(o.tag); else if (o.sk !== undefined && h.lv > 1) burst(h.x, h.z, ["#ffd34d", "#fff"], 14, 1.5); o.tag = label(tk, { fs: 32, size: 0.28, bg: "rgba(255,255,255,.92)", col: "#8a5a00" }); o.tag.position.y = 2.45; o.P.root.add(o.tag); }
      stackOn(o, h.stack, o.x, o.z, o.yaw);
    }
    for (const id in HM) if (!hs.has(+id)) { scene.remove(HM[id].P.root); HM[id].items.forEach((m) => scene.remove(m)); delete HM[id]; }
    // гости
    const cs = new Set();
    for (const c of V.C) {
      cs.add(c.id); let o = CM[c.id]; if (!o) o = CM[c.id] = clientMesh(c, V);
      const k = ease(10); o.x = lerp(o.x, c.x, k); o.z = lerp(o.z, c.z, k); o.yaw = angLerp(o.yaw, c.st === "wait" ? Math.PI : c.yaw, k);
      o.jump = Math.max(0, o.jump - dt * 2.5);
      o.P.root.position.set(o.x, Math.sin(o.jump * Math.PI) * 0.45, o.z); o.P.root.rotation.y = o.yaw; o.P.root.visible = c.st !== "busy";
      animPerson(o.P, dt, c.mv ? 0.7 : 0, "idle");
      if (c.mood !== o.mood) { if (c.mood === 2) { o.jump = 1; hearts(o.x, o.z); if (o.bub) { o.P.root.remove(o.bub); o.bub = null; } } if (c.mood === -1) { const s = label("😤", { fs: 50, size: 0.4, bg: false }); s.position.y = 2.4; o.P.root.add(s); } o.mood = c.mood; }
      const low = c.st === "wait" && c.pat < 12;
      if (low && !o.warn) { o.warn = label("⏳", { fs: 44, size: 0.36, bg: "rgba(255,255,255,.9)" }); o.warn.position.y = o.bub ? 2.95 : 2.35; o.P.root.add(o.warn); }
      if (!low && o.warn) { o.P.root.remove(o.warn); o.warn = null; }
      if (o.warn) o.warn.material.opacity = 0.5 + 0.5 * Math.abs(Math.sin(now / 150));
    }
    for (const id in CM) if (!cs.has(+id)) { scene.remove(CM[id].P.root); delete CM[id]; }

    // прохожие на улице
    const ws = new Set();
    for (const w of V.walk || []) {
      ws.add(w.id); let o = WM[w.id]; if (!o) { o = WM[w.id] = clientMesh({ id: w.id, type: w.type, wr: -1 }, V); o.x = w.x; o.z = w.z; o.lb = new THREE.Group(); o.lb.position.y = 2.95; o.P.root.add(o.lb); const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.14), BASIC({ color: "#2a0a12", opacity: 0.85, depthTest: false })); bg.renderOrder = 15; o.lb.add(bg); o.lf = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.1), BASIC({ color: "#ffd34d", depthTest: false })); o.lf.renderOrder = 16; o.lf.position.z = 0.01; o.lb.add(o.lf); }
      const k = ease(10); o.x = lerp(o.x, w.x, k); o.z = lerp(o.z, w.z, k);
      const yaw = w.lure > 0.02 && meP ? Math.atan2(meP.x - o.x, meP.z - o.z) : (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      o.yaw = angLerp(o.yaw, yaw, ease(8)); o.P.root.position.set(o.x, 0, o.z); o.P.root.rotation.y = o.yaw;
      animPerson(o.P, dt, w.lure > 0.02 ? 0 : 0.5, w.lure > 0.5 ? "wave" : "idle");
      o.lb.visible = w.lure > 0.02; o.lb.rotation.y = -o.yaw; o.lf.scale.x = Math.max(0.02, w.lure); o.lf.position.x = -0.38 * (1 - w.lure);
    }
    for (const id in WM) if (!ws.has(+id)) { scene.remove(WM[id].P.root); delete WM[id]; }
    if (meP && PM[me]) { const R = lureOf(V); lureRing.visible = meP.z > 10.2; if (lureRing.visible) { lureRing.position.set(PM[me].x, 0.03, PM[me].z); lureRing.scale.setScalar(R); lureRing.material.opacity = 0.35 + Math.sin(now / 200) * 0.15; } }

    // события
    for (const e of V.ev) {
      if (e.i <= lastEv) continue; lastEv = e.i;
      if (e.to && e.to !== me) continue;
      const rx = (i) => L.roomX[i];
      if (e.k === "pay") { floatText("+" + fmt(e.v), rx(e.i), 2.6, FRONT_Z - 0.5, e.big ? "#ffd34d" : "#7ed957", e.big); if (e.big) burst(rx(e.i), FRONT_Z, ["#ffd34d", "#fff"], 20, 1.5); }
      if (e.k === "cash") { const who = e.to2, from = { x: rx(e.i) + 0.85, z: FRONT_Z }; for (let i = 0; i < 4; i++) fly("c", from, () => { const o = PM[who] || HM[who]; return o ? { x: o.x, z: o.z } : from; }, i * 0.06); }
      if (e.k === "clean") { burst(rx(e.i), FRONT_Z - 0.5, ["#ffffff", "#bfe8ff"], 14, 0.9); floatText("✨", rx(e.i), 2.2, FRONT_Z - 0.5, "#fff"); }
      if (e.k === "shout") { const o = PM[e.pid]; const x = o ? o.x : e.x, z = o ? o.z : e.z; const ph = ["Эй, загляни!", "Девушки ждут!", "Сюда, красавчик!", "Лучший дом в порту!", "Не проходи мимо!"]; floatText(ph[Math.floor(Math.random() * ph.length)], x, 2.9, z, "#ffd34d"); const rg = flat(new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), BASIC({ color: "#ffd34d", opacity: 0.9 }))); rg.position.set(x, 0.05, z); scene.add(rg); fx.push({ m: rg, ring: true, t: 0.6, T: 0.6, R: lureOf(V) + 2 }); if (o) o.squash = 1; }
      if (e.k === "lured") { burst(e.x, e.z, ["#ffd34d", "#ff8fc7", "#fff"], 14, 1.6); floatText("🙋", e.x, 2.6, e.z, "#ffd34d"); }
      if (e.k === "put") burst(rx(e.i) + 0.9, -0.9, ["#ffd34d", "#fff"], 10, 0.8);
      if (e.k === "buy") burst(e.x, e.z, ["#ff6a8a", "#ffd34d", "#fff", "#7ed957"], 30, 0.6);
      if (e.k === "glv") { floatText("⬆ ур." + e.lv, rx(e.i), 3.2, -1.2, "#ff8fc7", true); }
      (handlers[e.k] || []).forEach((f) => f(e)); (handlers["*"] || []).forEach((f) => f(e));
    }

    gArrow.visible = footArrow.visible = !!(gd && meP && PM[me]);
    if (gArrow.visible) {
      gArrow.position.set(gd.x, 2.4 + Math.abs(Math.sin(now / 260)) * 0.5, gd.z); gArrow.rotation.y += dt * 2.5;
      const o = PM[me], dx = gd.x - o.x, dz = gd.z - o.z, d = Math.hypot(dx, dz);
      footArrow.visible = d > 1.6; footArrow.position.set(o.x + (dx / d) * 1.05, 0.05, o.z + (dz / d) * 1.05); footArrow.rotation.z = Math.atan2(-dx, -dz);
      footArrow.material.opacity = 0.65 + Math.sin(now / 180) * 0.3;
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t -= dt;
      if (f.ring) { const q = 1 - f.t / f.T; f.m.scale.setScalar(0.5 + q * f.R); f.m.material.opacity = 0.9 * (1 - q); if (f.t <= 0) { scene.remove(f.m); fx.splice(i, 1); } continue; }
      if (f.fly) { if (f.t > f.T) continue; f.m.visible = true; const q = clamp(1 - f.t / f.T, 0, 1), to = f.fly(); f.m.position.set(lerp(f.sx, to.x, q), 1 + Math.sin(q * Math.PI) * 1.6, lerp(f.sz, to.z, q)); f.m.rotation.y += dt * 10; }
      else {
        if (!f.txt) { f.vy -= 12 * dt; f.m.rotation.x += (f.spin || 0) * dt; }
        f.m.position.x += (f.vx || 0) * dt + (f.wob ? Math.sin(f.t * 6 + f.wob) * dt * 0.6 : 0); f.m.position.y += f.vy * dt; f.m.position.z += (f.vz || 0) * dt;
        if (f.txt) { f.m.material.opacity = Math.min(1, f.t * 2.5); if (f.base) { f.pop = Math.min(1, f.pop + dt * 6); const q = 0.4 + 0.6 * f.pop + Math.sin(f.pop * Math.PI) * 0.3; f.m.scale.set(f.base.x * q, f.base.y * q, 1); } }
      }
      if (f.t <= 0) { scene.remove(f.m); fx.splice(i, 1); }
    }
    W.neon.material.opacity = Math.random() < 0.012 ? 0.35 : 1;
    if (meP && PM[me]) { camT.x = lerp(camT.x, clamp(PM[me].x, L.x0 + 4, L.x1 - 4), ease(5)); camT.z = lerp(camT.z, clamp(PM[me].z - 1.6, -1.2, 9.6), ease(5)); }
    const a = window.innerWidth / window.innerHeight, vf = cam.fov * Math.PI / 180;
    const dist = clamp(a < 1 ? 5.6 / (Math.tan(vf / 2) * a) : 7.0 / Math.tan(vf / 2), 13, 34), pitch = 0.98;
    cam.position.set(camT.x, Math.sin(pitch) * dist, camT.z + Math.cos(pitch) * dist); cam.lookAt(camT.x, 0, camT.z);
    sun.position.set(camT.x - 6, 18, camT.z + 10); sun.target.position.set(camT.x, 0, camT.z);
    renderer.render(scene, cam);
  }
  const ZT = { free: floorTex("", "", { bg: "rgba(80,220,120,.25)", stroke: "rgba(120,255,160,.95)" }), dirty: floorTex("🧺", "", { bg: "rgba(60,140,255,.3)", stroke: "#8fd0ff" }), busy: floorTex("", "", { bg: "rgba(255,80,120,.12)", stroke: "rgba(255,140,170,.6)" }) };
  const v3 = new THREE.Vector3();
  function toScreen(x, y, z) { v3.set(x, y, z).project(cam); return { x: ((v3.x + 1) / 2) * window.innerWidth, y: ((1 - v3.y) / 2) * window.innerHeight }; }
  return { draw, resize: () => resize(cam), on: (k, f) => (handlers[k] ||= []).push(f), cam, scene, toScreen, fmt };
}
