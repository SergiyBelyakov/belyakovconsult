// Дорожній граф Києва з OpenMapTiles: вузли, ребра з геометрією, найкоротші шляхи від кінців мостів.
// Береги між собою з'єднують лише ланки мостів, тож шлях з лівого берега на правий складається
// з під'їзду до моста (лівий берег), самого перетину і від'їзду (правий берег).
import { NET } from './net.js';
import { BRIDGES, NB } from './bridges.js';

export const UNIT = NET.unit;                       // метрів в одиниці координат
export const SPEED = [60, 45, 35, 28];              // км/год: магістралі, головні, другорядні, третинні вулиці
const N = NET.nodes.length / 2, M = NET.edges.length / 4;
export const NX = new Float32Array(N), NY = new Float32Array(N), NS = new Uint8Array(N);
for (let i = 0; i < N; i++) { NX[i] = NET.nodes[2 * i]; NY[i] = NET.nodes[2 * i + 1]; NS[i] = NET.side[i] === 'R' ? 1 : 0; }
export const EA = new Int32Array(M), EB = new Int32Array(M), EL = new Float32Array(M), EC = new Uint8Array(M), ET = new Float32Array(M);
for (let i = 0; i < M; i++) {
  EA[i] = NET.edges[4 * i]; EB[i] = NET.edges[4 * i + 1]; EL[i] = NET.edges[4 * i + 2]; EC[i] = NET.edges[4 * i + 3];
  ET[i] = EL[i] / (SPEED[EC[i]] / 3.6);
}
// Суміжність у форматі CSR
const deg = new Int32Array(N + 1);
for (let i = 0; i < M; i++) { deg[EA[i] + 1]++; deg[EB[i] + 1]++; }
for (let i = 0; i < N; i++) deg[i + 1] += deg[i];
const ADJ = new Int32Array(2 * M), fill = deg.slice(0, N);
for (let i = 0; i < M; i++) { ADJ[fill[EA[i]]++] = i; ADJ[fill[EB[i]]++] = i; }

// Точки ребра i від вузла a до вузла b (у порядку зберігання)
export function edgePts(i) {
  const out = [[NX[EA[i]], NY[EA[i]]]];
  let x = out[0][0], y = out[0][1];
  for (let k = NET.off[i]; k < NET.off[i + 1]; k++) { x += NET.geo[2 * k]; y += NET.geo[2 * k + 1]; out.push([x, y]); }
  out.push([NX[EB[i]], NY[EB[i]]]);
  return out;
}

// Дейкстра з бінарною купою: час (с) і ребро-попередник для кожного вузла
function dijkstra(src) {
  const D = new Float64Array(N).fill(Infinity), P = new Int32Array(N).fill(-1);
  const hv = [], hk = [];
  const push = (v, k) => { let i = hv.length; hv.push(v); hk.push(k); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hv[i] = hv[p]; hk[i] = hk[p]; i = p; } hv[i] = v; hk[i] = k; };
  const pop = () => {
    const v = hv[0], lv = hv.pop(), lk = hk.pop(), n = hv.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hv[i] = hv[c]; hk[i] = hk[c]; i = c; } hv[i] = lv; hk[i] = lk; }
    return v;
  };
  D[src] = 0; push(src, 0);
  while (hv.length) {
    const d0 = hk[0], v = pop();
    if (d0 > D[v]) continue;
    for (let j = deg[v]; j < deg[v + 1]; j++) {
      const e = ADJ[j], w = EA[e] === v ? EB[e] : EA[e], d = d0 + ET[e];
      if (d < D[w]) { D[w] = d; P[w] = e; push(w, d); }
    }
  }
  return { D, P };
}

// Мости: кінці на берегах, довжина ланки перетину, геометрія і найкоротші шляхи від кожного кінця
export const BR = BRIDGES.map(b => {
  const n = NET.bridges[b.id];
  const L = dijkstra(n.L), R = dijkstra(n.R);
  return { ...b, nL: n.L, nR: n.R, len: n.len, mid: n.mid, geo: n.geo, t0: n.len / (55 / 3.6), DL: L.D, PL: L.P, DR: R.D, PR: R.P, manual: !!n.manual };
});

// Шлях від вузла v до кореня дерева (кінця моста): точки від v до кореня
export function pathTo(v, P) {
  const pts = [[NX[v], NY[v]]]; let len = 0, guard = 0;
  while (P[v] >= 0 && guard++ < N) {
    const e = P[v], g = edgePts(e), fwd = EB[e] === v;   // ребро приходить у v з іншого кінця
    const seq = fwd ? g.slice().reverse() : g;          // від v до попередника
    for (let k = 1; k < seq.length; k++) pts.push(seq[k]);
    len += EL[e]; v = fwd ? EA[e] : EB[e];
  }
  return { pts, len };
}

// Найближчий вузол заданого берега до точки (x, y) в одиницях карти
export function nearest(x, y, side) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < N; i++) {
    if (NS[i] !== side) continue;
    const d = (NX[i] - x) ** 2 + (NY[i] - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// Шляхи SVG доріг за класами (для малювання одним елементом на клас)
export const ROAD_PATHS = [0, 1, 2, 3].map(c => {
  let s = '';
  for (let i = 0; i < M; i++) {
    if (EC[i] !== c) continue;
    const g = edgePts(i);
    s += 'M' + g[0][0] + ' ' + g[0][1];
    for (let k = 1; k < g.length; k++) s += 'l' + (g[k][0] - g[k - 1][0]) + ' ' + (g[k][1] - g[k - 1][1]);
  }
  return s;
});
export const nodeCount = N, edgeCount = M;
export { NB };
// Координати: одиниці карти ↔ градуси
const LAT0 = 50.45, LON0 = 30.52, KX = Math.cos(LAT0 * Math.PI / 180) * 111.32, KY = 110.574;
export const toMap = (lon, lat) => [(lon - LON0) * KX * 1000 / UNIT, -(lat - LAT0) * KY * 1000 / UNIT];
export const toLonLat = (x, y) => [LON0 + x * UNIT / 1000 / KX, LAT0 - y * UNIT / 1000 / KY];
