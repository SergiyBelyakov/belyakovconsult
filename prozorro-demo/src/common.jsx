// Спільне для сторінок демо закупівель: дані аналізу (data.js), масиви лотів (lots.gz), графи (graph.json, cobid.json),
// атрибути сторін (attrs.json), фільтр і агрегування для дашборда, кольори спільнот.
import { useEffect, useState } from 'react';
import { D } from './model/data.js';
import { BRAND } from '../../forecast-demo/src/charts.jsx';

export { D, BRAND };
export const FOP = 65535;                       // постачальник-ФОП у масивах (без коду, сукупно)
export const NA_N = 255;                        // кількість учасників для неконкурентних лотів
export const NA_S = -32768;                     // зниження ціни не порахувати
export const MG = D.lists.mg, DIVS = D.lists.divs, BTYPES = D.lists.btypes, HOMES = D.lists.homes, FORMS = D.lists.forms;
export const MGI = Object.fromEntries(MG.map((g, i) => [g, i]));
const COMP_G = new Set(['open', 'simplified', 'catalog', 'rfp'].map(g => MGI[g]).filter(v => v != null));
const DIRECT_G = MGI.direct;
// кольори спільнот: перші вісім з бренд-палітри (Ruby лише для обраного), решта приглушені
export const CM_COL = [BRAND.cyan, BRAND.amber, BRAND.emerald, BRAND.violet, BRAND.magenta, BRAND.coral, BRAND.cobalt, BRAND.teal];
export const cmColor = c => (c >= 0 && c < CM_COL.length ? CM_COL[c] : '#56627A');
export const BT_COL = { education: BRAND.cyan, health: BRAND.emerald, authority: BRAND.amber, utility: BRAND.violet, culture: BRAND.magenta,
  social: BRAND.coral, roads: BRAND.cobalt, security: BRAND.pale, enterprise: BRAND.teal, other: '#56627A' };
export const HOME_COL = { local: BRAND.emerald, kyiv: BRAND.amber, other: BRAND.cobalt, foreign: BRAND.violet, unknown: '#56627A' };
export const SUP_COL = BRAND.silver;
export const RUBY = BRAND.ruby;

// ---------- завантаження ----------
async function inflate(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
  const ds = new DecompressionStream('gzip');
  return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(ds)).arrayBuffer());
}
const CACHE = {};
function once(key, make) {
  if (!CACHE[key]) CACHE[key] = make().catch(e => { delete CACHE[key]; throw e; });
  return CACHE[key];
}
export function loadLots(base) {
  return once('lots', () => fetch(base + 'data/pz/lots.gz').then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('gz')))).then(inflate)
    .catch(() => fetch(base + 'data/pz/lots.bin').then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('lots ' + r.status)))).then(b => new Uint8Array(b)))
    .then(bytes => {
      const buf = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer;
      const n = D.layout.n, out = { n };
      const TY = { uint8: Uint8Array, uint16: Uint16Array, int16: Int16Array, float32: Float32Array };
      for (const [k, dt, off] of D.layout.cols) out[k] = new TY[dt](buf, off, n);
      return out;
    }));
}
export const loadJson = (base, f) => once(f, () => fetch(base + 'data/pz/' + f).then(r => (r.ok ? r.json() : Promise.reject(new Error(f + ' ' + r.status)))));

// граф «замовник → постачальник»: вузли з координатами, спільнотами й індексами для швидкого пошуку
function prepGraph(g) {
  const nodes = g.nodes.map(a => ({ t: a[0], code: a[1], x: a[2], y: a[3], cm: a[4], cls: a[5], deg: a[6], btw: a[7], home: a[8] ?? -1 }));
  const bIdx = new Int32Array(65536).fill(-1), sIdx = new Int32Array(65536).fill(-1);
  const bComm = new Int16Array(65536).fill(-1), sComm = new Int16Array(65536).fill(-1);
  nodes.forEach((n, i) => { if (n.t === 0) { bIdx[n.code] = i; bComm[n.code] = n.cm; } else { sIdx[n.code] = i; sComm[n.code] = n.cm; } });
  return { ...g, nodes, bIdx, sIdx, bComm, sComm };
}
// атрибути всіх сторін (і поза ядром графа): тип і місце замовника, форма, звідки і розмір постачальника
function prepAttrs(a) {
  const bt = new Uint8Array(65536).fill(9), bp = new Uint8Array(65536).fill(4);
  for (const [c, t, p] of a.b) { bt[c] = t; bp[c] = p; }
  const sf = new Uint8Array(65536).fill(9), sh = new Uint8Array(65536).fill(4), ss = new Uint8Array(65536).fill(4);
  for (const [c, f, h, s] of a.s) { sf[c] = f; sh[c] = h; ss[c] = s; }
  return { bt, bp, sf, sh, ss };
}
export function useData(base) {
  const [st, setSt] = useState(() => (CACHE.ready ? CACHE.ready : {}));
  useEffect(() => {
    if (st.lots) return undefined;
    let on = true;
    Promise.all([loadLots(base), loadJson(base, 'graph.json'), loadJson(base, 'attrs.json')])
      .then(([lots, graph, attrs]) => { const v = { lots, graph: prepGraph(graph), attrs: prepAttrs(attrs) }; CACHE.ready = v; if (on) setSt(v); })
      .catch(e => { if (on) setSt({ err: String(e) }); });
    return () => { on = false; };
  }, []);
  return st;
}
let COB = null;
export function useCobid(base) {
  const [c, setC] = useState(COB);
  useEffect(() => {
    if (c) return undefined;
    let on = true;
    loadJson(base, 'cobid.json').then(j => {
      const nodes = j.nodes.map(a => ({ t: 1, code: a[0], x: a[1], y: a[2], cm: a[3], bids: a[4], wins: a[5], cls: a[6] }));
      const byCode = new Map(nodes.map((n, i) => [n.code, i]));
      COB = { ...j, nodes, byCode };
      if (on) setC(COB);
    }).catch(() => {});
    return () => { on = false; };
  }, []);
  return c;
}

// ---------- фільтр і агрегування ----------
// g: усі, конкурентні або прямі договори; c: категорія; d: розділ CPV; t: тип замовника; m0..m1: місяці оголошення;
// node: обраний замовник чи постачальник; cm: спільнота графа; top: лише 10 найбільших сторін за рештою фільтрів (TOPS)
export const F0 = { g: 'all', c: -1, d: -1, t: -1, m0: 1, m1: 12, node: null, cm: -1, top: null };
export const isF0 = F => F.g === 'all' && F.c < 0 && F.d < 0 && F.t < 0 && F.m0 === 1 && F.m1 === 12 && !F.node && F.cm < 0 && !F.top;
export const TOP_N = 10;
// Фільтр «найбільші»: сторона і за чим рахувати. Постачальники за кількістю замовників (зв'язків) чи сумою договорів,
// замовники за кількістю постачальників (зв'язків), закупівель (лотів) чи сумою договорів (разом з ФОП)
export const TOPS = {
  sup: { side: 'sup', by: 'links' }, supV: { side: 'sup', by: 'value' },
  buyL: { side: 'buy', by: 'links' }, buy: { side: 'buy', by: 'lots' }, buyV: { side: 'buy', by: 'value' },
};
export const TOP_ORDER = ['sup', 'supV', 'buyL', 'buy', 'buyV'];

// Спершу підсумок за рештою фільтрів, з нього перші TOP_N сторін за обраною мірою, потім підсумок лише з їхніми лотами
export function aggregate(L, F, G, A) {
  const kind = TOPS[F.top];
  if (!kind) return aggregateCore(L, F, G, A, null);
  const base = aggregateCore(L, { ...F, top: null }, G, A, null);
  const list = [];
  if (kind.side === 'sup') {
    for (let c = 1; c < FOP; c++) if (base.supN[c]) list.push({ code: c, links: base.supDeg[c], value: base.supVal[c], contracts: base.supN[c] });
  } else {
    for (let c = 0; c < 65536; c++) if (base.buyN[c]) list.push({ code: c, links: base.buyDeg[c], value: base.buyV[c], lots: base.buyN[c] });
  }
  for (const x of list) x.n = x[kind.by];
  list.sort((a, b) => b.n - a.n || b.value - a.value);
  const top = list.filter(x => x.n > 0).slice(0, TOP_N);
  const res = aggregateCore(L, F, G, A, { sup: kind.side === 'sup', set: new Set(top.map(x => x.code)) });
  res.topList = top;
  res.topKind = kind;
  return res;
}

function aggregateCore(L, F, G, A, R) {
  const n = L.n, nodes = G.nodes.length;
  const nodeV = new Float64Array(nodes);
  const edges = new Map();
  const supV = new Map();
  const months = new Float64Array(14), monthsC = new Float64Array(14), monthsN = new Float64Array(13);
  const byDiv = new Float64Array(DIVS.length), byMg = new Float64Array(MG.length), byBt = new Float64Array(BTYPES.length), byHome = new Float64Array(HOMES.length);
  const sav = [];
  // по сторонах за фільтром: закупівлі (лоти) і сума замовника, договори й сума постачальника, різні партнери з кодами
  const buyN = new Uint32Array(65536), buyV = new Float64Array(65536), supN = new Uint32Array(65536), supVal = new Float64Array(65536);
  const supDeg = new Uint16Array(65536), buyDeg = new Uint16Array(65536), seen = new Set();
  let cnt = 0, nSigned = 0, v = 0, vComp = 0, vFop = 0, nCompBid = 0, nSingle = 0, bidSum = 0, nNotLow = 0, vNotLow = 0, nUnsucc = 0, nComp = 0, nDisq = 0;
  const { m, sm, g, c, d, t, b, w, nb, v: vv, s, f } = L;
  const nodeT = F.node ? F.node.t : -1, nodeC = F.node ? F.node.code : -1;
  const wantComp = F.g === 'comp', wantDirect = F.g === 'direct';
  const { bIdx, sIdx, bComm, sComm } = G;
  for (let i = 0; i < n; i++) {
    const mi = m[i];
    if (mi < F.m0 || mi > F.m1) continue;
    const gi = g[i];
    if (wantComp && nb[i] === NA_N) continue;
    if (wantDirect && gi !== DIRECT_G) continue;
    if (F.c >= 0 && c[i] !== F.c) continue;
    if (F.d >= 0 && d[i] !== F.d) continue;
    if (F.t >= 0 && t[i] !== F.t) continue;
    const bi = b[i], wi = w[i];
    if (nodeT === 0 && bi !== nodeC) continue;
    if (nodeT === 1 && wi !== nodeC) continue;
    if (F.cm >= 0 && (bComm[bi] !== F.cm || wi === FOP || sComm[wi] !== F.cm)) continue;
    if (R && !R.set.has(R.sup ? wi : bi)) continue;
    cnt++;
    buyN[bi]++;
    const isComp = nb[i] !== NA_N;
    if (isComp) {
      nComp++;
      if (f[i] & 16) nUnsucc++;
      if (nb[i] >= 1) { nCompBid++; bidSum += nb[i]; if (nb[i] === 1) nSingle++; }
      if (f[i] & 4) nDisq++;
    }
    const val = vv[i];
    if (val > 0) {
      nSigned++; v += val;
      buyV[bi] += val;
      if (isComp) vComp += val;
      const smi = sm[i]; months[smi] += val; if (isComp) monthsC[smi] += val;
      if (d[i] !== 255) byDiv[d[i]] += val;
      byMg[gi] += val; byBt[t[i]] += val;
      if (wi === FOP) { vFop += val; byHome[HOMES.length - 1] += 0; }
      else if (wi > 0) {
        supV.set(wi, (supV.get(wi) || 0) + val);
        supN[wi]++; supVal[wi] += val;
        const pk = wi * 65536 + bi;
        if (!seen.has(pk)) { seen.add(pk); supDeg[wi]++; buyDeg[bi]++; }
        byHome[A.sh[wi]] += val;
        const si = sIdx[wi], bj = bIdx[bi];
        if (si >= 0 && bj >= 0) {
          const key = bj * 65536 + si;
          edges.set(key, (edges.get(key) || 0) + val);
          nodeV[si] += val; nodeV[bj] += val;
        }
      }
      if (f[i] & 2) { nNotLow++; vNotLow += val; }
    }
    monthsN[mi]++;
    if (s[i] !== NA_S) sav.push(s[i] / 10);
  }
  sav.sort((a, b2) => a - b2);
  const med = sav.length ? (sav.length % 2 ? sav[(sav.length - 1) >> 1] : (sav[sav.length / 2 - 1] + sav[sav.length / 2]) / 2) : NaN;
  let hhi = 0, vSup = 0;
  for (const x of supV.values()) vSup += x;
  if (vSup > 0) for (const x of supV.values()) hhi += (x / vSup) ** 2 * 10000;
  const top = [...supV.entries()].sort((a2, b2) => b2[1] - a2[1]).slice(0, 12);
  const el = [];
  for (const [key, val] of edges) el.push([Math.floor(key / 65536), key % 65536, val]);
  return { cnt, nSigned, v, vComp, vFop, nComp, nCompBid, nSingle, bidSum, nUnsucc, nDisq, nNotLow, vNotLow, med, nSav: sav.length,
    hhi: vSup > 0 ? hhi : NaN, nSup: supV.size, top, months, monthsC, monthsN, byDiv, byMg, byBt, byHome, nodeV, edges: el,
    buyN, buyV, supN, supVal, supDeg, buyDeg, topList: null, topKind: null };
}

// ---------- дрібниці ----------
export const sum = a => { let s = 0; for (const x of a) s += x || 0; return s; };
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const rgba = (h, a) => { const [r, g2, b2] = hex(h); return `rgba(${r},${g2},${b2},${a})`; };
export const mix = (a, b, k) => { const A = hex(a), B = hex(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * k).toString(16).padStart(2, '0')).join(''); };
export const COMP_GROUPS = COMP_G;
