// Спільне для сторінок демо повені на Дністрі: дані, щоденні ряди (series.json), кадри снігу MODIS, кольори, дати.
import { useEffect, useState } from 'react';
import { D } from './model/data.js';
import { BRAND } from '../../forecast-demo/src/charts.jsx';

export { D, BRAND };
export const FOCAL = D.meta.focal;

// ---------- дати ----------
export const dayMs = 86400000;
export const isoAdd = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * dayMs).toISOString().slice(0, 10);
export const isoDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / dayMs);
export const ymd = s => (s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : s);

// ---------- моделі й кольори ----------
export const RUNOFF = ['clim', 'gr4j', 'gr4j_cn', 'gr4j_cn_modis', 'gbm', 'gbm_modis'];
export const RCOL = { obs: BRAND.white, clim: BRAND.slate, gr4j: BRAND.amber, gr4j_cn: BRAND.cyan, gr4j_cn_modis: BRAND.emerald, gbm: BRAND.violet, gbm_modis: BRAND.magenta, google24: BRAND.pale, geoglows: BRAND.coral };
export const S2M = ['ndwi', 'mndwi', 'mndwi_otsu', 'awei', 'scl', 'mndwi_nir', 'rf'];
export const S1M = ['vv_fixed', 'vv_otsu', 'vh_fixed', 'change'];
export const WCOL = { ndwi: BRAND.cyan, mndwi: BRAND.amber, mndwi_otsu: BRAND.coral, awei: BRAND.violet, scl: BRAND.pale, mndwi_nir: BRAND.emerald, rf: BRAND.magenta,
  vv_fixed: BRAND.cyan, vv_otsu: BRAND.amber, vh_fixed: BRAND.emerald, change: BRAND.coral };
export const WBIT = { ndwi: 0, mndwi: 1, mndwi_otsu: 2, awei: 3, scl: 4, mndwi_nir: 5, rf: 6, vv_fixed: 0, vv_otsu: 1, vh_fixed: 2, change: 3 };
export const SNOW_C = '#EAF2FF', WATER_C = '#22D3EE', CLOUD_C = '#5B6577';
export const sum = a => a.reduce((s, v) => s + (v || 0), 0);
export const mean = a => { const f = a.filter(Number.isFinite); return f.length ? sum(f) / f.length : NaN; };
export const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };

// ---------- щоденні ряди: series.json (сервер віддає стиснутим) ----------
let SER = null, SPEND = null;
export function loadSeries(base) {
  if (SER) return Promise.resolve(SER);
  if (!SPEND) {
    SPEND = fetch(base + 'data/dniester/series.json').then(r => { if (!r.ok) throw new Error('series ' + r.status); return r.json(); })
      .then(s => { s.dates = Array.from({ length: s.n }, (_, i) => isoAdd(s.start, i)); SER = s; return s; })
      .catch(e => { SPEND = null; throw e; });
  }
  return SPEND;
}
export function useSeries(base) {
  const [s, setS] = useState(SER);
  const [err, setErr] = useState(null);
  useEffect(() => { if (!s) loadSeries(base).then(setS).catch(e => setErr(String(e))); }, []);
  return [s, err];
}
// індекс дня в рядах
export const dayIndex = (s, iso) => isoDiff(iso, s.start);
export function slice(s, key, from, to, sub) {
  const a = sub ? s[key][sub] : s[key];
  const i0 = Math.max(0, dayIndex(s, from)), i1 = Math.min(s.n - 1, dayIndex(s, to));
  return { dates: s.dates.slice(i0, i1 + 1), v: a.slice(i0, i1 + 1) };
}

// ---------- кадри снігу MODIS (по 4 пікселі в байті; 0 сніг, 1 без снігу, 2 хмара, 3 поза басейном) ----------
let ANIM = null, APEND = null;
async function inflate(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
  const ds = new DecompressionStream('gzip');
  const out = await new Response(new Blob([buf]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(out);
}
export function loadAnim(base) {
  const a = D.snow.anim;
  if (!a) return Promise.reject(new Error('no anim'));
  if (ANIM) return Promise.resolve(ANIM);
  if (!APEND) {
    const url = base + 'data/dniester/' + a.file;
    APEND = fetch(url + '.gz').then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('gz')))).then(inflate)
      .catch(() => fetch(url + '.bin').then(r => r.arrayBuffer()).then(b => new Uint8Array(b)))
      .then(bytes => { ANIM = { bytes, per: Math.ceil((a.w * a.h) / 4), ...a }; return ANIM; })
      .catch(e => { APEND = null; throw e; });
  }
  return APEND;
}
export function useAnim(base) {
  const [a, setA] = useState(ANIM);
  useEffect(() => { if (!a) loadAnim(base).then(setA).catch(() => {}); }, []);
  return a;
}
export function animState(anim, frame, px) {
  const b = anim.bytes[frame * anim.per + (px >> 2)];
  return (b >> ((px & 3) * 2)) & 3;
}

// ---------- карти моделей води: PNG, де R і G зберігають біти моделей (A = 255) ----------
const BITS = new Map();
export function loadBits(url) {
  if (BITS.has(url)) return BITS.get(url);
  const p = new Promise((res, rej) => {
    const im = new Image(); im.decoding = 'async'; im.crossOrigin = 'anonymous';
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const px = x.getImageData(0, 0, c.width, c.height).data; const out = new Uint16Array(c.width * c.height);
      for (let i = 0; i < out.length; i++) out[i] = px[i * 4] | (px[i * 4 + 1] << 8);
      res({ w: c.width, h: c.height, bits: out });
    };
    im.onerror = rej;
    im.src = url;
  });
  BITS.set(url, p);
  p.catch(() => BITS.delete(url));
  return p;
}
export function useBits(url) {
  const [b, setB] = useState(null);
  useEffect(() => { let on = true; setB(null); if (url) loadBits(url).then(v => { if (on) setB(v); }).catch(() => {}); return () => { on = false; }; }, [url]);
  return b;
}

// ---------- кольори ----------
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const rgb = h => hex(h);
