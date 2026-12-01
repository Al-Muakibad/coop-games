// «Красный фонарь» v3 — логика мира (без графики). Устроено как «Промысел»: всё стоит на своих местах,
// новое покупается на площадках (встал — деньги сами уходят в площадку), после покупки появляется следующая.
// Считает только хозяин; гости получают снимок (snapshot → unpack) и сами двигают только себя.
import { GIRLS } from "./data.js?v=7";

/* ---------- раскладка дома (x — вправо, z — к камере) ---------- */
export const CUST = [1, 1.6, 2.1, 2.6];        // поток гостей от числа игроков
export const COSTM = [1, 1.2, 1.35, 1.5];      // цены площадок от числа игроков
export const ROOMX = [-1.9, 1.9, -5.7, 5.7, -9.5, 9.5];   // номера вдоль задней стены: от центра к краям
export const ROOM_Z = -2.7, FRONT_Z = 0.75, ZONE_R = 1.15, ZONE_DX = 0.25;   // зона перед номером чуть правее центра — там же лежат деньги
export const QUEUE = { x: 0, z: 6.0, r: 1.35, zx: 1.0 };   // zx — центр зоны «встань тут», гости стоят правее
export const DOOR = { x: 0, z: 9.4 };
export const LAUNDRY = { x: -13.2, z: -1.6, zone: { x: -13.2, z: 1.0, r: 1.1 } };
export const BAR = { x: 13.2, z: -1.6, zone: { x: 13.2, z: 1.0, r: 1.1 } };
export const BOUNDS = { x0: -14.8, x1: 14.8, z0: -0.35, z1: 8.3 };
export const PAD_R = 1.0;
export const GIRL_OF = ["lola", "mimi", "vivien", "carmen", "suzy", "irene"];
export const PAY = { base: 14, vip: 3 };

// шаги развития: по порядку, видно сразу два следующих
export const STEPS = [
  { id: "room1", k: "room", i: 1, cost: 40, ic: "🛏", n: "Номер" },
  { id: "bag1", k: "up", u: "bag", cost: 70, ic: "👜", n: "Сумка", x: -4.2, z: 4.4 },
  { id: "room2", k: "room", i: 2, cost: 130, ic: "🛏", n: "Номер" },
  { id: "maid1", k: "hire", h: "maid", cost: 170, ic: "🧹", n: "Горничная", x: -11.4, z: 3.6 },
  { id: "adv1", k: "up", u: "adv", cost: 210, ic: "📣", n: "Реклама", x: 3.4, z: 7.4 },
  { id: "door1", k: "hire", h: "door", cost: 270, ic: "🎩", n: "Швейцар", x: 2.6, z: 4.4 },
  { id: "room3", k: "room", i: 3, cost: 340, ic: "🛏", n: "Номер" },
  { id: "bar", k: "bar", cost: 400, ic: "🍾", n: "Бар · VIP", x: BAR.zone.x, z: BAR.zone.z },
  { id: "shoes1", k: "up", u: "shoes", cost: 320, ic: "👞", n: "Туфли", x: -6.6, z: 4.4 },
  { id: "waiter1", k: "hire", h: "waiter", cost: 460, ic: "🤵", n: "Официант", x: 11.4, z: 3.6 },
  { id: "room4", k: "room", i: 4, cost: 540, ic: "🛏", n: "Номер" },
  { id: "coll1", k: "hire", h: "coll", cost: 580, ic: "💼", n: "Инкассатор", x: 6.6, z: 4.4 },
  { id: "wash1", k: "up", u: "wash", cost: 620, ic: "🫧", n: "Стирка ×1.4", x: -13.2, z: 3.6 },
  { id: "reno1", k: "up", u: "reno", cost: 700, ic: "🎀", n: "Шёлк в номера", x: -2.0, z: 3.0 },
  { id: "room5", k: "room", i: 5, cost: 850, ic: "🛏", n: "Номер" },
  { id: "adv2", k: "up", u: "adv", cost: 950, ic: "📣", n: "Реклама", x: 3.4, z: 7.4 },
  { id: "maid2", k: "hire", h: "maid", cost: 1000, ic: "🧹", n: "Горничная", x: -11.4, z: 3.6 },
  { id: "lead1", k: "up", u: "lead", cost: 900, ic: "🌹", n: "Обаяние", x: 2.0, z: 3.0 },
  { id: "bag2", k: "up", u: "bag", cost: 1100, ic: "👜", n: "Сумка", x: -4.2, z: 4.4 },
  { id: "reno2", k: "up", u: "reno", cost: 1400, ic: "🎀", n: "Бархат в номера", x: -2.0, z: 3.0 },
  { id: "door2", k: "hire", h: "door", cost: 1500, ic: "🎩", n: "Швейцар", x: 2.6, z: 4.4 },
  { id: "light", k: "light", cost: 2600, ic: "🏮", n: "Красный фонарь", x: -2.6, z: 7.4 },
];
export const STEP = Object.fromEntries(STEPS.map((s, i) => [s.id, { ...s, idx: i }]));
export function padPos(s) { return s.k === "room" ? { x: ROOMX[s.i], z: FRONT_Z } : { x: s.x, z: s.z }; }
export const UP_TXT = { bag: "носишь больше", shoes: "бегаешь быстрее", lead: "ведёшь больше гостей", adv: "гостей больше", reno: "номера платят +30%", wash: "бельё стирается быстрее" };
export const HIRE_TXT = { maid: "сама носит бельё в грязные номера", door: "сам ведёт гостей в свободные номера", waiter: "носит шампанское в номера", coll: "собирает выручку из номеров" };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hyp = Math.hypot;
const rnd = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
export const nP = (G) => clamp(Object.keys(G.P).length, 1, 4);
export const costOf = (G, s) => Math.round((s.cost * COSTM[nP(G) - 1]) / 5) * 5;
export const capOf = (G) => 3 + 2 * G.lv.bag;
export const leadOf = (G) => 2 + G.lv.lead;
export const speedOf = (G) => 5 * (1 + 0.14 * G.lv.shoes);
export const front = (i) => ({ x: ROOMX[i], z: FRONT_Z });

export function newGame(seed = (Math.random() * 1e9) | 0) {
  const G = { seed, R: rnd(seed), t: 0, money: 0, earned: 0, served: 0, lost: 0, got: {}, paid: {}, lv: { bag: 0, shoes: 0, lead: 0, adv: 0, reno: 0, wash: 0 }, bar: false, done: false,
    rooms: ROOMX.map((x, i) => ({ i, open: i === 0, st: "idle", t: 0, dur: 0, cl: null, cash: 0, bottle: false, resv: null })),
    laundry: { stock: 3, t: 0 }, barS: { stock: 0, t: 0 }, C: [], H: [], P: {}, nid: 1, spawnT: 1.5, ev: [], evId: 0 };
  return G;
}
export function ev(G, k, o = {}) { G.ev.push({ i: ++G.evId, k, ...o }); if (G.ev.length > 40) G.ev.splice(0, G.ev.length - 40); }
export function addPlayer(G, id, name) {
  if (G.P[id]) { G.P[id].name = name || G.P[id].name; return G.P[id]; }
  const used = Object.values(G.P).map((p) => p.c); let c = 0; while (used.includes(c)) c++;
  G.P[id] = { id, name: (name || "Игрок").slice(0, 14), c: c % 4, x: -0.8 + c * 0.6, z: 4.6, yaw: Math.PI, stack: [], lead: [], act: 0, mv: 0 };
  ev(G, "toast", { m: `${G.P[id].name} в банде` });
  return G.P[id];
}
export function removePlayer(G, id) {
  const p = G.P[id]; if (!p) return;
  for (const cid of p.lead) { const c = G.C.find((c) => c.id === cid); if (c) { c.st = "wait"; c.leader = null; } }
  delete G.P[id]; ev(G, "toast", { m: `${p.name} ушёл` });
}
export function visiblePads(G) { const out = []; for (const s of STEPS) { if (G.got[s.id]) continue; out.push(s); if (out.length >= 2) break; } return out; }

/* ---------- движение: стены ---------- */
export function collide(o) {
  o.x = clamp(o.x, BOUNDS.x0, BOUNDS.x1); o.z = clamp(o.z, BOUNDS.z0, BOUNDS.z1);
  // стойки очереди и стенки между номерами не мешают — зал открытый
}

/* ---------- покупки ---------- */
function buy(G, s) {
  G.got[s.id] = 1; delete G.paid[s.id];
  if (s.k === "room") { G.rooms[s.i].open = true; }
  if (s.k === "up") G.lv[s.u]++;
  if (s.k === "bar") { G.bar = true; G.barS.stock = 2; }
  if (s.k === "hire") G.H.push({ id: G.nid++, k: s.h, x: padPos(s).x, z: padPos(s).z, yaw: 0, stack: [], lead: [], act: 0, tg: null, mv: 0 });
  if (s.k === "light") { G.done = true; ev(G, "done"); }
  ev(G, "buy", { id: s.id, x: padPos(s).x, z: padPos(s).z });
}

/* ---------- шаг ---------- */
export function step(G, dt, inputs) {
  G.t += dt;
  for (const p of Object.values(G.P)) {
    const inp = inputs[p.id]; if (!inp || inp.x == null) continue;
    p.mv = hyp(inp.x - p.x, inp.z - p.z) / Math.max(dt, 0.001); p.x = inp.x; p.z = inp.z; p.yaw = inp.yaw;
  }
  // производство
  if (G.laundry.stock < 8) { G.laundry.t += dt; if (G.laundry.t >= 2.4 * Math.pow(0.7, G.lv.wash)) { G.laundry.t = 0; G.laundry.stock++; } }
  if (G.bar && G.barS.stock < 6) { G.barS.t += dt; if (G.barS.t >= 3.2) { G.barS.t = 0; G.barS.stock++; } }
  // гости
  G.spawnT -= dt;
  if (G.spawnT <= 0) { G.spawnT = (4.6 / (1 + 0.35 * G.lv.adv)) / CUST[nP(G) - 1] * (0.8 + G.R() * 0.4); spawn(G); }
  // площадки
  for (const s of visiblePads(G)) {
    const pp = padPos(s), cost = costOf(G, s);
    const on = Object.values(G.P).some((p) => hyp(p.x - pp.x, p.z - pp.z) < PAD_R && p.mv < 0.8);
    if (!on || G.money <= 0) continue;
    const rate = Math.max(30, cost * 0.7) * dt, v = Math.min(rate, G.money, cost - (G.paid[s.id] || 0));
    G.money -= v; G.paid[s.id] = (G.paid[s.id] || 0) + v;
    if (G.paid[s.id] >= cost - 0.01) buy(G, s);
  }
  for (const p of Object.values(G.P)) agent(G, p, dt, true);
  for (const h of G.H) { helperAI(G, h, dt); agent(G, h, dt, false); }
  for (const r of G.rooms) stepRoom(G, r, dt);
  for (const c of G.C) stepClient(G, c, dt);
  G.C = G.C.filter((c) => c.st !== "gone");
  let qi = 0; for (const c of G.C) if (c.st === "wait" || c.st === "arrive") { c.tx = QUEUE.zx + 1.8 + 0.62 * (qi % 7); c.tz = QUEUE.z + (qi >= 7 ? 0.7 : 0); qi++; }
}
function spawn(G) {
  if (G.C.filter((c) => c.st === "wait" || c.st === "arrive").length >= 8) return;
  const types = ["sailor", "student", "rich"];
  let type = types[Math.floor(G.R() * 3)];
  if (G.bar && G.R() < 0.2) type = "vip";
  G.C.push({ id: G.nid++, type, x: DOOR.x + (G.R() - 0.5), z: DOOR.z + 2, st: "arrive", tx: QUEUE.x, tz: QUEUE.z, pat: 45, leader: null, room: null, mood: 0, yaw: Math.PI, mv: 0 });
}
function lostOne(G, c) { G.lost++; c.st = "leave"; c.mood = -1; ev(G, "lost", { x: c.x, z: c.z }); }
function stepClient(G, c, dt) {
  let tx = c.tx, tz = c.tz, sp = 2.8;
  if (c.st === "wait") { c.pat -= dt; if (c.pat <= 0) { lostOne(G, c); } }
  if (c.st === "follow") {
    const L = G.P[c.leader] || G.H.find((h) => h.id === c.leader); if (!L) { c.st = "wait"; c.leader = null; return; }
    const k = L.lead.indexOf(c.id); tx = L.x - Math.sin(L.yaw) * (0.8 + 0.65 * k); tz = L.z - Math.cos(L.yaw) * (0.8 + 0.65 * k); sp = 6.5;
  }
  if (c.st === "toRoom") { tx = ROOMX[c.room]; tz = ROOM_Z + 0.6; sp = 3; }
  if (c.st === "leave") { tx = DOOR.x + (c.id % 3 - 1) * 0.5; tz = DOOR.z + 3; sp = 3; }
  if (c.st === "busy") return;
  const dx = tx - c.x, dz = tz - c.z, d = hyp(dx, dz);
  const st = Math.min(d, sp * dt);
  if (d > 0.02) { c.x += (dx / d) * st; c.z += (dz / d) * st; if (d > 0.1) c.yaw = Math.atan2(dx, dz); }
  c.mv = d > 0.08 ? sp : 0;
  if (c.st === "arrive" && d < 0.1) c.st = "wait";
  if (c.st === "toRoom" && d < 0.15) { const r = G.rooms[c.room]; r.st = "busy"; r.t = 0; r.dur = 5.2 * (c.type === "vip" ? 1.3 : 1); r.cl = c.id; r.resv = null; c.st = "busy"; ev(G, "door", { i: r.i }); }
  if (c.st === "leave" && d < 0.3) c.st = "gone";
}
function stepRoom(G, r, dt) {
  if (r.st !== "busy") return;
  r.t += dt;
  if (r.t >= r.dur) {
    const c = G.C.find((k) => k.id === r.cl);
    r.st = "dirty"; r.cl = null;
    const vip = c && c.type === "vip";
    const pay = Math.round(PAY.base * (1 + 0.3 * G.lv.reno) * (vip ? PAY.vip : 1) * ({ sailor: 1, student: 0.85, rich: 1.3, vip: 1 }[c ? c.type : "sailor"]));
    if (vip) r.bottle = false;
    r.cash += pay; G.earned += pay; G.served++;
    if (c) { c.st = "leave"; c.mood = 2; c.x = ROOMX[r.i] + 0.5; c.z = FRONT_Z; }
    ev(G, "pay", { i: r.i, v: pay, vip });
  }
}
// игрок или помощник оказался в зоне — всё происходит само, по одной вещи раз в 0.12 с
function agent(G, a, dt, isPlayer) {
  a.act -= dt; if (a.act > 0) return;
  const cap = isPlayer ? capOf(G) : a.k === "maid" || a.k === "waiter" ? 2 + G.lv.bag : 0;
  const lc = isPlayer ? leadOf(G) : a.k === "door" ? 1 : 0;
  // очередь
  if (lc && hyp(a.x - QUEUE.zx, a.z - QUEUE.z) < QUEUE.r && a.lead.length < lc) {
    const c = G.C.find((c) => c.st === "wait"); if (c) { c.st = "follow"; c.leader = a.id; a.lead.push(c.id); a.act = 0.25; ev(G, "sfx", { s: "pick", to: a.id }); return; }
  }
  // прачечная и бар
  if (cap && a.stack.length < cap && (!a.k || a.k === "maid") && hyp(a.x - LAUNDRY.zone.x, a.z - LAUNDRY.zone.z) < LAUNDRY.zone.r && G.laundry.stock > 0) { G.laundry.stock--; a.stack.push("l"); a.act = 0.12; if (isPlayer) ev(G, "sfx", { s: "pick", to: a.id }); return; }
  if (cap && G.bar && a.stack.length < cap && (!a.k || a.k === "waiter") && hyp(a.x - BAR.zone.x, a.z - BAR.zone.z) < BAR.zone.r && G.barS.stock > 0) { G.barS.stock--; a.stack.push("b"); a.act = 0.12; if (isPlayer) ev(G, "sfx", { s: "pick", to: a.id }); return; }
  // номера
  for (const r of G.rooms) {
    if (!r.open) continue;
    if (hyp(a.x - ROOMX[r.i] - ZONE_DX, a.z - FRONT_Z) > ZONE_R) continue;
    if (r.st === "dirty" && a.stack.includes("l")) { a.stack.splice(a.stack.lastIndexOf("l"), 1); r.st = "idle"; a.act = 0.15; ev(G, "clean", { i: r.i }); return; }
    if (!r.bottle && r.st !== "dirty" && a.stack.includes("b")) { a.stack.splice(a.stack.lastIndexOf("b"), 1); r.bottle = true; a.act = 0.15; ev(G, "sfx", { s: "ok" }); return; }
    if (r.st === "idle" && !r.resv && a.lead.length) {
      const cid = a.lead.find((id) => { const c = G.C.find((k) => k.id === id); return c && (c.type !== "vip" || r.bottle); });
      if (cid != null) { a.lead.splice(a.lead.indexOf(cid), 1); const c = G.C.find((k) => k.id === cid); c.st = "toRoom"; c.room = r.i; c.leader = null; r.resv = c.id; r.st = "resv"; a.act = 0.2; ev(G, "sfx", { s: "ok" }); return; }
      if (isPlayer && (!r.warnT || G.t > r.warnT)) { r.warnT = G.t + 3; ev(G, "toast", { to: a.id, m: "VIP 👑 идёт только в номер с шампанским 🍾 — принеси из бара" }); }
    }
    if (r.cash > 0 && (isPlayer || a.k === "coll")) { const v = r.cash; r.cash = 0; G.money += v; a.act = 0.15; ev(G, "cash", { i: r.i, v, to2: a.id }); return; }
  }
}
// помощники: выбирают цель и идут к ней
function helperAI(G, h, dt) {
  const rooms = G.rooms.filter((r) => r.open);
  const near = (x, z) => hyp(h.x - x, h.z - z);
  const best = (arr) => arr.sort((a, b) => near(ROOMX[a.i], FRONT_Z) - near(ROOMX[b.i], FRONT_Z))[0];
  const claimed = (r) => G.H.some((o) => o !== h && o.k === h.k && o.tg && o.tg.r === r.i);
  let tg = null;
  if (h.k === "maid") {
    const dirty = rooms.filter((r) => r.st === "dirty" && !claimed(r));
    if (h.stack.length && dirty.length) { const r = best(dirty); tg = { x: ROOMX[r.i], z: FRONT_Z, r: r.i }; }
    else if (h.stack.length < 2 + G.lv.bag) tg = { x: LAUNDRY.zone.x + (h.id % 2) * 0.5, z: LAUNDRY.zone.z };
    else tg = { x: LAUNDRY.zone.x + 1.5, z: 2.4 };
  }
  if (h.k === "waiter") {
    const need = rooms.filter((r) => !r.bottle && r.st !== "dirty" && !claimed(r));
    if (h.stack.length && need.length) { const r = best(need); tg = { x: ROOMX[r.i], z: FRONT_Z, r: r.i }; }
    else if (G.bar && h.stack.length < 2 + G.lv.bag) tg = { x: BAR.zone.x, z: BAR.zone.z };
    else tg = { x: BAR.zone.x - 1.5, z: 2.4 };
  }
  if (h.k === "door") {
    const free = rooms.filter((r) => r.st === "idle" && !r.resv && !claimed(r));
    if (h.lead.length) { const c = G.C.find((k) => k.id === h.lead[0]); const ok = free.filter((r) => !c || c.type !== "vip" || r.bottle); const r = best(ok.length ? ok : free); tg = r ? { x: ROOMX[r.i], z: FRONT_Z, r: r.i } : { x: 0, z: 3 }; }
    else if (free.length && G.C.some((c) => c.st === "wait")) tg = { x: QUEUE.zx, z: QUEUE.z - 0.3 };
    else tg = { x: 1.2 + (h.id % 2), z: 4.2 };
  }
  if (h.k === "coll") {
    const cash = rooms.filter((r) => r.cash > 0 && !claimed(r));
    if (cash.length) { const r = best(cash); tg = { x: ROOMX[r.i] + 0.3, z: FRONT_Z, r: r.i }; } else tg = { x: 7.5, z: 3.2 };
  }
  h.tg = tg;
  if (!tg) return;
  const dx = tg.x - h.x, dz = tg.z - h.z, d = hyp(dx, dz), sp = 3.6 * (1 + 0.1 * G.lv.shoes);
  if (d > 0.1) { const s = Math.min(d, sp * dt); h.x += (dx / d) * s; h.z += (dz / d) * s; h.yaw = Math.atan2(dx, dz); h.mv = sp; } else h.mv = 0;
}

/* ---------- снимок для гостей ---------- */
const r2 = (v) => Math.round(v * 100) / 100;
const CT = ["sailor", "student", "rich", "vip"], CS = ["arrive", "wait", "follow", "toRoom", "busy", "leave", "gone"], RS = ["idle", "resv", "busy", "dirty"], HK = ["maid", "door", "waiter", "coll"];
export function snapshot(G) {
  return {
    t: r2(G.t), m: Math.floor(G.money), e: G.earned, sv: G.served, lo: G.lost, g: STEPS.map((s) => (G.got[s.id] ? 1 : 0)).join(""), pd: Object.fromEntries(Object.entries(G.paid).map(([k, v]) => [k, Math.round(v)])),
    lv: G.lv, bar: G.bar ? 1 : 0, dn: G.done ? 1 : 0, L: G.laundry.stock, B: G.barS.stock,
    R: G.rooms.map((r) => [r.open ? 1 : 0, RS.indexOf(r.st), r.cash, r.bottle ? 1 : 0, r.st === "busy" ? r2(r.t / r.dur) : 0]),
    C: G.C.map((c) => [c.id, CT.indexOf(c.type), r2(c.x), r2(c.z), r2(c.yaw), CS.indexOf(c.st), c.mood, Math.round(c.pat), c.mv ? 1 : 0]),
    H: G.H.map((h) => [h.id, HK.indexOf(h.k), r2(h.x), r2(h.z), r2(h.yaw), h.stack.join(""), h.lead.length, h.mv ? 1 : 0]),
    P: Object.values(G.P).map((p) => [p.id, p.name, p.c, r2(p.x), r2(p.z), r2(p.yaw), p.stack.join(""), p.lead.length, p.lead.filter((id) => { const c = G.C.find((k) => k.id === id); return c && c.type === "vip"; }).length]),
    ev: G.ev.slice(-20), n: nP(G),
  };
}
export function unpack(o, prev) {
  const V = prev || {};
  V.t = o.t; V.money = o.m; V.earned = o.e; V.served = o.sv; V.lost = o.lo; V.lv = o.lv; V.bar = !!o.bar; V.done = !!o.dn; V.n = o.n || 1;
  V.got = {}; STEPS.forEach((s, i) => { if (o.g[i] === "1") V.got[s.id] = 1; }); V.paid = o.pd || {};
  V.laundry = { stock: o.L }; V.barS = { stock: o.B };
  V.rooms = o.R.map((a, i) => ({ i, open: !!a[0], st: RS[a[1]], cash: a[2], bottle: !!a[3], prog: a[4] }));
  V.C = o.C.map((a) => ({ id: a[0], type: CT[a[1]], x: a[2], z: a[3], yaw: a[4], st: CS[a[5]], mood: a[6], pat: a[7], mv: a[8] }));
  V.H = o.H.map((a) => ({ id: a[0], k: HK[a[1]], x: a[2], z: a[3], yaw: a[4], stack: a[5] ? a[5].split("") : [], leadN: a[6], mv: a[7] }));
  V.P = {}; for (const a of o.P) V.P[a[0]] = { id: a[0], name: a[1], c: a[2], x: a[3], z: a[4], yaw: a[5], stack: a[6] ? a[6].split("") : [], leadN: a[7], vipN: a[8] || 0 };
  V.ev = o.ev || [];
  return V;
}
// для unpack нужно число игроков, чтобы цены совпадали у всех
export const vCost = (V, s) => Math.round((s.cost * COSTM[clamp(V.n || 1, 1, 4) - 1]) / 5) * 5;
export function vVisible(V) { const out = []; for (const s of STEPS) { if (V.got[s.id]) continue; out.push(s); if (out.length >= 2) break; } return out; }
export { GIRLS };
