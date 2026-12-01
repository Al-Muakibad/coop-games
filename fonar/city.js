// «Красный фонарь» — ступень 2: СЕТЬ ЗАВЕДЕНИЙ на карте города.
// Каждый пройденный район («Красный фонарь» зажжён) становится домом на карте. Там уже не бегаешь:
// ставишь управляющих, вкладываешь Казну в рекламу/роскошь/охрану, решаешь события, следишь за вниманием полиции.
// Казна покупает «Связи банды» — они ускоряют беготню в новых районах. Так ступени кормят друг друга.
import { DISTRICTS } from "./data4.js?v=10";
import { T3_MANAGERS } from "./data.js?v=10";

const r5 = (v) => Math.round(v / 5) * 5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const HOUSE_UP = {
  ads: { n: "Реклама", ic: "📣", d: "+25% дохода", max: 5, base: 200 },
  lux: { n: "Роскошь", ic: "💎", d: "+20% дохода, но полиция замечает", max: 5, base: 260 },
  guard: { n: "Охрана", ic: "🛡", d: "меньше внимания полиции", max: 5, base: 180 },
};
export const PERKS = {
  fame: { n: "Слава", ic: "⭐", d: "+10% к оплате гостей во всех районах", max: 10, base: 600 },
  credit: { n: "Кредит доверия", ic: "🤝", d: "−4% к ценам площадок", max: 8, base: 500 },
  start: { n: "Подъёмные", ic: "🧳", d: "новый район начинается с 3 минут дохода сети", max: 5, base: 700 },
  staff: { n: "Своя биржа", ic: "📋", d: "нанятые помощники сразу на ★ выше", max: 2, base: 2500 },
};
export const upCost = (d, k, lv) => r5(HOUSE_UP[k].base * DISTRICTS[d].mult * Math.pow(1.9, lv));
export const perkCost = (k, lv) => r5(PERKS[k].base * Math.pow(1.85, lv));
export const hireCost = (d, m) => r5(500 * DISTRICTS[d].mult * (0.6 + 0.25 * m.exp));
export const MGR = Object.fromEntries(T3_MANAGERS.map((m) => [m.id, m]));
// события города: eff.m — в минутах дохода всей сети (знак = плюс/минус), h — внимание полиции, buff — множитель дохода на время
export const CITY_EVENTS = [
  { id: "cop", art: "EV-T3-01", t: "Капитан полиции Морель", d: "Намекает, что «за спокойствие» в городе надо платить.", a: [{ n: "Заплатить (−4 мин дохода), внимание −30", eff: { m: -4, h: -30 } }, { n: "Отказать: внимание +15", eff: { h: 15 } }] },
  { id: "rival", art: "EV-T3-02", t: "Мадам Вэй", d: "Конкурентка переманивает гостей лучшего дома.", a: [{ n: "Демпинг: доход ×0.8 на 3 мин, потом ×1.3 на 5 мин", eff: { buff: 0.8, time: 180, after: { buff: 1.3, time: 300 } } }, { n: "Договориться (−6 мин дохода)", eff: { m: -6 } }] },
  { id: "ball", art: "SC18-T3-BALL", t: "Бал у губернатора", d: "Губернатор зовёт лучших девушек на закрытый бал.", a: [{ n: "Отправить: +10 мин дохода, внимание +15", eff: { m: 10, h: 15, scene: "SC18-T3-BALL" } }, { n: "Вежливо отказать", eff: {} }] },
  { id: "raise", art: "EV-T3-03", t: "Девушки просят прибавки", d: "Во всех домах девушки хотят большую долю.", a: [{ n: "Поднять долю: доход ×0.9 на 10 мин, потом ×1.2 на 10 мин", eff: { buff: 0.9, time: 600, after: { buff: 1.2, time: 600 } } }, { n: "Отказать: доход ×0.75 на 4 мин", eff: { buff: 0.75, time: 240 } }] },
  { id: "doctor", art: "EV-T3-04", t: "Доктор Ланге", d: "Предлагает осматривать всех девушек. Город оценит чистоту.", a: [{ n: "Нанять (−3 мин дохода), внимание −20", eff: { m: -3, h: -20 } }, { n: "Не сейчас", eff: {} }] },
  { id: "press", art: "EV-T3-05", t: "Газетчик", d: "«Вечерний вестник» готовит статью о ваших домах.", a: [{ n: "Купить молчание (−5 мин дохода)", eff: { m: -5 } }, { n: "Пусть пишет: внимание +25, доход ×1.25 на 5 мин", eff: { h: 25, buff: 1.25, time: 300 } }] },
  { id: "sailors", art: "EV-T3-06", t: "Флот возвращается", d: "В порт входят три корабля — город переполнен моряками.", a: [{ n: "Принять всех: доход ×2 на 3 мин, внимание +12", eff: { buff: 2, time: 180, h: 12 } }, { n: "Ничего не менять", eff: {} }] },
  { id: "count", art: "SC18-T3-COUNT", t: "Граф Д.", d: "Богатый граф хочет «вечер с лучшей девушкой города».", a: [{ n: "Согласиться: +8 мин дохода", eff: { m: 8, scene: "SC18-T3-COUNT" } }, { n: "Отказать", eff: {} }] },
];

export function cityInit(G) {
  if (G.city) return G.city;
  G.city = { houses: [], cand: [], tre: 0, heat: 0, perks: { fame: 0, credit: 0, start: 0, staff: 0 }, evT: 90, ev: null, buffs: [], candT: 0, lastT: Date.now(), away: 0 };
  return G.city;
}
export function addHouse(G, d) {
  const C = cityInit(G); if (C.houses.some((h) => h.d === d)) return false;
  C.houses.push({ d, ads: 0, lux: 0, guard: 0, mgr: null }); C.houses.sort((a, b) => a.d - b.d);
  if (!C.cand.length) refreshCand(C);
  return true;
}
function refreshCand(C) {
  const used = C.houses.map((h) => h.mgr).filter(Boolean);
  const pool = T3_MANAGERS.filter((m) => !used.includes(m.id)).sort(() => Math.random() - 0.5);
  C.cand = pool.slice(0, 3).map((m) => m.id); C.candT = 300;
}
const buffK = (C) => C.buffs.reduce((k, b) => k * b.k, 1);
export const mgrK = (m) => (m ? (1 + 0.1 * m.exp) * (0.7 + 0.3 * m.honest) : 0.4);
export function houseInc(C, h) { return (300 * DISTRICTS[h.d].mult / 60) * (1 + 0.25 * h.ads) * (1 + 0.2 * h.lux) * mgrK(MGR[h.mgr]) * buffK(C); }   // в секунду
export function cityInc(C) { return C ? C.houses.reduce((s, h) => s + houseInc(C, h), 0) : 0; }
const heatRate = (h) => 0.03 * (1 + h.lux) * (h.mgr ? 1 : 0.6) - 0.022 * h.guard;   // в секунду
export function cityStep(G, dt, ev) {
  const C = G.city; if (!C || !C.houses.length) return;
  C.tre += cityInc(C) * dt;
  C.heat = clamp(C.heat + C.houses.reduce((s, h) => s + heatRate(h), 0) * dt, 0, 100);
  if (C.heat >= 100) { const lost = Math.floor(C.tre * 0.25); C.tre -= lost; C.heat = 40; ev(G, "craid", { lost }); }
  for (const b of C.buffs) b.t -= dt;
  const ended = C.buffs.filter((b) => b.t <= 0); C.buffs = C.buffs.filter((b) => b.t > 0); for (const b of ended) if (b.after) C.buffs.push({ k: b.after.buff, t: b.after.time });
  C.candT -= dt; if (C.candT <= 0) refreshCand(C);
  if (!C.ev) { C.evT -= dt; if (C.evT <= 0) {
    // честолюбивый управляющий иногда просит прибавку
    const amb = C.houses.find((h) => h.mgr && MGR[h.mgr].amb > 0.55 && Math.random() < 0.35);
    if (amb) { const m = MGR[amb.mgr]; C.ev = { id: "amb", t: `${m.n} хочет прибавку`, d: `Управляющая(ий) дома «${DISTRICTS[amb.d].n}» говорит, что её/его ценят мало. Откажете — уйдёт к Мадам Вэй.`, a: [{ n: "Прибавить (−5 мин дохода)", eff: { m: -5 } }, { n: "Отказать — уйдёт", eff: { fire: amb.d } }], art: m.art };
    } else { const e = CITY_EVENTS[Math.floor(Math.random() * CITY_EVENTS.length)]; C.ev = { id: e.id, t: e.t, d: e.d, a: e.a, art: e.art }; }
    ev(G, "cev", { t: C.ev.t });
  } }
}
// действия на карте: от любого игрока банды
export function cityOp(G, pid, op, ev) {
  const C = G.city; if (!C) return false;
  const [, k, a, b] = op;
  const spend = (v) => { if (C.tre < v) return false; C.tre -= v; return true; };
  if (k === "hire") { const h = C.houses[b], m = MGR[a]; if (!h || !m || !C.cand.includes(a)) return false; if (!spend(hireCost(h.d, m))) return false; h.mgr = a; C.cand = C.cand.filter((x) => x !== a); if (C.cand.length < 1) refreshCand(C); ev(G, "chire", { m: m.n, d: h.d }); return true; }
  if (k === "fire") { const h = C.houses[a]; if (!h || !h.mgr) return false; h.mgr = null; return true; }
  if (k === "up") { const h = C.houses[a]; if (!h || !HOUSE_UP[b] || h[b] >= HOUSE_UP[b].max) return false; if (!spend(upCost(h.d, b, h[b]))) return false; h[b]++; ev(G, "cup", { n: HOUSE_UP[b].n, lv: h[b] }); return true; }
  if (k === "perk") { const p = PERKS[a]; if (!p || C.perks[a] >= p.max) return false; if (!spend(perkCost(a, C.perks[a]))) return false; C.perks[a]++; ev(G, "cperk", { n: p.n, lv: C.perks[a] }); return true; }
  if (k === "ev") {
    if (!C.ev) return false; const o = C.ev.a[a]; if (!o) return false; const e = o.eff, perMin = cityInc(C) * 60;
    if (e.m) { const v = Math.round(e.m * perMin); if (v < 0 && C.tre < -v) { C.heat = clamp(C.heat + 10, 0, 100); } C.tre = Math.max(0, C.tre + v); }
    if (e.h) C.heat = clamp(C.heat + e.h, 0, 100);
    if (e.buff) C.buffs.push({ k: e.buff, t: e.time, after: e.after || null });
    if (e.fire != null) { const h = C.houses.find((x) => x.d === e.fire); if (h) h.mgr = null; }
    if (e.scene && G.album) G.album[e.scene] = 1;
    ev(G, "cevdone", { n: o.n, by: G.P[pid] ? G.P[pid].name : "" }); C.ev = null; C.evT = 120 + Math.random() * 120; return true;
  }
  return false;
}
// доход, пока игра была закрыта (у хозяина): половина, не больше 8 часов
export function cityOffline(G) {
  const C = G.city; if (!C || !C.houses.length) return 0;
  const sec = clamp((Date.now() - (C.lastT || Date.now())) / 1000, 0, 8 * 3600);
  const v = Math.floor(cityInc({ ...C, buffs: [] }) * sec * 0.5); C.tre += v; C.lastT = Date.now(); return sec > 120 ? v : 0;
}
export function cityPack(G) {
  const C = G.city; if (!C) return null;
  return { h: C.houses, c: C.cand, t: Math.floor(C.tre), heat: Math.round(C.heat), p: C.perks, ev: C.ev, inc: Math.round(cityInc(C) * 60), bf: C.buffs.length ? Math.round(buffK(C) * 100) / 100 : 1 };
}
export { DISTRICTS };
