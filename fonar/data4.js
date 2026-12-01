// «Красный фонарь» v8 — данные развития: районы, девушки, гости, станции, улучшения, задания дня.
// Все персонажи — взрослые (21+). Откровенных сцен нет: на их месте заглушки с ID, задумка — в ART4 (по ID).

// станции: что производят и как выглядят. Предмет: l бельё, b шампанское, d ужин, f цветы, s сигары
export const STATIONS = {
  laundry: { n: "Прачечная", ic: "🫧", it: "l", itN: "бельё", t: 2.4, max: 8, col: "#bcd4de", floor: "#d8e4ea" },
  bar: { n: "Бар", ic: "🍾", it: "b", itN: "шампанское", t: 3.2, max: 6, col: "#6a3020", floor: "#4a2a1e" },
  kitchen: { n: "Кухня", ic: "🍽", it: "d", itN: "ужин", t: 3.6, max: 6, col: "#e8d8b0", floor: "#c8b890" },
  flowers: { n: "Оранжерея", ic: "💐", it: "f", itN: "цветы", t: 3.4, max: 6, col: "#b8e0b0", floor: "#8ab87a" },
  cigars: { n: "Сигарная", ic: "🚬", it: "s", itN: "сигары", t: 4.0, max: 6, col: "#4a3424", floor: "#3a2a1a" },
};
export const ITEM_IC = { l: "🧺", b: "🍾", d: "🍽", f: "💐", s: "🚬" };
// гости: пол — во что одеты, req — что должно стоять в номере, k — множитель оплаты
export const GUESTS = {
  sailor: { n: "Моряк", coat: "#2f4f7f", hat: "#f2f2f2", hatType: "sailor", k: 1, req: "" },
  student: { n: "Студент", coat: "#5f7f4f", hat: "#2f5f3f", hatType: "cap", k: 0.85, req: "" },
  rich: { n: "Богач", coat: "#2a2430", hat: "#141018", hatType: "top", k: 1.3, req: "" },
  vip: { n: "VIP", ic: "👑", coat: "#5a1f2a", hat: "#d9a93a", hatType: "top", k: 3, req: "b" },
  gourmet: { n: "Гурман", ic: "🍽", coat: "#7a5a2a", hat: "#f2ead0", hatType: "cap", k: 2.6, req: "d", fat: true },
  romantic: { n: "Романтик", ic: "💐", coat: "#6a3a7a", hat: "#3a1a4a", hatType: "top", k: 2.6, req: "f" },
  magnate: { n: "Магнат", ic: "🚬", coat: "#1a1a1a", hat: "#3a2a1a", hatType: "top", k: 3.6, req: "s", fat: true },
  prince: { n: "Князь", ic: "🤴", coat: "#e8e0d0", hat: "#d9a93a", hatType: "top", k: 6, req: "bf" },
  special: { n: "Особый гость", ic: "⭐", coat: "#8a1a2a", hat: "#ffd34d", hatType: "top", k: 5, req: "" },
};

// районы: каждый — новое заведение, своя тема, новая станция и новый гость
export const DISTRICTS = [
  { id: "port", n: "Портовый переулок", mult: 1, rooms: 6, left: ["laundry"], right: ["bar"], guests: ["vip"], wall: "#8a1a30", wall2: "#9a2438", floor: 26, carpet: "#a8132e", news: "бар и VIP 👑" },
  { id: "blvd", n: "Бульвар", mult: 3.5, rooms: 7, left: ["laundry", "kitchen"], right: ["bar"], guests: ["vip", "gourmet"], wall: "#1f4a5a", wall2: "#2a5a6a", floor: 30, carpet: "#1a6a6a", news: "кухня и гурманы 🍽" },
  { id: "theatre", n: "Театральный квартал", mult: 12, rooms: 7, left: ["laundry", "flowers"], right: ["bar", "kitchen"], guests: ["vip", "gourmet", "romantic"], wall: "#4a1f5a", wall2: "#5a2a6a", floor: 18, carpet: "#6a1a7a", news: "оранжерея и романтики 💐" },
  { id: "quay", n: "Набережная", mult: 40, rooms: 8, left: ["laundry", "kitchen"], right: ["bar", "cigars"], guests: ["vip", "gourmet", "magnate"], wall: "#2a3a2a", wall2: "#3a4a34", floor: 34, carpet: "#3a5a2a", news: "сигарная и магнаты 🚬" },
  { id: "hill", n: "Особняк на холме", mult: 130, rooms: 8, left: ["laundry", "flowers", "kitchen"], right: ["bar", "cigars"], guests: ["vip", "gourmet", "romantic", "magnate", "prince"], wall: "#5a4a1a", wall2: "#6a5a24", floor: 40, carpet: "#8a6a10", news: "князья 🤴 — им нужно шампанское и цветы" },
];

// помощники: maid — бельё, door — ведёт гостей, coll — собирает деньги, runner — носит предмет со станции (it)
export const HELPERS = {
  maid: { n: "Горничная", ic: "🧹", girl: true, dress: "#1a1a22", hair: "#3a2418", style: "bun" },
  door: { n: "Швейцар", ic: "🎩", coat: "#8a1a2a", hatType: "cap", hat: "#8a1a2a" },
  coll: { n: "Инкассатор", ic: "💼", coat: "#2a5a3a", hatType: "cap", hat: "#1a3a2a" },
  waiter: { n: "Официант", ic: "🤵", it: "b", coat: "#141418", hatType: "none", hair: "#1a1a1a" },
  cook: { n: "Повар", ic: "👨‍🍳", it: "d", coat: "#f2f2f2", hatType: "cap", hat: "#ffffff" },
  florist: { n: "Цветочница", ic: "🌷", it: "f", girl: true, dress: "#5a9a4a", hair: "#a05a2a", style: "long" },
  boy: { n: "Посыльный", ic: "🧒", it: "s", coat: "#6a2a1a", hatType: "cap", hat: "#6a2a1a" },
};
export const RUNNER_OF = { b: "waiter", d: "cook", f: "florist", s: "boy" };

// гардероб (общий на банду, переходит из района в район). max растёт на ext с каждым районом
export const WARD = {
  bag: { n: "Сумка", ic: "👜", d: "носишь больше", max: 6, ext: 2, base: 30, mult: 1.6 },
  shoes: { n: "Туфли", ic: "👞", d: "бегаешь быстрее", max: 4, ext: 1, base: 50, mult: 1.85 },
  charm: { n: "Обаяние", ic: "🌹", d: "ведёшь больше гостей", max: 3, ext: 1, base: 60, mult: 2.0 },
  reach: { n: "Длинные руки", ic: "🖐", d: "деньги и предметы — издалека", max: 2, ext: 1, base: 90, mult: 2.1 },
  voice: { n: "Голос", ic: "📣", d: "зазываешь прохожих дальше и быстрее", max: 3, ext: 1, base: 70, mult: 2.0, street: true },
};
// комната персонала: общие улучшения всех помощников
export const CREW = {
  crewCap: { n: "Тележки", ic: "🛒", d: "помощники носят больше", max: 4, ext: 2, base: 120, mult: 1.7 },
  crewSpd: { n: "Удобная обувь", ic: "👟", d: "помощники быстрее", max: 4, ext: 1, base: 150, mult: 1.75 },
};
export const ROOM_LV = { max: 5, k: [0.9, 2, 4, 8] };      // цена уровня номера = цена номера × k
export const HELPER_LV = { max: 5, base: 0.6, mult: 1.9 };  // цена уровня помощника = цена найма × base × mult^lv
export const GIRL_XP = [0, 8, 25, 60, 120];                  // опыт для уровней 1..5

// девушки: по 8 на район
const NAMES = ["Лола", "Мими", "Вивьен", "Кармен", "Сюзи", "Ирэн", "Нина", "Белль", "Одетта", "Тара", "Леа", "Марго", "Жози", "Роза", "Алиса", "Дафна", "Зара", "Ивонна", "Клео", "Люсиль", "Мона", "Нелли", "Ориана", "Пэгги", "Рита", "Сесиль", "Тильда", "Ульяна", "Фрида", "Хлоя", "Эльза", "Ава", "Беатрис", "Вера", "Габи", "Диана", "Ева", "Жанна", "Ингрид", "Камилла"];
const DRESS = ["#d7263d", "#ff8fc7", "#1f8f7a", "#8f1f4f", "#b98cff", "#e8e2d0", "#ff6a2a", "#9fd8ff", "#2a2a6f", "#c9a12a", "#ffd0a0", "#5a0f2a"];
const HAIR = ["#1a1214", "#f1d27a", "#3b2418", "#2a1a10", "#e8a25a", "#141414", "#7a2a1a", "#f6e7b0", "#c9c9c9", "#5a3a22"];
const STYLE = ["bob", "curls", "long", "bun"];
export const GIRLS4 = NAMES.map((n, i) => ({ id: "g" + String(i + 1).padStart(2, "0"), n, dress: DRESS[(i * 5) % DRESS.length], dress2: DRESS[(i * 5 + 3) % DRESS.length], hair: HAIR[(i * 3) % HAIR.length], style: STYLE[(i * 7) % 4], d: Math.floor(i / 8) }));
export const girlsOf = (d) => GIRLS4.filter((g) => g.d === d);
export const sceneId = (g, lv) => `SC18-${DISTRICTS[g.d].id.toUpperCase()}-${g.id.toUpperCase()}-${lv}`;
// реестр арта v8: персонажи и сцены-заглушки (описание задумки по ID)
export const ART4 = {};
GIRLS4.forEach((g) => {
  ART4["CH4-" + g.id.toUpperCase()] = { d: g.d, k: "Персонаж", where: `${DISTRICTS[g.d].n}, номер ${g.n}`, idea: `${g.n}: стиль 1920-х, платье цвета ${g.dress}, причёска ${g.style}. Поза у входа в номер: зовёт гостя. Наряд 2 (с 3-го уровня) — цвет ${g.dress2}, наряд 3 (5-й уровень) — вечерний с золотом.` };
  for (let lv = 2; lv <= 5; lv++) ART4[sceneId(g, lv)] = { d: g.d, k: "Сцена 18+", where: `${DISTRICTS[g.d].n}, ${g.n} достигла ${lv}-го уровня`, idea: [`Первая встреча: ${g.n} и гость в номере, мягкий красный свет, 3–4 кадра петлёй.`, `${g.n} в новом наряде, игривая сцена, гость в шляпе, утренний свет.`, `Смелая сцена: ${g.n} у балдахина, тени от свечей.`, `Финальная сцена: ${g.n} в вечернем платье с золотом — «звезда дома».`][lv - 2] };
});

// задания дня: тип, цель, сколько платят (в «доходах ночи» района)
export const DAILY = [
  { id: "serve", n: "Обслужить гостей", ic: "🛏", goal: [30, 50, 80] },
  { id: "earn", n: "Заработать", ic: "💵", goal: [600, 1200, 2500], money: true },
  { id: "special", n: "Принять особых гостей ⭐", ic: "⭐", goal: [2, 4, 6] },
  { id: "req", n: "Гостей с заказом (👑🍽💐🚬)", ic: "👑", goal: [6, 12, 20] },
  { id: "clean", n: "Застелить номеров", ic: "🧺", goal: [15, 30, 50] },
  { id: "upg", n: "Купить улучшений", ic: "⬆️", goal: [5, 10, 15] },
  { id: "lure", n: "Заманить прохожих с улицы", ic: "📣", goal: [15, 30, 50] },
];
// окружение, станции, помощники и новые гости — тоже по ID
DISTRICTS.forEach((D, i) => { ART4[`ENV4-${D.id.toUpperCase()}`] = { d: i, k: "Окружение", where: `${D.n}, зал`, idea: `Зал заведения в разрезе (вид сверху-спереди): задняя стена с нишами-номерами, обои цвета ${D.wall}, ковровая дорожка ${D.carpet}, вход с неоновой вывеской «Красный фонарь» внизу. Новое в районе: ${D.news}.` }; });
const ST_IDEA = { laundry: "Ниша-прачечная: две стиральные машины 1920-х с круглыми люками, стол со стопками белого белья.", bar: "Барная стойка, полки с бутылками шампанского, ведёрко со льдом.", kitchen: "Кухня: чёрная плита, кастрюли с паром, тарелки под серебряными колпаками.", flowers: "Оранжерея: горшки с розами и пионами, букеты в крафтовой бумаге.", cigars: "Сигарная: шкаф-хьюмидор, коробки сигар, кожаное кресло." };
for (const k in ST_IDEA) ART4[`ST4-${k.toUpperCase()}`] = { d: -1, k: "Окружение", where: `Станция «${STATIONS[k].n}»`, idea: ST_IDEA[k] };
const H_IDEA = { maid: "Горничная в чёрном платье с белым передником и наколкой, стопка белья в руках.", door: "Швейцар в бордовой ливрее с золотыми пуговицами и фуражке, ведёт гостя под локоть.", coll: "Инкассатор в зелёном сюртуке и кепи, кожаный саквояж с деньгами.", waiter: "Официант во фраке с бабочкой, бутылка шампанского на подносе.", cook: "Повар в белом кителе и колпаке, блюдо под колпаком.", florist: "Цветочница в зелёном платье, корзина с букетами.", boy: "Молодой посыльный (21+) в коричневой форме и кепи, коробка сигар." };
for (const k in H_IDEA) ART4[`HL4-${k.toUpperCase()}`] = { d: -1, k: "Персонаж", where: `Помощник «${HELPERS[k].n}», уровни ★1–★5 (на ★3 и ★5 — форма богаче)`, idea: H_IDEA[k] };
const G_IDEA = { gourmet: "Гурман: полный господин в светлом костюме, салфетка за воротником.", romantic: "Романтик: худой поэт в фиолетовом пальто и цилиндре, розу держит в зубах.", magnate: "Магнат: тучный делец в чёрном, золотая цепочка часов, сигара.", prince: "Князь: светлый мундир с эполетами, лента через плечо.", special: "Особый гость ⭐: человек в маске и плаще — приходит к конкретной девушке." };
for (const k in G_IDEA) ART4[`CL4-${k.toUpperCase()}`] = { d: -1, k: "Персонаж", where: `Гость «${GUESTS[k].n}»`, idea: G_IDEA[k] };
