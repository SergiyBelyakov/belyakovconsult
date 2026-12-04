// Розрахунок інтегрального показника за схемою посібника OECD і JRC зі складених індикаторів:
// напрям → нормування 0..100 → ваги індикаторів у блоці → бал блоку → ваги блоків → агрегування → місце.
// Плюс перевірка стійкості (Монте-Карло за вагами й методом нормування), «що підняло б індекс» і сигнали для планування.
import { BLOCKS, INDICATORS, BY_BLOCK, PRESETS, II } from './catalog.js';
import { HOSPITALS } from './data.js';

const NH = HOSPITALS.length, NI = INDICATORS.length, NB = BLOCKS.length;
export const DEF = { bw: PRESETS[0].w.slice(), iw: INDICATORS.map(() => 1), norm: 'minmax', agg: 'arith', peer: 'all' };

export function quantile(sorted, p) {
  if (!sorted.length) return NaN;
  const r = (sorted.length - 1) * p, a = Math.floor(r), b = Math.ceil(r);
  return sorted[a] + (sorted[b] - sorted[a]) * (r - a);
}
export const median = arr => { const s = arr.filter(Number.isFinite).sort((a, b) => a - b); return quantile(s, 0.5); };

// значення, перетворене так, що більше завжди краще
const oriented = (ind, x) => (x == null ? null : ind.dir === 0 ? -Math.abs(x - ind.opt) : ind.dir * x);

// Група порівняння для закладу: уся мережа або заклади того самого типу
export const groupOf = (h, peer) => (peer === 'peer' ? HOSPITALS.map((o, j) => j).filter(j => HOSPITALS[j].peer === HOSPITALS[h].peer) : HOSPITALS.map((o, j) => j));

// Параметри нормування одного індикатора в одній групі
function normParams(i, members, method) {
  const ind = INDICATORS[i];
  const xs = members.map(j => oriented(ind, HOSPITALS[j].vals[i])).filter(v => v != null).sort((a, b) => a - b);
  if (method === 'minmax') return { lo: quantile(xs, 0.05), hi: quantile(xs, 0.95), xs };
  if (method === 'z') { const m = xs.reduce((s, v) => s + v, 0) / xs.length; const sd = Math.sqrt(xs.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, xs.length - 1)) || 1; return { m, sd, xs }; }
  return { xs };
}
function normOne(p, method, y) {
  if (y == null) return null;
  if (method === 'minmax') { if (!(p.hi > p.lo)) return 50; return 100 * (Math.min(p.hi, Math.max(p.lo, y)) - p.lo) / (p.hi - p.lo); }
  if (method === 'z') return Math.max(0, Math.min(100, 50 + 20 * (y - p.m) / p.sd));
  const n = p.xs.length; if (n < 2) return 50;
  let lt = 0, eq = 0; for (const v of p.xs) { if (v < y - 1e-12) lt++; else if (Math.abs(v - y) <= 1e-12) eq++; }
  return 100 * (lt + 0.5 * (eq - 1)) / (n - 1);
}

// Нормовані бали всіх закладів: [h][i] від 0 до 100 або null (немає даних чи не застосовується)
export function normalise(method, peer) {
  const out = HOSPITALS.map(() => new Array(NI).fill(null));
  const groups = peer === 'peer' ? ['large', 'general'].map(g => HOSPITALS.map((h, j) => j).filter(j => HOSPITALS[j].peer === g)) : [HOSPITALS.map((h, j) => j)];
  const params = [];
  for (const members of groups) {
    for (let i = 0; i < NI; i++) {
      const p = normParams(i, members, method);
      for (const j of members) { params[j] = params[j] || []; params[j][i] = p; out[j][i] = normOne(p, method, oriented(INDICATORS[i], HOSPITALS[j].vals[i])); }
    }
  }
  return { S: out, params };
}
// бал за довільним сирим значенням у групі закладу (для кривої нормування і «що якщо»)
export const scoreFor = (np, h, i, method, x) => normOne(np.params[h][i], method, oriented(INDICATORS[i], x));

function aggregate(S, bw, iw, agg) {
  const blk = S.map(row => BY_BLOCK.map(ids => {
    let s = 0, w = 0, wAll = 0;
    for (const i of ids) { wAll += iw[i]; if (row[i] != null && iw[i] > 0) { s += row[i] * iw[i]; w += iw[i]; } }
    return w > 0 && w >= 0.5 * wAll - 1e-9 ? s / w : null;
  }));
  const idx = [], contrib = [];
  for (let h = 0; h < NH; h++) {
    let W = 0, s = 0, lg = 0, wb = 0;
    for (let k = 0; k < NB; k++) { const b = blk[h][k]; if (b == null || !(bw[k] > 0)) continue; W += bw[k]; s += bw[k] * b; lg += bw[k] * Math.log(Math.max(1, b)); wb += bw[k] * b; }
    const v = W > 0 ? (agg === 'geo' ? Math.exp(lg / W) : s / W) : 0;
    idx.push(v);
    contrib.push(blk[h].map((b, k) => (b == null || !(bw[k] > 0) || wb <= 0 ? 0 : v * (bw[k] * b) / wb)));
  }
  return { blk, idx, contrib };
}
const ranks = (idx, members) => {
  const r = new Array(idx.length).fill(null);
  [...members].sort((a, b) => idx[b] - idx[a] || HOSPITALS[a].id.localeCompare(HOSPITALS[b].id)).forEach((h, n) => { r[h] = n + 1; });
  return r;
};

export function compute(P) {
  const np = normalise(P.norm, P.peer);
  const { blk, idx, contrib } = aggregate(np.S, P.bw, P.iw, P.agg);
  const all = HOSPITALS.map((h, j) => j);
  const rank = ranks(idx, all);
  const rankPeer = new Array(NH).fill(null);
  for (const g of ['large', 'general']) { const m = all.filter(j => HOSPITALS[j].peer === g), r = ranks(idx, m); m.forEach(j => { rankPeer[j] = r[j]; }); }
  const order = all.slice().sort((a, b) => rank[a] - rank[b]);
  const missing = HOSPITALS.map((h, j) => BLOCKS.map((b, k) => k).filter(k => blk[j][k] == null && P.bw[k] > 0));
  const gaps = HOSPITALS.map((h, j) => INDICATORS.map((x, i) => i).filter(i => h.vals[i] == null && !INDICATORS[i].na));
  const na = HOSPITALS.map((h, j) => INDICATORS.map((x, i) => i).filter(i => INDICATORS[i].na && h.vals[i] == null));
  const blockMed = BLOCKS.map((b, k) => median(blk.map(r => r[k])));
  return { P, S: np.S, np, blk, idx, contrib, rank, rankPeer, order, missing, gaps, na, blockMed, med: median(idx) };
}

// Перевірка стійкості: 300 прогонів з вагами блоків ×U(0,5; 1,5) і випадковим методом нормування.
// Діапазон місць (5-й і 95-й процентилі) показує, наскільки місце залежить від суб’єктивних рішень.
export function robustness(P, runs = 300) {
  let s = 1234567;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const methods = ['minmax', 'z', 'rank'];
  const cache = {}; for (const m of methods) cache[m] = normalise(m, P.peer).S;
  const all = HOSPITALS.map((h, j) => j);
  const hist = HOSPITALS.map(() => []);
  for (let r = 0; r < runs; r++) {
    const bw = P.bw.map(w => w * (0.5 + rnd()));
    const { idx } = aggregate(cache[methods[Math.floor(rnd() * 3)]], bw, P.iw, P.agg);
    const rk = ranks(idx, all);
    rk.forEach((v, h) => hist[h].push(v));
  }
  return hist.map(a => { const s2 = a.sort((x, y) => x - y); return { lo: Math.round(quantile(s2, 0.05)), hi: Math.round(quantile(s2, 0.95)), med: quantile(s2, 0.5) }; });
}

// Рангова кореляція Спірмена між двома розрахунками (наскільки зберігся порядок)
export function spearman(ra, rb) {
  const n = ra.length; let d2 = 0;
  for (let i = 0; i < n; i++) d2 += (ra[i] - rb[i]) ** 2;
  return 1 - (6 * d2) / (n * (n * n - 1));
}

// Що найбільше підняло б індекс: кожен індикатор окремо доводимо до верхнього квартилю групи порівняння
export function levers(R, h) {
  const P = R.P, members = groupOf(h, P.peer), out = [];
  for (let i = 0; i < NI; i++) {
    const cur = R.S[h][i];
    if (cur == null || !(P.iw[i] > 0) || !(P.bw[BLOCKS.findIndex(b => b.id === INDICATORS[i].block)] > 0)) continue;
    const q = quantile(members.map(j => R.S[j][i]).filter(v => v != null).sort((a, b) => a - b), 0.75);
    if (!(q > cur + 0.5)) continue;
    const S2 = R.S.map((row, j) => (j === h ? row.map((v, t) => (t === i ? q : v)) : row));
    const { idx } = aggregate(S2, P.bw, P.iw, P.agg);
    const rk = ranks(idx, HOSPITALS.map((o, j) => j));
    // сире значення, яке відповідає верхньому квартилю
    const raws = members.map(j => HOSPITALS[j].vals[i]).filter(v => v != null);
    const ind = INDICATORS[i];
    const sorted = raws.slice().sort((a, b) => (ind.dir === 0 ? Math.abs(a - ind.opt) - Math.abs(b - ind.opt) : ind.dir * (b - a)));
    const target = quantile(sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.25))).sort((a, b) => a - b), 0.5);
    out.push({ i, gain: idx[h] - R.idx[h], rank: rk[h], from: HOSPITALS[h].vals[i], to: ind.dir === 0 ? ind.opt : target });
  }
  return out.sort((a, b) => b.gain - a.gain);
}

// Сигнали для планування мережі: прості правила на сирих значеннях, кожен з поясненням
export function signals(h) {
  const H = HOSPITALS[h], v = id => H.vals[II[id]], out = [];
  const peers = HOSPITALS.filter(o => o.peer === H.peer);
  const medCases = median(peers.map(o => o.vals[II.cases]));
  if (v('occ') < 70 && v('cases') < medCases) out.push({ id: 'underused', level: 'warn', block: 'eff' });
  if (v('occ') > 90) out.push({ id: 'overload', level: 'warn', block: 'eff' });
  if (v('reach') < 65) out.push({ id: 'access', level: 'bad', block: 'acc' });
  if (v('arrears') > 30) out.push({ id: 'arrears', level: 'bad', block: 'fin' });
  if (v('budget') > 103 || v('budget') < 95) out.push({ id: 'budget', level: 'warn', block: 'fin' });
  if (v('hai') < 0.8 && v('smr') > 1.05) out.push({ id: 'underreport', level: 'warn', block: 'qual' });
  if (H.survey === 0) out.push({ id: 'nosurvey', level: 'info', block: 'pat' });
  else if (H.survey < 80) out.push({ id: 'smallsample', level: 'info', block: 'pat' });
  if (v('staff') < 65) out.push({ id: 'staff', level: 'bad', block: 'res' });
  if (v('power') < 20) out.push({ id: 'power', level: 'bad', block: 'res' });
  if (v('equip') > 13) out.push({ id: 'equip', level: 'warn', block: 'res' });
  if (v('wait') > 45) out.push({ id: 'wait', level: 'warn', block: 'acc' });
  return out;
}
export const ALL_SIGNALS = HOSPITALS.map((h, j) => signals(j));
