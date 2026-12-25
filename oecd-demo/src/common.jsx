// Спільне для сторінок демо «Дані ОЕСР: 9 питань»: дані, назви за мовою, кольори, допоміжна статистика.
import { D } from './model/data.js';
import { BRAND } from '../../forecast-demo/src/charts.jsx';

export { D, BRAND };
export const YEARS = D.q2.years;                 // 2000-2025, частина про працю
export const AY = D.q6.years;                    // 2000-2035, частина про їжу (з 2026 року прогноз OECD-FAO)
export const BASE = D.meta.base;                 // останній рік історії в Agricultural Outlook
export const OECD = D.meta.oecd;
export const EUROPE = new Set(D.meta.europe);
export const EU27 = new Set(D.meta.eu);
export const cName = (id, lang) => (id == null ? '' : (D.names[id] ? D.names[id][lang === 'uk' ? 0 : 1] : id));
export const SEL = BRAND.ruby, UA = BRAND.ruby;
export const MID = '#2A3342', NODATA = '#1B2230';

// Складові податкового клина
export const WEDGE = [
  { k: 'it', c: BRAND.amber }, { k: 'ee', c: BRAND.cyan }, { k: 'er', c: BRAND.cobalt },
];
export const NET_C = '#DCE3EC';
// Культури Agricultural Outlook
export const CROP_C = { wheat: BRAND.amber, maize: BRAND.teal, barley: BRAND.silver, sun: BRAND.magenta, vegoil: BRAND.violet, meal: BRAND.cobalt, soy: BRAND.emerald, rice: BRAND.pale };
export const CROPS6 = ['wheat', 'maize', 'barley', 'sun', 'vegoil', 'meal'];
// Моделі часових рядів
export const MODEL_C = { drift: BRAND.slate, drift10: BRAND.pale, holt: BRAND.teal, arima: BRAND.amber, ens: BRAND.magenta };
export const CL_C = [BRAND.cyan, BRAND.amber, BRAND.magenta, BRAND.emerald, BRAND.violet];

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const seq = (t, c = BRAND.cobalt) => (!Number.isFinite(t) ? NODATA : mix('#141B27', c, 0.14 + 0.86 * Math.max(0, Math.min(1, t)) ** 0.85));
export const diverge = t => (!Number.isFinite(t) ? MID : t >= 0 ? mix(MID, BRAND.cyan, Math.min(1, t) ** 0.8) : mix(MID, BRAND.coral, Math.min(1, -t) ** 0.8));
export const buzz = (ms = 6) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* немає вібрації */ } };

export const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const last = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return [i, a[i]]; return [null, null]; };
export const byId = rows => Object.fromEntries(rows.map(r => [r.id, r]));
export const sum = a => a.reduce((s, v) => s + (v || 0), 0);
export const yi = y => AY.indexOf(y);

// Опції вибору країни ОЕСР (за алфавітом мови інтерфейсу)
export const oecdOptions = (lang, extra = []) => [...extra, ...OECD.map(id => ({ value: id, label: cName(id, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang))];
export const entOptions = (lang, ids) => ids.map(id => ({ value: id, label: cName(id, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang));

// Похідні показники, що часто потрібні в текстах
export const Q1R = byId(D.q1.rows);
export const Q4R = byId(D.q4.rows);
export const Q5R = byId(D.q5.rows);
export const q2Fall = () => D.q2.nFall22;
export const top5share35 = () => {
  const j = yi(2035), w = D.q9.wex[j];
  const s = D.q9.top35.slice(0, 5).reduce((a, e) => a + D.q9.rows[e].ex[j], 0);
  return { ids: D.q9.top35.slice(0, 5), pct: (100 * s) / w };
};
export const hoursGap = (a = 'MEX', b = 'DEU') => {
  const P = byId(D.q3.pts); return { h: P[a].h - P[b].h, ratio: P[b].w / P[a].w, a: P[a], b: P[b] };
};
// Найбільший розрив цін і доходів з 2015 року
export const housingGap = () => D.q4.rows.filter(r => r.g15 != null && r.inc15 != null).sort((a, b) => (b.g15 - b.inc15) - (a.g15 - a.inc15))[0];
export const gapDays = id => Q5R[id]?.days;
export const lossRange = () => {
  const t = D.q7.cf.total.qp; return { ets: t.lossEts, lo: Math.min(t.lossNaive, t.lossEts, t.lossOecd), hi: Math.max(t.lossNaive, t.lossEts, t.lossOecd), oecd: t.lossOecd, naive: t.lossNaive };
};
// Рядок для підписів: «2025» або «2026-2030»
export const span = (a, b) => (a === b ? String(a) : `${a}-${b}`);
