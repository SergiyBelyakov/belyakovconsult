// Спільне для сторінок демо геозваженої регресії: дані, клітинки 500 м з cells.json, кольори, підписи.
import { useEffect, useState } from 'react';
import { D } from './model/data.js';
import { BRAND } from '../../forecast-demo/src/charts.jsx';

export { D, BRAND };
export const VARS = D.vars;                         // ['ndvi', 'ndbi', 'built']
export const MODELS = D.gwr.models;
export const STABLE = MODELS.find(m => m.stable);
export const OPT = MODELS.find(m => m.opt);
export const modelOf = bw => MODELS.find(m => m.bw === bw) || STABLE;
export const sum = a => a.reduce((s, v) => s + (v || 0), 0);
export const mean = a => (a.length ? sum(a) / a.length : 0);
export const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
export const SC = 1000 / (D.meta.x1 - D.meta.x0);   // одиниці карти: ширина 1000
export const CELL = D.meta.cell * SC;

// ---------- клітинки 500 м (cells.json, ~1,4 МБ без стиснення; сервер віддає стиснутим) ----------
let CELLS = null, PEND = null;
export function loadCells(base) {
  if (CELLS) return Promise.resolve(CELLS);
  if (!PEND) {
    PEND = fetch(base + 'data/heat/cells.json').then(r => { if (!r.ok) throw new Error('cells ' + r.status); return r.json(); }).then(c => {
      c.at = new Map(c.c.map((x, i) => [x * 1000 + c.r[i], i]));
      CELLS = c; return c;
    }).catch(e => { PEND = null; throw e; });
  }
  return PEND;
}
export function useCells(base) {
  const [c, setC] = useState(CELLS);
  const [err, setErr] = useState(null);
  useEffect(() => { if (!c) loadCells(base).then(setC).catch(e => setErr(String(e))); }, []);
  return [c, err];
}

// ---------- кольори ----------
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export function ramp(stops, t) {
  if (!Number.isFinite(t)) return stops[0];
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1); const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}
export const HEAT = ['#1E3A8A', '#2563EB', '#22D3EE', '#FAF0C8', '#FFB020', '#F2541B', '#A60324'];
export const GREEN = ['#7A5A3C', '#C8BE78', '#8BC34A', '#2E9E57', '#0E6E3C'];
export const GRAY = ['#2A3140', '#9AA4B5', '#F4F6F8'];
export const CONCRETE = ['#123524', '#40594A', '#8A8C7E', '#C9BFA5', '#F6EAD2'];   // NDBI: від зелені до бетону
export const SEAL = ['#16202E', '#4A2A3A', '#8E1B33', '#D90429', '#FF8C9E'];       // частка непроникної поверхні
export const FIT = ['#1A2230', '#1D4ED8', '#22D3EE', '#E8FBFF'];                  // локальне R²
export const CNR = ['#0E6E3C', '#2E9E57', '#FAF0C8', '#FFB020', '#D90429'];       // число обумовленості
export const COOL = BRAND.cyan, WARM = BRAND.coral, NS = '#3A4456';
export const DIV = t => (!Number.isFinite(t) ? NS : t < 0 ? mix('#232B39', '#22D3EE', Math.min(1, -t)) : mix('#232B39', '#FF6B5C', Math.min(1, t)));
export const DIV_STOPS = ['#22D3EE', '#232B39', '#FF6B5C'];
export const DIST = D.districts.map(d => d.name);
export const distName = (i, lang) => {
  if (i == null || i < 0) return '';
  const p = D.paths.districts.find(x => x.name === DIST[i]);
  return lang === 'en' && p && p.en ? p.en.replace(/ district$/i, ' District') : DIST[i];
};
