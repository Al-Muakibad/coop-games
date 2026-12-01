// Общая 3D-часть: рендерер, люди (низкополигональные, плоская заливка), подписи, текстуры.
import * as THREE from "three";
export { THREE };

export const canvas = document.getElementById("view");
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export function resize(cam) {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  if (cam) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
}

const matCache = new Map();
const TOON = (() => { const d = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
// чистый стиль (v3, как «Промысел»): обычный свет без мультяшных ступенек и без обводки
let CLEAN = false; export function setClean(v) { CLEAN = !!v; }
export function mat(col, o = {}) {
  if (CLEAN && !o.std && !o.lam && !o.toon) o = { ...o, std: true, r: o.r ?? 0.78 };
  const key = col + JSON.stringify(o);
  if (matCache.has(key)) return matCache.get(key);
  const m = o.std ? new THREE.MeshStandardMaterial({ color: col, roughness: o.r ?? 0.6, metalness: o.m ?? 0, emissive: o.e || 0, emissiveIntensity: o.ei ?? 1, flatShading: !!o.flat })
    : o.lam ? new THREE.MeshLambertMaterial({ color: col, emissive: o.e || 0, transparent: !!o.tr, opacity: o.op ?? 1 })
    : new THREE.MeshToonMaterial({ color: col, gradientMap: TOON, emissive: o.e || 0, emissiveIntensity: o.ei ?? 1, transparent: !!o.tr, opacity: o.op ?? 1 });
  matCache.set(key, m);
  return m;
}

/* ---------- текстуры, нарисованные на canvas ---------- */
export function canvasTex(w, h, draw, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
export function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909), (s ^= s >>> 16) >>> 0) / 4294967296); }

export function cobbleTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rnd(7);
    g.fillStyle = "#1c1a24"; g.fillRect(0, 0, w, h);
    const s = 32;
    for (let y = 0; y < h; y += s) for (let x = -s; x < w; x += s) {
      const ox = (y / s) % 2 ? s / 2 : 0;
      const l = 30 + r() * 14, sat = 8 + r() * 8;
      g.fillStyle = `hsl(${245 + r() * 30},${sat}%,${l}%)`;
      g.beginPath(); g.roundRect(x + ox + 2, y + 2, s - 4, s - 4, 8); g.fill();
      g.fillStyle = "rgba(255,255,255,.05)"; g.beginPath(); g.roundRect(x + ox + 5, y + 4, s - 12, 6, 4); g.fill();
    }
    // лужи
    for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(90,70,140,.18)"; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 50, 14 + r() * 20, r() * 3, 0, 7); g.fill(); }
  }, [14, 7]);
}
export function brickTex(tint = "#5a2a26") {
  return canvasTex(512, 256, (g, w, h) => {
    const r = rnd(3);
    g.fillStyle = "#24161a"; g.fillRect(0, 0, w, h);
    const bw = 64, bh = 24;
    for (let y = 0; y < h; y += bh) for (let x = -bw; x < w; x += bw) {
      const ox = (y / bh) % 2 ? bw / 2 : 0;
      const c = new THREE.Color(tint); c.offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.12);
      g.fillStyle = "#" + c.getHexString();
      g.fillRect(x + ox + 2, y + 2, bw - 4, bh - 4);
    }
  }, [4, 2]);
}

export const GLOW = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
/* ---------- подписи-спрайты ---------- */
export function label(text, o = {}) {
  const fs = o.fs || 44, pad = 18;
  const c = document.createElement("canvas"); const g = c.getContext("2d");
  g.font = `900 ${fs}px Rubik, Nunito, sans-serif`;
  const lines = String(text).split("\n");
  const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + pad * 2;
  const h = lines.length * fs * 1.15 + pad * 1.3;
  c.width = w; c.height = h;
  g.font = `900 ${fs}px Rubik, Nunito, sans-serif`;
  if (o.bg !== false) { g.fillStyle = o.bg || "rgba(20,10,24,.78)"; g.beginPath(); g.roundRect(0, 0, w, h, Math.min(28, h / 2)); g.fill(); if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = 4; g.stroke(); } }
  g.fillStyle = o.col || "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  lines.forEach((l, i) => g.fillText(l, w / 2, pad * 0.65 + fs * 0.6 + i * fs * 1.15));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: o.depth ?? false, transparent: true }));
  const sc = (o.size || 0.5) / fs;
  sp.scale.set(w * sc, h * sc, 1);
  sp.renderOrder = o.order ?? 10;
  return sp;
}

/* ---------- люди: мультяшный свет + обводка, лица, причёски ---------- */
const SKIN = ["#f4cfb2", "#e8b896", "#cf9670", "#a8714c", "#f8dcc6"];
const cap = (r, l, s = 8) => new THREE.CapsuleGeometry(r, l, 4, s);
const G = {
  leg: cap(0.078, 0.42).translate(0, -0.3, 0),
  shoe: new THREE.SphereGeometry(0.085, 10, 6).scale(1, 0.55, 1.7).translate(0, -0.6, 0.05),
  heel: new THREE.CylinderGeometry(0.015, 0.02, 0.09, 5).translate(0, -0.63, -0.08),
  torso: cap(0.21, 0.3, 10).scale(1, 1, 0.78),
  belly: new THREE.SphereGeometry(0.2, 12, 8).scale(1.05, 0.9, 0.9),
  shirt: new THREE.PlaneGeometry(0.13, 0.26),
  tie: new THREE.ConeGeometry(0.045, 0.24, 4).rotateZ(Math.PI),
  arm: cap(0.055, 0.34).translate(0, -0.22, 0),
  hand: new THREE.SphereGeometry(0.06, 8, 6),
  head: new THREE.SphereGeometry(0.21, 18, 14),
  eyeW: new THREE.SphereGeometry(0.045, 10, 8).scale(1, 1.2, 0.5),
  pupil: new THREE.SphereGeometry(0.026, 8, 6),
  shine: new THREE.SphereGeometry(0.009, 5, 4),
  brow: new THREE.BoxGeometry(0.07, 0.014, 0.02),
  mouth: new THREE.TorusGeometry(0.03, 0.011, 5, 10, Math.PI),
  lips: new THREE.SphereGeometry(0.035, 8, 6).scale(1.3, 0.55, 0.5),
  blush: new THREE.CircleGeometry(0.03, 10),
  nose: new THREE.SphereGeometry(0.022, 6, 5),
  must: new THREE.CapsuleGeometry(0.018, 0.08, 3, 6).rotateZ(Math.PI / 2),
  // волосы: сзади объём, спереди чёлка, лицо открыто
  hairBack: new THREE.SphereGeometry(0.228, 16, 12, Math.PI * 0.5 + Math.PI * 0.33, Math.PI * 1.34, 0, Math.PI * 0.68),
  bangs: new THREE.SphereGeometry(0.232, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.2),
  long: cap(0.17, 0.42, 10).scale(1.15, 1, 0.6).translate(0, -0.32, -0.12),
  bob: new THREE.SphereGeometry(0.25, 14, 10, Math.PI * 0.5 + Math.PI * 0.3, Math.PI * 1.4, Math.PI * 0.25, Math.PI * 0.45),
  bun: new THREE.SphereGeometry(0.11, 10, 8),
  curl: new THREE.SphereGeometry(0.075, 8, 6),
  shortHair: new THREE.SphereGeometry(0.218, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
  capBrim: new THREE.CylinderGeometry(0.27, 0.27, 0.025, 16),
  capTop: new THREE.CylinderGeometry(0.2, 0.22, 0.12, 16),
  topHat: new THREE.CylinderGeometry(0.15, 0.15, 0.32, 16),
  band: new THREE.CylinderGeometry(0.152, 0.152, 0.05, 16),
  scarf: new THREE.TorusGeometry(0.15, 0.05, 6, 14),
  bow: new THREE.SphereGeometry(0.05, 6, 5).scale(1.6, 1, 0.6),
  necklace: new THREE.TorusGeometry(0.11, 0.012, 4, 18),
  bottle: new THREE.CylinderGeometry(0.06, 0.07, 0.3, 10),
  neck: new THREE.CylinderGeometry(0.025, 0.04, 0.12, 8),
  shoulder: new THREE.SphereGeometry(0.07, 8, 6),
};
// платье: силуэт вращением (лиф, талия, юбка-колокол)
function dressGeo(flare = 1) {
  const pts = [[0.001, -0.42], [0.36 * flare, -0.4], [0.33 * flare, -0.25], [0.24, -0.02], [0.15, 0.12], [0.17, 0.28], [0.16, 0.42], [0.12, 0.46], [0.001, 0.46]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 18).scale(1, 1, 0.82);
}
const DRESS = { a: dressGeo(1), b: dressGeo(1.25) };
const OUT = new THREE.MeshBasicMaterial({ color: "#1a0810", side: THREE.BackSide });
OUT.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position + normal * 0.018;"); };
export function outline(obj, skip) {
  const add = [];
  obj.traverse((o) => { if (o.isMesh && !o.userData.noOut && !(o.material && o.material.transparent) && o.geometry && o.geometry.attributes.normal && o !== skip) add.push(o); });
  for (const o of add) { const m = new THREE.Mesh(o.geometry, OUT); m.userData.noOut = true; m.raycast = () => {}; o.add(m); }
  return obj;
}

// kind: "man" | "girl"; o: { coat, hat, hatType: cap|top|sailor|none, skin, dress, hair, style, scarf, must }
export function person(kind, o = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const skinC = o.skin || SKIN[0], skin = mat(skinC);
  const parts = { root, body, legs: [], arms: [], t: Math.random() * 6, kind };
  const girl = kind === "girl";
  const legM = mat(girl ? skinC : o.pants || "#23202a");
  for (const sx of [-0.1, 0.1]) {
    const l = new THREE.Group(); l.position.set(sx, 0.66, 0);
    const lm = new THREE.Mesh(G.leg, legM); lm.castShadow = true; l.add(lm);
    l.add(new THREE.Mesh(G.shoe, mat(girl ? o.dress || "#c00" : "#141016")));
    if (girl) l.add(new THREE.Mesh(G.heel, mat("#141016")));
    body.add(l); parts.legs.push(l);
  }
  if (girl) {
    const dm = mat(o.dress || "#d7263d");
    const d = new THREE.Mesh(o.style === "long" || o.style === "bun" ? DRESS.b : DRESS.a, dm); d.position.y = 0.98; d.castShadow = true; body.add(d);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.025, 5, 18), mat(o.sash || "#ffd34d")); sash.rotation.x = Math.PI / 2; sash.scale.z = 0.82; sash.position.y = 1.1; body.add(sash);
    for (const sx of [-1, 1]) { const sh = new THREE.Mesh(G.shoulder, skin); sh.position.set(sx * 0.15, 1.42, 0); body.add(sh); }
  } else {
    const t = new THREE.Mesh(G.torso, mat(o.coat || "#444")); t.position.y = 1.05; t.castShadow = true; body.add(t);
    if (o.fat) { const b = new THREE.Mesh(G.belly, mat(o.coat || "#444")); b.position.set(0, 1.0, 0.06); body.add(b); }
    const sh = new THREE.Mesh(G.shirt, mat(o.shirt || "#f2ede4")); sh.position.set(0, 1.2, 0.166); sh.userData.noOut = true; body.add(sh);
    if (o.tie !== false) { const ti = new THREE.Mesh(G.tie, mat(o.tieC || o.scarf || "#8a1a2a")); ti.position.set(0, 1.16, 0.172); ti.userData.noOut = true; body.add(ti); }
  }
  const shY = girl ? 1.38 : 1.36;
  for (const sx of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(sx * (girl ? 0.19 : 0.25), shY, 0);
    const am = new THREE.Mesh(G.arm, girl ? skin : mat(o.coat || "#444")); am.castShadow = true; a.add(am);
    const hd = new THREE.Mesh(G.hand, skin); hd.position.y = -0.47; a.add(hd);
    if (girl && o.gloves) { am.material = mat(o.gloves); }
    a.rotation.z = sx * 0.12;
    body.add(a); parts.arms.push(a);
  }
  const head = new THREE.Group(); head.position.y = shY + 0.3; head.scale.setScalar(1.2); body.add(head); parts.head = head;
  const hm = new THREE.Mesh(G.head, skin); hm.castShadow = true; head.add(hm);
  // лицо
  const eyeC = mat(o.eyes || (girl ? "#3a6a8a" : "#3a2a1a"));
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(G.eyeW, mat("#ffffff")); w.position.set(sx * 0.072, 0.02, 0.18); w.userData.noOut = true; head.add(w);
    const p = new THREE.Mesh(G.pupil, eyeC); p.position.set(sx * 0.072, 0.012, 0.2); p.userData.noOut = true; head.add(p);
    const s = new THREE.Mesh(G.shine, mat("#ffffff")); s.position.set(sx * 0.072 + 0.01, 0.03, 0.222); s.userData.noOut = true; head.add(s);
    const b = new THREE.Mesh(G.brow, mat(o.hair || "#2a1a12")); b.position.set(sx * 0.075, 0.095, 0.19); b.rotation.z = sx * (girl ? 0.14 : 0.06); b.userData.noOut = true; head.add(b);
    if (girl) { const bl = new THREE.Mesh(G.blush, new THREE.MeshBasicMaterial({ color: "#ff7a9a", transparent: true, opacity: 0.45 })); bl.position.set(sx * 0.12, -0.04, 0.17); bl.rotation.y = sx * 0.5; head.add(bl); }
  }
  const nose = new THREE.Mesh(G.nose, mat(skinC)); nose.position.set(0, -0.025, 0.205); nose.userData.noOut = true; head.add(nose);
  if (girl) { const lp = new THREE.Mesh(G.lips, mat(o.lips || "#c01030")); lp.position.set(0, -0.09, 0.19); lp.userData.noOut = true; head.add(lp); }
  else { const m = new THREE.Mesh(G.mouth, mat("#5a2a20")); m.rotation.z = Math.PI; m.position.set(0, -0.08, 0.195); m.userData.noOut = true; head.add(m); if (o.must) { const mu = new THREE.Mesh(G.must, mat(o.hair || "#2a1a12")); mu.position.set(0, -0.055, 0.2); mu.userData.noOut = true; head.add(mu); } }
  // волосы
  const hc = mat(o.hair || "#2a1a12");
  if (girl) {
    head.add(new THREE.Mesh(G.hairBack, hc));
    const bg = new THREE.Mesh(G.bangs, hc); bg.rotation.x = 0.28; bg.position.y = 0.01; head.add(bg);
    if (o.style === "long") head.add(new THREE.Mesh(G.long, hc));
    if (o.style === "bob") head.add(new THREE.Mesh(G.bob, hc));
    if (o.style === "bun") { const b = new THREE.Mesh(G.bun, hc); b.position.set(0, 0.2, -0.13); head.add(b); }
    if (o.style === "curls") for (let i = 0; i < 9; i++) { const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5; const c = new THREE.Mesh(G.curl, hc); c.position.set(Math.cos(a) * 0.2, -0.1 + (i % 3) * 0.08, Math.sin(a) * 0.2 - 0.02); head.add(c); }
    const bw = new THREE.Mesh(G.bow, mat(o.bow || o.dress || "#ff6a8a")); bw.position.set(0.14, 0.17, 0.06); bw.rotation.z = 0.5; head.add(bw);
  } else {
    if (o.hatType !== "top") head.add(new THREE.Mesh(G.shortHair, hc));
    if (o.hatType === "top") { const b = new THREE.Mesh(G.capBrim, mat(o.hat || "#111")); b.position.y = 0.15; b.scale.setScalar(0.85); head.add(b); const t = new THREE.Mesh(G.topHat, mat(o.hat || "#111")); t.position.y = 0.31; head.add(t); const bd = new THREE.Mesh(G.band, mat(o.bandC || "#8a1a2a")); bd.position.y = 0.2; head.add(bd); head.add(new THREE.Mesh(G.shortHair, hc)); }
    else if (o.hatType === "sailor") { const t = new THREE.Mesh(G.capTop, mat(o.hat || "#fff")); t.scale.set(1.12, 1, 1.12); t.position.y = 0.18; head.add(t); const b = new THREE.Mesh(G.capBrim, mat("#1a1a2a")); b.scale.set(0.82, 1, 0.82); b.position.y = 0.13; head.add(b); }
    else if (o.hatType !== "none") { const b = new THREE.Mesh(G.capBrim, mat(o.hat || "#333")); b.position.set(0, 0.14, 0.06); b.scale.set(0.95, 1, 1.15); head.add(b); const t = new THREE.Mesh(G.capTop, mat(o.hat || "#333")); t.position.y = 0.2; head.add(t); }
    if (o.scarf) { const s = new THREE.Mesh(G.scarf, mat(o.scarf)); s.rotation.x = Math.PI / 2; s.position.y = shY + 0.05; body.add(s); }
  }
  if (!CLEAN) outline(root);
  return parts;
}

// анимация: speed (0..1+) — бег; pose: "idle" | "lean" | "wave" | "carry"
export function animPerson(p, dt, speed, pose) {
  p.t += dt * (speed > 0.05 ? 9 * Math.min(1.3, 0.6 + speed) : 2);
  const s = Math.min(1, speed);
  const sw = Math.sin(p.t) * 0.75 * s;
  p.legs[0].rotation.x = sw; p.legs[1].rotation.x = -sw;
  p.body.position.y = Math.abs(Math.sin(p.t)) * 0.08 * s + (s < 0.05 ? Math.sin(p.t * 1.3) * 0.008 : 0);
  // лёгкое «пружинение»: при шаге тело чуть сжимается
  p.body.scale.y = 1 - Math.abs(Math.cos(p.t)) * 0.03 * s;
  p.arms[0].rotation.x = pose === "carry" ? -1.25 : -sw * 0.85; p.arms[1].rotation.x = pose === "carry" ? -1.25 : sw * 0.85;
  p.arms[0].rotation.z = -0.12; p.arms[1].rotation.z = 0.12;
  if (pose === "wave") { p.arms[1].rotation.x = -2.7 + Math.sin(p.t * 3) * 0.3; p.arms[1].rotation.z = 0.35; }
  if (pose === "lean") { p.body.rotation.x = -0.06; p.arms[0].rotation.x = 0.2; p.arms[0].rotation.z = -0.9; p.arms[1].rotation.z = 0.3; p.arms[1].rotation.x = -0.4; p.legs[1].rotation.x = -0.35; p.body.rotation.z = Math.sin(p.t * 0.7) * 0.05; p.head.rotation.z = Math.sin(p.t * 0.6) * 0.1; }
  else { p.body.rotation.x = s * 0.12; p.body.rotation.z = 0; p.head.rotation.z = 0; }
  p.head.rotation.y = s < 0.05 ? Math.sin(p.t * 0.5) * 0.25 : 0;
  if (p.kind === "girl" && s < 0.05 && pose !== "lean") p.body.rotation.y = Math.sin(p.t * 0.9) * 0.12;
  else p.body.rotation.y = 0;
}

export function bottle() {
  const g = new THREE.Group(); g.userData.isBottle = 1;
  const b = new THREE.Mesh(G.bottle, mat("#1f5a2a", { std: true, r: 0.2 })); g.add(b);
  const n = new THREE.Mesh(G.neck, mat("#d9a93a")); n.position.y = 0.2; g.add(n);
  return g;
}

// кольцо-площадка на земле с заполнением (для покупок и зон)
export function ring(r, col, o = {}) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o.op ?? 0.85, depthWrite: false }));
  base.rotation.x = -Math.PI / 2; g.add(base);
  const fillG = new THREE.CircleGeometry(r * 0.8, 40);
  const fill = new THREE.Mesh(fillG, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, depthWrite: false }));
  fill.rotation.x = -Math.PI / 2; fill.position.y = 0.005; g.add(fill);
  const prog = new THREE.Mesh(new THREE.RingGeometry(r * 0.5, r * 0.8, 40, 1, Math.PI / 2, 0.001), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.8, depthWrite: false }));
  prog.rotation.x = -Math.PI / 2; prog.position.y = 0.01; g.add(prog);
  g.userData = { r, prog, base, fill };
  g.setProg = (f) => {
    f = Math.max(0, Math.min(1, f));
    if (Math.abs((g.userData.lastF ?? -1) - f) < 0.01) return;
    g.userData.lastF = f;
    prog.geometry.dispose();
    prog.geometry = new THREE.RingGeometry(r * 0.5, r * 0.8, 40, 1, Math.PI / 2, -Math.max(0.001, f * Math.PI * 2));
  };
  return g;
}

// стопка монет
const coinG = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 10);
export function coinMesh() { const m = new THREE.Mesh(coinG, mat("#ffc83a", { std: true, m: 0.7, r: 0.35, e: "#5a3a00", ei: 0.4 })); m.castShadow = true; return m; }

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; }
