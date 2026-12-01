// «Красный фонарь» v3 — оболочка: игра, ввод, интерфейс, звук, кооп до 4 человек.
// Подключение как в «Промысле»: хозяин держит комнату сразу на всех серверах встреч с одним кодом,
// гость стучится во все разом — встречаются там, где доступно обоим.
import { ART4, ITEM_IC } from "./data4.js?v=11";
import * as S from "./sim4.js?v=11";
import * as CI from "./city.js?v=11";
import { createView, PCOL } from "./view4.js?v=11";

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
const SAVE = "fonar4";
function saveGame() { if (mode === "guest" || !G) return; try { const o = { ...G, R: undefined, P: {}, C: [], ev: [] }; o.H = G.H.map((h) => ({ ...h, stack: [], lead: [], tg: null })); o.rooms = G.rooms.map((r) => ({ ...r, st: r.st === "dirty" ? "dirty" : "idle", cl: null, resv: null })); localStorage.setItem(SAVE, JSON.stringify(o)); } catch (_) {} }
function loadGame() { try { const o = JSON.parse(localStorage.getItem(SAVE) || "null"); if (!o || !o.rooms) return null; o.R = S.newGame(o.seed + Math.floor(o.t)).R; o.P = {}; o.C = []; o.ev = []; o.evId = o.evId || 0; return o; } catch (_) { return null; } }
function startWorld(fresh) {
  G = (!fresh && loadGame()) || S.newGame();
  const p = S.addPlayer(G, me, myName); L.x = p.x; L.z = p.z; L.init = true;
  const off = S.cityOffline(G); if (off) setTimeout(() => toast(`🏙 Пока вас не было, сеть заработала 💰 ${view ? view.fmt(off) : off}`), 1500);
}
function ensureView() { if (!view) { view = createView(); hookView(); } view.resize(); }

/* ---------- старт ---------- */
function begin(fresh) {
  $("#start").style.display = "none"; overlay("");
  mode = mode === "guest" ? "guest" : mode; if (mode !== "guest") startWorld(fresh);
  ensureView();
  if (!localStorage.getItem("fonar4_intro")) { localStorage.setItem("fonar4_intro", "1"); setTimeout(intro, 400); }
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
      r.on("op", (d, from) => { if (!G || !Array.isArray(d)) return; if (d[0] === "city") S.cityOp(G, from, d, S.ev); if (d[0] === "shout") S.shout(G, from); });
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
document.addEventListener("touchmove", (e) => { if (!e.target.closest || !e.target.closest("#mbox,#over,#city")) e.preventDefault(); }, { passive: false });
document.addEventListener("gesturestart", (e) => e.preventDefault());
const keys = {}; addEventListener("keydown", (e) => (keys[e.key.toLowerCase()] = 1)); addEventListener("keyup", (e) => (keys[e.key.toLowerCase()] = 0));

/* ---------- кнопки ---------- */
$("#inv").onclick = invite;
$("#menuBtn").onclick = () => modal(`<h2>Меню</h2>
  ${mode === "guest" ? `<p class="muted">Ты в игре у друга. Игроков: ${Object.keys(V.P).length}</p>` : `<button class="gold" id="m-inv">👥 Позвать друзей (до 4)</button>${roomId ? `<p class="muted" style="text-align:center">Код комнаты: <b>${roomId}</b> · игроков ${Object.keys(G.P).length}</p>` : ""}`}
  <button class="ghost" id="m-al">♥ Девушки и сцены</button><button class="ghost" id="m-dl">📋 Задания дня</button><button class="ghost" id="m-ds">🗺 Районы</button>${V && V.done && mode !== "guest" ? `<button class="gold" id="m-mv">🚚 Переезд в новый район</button>` : ""}
  <button class="ghost" id="m-how">❓ Как играть</button><button class="ghost" id="m-name">✏️ Имя: ${myName}</button>
  ${mode !== "guest" ? `<button class="ghost" id="m-cash">+💵 (тест)</button><button class="ghost" id="m-city">🏙 Открыть город (тест)</button><button class="ghost" id="m-reset" style="color:#ff8a7a">🗑 Начать заново</button>` : ""}
  <div class="muted" style="text-align:center;margin-top:8px;font-size:11.5px"><a href="v1/" style="color:#c9a8b8">прототип 1</a> · версия 11</div><button class="ghost" data-close>Закрыть</button>`, (b) => {
  const i = b.querySelector("#m-inv"); if (i) i.onclick = () => { closeModal(); invite(); };
  b.querySelector("#m-how").onclick = intro; b.querySelector("#m-al").onclick = album; b.querySelector("#m-dl").onclick = dailyBox; b.querySelector("#m-ds").onclick = districts; const mv = b.querySelector("#m-mv"); if (mv) mv.onclick = showDone;
  b.querySelector("#m-name").onclick = () => { const n = prompt("Имя в игре", myName); if (n && n.trim()) { myName = n.trim().slice(0, 14); localStorage.setItem("fonar_name", myName); if (G && G.P[me]) G.P[me].name = myName; } closeModal(); };
  const c = b.querySelector("#m-cash"); if (c) c.onclick = () => { G.money += 500 * S.DISTRICTS[G.d].mult; closeModal(); };
  const ct = b.querySelector("#m-city"); if (ct) ct.onclick = () => { S.addHouse(G, G.d); G.city.tre += 3000 * S.DISTRICTS[G.d].mult; closeModal(); openCity(); };
  const r = b.querySelector("#m-reset"); if (r) r.onclick = () => { if (confirm("Начать заново? Всё купленное пропадёт.")) { localStorage.removeItem(SAVE); location.href = location.pathname; } };
});
function intro() {
  modal(`<h2>Красный фонарь</h2>
  <p class="muted" style="text-align:center">Двигайся пальцем в любом месте экрана. Всё остальное происходит само, когда встаёшь в нужное место.</p>
  <div class="flow"><div><b>👥</b>встань к гостям у входа</div><s>→</s><div><b>🛏</b>отведи в номер</div><s>→</s><div><b>💵</b>забери деньги у номера</div></div>
  <div class="flow"><div><b>📣</b>гостей мало — выйди на улицу и стой у прохожих</div><div><b>🧺</b>номер грязный — возьми бельё в прачечной</div><s>→</s><div><b>⭕</b>встань на круг с ценой — купишь</div></div>
  <div class="flow"><div><b>👜</b>гардероб: сумка, туфли, обаяние — у всей банды</div><div><b>⭐</b>помощников и номера повышай на кругах под ними</div><div><b>♥</b>девушки растут с каждым гостем</div></div>
  <div class="mech">Жёлтая стрелка показывает, что делать дальше. Деньги общие на всю банду — покупать может любой. Зажгли «Красный фонарь» — переезд в новый район.</div>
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
    if (e.k === "buy") { sfx("buy"); haptic("medium"); toast(buyText(e)); }
    if (e.k === "glv") { sfx("promo"); const g = S.girlsOf(V.d)[e.i]; toast(`♥ ${g.n} — уровень ${e.lv}!${e.lv === 3 || e.lv === 5 ? " Новый наряд." : ""} Открыта сцена ${S.sceneId(g, e.lv)}`); }
    if (e.k === "daily") { sfx("promo"); toast(`📋 Задание дня выполнено: +💵 ${view.fmt(e.rw)}`); }
    if (e.k === "crowd") toast(e.t === "sailor" ? "⚓ По улице идёт толпа моряков — выйди и зазови!" : "🎓 По улице идут студенты — выйди и зазови!");
    if (e.k === "lured") { sfx("ok", 0.4); haptic("light"); }
    if (e.k === "special") { const g = S.girlsOf(V.d)[e.r]; toast(`⭐ Пришёл особый гость — хочет к ${g ? g.n : ""}. Платит впятеро`); }
    if (e.k === "district") { closeModal(); toast(`🚚 Банда переехала: ${S.DISTRICTS[e.d].n}. Новое: ${S.DISTRICTS[e.d].news}`); }
    if (e.k === "clean") sfx("ok", 0.4);
    if (e.k === "lost") sfx("bad", 0.3);
    if (e.k === "done") showDone(e.first);
    if (e.k === "cev") { toast(`🏙 В городе: ${e.t} — открой карту`); sfx("open"); }
    if (e.k === "craid") { toast(`👮 Облава в сети! Казна потеряла 💰 ${view.fmt(e.lost)}`); sfx("bad"); haptic("heavy"); }
    if (e.k === "chire") toast(`👤 ${e.m} теперь управляет домом «${S.DISTRICTS[e.d].n}»`);
    if (e.k === "cup" || e.k === "cperk") { sfx("buy"); toast(`⬆ ${e.n} ★${e.lv}`); }
    if (e.k === "cevdone") toast(`🏙 ${e.by}: ${e.n}`);
  });
}
function buyText(e) {
  if (e.kind === "ward") { const k = e.key.slice(2); return `${e.ic} ${e.n} ★${e.lv} — ${S.WARD[k].d} (для всей банды)`; }
  if (e.kind === "crew") { const k = e.key.slice(2); return `${e.ic} ${e.n} ★${e.lv} — ${S.CREW[k].d}`; }
  if (e.kind === "room") return `🎀 Ремонт номера ★${e.lv} — платит больше, гость уходит быстрее`;
  if (e.kind === "helper") return `${e.ic} ${e.n} ★${e.lv} — быстрее и носит больше`;
  const st = S.stepsOf(V.d).find((s) => s.id === e.sid); if (!st) return e.ic + " " + e.n;
  if (st.k === "hire") return `${e.ic} ${e.n} нанят(а). Встань на круг под ним, чтобы повысить`;
  if (st.k === "station") { const g = Object.values(S.GUESTS).find((g) => g.req && g.req.includes(S.STATIONS[st.s].it)); return `${e.ic} ${e.n} открыта${g ? ` — теперь приходят ${g.ic} ${g.n}, им нужно ${S.STATIONS[st.s].itN} в номере` : ""}`; }
  if (st.k === "room") return "🛏 Новый номер и новая девушка";
  if (st.k === "adv") return "📣 Реклама — гостей больше";
  return e.ic + " " + e.n;
}
function showDone(first) {
  sfx("promo"); const last = V.d >= S.DISTRICTS.length - 1, nx = S.DISTRICTS[V.d + 1];
  modal(`<h2>🏮 Красный фонарь зажжён!</h2><p style="text-align:center">${S.DISTRICTS[V.d].n} — ваш. Весь город говорит о вашем доме.</p>${first ? `<div class="mech">🏙 <b>Открыта карта города.</b> Этот дом теперь работает сам — поставь управляющего и вкладывайся (кнопка «🏙 Город» сверху).</div>` : `<div class="mech">🏙 Дом добавлен в сеть на карте города.</div>`}<table class="rep"><tr><td>Заработано здесь</td><td>${view.fmt(V.earned)}</td></tr><tr><td>Гостей</td><td>${V.served}</td></tr></table>
  ${last ? `<div class="mech">Все пять районов пройдены. Дальше — новая ступень: управлять заведениями, потом городами. Её ещё нет.</div><button class="gold" data-close>Продолжить здесь</button>` : `<div class="mech">Следующий район: <b>${nx.n}</b>. Новое: ${nx.news}. Доход ×${nx.mult}. Гардероб и персонал едут с вами, касса и номера — с нуля.</div>${mode !== "guest" ? `<button class="gold" id="move">🚚 Переехать</button><button class="ghost" data-close>Остаться пока</button>` : `<p class="muted" style="text-align:center">Переезд запускает хозяин комнаты</p><button class="ghost" data-close>Ок</button>`}`}`, (b) => { const m = b.querySelector("#move"); if (m) m.onclick = () => { S.nextDistrict(G); const p = G.P[me]; L.x = p.x; L.z = p.z; saveGame(); closeModal(); }; }, "done" + V.d);
}
function bumpMoney() { const m = $("#money"); m.classList.remove("bump"); void m.offsetWidth; m.classList.add("bump"); }

/* ---------- «что дальше» ---------- */
const stOf = (it) => Object.keys(S.STATIONS).find((k) => S.STATIONS[k].it === it);
function guideFor(V, P) {
  const Ly = S.layout(V.d), open = V.rooms.filter((r) => r.open);
  const dist = (x, z) => Math.hypot(P.x - x, P.z - z);
  const rz = (r) => ({ x: Ly.roomX[r.i] + S.ZONE_DX, z: S.FRONT_Z });
  const nearest = (arr) => arr.slice().sort((a, b) => dist(rz(a).x, rz(a).z) - dist(rz(b).x, rz(b).z))[0];
  const room = (r, t) => ({ ...rz(r), tip: t });
  const zoneOf = (it) => { const k = stOf(it); return k && V.st[k] && V.st[k].open ? Ly.st[k].zone : null; };
  const free = open.filter((r) => r.st === "idle"), dirty = open.filter((r) => r.st === "dirty"), cash = open.filter((r) => r.cash > 0);
  const hasL = P.stack.includes("l"), g = S.girlsOf(V.d);
  const fit = (r, c) => (c.type === "special" ? c.wr === r.i : [...S.GUESTS[c.type].req].every((it) => r.has.includes(it)));
  // хватает денег на следующий шаг — сначала туда
  const pads = S.padsOf(V).map((p) => ({ p, left: p.cost - (V.paid[p.key] || 0) }));
  const step = pads.find((o) => o.p.kind === "step" && V.money >= o.left);
  if (step && !P.leadN) return { x: step.p.x, z: step.p.z, tip: `Хватает денег: встань на круг «${step.p.n}»` };
  if (P.leadN) {
    const ok = free.filter((r) => P.lead.some((c) => fit(r, c)));
    if (ok.length) return room(nearest(ok), "Гости идут за тобой — подойди к свободному номеру");
    const c = P.lead[0];
    if (c && c.type === "special") { const r = V.rooms[c.wr]; if (r.st === "dirty") return hasL ? room(r, `Застели номер ${g[c.wr].n} — там ждут особого гостя ⭐`) : { ...Ly.st.laundry.zone, tip: "Номер для особого гостя грязный — возьми бельё" }; return room(r, `⭐ Особый гость хочет к ${g[c.wr].n} — веди в её номер`); }
    if (c && S.GUESTS[c.type].req && free.length) {
      const miss = [...S.GUESTS[c.type].req].find((it) => !free.some((r) => r.has.includes(it)));
      if (miss) { if (P.stack.includes(miss)) return room(nearest(free), `Поставь ${ITEM_IC[miss]} в свободный номер — туда зайдёт ${S.GUESTS[c.type].n}`); const z = zoneOf(miss); if (z) return { ...z, tip: `${S.GUESTS[c.type].ic} ${S.GUESTS[c.type].n} хочет ${ITEM_IC[miss]} в номере — возьми на станции` }; }
    }
    if (dirty.length) return hasL ? room(nearest(dirty), "Застели грязный номер — и веди гостей") : { ...Ly.st.laundry.zone, tip: "Все номера грязные — возьми бельё в прачечной" };
    return { tip: "Все номера заняты — скоро освободятся" };
  }
  if (hasL && dirty.length) return room(nearest(dirty), "Неси бельё к грязному номеру 🧺");
  for (const it of "bdfs") if (P.stack.includes(it)) { const r = nearest(open.filter((r) => !r.has.includes(it) && r.st !== "dirty")); if (r) return room(r, `Поставь ${ITEM_IC[it]} в номер — туда пойдут гости с заказом`); }
  const can = pads.filter((o) => V.money >= o.left).sort((a, b) => dist(a.p.x, a.p.z) - dist(b.p.x, b.p.z))[0];
  if (can) return { x: can.p.x, z: can.p.z, tip: `Хватает на «${can.p.n}»${can.p.lv != null ? " ★" + (can.p.lv + 1) : ""} — встань на круг` };
  const big = cash.filter((r) => r.cash >= 20 * S.DISTRICTS[V.d].mult);
  if (big.length) return { ...rz(nearest(big)), tip: "Забери деньги у номера 💵" };
  if (dirty.length && !hasL && V.st.laundry.stock > 0) return { ...Ly.st.laundry.zone, tip: "Номер грязный — возьми бельё в прачечной 🧺" };
  const waitReq = V.C.find((c) => c.st === "wait" && S.GUESTS[c.type].req && !free.some((r) => fit(r, c)));
  if (waitReq) { const miss = [...S.GUESTS[waitReq.type].req].find((it) => !open.some((r) => r.has.includes(it))); const z = miss && zoneOf(miss); if (z) return { ...z, tip: `В очереди ${S.GUESTS[waitReq.type].ic} ${S.GUESTS[waitReq.type].n} — отнеси в номер ${ITEM_IC[miss]}` }; }
  const qn = V.C.filter((c) => c.st === "wait").length;
  if (free.length && qn) return { x: S.QUEUE.zx, z: S.QUEUE.z, tip: "Встань к гостям у входа — они пойдут за тобой" };
  if (P.z > 10.2) return { tip: V.C.filter((c) => c.st === "wait" || c.st === "arrive" || c.st === "door").length >= 10 ? "Очередь полна — иди обслужи гостей" : "Стой у прохожих и жми «📣 Эй, загляни!» — заходят втрое быстрее" };
  if (qn < 3) return { x: S.STREET.zone.x, z: S.STREET.zone.z, tip: "Гостей мало — выйди на улицу и зазывай прохожих 📣" };
  if (cash.length) return { ...rz(nearest(cash)), tip: "Забери деньги у номера 💵" };
  const p0 = pads.find((o) => o.p.kind === "step"); if (p0) return { x: p0.p.x, z: p0.p.z, tip: `Копим на «${p0.p.n}»: ещё 💵 ${view.fmt(Math.max(0, Math.ceil(p0.left - V.money)))}` };
  return { tip: "" };
}


/* ---------- ступень 2: сеть заведений на карте города ---------- */
function cop(...a) { const op = ["city", ...a]; if (mode === "guest") guestRoom && guestRoom.send("op", op); else S.cityOp(G, me, op, S.ev); haptic("light"); sfx("pick"); }
let cityOpen = false, citySel = 0, cityKey = "";
const PLOTS = [{ x: 24, y: 79 }, { x: 74, y: 77 }, { x: 25, y: 45 }, { x: 75, y: 43 }, { x: 50, y: 14 }];
function openCity() { cityOpen = true; cityKey = ""; $("#city").style.display = "flex"; sfx("open"); renderCity(); }
function closeCity() { cityOpen = false; $("#city").style.display = "none"; }
function renderCity() {
  const C = V && V.city; if (!cityOpen || !C) return;
  const f = view.fmt, tre = C.t, houses = C.h, hs = houses.find((h) => h.d === citySel) || houses[0];
  if (hs) citySel = hs.d;
  const can = (v) => tre >= v;
  const plot = S.DISTRICTS.map((D, i) => { const h = houses.find((x) => x.d === i), p = PLOTS[i]; const inc = h ? Math.round(CI.houseInc({ buffs: [], ...C, houses }, h) * 60 * (C.bf || 1)) : 0;
    return `<button class="plot ${h ? "own" : "lock"} ${h && h.d === citySel ? "sel" : ""}" style="left:${p.x}%;top:${p.y}%" data-sel="${i}"><b>${h ? "🏮" : "🔒"}</b><span>${D.n}</span><small>${h ? `💰 ${f(inc)}/мин${h.mgr ? " · " + CI.MGR[h.mgr].n : " · без управляющего"}` : i <= V.d ? "зажги фонарь, чтобы открыть" : "впереди"}</small></button>`; }).join("");
  let panel = "";
  if (hs) {
    const m = hs.mgr && CI.MGR[hs.mgr];
    const mgr = m ? `<div class="mg"><b>👤 ${m.n}</b><span>опыт ${"★".repeat(m.exp)}${"☆".repeat(5 - m.exp)} · честность ${Math.round(m.honest * 100)}% · амбиции ${Math.round(m.amb * 100)}%</span><small>${m.look}. Доход дома ×${CI.mgrK(m).toFixed(2)}${m.amb > 0.55 ? " · может попросить прибавку" : ""}</small><button class="ghost sm" data-fire="${houses.indexOf(hs)}">Уволить</button></div>`
      : `<div class="mg warn"><b>Нет управляющего</b><small>Без него дом приносит только 40%. Наймите кого-то из кандидатов:</small></div>${C.c.map((id) => { const c = CI.MGR[id], v = CI.hireCost(hs.d, c); return `<button class="oc ${can(v) ? "ok" : ""}" data-hire="${id}" ${can(v) ? "" : "disabled"}><div class="tx"><b>👤 ${c.n} · опыт ${"★".repeat(c.exp)}</b><span>${c.look}; честность ${Math.round(c.honest * 100)}%, амбиции ${Math.round(c.amb * 100)}% → доход ×${CI.mgrK(c).toFixed(2)}</span></div><div class="pr">💰 ${f(v)}</div></button>`; }).join("")}`;
    const ups = Object.entries(CI.HOUSE_UP).map(([k, u]) => { const lv = hs[k], mx = lv >= u.max, v = mx ? 0 : CI.upCost(hs.d, k, lv); return `<button class="oc ${!mx && can(v) ? "ok" : ""}" data-up="${k}" ${!mx && can(v) ? "" : "disabled"}><div class="tx"><b>${u.ic} ${u.n} ★${lv}/${u.max}</b><span>${u.d}</span></div><div class="pr">${mx ? "MAX" : "💰 " + f(v)}</div></button>`; }).join("");
    panel = `<h3>🏮 ${S.DISTRICTS[hs.d].n}</h3>${mgr}${ups}`;
  }
  const perks = Object.entries(CI.PERKS).map(([k, p]) => { const lv = C.p[k], mx = lv >= p.max, v = mx ? 0 : CI.perkCost(k, lv); return `<button class="oc ${!mx && can(v) ? "ok" : ""}" data-perk="${k}" ${!mx && can(v) ? "" : "disabled"}><div class="tx"><b>${p.ic} ${p.n} ★${lv}/${p.max}</b><span>${p.d}</span></div><div class="pr">${mx ? "MAX" : "💰 " + f(v)}</div></button>`; }).join("");
  const ev = C.ev ? `<div class="cev"><small>СОБЫТИЕ · ${C.ev.art || ""}</small><b>${C.ev.t}</b><p>${C.ev.d}</p>${C.ev.a.map((o, i) => `<button class="${i ? "ghost" : "gold"}" data-ev="${i}">${o.n}</button>`).join("")}</div>` : "";
  const key = JSON.stringify([houses, C.c, C.p, C.ev && C.ev.t, citySel, Math.floor(Math.log2(tre + 1) * 4), V.d]);
  const top = `<div class="chd"><div><b>🏙 Сеть «Красный фонарь»</b><span>Казна: <i id="ctre">💰 ${f(tre)}</i> · <i id="cinc">+${f(C.inc)}/мин</i>${C.bf !== 1 ? ` · события ×${C.bf}` : ""}</span><div class="heat"><i id="cheat" style="width:${C.heat}%"></i><u>👮 внимание полиции</u></div></div><button class="x" id="cclose">✕</button></div>`;
  if (key === cityKey) { $("#ctre").textContent = "💰 " + f(tre); $("#cinc").textContent = "+" + f(C.inc) + "/мин"; $("#cheat").style.width = C.heat + "%"; return; }
  cityKey = key;
  const el = $("#city");
  el.innerHTML = `${top}<div class="cbody">${ev}<div class="map">${plot}</div><p class="muted cnote">Здесь ты уже не бегаешь: ставишь управляющих и вкладываешь Казну. Дома приносят деньги и пока игра закрыта (половину, до 8 часов). Внимание полиции дойдёт до 100 — облава заберёт четверть Казны.</p>${panel}<h3>🤝 Связи банды</h3><p class="muted">Ускоряют беготню в районах — для всей банды.</p>${perks}<div class="mech">Следующая ступень — <b>Республика</b>: когда все пять домов будут в сети. Скоро.</div></div>`;
  el.querySelector("#cclose").onclick = closeCity;
  el.querySelectorAll("[data-sel]").forEach((b) => (b.onclick = () => { citySel = +b.dataset.sel; cityKey = ""; renderCity(); }));
  el.querySelectorAll("[data-hire]").forEach((b) => (b.onclick = () => cop("hire", b.dataset.hire, houses.indexOf(hs))));
  el.querySelectorAll("[data-fire]").forEach((b) => (b.onclick = () => { if (confirm("Уволить управляющего?")) cop("fire", +b.dataset.fire); }));
  el.querySelectorAll("[data-up]").forEach((b) => (b.onclick = () => cop("up", houses.indexOf(hs), b.dataset.up)));
  el.querySelectorAll("[data-perk]").forEach((b) => (b.onclick = () => cop("perk", b.dataset.perk)));
  el.querySelectorAll("[data-ev]").forEach((b) => (b.onclick = () => cop("ev", +b.dataset.ev)));
}
$("#cityBtn").onclick = openCity;

/* ---------- 18+ заглушка ---------- */
let peekRoom = null;
$("#peek").onclick = () => {
  if (peekRoom == null) return; const r = V.rooms[peekRoom], g = S.girlsOf(V.d)[peekRoom], lv = S.girlLv(r.xp);
  if (lv < 2) { modal(`<h2>♥ ${g.n}</h2><p style="text-align:center">Сцена откроется, когда ${g.n} дойдёт до 2-го уровня. Опыт: ${r.xp} из ${S.GIRL_XP[1]}.</p><button class="gold" data-close>Понятно</button>`); return; }
  const id = S.sceneId(g, lv), a = ART4[id];
  modal(`<div class="scene18"><div style="font-size:34px">🔞</div><code>${id}</code><b>Заглушка сцены 18+</b><small>${a ? a.idea : ""}</small></div><button class="gold" data-close>Задёрнуть шторку</button>`);
};
function album() {
  const gs = S.girlsOf(V.d);
  const rows = gs.map((g, i) => { const r = V.rooms[i], lv = r && r.open ? S.girlLv(r.xp) : 0, nx = S.GIRL_XP[lv] ?? null; return `<div class="al ${lv ? "" : "lock"}"><b>${lv ? "♥ " + g.n : "🔒 " + g.n}</b><span>${lv ? "ур. " + lv + (nx != null ? ` · до следующего ${Math.max(0, nx - r.xp)} гостей` : " · максимум") : "номер ещё закрыт"}</span><div>${[2, 3, 4, 5].map((l) => `<i class="${lv >= l ? "on" : ""}">${lv >= l ? "🔞" : "🔒"}<small>ур.${l}</small></i>`).join("")}</div></div>`; }).join("");
  modal(`<h2>Девушки · ${S.DISTRICTS[V.d].n}</h2><p class="muted" style="text-align:center">Каждый гость — опыт девушке номера (особый ⭐ — втрое). С уровнем она платит больше, на 3-м и 5-м — новый наряд, на каждом уровне открывается сцена.</p>${rows}<button class="gold" data-close>Закрыть</button>`, null, "album");
}
function dailyBox() {
  const rw = S.dailyReward(V.d);
  const rows = (V.daily || []).map(([id, goal, prog, done]) => { const t = S.DAILY.find((x) => x.id === id); return `<div class="al"><b>${t.ic} ${t.n}${t.money ? " (×" + S.DISTRICTS[V.d].mult + ")" : ""}</b><span>${done ? "✅ выполнено" : prog + " / " + goal}</span><div class="bar"><i style="width:${(prog / goal) * 100}%"></i></div></div>`; }).join("");
  modal(`<h2>Задания дня</h2><p class="muted" style="text-align:center">Обновляются каждый день. За каждое — 💵 ${view.fmt(rw)} в кассу банды.</p>${rows}<button class="gold" data-close>Закрыть</button>`, null, "daily");
}
function districts() {
  modal(`<h2>Районы</h2>${S.DISTRICTS.map((D, i) => `<div class="al ${i > V.d ? "lock" : ""}"><b>${i < V.d ? "✅" : i === V.d ? "📍" : "🔒"} ${D.n}</b><span>${i === V.d ? "вы здесь" : i < V.d ? "пройден" : "новое: " + D.news}</span></div>`).join("")}<p class="muted" style="text-align:center">Гардероб и персонал переходят с вами — в новом районе у них открываются новые уровни.</p><button class="gold" data-close>Закрыть</button>`, null, "dist");
}
$("#dailyBtn").onclick = dailyBox;
$("#shout").onclick = () => { if (mode === "guest") guestRoom && guestRoom.send("op", ["shout"]); else S.shout(G, me); haptic("medium"); sfx("ok", 0.5); const b = $("#shout"); b.classList.remove("hit"); void b.offsetWidth; b.classList.add("hit"); };

/* ---------- кадр ---------- */
let last = performance.now(), netT = 0, saveT = 0, hudT = 0, gd = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!view || document.hidden) return;
  const W = mode === "guest" ? V : G; if (!W) return;
  if (L.init) {
    let ix = input.x, iz = input.z; if (keys.a || keys.arrowleft) ix = -1; if (keys.d || keys.arrowright) ix = 1; if (keys.w || keys.arrowup) iz = -1; if (keys.s || keys.arrowdown) iz = 1;
    const sp = S.speedOf(W);
    L.x += ix * sp * dt; L.z += iz * sp * dt; if (Math.hypot(ix, iz) > 0.2) L.yaw = Math.atan2(ix, iz);
    S.collide(W, L);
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
  const all = S.stepsOf(V.d), n = all.filter((s) => V.got[s.id]).length;
  $("#money").textContent = "💵 " + view.fmt(V.money);
  $("#progT").textContent = `${S.DISTRICTS[V.d].n} · ${n}/${all.length}`; $("#progB").style.width = (n / all.length) * 100 + "%";
  const cb = $("#cityBtn"); cb.style.display = V.city && V.city.h.length ? "flex" : "none"; if (V.city) cb.classList.toggle("dot", !!V.city.ev);
  if (cityOpen) renderCity();
  const dd = (V.daily || []).filter((t) => t[3]).length; $("#dailyBtn").textContent = `📋 ${dd}/${(V.daily || []).length || 3}`;
  $("#roster").innerHTML = Object.keys(V.P).length > 1 ? Object.values(V.P).map((p) => `<i style="background:${PCOL[p.c]}">${p.name}</i>`).join("") : "";
  $("#inv").style.display = mode === "guest" ? "none" : "flex";
  const cap = S.capOf(V); $("#cap").textContent = P.stack.length || P.leadN ? `${P.stack.length ? "🎒 " + P.stack.length + "/" + cap : ""}${P.leadN ? " 👥 " + P.leadN + "/" + S.leadOf(V) : ""}` : "";
  tip(gd ? gd.tip : "");
  const Ly = S.layout(V.d); const pr = V.rooms.find((r) => r.open && r.st === "busy" && Math.hypot(P.x - Ly.roomX[r.i] - S.ZONE_DX, P.z - S.FRONT_Z) < 1.4);
  $("#shout").style.display = P.z > 10.2 ? "block" : "none";
  peekRoom = pr ? pr.i : null; $("#peek").style.display = pr ? "block" : "none";
}
addEventListener("resize", () => view && view.resize());
requestAnimationFrame(frame);

// вход по ссылке друга: ?room=код или start_param r<код>
const sp = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || QS.get("tgWebAppStartParam") || "";
const inv = (/^r([a-z0-9]{6})$/.exec(sp) || [])[1] || QS.get("room");
if (inv) joinRoom(inv);
else if (QS.get("go")) begin(QS.get("go") === "new");
window.__fonar = { openCity, cop, get view() { return view; }, get G() { return G; }, get V() { return V; }, get me() { return me; }, L, input, S, get rooms() { return rooms; }, get guestRoom() { return guestRoom; }, invite, hostRooms, get roomId() { return roomId; } };
