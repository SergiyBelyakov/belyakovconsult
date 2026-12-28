// Спільне для сторінок демо якості повітря: дані, клітинки 0,125° з cells.json, кольори, назви країн.
import { useEffect, useState } from 'react';
import { D } from './model/data.js';
import { BRAND } from '../../forecast-demo/src/charts.jsx';

export { D, BRAND };
export const VARS = D.vars;                         // ['roads', 'ind', 'pop']
export const MODELS = D.gwr.models;
export const STABLE = MODELS.find(m => m.stable);
export const OPT = MODELS.find(m => m.opt);
export const CELL_MODELS = MODELS.filter(m => D.gwr.cellBws.includes(m.bw));
export const modelOf = bw => MODELS.find(m => m.bw === bw) || STABLE;
export const C3 = D.meta.countries;                 // ['UKR', 'POL', 'SVK', 'HUN', 'ROU', 'MDA']
export const cName = (a3, lang) => ((D.meta.names[a3] || {})[lang === 'en' ? 'en' : 'uk']) || a3;
export const sum = a => a.reduce((s, v) => s + (v || 0), 0);
export const mean = a => (a.length ? sum(a) / a.length : 0);
export const CW = D.meta.res * D.meta.k * D.meta.sc;  // ширина клітинки в одиницях карти (ширина карти 1000)
export const CH = D.meta.res * D.meta.sc;
export const MAPH = D.meta.mapH;

// ---------- клітинки (cells.json; сервер віддає стиснутим) ----------
let CELLS = null, PEND = null;
export function loadCells(base) {
  if (CELLS) return Promise.resolve(CELLS);
  if (!PEND) {
    PEND = fetch(base + 'data/air/cells.json').then(r => { if (!r.ok) throw new Error('cells ' + r.status); return r.json(); }).then(c => {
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
export const NO2C = ['#0F2A4A', '#1F5F8B', '#3FA7A0', '#F2D16B', '#F29E4C', '#E4572E', '#A4133C'];
export const ROADC = ['#121A26', '#33435A', '#7F93AE', '#E6EDF7'];
export const INDC = ['#121A26', '#4B3B2A', '#A0662D', '#F2A541', '#FFE2A8'];
export const POPC = ['#121A26', '#2D3A5C', '#6C5B9E', '#C77DFF', '#F1E3FF'];
export const FIT = ['#1A2230', '#1D4ED8', '#22D3EE', '#E8FBFF'];
export const CNR = ['#0E6E3C', '#2E9E57', '#FAF0C8', '#FFB020', '#D90429'];
export const NS = '#3A4456';
export const COOL = BRAND.cyan, WARM = BRAND.coral;
export const DIV = t => (!Number.isFinite(t) ? NS : t < 0 ? mix('#232B39', '#22D3EE', Math.min(1, -t)) : mix('#232B39', '#FF6B5C', Math.min(1, t)));
export const DIV_STOPS = ['#22D3EE', '#232B39', '#FF6B5C'];
// шкала NO₂: логарифм між межами, щоб і фон, і міста мали відтінки
export const NO2_LO = 10, NO2_HI = 80;
export const no2t = v => (Math.log(Math.max(v, 1)) - Math.log(NO2_LO)) / (Math.log(NO2_HI) - Math.log(NO2_LO));
export const no2Color = v => ramp(NO2C, no2t(v));
