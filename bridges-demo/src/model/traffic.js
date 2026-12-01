// Модель попиту і розподілу потоків між мостами.
// Зони 2 км з населенням і робочими місцями (з площі будинків OSM), гравітаційна модель поїздок через Дніпро,
// вибір моста за логітом і рівновага методом послідовних середніх (MSA) з чергами, що переходять з години в годину.
// Пружний попит: коли поїздка стає довшою за звичайну, частина людей пересідає на метро чи електричку,
// зсуває поїздку або відмовляється від неї.
import { NET } from './net.js';
import { BR, NB } from './graph.js';
import { BRIDGES, LANE_CAP, lanesAt } from './bridges.js';

export const DAILY = 300000;          // поїздок авто через Дніпро за добу в кожному напрямку
const BETA = 0.04, THETA = 0.25, KAPPA = 0.01;
// Частки добового потоку за годинами: 0 на правий берег (ранковий пік), 1 на лівий (вечірній пік)
const P0 = [.006, .004, .003, .003, .005, .016, .046, .080, .087, .073, .058, .052, .050, .050, .050, .051, .053, .055, .055, .048, .037, .027, .018, .012];
const norm = a => { const s = a.reduce((x, y) => x + y, 0); return a.map(v => v / s); };
export const SHARE = [norm(P0), norm([.007, .004, .003, .003, .004, .010, .028, .045, .050, .047, .045, .047, .050, .052, .054, .058, .068, .082, .087, .075, .056, .040, .025, .014])];
// Частка поїздок «дім → робота» за годинами (решта «робота → дім»)
export const HOME_WORK = [.5, .5, .5, .5, .6, .85, .9, .9, .88, .8, .65, .55, .5, .45, .4, .32, .22, .15, .15, .2, .3, .35, .4, .45];
// Множник часу руху вулицями берегів (затори поза мостами) за годинами
export const BANK_F = [1, 1, 1, 1, 1, 1.05, 1.2, 1.5, 1.7, 1.5, 1.3, 1.25, 1.25, 1.25, 1.3, 1.35, 1.45, 1.65, 1.7, 1.45, 1.25, 1.12, 1.05, 1];

// Зони
const Z = [];
for (let i = 0; i < NET.zones.length; i += 6) {
  const [s, x, y, p, j, n] = NET.zones.slice(i, i + 6);
  Z.push({ side: s, x, y, pop: p * 100, jobs: j * 100, node: n });
}
export const ZONES = Z;

// Пари «звідки → куди» для напрямку d: статичний час під'їзду через кожен міст (с), вага двох типів поїздок
function buildOD(d) {
  const O = Z.filter(z => z.side === d), Dz = Z.filter(z => z.side !== d);
  const rows = [];
  let s1 = 0, s2 = 0;
  for (const o of O) for (const t of Dz) {
    const acc = new Float32Array(NB);
    let best = Infinity;
    for (let b = 0; b < NB; b++) {
      const B = BR[b], a = (d === 0 ? B.DL[o.node] + B.DR[t.node] : B.DR[o.node] + B.DL[t.node]);
      acc[b] = a; best = Math.min(best, a + B.t0);
    }
    if (!Number.isFinite(best)) continue;
    const g = Math.exp(-BETA * best / 60);
    const w1 = o.pop * t.jobs * g, w2 = o.jobs * t.pop * g;
    rows.push({ acc, w1, w2, o: Z.indexOf(o), t: Z.indexOf(t) }); s1 += w1; s2 += w2;
  }
  rows.forEach(r => { r.w1 /= s1; r.w2 /= s2; r.w = (r.w1 + r.w2) / 2; });
  rows.sort((a, b) => b.w - a.w);
  let cum = 0, n = 0;
  while (n < rows.length && cum < 0.985) cum += rows[n++].w;
  const R = rows.slice(0, n);
  const t1 = R.reduce((s, r) => s + r.w1, 0), t2 = R.reduce((s, r) => s + r.w2, 0);
  const acc = new Float32Array(n * NB), W1 = new Float32Array(n), W2 = new Float32Array(n), OI = new Int16Array(n), TI = new Int16Array(n);
  R.forEach((r, i) => { acc.set(r.acc, i * NB); W1[i] = r.w1 / t1; W2[i] = r.w2 / t2; OI[i] = r.o; TI[i] = r.t; });
  return { n, acc, W1, W2, OI, TI };
}
export const OD = [buildOD(0), buildOD(1)];

// Час на мосту (хв): вільний проїзд, BPR і середня затримка в черзі, що накопичується впродовж години
export function bridgeCost(v, c, Qp, t0) {
  if (c <= 0) return { C: Infinity, Qe: Qp + v, delay: Infinity };
  const x = v / c, bpr = t0 * (1 + 0.15 * Math.min(x, 1.3) ** 4);
  let Qe = Qp + v - c, Qavg;
  if (Qe >= 0) Qavg = (Qp + Qe) / 2;
  else { const tau = Qp / (c - v); Qavg = Qp * tau / 2; Qe = 0; }
  const delay = Qavg / c * 60;
  return { C: bpr + delay, Qe, delay };
}

// Рівновага однієї години в одному напрямку
function equilibrium(d, h, open, caps, Qp, LS0, warm, iters) {
  const od = OD[d], n = od.n, f = BANK_F[h], vol = DAILY * SHARE[d][h], w = HOME_WORK[h];
  const q = new Float32Array(n), amin = new Float32Array(n), E = new Float32Array(n * NB);
  for (let i = 0; i < n; i++) {
    q[i] = vol * (w * od.W1[i] + (1 - w) * od.W2[i]);
    let m = Infinity;
    for (let b = 0; b < NB; b++) { const a = od.acc[i * NB + b] * f / 60; if (a < m) m = a; }
    amin[i] = m;
    for (let b = 0; b < NB; b++) E[i * NB + b] = Math.exp(-THETA * (od.acc[i * NB + b] * f / 60 - m));
  }
  const t0 = BR.map(B => B.t0 / 60);
  const v = warm ? Float64Array.from(warm) : new Float64Array(NB);
  const y = new Float64Array(NB), X = new Float64Array(NB), C = new Float64Array(NB);
  const LS = new Float32Array(n);
  let served = 0, total = 0, costSum = 0;
  const anyOpen = open.some((o, b) => o && caps[b] > 0);
  for (let k = 0; k < iters; k++) {
    let cmin = Infinity;
    for (let b = 0; b < NB; b++) { C[b] = open[b] ? bridgeCost(v[b], caps[b], Qp[b], t0[b]).C : Infinity; if (C[b] < cmin) cmin = C[b]; }
    for (let b = 0; b < NB; b++) X[b] = Number.isFinite(C[b]) ? Math.exp(-THETA * (C[b] - cmin)) : 0;
    y.fill(0); served = 0; total = 0; costSum = 0;
    const last = k === iters - 1;
    for (let i = 0; i < n; i++) {
      total += q[i];
      if (!anyOpen) { LS[i] = Infinity; continue; }
      let den = 0;
      for (let b = 0; b < NB; b++) den += E[i * NB + b] * X[b];
      if (den <= 0) { LS[i] = Infinity; continue; }
      const ls = amin[i] + cmin - Math.log(den) / THETA;
      LS[i] = ls;
      const qe = LS0 && ls > LS0[i] ? q[i] * Math.exp(-KAPPA * (ls - LS0[i])) : q[i];
      served += qe;
      const r = qe / den;
      for (let b = 0; b < NB; b++) {
        const p = E[i * NB + b] * X[b];
        y[b] += r * p;
        if (last && p > 0) costSum += r * p * (od.acc[i * NB + b] * f / 60 + C[b]);
      }
    }
    if (!last) { const st = warm ? 1 / (k + 2) : 1 / (k + 1); for (let b = 0; b < NB; b++) v[b] += (y[b] - v[b]) * st; }
  }
  const res = BR.map((B, b) => {
    const r = open[b] ? bridgeCost(v[b], caps[b], Qp[b], t0[b]) : { C: Infinity, Qe: 0, delay: 0 };
    return { v: open[b] ? v[b] : 0, cap: caps[b], C: r.C, Qe: r.Qe, delay: r.delay };
  });
  return { res, v: Array.from(v), served, total, avg: served > 0 ? costSum / served : Infinity, LS };
}

// Доба для обох напрямків: закриття мостів open[b], схема реверсу rv[b]; база LS0 для пружного попиту
export function simulate(open, rv, base = null, prev = null) {
  const out = [[], []];
  for (let d = 0; d < 2; d++) {
    let Qp = new Float64Array(NB);
    for (let h = 0; h < 24; h++) {
      const caps = BRIDGES.map((b, i) => lanesAt(b, rv[i], h)[d] * LANE_CAP);
      const night = SHARE[d][h] < 0.02;
      const warm = prev ? prev[d][h].v : h > 0 ? out[d][h - 1].v.map(x => x * SHARE[d][h] / Math.max(1e-9, SHARE[d][h - 1])) : null;
      const r = equilibrium(d, h, open, caps, Qp, base ? base[d][h].LS : null, warm, night ? 6 : prev ? 10 : 18);
      out[d].push(r);
      Qp = Float64Array.from(r.res.map(x => x.Qe));
    }
  }
  return out;
}

// Підсумки доби: авто-години затримок на мостах, найбільша черга, частка поїздок, що не відбулися авто
export function daySummary(sim) {
  let delayVH = 0, served = 0, total = 0, maxQ = 0, timeVH = 0;
  for (let d = 0; d < 2; d++) for (let h = 0; h < 24; h++) {
    const r = sim[d][h];
    served += r.served; total += r.total;
    if (Number.isFinite(r.avg)) timeVH += r.avg * r.served / 60;
    r.res.forEach(x => { if (x.v > 0 && Number.isFinite(x.delay)) delayVH += x.v * x.delay / 60; maxQ = Math.max(maxQ, x.Qe); });
  }
  return { delayVH, served, total, lost: total - served, maxQ, timeVH };
}
