// «Красный фонарь» v3 — оболочка: игра, ввод, интерфейс, звук, кооп до 4 человек.
// Подключение как в «Промысле»: хозяин держит комнату сразу на всех серверах встреч с одним кодом,
// гость стучится во все разом — встречаются там, где доступно обоим.
import { GIRL, ART_BY } from "./data.js?v=7";
import * as S from "./sim3.js?v=7";
import { createView, PCOL } from "./view3.js?v=7";

const $ = (s) => document.querySelector(s);
const QS = new URLSearchParams(location.search);
const tg = window.Telegram && window.Telegram.WebApp;
try { tg && tg.ready(); tg && tg.expand(); tg && tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (_) {}
const tgName = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && (tg.initDataUnsafe.user.first_name || tg.initDataUnsafe.user.username);
let myName = tgName || localStorage.getItem("fonar_name") || "Гость " + Math.floor(Math.random() * 90 + 10);
if (!tgName) localStorage.setItem("fonar_name", myName);
if (QS.get("broker")) window.NET_BROKERS = [QS.get("broker")];   // для автотестов
const BROKERS = window.NET_BROKERS || ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt", "wss://test.mosquitto.org:8081/mqtt"];
// когда у бота включат основное мини-приложение (BotFather → Configure Mini App), ссылка будет открывать игру прямо в боте
const MAIN_APP = false, BOT = "barled_game_bot";

/* ---------- звук ---------- */
const SND = { buy: "upgrade", cash: "coins", pick: "click", ok: "confirm", bad: "error", promo: "levelup", open: "open" };
let ac = null; const buf = {};
function unlockAudio() {
  if (ac) { if (ac.state === "suspended") ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return; }
  for (const f of new Set(Object.values(SND))) fetch(`../promysel/audio/${f}.mp3`).then((r) => r.arrayBuffer()).then((a) => ac.decodeAudioData(a)).then((b) => (buf[f] = b)).catch(() => {});
}
const lastPlay = {};
function sfx(n, vol = 0.6) { const f = SND[n]; if (!ac || !buf[f]) return; const now = performance.now(); if (now - (lastPlay[n] || 0) < 70) return; lastPlay[n] = now; const s = ac.createBufferSource(); s.buffer = buf[f]; const g = ac.createGain(); g.gain.value = vol; s.connect(g).connect(ac.destination); s.start(); }
["pointerdown", "touchstart"].forEach((e) => addEventListener(e, unlockAudio, { capture: true, passive: true }));
function haptic(k) { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(k || "light"); } catch (_) {} }

/* ---------- интерфейс ---------- */
let toastT = 0;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2800); }
function tip(m) { const t = $("#tip"); if (t.textContent !== m) t.textContent = m; t.style.display = m ? "block" : "none"; }
let modalKey = "";
function modal(html, mount, key) { if (key && key === modalKey) return; modalKey = key || ""; $("#mbox").innerHTML = html; $("#modal").classList.add("on"); $("#mbox").querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeModal)); if (mount) mount($("#mbox")); }
function closeModal() { $("#modal").classList.remove("on"); modalKey = ""; }
function overlay(html) { const o = $("#over"); if (!html) { o.style.display = "none"; return; } o.innerHTML = html; o.style.display = "flex"; }

/* ---------- мир ---------- */
let mode = "solo", G = null, V = null, view = null, me = "host";
const inputs = {}, L = { x: 0, z: 4.6, yaw: Math.PI, init: false };
const SAVE = "fonar3";
function saveGame() { if (mode === "guest" || !G) return; try { const o = { ...G, R: undefined, P: {}, C: [], ev: [] }; o.H = G.H.map((h) => ({ ...h, stack: [], lead: [] })); o.rooms = G.rooms.map((r) => ({ ...r, st: r.st === "dirty" ? "dirty" : "idle", cl: null, resv: null })); localStorage.setItem(SAVE, JSON.stringify(o)); } catch (_) {} }
function loadGame() { try { const o = JSON.parse(localStorage.getItem(SAVE) || "null"); if (!o || !o.rooms) return null; o.R = S.newGame(o.seed + Math.floor(o.t)).R; o.P = {}; o.C = []; o.ev = []; o.evId = o.evId || 0; return o; } catch (_) { return null; } }
function startWorld(fresh) {
  G = (!fresh && loadGame()) || S.newGame();
  const p = S.addPlayer(G, me, myName); L.x = p.x; L.z = p.z; L.init = true;
}
function ensureView() { if (!view) { view = createView(); hookView(); } view.resize(); }

/* ---------- старт ---------- */
function begin(fresh) {
  $("#start").style.display = "none"; overlay("");
  mode = mode === "guest" ? "guest" : mode; if (mode !== "guest") startWorld(fresh);
  ensureView();
  if (!localStorage.getItem("fonar3_intro")) { localStorage.setItem("fonar3_intro", "1"); setTimeout(intro, 400); }
}
$("#play").onclick = () => { mode = "solo"; begin(false); };
$("#join").onclick = () => { const c = $("#codeIn").value.trim().toLowerCase(); if (/^[a-z0-9]{6}$/.test(c)) joinRoom(c); else toast("Код — 6 букв и цифр"); };

/* ---------- сеть: хозяин ---------- */
let rooms = [], roomId = null, guestRoom = null;
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
function openOn(url, id, opts) { const save = window.NET_BROKERS; window.NET_BROKERS = [url]; try { return Net.openParty("fonar3", id, opts); } finally { window.NET_BROKERS = save; } }
function hostRooms() {
  if (roomId) return Promise.resolve(roomId);
  roomId = rid(); mode = "host";
  let okN = 0;
  return new Promise((res) => {
    let left = BROKERS.length;
    for (const url of BROKERS) openOn(url, roomId, { name: myName, max: 4, late: true, p2pRetry: true, host: true }).then((r) => {
      rooms.push(r); r._pl = []; okN++; res(roomId);
      r.on("roster", (pl) => { r._pl = pl.filter((p) => p.id !== r.me.id); syncPlayers(); });
      r.on("left", () => syncPlayers());
      r.on("in", (d, from) => { inputs[from] = d; });
    }).catch(() => { if (--left <= 0 && !okN) { roomId = null; mode = "solo"; res(null); } });
  });
}
function syncPlayers() {
  if (!G) return;
  const all = []; for (const r of rooms) for (const p of r._pl || []) if (!all.some((q) => q.id === p.id)) all.push(p);
  for (const p of all.slice(0, 3)) if (!G.P[p.id]) { S.addPlayer(G, p.id, p.name); sfx("promo"); }
  for (const id of Object.keys(G.P)) if (id !== me && !all.some((p) => p.id === id)) S.removePlayer(G, id);
}
function inviteLink() { return MAIN_APP ? `https://t.me/${BOT}?startapp=r${roomId}` : `https://al-muakibad.github.io/coop-games/fonar/?room=${roomId}`; }
async function invite() {
  if (mode === "guest") { toast("Позвать может хозяин комнаты"); return; }
  toast("Открываю комнату…");
  const id = await hostRooms(); if (!id) { toast("Нет связи с сервером встреч — попробуй другую сеть или VPN"); return; }
  const text = "Залетай ко мне в «Красный фонарь» — жми ссылку, сразу попадёшь в мою игру";
  const url = `https://t.me/share/url?url=${encodeURIComponent(inviteLink())}&text=${encodeURIComponent(text)}`;
  try { if (tg && tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, "_blank"); } catch (_) { window.open(url, "_blank"); }
  toast("Код комнаты: " + id + " — друг жмёт ссылку и сразу заходит");
}

/* ---------- сеть: гость ---------- */
function joinRoom(id) {
  mode = "guest"; $("#start").style.display = "none";
  overlay(`<div class="spin"></div><h2>Захожу в игру друга…</h2><p class="muted">Комната ${id}</p>`);
  const tries = []; let won = null, done = false;
  const fail = setTimeout(() => { if (won) return; done = true; tries.forEach((r) => { try { r.close(); } catch (_) {} }); overlay(`<h2>Не получилось зайти</h2><p class="muted">Друг должен быть в игре — пусть откроет её и нажмёт «👥 Позвать» ещё раз. Иногда помогает другая сеть (Wi-Fi ↔ мобильный) или VPN.</p><button class="gold" id="retry">Попробовать ещё раз</button><button class="ghost" id="solo2">Играть одному</button>`); $("#retry").onclick = () => joinRoom(id); $("#solo2").onclick = () => { mode = "solo"; overlay(""); begin(false); }; }, 18000);
  for (const url of BROKERS) openOn(url, id, { name: myName, max: 4, p2pRetry: true }).then((r) => {
    if (done || won) { try { r.close(); } catch (_) {} return; }
    tries.push(r);
    r.on("s", (d) => {
      if (!won) { won = r; clearTimeout(fail); tries.forEach((o) => { if (o !== r) try { o.close(); } catch (_) {} }); guestRoom = r; me = r.me.id; r.on("host-left", () => modal(`<h2>Хозяин вышел</h2><p>Без хозяина мир не считается. Можно играть у себя.</p><button class="gold" onclick="location.href=location.pathname">Играть одному</button>`, null, "hl")); r.on("full", () => overlay(`<h2>В комнате уже 4 человека</h2><button class="gold" onclick="location.href=location.pathname">Играть одному</button>`)); }
      if (r !== won) return;
      const first = !V; V = S.unpack(d, V);
      if (first) { const p = V.P[me]; if (p) { L.x = p.x; L.z = p.z; } L.init = true; begin(false); toast("Ты в игре у друга 🎉"); }
    });
    r.on("full", () => { if (!won && !done) { done = true; clearTimeout(fail); overlay(`<h2>В комнате уже 4 человека</h2><button class="gold" onclick="location.href=location.pathname">Играть одному</button>`); } });
  }).catch(() => {});
}

/* ---------- ввод: джойстик в любом месте ---------- */
const input = { x: 0, z: 0 };
let joyId = null, jx = 0, jy = 0;
const canvas = $("#view");
canvas.addEventListener("pointerdown", (e) => { if (joyId !== null) return; joyId = e.pointerId; jx = e.clientX; jy = e.clientY; const j = $("#joy"); j.style.left = jx + "px"; j.style.top = jy + "px"; j.style.display = "block"; j.firstElementChild.style.transform = ""; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", (e) => { if (e.pointerId !== joyId) return; let dx = e.clientX - jx, dy = e.clientY - jy; const d = Math.hypot(dx, dy), Rr = 50; if (d > Rr) { dx = (dx / d) * Rr; dy = (dy / d) * Rr; } $("#joy").firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; const k = Math.min(1, d / Rr), n = d > 4 ? 1 / d : 0; input.x = (e.clientX - jx) * n * k; input.z = (e.clientY - jy) * n * k; });
function endJoy(e) { if (e.pointerId !== joyId) return; joyId = null; input.x = input.z = 0; $("#joy").style.display = "none"; }
canvas.addEventListener("pointerup", endJoy); canvas.addEventListener("pointercancel", endJoy);
document.addEventListener("touchmove", (e) => { if (!e.target.closest || !e.target.closest("#mbox,#over")) e.preventDefault(); }, { passive: false });
document.addEventListener("gesturestart", (e) => e.preventDefault());
const keys = {}; addEventListener("keydown", (e) => (keys[e.key.toLowerCase()] = 1)); addEventListener("keyup", (e) => (keys[e.key.toLowerCase()] = 0));

/* ---------- кнопки ---------- */
$("#inv").onclick = invite;
$("#menuBtn").onclick = () => modal(`<h2>Меню</h2>
  ${mode === "guest" ? `<p class="muted">Ты в игре у друга. Игроков: ${Object.keys(V.P).length}</p>` : `<button class="gold" id="m-inv">👥 Позвать друзей (до 4)</button>${roomId ? `<p class="muted" style="text-align:center">Код комнаты: <b>${roomId}</b> · игроков ${Object.keys(G.P).length}</p>` : ""}`}
  <button class="ghost" id="m-how">❓ Как играть</button><button class="ghost" id="m-name">✏️ Имя: ${myName}</button>
  ${mode !== "guest" ? `<button class="ghost" id="m-cash">+500 💵 (тест)</button><button class="ghost" id="m-reset" style="color:#ff8a7a">🗑 Начать заново</button>` : ""}
  <div class="muted" style="text-align:center;margin-top:8px;font-size:11.5px"><a href="v1/" style="color:#c9a8b8">прототип 1</a> · версия 7</div><button class="ghost" data-close>Закрыть</button>`, (b) => {
  const i = b.querySelector("#m-inv"); if (i) i.onclick = () => { closeModal(); invite(); };
  b.querySelector("#m-how").onclick = intro;
  b.querySelector("#m-name").onclick = () => { const n = prompt("Имя в игре", myName); if (n && n.trim()) { myName = n.trim().slice(0, 14); localStorage.setItem("fonar_name", myName); if (G && G.P[me]) G.P[me].name = myName; } closeModal(); };
  const c = b.querySelector("#m-cash"); if (c) c.onclick = () => { G.money += 500; closeModal(); };
  const r = b.querySelector("#m-reset"); if (r) r.onclick = () => { if (confirm("Начать заново? Всё купленное пропадёт.")) { localStorage.removeItem(SAVE); location.href = location.pathname; } };
});
function intro() {
  modal(`<h2>Красный фонарь</h2>
  <p class="muted" style="text-align:center">Двигайся пальцем в любом месте экрана. Всё остальное происходит само, когда встаёшь в нужное место.</p>
  <div class="flow"><div><b>👥</b>встань к гостям у входа</div><s>→</s><div><b>🛏</b>отведи в номер</div><s>→</s><div><b>💵</b>забери деньги у номера</div></div>
  <div class="flow"><div><b>🧺</b>номер грязный — возьми бельё в прачечной</div><s>→</s><div><b>⭕</b>встань на круг с ценой — купишь новое</div></div>
  <div class="mech">Жёлтая стрелка показывает, что делать дальше. Деньги общие на всю банду — покупать может любой.</div>
  <button class="gold" data-close>Поехали</button>`, null, "intro");
}

/* ---------- события ---------- */
function hookView() {
  view.on("*", (e) => {
    if (e.to && e.to !== me) return;
    if (e.k === "sfx") sfx(e.s);
    if (e.k === "toast") toast(e.m);
    if (e.k === "cash" && e.to2 === me) { sfx("cash"); haptic("light"); bumpMoney(); }
    if (e.k === "pay") sfx("cash", 0.25);
    if (e.k === "buy") { sfx("buy"); haptic("medium"); const s = S.STEP[e.id]; toast(`${s.ic} ${s.n}${s.k === "hire" ? " — " + S.HIRE_TXT[s.h] : s.k === "up" ? " — " + S.UP_TXT[s.u] : s.k === "bar" ? " — теперь приходят VIP 👑, им нужно шампанское" : ""}`); }
    if (e.k === "clean") sfx("ok", 0.4);
    if (e.k === "lost") sfx("bad", 0.3);
    if (e.k === "done") { sfx("promo"); modal(`<h2>🏮 Красный фонарь зажжён!</h2><p style="text-align:center">Дом на Портовом переулке — самый известный в квартале.</p><table class="rep"><tr><td>Заработано всего</td><td>${V.earned}</td></tr><tr><td>Гостей</td><td>${V.served}</td></tr></table><div class="mech">Следующий район откроется в новой версии. Пока можно продолжать здесь.</div><button class="gold" data-close>Продолжить</button>`, null, "done"); }
  });
}
function bumpMoney() { const m = $("#money"); m.classList.remove("bump"); void m.offsetWidth; m.classList.add("bump"); }

/* ---------- «что дальше» ---------- */
function guideFor(V, P) {
  const open = V.rooms.filter((r) => r.open);
  const dist = (x, z) => Math.hypot(P.x - x, P.z - z);
  const nearest = (arr, fx, fz) => arr.slice().sort((a, b) => dist(fx(a), fz(a)) - dist(fx(b), fz(b)))[0];
  const room = (r, t) => ({ x: S.ROOMX[r.i] + 0.25, z: S.FRONT_Z, tip: t });
  const free = open.filter((r) => r.st === "idle"), dirty = open.filter((r) => r.st === "dirty"), cash = open.filter((r) => r.cash > 0);
  const hasL = P.stack.includes("l"), hasB = P.stack.includes("b");
  if (P.leadN) {
    if (P.vipN === P.leadN && free.length && !free.some((r) => r.bottle)) {
      if (hasB) return room(nearest(free, (r) => S.ROOMX[r.i], () => S.FRONT_Z), "Поставь шампанское в свободный номер — VIP 👑 зайдёт туда");
      return { ...S.BAR.zone, tip: "VIP 👑 идёт только в номер с шампанским — возьми 🍾 в баре" };
    }
    const r = nearest(free.filter((r) => P.vipN < P.leadN || r.bottle), (r) => S.ROOMX[r.i], () => S.FRONT_Z);
    if (r) return room(r, "Гости идут за тобой — подойди к свободному номеру");
    if (dirty.length) return hasL ? room(nearest(dirty, (r) => S.ROOMX[r.i], () => S.FRONT_Z), "Застели грязный номер — и веди гостей") : { ...S.LAUNDRY.zone, tip: "Все номера грязные — возьми бельё в прачечной" };
    return { tip: "Все номера заняты — скоро освободятся" };
  }
  if (hasL && dirty.length) return room(nearest(dirty, (r) => S.ROOMX[r.i], () => S.FRONT_Z), "Неси бельё к грязному номеру 🧺");
  if (hasB) { const r = nearest(open.filter((r) => !r.bottle && r.st !== "dirty"), (r) => S.ROOMX[r.i], () => S.FRONT_Z); if (r) return room(r, "Поставь шампанское в номер — туда пойдут VIP 👑"); }
  const pads = S.vVisible(V).map((s) => ({ s, p: S.padPos(s), left: S.vCost(V, s) - (V.paid[s.id] || 0) }));
  const can = pads.filter((o) => V.money >= o.left).sort((a, b) => dist(a.p.x, a.p.z) - dist(b.p.x, b.p.z))[0];
  if (can) return { x: can.p.x, z: can.p.z, tip: `Хватает денег: встань на круг «${can.s.n}»` };
  const big = cash.filter((r) => r.cash >= 20);
  if (big.length) { const r = nearest(big, (r) => S.ROOMX[r.i], () => S.FRONT_Z); return { x: S.ROOMX[r.i] + 0.6, z: S.FRONT_Z, tip: "Забери деньги у номера 💵" }; }
  if (dirty.length && !hasL && V.laundry.stock > 0) return { ...S.LAUNDRY.zone, tip: "Номер грязный — возьми бельё в прачечной 🧺" };
  if (free.length && V.C.some((c) => c.st === "wait")) return { x: S.QUEUE.zx, z: S.QUEUE.z, tip: "Встань к гостям у входа — они пойдут за тобой" };
  if (cash.length) { const r = nearest(cash, (r) => S.ROOMX[r.i], () => S.FRONT_Z); return { x: S.ROOMX[r.i] + 0.6, z: S.FRONT_Z, tip: "Забери деньги у номера 💵" }; }
  const p0 = pads[0]; if (p0) return { x: p0.p.x, z: p0.p.z, tip: `Копим на «${p0.s.n}»: ещё 💵 ${Math.max(0, Math.ceil(p0.left - V.money))}` };
  return { tip: "" };
}

/* ---------- 18+ заглушка ---------- */
let peekRoom = null;
$("#peek").onclick = () => { if (peekRoom == null) return; const g = GIRL[S.GIRL_OF[peekRoom]]; const id = `SC18-T1-${g.id.toUpperCase()}-1`; const a = ART_BY[id]; modal(`<div class="scene18"><div style="font-size:34px">🔞</div><code>${id}</code><b>Заглушка сцены 18+</b><small>${a ? a.idea : "Сцена в номере: " + g.n + " и гость. Описание — в таблице арта."}</small></div><button class="gold" data-close>Задёрнуть шторку</button>`); };

/* ---------- кадр ---------- */
let last = performance.now(), netT = 0, saveT = 0, hudT = 0, gd = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!view || document.hidden) return;
  const W = mode === "guest" ? V : G; if (!W) return;
  if (L.init) {
    let ix = input.x, iz = input.z; if (keys.a || keys.arrowleft) ix = -1; if (keys.d || keys.arrowright) ix = 1; if (keys.w || keys.arrowup) iz = -1; if (keys.s || keys.arrowdown) iz = 1;
    const sp = 5 * (1 + 0.14 * (W.lv ? W.lv.shoes : 0));
    L.x += ix * sp * dt; L.z += iz * sp * dt; if (Math.hypot(ix, iz) > 0.2) L.yaw = Math.atan2(ix, iz);
    S.collide(L);
  }
  if (mode === "guest") {
    netT += dt; if (netT > 0.066 && guestRoom) { netT = 0; guestRoom.send("in", { x: Math.round(L.x * 100) / 100, z: Math.round(L.z * 100) / 100, yaw: Math.round(L.yaw * 100) / 100 }, true); }
    if (V.P[me]) { V.P[me].x = L.x; V.P[me].z = L.z; V.P[me].yaw = L.yaw; }
  } else {
    inputs[me] = { x: L.x, z: L.z, yaw: L.yaw };
    S.step(G, dt, inputs);
    const snap = S.snapshot(G);
    V = S.unpack(snap, V);
    netT += dt; if (netT > 0.1) { netT = 0; for (const r of rooms) if (r._pl && r._pl.length) r.send("s", snap, true); }
    saveT += dt; if (saveT > 4) { saveT = 0; saveGame(); }
  }
  const P = V.P[me]; gd = P ? guideFor(V, P) : null;
  view.draw(V, me, dt, gd && gd.x != null ? gd : null);
  hudT += dt; if (hudT > 0.12) { hudT = 0; hud(P); }
}
function hud(P) {
  if (!P) return;
  $("#money").textContent = "💵 " + V.money.toLocaleString("ru-RU");
  const n = S.STEPS.filter((s) => V.got[s.id]).length;
  $("#progT").textContent = `Портовый переулок · ${n}/${S.STEPS.length}`; $("#progB").style.width = (n / S.STEPS.length) * 100 + "%";
  $("#roster").innerHTML = Object.keys(V.P).length > 1 ? Object.values(V.P).map((p) => `<i style="background:${PCOL[p.c]}">${p.name}</i>`).join("") : "";
  $("#inv").style.display = mode === "guest" ? "none" : "flex";
  $("#cap").textContent = P.stack.length || P.leadN ? `${P.stack.length ? "🧺".repeat(P.stack.filter((k) => k === "l").length) + "🍾".repeat(P.stack.filter((k) => k === "b").length) : ""}${P.leadN ? " 👥" + P.leadN : ""}` : "";
  tip(gd ? gd.tip : "");
  const pr = V.rooms.find((r) => r.open && r.st === "busy" && Math.hypot(P.x - S.ROOMX[r.i], P.z - S.FRONT_Z) < 1.3);
  peekRoom = pr ? pr.i : null; $("#peek").style.display = pr ? "block" : "none";
}
addEventListener("resize", () => view && view.resize());
requestAnimationFrame(frame);

// вход по ссылке друга: ?room=код или start_param r<код>
const sp = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || QS.get("tgWebAppStartParam") || "";
const inv = (/^r([a-z0-9]{6})$/.exec(sp) || [])[1] || QS.get("room");
if (inv) joinRoom(inv);
else if (QS.get("go")) begin(QS.get("go") === "new");
window.__fonar = { get view() { return view; }, get G() { return G; }, get V() { return V; }, get me() { return me; }, L, input, S, get rooms() { return rooms; }, get guestRoom() { return guestRoom; }, invite, hostRooms, get roomId() { return roomId; } };
