// Детермінований генератор: однакові дані в кожного відвідувача
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    // вибір за вагами: [[значення, вага], ...]
    weighted: (pairs) => { const s = pairs.reduce((x, [, w]) => x + w, 0); let u = next() * s; for (const [v, w] of pairs) { if ((u -= w) < 0) return v; } return pairs[pairs.length - 1][0]; },
    normal: (mu = 0, sd = 1) => { const u = 1 - next(), v = next(); return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
    logn: (median, spread) => median * Math.exp(r.normal(0, spread)),
  };
  return r;
}

const DAY = 86400000;
export const toDate = (ms) => new Date(ms).toISOString().slice(0, 10);
export const ms = (iso) => Date.parse(iso + 'T00:00:00Z');
export const addDays = (iso, n) => toDate(ms(iso) + n * DAY);
export const daysBetween = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
export const randDate = (r, from, to) => toDate(ms(from) + Math.floor(r.next() * (daysBetween(from, to) + 1)) * DAY);
export const round2 = (x) => Math.round(x * 100) / 100;

// Імена: [укр, англ]. Чоловічі й жіночі прізвища на -енко, -чук однакові; на -ський змінюються
const MALE = [['Олександр', 'Oleksandr'], ['Андрій', 'Andrii'], ['Іван', 'Ivan'], ['Максим', 'Maksym'], ['Дмитро', 'Dmytro'], ['Сергій', 'Serhii'], ['Богдан', 'Bohdan'], ['Василь', 'Vasyl'], ['Петро', 'Petro'], ['Микола', 'Mykola'], ['Юрій', 'Yurii'], ['Тарас', 'Taras'], ['Олег', 'Oleh'], ['Роман', 'Roman'], ['Віктор', 'Viktor'], ['Ігор', 'Ihor']];
const FEMALE = [['Олена', 'Olena'], ['Наталія', 'Nataliia'], ['Ірина', 'Iryna'], ['Оксана', 'Oksana'], ['Тетяна', 'Tetiana'], ['Марія', 'Mariia'], ['Ганна', 'Hanna'], ['Юлія', 'Yuliia'], ['Катерина', 'Kateryna'], ['Софія', 'Sofiia'], ['Людмила', 'Liudmyla'], ['Світлана', 'Svitlana'], ['Вікторія', 'Viktoriia'], ['Дарина', 'Daryna'], ['Галина', 'Halyna'], ['Валентина', 'Valentyna']];
const SURN = [['Коваленко', 'Kovalenko'], ['Бондаренко', 'Bondarenko'], ['Ткаченко', 'Tkachenko'], ['Шевченко', 'Shevchenko'], ['Кравченко', 'Kravchenko'], ['Олійник', 'Oliinyk'], ['Мельник', 'Melnyk'], ['Поліщук', 'Polishchuk'], ['Ковальчук', 'Kovalchuk'], ['Лисенко', 'Lysenko'], ['Мороз', 'Moroz'], ['Петренко', 'Petrenko'], ['Савченко', 'Savchenko'], ['Руденко', 'Rudenko'], ['Марченко', 'Marchenko'], ['Ткачук', 'Tkachuk'], ['Гнатюк', 'Hnatiuk'], ['Пономаренко', 'Ponomarenko'], ['Литвин', 'Lytvyn'], ['Захарчук', 'Zakharchuk'], ['Кузьменко', 'Kuzmenko'], ['Гончаренко', 'Honcharenko'], ['Сидоренко', 'Sydorenko'], ['Павленко', 'Pavlenko'], ['Романюк', 'Romaniuk'], ['Демченко', 'Demchenko'], ['Вовк', 'Vovk'], ['Харченко', 'Kharchenko'], ['Карпенко', 'Karpenko'], ['Остапчук', 'Ostapchuk']];

export function person(r, lang, sex) {
  const s = sex || (r.chance(0.52) ? 'F' : 'M');
  const [fu, fe] = r.pick(s === 'F' ? FEMALE : MALE);
  const [su, se] = r.pick(SURN);
  return { sex: s, name: lang === 'uk' ? `${su} ${fu}` : `${se} ${fe}`, latin: `${fe}.${se}`.toLowerCase() };
}

// Перекладна мітка: [укр, англ]
export const L = (lang, pair) => (lang === 'uk' ? pair[0] : pair[1]);
