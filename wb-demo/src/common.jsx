// Спільне для сторінок: дані, назви за мовою, кольори, допоміжна статистика.
import { D } from './model/data.js';
import { BRAND } from '../../forecast-demo/src/charts.jsx';

export { D, BRAND };
export const N = D.countries.length;
export const CI = Object.fromEntries(D.countries.map((c, i) => [c.id, i]));
export const VI = Object.fromEntries(D.vars.map((v, i) => [v.id, v]));
export const UKR = CI.UKR;
export const cName = (i, lang) => (i == null ? '' : D.countries[i][lang]);
export const vName = (id, lang) => VI[id][lang];
export const vUnit = (id, lang) => VI[id][lang === 'uk' ? 'uU' : 'uE'];

// Регіони Світового банку (порядок як у даних) і групи доходу
export const REG_COL = [BRAND.cobalt, BRAND.cyan, BRAND.emerald, BRAND.amber, BRAND.silver, BRAND.violet, BRAND.magenta];
// Кластери впорядковано від найнижчого доходу до найвищого: теплі кольори внизу шкали, холодні вгорі
export const CL_COL = [BRAND.amber, BRAND.magenta, BRAND.emerald, BRAND.cyan, BRAND.cobalt, BRAND.violet, BRAND.silver];
export const POS = BRAND.cyan, NEG = BRAND.coral, MID = '#2A3342', SEL = BRAND.ruby;

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const diverge = t => (!Number.isFinite(t) ? MID : t >= 0 ? mix(MID, POS, Math.min(1, t) ** 0.8) : mix(MID, NEG, Math.min(1, -t) ** 0.8));
export const seq = (t, c = BRAND.cobalt) => (!Number.isFinite(t) ? MID : mix('#141B27', c, 0.12 + 0.88 * Math.max(0, Math.min(1, t)) ** 0.85));
export const buzz = (ms = 6) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* немає вібрації */ } };

// Значення показника: сире або для аналізу (логарифм для скошених)
export const val = (id, i) => D.X[id][i];
export const year = (id, i) => (D.YR[id][i] == null ? null : 2000 + D.YR[id][i]);
export const tval = (id, i) => { const v = D.X[id][i]; if (v == null) return null; return VI[id].log ? Math.log(Math.max(0.05, v)) : v; };
export const fmtV = (fmt, id, v) => (v == null ? '·' : id === 'GDP' ? fmt.usd(v) : fmt.num(v, VI[id].d));

// Перцентиль (0..100) значення серед країн з даними
export function pctRank(id, i) {
  const v = D.X[id][i]; if (v == null) return null;
  let below = 0, eq = 0, n = 0;
  for (const x of D.X[id]) { if (x == null) continue; n++; if (x < v) below++; else if (x === v) eq++; }
  return (100 * (below + 0.5 * eq)) / n;
}
export const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const quant = (a, q) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); if (!s.length) return null; const p = (s.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return s[lo] + (s[hi] - s[lo]) * (p - lo); };

// Лінійна регресія y на x з 95% смугою для середнього
export function fitLine(xs, ys) {
  const pts = xs.map((x, i) => [x, ys[i]]).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  const n = pts.length; if (n < 3) return null;
  const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
  let sxx = 0, sxy = 0, syy = 0; for (const [x, y] of pts) { sxx += (x - mx) ** 2; sxy += (x - mx) * (y - my); syy += (y - my) ** 2; }
  const b = sxy / sxx, a = my - b * mx; let sse = 0; for (const [x, y] of pts) sse += (y - a - b * x) ** 2;
  const s = Math.sqrt(sse / (n - 2)), r = sxy / Math.sqrt(sxx * syy);
  return { a, b, r, r2: r * r, n, band: x => 1.97 * s * Math.sqrt(1 / n + (x - mx) ** 2 / sxx) };
}

// Кластери: назви для k = 5 підібрано вручну за профілями, для інших k будуються з найвиразніших ознак
export const FEAT_WORDS = {
  GDP: { uk: ['високий дохід', 'низький дохід'], en: ['high income', 'low income'] },
  LE: { uk: ['довге життя', 'коротше життя'], en: ['long lives', 'shorter lives'] },
  TFR: { uk: ['висока народжуваність', 'низька народжуваність'], en: ['high fertility', 'low fertility'] },
  U5M: { uk: ['висока дитяча смертність', 'низька дитяча смертність'], en: ['high child mortality', 'low child mortality'] },
  SAN: { uk: ['добра санітарія', 'брак санітарії'], en: ['good sanitation', 'poor sanitation'] },
  ELEC: { uk: ['повна електрифікація', 'брак електрики'], en: ['full electrification', 'lack of power'] },
  NET: { uk: ['багато інтернету', 'мало інтернету'], en: ['high internet use', 'low internet use'] },
  URB: { uk: ['міські', 'сільські'], en: ['urban', 'rural'] },
  OLD: { uk: ['старіння', 'молоде населення'], en: ['ageing', 'young population'] },
  CO2: { uk: ['високі викиди CO₂', 'низькі викиди CO₂'], en: ['high CO₂', 'low CO₂'] },
  AGR: { uk: ['аграрні', 'мало аграрного сектору'], en: ['agrarian', 'little agriculture'] },
  FLFP: { uk: ['жінки активні на ринку праці', 'мало жінок на ринку праці'], en: ['many women at work', 'few women at work'] },
  REN: { uk: ['багато відновлюваної енергії', 'майже без відновлюваної енергії'], en: ['renewables-heavy', 'almost no renewables'] },
};
export const K5_NAMES = {
  uk: ['Аграрні економіки з високою народжуваністю', 'Сільські економіки з низькою зайнятістю жінок', 'Країни середнього доходу', 'Міські економіки на викопному паливі', 'Заможні суспільства, що старіють'],
  en: ['Agrarian, high-fertility economies', 'Rural economies with few women in work', 'Middle-income countries', 'Urban fossil-fuelled economies', 'Wealthy ageing societies'],
};
export function clusterNames(k, lang) {
  const C = D.clus.k[k];
  if (+k === 5) return K5_NAMES[lang];
  const F = D.clus.feat;
  return C.cz.map(z => {
    const top = z.map((v, j) => [v, j]).filter(([, j]) => F[j] !== 'LE').sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 2);
    const w = top.map(([v, j]) => FEAT_WORDS[F[j]][lang][v >= 0 ? 0 : 1]);
    const s = w.join(lang === 'uk' ? ', ' : ', ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  });
}

// Схожі країни: найближчі в просторі стандартизованих ознак кластеризації (з урахуванням заповнених пропусків)
export function zRow(i) {
  const F = D.clus.feat;
  return F.map((f, j) => { const v = tval(f, i); return v == null ? null : (v - D.clus.mu[j]) / D.clus.sd[j]; });
}
export function neighbours(i, n = 5) {
  const zi = zRow(i);
  const out = [];
  for (let j = 0; j < N; j++) {
    if (j === i) continue;
    const zj = zRow(j); let s = 0, m = 0;
    zi.forEach((a, f) => { if (a != null && zj[f] != null) { s += (a - zj[f]) ** 2; m++; } });
    if (m >= 8) out.push([j, Math.sqrt(s / m)]);
  }
  return out.sort((a, b) => a[1] - b[1]).slice(0, n);
}

// Основна модель регресії
export const REG = D.reg;
export const MAIN = REG.models.find(m => m.id === 'm3');
export const coef = id => MAIN.coefs.find(c => c.v === id);
export const regX = (v, i) => (v === 'lnGDP' ? (D.X.GDP[i] == null ? null : Math.log(D.X.GDP[i])) : D.X[v][i]);
export const regMean = v => { const a = []; for (let i = 0; i < N; i++) if (REG.inb[i]) a.push(regX(v, i)); return a.reduce((s, x) => s + x, 0) / a.length; };
export function predictLE(xs) { return MAIN.coefs.reduce((s, c) => s + c.b * (c.v === '_c' ? 1 : xs[c.v]), 0); }
export const REG_VAR = { lnGDP: 'GDP', SAN: 'SAN', HEXP: 'HEXP', MEAS: 'MEAS', HIV: 'HIV' };

// Пошук країни за початком назви будь-якою мовою або кодом
export function findCountries(q, lang, limit = 8) {
  const s = q.trim().toLowerCase(); if (!s) return [];
  const hit = D.countries.map((c, i) => [i, c]).filter(([, c]) => c.uk.toLowerCase().includes(s) || c.en.toLowerCase().includes(s) || c.id.toLowerCase() === s);
  return hit.sort((a, b) => (a[1][lang].toLowerCase().startsWith(s) ? 0 : 1) - (b[1][lang].toLowerCase().startsWith(s) ? 0 : 1)).slice(0, limit).map(([i]) => i);
}
