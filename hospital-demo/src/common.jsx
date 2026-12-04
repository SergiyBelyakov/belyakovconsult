// Спільне для сторінок: назви за мовою, кольори балів, вібрація, підказка.
import { BLOCKS, INDICATORS } from './model/catalog.js';
import { HOSPITALS, TYPES, DISTRICTS } from './model/data.js';

export const hName = (h, lang) => HOSPITALS[h][lang];
// коротка назва без «Лікарня м.» для щільних графіків
export const hShort = (h, lang) => HOSPITALS[h][lang].replace(/^Лікарня м\. /, '').replace(/ hospital$/, '').replace('Обласна клінічна лікарня', 'Обласна клінічна').replace('Regional clinical hospital', 'Regional clinical');
export const bName = (k, lang, short) => BLOCKS[k][short ? lang + 'S' : lang];
export const iName = (i, lang) => INDICATORS[i][lang];
export const iUnit = (i, lang) => INDICATORS[i][lang + 'U'];
export const tName = (t, lang) => TYPES[t][lang];
export const dName = (d, lang) => DISTRICTS.find(x => x.id === d)[lang];
export const buzz = (ms = 8) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* немає вібрації */ } };

// Шкала балу 0..100: від Coral через графіт до Cyan (як полярність у демо продажів)
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const scoreColor = s => {
  if (!Number.isFinite(s)) return '#2A3342';
  const t = (s - 50) / 50;
  return t >= 0 ? mix('#3A4352', '#22D3EE', Math.min(1, t) ** 0.85) : mix('#3A4352', '#FF6B6B', Math.min(1, -t) ** 0.85);
};
export const valFmt = (fmt, i, v) => (v == null ? '·' : fmt.num(v, INDICATORS[i].d));
export const dirText = (T, i) => { const x = INDICATORS[i]; return x.dir === 1 ? T.dirUp : x.dir === -1 ? T.dirDown : T.dirTarget(x.opt); };
export const weightPct = bw => { const s = bw.reduce((a, b) => a + b, 0) || 1; return bw.map(w => (100 * w) / s); };
