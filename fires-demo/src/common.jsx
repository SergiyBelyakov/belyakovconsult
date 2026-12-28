// Спільне для сторінок демо «Пожежі світу»: дані, проєкція Equal Earth, сітка 1° з grid.bin, кольори, назви.
import { useEffect, useState } from 'react';
import { D } from './model/data.js';
import { BRAND } from '../../forecast-demo/src/charts.jsx';

export { D, BRAND };
export const YEARS = D.meta.years;            // 2003-2025: обидва супутники MODIS
export const TYEARS = D.meta.tyears;          // 2001-2025: лише Terra
export const VYEARS = D.meta.vyears;          // 2012-2025: VIIRS S-NPP
export const NY = YEARS.length;
export const MAP = D.meta.map;                // координати карти: 1000 × h одиниць
export const C = D.countries;
export const CI = Object.fromEntries(C.map((c, i) => [c.id, i]));
export const REG = D.regions;
export const cName = (i, lang) => (i == null || !C[i] ? '' : C[i].name[lang === 'uk' ? 0 : 1]);
export const rName = (i, lang) => (REG[i] ? REG[i].name[lang === 'uk' ? 0 : 1] : '');
export const sum = a => a.reduce((s, v) => s + (v || 0), 0);
export const mean = a => (a.length ? sum(a) / a.length : 0);
export const buzz = (ms = 6) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* немає вібрації */ } };
export const UA_I = CI.UKR;

// ---------- кольори ----------
export const FIRE = ['#5A0010', '#8A0012', '#C00018', '#D90429', '#F2541B', '#FF8A1E', '#FFB020', '#FFD27A', '#FFF3C4'];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export function ramp(stops, t) {
  if (!Number.isFinite(t)) return stops[0];
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1); const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}
export const heat = t => ramp(FIRE, t);
export const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
// регіони: 10 кольорів з бренд-буку і світліші варіації
export const REG_C = [BRAND.cobalt, BRAND.emerald, BRAND.violet, BRAND.silver, BRAND.amber, BRAND.ruby, BRAND.coral, BRAND.magenta, BRAND.cyan, BRAND.teal];
// режими вогню
export const CL_C = [BRAND.ruby, BRAND.amber, BRAND.magenta, BRAND.cyan, BRAND.emerald, BRAND.violet, BRAND.cobalt, BRAND.silver];
// місяці на колі: зима холодна, літо тепле (кругова палітра)
export const MONTH_C = ['#3B82F6', '#5B6CF0', '#8B5CF6', '#C04BD8', '#EC4899', '#F2541B', '#FF8A1E', '#FFB020', '#C9C33A', '#10B981', '#14B8A6', '#22B8E6'];
export const UP = BRAND.coral, DOWN = BRAND.cyan, NS = '#3A4456';

// ---------- проєкція Equal Earth (та сама, що в wb-demo/analysis/worldmap.py) ----------
const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
const raw = (lam, phi) => {
  const th = Math.asin(M * Math.sin(phi)), t2 = th * th, t6 = t2 * t2 * t2;
  return [lam * Math.cos(th) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))), th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))];
};
const XMAX = raw(Math.PI, 0)[0];
const SCALE = 1000 / (2 * XMAX);
const TOP = raw(0, (84 * Math.PI) / 180)[1];
const rad = Math.PI / 180;
export function project(lon, lat) { const [x, y] = raw(lon * rad, lat * rad); return [(x + XMAX) * SCALE, (TOP - y) * SCALE]; }
export function invert(px, py) {
  const x = px / SCALE - XMAX, y = TOP - py / SCALE;
  let l = y;
  for (let i = 0; i < 12; i++) {
    const l2 = l * l, l6 = l2 * l2 * l2;
    const d = (l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2)) - y) / (A1 + 3 * A2 * l2 + l6 * (7 * A3 + 9 * A4 * l2));
    l -= d; if (Math.abs(d) < 1e-9) break;
  }
  const l2 = l * l, l6 = l2 * l2 * l2;
  const lam = (M * x * (A1 + 3 * A2 * l2 + l6 * (7 * A3 + 9 * A4 * l2))) / Math.cos(l);
  const s = Math.sin(l) / M;
  if (Math.abs(s) > 1 || Math.abs(lam) > Math.PI + 1e-9) return null;
  return [lam / rad, Math.asin(s) / rad];
}
// контур земної кулі для тла океану
export const SPHERE = (() => {
  const pts = [];
  for (let la = -57; la <= 84; la += 1) pts.push(project(-180, la));
  for (let la = 84; la >= -57; la -= 1) pts.push(project(180, la));
  return 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
})();

// ---------- сітка 1° з grid.bin ----------
const TYPES = { uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array, int16: Int16Array };
let GRID = null, PENDING = null;
// стиснуті файли (.gz, удвічі-утричі менші) там, де браузер уміє DecompressionStream; інакше сирі .bin.
// Перевірка сигнатури gzip потрібна, бо сервер може сам розпакувати файл за Content-Encoding.
const GZ = typeof DecompressionStream === 'function';
const unzip = b => { const u = new Uint8Array(b, 0, 2); return u[0] === 0x1f && u[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; };
const fetchBin = (base, name) => fetch(base + 'data/' + name + (GZ ? '.gz' : '.bin')).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); }).then(b => (GZ ? unzip(b) : b));
export function loadGrid(base) {
  if (GRID) return Promise.resolve(GRID);
  if (!PENDING) {
    PENDING = fetchBin(base, 'grid').then(buf => {
      const g = { n: D.meta.nCells };
      for (const f of D.meta.gridLayout) g[f.k] = new TYPES[f.t](buf, f.o, f.len);
      // кути клітинок у координатах карти (чотирикутник для кожної клітинки) і пошук за номером
      g.quad = new Float32Array(g.n * 8);
      g.at = new Map();
      for (let i = 0; i < g.n; i++) {
        const id = g.id[i], iy = Math.floor(id / 360), ix = id % 360;
        const la0 = Math.max(-57, iy - 90), la1 = Math.min(84, iy - 89), lo0 = ix - 180, lo1 = ix - 179;
        const p = [project(lo0, la1), project(lo1, la1), project(lo1, la0), project(lo0, la0)];
        for (let k = 0; k < 4; k++) { g.quad[i * 8 + k * 2] = p[k][0]; g.quad[i * 8 + k * 2 + 1] = p[k][1]; }
        g.at.set(id, i);
      }
      GRID = g; return g;
    });
  }
  return PENDING;
}
// VIIRS за клітинками й роками (клітинки в порядку grid, роки D.meta.gridV.years): лише для карти «до і після»
let GRIDV = null, PENDV = null;
export function loadGridV(base) {
  if (GRIDV) return Promise.resolve(GRIDV);
  if (!PENDV) PENDV = fetchBin(base, 'gridv').then(buf => { GRIDV = new Uint32Array(buf); return GRIDV; }).catch(e => { PENDV = null; throw e; });
  return PENDV;
}
export function useGrid(base) {
  const [g, setG] = useState(GRID);
  const [err, setErr] = useState(null);
  useEffect(() => { if (!g) loadGrid(base).then(setG).catch(e => setErr(String(e))); }, []);
  return [g, err];
}
// значення клітинки за рік, сума за всі роки
export const cellYear = (g, i, yi) => g.y[i * NY + yi];
export const cellLat = (g, i) => Math.floor(g.id[i] / 360) - 89.5;
export const cellLon = (g, i) => (g.id[i] % 360) - 179.5;
export const cellArea = (g, i) => { const la = Math.floor(g.id[i] / 360) - 90; return 6371.0088 ** 2 * rad * (Math.sin((la + 1) * rad) - Math.sin(la * rad)) * (g.land[i] / 255); };

// ---------- допоміжне для текстів ----------
export const total = c => sum(c.n);
export const perYear = c => total(c) / NY;
export const topCountries = (n = 10) => C.slice(0, n);
export const share = (a, b) => (b ? (100 * a) / b : 0);
export const GLOBAL_MEAN = mean(D.global.n);
export const argmax = a => a.reduce((bi, v, i) => (v > a[bi] ? i : bi), 0);
export const argmin = a => a.reduce((bi, v, i) => (v < a[bi] ? i : bi), 0);
// кругове середнє місяця за 12 значеннями (0..12)
export function circMonth(v) {
  let c = 0, s = 0, t = 0;
  v.forEach((x, m) => { const a = (2 * Math.PI * (m + 0.5)) / 12; c += x * Math.cos(a); s += x * Math.sin(a); t += x; });
  const ang = Math.atan2(s, c); const mm = (((ang / (2 * Math.PI)) * 12) % 12 + 12) % 12;
  return { m: mm, R: t ? Math.hypot(c, s) / t : 0 };
}
