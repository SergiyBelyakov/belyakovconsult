// Спільне для сторінок: дані, назви за мовою, кольори, підсумки за роками й допоміжна статистика.
import { D } from './model/data.js';
import { BRAND } from '../../forecast-demo/src/charts.jsx';

export { D, BRAND };
export const YEARS = D.years;
export const LAST = YEARS[YEARS.length - 1];
export const WAR = [2022, 2023, 2024, 2025].filter(y => YEARS.includes(y));
export const yi = y => YEARS.indexOf(y);
export const sum = a => a.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
export const at = (arr, y) => (arr ? arr[yi(y)] : null);
export const sumYears = (arr, ys) => sum(ys.map(y => at(arr, y)));
export const buzz = (ms = 6) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* немає вібрації */ } };

// Україна: рубін бренду. Групи донорів перевірено validate_palette.js (темна тема): сусідні пари розрізняються
// при дальтонізмі; сріблястий лише для «інших» (країни поза DAC). Яскравість бурштинового з бренд-буку без змін.
export const UKR_COL = BRAND.ruby;
export const GROUPS = D.groups;
export const GROUP_COL = { EUI: BRAND.cobalt, USA: BRAND.amber, DACO: BRAND.emerald, MULO: BRAND.violet, NON: BRAND.silver };
export const grpSeries = (key = 'grp') => GROUPS.map(g => D[key][g]);

// Сектори: 13 груп CRS зведені в 7 родин для кольору (перевірено: синій, бірюзовий, бурштиновий, маджента, ціан, фіолетовий
// у такому порядку розрізняються при дальтонізмі; сріблястий для «іншого»).
export const FAMS = ['bs', 'infra', 'hum', 'econ', 'soc', 'gov', 'oth'];
export const FAM_COL = { bs: BRAND.cobalt, infra: BRAND.teal, hum: BRAND.amber, econ: BRAND.magenta, soc: BRAND.cyan, gov: BRAND.violet, oth: BRAND.silver };
export const SEC_FAM = { gbs: 'bs', energy: 'infra', transport: 'infra', water: 'infra', hum: 'hum', econ: 'econ', multi: 'econ', edu: 'soc', health: 'soc', social: 'soc', gov: 'gov', peace: 'gov', other: 'oth' };
export const SEC = D.sectors.groups;
export const SEC_IX = Object.fromEntries(SEC.map((g, j) => [g.id, j]));
export const secCol = id => FAM_COL[SEC_FAM[id]];
export const famSeries = () => FAMS.map(f => D.sectors.years.map((_, t) => sum(SEC.filter(g => SEC_FAM[g.id] === f).map(g => g.v[t]))));

// Типи допомоги CRS: бюджетна підтримка, проєкти, внески у фонди, експерти, стипендії, інше (та сама перевірена послідовність)
export const MODS = D.modal.ids;
export const MOD_COL = { A: BRAND.cobalt, C: BRAND.teal, B: BRAND.amber, D: BRAND.magenta, E: BRAND.cyan, X: BRAND.silver };
// Інструменти: гранти й позики
export const INST_COL = { g: BRAND.teal, l: BRAND.amber };

// Донори
export const DON = D.donors;
export const DIX = Object.fromEntries(DON.map((d, i) => [d.id, i]));
export const dName = (i, lang) => (i == null ? '' : DON[i][lang]);
export const groupOf = d => (d.id === '4EU001' ? 'EUI' : d.id === 'USA' ? 'USA' : d.kind === 'multi' ? 'MULO' : d.oecd ? 'DACO' : 'NON');
// Сума за періодом для донора й показника: q (нетто, ціни бази), g (гранти), l (позики брутто), h (гуманітарна), imp (імпутована багатостороння)
export const dSum = (d, key, ys) => sumYears(d[key], ys);
export const PERIODS = ['2022-2025', ...[...YEARS].reverse().map(String)];
export const periodYears = p => (p === '2022-2025' ? WAR : [+p]);

// Отримувачі
export const REC = D.recipients;
export const RIX = Object.fromEntries(REC.map((r, i) => [r.id, i]));
export const UKR_R = RIX.UKR;
export const rName = (i, lang) => (i == null ? '' : REC[i][lang]);

// Назви кластерів задано вручну за профілями (перевіряти після оновлення даних, див. claude/oecd-aid-demo.md).
// Донори × сектори, k = 6, порядок як у дендрограмі.
export const DK_NAMES = {
  uk: ['Бюджетна підтримка', 'Енергетика й багатогалузеві програми', 'Освіта й гуманітарна допомога', 'Державне управління', 'Гуманітарна допомога й охорона здоров’я', 'Гуманітарна допомога і врядування'],
  en: ['Budget support', 'Energy and multisector programmes', 'Education and humanitarian aid', 'Public administration', 'Humanitarian aid and health', 'Humanitarian aid and governance'],
};
// Отримувачі за профілем допомоги 2022-2025, k = 4 (кластери впорядковано за часткою бюджетної підтримки)
export const RK_NAMES = {
  uk: ['Бюджетна підтримка й позики', 'Інфраструктурні позики', 'Соціальні проєкти', 'Гуманітарні кризи'],
  en: ['Budget support and loans', 'Infrastructure loans', 'Social projects', 'Humanitarian crises'],
};
export const RK_COL = [BRAND.cobalt, BRAND.teal, BRAND.amber, BRAND.magenta];

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const MID = '#2A3342';
// послідовна шкала одного тону: від темного графіту до кольору
export const seq = (t, c = BRAND.cyan) => (!Number.isFinite(t) ? MID : mix('#141B27', c, 0.14 + 0.86 * Math.max(0, Math.min(1, t)) ** 0.8));
export const diverge = t => (!Number.isFinite(t) ? MID : t >= 0 ? mix(MID, BRAND.cyan, Math.min(1, t) ** 0.8) : mix(MID, BRAND.coral, Math.min(1, -t) ** 0.8));
export const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// Пошук за початком назви будь-якою мовою або кодом
export function findIn(list, q, lang, limit = 8) {
  const s = q.trim().toLowerCase(); if (!s) return [];
  const hit = list.map((c, i) => [i, c]).filter(([, c]) => c.uk.toLowerCase().includes(s) || c.en.toLowerCase().includes(s) || c.id.toLowerCase() === s);
  return hit.sort((a, b) => (a[1][lang].toLowerCase().startsWith(s) ? 0 : 1) - (b[1][lang].toLowerCase().startsWith(s) ? 0 : 1)).slice(0, limit).map(([i]) => i);
}
