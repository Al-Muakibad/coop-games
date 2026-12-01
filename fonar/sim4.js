// «Красный фонарь» v8 — логика мира (без графики). Как «Промысел»: всё на своих местах, покупки на площадках.
// Глубина: районы (5), многоуровневый гардероб и персонал, уровни номеров и помощников, девушки растут, задания дня.
// Считает только хозяин; гости получают снимок (snapshot → unpack) и сами двигают только себя.
import { STATIONS, GUESTS, DISTRICTS, HELPERS, RUNNER_OF, WARD, CREW, ROOM_LV, HELPER_LV, GIRL_XP, girlsOf, sceneId, DAILY } from "./data4.js?v=11";
import { cityInit, addHouse, cityStep, cityOp, cityPack, cityInc, cityOffline } from "./city.js?v=11";

export const CUST = [1, 1.6, 2.1, 2.6];        // поток гостей от числа игроков
export const COSTM = [1, 1.2, 1.35, 1.5];       // цены от числа игроков
export const SLOT = 3.8, ROOM_Z = -2.7, FRONT_Z = 0.75, ZONE_R = 1.15, ZONE_DX = 0.25, PAD_R = 0.95;
export const QUEUE = { x: 0, z: 6.0, r: 1.35, zx: 1.0 };
export const DOOR = { x: 0, z: 9.4 };
// улица: тут ходят прохожие; встань рядом — и зазывай. Зона-подсказка на тротуаре у входа
export const STREET = { z: 12.6, zone: { x: 0, z: 11.4, r: 2.2 }, lure: 2.6 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hyp = Math.hypot;
const rnd = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

/* ---------- раскладка района ---------- */
const LCACHE = {};
export function layout(d) {
  if (LCACHE[d]) return LCACHE[d];
  const D = DISTRICTS[d];
  const slots = [...D.left.map((k) => ({ k })), ...Array.from({ length: D.rooms }, () => ({ k: "room" })), ...D.right.map((k) => ({ k }))];
  const n = slots.length; slots.forEach((s, i) => (s.x = (i - (n - 1) / 2) * SLOT));
  const roomX = slots.filter((s) => s.k === "room").map((s) => s.x).sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);   // открываются от центра к краям
  const st = {}; for (const s of slots) if (s.k !== "room") st[s.k] = { x: s.x, zone: { x: s.x, z: 1.0, r: 1.1 } };
  const half = (n * SLOT) / 2;
  const L = { d, D, slots, roomX, st, x0: -half + 0.6, x1: half - 0.6, half,
    ward: Object.keys(WARD).map((k, i) => (WARD[k].street ? { k, x: -3.8, z: 11.2 } : { k, x: -2.6 - 2.3 * i, z: 4.8 })),
    crew: Object.keys(CREW).map((k, i) => ({ k, x: 5.2 + 2.3 * i, z: 4.8 })),
    adv: { x: 3.4, z: 7.6 }, light: { x: -8.6, z: 7.3 },
  };
  LCACHE[d] = L; return L;
}
// дом помощника (там же площадка его повышения)
export function homeOf(L, k, n) {
  if (k === "maid") return { x: L.st.laundry.x + 0.2 + 2.2 * n, z: 3.2 };
  if (k === "door") return { x: -3.4 - 2.2 * n, z: 6.7 };
  if (k === "coll") return { x: 9.9 + 2.2 * n, z: 4.8 };
  const it = HELPERS[k].it, sk = Object.keys(STATIONS).find((s) => STATIONS[s].it === it);
  return { x: L.st[sk].x + 2.2 * n * (L.st[sk].x < 0 ? 1 : -1), z: 3.2 };
}

/* ---------- шаги развития района ---------- */
const SCACHE = {};
export function stepsOf(d) {
  if (SCACHE[d]) return SCACHE[d];
  const D = DISTRICTS[d], L = layout(d), extra = [...D.left, ...D.right].filter((k) => k !== "laundry");
  const rooms = Array.from({ length: D.rooms - 1 }, (_, i) => ({ k: "room", i: i + 1 }));
  const st = extra.map((k) => ({ k: "station", s: k })), run = extra.map((k) => ({ k: "hire", h: RUNNER_OF[STATIONS[k].it] }));
  const seq = [];
  const take = (a) => a.length && seq.push(a.shift());
  take(rooms); seq.push({ k: "hire", h: "maid" }); take(rooms); take(st); seq.push({ k: "adv" }); seq.push({ k: "hire", h: "door" }); take(run); take(rooms); seq.push({ k: "hire", h: "coll" });
  while (st.length || rooms.length || run.length) { take(st); take(run); take(rooms); if (seq.length >= 12 && !seq.some((s, i) => s.h === "maid" && i > 3)) seq.push({ k: "hire", h: "maid" }); if (seq.length >= 15 && seq.filter((s) => s.k === "adv").length < 2) seq.push({ k: "adv" }); }
  if (!seq.some((s, i) => s.h === "maid" && i > 3)) seq.push({ k: "hire", h: "maid" });
  if (seq.filter((s) => s.k === "adv").length < 2) seq.push({ k: "adv" });
  seq.push({ k: "hire", h: "door" });
  seq.push({ k: "light" });
  const cnt = {};
  const out = seq.map((s, idx) => {
    const o = { ...s, idx, cost: Math.round(((idx === seq.length - 1 ? 2.2 : 1) * 35 * Math.pow(1.25, idx) * D.mult) / 5) * 5 };
    if (s.k === "room") { o.id = "room" + s.i; o.ic = "🛏"; o.n = "Номер"; o.x = L.roomX[s.i] + ZONE_DX; o.z = FRONT_Z; }
    if (s.k === "station") { o.id = "st_" + s.s; o.ic = STATIONS[s.s].ic; o.n = STATIONS[s.s].n; o.x = L.st[s.s].zone.x; o.z = L.st[s.s].zone.z; }
    if (s.k === "hire") { const n = (cnt[s.h] = (cnt[s.h] || 0) + 1) - 1; o.id = "h_" + s.h + n; o.n = HELPERS[s.h].n; o.ic = HELPERS[s.h].ic; o.hn = n; Object.assign(o, homeOf(L, s.h, n)); }
    if (s.k === "adv") { const n = (cnt.adv = (cnt.adv || 0) + 1); o.id = "adv" + n; o.ic = "📣"; o.n = "Реклама"; Object.assign(o, L.adv); }
    if (s.k === "light") { o.id = "light"; o.ic = "🏮"; o.n = "Красный фонарь"; Object.assign(o, L.light); }
    return o;
  });
  SCACHE[d] = out; return out;
}
export const roomCost = (d, i) => (i === 0 ? Math.round((35 * DISTRICTS[d].mult) / 5) * 5 : stepsOf(d).find((s) => s.id === "room" + i).cost);
export const wardMax = (k, d) => WARD[k].max + WARD[k].ext * d;
export const crewMax = (k, d) => CREW[k].max + CREW[k].ext * d;
const lvCost = (u, lv) => Math.round((u.base * Math.pow(u.mult, lv)) / 5) * 5;
export const nP = (W) => clamp(W.n || Object.keys(W.P).length || 1, 1, 4);
export const perksOf = (W) => (W.city ? W.city.perks || W.city.p : null) || { fame: 0, credit: 0, start: 0, staff: 0 };
const cm = (W) => COSTM[nP(W) - 1] * (1 - 0.04 * perksOf(W).credit);
const r5 = (v) => Math.round(v / 5) * 5;

// все площадки, что сейчас видны (одинаково у хозяина и гостя)
export function padsOf(W) {
  const L = layout(W.d), out = [];
  let shown = 0;
  for (const s of stepsOf(W.d)) { if (W.got[s.id]) continue; out.push({ key: s.id, kind: "step", s, x: s.x, z: s.z, cost: r5(s.cost * cm(W)), ic: s.ic, n: s.n }); if (++shown >= 2) break; }
  for (const w of L.ward) { const lv = W.ward[w.k] || 0, mx = wardMax(w.k, W.d); if (lv >= mx) continue; out.push({ key: "w_" + w.k, kind: "ward", u: w.k, x: w.x, z: w.z, cost: r5(lvCost(WARD[w.k], lv) * cm(W)), ic: WARD[w.k].ic, n: WARD[w.k].n, lv, mx }); }
  if (W.H.length) for (const c of L.crew) { const lv = W.crew[c.k], mx = crewMax(c.k, W.d); if (lv >= mx) continue; out.push({ key: "c_" + c.k, kind: "crew", u: c.k, x: c.x, z: c.z, cost: r5(lvCost(CREW[c.k], lv) * cm(W)), ic: CREW[c.k].ic, n: CREW[c.k].n, lv, mx }); }
  W.rooms.forEach((r) => { if (!r.open || r.lvl >= ROOM_LV.max) return; out.push({ key: "r_" + r.i, kind: "room", i: r.i, x: L.roomX[r.i] - 0.85, z: -0.95, cost: r5(roomCost(W.d, r.i) * ROOM_LV.k[r.lvl - 1] * cm(W)), ic: "🎀", n: "Ремонт", lv: r.lvl, mx: ROOM_LV.max }); });
  W.H.forEach((h) => { if (h.lv >= HELPER_LV.max) return; const s = stepsOf(W.d).find((q) => q.id === h.sid); const base = s ? s.cost : 100; out.push({ key: "hl_" + h.id, kind: "helper", hid: h.id, x: h.hx, z: h.hz, cost: r5(base * HELPER_LV.base * Math.pow(HELPER_LV.mult, h.lv - 1) * cm(W)), ic: HELPERS[h.k].ic, n: HELPERS[h.k].n, lv: h.lv, mx: HELPER_LV.max }); });
  return out;
}

/* ---------- новая игра / район ---------- */
export function newGame(seed = (Math.random() * 1e9) | 0) {
  const G = { seed, R: rnd(seed), t: 0, d: 0, money: 0, earned: 0, served: 0, lost: 0, got: {}, paid: {}, ward: {}, crew: {}, done: false, album: {}, daily: null, P: {}, C: [], H: [], nid: 1, spawnT: 1.5, specT: 50, ev: [], evId: 0, total: 0 };
  for (const k in WARD) G.ward[k] = 0; for (const k in CREW) G.crew[k] = 0;
  setupDistrict(G, 0);
  return G;
}
function setupDistrict(G, d) {
  const L = layout(d), girls = girlsOf(d);
  Object.assign(G, { d, got: {}, paid: {}, done: false, C: [], H: [], walk: [], walkT: 0, crowdT: 40, earned: 0, served: 0, lost: 0, spawnT: 1.5, specT: 50 });
  G.rooms = L.roomX.map((x, i) => ({ i, open: i === 0, st: "idle", t: 0, dur: 0, cl: null, cash: 0, has: "", lvl: 1, xp: 0, girl: girls[i].id, resv: null }));
  G.st = {}; for (const k in L.st) G.st[k] = { stock: k === "laundry" ? 3 : 0, t: 0, open: k === "laundry" };
  for (const p of Object.values(G.P)) { p.x = -0.8 + p.c * 0.6; p.z = 4.6; p.stack = []; p.lead = []; }
}
export function nextDistrict(G) { if (G.d >= DISTRICTS.length - 1) return false; setupDistrict(G, G.d + 1); G.money = Math.round(perksOf(G).start * 3 * 60 * cityInc(G.city)); ev(G, "district", { d: G.d }); return true; }
export { cityOp, cityOffline, cityInit, addHouse };
export const __t = 1;
export function ev(G, k, o = {}) { G.ev.push({ i: ++G.evId, k, ...o }); if (G.ev.length > 40) G.ev.splice(0, G.ev.length - 40); }
export function addPlayer(G, id, name) {
  if (G.P[id]) { G.P[id].name = name || G.P[id].name; return G.P[id]; }
  const used = Object.values(G.P).map((p) => p.c); let c = 0; while (used.includes(c)) c++;
  G.P[id] = { id, name: (name || "Игрок").slice(0, 14), c: c % 4, x: -0.8 + c * 0.6, z: 4.6, yaw: Math.PI, stack: [], lead: [], act: 0, mv: 0 };
  G.n = Object.keys(G.P).length;
  ev(G, "toast", { m: `${G.P[id].name} в банде` });
  return G.P[id];
}
export function removePlayer(G, id) {
  const p = G.P[id]; if (!p) return;
  for (const cid of p.lead) { const c = G.C.find((c) => c.id === cid); if (c) { c.st = "wait"; c.leader = null; } }
  delete G.P[id]; G.n = Object.keys(G.P).length; ev(G, "toast", { m: `${p.name} ушёл` });
}

/* ---------- задания дня ---------- */
export function dayKey() { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
export function ensureDaily(G) {
  const k = dayKey(); if (G.daily && G.daily.k === k) return;
  let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = rnd(h + 7), pool = DAILY.slice(), tier = Math.min(2, G.d);
  const tasks = []; while (tasks.length < 3) { const t = pool.splice(Math.floor(r() * pool.length), 1)[0]; tasks.push({ id: t.id, goal: t.goal[tier], prog: 0, done: false }); }
  G.daily = { k, tasks };
}
export const dailyReward = (d) => r5(250 * DISTRICTS[d].mult * (1 + Math.min(2, d) * 0.5));
function daily(G, id, v = 1) {
  if (!G.daily) return;
  for (const t of G.daily.tasks) if (t.id === id && !t.done) {
    t.prog += id === "earn" ? v / DISTRICTS[G.d].mult : v;
    if (t.prog >= t.goal) { t.done = true; t.prog = t.goal; const rw = dailyReward(G.d); G.money += rw; ev(G, "daily", { id, rw }); }
  }
}

/* ---------- столкновения: в открытый номер можно зайти на пару шагов (там площадка ремонта) ---------- */
export function collide(W, o) {
  const L = layout(W.d);
  o.x = clamp(o.x, L.x0, L.x1); o.z = clamp(o.z, -1.5, 13.4);
  // стена с дверью на z≈9.25: пройти можно только в дверной проём
  if (o.z > 8.3 && o.z < 10.2 && Math.abs(o.x) > 1.15) o.z = o.pz != null && o.pz >= 10.2 ? 10.2 : 8.3;
  o.pz = o.z;
  if (o.z < -0.35) { const r = W.rooms.find((r) => r.open && Math.abs(o.x - L.roomX[r.i]) < 1.25); if (!r) o.z = -0.35; }
}

/* ---------- покупки ---------- */
function buyPad(G, pd) {
  delete G.paid[pd.key]; daily(G, "upg");
  const L = layout(G.d);
  if (pd.kind === "step") {
    const s = pd.s; G.got[s.id] = 1;
    if (s.k === "room") G.rooms[s.i].open = true;
    if (s.k === "station") { G.st[s.s].open = true; G.st[s.s].stock = 2; }
    if (s.k === "hire") { const hm = homeOf(L, s.h, s.hn); G.H.push({ id: G.nid++, k: s.h, it: HELPERS[s.h].it || null, sid: s.id, hx: hm.x, hz: hm.z, x: hm.x, z: hm.z, yaw: 0, stack: [], lead: [], act: 0, tg: null, mv: 0, lv: 1 + perksOf(G).staff }); }
    if (s.k === "light") { G.done = true; const first = !G.city || !G.city.houses.length; addHouse(G, G.d); ev(G, "done", { d: G.d, first }); }
  }
  if (pd.kind === "ward") G.ward[pd.u] = (G.ward[pd.u] || 0) + 1;
  if (pd.kind === "crew") G.crew[pd.u]++;
  if (pd.kind === "room") G.rooms[pd.i].lvl++;
  if (pd.kind === "helper") { const h = G.H.find((q) => q.id === pd.hid); if (h) h.lv++; }
  ev(G, "buy", { key: pd.key, kind: pd.kind, x: pd.x, z: pd.z, n: pd.n, ic: pd.ic, lv: pd.lv != null ? pd.lv + 1 : null, sid: pd.s ? pd.s.id : null });
}
const advLv = (G) => (G.got.adv1 ? 1 : 0) + (G.got.adv2 ? 1 : 0);
export const capOf = (W) => 3 + W.ward.bag;
export const leadOf = (W) => 2 + W.ward.charm;
export const speedOf = (W) => 5 * (1 + 0.075 * W.ward.shoes);
export const reachOf = (W) => 0.55 * W.ward.reach;
export const lureOf = (W) => STREET.lure + 0.8 * (W.ward.voice || 0);
export const helperCap = (W, h) => 2 + W.crew.crewCap + (h.lv - 1);
const helperSpd = (G, h) => 3.4 * (1 + 0.08 * G.crew.crewSpd + 0.1 * (h.lv - 1));
export const girlLv = (xp) => { let l = 1; for (let i = 1; i < GIRL_XP.length; i++) if (xp >= GIRL_XP[i]) l = i + 1; return l; };

/* ---------- шаг ---------- */
export function step(G, dt, inputs) {
  G.t += dt; ensureDaily(G);
  if (G.city) { cityStep(G, dt, ev); G.city.lastT = Date.now(); }
  const M = DISTRICTS[G.d].mult;
  for (const p of Object.values(G.P)) {
    const inp = inputs[p.id]; if (!inp || inp.x == null) continue;
    p.mv = hyp(inp.x - p.x, inp.z - p.z) / Math.max(dt, 0.001); p.x = inp.x; p.z = inp.z; p.yaw = inp.yaw;
  }
  for (const k in G.st) { const s = G.st[k], S = STATIONS[k]; if (!s.open || s.stock >= S.max) continue; s.t += dt; if (s.t >= S.t) { s.t = 0; s.stock++; } }
  G.spawnT -= dt;
  if (G.spawnT <= 0) { G.spawnT = ((5.4 / (1 + 0.35 * advLv(G))) / CUST[nP(G) - 1]) * (0.8 + G.R() * 0.4); spawn(G); }
  G.specT -= dt;
  if (G.specT <= 0) { G.specT = 70 + G.R() * 40; const open = G.rooms.filter((r) => r.open); if (open.length >= 2 && !G.C.some((c) => c.type === "special" && c.st !== "leave")) { const r = open[Math.floor(G.R() * open.length)]; spawn(G, "special", r.i); } }
  for (const pd of padsOf(G)) {
    const on = Object.values(G.P).some((p) => hyp(p.x - pd.x, p.z - pd.z) < PAD_R && p.mv < 0.8);
    if (!on || G.money <= 0) continue;
    const rate = Math.max(30 * M, pd.cost * 0.7) * dt, v = Math.min(rate, G.money, pd.cost - (G.paid[pd.key] || 0));
    G.money -= v; G.paid[pd.key] = (G.paid[pd.key] || 0) + v;
    if (G.paid[pd.key] >= pd.cost - 0.01) buyPad(G, pd);
  }
  for (const p of Object.values(G.P)) agent(G, p, dt, true);
  for (const h of G.H) { helperAI(G, h, dt); agent(G, h, dt, false); }
  for (const r of G.rooms) stepRoom(G, r, dt);
  for (const c of G.C) stepClient(G, c, dt);
  stepStreet(G, dt);
  G.C = G.C.filter((c) => c.st !== "gone");
  let qi = 0; for (const c of G.C) if (c.st === "wait" || c.st === "arrive") { c.tx = QUEUE.zx + 1.8 + 0.62 * (qi % 7); c.tz = QUEUE.z + (qi >= 7 ? 0.7 : 0); qi++; }
}
const hasStation = (G, it) => Object.keys(G.st).some((k) => G.st[k].open && STATIONS[k].it === it);
function spawn(G, force, wr) {
  if (!force && G.C.filter((c) => c.st === "wait" || c.st === "arrive").length >= 8) return;
  let type = force || ["sailor", "student", "rich"][Math.floor(G.R() * 3)];
  if (!force) { const sp = DISTRICTS[G.d].guests.filter((g) => [...GUESTS[g].req].every((it) => hasStation(G, it))); if (sp.length && G.R() < 0.2 + 0.04 * sp.length) type = sp[Math.floor(G.R() * sp.length)]; }
  G.C.push({ id: G.nid++, type, wr: wr ?? -1, x: DOOR.x + (G.R() - 0.5), z: DOOR.z + 2, st: "arrive", tx: QUEUE.x, tz: QUEUE.z, pat: type === "special" ? 70 : 45, leader: null, room: null, mood: 0, yaw: Math.PI, mv: 0 });
  if (type === "special") ev(G, "special", { r: wr });
}
// прохожие: идут по улице мимо; рядом с игроком «загораются» и заходят. Иногда идёт толпа
function walkerType(G) { let type = ["sailor", "student", "rich"][Math.floor(G.R() * 3)]; const sp = DISTRICTS[G.d].guests.filter((g) => [...GUESTS[g].req].every((it) => hasStation(G, it))); if (sp.length && G.R() < 0.25) type = sp[Math.floor(G.R() * sp.length)]; return type; }
function stepStreet(G, dt) {
  const L = layout(G.d), edge = L.half + 6;
  if (!G.walk) G.walk = [];
  if (!(G.walkT > -1)) G.walkT = 0; if (!(G.crowdT > -1)) G.crowdT = 30;   // старые сохранения: таймеров не было
  G.walkT -= dt; G.crowdT -= dt;
  const add = (type, x, dir) => G.walk.push({ id: G.nid++, type, x, z: STREET.z + (G.R() - 0.5) * 0.9, dir, sp: 1.5 + G.R() * 0.6, lure: 0 });
  if (G.walkT <= 0 && G.walk.length < 14) { G.walkT = (0.7 + G.R() * 0.8) / Math.sqrt(CUST[nP(G) - 1]); const dir = G.R() < 0.5 ? 1 : -1; add(walkerType(G), -dir * edge, dir); }
  if (G.crowdT <= 0) { G.crowdT = 45 + G.R() * 40; const dir = G.R() < 0.5 ? 1 : -1, t = G.R() < 0.5 ? "sailor" : "student"; for (let i = 0; i < 5; i++) add(t, -dir * (edge + i * 0.9), dir); ev(G, "crowd", { t }); }
  const queueN = G.C.filter((c) => c.st === "wait" || c.st === "arrive" || c.st === "door").length, full = queueN >= 10;
  const ps = Object.values(G.P).filter((p) => p.z > 10.2);
  for (const p of ps) p.shoutT = Math.max(0, (p.shoutT || 0) - dt);
  for (const w of G.walk) {
    // крик «Эй, загляни!» (кнопка) — на секунду дальше и втрое быстрее
    const by = !full && ps.find((p) => hyp(p.x - w.x, p.z - w.z) < lureOf(G) + (p.shoutT > 0 ? 2 : 0));
    if (by) w.lure += dt * (0.9 + 0.3 * (G.ward.voice || 0)) * (by.shoutT > 0 ? 3 : 1); else { w.lure = Math.max(0, w.lure - dt * 0.8); w.x += w.dir * w.sp * dt; }
    if (w.lure >= 1) { w.gone = true; G.C.push({ id: w.id, type: w.type, wr: -1, x: w.x, z: w.z, st: "door", tx: DOOR.x, tz: DOOR.z + 1, pat: 45, leader: null, room: null, mood: 0, yaw: 0, mv: 0, lured: 1 }); daily(G, "lure"); ev(G, "lured", { x: w.x, z: w.z }); }
    if (Math.abs(w.x) > edge + 5) w.gone = true;
  }
  G.walk = G.walk.filter((w) => !w.gone);
}
function lostOne(G, c) { G.lost++; c.st = "leave"; c.mood = -1; c.leader = null; ev(G, "lost", { x: c.x, z: c.z }); }
function stepClient(G, c, dt) {
  const L = layout(G.d);
  let tx = c.tx, tz = c.tz, sp = 2.8;
  if (c.st === "wait") { c.pat -= dt; if (c.pat <= 0) lostOne(G, c); }
  if (c.st === "door") { tx = DOOR.x; tz = DOOR.z + 1; sp = 3.4; }
  if (c.st === "follow") {
    const Ld = G.P[c.leader] || G.H.find((h) => h.id === c.leader); if (!Ld) { c.st = "wait"; c.leader = null; return; }
    const k = Ld.lead.indexOf(c.id); tx = Ld.x - Math.sin(Ld.yaw) * (0.8 + 0.65 * k); tz = Ld.z - Math.cos(Ld.yaw) * (0.8 + 0.65 * k); sp = 6.5;
  }
  if (c.st === "toRoom") { tx = L.roomX[c.room]; tz = ROOM_Z + 0.6; sp = 3; }
  if (c.st === "leave") { tx = DOOR.x + ((c.id % 3) - 1) * 0.5; tz = DOOR.z + 3; sp = 3; }
  if (c.st === "busy") return;
  const dx = tx - c.x, dz = tz - c.z, d = hyp(dx, dz), st = Math.min(d, sp * dt);
  if (d > 0.02) { c.x += (dx / d) * st; c.z += (dz / d) * st; if (d > 0.1) c.yaw = Math.atan2(dx, dz); }
  c.mv = d > 0.08 ? sp : 0;
  if (c.st === "arrive" && d < 0.1) c.st = "wait";
  if (c.st === "door" && d < 0.3) { c.st = "arrive"; c.tx = QUEUE.x; c.tz = QUEUE.z; }
  if (c.st === "toRoom" && d < 0.15) { const r = G.rooms[c.room]; r.st = "busy"; r.t = 0; r.dur = 5.2 * (1 - 0.08 * (r.lvl - 1)) * (GUESTS[c.type].req ? 1.25 : 1); r.cl = c.id; r.resv = null; c.st = "busy"; }
  if (c.st === "leave" && d < 0.3) c.st = "gone";
}
function stepRoom(G, r, dt) {
  if (r.st !== "busy") return;
  r.t += dt;
  if (r.t < r.dur) return;
  const c = G.C.find((k) => k.id === r.cl), gt = GUESTS[c ? c.type : "sailor"], glv = girlLv(r.xp);
  r.st = "dirty"; r.cl = null;
  for (const it of gt.req) r.has = r.has.replace(it, "");
  const pay = Math.round(14 * DISTRICTS[G.d].mult * (1 + 0.25 * (r.lvl - 1)) * (1 + 0.12 * (glv - 1)) * gt.k * (1 + 0.1 * perksOf(G).fame) * (c && c.lured ? 1.2 : 1));
  r.cash += pay; G.earned += pay; G.total += pay; G.served++;
  daily(G, "serve"); daily(G, "earn", pay); if (gt.req) daily(G, "req"); if (c && c.type === "special") daily(G, "special");
  r.xp += c && c.type === "special" ? 3 : 1; const after = girlLv(r.xp);
  if (after > glv) { const g = girlsOf(G.d)[r.i]; G.album[sceneId(g, after)] = 1; ev(G, "glv", { i: r.i, lv: after, girl: g.id }); }
  if (c) { c.st = "leave"; c.mood = 2; c.x = layout(G.d).roomX[r.i] + 0.5; c.z = FRONT_Z; }
  ev(G, "pay", { i: r.i, v: pay, big: !!gt.req || (c && c.type === "special") });
}
// крик на улице: от игрока (кнопка «📣 Эй, загляни!»)
export function shout(G, pid) { const p = G.P[pid]; if (!p || p.z <= 10.2 || (p.shoutCd || 0) > G.t) return false; p.shoutT = 1.1; p.shoutCd = G.t + 0.9; ev(G, "shout", { pid, x: p.x, z: p.z }); return true; }
export function fits(r, c) { if (c.type === "special") return c.wr === r.i; return [...GUESTS[c.type].req].every((it) => r.has.includes(it)); }
function needText(G, r, c) {
  if (c.type === "special") return `⭐ Особый гость ждёт ${girlsOf(G.d)[c.wr].n} — веди в её номер`;
  const miss = [...GUESTS[c.type].req].filter((it) => !r.has.includes(it)).map((it) => STATIONS[Object.keys(STATIONS).find((k) => STATIONS[k].it === it)]);
  return `${GUESTS[c.type].ic} ${GUESTS[c.type].n} зайдёт, только если в номере есть: ${miss.map((s) => s.ic + " " + s.itN).join(", ")}`;
}
// агент (игрок или помощник) в зоне — всё происходит само, по одной вещи раз в 0.12 с
function agent(G, a, dt, isPlayer) {
  a.act -= dt; if (a.act > 0) return;
  const L = layout(G.d), reach = isPlayer ? reachOf(G) : 0;
  const cap = isPlayer ? capOf(G) : a.k === "maid" || a.it ? helperCap(G, a) : 0;
  const lc = isPlayer ? leadOf(G) : a.k === "door" ? 1 + Math.floor((a.lv - 1) / 2) : 0;
  if (lc && hyp(a.x - QUEUE.zx, a.z - QUEUE.z) < QUEUE.r + reach && a.lead.length < lc) {
    const c = G.C.find((c) => c.st === "wait"); if (c) { c.st = "follow"; c.leader = a.id; a.lead.push(c.id); a.act = 0.25; if (isPlayer) ev(G, "sfx", { s: "pick", to: a.id }); return; }
  }
  if (cap && a.stack.length < cap) for (const k in G.st) {
    const s = G.st[k], it = STATIONS[k].it; if (!s.open || s.stock <= 0) continue;
    if (!isPlayer && !(a.k === "maid" ? it === "l" : a.it === it)) continue;
    const z = L.st[k].zone; if (hyp(a.x - z.x, a.z - z.z) > z.r + reach) continue;
    // не набираем лишнего: шампанского, ужинов и т. п. — не больше, чем номеров, где их нет
    if (it !== "l") { const need = G.rooms.filter((r) => r.open && r.st !== "dirty" && !r.has.includes(it)).length; if (a.stack.filter((x) => x === it).length >= need) continue; }
    s.stock--; a.stack.push(it); a.act = 0.12; if (isPlayer) ev(G, "sfx", { s: "pick", to: a.id }); return;
  }
  for (const r of G.rooms) {
    if (!r.open) continue;
    const dd = hyp(a.x - L.roomX[r.i] - ZONE_DX, a.z - FRONT_Z);
    if (r.cash > 0 && (isPlayer || a.k === "coll") && dd < ZONE_R + reach) { const v = r.cash; r.cash = 0; G.money += v; a.act = 0.15; ev(G, "cash", { i: r.i, v, to2: a.id }); return; }
    if (dd > ZONE_R + reach * 0.5) continue;
    if (r.st === "dirty" && a.stack.includes("l")) { a.stack.splice(a.stack.lastIndexOf("l"), 1); r.st = "idle"; a.act = 0.15; daily(G, "clean"); ev(G, "clean", { i: r.i }); return; }
    if (r.st !== "dirty") for (const it of "bdfs") if (!r.has.includes(it) && a.stack.includes(it)) { a.stack.splice(a.stack.lastIndexOf(it), 1); r.has += it; a.act = 0.15; ev(G, "put", { i: r.i, it }); return; }
    if (r.st === "idle" && !r.resv && a.lead.length) {
      const cid = a.lead.find((id) => { const c = G.C.find((k) => k.id === id); return c && fits(r, c); });
      if (cid != null) { a.lead.splice(a.lead.indexOf(cid), 1); const c = G.C.find((k) => k.id === cid); c.st = "toRoom"; c.room = r.i; c.leader = null; r.resv = c.id; r.st = "resv"; a.act = 0.2; ev(G, "sfx", { s: "ok" }); return; }
      if (isPlayer && (!r.warnT || G.t > r.warnT)) { r.warnT = G.t + 3; const c = G.C.find((k) => k.id === a.lead[0]); if (c) ev(G, "toast", { to: a.id, m: needText(G, r, c) }); }
    }
  }
}
function helperAI(G, h, dt) {
  const L = layout(G.d), rooms = G.rooms.filter((r) => r.open);
  const near = (x, z) => hyp(h.x - x, h.z - z);
  const best = (arr) => arr.slice().sort((a, b) => near(L.roomX[a.i], FRONT_Z) - near(L.roomX[b.i], FRONT_Z))[0];
  const claimed = (r) => G.H.some((o) => o !== h && o.k === h.k && o.tg && o.tg.r === r.i);
  const rz = (r) => ({ x: L.roomX[r.i] + ZONE_DX, z: FRONT_Z, r: r.i });
  let tg = { x: h.hx, z: h.hz };
  if (h.k === "maid") { const dirty = rooms.filter((r) => r.st === "dirty" && !claimed(r)); if (h.stack.length && dirty.length) tg = rz(best(dirty)); else if (h.stack.length < helperCap(G, h)) tg = { ...L.st.laundry.zone }; }
  if (h.it) {
    const sk = Object.keys(STATIONS).find((k) => STATIONS[k].it === h.it); const need = rooms.filter((r) => !r.has.includes(h.it) && r.st !== "dirty" && !claimed(r));
    if (h.stack.length && need.length) tg = rz(best(need)); else if (G.st[sk] && G.st[sk].open && h.stack.length < helperCap(G, h)) tg = { ...L.st[sk].zone };
  }
  if (h.k === "door") {
    const free = rooms.filter((r) => r.st === "idle" && !r.resv && !claimed(r));
    if (h.lead.length) {
      const c = G.C.find((k) => k.id === h.lead[0]); const r = best(free.filter((r) => !c || fits(r, c)));
      if (r) tg = rz(r); else if (c && !rooms.some((r) => fits(r, c))) { h.lead = []; c.st = "wait"; c.leader = null; }
    } else if (free.length && G.C.some((c) => c.st === "wait")) tg = { x: QUEUE.zx, z: QUEUE.z - 0.3 };
  }
  if (h.k === "coll") { const cash = rooms.filter((r) => r.cash > 0 && !claimed(r)); if (cash.length) tg = rz(best(cash)); }
  h.tg = tg;
  const dx = tg.x - h.x, dz = tg.z - h.z, d = hyp(dx, dz), sp = helperSpd(G, h);
  if (d > 0.1) { const s = Math.min(d, sp * dt); h.x += (dx / d) * s; h.z += (dz / d) * s; h.yaw = Math.atan2(dx, dz); h.mv = sp; } else h.mv = 0;
}

/* ---------- снимок для гостей ---------- */
const r2 = (v) => Math.round(v * 100) / 100;
export const CT = Object.keys(GUESTS), CS = ["arrive", "wait", "follow", "toRoom", "busy", "leave", "gone", "door"], RS = ["idle", "resv", "busy", "dirty"], HK = Object.keys(HELPERS);
export function snapshot(G) {
  return {
    t: r2(G.t), d: G.d, m: Math.floor(G.money), e: G.earned, sv: G.served, lo: G.lost, tt: G.total, g: stepsOf(G.d).map((s) => (G.got[s.id] ? 1 : 0)).join(""), pd: Object.fromEntries(Object.entries(G.paid).map(([k, v]) => [k, Math.round(v)])),
    w: G.ward, cr: G.crew, dn: G.done ? 1 : 0, S: Object.fromEntries(Object.entries(G.st).map(([k, s]) => [k, s.open ? s.stock : -1])),
    R: G.rooms.map((r) => [r.open ? 1 : 0, RS.indexOf(r.st), r.cash, r.has, r.st === "busy" ? r2(r.t / r.dur) : 0, r.lvl, r.xp]),
    C: G.C.map((c) => [c.id, CT.indexOf(c.type), r2(c.x), r2(c.z), r2(c.yaw), CS.indexOf(c.st), c.mood, Math.round(c.pat), c.mv ? 1 : 0, c.wr]),
    H: G.H.map((h) => [h.id, HK.indexOf(h.k), r2(h.x), r2(h.z), r2(h.yaw), h.stack.join(""), h.lead.length, h.mv ? 1 : 0, h.lv, h.hx, h.hz, h.sid]),
    P: Object.values(G.P).map((p) => [p.id, p.name, p.c, r2(p.x), r2(p.z), r2(p.yaw), p.stack.join(""), p.lead.length, p.lead.map((id) => { const c = G.C.find((k) => k.id === id); return c ? CT.indexOf(c.type) + ":" + c.wr : ""; }).join(",")]),
    dl: G.daily ? G.daily.tasks.map((t) => [t.id, t.goal, Math.floor(t.prog), t.done ? 1 : 0]) : [], al: Object.keys(G.album).length,
    wk: (G.walk || []).map((w) => [w.id, CT.indexOf(w.type), r2(w.x), r2(w.z), w.dir, Math.round(w.lure * 100) / 100]),
    ct: cityPack(G), ev: G.ev.slice(-20), n: nP(G),
  };
}
export function unpack(o, prev) {
  const V = prev || {};
  Object.assign(V, { t: o.t, d: o.d, money: o.m, earned: o.e, served: o.sv, lost: o.lo, total: o.tt, ward: o.w, crew: o.cr, done: !!o.dn, n: o.n || 1, paid: o.pd || {}, albumN: o.al || 0 });
  V.got = {}; stepsOf(o.d).forEach((s, i) => { if (o.g[i] === "1") V.got[s.id] = 1; });
  V.st = Object.fromEntries(Object.entries(o.S).map(([k, v]) => [k, { open: v >= 0, stock: Math.max(0, v) }]));
  V.rooms = o.R.map((a, i) => ({ i, open: !!a[0], st: RS[a[1]], cash: a[2], has: a[3], prog: a[4], lvl: a[5], xp: a[6] }));
  V.C = o.C.map((a) => ({ id: a[0], type: CT[a[1]], x: a[2], z: a[3], yaw: a[4], st: CS[a[5]], mood: a[6], pat: a[7], mv: a[8], wr: a[9] }));
  V.H = o.H.map((a) => ({ id: a[0], k: HK[a[1]], x: a[2], z: a[3], yaw: a[4], stack: a[5] ? a[5].split("") : [], leadN: a[6], mv: a[7], lv: a[8], hx: a[9], hz: a[10], sid: a[11] }));
  V.P = {}; for (const a of o.P) V.P[a[0]] = { id: a[0], name: a[1], c: a[2], x: a[3], z: a[4], yaw: a[5], stack: a[6] ? a[6].split("") : [], leadN: a[7], lead: a[8] ? a[8].split(",").map((s) => { const [t, w] = s.split(":"); return { type: CT[+t], wr: +w }; }) : [] };
  V.walk = (o.wk || []).map((a) => ({ id: a[0], type: CT[a[1]], x: a[2], z: a[3], dir: a[4], lure: a[5] }));
  V.city = o.ct || null; V.daily = o.dl || []; V.ev = o.ev || [];
  return V;
}
export { DISTRICTS, STATIONS, GUESTS, HELPERS, WARD, CREW, girlsOf, sceneId, GIRL_XP, DAILY };
