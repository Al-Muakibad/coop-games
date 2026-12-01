// «Красный фонарь» v3 — картинка. Чистый стиль как в «Промысле»: простые формы, мягкий свет, минимум надписей.
// Камера сзади-сверху под углом, едет за своим игроком. Рисует «вид мира» V (одинаковый у хозяина и гостей).
import { THREE, renderer, resize, mat, person, animPerson, label, coinMesh, bottle, canvasTex, cobbleTex, clamp, lerp, angLerp, rnd, GLOW, setClean } from "./c3d.js?v=7";
import { GIRL, CLIENTS } from "./data.js?v=7";
import { ROOMX, ROOM_Z, FRONT_Z, ZONE_R, ZONE_DX, QUEUE, DOOR, LAUNDRY, BAR, STEPS, padPos, vCost, vVisible, GIRL_OF, PAD_R } from "./sim3.js?v=7";

setClean(true);
export const PCOL = ["#e8344c", "#3aa0e8", "#4ec26a", "#f2b01e"];
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
function M(geo, col, x = 0, y = 0, z = 0, o) { const m = new THREE.Mesh(geo, typeof col === "string" ? mat(col, o) : col); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const flat = (m) => { m.rotation.x = -Math.PI / 2; return m; };
const BASIC = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });

// иконка на полу: круг/скруглённый квадрат с эмодзи и подписью
function floorTex(icon, text, o = {}) {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = o.bg || "rgba(255,255,255,.16)"; g.strokeStyle = o.stroke || "rgba(255,255,255,.9)"; g.lineWidth = 10;
    g.beginPath(); if (o.round) g.ellipse(w / 2, h / 2, w / 2 - 8, h / 2 - 8, 0, 0, 7); else g.roundRect(8, 8, w - 16, h - 16, 46); g.fill(); g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `${text ? 96 : 120}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.fillText(icon, w / 2, text ? h / 2 - 22 : h / 2 + 4);
    if (text) { g.font = "900 34px Rubik, Nunito, sans-serif"; g.fillStyle = o.col || "#fff"; g.fillText(text, w / 2, h / 2 + 70); }
  });
}

export function createView() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#2a1018");
  scene.fog = new THREE.Fog("#2a1018", 30, 60);
  const cam = new THREE.PerspectiveCamera(40, 1, 0.5, 120);
  const R = rnd(7);

  /* ---------- свет: светло и тепло ---------- */
  scene.add(new THREE.HemisphereLight("#fff0e0", "#7a4a3a", 1.5));
  const sun = new THREE.DirectionalLight("#fff2e0", 1.6); sun.position.set(-6, 18, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);

  /* ---------- пол, улица ---------- */
  const planks = canvasTex(256, 256, (g, w, h) => { const r = rnd(4); for (let y = 0; y < h; y += 32) { let x = -r() * 120; while (x < w) { const l = 90 + r() * 110; g.fillStyle = `hsl(${26 + r() * 6},${48 + r() * 8}%,${44 + r() * 7}%)`; g.fillRect(x + 1, y + 1, l - 2, 30); x += l; } } }, [8, 3]);
  scene.add(flat(M(new THREE.PlaneGeometry(32, 10), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.55 }), 0, 0, 4.2)));
  const runT = canvasTex(64, 64, (g, w, h) => { g.fillStyle = "#a8132e"; g.fillRect(0, 0, w, h); g.fillStyle = "#e0b040"; g.fillRect(0, 4, w, 3); g.fillRect(0, h - 7, w, 3); }, [16, 1]);
  scene.add(flat(M(new THREE.PlaneGeometry(29, 1.7), new THREE.MeshStandardMaterial({ map: runT, roughness: 0.9 }), 0, 0.012, 2.3)));
  const runV = canvasTex(64, 64, (g, w, h) => { g.fillStyle = "#a8132e"; g.fillRect(0, 0, w, h); g.fillStyle = "#e0b040"; g.fillRect(4, 0, 3, h); g.fillRect(w - 7, 0, 3, h); }, [1, 4]);
  scene.add(flat(M(new THREE.PlaneGeometry(1.7, 6), new THREE.MeshStandardMaterial({ map: runV, roughness: 0.9 }), 0, 0.011, 6.3)));
  scene.add(flat(M(new THREE.PlaneGeometry(60, 14), new THREE.MeshStandardMaterial({ map: cobbleTex(), roughness: 0.7, color: "#c8b8b0" }), 0, -0.02, 16)));
  // нижняя (ближняя) стенка — низкая, чтобы не закрывала вид
  for (const sx of [-1, 1]) {
    scene.add(M(box(14.2, 0.7, 0.4), "#7a1a2a", sx * 8.6, 0.35, 9.25)); scene.add(M(box(14.4, 0.1, 0.5), "#e0b040", sx * 8.6, 0.72, 9.25));
    const lamp = new THREE.Group(); lamp.add(M(cyl(0.07, 0.1, 2.2, 8), "#2a2228", 0, 1.1, 0)); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mat("#ff4060", { std: true, e: "#ff2040", ei: 1.6 })); bulb.position.y = 2.35; lamp.add(bulb);
    lamp.position.set(sx * 2.9, 0, 9.25); scene.add(lamp);
  }
  for (const sx of [-1, 1]) { scene.add(M(box(0.4, 0.7, 10), "#7a1a2a", sx * 16, 0.35, 4.2)); }
  scene.add(flat(M(new THREE.PlaneGeometry(2.8, 1.0), mat("#5a3a2a"), 0, 0.015, 8.6)));

  /* ---------- задняя стена с нишами: номера, прачечная, бар ---------- */
  // ниши без передней стены (разрез, как в аркадах): высокая задняя стена и низкие перегородки — всё видно сверху
  const WALL_Z = -0.55, BACK_Z = -4.4, WH = 4.8, PH = 1.1;
  const openings = ROOMX.map((x) => [x, 3.1]).concat([[LAUNDRY.x, 3.6], [BAR.x, 3.6]]).sort((a, b) => a[0] - b[0]);
  const wallM = mat("#7a1628"), trimM = mat("#e0b040", { std: true, m: 0.5, r: 0.35 }), woodM = mat("#5a3020");
  const paperT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#8a1a30"; g.fillRect(0, 0, w, h); g.fillStyle = "#9a2438"; for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) { g.beginPath(); g.moveTo(x + 8, y + 4); g.quadraticCurveTo(x + 16, y + 16, x + 8, y + 28); g.quadraticCurveTo(x, y + 16, x + 8, y + 4); g.fill(); } }, [16, 2.4]);
  scene.add(M(box(32.4, WH, 0.3), new THREE.MeshStandardMaterial({ map: paperT, roughness: 0.85 }), 0, WH / 2, BACK_Z - 0.15)); scene.add(M(box(32.4, 0.18, 0.4), trimM, 0, WH, BACK_Z - 0.1)); scene.add(M(box(32.4, 0.1, 0.36), trimM, 0, 3.3, BACK_Z - 0.05));
  for (const x of [-11.4, -7.6, -3.8, 0, 3.8, 7.6, 11.4]) { const sc = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), mat("#ffe0b0", { std: true, e: "#ffb060", ei: 1.5 })); sc.position.set(x, 3.95, BACK_Z + 0.12); scene.add(sc); scene.add(M(box(0.2, 0.3, 0.12), "#e0b040", x, 3.75, BACK_Z + 0.06)); }
  let x0 = -16.2;
  for (const [x, w] of openings.concat([[16.2001, 0]])) {
    const a = x0, b = x - w / 2;
    if (b - a > 0.01) { const cx = (a + b) / 2, ww = b - a; scene.add(M(box(ww, PH, BACK_Z * -1 + WALL_Z), wallM, cx, PH / 2, (BACK_Z + WALL_Z) / 2)); scene.add(M(box(Math.min(ww, 0.16), 0.07, -BACK_Z + WALL_Z + 0.04), trimM, cx, PH + 0.035, (BACK_Z + WALL_Z) / 2)); if (ww > 0.6) scene.add(M(box(ww, 0.07, 0.1), trimM, cx, PH + 0.035, WALL_Z)); }
    x0 = x + w / 2;
  }
  // вывеска над входом
  const neonT = canvasTex(1024, 200, (g, w, h) => { g.fillStyle = "#2a0812"; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 40); g.fill(); g.strokeStyle = "#e0b040"; g.lineWidth = 8; g.stroke(); g.font = "900 100px Rubik, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#ff2a5a"; g.shadowBlur = 24; g.fillStyle = "#ff7a96"; g.fillText("КРАСНЫЙ ФОНАРЬ", w / 2, h / 2 + 4); g.shadowBlur = 0; g.fillStyle = "#fff0f4"; g.fillText("КРАСНЫЙ ФОНАРЬ", w / 2, h / 2 + 4); });
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.9), new THREE.MeshBasicMaterial({ map: neonT, transparent: true })); neon.position.set(0, 2.9, 9.3); neon.rotation.x = -0.75; scene.add(neon);
  for (const sx of [-1, 1]) scene.add(M(cyl(0.06, 0.06, 2.6, 8), "#2a2228", sx * 2.1, 1.3, 9.3));
  for (const x of [-7.6, 7.6, -3.8, 3.8]) { const pl = new THREE.Group(); pl.add(M(cyl(0.28, 0.22, 0.45), "#d0a040", 0, 0.22, 0)); for (let i = 0; i < 6; i++) { const l = M(new THREE.SphereGeometry(0.26, 10, 8), ["#3a8a44", "#2f7a3a"][i % 2], (R() - 0.5) * 0.4, 0.65 + R() * 0.45, (R() - 0.5) * 0.3); l.scale.y = 1.3; pl.add(l); } pl.position.set(Math.abs(x) > 5 ? Math.sign(x) * 15.4 : Math.sign(x) * 11.6, 0, Math.abs(x) > 5 ? 0.0 : 8.6); scene.add(pl); }

  /* ---------- номера ---------- */
  const rooms = ROOMX.map((x, i) => {
    const g = new THREE.Group(); g.position.set(x, 0, 0); scene.add(g);
    const o = { g, i };
    // ниша
    g.add(flat(M(new THREE.PlaneGeometry(3.1, 3.85), mat("#d86a8a"), 0, 0.01, -2.47)));
    g.add(M(box(3.1, 3.2, 0.05), mat("#f4c0cc"), 0, 1.6, BACK_Z + 0.03));
    // кровать
    const bed = new THREE.Group(); bed.position.set(0, 0, -3.25); g.add(bed);
    bed.add(M(box(2.0, 1.3, 0.18), "#6a2a1a", 0, 0.65, -0.95));
    bed.add(M(box(2.0, 0.35, 2.0), "#7a3a24", 0, 0.2, 0));
    o.sheet = M(box(1.9, 0.18, 1.9), "#fff4f6", 0, 0.46, 0); bed.add(o.sheet);
    o.cover = M(box(1.96, 0.12, 1.15), "#c0183a", 0, 0.52, 0.4); bed.add(o.cover);
    for (const sx of [-0.45, 0.45]) bed.add(M(new THREE.SphereGeometry(0.28, 14, 10).scale(1.2, 0.45, 0.7), "#ffffff", sx, 0.62, -0.62));
    g.add(M(box(0.5, 0.55, 0.5), "#6a3a22", 1.15, 0.28, -4.0));
    const lampB = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat("#ffd8a0", { std: true, e: "#ffb060", ei: 1.4 })); lampB.position.set(1.15, 0.75, -4.0); g.add(lampB);
    o.champ = bottle(); o.champ.scale.setScalar(1.6); o.champ.position.set(-1.15, 0.6, -4.0); o.champ.visible = false; g.add(o.champ);
    g.add(M(box(0.5, 0.55, 0.5), "#6a3a22", -1.15, 0.28, -4.0));
    // шторы
    for (const sx of [-1.15, 1.15]) for (const z of [-4.1, -2.0]) g.add(M(cyl(0.04, 0.04, 2.2, 8), "#e0b040", sx, 1.1, z));
    for (const z of [-4.1, -2.0]) g.add(M(box(2.36, 0.07, 0.07), "#e0b040", 0, 2.2, z));
    o.curt = [-1, 1].map((sx) => { const c = M(box(1.2, 1.9, 0.06), mat("#c0183a"), sx * 1.1, 1.2, -1.98); c.scale.x = 0.25; g.add(c); return c; });
    // мебель — в отдельную группу, чтобы прятать, пока номер закрыт
    o.furn = new THREE.Group(); [...g.children].forEach((c) => o.furn.add(c)); g.add(o.furn);
    // табличка над проёмом
    const gd = GIRL[GIRL_OF[i]];
    const plate = canvasTex(512, 128, (c, w, h) => { c.fillStyle = "#3a0a16"; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 30); c.fill(); c.strokeStyle = "#e0b040"; c.lineWidth = 6; c.stroke(); c.font = "900 60px Rubik, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#ff8fb0"; c.fillText("♥ " + gd.n, w / 2, h / 2 + 3); });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: plate })); pm.position.set(0, 2.85, BACK_Z + 0.07); g.add(pm);
    // доски, пока номер закрыт
    o.boards = new THREE.Group(); g.add(o.boards);
    o.boards.add(flat(M(new THREE.PlaneGeometry(3.1, 3.85), mat("#3a2a2a"), 0, 0.02, -2.47)));
    o.boards.add(M(box(3.1, 3.2, 0.05), mat("#5a4444"), 0, 1.6, BACK_Z + 0.04));
    const lk = label("🔒", { fs: 60, size: 0.55, bg: false }); lk.position.set(0, 1.6, -2.6); o.boards.add(lk);
    for (const [y, r] of [[0.35, 0.06], [0.85, -0.05]]) { const b = M(box(3.2, 0.3, 0.12), mat("#a0703a"), 0, y, -0.6); b.rotation.z = r; o.boards.add(b); }
    // девушка встречает у входа
    const gp = person("girl", { dress: gd.dress, hair: gd.hair, style: gd.style }); gp.root.position.set(-1.05, 0, 0.25); gp.root.rotation.y = 0.35; g.add(gp.root); o.girl = gp;
    // зона перед номером
    o.zoneT = {}; o.zone = flat(new THREE.Mesh(new THREE.PlaneGeometry(ZONE_R * 1.9, ZONE_R * 1.9), BASIC({ opacity: 0.95 }))); o.zone.position.set(ZONE_DX, 0.03, FRONT_Z); g.add(o.zone); o.zk = "";
    // выручка — стопка монет справа
    o.coins = []; o.cashN = -1;
    // прогресс
    o.bar = new THREE.Group(); o.bar.position.set(0, 2.7, -1.6); g.add(o.bar);
    o.bar.add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.2), BASIC({ color: "#2a0a12", opacity: 0.85 })));
    o.barF = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.12), BASIC({ color: "#ff5a80" })); o.barF.position.z = 0.01; o.bar.add(o.barF);
    o.glow = new THREE.PointLight("#ff3060", 0, 6, 1.5); o.glow.position.set(0, 1.8, -1.6); g.add(o.glow);
    o.bub = null; o.bubK = "";
    return o;
  });
  const ZT = { free: floorTex("", "", { bg: "rgba(80,220,120,.25)", stroke: "rgba(120,255,160,.95)" }), dirty: floorTex("🧺", "", { bg: "rgba(60,140,255,.3)", stroke: "#8fd0ff" }), busy: floorTex("", "", { bg: "rgba(255,80,120,.12)", stroke: "rgba(255,140,170,.6)" }), vip: floorTex("🍾", "", { bg: "rgba(255,200,60,.2)", stroke: "#ffd34d" }) };

  /* ---------- прачечная ---------- */
  const laundry = new THREE.Group(); laundry.position.set(LAUNDRY.x, 0, 0); scene.add(laundry);
  laundry.add(flat(M(new THREE.PlaneGeometry(3.6, 3.85), mat("#d8e4ea"), 0, 0.01, -2.47)));
  laundry.add(M(box(3.6, 3.2, 0.05), mat("#bcd4de"), 0, 1.6, BACK_Z + 0.03));
  const washers = [];
  for (const sx of [-0.8, 0.8]) { const w = new THREE.Group(); w.position.set(sx, 0, -3.5); w.add(M(box(1.3, 1.4, 1.1), "#f4f6f8", 0, 0.7, 0)); const d = M(cyl(0.42, 0.42, 0.06, 24), "#5a7a90", 0, 0.75, 0.56, { std: true, m: 0.3, r: 0.2 }); d.rotation.x = Math.PI / 2; w.add(d); const dr = M(box(0.5, 0.08, 0.04), "#9ab", 0, 0.75, 0.6); w.add(dr); w.dr = dr; laundry.add(w); washers.push(w); }
  laundry.add(M(box(2.6, 0.7, 0.9), "#8a6a4a", 0, 0.35, -0.95));
  const linenStack = []; for (let i = 0; i < 8; i++) { const m = M(box(0.55, 0.15, 0.45), "#ffffff", -0.8 + (i % 4) * 0.53, 0.78 + Math.floor(i / 4) * 0.16, -0.95); laundry.add(m); linenStack.push(m); }
  const lz = flat(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), BASIC({ map: floorTex("🧺", "БЕЛЬЁ", { bg: "rgba(60,140,255,.25)", stroke: "#8fd0ff" }) }))); lz.position.set(LAUNDRY.zone.x, 0.03, LAUNDRY.zone.z); scene.add(lz);
  const lsign = label("🫧 ПРАЧЕЧНАЯ", { fs: 30, size: 0.3, bg: "rgba(20,40,60,.85)" }); lsign.position.set(LAUNDRY.x, 3.7, BACK_Z + 0.3); scene.add(lsign);

  /* ---------- бар ---------- */
  const barG = new THREE.Group(); barG.position.set(BAR.x, 0, 0); scene.add(barG);
  barG.add(flat(M(new THREE.PlaneGeometry(3.6, 3.85), mat("#4a2a1e"), 0, 0.01, -2.47)));
  barG.add(M(box(3.6, 3.2, 0.05), mat("#6a3020"), 0, 1.6, BACK_Z + 0.03));
  const barOn = new THREE.Group(); barG.add(barOn);
  barOn.add(M(box(3.0, 1.05, 0.8), "#7a3a22", 0, 0.52, -1.0)); barOn.add(M(box(3.1, 0.08, 0.9), "#2a140c", 0, 1.08, -1.0));
  barOn.add(M(box(3.0, 0.08, 0.5), "#7a4a2a", 0, 1.9, -4.1)); barOn.add(M(box(3.0, 0.08, 0.5), "#7a4a2a", 0, 2.6, -4.1));
  for (let i = 0; i < 10; i++) { const b = bottle(); b.scale.setScalar(1.3); b.position.set(-1.3 + (i % 5) * 0.62, i < 5 ? 2.05 : 2.75, -4.1); barOn.add(b); }
  const bottleStack = []; for (let i = 0; i < 6; i++) { const b = bottle(); b.scale.setScalar(1.5); b.position.set(-1.0 + i * 0.4, 1.12, -0.9); barOn.add(b); bottleStack.push(b); }
  const barOff = new THREE.Group(); barG.add(barOff);
  barOff.add(M(box(3.4, 2.0, 2.4), mat("#4a3a34"), 0, 1.0, -3.0));
  for (const [y, r] of [[0.35, 0.06], [0.85, -0.05]]) { const b = M(box(3.6, 0.3, 0.12), mat("#a0703a"), 0, y, -0.6); b.rotation.z = r; barOff.add(b); }
  const bz = flat(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), BASIC({ map: floorTex("🍾", "ШАМПАНСКОЕ", { bg: "rgba(255,200,60,.2)", stroke: "#ffd34d" }) }))); bz.position.set(BAR.zone.x, 0.03, BAR.zone.z); scene.add(bz);
  const bsign = label("🍾 БАР", { fs: 30, size: 0.3, bg: "rgba(60,20,10,.85)" }); bsign.position.set(BAR.x, 3.7, BACK_Z + 0.3); scene.add(bsign);

  /* ---------- очередь ---------- */
  const qz = flat(new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), BASIC({ map: floorTex("👥", "ГОСТИ", { bg: "rgba(255,120,180,.22)", stroke: "#ff9ccc" }) }))); qz.position.set(QUEUE.zx, 0.03, QUEUE.z); scene.add(qz);
  for (let i = 0; i < 6; i++) { const p = new THREE.Group(); p.add(M(cyl(0.05, 0.09, 0.9, 10), "#e0b040", 0, 0.45, 0, { std: true, m: 0.6, r: 0.3 })); p.add(M(new THREE.SphereGeometry(0.08, 10, 8), "#e0b040", 0, 0.92, 0)); p.position.set(QUEUE.zx + 1.5 + i * 0.95, 0, QUEUE.z - 0.6); scene.add(p); if (i) { const rp = M(box(0.95, 0.05, 0.05), "#b0102a", QUEUE.zx + 1.5 + (i - 0.5) * 0.95, 0.75, QUEUE.z - 0.6); scene.add(rp); } }

  /* ---------- площадки покупок ---------- */
  const pads = {};
  function padMesh(s) {
    const g = new THREE.Group(); const p = padPos(s); g.position.set(p.x, 0.04, p.z); scene.add(g);
    const disc = flat(new THREE.Mesh(new THREE.CircleGeometry(PAD_R, 40), BASIC({ color: "#1a0a12", opacity: 0.78 }))); g.add(disc);
    const rim = flat(new THREE.Mesh(new THREE.RingGeometry(PAD_R - 0.09, PAD_R, 48), BASIC({ color: "#ffffff", opacity: 0.95 }))); rim.position.y = 0.002; g.add(rim);
    const prog = flat(new THREE.Mesh(new THREE.RingGeometry(PAD_R - 0.09, PAD_R + 0.06, 48, 1, Math.PI / 2, 0.001), BASIC({ color: "#7ed957" }))); prog.position.y = 0.004; g.add(prog);
    const face = flat(new THREE.Mesh(new THREE.PlaneGeometry(PAD_R * 1.8, PAD_R * 1.8), BASIC({}))); face.position.y = 0.006; g.add(face);
    return { g, prog, face, key: "", f: -1, pop: 0 };
  }
  function padFace(s, left) {
    return canvasTex(256, 256, (c, w, h) => {
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.fillText(s.ic, w / 2, 100);
      c.font = "900 30px Rubik, Nunito, sans-serif"; c.fillStyle = "#fff"; c.fillText(s.n.toUpperCase(), w / 2, 172);
      c.font = "900 38px Rubik, Nunito, sans-serif"; c.fillStyle = "#ffd34d"; c.fillText("💵 " + left, w / 2, 214);
    });
  }

  /* ---------- люди ---------- */
  const PM = {}, CM = {}, HM = {};
  const linenG = new THREE.BoxGeometry(0.46, 0.14, 0.36);
  function item(k) { if (k === "b") { const b = bottle(); b.scale.setScalar(1.4); return b; } if (k === "c") return coinMesh(); const m = new THREE.Mesh(linenG, mat("#ffffff")); m.castShadow = true; return m; }
  function stackOn(o, list, x, z, yaw) {
    const key = list.join("");
    if (key !== o.sk) { if (key.length > (o.sk || "").length) o.squash = 1; o.sk = key; (o.items || []).forEach((m) => scene.remove(m)); o.items = list.map((k) => { const m = item(k); scene.add(m); return m; }); }
    let y = 1.05; o.items.forEach((m, i) => { const k = list[i]; m.position.set(x + Math.sin(yaw) * 0.42, y, z + Math.cos(yaw) * 0.42); m.rotation.y = yaw; y += k === "b" ? 0.42 : 0.15; });
  }
  function ringUnder(col, r = 0.6) { const m = flat(new THREE.Mesh(new THREE.RingGeometry(r * 0.72, r, 32), BASIC({ color: col, opacity: 0.9 }))); scene.add(m); return m; }
  function playerMesh(p) {
    const P = person("man", { coat: ["#5a2440", "#24406a", "#245a3a", "#6a4a18"][p.c], hatType: "top", hat: "#1a1418", bandC: PCOL[p.c], hair: "#2a1a12", pants: "#1c1824", tieC: PCOL[p.c], must: p.c % 2 === 1 });
    scene.add(P.root);
    const tag = label(p.name, { fs: 30, size: 0.26, bg: PCOL[p.c] }); tag.position.y = 2.55; P.root.add(tag);
    return { P, ring: ringUnder(PCOL[p.c], 0.62), x: p.x, z: p.z, yaw: p.yaw, mv: 0, squash: 0, sk: "", items: [] };
  }
  const HDEF = { maid: { girl: true, dress: "#1a1a22", hair: "#3a2418", style: "bun", ic: "🧹" }, door: { coat: "#8a1a2a", hatType: "cap", hat: "#8a1a2a", ic: "🎩" }, waiter: { coat: "#141418", shirt: "#fff", hatType: "none", hair: "#1a1a1a", ic: "🤵" }, coll: { coat: "#2a5a3a", hatType: "cap", hat: "#1a3a2a", ic: "💼" } };
  function helperMesh(h) {
    const d = HDEF[h.k]; const P = d.girl ? person("girl", { dress: d.dress, hair: d.hair, style: d.style, sash: "#ffffff" }) : person("man", { ...d, pants: "#1a1a1a" });
    P.root.scale.setScalar(0.95); scene.add(P.root);
    const tag = label(d.ic, { fs: 40, size: 0.32, bg: "rgba(255,255,255,.9)" }); tag.position.y = 2.45; P.root.add(tag);
    return { P, x: h.x, z: h.z, yaw: h.yaw, mv: 0, squash: 0, sk: "", items: [] };
  }
  function clientMesh(c) {
    const d = CLIENTS[c.type];
    const P = person("man", { coat: d.coat, hat: d.hat, hatType: c.type === "sailor" ? "sailor" : c.type === "rich" || c.type === "vip" ? "top" : "cap", bandC: c.type === "vip" ? "#ffd34d" : undefined, pants: "#2a2a30", must: c.id % 3 === 0, fat: c.type === "rich" && c.id % 2 === 0, skin: ["#f4cfb2", "#e8b896", "#cf9670", "#a8714c"][c.id % 4] });
    P.root.scale.setScalar(0.9); scene.add(P.root);
    let bub = null; if (c.type === "vip") { bub = label("👑🍾", { fs: 36, size: 0.3, bg: "rgba(90,20,30,.9)" }); bub.position.y = 2.5; P.root.add(bub); }
    return { P, bub, x: c.x, z: c.z, yaw: c.yaw, mood: 0, jump: 0, warn: null };
  }

  /* ---------- эффекты ---------- */
  const fx = [];
  function floatText(t, x, y, z, col, big) { const s = label(t, { fs: big ? 60 : 48, size: big ? 0.6 : 0.45, bg: false, col }); s.position.set(x, y, z); scene.add(s); fx.push({ m: s, vy: 1.4, t: 1.2, txt: true, pop: 0, base: s.scale.clone() }); }
  function burst(x, z, cols, n = 16, y = 1) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.03), new THREE.MeshBasicMaterial({ color: cols[i % cols.length] })); m.position.set(x, y, z); scene.add(m); fx.push({ m, vx: (R() - 0.5) * 6, vy: 3 + R() * 4, vz: (R() - 0.5) * 6, t: 1.0, spin: R() * 10 }); } }
  function hearts(x, z) { for (let i = 0; i < 4; i++) { const s = label("❤", { fs: 50, size: 0.35, bg: false, col: "#ff4a7a" }); s.position.set(x + (R() - 0.5) * 0.8, 1.8, z); scene.add(s); fx.push({ m: s, vy: 1 + R(), t: 1.1 + R() * 0.4, txt: true, wob: R() * 6 }); } }
  function fly(k, from, toFn, delay = 0) { const m = item(k); m.position.set(from.x, 1, from.z); m.visible = false; scene.add(m); fx.push({ m, fly: toFn, t: 0.55 + delay, T: 0.55, sx: from.x, sz: from.z }); }

  // стрелка «что делать дальше»: над целью и у ног игрока
  const gArrow = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.7, 4), mat("#ffd34d", { std: true, e: "#806000", ei: 0.8 })); gArrow.rotation.x = Math.PI; scene.add(gArrow);
  const footArrow = flat(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.55), new THREE.Vector2(0.32, 0), new THREE.Vector2(0.12, 0), new THREE.Vector2(0.12, -0.3), new THREE.Vector2(-0.12, -0.3), new THREE.Vector2(-0.12, 0), new THREE.Vector2(-0.32, 0)])), BASIC({ color: "#ffd34d", opacity: 0.95, side: THREE.DoubleSide })));
  scene.add(footArrow);

  let lastEv = 0;
  const handlers = {};
  const camT = { x: 0, z: 4 };
  function draw(V, me, dt, gd) {
    const now = performance.now(); const ease = (r) => 1 - Math.exp(-dt * r);
    const meP = V.P[me];
    // номера
    for (const o of rooms) {
      const r = V.rooms[o.i]; const open = r.open;
      o.boards.visible = !open; o.furn.visible = open; o.girl.root.visible = open && (r.st === "idle" || r.st === "dirty"); o.zone.visible = open;
      if (o.girl.root.visible) animPerson(o.girl, dt, 0, r.st === "idle" ? "wave" : "idle");
      const busy = r.st === "busy" || r.st === "resv";
      o.curt.forEach((c, k) => { c.scale.x = lerp(c.scale.x, busy ? 1 : 0.25, ease(7)); c.position.x = (k ? 1 : -1) * (1.25 - 0.65 * c.scale.x); });
      o.glow.intensity = lerp(o.glow.intensity, r.st === "busy" ? 5 : 0, ease(5));
      o.sheet.material = mat(r.st === "dirty" ? "#b8a898" : "#fff4f6"); o.cover.material = mat(r.st === "dirty" ? "#7a6a60" : "#c0183a");
      o.champ.visible = r.bottle;
      o.bar.visible = r.st === "busy"; if (o.bar.visible) { o.barF.scale.x = Math.max(0.02, r.prog); o.barF.position.x = -0.75 * (1 - r.prog); }
      const zk = !open ? "" : r.st === "dirty" ? "dirty" : busy ? "busy" : "free";
      if (zk !== o.zk) { o.zk = zk; if (zk) { o.zone.material.map = ZT[zk]; o.zone.material.needsUpdate = true; } }
      if (zk === "dirty") o.zone.material.opacity = 0.7 + Math.sin(now / 160) * 0.3; else o.zone.material.opacity = 0.95;
      const bk = !open ? "" : r.st === "dirty" ? "🧺" : "";
      if (bk !== o.bubK) { o.bubK = bk; if (o.bub) o.g.remove(o.bub); o.bub = bk ? label(bk, { fs: 56, size: 0.5, bg: "rgba(255,255,255,.95)" }) : null; if (o.bub) { o.bub.position.set(0, 2.2, -1.2); o.g.add(o.bub); } }
      if (o.bub) o.bub.position.y = 2.2 + Math.sin(now / 220) * 0.1;
      const n = Math.min(15, Math.ceil(r.cash / 8));
      if (n !== o.cashN) { o.cashN = n; o.coins.forEach((m) => o.g.remove(m)); o.coins = []; for (let k = 0; k < n; k++) { const m = coinMesh(); m.scale.setScalar(1.2); m.position.set(0.85 + ((k % 2) - 0.5) * 0.36, 0.04 + Math.floor(k / 2) * 0.075, FRONT_Z + 0.2); o.g.add(m); o.coins.push(m); } }
    }
    washers.forEach((w) => (w.dr.rotation.z += dt * 6));
    linenStack.forEach((m, i) => (m.visible = i < V.laundry.stock));
    barOn.visible = V.bar; barOff.visible = !V.bar; bz.visible = V.bar;
    bottleStack.forEach((m, i) => (m.visible = i < V.barS.stock));

    // площадки
    const vis = vVisible(V), seenPad = new Set();
    for (const s of vis) {
      seenPad.add(s.id); let o = pads[s.id]; if (!o) { o = pads[s.id] = padMesh(s); o.pop = 1; }
      const cost = vCost(V, s), paid = V.paid[s.id] || 0, left = Math.max(0, Math.ceil(cost - paid));
      const key = s.id + left; if (key !== o.key) { o.key = key; if (o.face.material.map) o.face.material.map.dispose(); o.face.material.map = padFace(s, left); o.face.material.needsUpdate = true; }
      const f = paid / cost; if (Math.abs(f - o.f) > 0.005) { o.f = f; o.prog.geometry.dispose(); o.prog.geometry = new THREE.RingGeometry(PAD_R - 0.09, PAD_R + 0.06, 48, 1, Math.PI / 2, -Math.max(0.001, f * Math.PI * 2)); }
      o.pop = Math.max(0, o.pop - dt * 2.5); const sc = 1 + Math.sin(o.pop * Math.PI) * 0.3 + Math.sin(now / 300) * 0.025; o.g.scale.set(sc, 1, sc);
    }
    for (const id in pads) if (!seenPad.has(id)) { scene.remove(pads[id].g); delete pads[id]; }

    // игроки
    const ps = new Set();
    for (const p of Object.values(V.P)) {
      ps.add(p.id); let o = PM[p.id]; if (!o) o = PM[p.id] = playerMesh(p);
      const local = p.id === me, k = local ? 1 : ease(12), ox = o.x, oz = o.z;
      o.x = lerp(o.x, p.x, k); o.z = lerp(o.z, p.z, k); o.yaw = local ? p.yaw : angLerp(o.yaw, p.yaw, k);
      o.mv = lerp(o.mv, Math.hypot(o.x - ox, o.z - oz) / Math.max(dt, 0.001), 0.3);
      o.squash = Math.max(0, o.squash - dt * 4); const sq = Math.sin(o.squash * Math.PI) * 0.15;
      o.P.root.position.set(o.x, 0, o.z); o.P.root.rotation.y = o.yaw; o.P.root.scale.set(1 + sq, 1 - sq, 1 + sq);
      animPerson(o.P, dt, o.mv / 5, p.stack.length ? "carry" : "idle");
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
      stackOn(o, h.stack, o.x, o.z, o.yaw);
    }
    for (const id in HM) if (!hs.has(+id)) { scene.remove(HM[id].P.root); HM[id].items.forEach((m) => scene.remove(m)); delete HM[id]; }
    // гости
    const cs = new Set();
    for (const c of V.C) {
      cs.add(c.id); let o = CM[c.id]; if (!o) o = CM[c.id] = clientMesh(c);
      const k = ease(10); o.x = lerp(o.x, c.x, k); o.z = lerp(o.z, c.z, k); o.yaw = angLerp(o.yaw, c.st === "wait" ? Math.PI : c.yaw, k);
      o.jump = Math.max(0, o.jump - dt * 2.5);
      o.P.root.position.set(o.x, Math.sin(o.jump * Math.PI) * 0.45, o.z); o.P.root.rotation.y = o.yaw; o.P.root.visible = c.st !== "busy";
      animPerson(o.P, dt, c.mv ? 0.7 : 0, "idle");
      if (c.mood !== o.mood) { if (c.mood === 2) { o.jump = 1; hearts(o.x, o.z); } if (c.mood === -1) { const s = label("😤", { fs: 50, size: 0.4, bg: false }); s.position.y = 2.4; o.P.root.add(s); } o.mood = c.mood; }
      const low = c.st === "wait" && c.pat < 12;
      if (low && !o.warn) { o.warn = label("⏳", { fs: 44, size: 0.36, bg: "rgba(255,255,255,.9)" }); o.warn.position.y = 2.35; o.P.root.add(o.warn); }
      if (!low && o.warn) { o.P.root.remove(o.warn); o.warn = null; }
      if (o.warn) o.warn.material.opacity = 0.5 + 0.5 * Math.abs(Math.sin(now / 150));
    }
    for (const id in CM) if (!cs.has(+id)) { scene.remove(CM[id].P.root); delete CM[id]; }

    // события
    for (const e of V.ev) {
      if (e.i <= lastEv) continue; lastEv = e.i;
      if (e.to && e.to !== me) continue;
      if (e.k === "pay") { floatText("+" + e.v, ROOMX[e.i], 2.6, FRONT_Z - 0.5, e.vip ? "#ffd34d" : "#7ed957", e.vip); if (e.vip) burst(ROOMX[e.i], FRONT_Z, ["#ffd34d", "#fff"], 20, 1.5); }
      if (e.k === "cash") { const who = e.to2; const from = { x: ROOMX[e.i] + 0.85, z: FRONT_Z }; for (let i = 0; i < Math.min(5, 1 + Math.floor(e.v / 15)); i++) fly("c", from, () => { const o = PM[who] || HM[who]; return o ? { x: o.x, z: o.z } : from; }, i * 0.06); }
      if (e.k === "clean") { burst(ROOMX[e.i], FRONT_Z - 0.5, ["#ffffff", "#bfe8ff"], 14, 0.9); floatText("✨", ROOMX[e.i], 2.2, FRONT_Z - 0.5, "#fff"); }
      if (e.k === "buy") { burst(e.x, e.z, ["#ff6a8a", "#ffd34d", "#fff", "#7ed957"], 30, 0.6); }
      (handlers[e.k] || []).forEach((f) => f(e)); (handlers["*"] || []).forEach((f) => f(e));
    }

    // подсказка
    gArrow.visible = footArrow.visible = !!(gd && meP);
    if (gd && meP) {
      gArrow.position.set(gd.x, 2.4 + Math.abs(Math.sin(now / 260)) * 0.5, gd.z); gArrow.rotation.y += dt * 2.5;
      const o = PM[me]; const dx = gd.x - o.x, dz = gd.z - o.z, d = Math.hypot(dx, dz);
      footArrow.visible = d > 1.6; footArrow.position.set(o.x + (dx / d) * 1.05, 0.05, o.z + (dz / d) * 1.05); footArrow.rotation.z = Math.atan2(-dx, -dz);
      footArrow.material.opacity = 0.65 + Math.sin(now / 180) * 0.3;
    }

    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.t -= dt;
      if (f.fly) { if (f.t > f.T) continue; f.m.visible = true; const q = clamp(1 - f.t / f.T, 0, 1), to = f.fly(); f.m.position.set(lerp(f.sx, to.x, q), 1 + Math.sin(q * Math.PI) * 1.6, lerp(f.sz, to.z, q)); f.m.rotation.y += dt * 10; }
      else {
        if (!f.txt) { f.vy -= 12 * dt; f.m.rotation.x += (f.spin || 0) * dt; }
        f.m.position.x += (f.vx || 0) * dt + (f.wob ? Math.sin(f.t * 6 + f.wob) * dt * 0.6 : 0); f.m.position.y += f.vy * dt; f.m.position.z += (f.vz || 0) * dt;
        if (f.txt) { f.m.material.opacity = Math.min(1, f.t * 2.5); if (f.base) { f.pop = Math.min(1, f.pop + dt * 6); const q = 0.4 + 0.6 * f.pop + Math.sin(f.pop * Math.PI) * 0.3; f.m.scale.set(f.base.x * q, f.base.y * q, 1); } }
      }
      if (f.t <= 0) { scene.remove(f.m); fx.splice(i, 1); }
    }
    neon.material.opacity = Math.random() < 0.012 ? 0.35 : 1;

    // камера: сзади-сверху, как в «Промысле»
    if (meP && PM[me]) { camT.x = lerp(camT.x, clamp(PM[me].x, -10.5, 10.5), ease(5)); camT.z = lerp(camT.z, clamp(PM[me].z - 1.6, -1.2, 4.6), ease(5)); }
    const a = window.innerWidth / window.innerHeight, vf = cam.fov * Math.PI / 180;
    const dist = clamp(a < 1 ? 5.6 / (Math.tan(vf / 2) * a) : 7.0 / Math.tan(vf / 2), 13, 34), pitch = 0.98;
    cam.position.set(camT.x, Math.sin(pitch) * dist, camT.z + Math.cos(pitch) * dist); cam.lookAt(camT.x, 0, camT.z);
    sun.position.set(camT.x - 6, 18, camT.z + 10); sun.target.position.set(camT.x, 0, camT.z);
    renderer.render(scene, cam);
  }
  const v3 = new THREE.Vector3();
  function toScreen(x, y, z) { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2 * window.innerWidth, y: (1 - v3.y) / 2 * window.innerHeight }; }
  return { draw, resize: () => resize(cam), on: (k, f) => (handlers[k] ||= []).push(f), cam, scene, toScreen };
}
