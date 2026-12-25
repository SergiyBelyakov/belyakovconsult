// Графіки демо «Дані ОЕСР: 9 питань». SVG і HTML, неон у кольорах бренд-буку, підказки поруч із курсором.
import { useMemo, useRef, useState } from 'react';
import { useWidth, niceTicks } from '../../forecast-demo/src/charts.jsx';
import { Tip } from '../../sales-demo/src/charts.jsx';
import { BRAND, SEL, seq, buzz } from './common.jsx';

export { useWidth, niceTicks, Tip };

const isF = Number.isFinite;
export const logTicks = (lo, hi) => {
  const out = [];
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) for (const s of [1, 2, 5]) { const v = s * 10 ** e; if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v); }
  return out;
};
const pathOf = pts => { let d = '', pen = false; for (const [x, y] of pts) { if (!isF(y)) { pen = false; continue; } d += (pen ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); pen = true; } return d; };
const areaOf = (xs, lo, hi) => {
  const top = [], bot = [];
  xs.forEach((x, i) => { if (isF(lo[i]) && isF(hi[i])) { top.push([x, hi[i]]); bot.push([x, lo[i]]); } });
  if (top.length < 2) return '';
  return 'M' + top.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'L' + bot.reverse().map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
};
// Розставити підписи на кінцях ліній так, щоб вони не налазили один на одного
function spread(items, minGap, top, bottom) {
  const s = items.slice().sort((a, b) => a.y - b.y);
  for (let i = 1; i < s.length; i++) if (s[i].y - s[i - 1].y < minGap) s[i].y = s[i - 1].y + minGap;
  const over = s.length ? s[s.length - 1].y - bottom : 0;
  if (over > 0) { s[s.length - 1].y -= over; for (let i = s.length - 2; i >= 0; i--) if (s[i + 1].y - s[i].y < minGap) s[i].y = s[i + 1].y - minGap; }
  if (s.length && s[0].y < top) { const d = top - s[0].y; s.forEach(v => { v.y += d; }); }
  return s;
}
function xStep(n, W) { const per = W / Math.max(1, n); return per > 46 ? 1 : per > 22 ? 2 : per > 9 ? 5 : 10; }

// ---------- лінії за роками: факт, прогноз пунктиром, смуги інтервалів, позначки подій ----------
export function Lines({ xs, series, height = 300, yFmt, tickFmt, yDomain, future = null, futureLabel, marks = [], picked, onPick, label, endLabels = true, yTitle, tipTitle, hoverAll = false, minY, hideX = false }) {
  const ref = useRef(null), W = useWidth(ref, 720);
  const [hv, setHv] = useState(null);
  const narrow = W < 560, H = height;
  const vis = series.filter(s => !s.hidden);
  const labelW = endLabels ? (narrow ? 92 : 124) : 12;
  const maxCh = Math.floor((labelW - 10) / 6.3);
  const { y0, y1, ticks } = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    for (const s of vis) for (const a of [s.v, s.band?.lo, s.band?.hi, s.band2?.lo, s.band2?.hi]) if (a) for (const v of a) if (isF(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (!isF(lo)) { lo = 0; hi = 1; }
    if (yDomain) { if (yDomain[0] != null) lo = Math.min(lo, yDomain[0]); if (yDomain[1] != null) hi = Math.max(hi, yDomain[1]); }
    if (minY != null) lo = Math.max(minY, lo);
    const pad = (hi - lo) * 0.04 || 1;
    const t = niceTicks(lo >= 0 ? Math.max(0, lo - pad) : lo - pad, hi + pad, H < 240 ? 4 : 5);
    return { y0: t[0], y1: t[t.length - 1], ticks: t };
  }, [series, H, yDomain]);
  const tl = Math.max(...ticks.map(v => String((tickFmt || yFmt)(v)).length));
  const M = { l: Math.max(narrow ? 36 : 44, tl * 6.1 + 12), r: labelW, t: 16, b: 28 };
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const X = i => M.l + (i / Math.max(1, xs.length - 1)) * iw;
  const Y = v => M.t + (1 - (v - y0) / (y1 - y0 || 1)) * ih;
  const step = xStep(xs.length, iw);
  const ends = endLabels ? spread(vis.filter(s => s.label && !s.noEnd).map(s => { let j = s.v.length - 1; while (j >= 0 && !isF(s.v[j])) j--; return j < 0 ? null : { id: s.id, y: Y(s.v[j]), x: X(j), s }; }).filter(Boolean), 13, M.t + 4, H - M.b) : [];
  const move = e => {
    const b = ref.current.getBoundingClientRect(); const mx = e.clientX - b.left;
    const i = Math.max(0, Math.min(xs.length - 1, Math.round(((mx - M.l) / iw) * (xs.length - 1))));
    setHv({ i, x: mx, y: e.clientY - b.top });
  };
  let tip = null;
  if (hv) {
    const rows = vis.filter(s => isF(s.v[hv.i]) && (hoverAll || !s.dimTip)).map(s => ({ label: s.label || s.id, value: yFmt(s.v[hv.i]) + (s.band && isF(s.band.lo[hv.i]) ? ` (${yFmt(s.band.lo[hv.i])}…${yFmt(s.band.hi[hv.i])})` : ''), color: s.color, v: s.v[hv.i], id: s.id }));
    rows.sort((a, b) => b.v - a.v);
    const seen = new Set();
    let shown = rows.filter(r => { const k = r.label + '|' + r.v; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
    if (picked && !shown.find(r => r.id === picked)) { const p = rows.find(r => r.id === picked); if (p) shown = [...shown.slice(0, 7), p]; }
    if (shown.length) tip = { x: hv.x, y: hv.y, title: (tipTitle ? tipTitle(xs[hv.i]) : xs[hv.i]) + (future != null && hv.i >= future ? ' · ' + (futureLabel || '') : ''), rows: shown };
  }
  return (
    <div className="oe-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerMove={move} onPointerLeave={() => setHv(null)} onPointerDown={move}>
        {future != null && future < xs.length && <g className="oe-future">
          <rect x={X(future) - (future > 0 ? iw / (xs.length - 1) / 2 : 0)} y={M.t} width={W - M.r - X(future) + (future > 0 ? iw / (xs.length - 1) / 2 : 0)} height={ih} />
          {futureLabel && <text x={X(future) - iw / (xs.length - 1) / 2 + 6} y={M.t + 12}>{futureLabel}</text>}
        </g>}
        {ticks.map(t => <g key={t}><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'oe-zero' : 'oe-grid'} /><text x={M.l - 8} y={Y(t) + 3.5} textAnchor="end" className="oe-tick">{(tickFmt || yFmt)(t)}</text></g>)}
        {!hideX && xs.map((x, i) => ((x % step === 0 || (step === 1)) ? <text key={x} x={X(i)} y={H - 8} textAnchor="middle" className="oe-tick">{x}</text> : null))}
        {yTitle && <text x={M.l} y={10} className="oe-axis-t">{yTitle}</text>}
        {marks.map(m => { const i = xs.indexOf(m.x); if (i < 0) return null; const end = X(i) > W - M.r - 70; return <g key={m.x + (m.label || '')}><line x1={X(i)} x2={X(i)} y1={M.t} y2={H - M.b} className="oe-mark" /><text x={end ? X(i) - 5 : X(i) + 5} y={M.t + 26 + (m.dy || 0)} textAnchor={end ? 'end' : 'start'} className="oe-mark-t">{m.label}</text></g>; })}
        {vis.map(s => (s.band2 ? <path key={s.id + 'b2'} d={areaOf(xs.map((_, i) => X(i)), s.band2.lo.map(v => (isF(v) ? Y(v) : NaN)), s.band2.hi.map(v => (isF(v) ? Y(v) : NaN)))} fill={s.color} opacity={0.1} /> : null))}
        {vis.map(s => (s.band ? <path key={s.id + 'b'} d={areaOf(xs.map((_, i) => X(i)), s.band.lo.map(v => (isF(v) ? Y(v) : NaN)), s.band.hi.map(v => (isF(v) ? Y(v) : NaN)))} fill={s.color} opacity={0.18} /> : null))}
        {vis.map(s => {
          const pts0 = s.v.map((v, i) => [X(i), isF(v) ? Y(v) : NaN]);
          const pts = s.connect ? pts0.filter(p => isF(p[1])) : pts0;
          const on = picked === s.id, dim = picked && !on && s.dimmable !== false;
          const w = s.w || (on ? 3 : 2);
          return (
            <g key={s.id} className={'oe-line' + (dim ? ' dim' : '') + (on ? ' on' : '')} onClick={onPick && s.pickable !== false ? () => { buzz(); onPick(s.id); } : undefined} style={{ cursor: onPick && s.pickable !== false ? 'pointer' : 'default' }}>
              <path d={pathOf(pts)} fill="none" stroke="transparent" strokeWidth={12} />
              <path d={pathOf(pts)} fill="none" stroke={s.color} strokeWidth={w} strokeDasharray={s.dash || undefined} strokeLinejoin="round" strokeLinecap="round" opacity={s.op ?? 1} />
              {s.dots && pts0.map(([x, y], i) => (isF(y) ? <circle key={i} cx={x} cy={y} r={s.dots} fill={s.color} /> : null))}
            </g>
          );
        })}
        {ends.map(e => <text key={e.id} x={W - M.r + 8} y={e.y + 4} className={'oe-end' + (picked === e.id ? ' on' : '')} fill={e.s.color}>{e.s.label.length > maxCh ? e.s.label.slice(0, maxCh - 1) + '…' : e.s.label}</text>)}
        {ends.filter(e => W - M.r - e.x < 40).map(e => <line key={e.id + 'l'} x1={e.x + 3} x2={W - M.r + 5} y1={Y(e.s.v[e.s.v.length - 1 - [...e.s.v].reverse().findIndex(isF)])} y2={e.y} className="oe-endl" stroke={e.s.color} />)}
        {hv && <line x1={X(hv.i)} x2={X(hv.i)} y1={M.t} y2={H - M.b} className="oe-guide" />}
        {hv && vis.map(s => (isF(s.v[hv.i]) ? <circle key={s.id + 'h'} cx={X(hv.i)} cy={Y(s.v[hv.i])} r={picked === s.id ? 4.5 : 3} fill={s.color} stroke="#0B0F16" strokeWidth={1.4} /> : null))}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// ---------- розсіювання з лінією регресії ----------
export function Scatter({ pts, xLog, yLog, xFmt, yFmt, xTitle, yTitle, fit = true, picked, onPick, height = 360, label, labelIds = [], tipRows, xTickFmt, yTickFmt, quad }) {
  const ref = useRef(null), W = useWidth(ref, 720);
  const [tip, setTip] = useState(null);
  const narrow = W < 560, H = height;
  const tx = v => (xLog ? Math.log(v) : v), ty = v => (yLog ? Math.log(v) : v);
  const P = pts.filter(p => isF(p.x) && isF(p.y) && (!xLog || p.x > 0) && (!yLog || p.y > 0));
  const dom = (a, log) => { let lo = Math.min(...a), hi = Math.max(...a); if (log) return [lo / 1.08, hi * 1.08]; const pd = (hi - lo) * 0.06 || 1; return [lo - pd, hi + pd]; };
  const [xa, xb] = dom(P.map(p => p.x), xLog), [ya, yb] = dom(P.map(p => p.y), yLog);
  const xt = xLog ? logTicks(xa, xb) : niceTicks(xa, xb, narrow ? 4 : 6).filter(v => v >= xa && v <= xb);
  const yt = yLog ? logTicks(ya, yb) : niceTicks(ya, yb, 5).filter(v => v >= ya && v <= yb);
  const tl = Math.max(4, ...yt.map(v => String((yTickFmt || yFmt)(v)).length));
  const M = { l: Math.max(narrow ? 38 : 46, tl * 6.1 + 12), r: 16, t: 26, b: 40 };
  const X = v => M.l + ((tx(v) - tx(xa)) / (tx(xb) - tx(xa))) * (W - M.l - M.r);
  const Y = v => M.t + (1 - (ty(v) - ty(ya)) / (ty(yb) - ty(ya))) * (H - M.t - M.b);
  const ln = useMemo(() => {
    if (!fit || P.length < 3) return null;
    const xs = P.map(p => tx(p.x)), ys = P.map(p => ty(p.y)), n = xs.length;
    const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
    let sxx = 0, sxy = 0; xs.forEach((x, i) => { sxx += (x - mx) ** 2; sxy += (x - mx) * (ys[i] - my); });
    const b = sxy / sxx, a = my - b * mx;
    const steps = 24, out = [];
    for (let k = 0; k <= steps; k++) { const u = tx(xa) + ((tx(xb) - tx(xa)) * k) / steps; const v = a + b * u; out.push([M.l + (k / steps) * (W - M.l - M.r), M.t + (1 - (v - ty(ya)) / (ty(yb) - ty(ya))) * (H - M.t - M.b)]); }
    return out;
  }, [pts, W, H, fit]);
  const show = (e, p) => { const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: p.lab, rows: tipRows ? tipRows(p) : [{ label: xTitle, value: xFmt(p.x) }, { label: yTitle, value: yFmt(p.y) }] }); };
  const lab = new Set([...(labelIds || []), picked].filter(Boolean));
  return (
    <div className="oe-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerLeave={() => setTip(null)}>
        {quad && <g className="oe-quad">{quad.map((q, j) => <text key={j} x={q.x === 'l' ? M.l + 8 : W - M.r - 8} y={q.y === 't' ? M.t + 14 : H - M.b - 8} textAnchor={q.x === 'l' ? 'start' : 'end'}>{q.t}</text>)}</g>}
        {yt.map(t => <g key={'y' + t}><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className="oe-grid" /><text x={M.l - 8} y={Y(t) + 3.5} textAnchor="end" className="oe-tick">{(yTickFmt || yFmt)(t)}</text></g>)}
        {xt.map(t => <g key={'x' + t}><line x1={X(t)} x2={X(t)} y1={M.t} y2={H - M.b} className="oe-grid" /><text x={X(t)} y={H - M.b + 15} textAnchor="middle" className="oe-tick">{(xTickFmt || xFmt)(t)}</text></g>)}
        <text x={W - M.r} y={H - 4} textAnchor="end" className="oe-axis-t">{xTitle}</text>
        <text x={M.l} y={10} className="oe-axis-t">{yTitle}</text>
        {ln && <path d={pathOf(ln)} className="oe-fit" />}
        {P.map(p => {
          const on = picked === p.id;
          return (
            <g key={p.id} className={'oe-pt' + (on ? ' on' : '')} onPointerMove={e => show(e, p)} onClick={() => { if (onPick) { buzz(); onPick(p.id); } }}>
              <circle cx={X(p.x)} cy={Y(p.y)} r={(p.r || 6) + 6} fill="transparent" />
              <circle cx={X(p.x)} cy={Y(p.y)} r={on ? (p.r || 6) + 2 : p.r || 6} fill={on ? SEL : p.c || BRAND.cyan} stroke={p.ring || (on ? '#fff' : 'rgba(8,11,17,.6)')} strokeWidth={on || p.ring ? 1.8 : 1} />
            </g>
          );
        })}
        {P.filter(p => lab.has(p.id)).map(p => { const right = X(p.x) + 9 + p.lab.length * 6.6 > W - 4; return <text key={p.id + 'l'} x={right ? X(p.x) - 9 : X(p.x) + 9} y={Y(p.y) - 8} textAnchor={right ? 'end' : 'start'} className={'oe-pt-l' + (picked === p.id ? ' on' : '')}>{p.lab}</text>; })}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// ---------- горизонтальні стовпці: рейтинг, складені сегменти, гантелі ----------
export function Bars({ rows, fmt, max: max0, min: min0, onPick, picked, refs = [], label, valueW, legend, mFmt }) {
  const vals = rows.flatMap(r => [r.v, r.m1, r.m2, r.segs ? r.segs.reduce((a, s) => a + Math.max(0, s.v), 0) : null]).filter(isF);
  const max = max0 ?? Math.max(0, ...vals, ...refs.map(r => r.v)) * 1.02;
  const min = min0 ?? Math.min(0, ...vals);
  const P = v => (100 * (v - min)) / (max - min || 1);
  const z = P(0);
  return (
    <div className="oe-bars" role="list" aria-label={label} style={valueW ? { '--vw': valueW + 'px' } : undefined}>
      {legend && <div className="oe-legend">{legend.map(l => <span key={l.label} style={{ '--c': l.c }}><i className={l.kind === 'dot' ? 'dot' : ''} />{l.label}</span>)}</div>}
      {rows.map(r => {
        const on = picked === r.id;
        let left = Math.min(z, P(r.v ?? 0)), width = Math.abs(P(r.v ?? 0) - z);
        return (
          <button type="button" role="listitem" key={r.id + (r.key || '')} className={'oe-bar-row' + (on ? ' on' : '') + (r.hl ? ' hl' : '') + (r.muted ? ' muted' : '')} onClick={() => { if (onPick && r.pickable !== false) { buzz(); onPick(r.id); } }} disabled={!onPick || r.pickable === false} title={r.title}>
            <span className="oe-bar-lab">{r.label}{r.tag && <small>{r.tag}</small>}</span>
            <span className="oe-bar-track">
              {refs.map(f => <i key={f.v} className="oe-bar-ref" style={{ left: P(f.v) + '%' }} />)}
              {min < 0 && <i className="oe-bar-zero" style={{ left: z + '%' }} />}
              {r.segs ? (
                <span className="oe-bar-segs" style={{ left: z + '%' }}>
                  {r.segs.filter(s => s.v > 0).map(s => <i key={s.k} style={{ width: (100 * s.v) / (max - min) + '%', background: s.c }} title={s.title} />)}
                </span>
              ) : (isF(r.v) && !r.noBar ? <span className="oe-bar-fill" style={{ left: left + '%', width: Math.max(0.4, width) + '%', background: on ? SEL : r.c || BRAND.cobalt }} /> : null)}
              {isF(r.m1) && isF(r.m2) && <i className="oe-bar-dl" style={{ left: Math.min(P(r.m1), P(r.m2)) + '%', width: Math.abs(P(r.m2) - P(r.m1)) + '%' }} />}
              {isF(r.m1) && <i className="oe-bar-m m1" style={{ left: P(r.m1) + '%', '--c': r.c1 || BRAND.silver }} />}
              {isF(r.m2) && <i className="oe-bar-m m2" style={{ left: P(r.m2) + '%', '--c': on ? SEL : r.c2 || BRAND.cyan }} />}
            </span>
            <span className="oe-bar-val">{r.text ?? (isF(r.v) ? fmt(r.v) : isF(r.m2) ? (mFmt || fmt)(r.m2) : '·')}</span>
          </button>
        );
      })}
      {refs.length > 0 && <div className="oe-bar-refs">{refs.map(f => <span key={f.v}><i />{f.label}</span>)}</div>}
    </div>
  );
}

// ---------- коефіцієнти з довірчими інтервалами ----------
export function Forest({ rows, fmt, lo: lo0, hi: hi0, label, T }) {
  const lo = lo0 ?? Math.min(0, ...rows.map(r => r.lo)), hi = hi0 ?? Math.max(0, ...rows.map(r => r.hi));
  const pad = (hi - lo) * 0.08, a = lo - pad, b = hi + pad;
  const P = v => (100 * (v - a)) / (b - a);
  return (
    <div className="oe-forest" role="list" aria-label={label}>
      {rows.map(r => {
        const sig = r.p < 0.05;
        return (
          <div key={r.label} className={'oe-f-row' + (sig ? ' sig' : '')} role="listitem">
            <span className="oe-f-lab">{r.label}{r.sub && <small>{r.sub}</small>}</span>
            <span className="oe-f-track">
              <i className="oe-f-zero" style={{ left: P(0) + '%' }} />
              <i className="oe-f-ci" style={{ left: P(r.lo) + '%', width: P(r.hi) - P(r.lo) + '%', '--c': r.c || (sig ? BRAND.cyan : BRAND.slate) }} />
              <i className="oe-f-dot" style={{ left: P(r.b) + '%', '--c': r.c || (sig ? BRAND.cyan : BRAND.slate) }} />
            </span>
            <span className="oe-f-val"><b>{fmt(r.b)}</b><small>{T.pv(r.p)}</small></span>
          </div>
        );
      })}
    </div>
  );
}

// ---------- важливість ознак (перестановкою) з розкидом між фолдами ----------
export function Importance({ rows, fmt, label }) {
  const max = Math.max(...rows.map(r => r.m + (r.sd || 0)), 1e-9), min = Math.min(0, ...rows.map(r => r.m - (r.sd || 0)));
  const P = v => (100 * (v - min)) / (max - min);
  return (
    <div className="oe-imp" role="list" aria-label={label}>
      {rows.map(r => (
        <div key={r.label} className="oe-imp-row" role="listitem">
          <span className="oe-bar-lab">{r.label}</span>
          <span className="oe-bar-track">
            {min < 0 && <i className="oe-bar-zero" style={{ left: P(0) + '%' }} />}
            <span className="oe-bar-fill" style={{ left: Math.min(P(0), P(r.m)) + '%', width: Math.max(0.5, Math.abs(P(r.m) - P(0))) + '%', background: r.c || BRAND.cyan }} />
            {r.sd > 0 && <i className="oe-imp-sd" style={{ left: P(r.m - r.sd) + '%', width: P(r.m + r.sd) - P(r.m - r.sd) + '%' }} />}
          </span>
          <span className="oe-bar-val">{fmt(r.m)}</span>
        </div>
      ))}
    </div>
  );
}

// ---------- дерево рішень: вузли з правилами, листки з прогнозом, шлях обраної країни ----------
export function treePath(nodes, x) {
  if (!x) return new Set();
  const out = new Set(); let i = 0;
  while (nodes[i]) { out.add(i); const n = nodes[i]; if (n.leaf) break; const v = x[n.f]; if (!isF(v)) break; i = v <= n.t ? n.l : n.r; }
  return out;
}
export function Tree({ nodes, featLabel, thrFmt, leafFmt, leafScale, path = new Set(), T, label, yes, no }) {
  const ref = useRef(null), W = useWidth(ref, 760);
  const depth = n => (n.leaf ? 0 : 1 + Math.max(depth(nodes[n.l]), depth(nodes[n.r])));
  const Dp = depth(nodes[0]);
  const leaves = []; const walk = i => { const n = nodes[i]; if (n.leaf) leaves.push(i); else { walk(n.l); walk(n.r); } }; walk(0);
  if (W < 620) {
    // вузький екран: правила списком з відступами
    const rows = []; const rec = (i, d, cond) => { const n = nodes[i]; rows.push({ i, d, cond, n }); if (!n.leaf) { rec(n.l, d + 1, featLabel(n.f) + ' ≤ ' + thrFmt(n.f, n.t)); rec(n.r, d + 1, featLabel(n.f) + ' > ' + thrFmt(n.f, n.t)); } };
    rec(0, 0, null);
    return (
      <div className="oe-tree-list" ref={ref} role="list" aria-label={label}>
        {rows.map(({ i, d, cond, n }) => (
          <div key={i} role="listitem" className={'oe-tl' + (n.leaf ? ' leaf' : '') + (path.has(i) ? ' on' : '')} style={{ paddingLeft: d * 14 + 8 }}>
            {cond && <span className="oe-tl-c">{cond}</span>}
            {n.leaf ? <b style={{ '--c': seq(leafScale(n)) }}>{leafFmt(n)}</b> : !cond && <span className="oe-tl-c">{T.treeAll(n.n)}</span>}
            <small>n = {n.n}</small>
          </div>
        ))}
      </div>
    );
  }
  const H = 96 + Dp * 92, bw = Math.min(150, W / leaves.length - 10), bh = 50;
  const pos = {};
  leaves.forEach((i, k) => { pos[i] = { x: (W / leaves.length) * (k + 0.5) }; });
  const place = (i, d) => { const n = nodes[i]; if (n.leaf) { pos[i].y = 24 + Dp * 92; return pos[i].x; } const a = place(n.l, d + 1), b = place(n.r, d + 1); pos[i] = { x: (a + b) / 2, y: 24 + d * 92 }; return pos[i].x; };
  place(0, 0);
  return (
    <div className="oe-tree" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H}>
        {nodes.filter(n => !n.leaf).flatMap(n => [[n.i, n.l, yes], [n.i, n.r, no]]).map(([a, b, t]) => {
          const p = pos[a], q = pos[b], on = path.has(a) && path.has(b);
          return (
            <g key={a + '-' + b} className={'oe-tree-e' + (on ? ' on' : '')}>
              <path d={`M${p.x} ${p.y + bh} C ${p.x} ${p.y + bh + 26}, ${q.x} ${q.y - 26}, ${q.x} ${q.y}`} />
              <text x={(p.x + q.x) / 2} y={(p.y + bh + q.y) / 2 + 4} textAnchor="middle">{t}</text>
            </g>
          );
        })}
        {nodes.map(n => {
          const p = pos[n.i], on = path.has(n.i);
          return (
            <g key={n.i} className={'oe-tree-n' + (n.leaf ? ' leaf' : '') + (on ? ' on' : '')} transform={`translate(${p.x - bw / 2} ${p.y})`}>
              <rect width={bw} height={bh} rx={4} style={n.leaf ? { fill: seq(leafScale(n)) } : undefined} />
              {n.leaf ? (
                <><text x={bw / 2} y={22} textAnchor="middle" className="oe-tree-v">{leafFmt(n)}</text><text x={bw / 2} y={38} textAnchor="middle" className="oe-tree-s">n = {n.n}</text></>
              ) : (
                <><text x={bw / 2} y={21} textAnchor="middle" className="oe-tree-q">{featLabel(n.f)}</text><text x={bw / 2} y={38} textAnchor="middle" className="oe-tree-s">≤ {thrFmt(n.f, n.t)} · n = {n.n}</text></>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
