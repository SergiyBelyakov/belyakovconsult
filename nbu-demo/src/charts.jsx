// Графіки демо НБУ. Неонові часові ряди з навігатором (лінії, сходинки ставок, площі, стовпчики з розкладом,
// заливка між двома рядами, смуги цілі й коридору, періоди режимів), календар щоденних змін курсу, «хребти»
// розподілів за роками, теплова карта груп, спіраль інфляції, карта областей, розсіювання з регресією, датчик.
// Одна вісь на графік; вісь X у днях від 1970 року, тож денні й місячні ряди стоять разом.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useUid, useWidth, niceTicks, Glow, BRAND, tipSide } from '../../forecast-demo/src/charts.jsx';
import { UA_REGIONS, UA_W, UA_H, UA_BORDER } from '../../chart-gallery/src/ukraine-geo.js';

export { BRAND, useWidth, useUid, niceTicks };
export const DAY = 86400000;
export const dn = iso => Math.round(Date.parse(iso.length === 7 ? iso + '-15' : iso.slice(0, 10)) / DAY);
export const di = n => new Date(Math.round(n) * DAY).toISOString().slice(0, 10);
export const mIdx = ym => +ym.slice(0, 4) * 12 + (+ym.slice(5, 7) - 1);
export const mStr = k => `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
export const mMid = k => dn(mStr(k) + '-15');
const reduced = () => typeof window !== 'undefined' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Кольори ролей. Перевірено validate_palette.js на темній поверхні для пар, що стоять поруч (див. методику).
export const C = {
  usd: BRAND.cyan, eur: BRAND.amber, pln: BRAND.emerald, gbp: BRAND.violet, cny: BRAND.coral, chf: BRAND.cobalt,
  cpi: BRAND.magenta, core: BRAND.violet, key: BRAND.amber, ruby: BRAND.ruby, band: '#CBD5E1', corr: '#64748B',
  res: BRAND.emerald, pos: BRAND.cyan, neg: BRAND.coral, nc: BRAND.cyan, fc: BRAND.amber, muted: '#56627A',
};
// Розбіжна шкала: синій (ціни чи курс униз) через сірий до рожевого (угору). Сім класів.
export const DIV7 = ['#7DB8FF', '#3C79D1', '#2A4A7A', '#3A4354', '#7A2F5E', '#B84A85', '#F467B2'];
export function divClass(v, t) {   // t: межі [t1, t2, t3] для |v|
  if (!Number.isFinite(v)) return -1;
  const a = Math.abs(v);
  if (a < t[0]) return 3;
  const k = a < t[1] ? 1 : a < t[2] ? 2 : 3;
  return v > 0 ? 3 + k : 3 - k;
}
// Послідовна тепла шкала для карт і спіралі: від приглушеного до яскравого
export const SEQW = ['#3B2A4A', '#5C2E63', '#86327A', '#B4408C', '#DB5A99', '#F27FAE', '#FFB3CF'];

// ---------- допоміжне ----------
// перший індекс з x >= v
export function lb(p, v) { let lo = 0, hi = p.length; while (lo < hi) { const m = (lo + hi) >> 1; if (p[m][0] < v) lo = m + 1; else hi = m; } return lo; }
export function valAt(s, x) {
  const p = s.pts;
  if (!p.length) return null;
  if (s.kind === 'step') { const i = lb(p, x + 1e-6) - 1; return i >= 0 ? p[i] : null; }
  const i = lb(p, x);
  const c = [p[i - 1], p[i]].filter(Boolean).sort((q, r) => Math.abs(q[0] - x) - Math.abs(r[0] - x))[0];
  return c && Math.abs(c[0] - x) <= (s.tol ?? 4) ? c : null;
}
// точки в межах вікна, прорідження до двох на піксель (зберігаємо мінімум і максимум стовпця)
function winPts(p, a, b, X, px) {
  const i0 = Math.max(0, lb(p, a) - 1), i1 = Math.min(p.length, lb(p, b) + 1);
  const seg = p.slice(i0, i1);
  if (seg.length <= px * 2) return seg;
  const out = [];
  let col = null, mn = null, mx = null, first = null, last = null;
  const flush = () => { if (!first) return; const q = [first, mn, mx, last].filter((v, k, arr) => v && arr.indexOf(v) === k).sort((r, s) => r[0] - s[0]); out.push(...q); };
  for (const q of seg) {
    if (q[1] == null) { flush(); first = null; out.push(q); continue; }
    const c = Math.floor(X(q[0]));
    if (c !== col) { flush(); col = c; first = mn = mx = last = q; continue; }
    if (q[1] < mn[1]) mn = q;
    if (q[1] > mx[1]) mx = q;
    last = q;
  }
  flush();
  return out;
}
const f1 = v => (Math.round(v * 10) / 10).toString();
function linePath(pts, X, Y, step = false) {
  let d = '', pen = false, py = 0;
  for (const [x, y] of pts) {
    if (y == null || !Number.isFinite(y)) { pen = false; continue; }
    const sx = f1(X(x)), sy = f1(Y(y));
    if (!pen) d += 'M' + sx + ' ' + sy;
    else d += step ? 'H' + sx + 'V' + sy : 'L' + sx + ' ' + sy;
    pen = true; py = sy;
  }
  return d;
}
function xTicksDays(a, b, W, fmt) {
  const span = b - a, max = Math.max(2, Math.floor(W / (W < 560 ? 62 : 86)));
  const steps = [1, 2, 3, 6, 12, 24, 36, 60, 120];
  const months = span / 30.44;
  const st = steps.find(s => months / s <= max) || 120;
  const out = [];
  const d0 = new Date(a * DAY);
  let y = d0.getUTCFullYear(), m = d0.getUTCMonth();
  for (let k = 0; k < 2000; k++) {
    const x = Date.UTC(y, m, 1) / DAY;
    if (x > b) break;
    const idx = y * 12 + m;
    if (x >= a && idx % st === 0) out.push({ x, label: st >= 12 || m === 0 ? String(y) : fmt.monShort(m) });
    m++; if (m > 11) { m = 0; y++; }
  }
  return out;
}
function logTicks(lo, hi) {
  const out = [];
  for (let e = Math.floor(Math.log10(lo)) - 1; e <= Math.ceil(Math.log10(hi)); e++) for (const k of [1, 2, 5]) { const v = k * 10 ** e; if (v >= lo && v <= hi) out.push(+v.toPrecision(3)); }
  return out.length > 7 ? out.filter((v, i) => /^(1|5)/.test(String(v).replace(/^0\.0*/, '')) || i === out.length - 1) : out;
}

// ---------- основний часовий графік ----------
/*
  series: [{ id, label, color, pts: [[x, y]], kind: 'line' | 'step' | 'area' | 'bar', w, glow, hidden, fmt, tol, stack }]
  win: [a, b] вікно в днях; nav: { lo, hi, setWin, pts, color } навігатор під графіком
  bands: [{ y0, y1, x0, x1, label, color }] горизонтальні смуги (ціль, коридор)
  spans: [{ x0, x1, label, color }] вертикальні періоди (режими курсу, кризи)
  events: [{ x, label }] позначки подій угорі
  between: { a, b, pos, neg, labels } заливка між рядами a і b (a вище b: pos)
  hx, setHx: спільне перехрестя для кількох графіків; fmtX: підпис дати в підказці
*/
export function TimeChart({ series, win, height = 300, yFmt = v => String(v), log = false, zero = false, bands = [], spans = [], events = [], between = null,
  hx, setHx, fmtX, fmt, yDomain, small = false, nav = null, label, live = true, tipNote, onPick }) {
  const ref = useRef(null), W = useWidth(ref, 760), u = useUid('tc');
  const mob = W < 560;
  const H = small ? height : mob ? Math.max(180, Math.round(height * 0.78)) : height;
  const [a, b] = win;
  const [own, setOwn] = useState(null);
  const hov = setHx ? hx : own, setHov = setHx || setOwn;
  const vis = series.filter(s => !s.hidden && s.pts && s.pts.length);
  const bars = vis.filter(s => s.kind === 'bar');

  const dom = useMemo(() => {
    if (yDomain) return yDomain;
    let lo = Infinity, hi = -Infinity;
    const take = v => { if (v == null || !Number.isFinite(v)) return; if (v < lo) lo = v; if (v > hi) hi = v; };
    const stacks = vis.filter(s => s.kind === 'stack');
    if (stacks.length) {
      const tot = new Map();
      for (const s of stacks) for (const [x, v] of s.pts) { if (x < a - 40 || x > b + 40 || v == null) continue; tot.set(x, (tot.get(x) || 0) + v); }
      tot.forEach(take); take(0);
    }
    for (const s of vis) {
      if (s.kind === 'bar' || s.kind === 'stack') continue;
      const p = s.pts, i0 = Math.max(0, lb(p, a) - (s.kind === 'step' ? 1 : 0)), i1 = Math.min(p.length - 1, lb(p, b));
      for (let i = i0; i <= i1; i++) if (p[i][0] <= b + 20) take(p[i][1]);
    }
    if (bars.length) {
      const pos = new Map(), neg = new Map();
      for (const s of bars) for (const [x, v] of s.pts) { if (x < a - 16 || x > b + 16 || v == null) continue; const m = v >= 0 ? pos : neg; m.set(x, (m.get(x) || 0) + v); }
      pos.forEach(take); neg.forEach(take); take(0);
    }
    for (const bd of bands) if (bd.fit !== false && (bd.x1 == null || bd.x1 >= a)) { take(bd.y0); take(bd.y1); }
    if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
    if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    if (log) { lo = Math.max(lo, 1e-3); return [lo / 1.1, hi * 1.1]; }
    const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.1 || 1;
    return [zero && lo === 0 ? 0 : lo - pad, hi + pad];
  }, [series, a, b, bands, zero, log, yDomain]);
  const [lo, hi] = dom;
  const yt = log ? logTicks(lo, hi) : niceTicks(lo, hi, small ? 3 : mob ? 4 : 5).filter(v => v >= lo - 1e-9 && v <= hi + 1e-9);
  const labW = Math.max(...yt.map(v => yFmt(v).length)) * 6.6 + 12;
  const M = { l: Math.max(small ? 30 : 36, labW), r: small ? 8 : 14, t: spans.some(s => s.label && s.lpos !== 'bottom') || events.length ? 20 : 10, b: 24 };
  const PW = Math.max(10, W - M.l - M.r), PH = H - M.t - M.b;
  const X = x => M.l + ((x - a) / Math.max(1e-9, b - a)) * PW;
  const Y = log ? v => M.t + (1 - (Math.log(Math.max(v, lo)) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * PH
    : v => M.t + (1 - (v - lo) / (hi - lo || 1)) * PH;
  const y0 = log ? M.t + PH : Y(Math.max(lo, Math.min(hi, 0)));

  const geo = useMemo(() => {
    const paths = {};
    for (const s of vis) {
      if (s.kind === 'bar' || s.kind === 'stack') continue;
      const pts = winPts(s.pts, a, b, X, PW);
      const d = linePath(pts, X, Y, s.kind === 'step');
      let under = '';
      if (s.kind === 'area' && d) {
        const ok = pts.filter(q => q[1] != null);
        if (ok.length > 1) under = d + `L${f1(X(ok[ok.length - 1][0]))} ${f1(y0)}L${f1(X(ok[0][0]))} ${f1(y0)}Z`;
      }
      paths[s.id] = { d, under };
    }
    // стовпчики: додатні частини складаються вгору, від'ємні вниз
    const rects = [];
    if (bars.length) {
      const xs = new Set();
      bars.forEach(s => s.pts.forEach(([x]) => { if (x >= a - 16 && x <= b + 16) xs.add(x); }));
      const sorted = [...xs].sort((p, q) => p - q);
      const bw = sorted.length > 1 ? Math.max(1, (X(sorted[1]) - X(sorted[0])) * 0.78) : Math.max(2, PW / 40);
      const idx = bars.map(s => new Map(s.pts.map(q => [q[0], q[1]])));
      for (const x of sorted) {
        let up = 0, dn0 = 0;
        bars.forEach((s, k) => {
          const v = idx[k].get(x);
          if (v == null || !Number.isFinite(v) || v === 0) return;
          const base = v > 0 ? up : dn0, top = base + v;
          if (v > 0) up = top; else dn0 = top;
          const ya = Y(base), yb = Y(top);
          rects.push({ x: X(x) - bw / 2, y: Math.min(ya, yb), w: bw, h: Math.max(0.6, Math.abs(ya - yb) - (bw > 4 ? 1 : 0)), c: s.color, id: s.id });
        });
      }
    }
    // заливка між двома рядами
    let bpos = '', bneg = '';
    if (between) {
      const A = vis.find(s => s.id === between.a), B = vis.find(s => s.id === between.b);
      if (A && B) {
        const xs = new Set([a, b]);
        for (const s of [A, B]) {
          const pp = winPts(s.pts, a, b, X, PW);
          for (const q of pp) if (q[0] >= a && q[0] <= b) { xs.add(q[0]); if (s.kind === 'step') xs.add(q[0] - 0.01); }
        }
        const sx = [...xs].sort((p, q) => p - q);
        const val = (s, x) => {
          if (s.kind === 'step') { const q = valAt(s, x); return q ? q[1] : null; }
          const p = s.pts, i = lb(p, x);
          if (i <= 0 || i >= p.length) return i < p.length && p[i][0] === x ? p[i][1] : null;
          const l = p[i - 1], r = p[i];
          if (l[1] == null || r[1] == null || r[0] - l[0] > 45) return null;
          return l[1] + ((r[1] - l[1]) * (x - l[0])) / (r[0] - l[0] || 1);
        };
        let prev = null;
        const quad = (pa, pb) => `M${f1(X(pa[0]))} ${f1(Y(pa[1]))}L${f1(X(pb[0]))} ${f1(Y(pb[1]))}L${f1(X(pb[0]))} ${f1(Y(pb[2]))}L${f1(X(pa[0]))} ${f1(Y(pa[2]))}Z`;
        for (const x of sx) {
          const va = val(A, x), vb = val(B, x);
          const cur = va == null || vb == null ? null : [x, va, vb];
          if (prev && cur) {
            const d1 = prev[1] - prev[2], d2 = cur[1] - cur[2];
            if (d1 * d2 >= 0) { const dd = quad(prev, cur); if (d1 + d2 >= 0) bpos += dd; else bneg += dd; }
            else {
              const t = d1 / (d1 - d2), xc = prev[0] + t * (cur[0] - prev[0]), yc = prev[1] + t * (cur[1] - prev[1]);
              const mid = [xc, yc, yc];
              const d1s = quad(prev, mid), d2s = quad(mid, cur);
              if (d1 > 0) { bpos += d1s; bneg += d2s; } else { bneg += d1s; bpos += d2s; }
            }
          }
          prev = cur;
        }
      }
    }
    // складені площі: кожен ряд лежить на сумі попередніх
    const stackP = [];
    const stacks = vis.filter(s => s.kind === 'stack');
    if (stacks.length) {
      const xs = [...new Set(stacks.flatMap(s => s.pts.filter(q => q[0] >= a - 40 && q[0] <= b + 40).map(q => q[0])))].sort((p, q) => p - q);
      let lower = xs.map(() => 0);
      for (const s of stacks) {
        const m = new Map(s.pts.map(q => [q[0], q[1]]));
        const upper = xs.map((x, i) => lower[i] + (m.get(x) || 0));
        if (xs.length > 1) {
          const top = xs.map((x, i) => f1(X(x)) + ' ' + f1(Y(upper[i])));
          const bot = xs.map((x, i) => f1(X(x)) + ' ' + f1(Y(lower[i]))).reverse();
          stackP.push({ id: s.id, c: s.color, d: 'M' + top.join('L') + 'L' + bot.join('L') + 'Z', edge: 'M' + top.join('L') });
        }
        lower = upper;
      }
    }
    return { paths, rects, bpos, bneg, stackP };
  }, [series, a, b, W, H, lo, hi, log, between]);

  const xt = xTicksDays(a, b, PW, fmt);
  const prim = vis[0];
  const onMove = e => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = Math.max(M.l, Math.min(W - M.r, e.clientX - r.left));
    let x = a + ((px - M.l) / PW) * (b - a);
    if (prim) { const p = prim.pts, i = lb(p, x); const c = [p[i - 1], p[i]].filter(Boolean).sort((q, s) => Math.abs(q[0] - x) - Math.abs(s[0] - x))[0]; if (c && Math.abs(X(c[0]) - X(x)) < 40) x = c[0]; }
    setHov(x);
  };
  const tipRows = hov == null ? [] : vis.map(s => { const q = valAt(s, hov); return q && q[1] != null ? { s, q } : null; }).filter(Boolean);
  const showTip = hov != null && hov >= a - 1 && hov <= b + 1 && tipRows.length > 0;
  const last = prim && prim.pts.length ? prim.pts[prim.pts.length - 1] : null;
  // підписи подій без накладань
  const evs = [];
  let lastX = -1e9;
  for (const e of [...(mob ? events.slice(0, 3) : events)].sort((p, q) => p.x - q.x)) {
    if (e.x < a || e.x > b) continue;
    const x = X(e.x), wl = e.label ? e.label.length * 5.6 + 8 : 0;
    evs.push({ ...e, px: x, show: !!e.label && x - lastX > 0 && x + wl < W - 2 });
    if (e.label && x - lastX > 0 && x + wl < W - 2) lastX = x + wl;
  }

  return (
    <div className="nb-tc" ref={ref}>
      <svg width={W} height={H} className="nb-svg" role="img" aria-label={label}>
        <defs>
          <Glow id={`${u}-glow`} W={W} H={H} s1={1.6} s2={5} k={0.9} />
          {vis.filter(s => s.kind === 'area').map(s => (
            <linearGradient key={s.id} id={`${u}-g-${s.id}`} x1="0" x2="0" y1={M.t} y2={y0} gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor={s.color} stopOpacity={s.fillTop ?? 0.38} /><stop offset="1" stopColor={s.color} stopOpacity="0.02" />
            </linearGradient>
          ))}
          <clipPath id={`${u}-clip`}><rect x={M.l} y={M.t - 6} width={PW} height={PH + 12} /></clipPath>
        </defs>
        {spans.map((s, k) => {
          const x1 = X(Math.max(a, s.x0)), x2 = X(Math.min(b, s.x1));
          if (x2 <= x1) return null;
          return (
            <g key={'sp' + k} className="nb-span">
              <rect x={x1} y={M.t} width={x2 - x1} height={PH} fill={s.color || '#fff'} opacity={s.op ?? 0.07} />
              {s.label && x2 - x1 > s.label.length * 5.4 + 6 && <text x={x1 + 4} y={s.lpos === 'bottom' ? M.t + PH - 6 : M.t - 6} className="nb-span-l">{s.label}</text>}
            </g>
          );
        })}
        {yt.map(v => (
          <g key={'y' + v}>
            <line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className={v === 0 && !log ? 'nb-zero' : 'nb-grid'} />
            <text x={M.l - 7} y={Y(v) + 4} textAnchor="end" className="nb-ax">{yFmt(v)}</text>
          </g>
        ))}
        {xt.map(t => <text key={'x' + t.x} x={X(t.x)} y={H - 6} textAnchor="middle" className="nb-ax">{t.label}</text>)}
        <g clipPath={`url(#${u}-clip)`}>
          {bands.map((bd, k) => {
            const x1 = X(Math.max(a, bd.x0 ?? a)), x2 = X(Math.min(b, bd.x1 ?? b));
            if (x2 <= x1) return null;
            return (
              <g key={'bd' + k}>
                <rect x={x1} y={Y(bd.y1)} width={x2 - x1} height={Math.max(1, Y(bd.y0) - Y(bd.y1))} fill={bd.color || C.band} opacity={bd.op ?? 0.1} />
                {bd.line != null && <line x1={x1} x2={x2} y1={Y(bd.line)} y2={Y(bd.line)} stroke={bd.color || C.band} strokeOpacity=".45" strokeWidth="1" />}
                {bd.label && x2 - x1 > bd.label.length * 5.6 + 10 && <text x={x1 + 6} y={Y(bd.y1) - 4} className="nb-band-l">{bd.label}</text>}
              </g>
            );
          })}
          {geo.bpos && <path d={geo.bpos} fill={between.pos} opacity=".22" />}
          {geo.bneg && <path d={geo.bneg} fill={between.neg} opacity=".26" />}
          {geo.stackP.map(p => (
            <g key={'st' + p.id}>
              <path d={p.d} fill={p.c} opacity={0.34} />
              <path d={p.edge} fill="none" stroke={p.c} strokeWidth="1.3" strokeOpacity=".9" />
            </g>
          ))}
          {geo.rects.map((r, k) => <rect key={'r' + k} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.w > 5 ? 1.5 : 0} fill={r.c} opacity={hov != null && showTip && Math.abs(r.x + r.w / 2 - X(hov)) < r.w ? 1 : 0.82} />)}
          {vis.filter(s => s.kind === 'dot').map(s => s.pts.filter(q => q[0] >= a && q[0] <= b && q[1] != null).map(q => (
            <circle key={s.id + q[0]} cx={X(q[0])} cy={Y(q[1])} r={small ? 2.2 : 2.8} fill={s.color} stroke="#0B0F16" strokeWidth="1" />
          )))}
          {vis.map(s => s.kind !== 'bar' && s.kind !== 'stack' && s.kind !== 'dot' && geo.paths[s.id] && (
            <g key={s.id} className="nb-series">
              {geo.paths[s.id].under && <path d={geo.paths[s.id].under} fill={`url(#${u}-g-${s.id})`} />}
              <path d={geo.paths[s.id].d} fill="none" stroke={s.color} strokeWidth={s.w ?? (small ? 1.6 : 2)} strokeLinejoin="round" strokeLinecap="round"
                filter={s.glow === false || mob ? undefined : `url(#${u}-glow)`} opacity={s.op ?? 1} className={reduced() ? '' : 'nb-draw'} pathLength={reduced() ? undefined : 1} />
            </g>
          ))}
        </g>
        {evs.map((e, k) => (
          <g key={'ev' + k} className="nb-ev">
            <line x1={e.px} x2={e.px} y1={M.t} y2={M.t + PH} />
            <path d={`M${e.px} ${M.t - 7}l4 4l-4 4l-4 -4z`} fill={e.color || C.ruby} />
            {e.show && <text x={e.px + 7} y={M.t - 3} className="nb-ev-l">{e.label}</text>}
          </g>
        ))}
        {live && last && last[0] <= b && last[0] >= a && last[1] != null && !['bar', 'stack', 'dot'].includes(prim.kind) && (
          <g className="nb-live" transform={`translate(${X(last[0])},${Y(last[1])})`}>
            <circle r="9" fill={prim.color} className="nb-live-ring" /><circle r="3.6" fill={prim.color} stroke="#0B0F16" strokeWidth="1.5" />
          </g>
        )}
        {showTip && (
          <g className="nb-cross">
            <line x1={X(hov)} x2={X(hov)} y1={M.t} y2={M.t + PH} />
            {tipRows.filter(r => r.s.kind !== 'bar' && r.s.kind !== 'stack').map(({ s, q }) => <circle key={s.id} cx={X(s.kind === 'step' ? hov : q[0])} cy={Y(q[1])} r="4" fill={s.color} stroke="#0B0F16" strokeWidth="2" />)}
          </g>
        )}
        <rect x={M.l} y={0} width={PW} height={H} fill="transparent" style={{ touchAction: 'pan-y' }}
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHov(null)} onClick={onPick ? () => hov != null && onPick(hov) : undefined} />
      </svg>
      {showTip && (
        <div className="nb-tip" style={{ ...tipSide(X(hov), W, 14), top: M.t }}>
          <strong>{fmtX ? fmtX(hov, tipRows[0] && tipRows[0].q[0]) : di(hov)}</strong>
          {tipRows.map(({ s, q }) => (
            <span key={s.id}><i style={{ background: s.color }} /><em>{s.label}</em><b>{(s.fmt || yFmt)(q[1])}</b></span>
          ))}
          {tipNote && tipNote(hov)}
        </div>
      )}
      {nav && <Brush {...nav} a={a} b={b} ml={M.l} mr={M.r} W={W} fmt={fmt} />}
    </div>
  );
}

// ---------- навігатор: вся історія дрібно, вікно тягнеться за середину і за краї ----------
function Brush({ pts, lo, hi, setWin, a, b, ml, mr, W, color = C.usd, minSpan = 20, label, fmt }) {
  const u = useUid('br'), NH = 40, drag = useRef(null);
  const PW = Math.max(10, W - ml - mr);
  const X = x => ml + ((x - lo) / Math.max(1, hi - lo)) * PW;
  const inv = px => lo + ((px - ml) / PW) * (hi - lo);
  const { d, under } = useMemo(() => {
    let mn = Infinity, mx = -Infinity;
    for (const q of pts) if (q[1] != null) { if (q[1] < mn) mn = q[1]; if (q[1] > mx) mx = q[1]; }
    const Yb = v => 5 + (1 - (v - mn) / (mx - mn || 1)) * (NH - 10);
    const p = winPts(pts, lo, hi, X, PW / 2);
    const dd = linePath(p, X, Yb);
    const ok = p.filter(q => q[1] != null);
    return { d: dd, under: ok.length > 1 ? dd + `L${f1(X(ok[ok.length - 1][0]))} ${NH}L${f1(X(ok[0][0]))} ${NH}Z` : '' };
  }, [pts, lo, hi, W]);
  const clampWin = (na, nb) => { const w = nb - na; if (na < lo) { na = lo; nb = lo + w; } if (nb > hi) { nb = hi; na = hi - w; } return [Math.max(lo, na), Math.min(hi, nb)]; };
  const down = e => {
    const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, xa = X(a), xb = X(b);
    let mode = 'move';
    if (Math.abs(px - xa) <= 10) mode = 'l';
    else if (Math.abs(px - xb) <= 10) mode = 'r';
    else if (px < xa || px > xb) { const w = b - a, c = inv(px); const nw = clampWin(c - w / 2, c + w / 2); setWin(nw); drag.current = { mode: 'move', x0: px, a0: nw[0], b0: nw[1] }; e.currentTarget.setPointerCapture(e.pointerId); return; }
    drag.current = { mode, x0: px, a0: a, b0: b };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = e => {
    const g = drag.current;
    if (!g) return;
    const r = e.currentTarget.getBoundingClientRect(), dx = inv(e.clientX - r.left) - inv(g.x0);
    if (g.mode === 'move') setWin(clampWin(g.a0 + dx, g.b0 + dx));
    else if (g.mode === 'l') setWin([Math.max(lo, Math.min(g.b0 - minSpan, g.a0 + dx)), g.b0]);
    else setWin([g.a0, Math.min(hi, Math.max(g.a0 + minSpan, g.b0 + dx))]);
  };
  const up = () => { drag.current = null; };
  const key = e => {
    const w = b - a, s = Math.max(1, w * 0.1);
    if (e.key === 'ArrowLeft') { e.preventDefault(); setWin(clampWin(a - s, b - s)); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setWin(clampWin(a + s, b + s)); }
  };
  return (
    <svg width={W} height={NH + 4} className="nb-brush" role="slider" tabIndex={0} aria-label={label} aria-valuemin={lo} aria-valuemax={hi} aria-valuenow={Math.round(a)}
      aria-valuetext={`${di(a)} … ${di(b)}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
      <defs><linearGradient id={`${u}-g`} x1="0" x2="0" y1="0" y2={NH} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={color} stopOpacity=".32" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <rect x={ml} y={1} width={PW} height={NH} rx="6" className="nb-brush-bg" />
      <path d={under} fill={`url(#${u}-g)`} />
      <path d={d} fill="none" stroke={color} strokeWidth="1.2" strokeOpacity=".9" />
      <rect x={ml} y={1} width={Math.max(0, X(a) - ml)} height={NH} className="nb-brush-shade" />
      <rect x={X(b)} y={1} width={Math.max(0, ml + PW - X(b))} height={NH} className="nb-brush-shade" />
      <rect x={X(a)} y={1} width={Math.max(2, X(b) - X(a))} height={NH} rx="5" className="nb-brush-win" />
      {[X(a), X(b)].map((x, k) => <g key={k} transform={`translate(${x},${NH / 2 + 1})`} className="nb-brush-h"><rect x="-4" y="-11" width="8" height="22" rx="3" /><line x1="-1.2" x2="-1.2" y1="-5" y2="5" /><line x1="1.2" x2="1.2" y1="-5" y2="5" /></g>)}
    </svg>
  );
}

// ---------- мініатюра для плитки ----------
export function Spark({ pts, color = C.usd, height = 44, kind = 'area', zero = false }) {
  const ref = useRef(null), W = useWidth(ref, 200), u = useUid('sk');
  const ok = pts.filter(q => q[1] != null && Number.isFinite(q[1]));
  if (ok.length < 2) return <div ref={ref} style={{ height }} />;
  let lo = Math.min(...ok.map(q => q[1])), hi = Math.max(...ok.map(q => q[1]));
  if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  const a = ok[0][0], b = ok[ok.length - 1][0];
  const X = x => 2 + ((x - a) / (b - a || 1)) * (W - 8), Y = v => 4 + (1 - (v - lo) / (hi - lo || 1)) * (height - 8);
  const d = linePath(ok, X, Y, kind === 'step');
  const lx = X(b), ly = Y(ok[ok.length - 1][1]);
  return (
    <div ref={ref} className="nb-spark">
      <svg width={W} height={height} aria-hidden="true">
        <defs><linearGradient id={`${u}-g`} x1="0" x2="0" y1="0" y2={height} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {zero && <line x1="0" x2={W} y1={Y(0)} y2={Y(0)} className="nb-zero" />}
        {kind !== 'step' && <path d={d + `L${f1(lx)} ${height}L${f1(X(a))} ${height}Z`} fill={`url(#${u}-g)`} />}
        <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx={lx} cy={ly} r="2.8" fill={color} /><circle cx={lx} cy={ly} r="6" fill={color} className="nb-live-ring" />
      </svg>
    </div>
  );
}

// ---------- календар щоденних змін курсу за рік ----------
export function CalendarHeat({ year, days, fmt, T, thresholds = [0.05, 0.3, 1], onHover }) {
  const ref = useRef(null), W = useWidth(ref, 760);
  const [hov, setHov] = useState(null);
  const split = W < 640;
  const jan1 = Date.UTC(year, 0, 1) / DAY, dow0 = (new Date(jan1 * DAY).getUTCDay() + 6) % 7;
  const nDays = (Date.UTC(year + 1, 0, 1) / DAY) - jan1;
  const weeks = Math.ceil((nDays + dow0) / 7);
  const half = split ? Math.ceil(weeks / 2) : weeks;
  const L = 26, cell = Math.max(6, Math.min(22, Math.floor((W - L - 4) / half)) - 2), gap = 2, st = cell + gap;
  const rowsH = 5 * st + 18;
  const H = (split ? 2 : 1) * rowsH + 4;
  const byDay = new Map(days.map(q => [q.d, q]));
  const cells = [];
  for (let i = 0; i < nDays; i++) {
    const d = jan1 + i, wk = Math.floor((i + dow0) / 7), dow = (i + dow0) % 7;
    if (dow > 4) continue;   // на вихідні діє курс п'ятниці: лише робочі дні
    const part = split && wk >= half ? 1 : 0, col = part ? wk - half : wk;
    cells.push({ d, x: L + col * st, y: part * rowsH + 14 + dow * st, q: byDay.get(d) });
  }
  const mLab = [];
  for (let m = 0; m < 12; m++) {
    const d = Date.UTC(year, m, 1) / DAY, i = d - jan1, wk = Math.floor((i + dow0) / 7), part = split && wk >= half ? 1 : 0;
    mLab.push({ m, x: L + (part ? wk - half : wk) * st, y: part * rowsH + 10 });
  }
  const h = hov ? cells.find(c => c.d === hov) : null;
  return (
    <div className="nb-cal" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={T.calLabel(year)}>
        {mLab.map(l => <text key={l.m} x={l.x} y={l.y} className="nb-ax">{fmt.monShort(l.m)}</text>)}
        {[0, 2, 4].map(k => [0, 1].slice(0, split ? 2 : 1).map(p => <text key={k + '-' + p} x={L - 6} y={p * rowsH + 14 + k * st + cell - 1} textAnchor="end" className="nb-ax">{T.dow[k]}</text>))}
        {cells.map(c => {
          const k = c.q ? divClass(c.q.v, thresholds) : -1;
          return <rect key={c.d} x={c.x} y={c.y} width={cell} height={cell} rx={Math.min(3, cell / 4)} fill={k < 0 ? '#151B25' : DIV7[k]}
            className={hov === c.d ? 'nb-cal-on' : ''} onPointerEnter={() => { setHov(c.d); onHover && onHover(c.d); }} onPointerLeave={() => setHov(null)} />;
        })}
      </svg>
      {h && h.q && (
        <div className="nb-tip nb-cal-tip" style={{ ...tipSide(h.x + cell / 2, W, 10), top: h.y + cell + 6 }}>
          <strong>{fmt.day(h.d)}</strong>
          <span><i style={{ background: DIV7[divClass(h.q.v, thresholds)] }} /><em>{T.calRate}</em><b>{fmt.num(h.q.r, 4)}</b></span>
          <span><i /><em>{T.calChg}</em><b>{fmt.signed(h.q.v, 2)}%</b></span>
        </div>
      )}
    </div>
  );
}

// ---------- «хребти»: розподіл щоденних змін курсу за кожен рік ----------
export function Ridges({ rows, range = 3, fmt, T, sel, onSel }) {
  const ref = useRef(null), W = useWidth(ref, 760), u = useUid('rg');
  const [hov, setHov] = useState(null);
  const mob = W < 560;
  const L = 40, R = 60, rowH = mob ? 15 : 18, amp = rowH * 2.6, top = amp + 6;
  const H = top + rows.length * rowH + 26;
  const N = 121, xs = Array.from({ length: N }, (_, i) => -range + (2 * range * i) / (N - 1));
  const X = v => L + ((v + range) / (2 * range)) * (W - L - R);
  const dens = useMemo(() => rows.map(r => {
    const v = r.vals.filter(Number.isFinite), n = v.length;
    if (n < 5) return null;
    const mean = v.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / n) || 0.01;
    const sorted = [...v].sort((p, q) => p - q), iqr = sorted[Math.floor(n * 0.75)] - sorted[Math.floor(n * 0.25)];
    const bw = Math.max(0.02, 0.9 * Math.min(sd, (iqr || sd) / 1.34) * n ** -0.2);
    const ys = xs.map(x => { let s = 0; for (const t of v) { const z = (x - Math.max(-range, Math.min(range, t))) / bw; if (z > -4 && z < 4) s += Math.exp(-0.5 * z * z); } return s / (n * bw * 2.5066); });
    return { ys, sd, mean, n };
  }), [rows, range]);
  // кожен хребет за власним піком: видно форму і спокійних, і нервових років
  const sds = dens.filter(Boolean).map(d => d.sd).sort((p, q) => p - q);
  const colOf = sd => { const r = sds.length > 1 ? sds.indexOf(sd) / (sds.length - 1) : 0; return SEQW[Math.min(SEQW.length - 1, 1 + Math.round(r * (SEQW.length - 2)))]; };
  const ticks = [-range, -range / 2, 0, range / 2, range];
  return (
    <div className="nb-ridges" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={T.ridgeLabel}>
        {ticks.map(t => <g key={t}><line x1={X(t)} x2={X(t)} y1={8} y2={H - 20} className={t === 0 ? 'nb-zero' : 'nb-grid'} /><text x={X(t)} y={H - 6} textAnchor="middle" className="nb-ax">{fmt.signed(t, t % 1 ? 1 : 0)}%</text></g>)}
        {rows.map((r, k) => {
          const d = dens[k];
          if (!d) return null;
          const base = top + k * rowH, c = colOf(d.sd);
          const pk = Math.max(...d.ys) || 1;
          const pts = xs.map((x, i) => [X(x), base - (d.ys[i] / pk) * amp]);
          const line = 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L');
          const on = hov === k || sel === r.label;
          return (
            <g key={r.label} className={'nb-ridge' + (on ? ' on' : '') + (hov != null && !on ? ' dim' : '')} pointerEvents="none">
              <path d={line + `L${f1(X(range))} ${base}L${f1(X(-range))} ${base}Z`} fill={c} fillOpacity={on ? 0.55 : 0.28} stroke="#0B0F16" strokeWidth="1.5" />
              <path d={line} fill="none" stroke={c} strokeWidth={on ? 2 : 1.2} />
              <text x={L - 6} y={base - 2} textAnchor="end" className={'nb-ax' + (on ? ' nb-ax-on' : '')}>{r.label}</text>
              {on && <text x={W - R + 6} y={base - 2} className="nb-ridge-sd">σ {fmt.num(d.sd, 2)}%</text>}
            </g>
          );
        })}
        {/* шар влучання поверх: кожен рядок ловить свій рік, хоч хребти й заходять на сусідні рядки */}
        {rows.map((r, k) => dens[k] && (
          <rect key={'h' + r.label} className="nb-ridge-hit" data-year={r.label} x={0} y={top + k * rowH - rowH} width={W} height={rowH} fill="transparent"
            onPointerEnter={() => setHov(k)} onPointerLeave={() => setHov(null)} onClick={() => onSel && onSel(r.label)} />
        ))}
      </svg>
    </div>
  );
}

// ---------- теплова карта: рядки × місяці ----------
export function Heatmap({ rows, k0, k1, fmt, T, thresholds = [1, 5, 15], cellMax = 22, sel, onSel, valFmt }) {
  const ref = useRef(null), W = useWidth(ref, 760);
  const [hov, setHov] = useState(null);
  const mob = W < 560;
  const L = mob ? 112 : 190, n = k1 - k0 + 1;
  const cw = Math.max(3, Math.min(cellMax, (W - L - 8) / n)), ch = mob ? 20 : 22;
  const H = 18 + rows.length * (ch + 2) + 4;
  const years = [];
  for (let k = k0; k <= k1; k++) if (k % 12 === 0 || k === k0) years.push(k);
  const h = hov && rows[hov.r] ? { ...hov, row: rows[hov.r], v: rows[hov.r].get(hov.k) } : null;
  return (
    <div className="nb-heat" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={T.heatLabel}>
        {years.filter((k, i) => i === 0 || (k - years[i - 1]) * cw > 30).map(k => <text key={k} x={L + (k - k0) * cw} y={11} className="nb-ax">{k % 12 === 0 ? Math.floor(k / 12) : fmt.monShort(k % 12)}</text>)}
        {rows.map((r, ri) => (
          <g key={r.id} className={'nb-heat-row' + (sel === r.id ? ' on' : '')} onClick={() => onSel && onSel(r.id)}>
            <text x={L - 8} y={18 + ri * (ch + 2) + ch / 2 + 4} textAnchor="end" className={'nb-heat-l' + (r.bold ? ' b' : '') + (sel === r.id ? ' on' : '')}>{r.label}</text>
            {Array.from({ length: n }, (_, i) => {
              const k = k0 + i, v = r.get(k), c = divClass(v, thresholds);
              return <rect key={k} x={L + i * cw} y={18 + ri * (ch + 2)} width={Math.max(1, cw - (cw > 5 ? 1 : 0))} height={ch} rx={cw > 8 ? 2 : 0} fill={c < 0 ? '#121820' : DIV7[c]}
                onPointerEnter={() => setHov({ r: ri, k, x: L + i * cw + cw / 2, y: 18 + ri * (ch + 2) + ch })} onPointerLeave={() => setHov(null)} />;
            })}
          </g>
        ))}
        {h && <rect x={h.x - cw / 2} y={h.y - ch} width={cw} height={ch} fill="none" stroke="#fff" strokeWidth="1.5" pointerEvents="none" />}
      </svg>
      {h && Number.isFinite(h.v) && (
        <div className="nb-tip" style={{ ...tipSide(h.x, W, 10), top: h.y + 6 }}>
          <strong>{h.row.label}</strong>
          <span><i style={{ background: DIV7[divClass(h.v, thresholds)] }} /><em>{fmt.month(h.k)}</em><b>{valFmt ? valFmt(h.v) : fmt.signed(h.v, 1) + '%'}</b></span>
        </div>
      )}
    </div>
  );
}

// легенда розбіжної шкали
export function DivLegend({ thresholds, fmt, T, unit = '%', labels }) {
  const t = thresholds, d = x => fmt.num(x, x < 1 ? 2 : 0);
  const lab = [`≤ −${d(t[2])}`, `−${d(t[1])}`, `−${d(t[0])}`, `±${d(t[0])}`, `+${d(t[0])}`, `+${d(t[1])}`, `≥ +${d(t[2])}`];
  return (
    <div className="nb-divlg">
      {labels && <small>{labels[0]}</small>}
      {DIV7.map((c, k) => <span key={k}><i style={{ background: c }} />{k === 0 || k === 3 || k === 6 ? lab[k] + unit : ''}</span>)}
      {labels && <small>{labels[1]}</small>}
    </div>
  );
}

// ---------- спіраль інфляції: кут за місяцем, відстань від центру за річною інфляцією ----------
export function Spiral({ k0, vals, fmt, T, target = 5, playing, setPlaying, rings = [0, 5, 10, 20, 40] }) {
  const ref = useRef(null), W = useWidth(ref, 520), u = useUid('sp');
  const S = Math.min(W, 560), cx = S / 2, cy = S / 2, R = S / 2 - 30, r0 = R * 0.12;
  const ok = vals.map((v, i) => [k0 + i, v]).filter(q => Number.isFinite(q[1]));
  const vmin = Math.min(0, ...ok.map(q => q[1])), vmax = Math.max(...ok.map(q => q[1]), rings[rings.length - 1]);
  const rad = v => r0 + Math.sqrt(Math.max(0, v - vmin) / (vmax - vmin || 1)) * (R - r0);
  const pos = (k, v) => { const ang = ((k % 12) / 12) * 2 * Math.PI - Math.PI / 2; const r = rad(v); return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)]; };
  const [n, setN] = useState(ok.length);
  const raf = useRef(0);
  useEffect(() => {
    if (!playing) return undefined;
    if (reduced()) { setN(ok.length); setPlaying(false); return undefined; }
    let i = n >= ok.length ? 0 : n, t0 = 0;
    const tick = t => {
      if (!t0) t0 = t;
      if (t - t0 > 45) { t0 = t; i += 1; setN(i); }
      if (i < ok.length) raf.current = requestAnimationFrame(tick); else setPlaying(false);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing]);
  const y0 = Math.floor(ok[0][0] / 12), y1 = Math.floor(ok[ok.length - 1][0] / 12);
  const colY = y => { const r = (y - y0) / Math.max(1, y1 - y0); return SEQW[Math.min(SEQW.length - 1, Math.round(r * (SEQW.length - 1)))]; };
  // кожен місяць: дуга з кількох кроків (кут і радіус змінюються плавно), тож виток схожий на спіраль, а не на багатокутник
  const segs = [];
  for (let i = 1; i < Math.min(n, ok.length); i++) {
    const [ka, va] = ok[i - 1], [kb, vb] = ok[i];
    if (kb - ka !== 1) continue;
    const ra = rad(va), rb = rad(vb), aa = ((ka % 12) / 12) * 2 * Math.PI - Math.PI / 2, ab = aa + (2 * Math.PI) / 12;
    let d = '';
    for (let j = 0; j <= 6; j++) { const t = j / 6, r = ra + (rb - ra) * t, an = aa + (ab - aa) * t; d += (j ? 'L' : 'M') + f1(cx + r * Math.cos(an)) + ' ' + f1(cy + r * Math.sin(an)); }
    segs.push({ k: kb, d, c: colY(Math.floor(kb / 12)), last: i >= n - 13 });
  }
  const cur = ok[Math.max(0, Math.min(n, ok.length) - 1)];
  const cp = pos(cur[0], cur[1]);
  return (
    <div className="nb-spiral" ref={ref}>
      <svg width={W} height={S} viewBox={`${(S - W) / 2} 0 ${W} ${S}`} role="img" aria-label={T.spiralLabel}>
        <defs><Glow id={`${u}-glow`} W={S} H={S} s1={1.4} s2={4} k={0.8} /></defs>
        {rings.map(v => v >= vmin && (
          <g key={v}>
            <circle cx={cx} cy={cy} r={rad(v)} fill="none" className={v === target ? 'nb-ring-t' : 'nb-ring'} />
            <text x={cx + 4} y={cy - rad(v) - 3} className={v === target ? 'nb-ring-tl' : 'nb-ax'}>{fmt.num(v, 0)}%</text>
          </g>
        ))}
        {Array.from({ length: 12 }, (_, m) => { const ang = (m / 12) * 2 * Math.PI - Math.PI / 2; return <text key={m} x={cx + (R + 16) * Math.cos(ang)} y={cy + (R + 16) * Math.sin(ang) + 4} textAnchor="middle" className="nb-ax">{fmt.monShort(m)}</text>; })}
        <g filter={`url(#${u}-glow)`}>
          {segs.map(s => <path key={s.k} d={s.d} fill="none" stroke={s.c} strokeWidth={s.last ? 2.4 : 1.5} strokeLinecap="round" strokeLinejoin="round" opacity={s.last ? 1 : 0.85} />)}
        </g>
        <circle cx={cp[0]} cy={cp[1]} r="8" fill={C.ruby} className="nb-live-ring" />
        <circle cx={cp[0]} cy={cp[1]} r="4" fill={C.ruby} stroke="#0B0F16" strokeWidth="1.5" />
        <text x={cx} y={cy - 4} textAnchor="middle" className="nb-spiral-y">{fmt.month(cur[0])}</text>
        <text x={cx} y={cy + 20} textAnchor="middle" className="nb-spiral-v">{fmt.num(cur[1], 1)}%</text>
      </svg>
    </div>
  );
}

// ---------- карта областей ----------
export function UaMap({ values, fmt, T, scale, sel, onSel, valFmt }) {
  const ref = useRef(null), W = useWidth(ref, 640);
  const [hov, setHov] = useState(null);
  const H = Math.round((W * UA_H) / UA_W);
  const k = W / UA_W;
  const h = hov && { id: hov.id, v: values[hov.id] };
  return (
    <div className="nb-map" ref={ref}>
      <svg width={W} height={H} viewBox={`0 0 ${UA_W} ${UA_H}`} role="img" aria-label={T.mapLabel}>
        <defs>
          <pattern id="nb-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#121820" /><line x1="0" y1="0" x2="0" y2="8" stroke="#3A4454" strokeWidth="2.2" /></pattern>
        </defs>
        {UA_REGIONS.map(r => {
          const v = values[r.id], has = Number.isFinite(v);
          return <path key={r.id} d={r.d} fill={has ? scale(v) : 'url(#nb-hatch)'} className={'nb-reg' + (sel === r.id || hov?.id === r.id ? ' on' : '')}
            onPointerEnter={e => setHov({ id: r.id })} onPointerLeave={() => setHov(null)} onClick={() => onSel && onSel(r.id)} />;
        })}
        <path d={UA_BORDER} className="nb-border" />
      </svg>
      {h && (
        <div className="nb-tip nb-map-tip">
          <strong>{T.region(h.id)}</strong>
          <span><i style={{ background: Number.isFinite(h.v) ? scale(h.v) : '#3A4454' }} /><em>{T.mapVal}</em><b>{Number.isFinite(h.v) ? (valFmt ? valFmt(h.v) : fmt.num(h.v, 1) + '%') : T.noData}</b></span>
        </div>
      )}
    </div>
  );
}

// ---------- розсіювання з лінією регресії ----------
export function Scatter({ pts, groups, fit, xFmt, yFmt, xLabel, yLabel, fmt, T, height = 340, label }) {
  const ref = useRef(null), W = useWidth(ref, 640);
  const [hov, setHov] = useState(null);
  const H = W < 560 ? 280 : height;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const xt = niceTicks(Math.min(...xs), Math.max(...xs), 5), yt = niceTicks(Math.min(...ys), Math.max(...ys), 5);
  const M = { l: Math.max(...yt.map(v => yFmt(v).length)) * 6.6 + 30, r: 14, t: 12, b: 42 };
  const X = v => M.l + ((v - xt[0]) / (xt[xt.length - 1] - xt[0] || 1)) * (W - M.l - M.r);
  const Y = v => M.t + (1 - (v - yt[0]) / (yt[yt.length - 1] - yt[0] || 1)) * (H - M.t - M.b);
  const h = hov != null ? pts[hov] : null;
  const near = e => {
    const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    let best = -1, bd = 1e9;
    pts.forEach((p, i) => { const d = (X(p.x) - px) ** 2 + (Y(p.y) - py) ** 2; if (d < bd) { bd = d; best = i; } });
    setHov(bd < 900 ? best : null);
  };
  return (
    <div className="nb-sc" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={label}>
        {yt.map(v => <g key={'y' + v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className={v === 0 ? 'nb-zero' : 'nb-grid'} /><text x={M.l - 7} y={Y(v) + 4} textAnchor="end" className="nb-ax">{yFmt(v)}</text></g>)}
        {xt.map(v => <g key={'x' + v}><line x1={X(v)} x2={X(v)} y1={M.t} y2={H - M.b} className={v === 0 ? 'nb-zero' : 'nb-grid'} /><text x={X(v)} y={H - M.b + 16} textAnchor="middle" className="nb-ax">{xFmt(v)}</text></g>)}
        <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" className="nb-ax-t">{xLabel}</text>
        <text transform={`translate(12,${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle" className="nb-ax-t">{yLabel}</text>
        {pts.map((p, i) => <circle key={i} cx={X(p.x)} cy={Y(p.y)} r={hov === i ? 6 : 3.6} fill={groups[p.g].color} fillOpacity={hov === i ? 1 : 0.72} stroke="#0B0F16" strokeWidth="1" />)}
        {fit && (() => { const x1 = xt[0], x2 = xt[xt.length - 1]; return <line x1={X(x1)} x2={X(x2)} y1={Y(fit.a + fit.b * x1)} y2={Y(fit.a + fit.b * x2)} stroke={C.ruby} strokeWidth="2.2" />; })()}
        <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="transparent" onPointerMove={near} onPointerLeave={() => setHov(null)} />
      </svg>
      {h && (
        <div className="nb-tip" style={{ ...tipSide(X(h.x), W, 12), top: Math.max(4, Y(h.y) - 30) }}>
          <strong>{h.label}</strong>
          <span><i style={{ background: groups[h.g].color }} /><em>{xLabel}</em><b>{xFmt(h.x)}</b></span>
          <span><i /><em>{yLabel}</em><b>{yFmt(h.y)}</b></span>
        </div>
      )}
    </div>
  );
}

// ---------- кореляція за лагами ----------
export function LagBars({ r, best, fmt, T, height = 180 }) {
  const ref = useRef(null), W = useWidth(ref, 520);
  const [hov, setHov] = useState(null);
  const M = { l: 36, r: 8, t: 14, b: 30 }, n = r.length;
  const bw = (W - M.l - M.r) / n;
  const Y = v => M.t + (1 - v) * (height - M.t - M.b);
  return (
    <div className="nb-lag" ref={ref}>
      <svg width={W} height={height} role="img" aria-label={T.lagLabel}>
        {[0, 0.5, 1].map(v => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className={v === 0 ? 'nb-zero' : 'nb-grid'} /><text x={M.l - 6} y={Y(v) + 4} textAnchor="end" className="nb-ax">{fmt.num(v, 1)}</text></g>)}
        {r.map((v, i) => {
          const on = i === best, y = Y(Math.max(0, v));
          return (
            <g key={i} onPointerEnter={() => setHov(i)} onPointerLeave={() => setHov(null)}>
              <rect x={M.l + i * bw + 1.5} y={y} width={Math.max(1, bw - 3)} height={Math.max(0.5, Y(0) - y)} rx="2" fill={on ? C.ruby : C.cpi} fillOpacity={on ? 1 : hov === i ? 0.9 : 0.55} />
              {(i % (W < 560 ? 3 : 2) === 0 || on) && <text x={M.l + i * bw + bw / 2} y={height - 14} textAnchor="middle" className={'nb-ax' + (on ? ' nb-ax-on' : '')}>{i}</text>}
              {(on || hov === i) && <text x={M.l + i * bw + bw / 2} y={y - 4} textAnchor="middle" className="nb-lag-v">{fmt.num(v, 2)}</text>}
            </g>
          );
        })}
        <text x={(M.l + W - M.r) / 2} y={height - 1} textAnchor="middle" className="nb-ax-t">{T.lagAxis}</text>
      </svg>
    </div>
  );
}

// ---------- гантелі: тоді і зараз за групами ----------
export function Dumbbell({ rows, fmt, T, aLabel, bLabel }) {
  const ref = useRef(null), W = useWidth(ref, 560);
  const mob = W < 560, R = 52, rh = 26;
  const L = Math.min(Math.round(W * (mob ? 0.42 : 0.4)), Math.max(...rows.map(r => r.label.length)) * (mob ? 5.9 : 6.3) + 14);
  const all = rows.flatMap(r => [r.a, r.b]).filter(Number.isFinite);
  const xt = niceTicks(Math.min(0, ...all), Math.max(...all), mob ? 4 : 6);
  const X = v => L + ((v - xt[0]) / (xt[xt.length - 1] - xt[0] || 1)) * (W - L - R);
  const H = rows.length * rh + 30;
  return (
    <div className="nb-db" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={T.dbLabel}>
        {xt.map(v => <g key={v}><line x1={X(v)} x2={X(v)} y1={4} y2={H - 22} className={v === 0 ? 'nb-zero' : 'nb-grid'} /><text x={X(v)} y={H - 8} textAnchor="middle" className="nb-ax">{fmt.num(v, 0)}%</text></g>)}
        {rows.map((r, i) => {
          const y = 14 + i * rh;
          return (
            <g key={r.id}>
              <text x={L - 8} y={y + 4} textAnchor="end" className={'nb-heat-l' + (r.bold ? ' b' : '')}>{r.label}</text>
              {Number.isFinite(r.a) && Number.isFinite(r.b) && <line x1={X(r.a)} x2={X(r.b)} y1={y} y2={y} stroke={r.b > r.a ? DIV7[5] : DIV7[1]} strokeWidth="2.4" strokeOpacity=".8" />}
              {Number.isFinite(r.a) && <circle cx={X(r.a)} cy={y} r="4.5" fill="#64748B" stroke="#0B0F16" strokeWidth="1.5" />}
              {Number.isFinite(r.b) && <circle cx={X(r.b)} cy={y} r="5.5" fill={C.cpi} stroke="#0B0F16" strokeWidth="1.5" />}
              {Number.isFinite(r.b) && <text x={W - R + 8} y={y + 4} className="nb-db-v">{fmt.num(r.b, 1)}%</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- датчик: де значення відносно цільової смуги ----------
export function Gauge({ v, lo = -5, hi = 45, band = [4, 6], fmt, label, color = C.cpi }) {
  const S = 128, cx = S / 2, cy = S * 0.62, R = S * 0.42;
  const ang = x => Math.PI * (1 - (Math.max(lo, Math.min(hi, x)) - lo) / (hi - lo));
  const pt = (x, r = R) => [cx + r * Math.cos(ang(x)), cy - r * Math.sin(ang(x))];
  const arc = (x1, x2, r = R) => { const [ax, ay] = pt(x1, r), [bx, by] = pt(x2, r); return `M${f1(ax)} ${f1(ay)}A${r} ${r} 0 0 1 ${f1(bx)} ${f1(by)}`; };
  const [nx, ny] = pt(v, R - 4);
  return (
    <svg width={S} height={S * 0.72} className="nb-gauge" role="img" aria-label={label}>
      <path d={arc(lo, hi)} className="nb-gauge-track" />
      <path d={arc(band[0], band[1])} className="nb-gauge-band" />
      <path d={arc(lo, v)} stroke={color} className="nb-gauge-val" />
      <circle cx={nx} cy={ny} r="5" fill={color} stroke="#0B0F16" strokeWidth="2" />
      <text x={cx} y={cy - 4} textAnchor="middle" className="nb-gauge-v">{fmt.num(v, 1)}%</text>
    </svg>
  );
}
