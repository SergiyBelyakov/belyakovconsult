// Перелік рівнів, героїв і груп рейтингу: спільний для гри в браузері й для функції рейтингу на Cloudflare
// (тут лише дані й прості перевірки, без фізики й малювання, щоб функція не тягнула за собою всю гру).

// Рівні йдуть від легких до складних: сім легких трас, сім середніх, сім складних,
// а після них сім трас «Адіще». Легкі їдуть зі звичайними правилами (контрольні точки, спокійний режим),
// середні, складні й Адіще з правилами ігор 90-х (одне життя, баг убиває, жорстке приземлення, ліміт часу)
export const MAIN_IDS = ['trend', 'hist', 'season', 'pareto', 'plan', 'weekday', 'cohorts',
  'outliers', 'axis', 'stacked', 'waterfall', 'drawdown', 'abtest', 'drift',
  'log', 'control', 'multiples', 'forecast', 'cash', 'sprint', 'lag'];
export const HELL_IDS = ['candles', 'gantt', 'tunnel', 'saw', 'crypto', 'sla', 'minute'];
export const LEVEL_IDS = [...MAIN_IDS, ...HELL_IDS];
export const DIFF = Object.fromEntries(LEVEL_IDS.map((id, k) => [id, Math.floor(k / 7) + 1]));
export const CHAR_IDS = ['cat', 'capy', 'head'];

// Групи рейтингу: кожна група складності окремо, «Адіще» окремо і всі 21 основний рівень разом
export const SCOPE_IDS = ['d1', 'd2', 'd3', 'd4', 'all'];
export const SCOPES = {
  d1: LEVEL_IDS.filter(id => DIFF[id] === 1),
  d2: LEVEL_IDS.filter(id => DIFF[id] === 2),
  d3: LEVEL_IDS.filter(id => DIFF[id] === 3),
  d4: HELL_IDS,
  all: MAIN_IDS,
};
// Сезон рейтингу: після зміни трас і складності (грудень 2026) старі результати не порівнюються з новими
export const SEASON = 2;
export const scopesOf = id => SCOPE_IDS.filter(sc => SCOPES[sc].includes(id));

// Правила груп. strict: одне життя без контрольних точок, баг убиває з першого дотику, ліміт часу, без спокійного режиму;
// land: удар колеса об трасу швидше за land м/с розбиває героя; cool: лазер перегрівається на cool с між пострілами.
// Складність груп підібрано ботом-«людиною» (сценарій перевірки в scooter-cat/check): середня кількість спроб до чистого заїзду
// у середніх трас як у колишнього Адіща, у складних на 25% більше, в Адіщі вдвічі більше
export const RULES = {
  1: { strict: false, land: Infinity, cool: 0.28 },
  2: { strict: true, land: 7, cool: 0.8 },
  3: { strict: true, land: 6.5, cool: 0.9 },
  4: { strict: true, land: 6, cool: 1 },
};
export const rulesOf = id => RULES[DIFF[id]];

// Найкоротший правдоподібний час рівня, с: у легких 75% часу автопілота на граничній швидкості (котик, 13,5 м/с),
// у трасах з правилами 90-х близько 65% найшвидшого проходу автопілота без падіння.
// Швидший результат у рейтинг не приймається: так виглядає підправлений у консолі час, а не заїзд.
// Значення пише сценарій калібрування (scooter-cat/check/calibrate.mjs).
export const FLOOR = /*FLOOR*/{ trend: 18, hist: 11, season: 16, pareto: 11, plan: 10, weekday: 19, cohorts: 12, outliers: 15, axis: 11, stacked: 14, waterfall: 8, drawdown: 16, abtest: 10, drift: 11, log: 19, control: 13, multiples: 11, forecast: 21, cash: 11, sprint: 8, lag: 19, candles: 13, gantt: 9, tunnel: 12, saw: 13, crypto: 14, sla: 12, minute: 20 }/*/FLOOR*/;
export const CEIL = 3600;

// Ліміт часу трас із правилами 90-х, с (не встиг, і траса спочатку)
export const LIMIT = /*LIMIT*/{ outliers: 39, axis: 29, stacked: 37, waterfall: 23, drawdown: 41, abtest: 27, drift: 30, log: 46, control: 31, multiples: 27, forecast: 49, cash: 26, sprint: 19, lag: 46, candles: 31, gantt: 22, tunnel: 27, saw: 29, crypto: 33, sla: 27, minute: 55 }/*/LIMIT*/;

// Нік: від 2 до 20 символів, літери будь-якої абетки, цифри, пробіл і _ - . ' ; без посилань і лайки
// (корені підібрано так, щоб не чіпати звичайні слова: «команда», «Себастьян», «педикюр», «сукупність»)
const ROOTS = ['хуй', 'хує', 'хуе', 'хуї', 'хуя', 'пизд', 'пізд', 'ебан', 'ебат', 'ебал', 'ебло', 'еблан', 'ёбан', 'їбан', 'їбат', 'їбал', 'єбан', 'єбат', 'єбал',
  'бля', 'сука', 'суки', 'мудак', 'мудил', 'підор', 'пидор', 'підар', 'пидар', 'залуп', 'шлюх', 'гандон', 'дроч',
  'fuck', 'shit', 'cunt', 'pussy', 'nigg', 'fagg', 'whore', 'bitch', 'porn', 'hitler'];
const LOOK = { a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', x: 'х', y: 'у', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в', i: 'і', '0': 'о', '3': 'з', '4': 'ч', '6': 'б', '@': 'а' };
export function cleanNick(raw) {
  const s = String(raw == null ? '' : raw).normalize('NFC').replace(/\s+/g, ' ').trim();
  if ([...s].length < 2 || [...s].length > 20) return { ok: false, why: 'length' };
  if (!/^[\p{L}\p{N} _.'’-]+$/u.test(s)) return { ok: false, why: 'chars' };
  const low = s.toLowerCase();
  if (/(https?|www|\.(com|net|org|ua|ru|io|me|xyz|top|site|shop)\b|t\.me|@)/.test(low)) return { ok: false, why: 'link' };
  const flat = low.replace(/[\s_.'’-]+/g, '');
  const cyr = [...flat].map(ch => LOOK[ch] || ch).join('');
  const lat = flat.replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/@/g, 'a');
  if (ROOTS.some(r => flat.includes(r) || cyr.includes(r) || lat.includes(r))) return { ok: false, why: 'word' };
  return { ok: true, nick: s };
}
