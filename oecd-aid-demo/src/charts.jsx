// Графіки демо «Допомога Україні на даних OECD». SVG у кольорах бренд-буку, одна вісь на графік,
// підказка поруч із курсором, перемикання рядів легендою. Префікс класів oa-.
import { useMemo, useRef, useState } from 'react';
import { useWidth, Glow, useUid, niceTicks } from '../../forecast-demo/src/charts.jsx';
import { Tip, useSpring, reduced, Num } from '../../sales-demo/src/charts.jsx';
import { BRAND, buzz } from './common.jsx';

export { useWidth, Tip, useSpring, reduced, Num, niceTicks, Glow, useUid };

// ---------- шкали ----------
export const lin = (d0, d1, r0, r1) => { const f = v => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0); f.inv = p => d0 + ((p - r0) / (r1 - r0 || 1)) * (d1 - d0); return f; };
export const logs = (d0, d1, r0, r1) => { const a = Math.log(d0), b = Math.log(d1); const f = v => r0 + ((Math.log(Math.max(v, d0 * 1e-3)) - a) / (b - a)) * (r1 - r0); f.inv = p => Math.exp(a + ((p - r0) / (r1 - r0)) * (b - a)); return f; };
export function logTicks(lo, hi, steps = [1, 2, 5]) {
  const out = [];
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) for (const s of steps) { const v = s * 10 ** e; if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v); }
  return out;
}
const spaced = (ticks, fx, gap) => { let last = -1e9; return ticks.filter(v => { const p = fx(v); if (Math.abs(p - last) < gap) return false; last = p; return true; }); };
const tipAt = (ref, e) => { const b = ref.current.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };

function Frame({ height, label, className = '', children, inner }) {
  return <div className={'oa-chart ' + className} style={{ height }} role="img" aria-label={label}><div ref={inner} className="oa-abs">{children}</div></div>;
}

// ---------- легенда: клік ховає ряд, наведення підсвічує ----------
export function Legend({ items, hidden = {}, onToggle, focus, setFocus, className = '' }) {
  return (
    <div className={'oa-legend ' + className} role="group">
      {items.map(it => (
        <button type="button" key={it.id} className={(hidden[it.id] ? 'off ' : '') + (focus === it.id ? 'on' : '')} style={{ '--c': it.color }}
          aria-pressed={!hidden[it.id]} onClick={() => onToggle && onToggle(it.id)}
          onMouseEnter={() => setFocus && setFocus(it.id)} onMouseLeave={() => setFocus && setFocus(null)} onFocus={() => setFocus && setFocus(it.id)} onBlur={() => setFocus && setFocus(null)}>
          <i />{it.label}
        </button>
      ))}
    </div>
  );
}

// ---------- складені стовпці за роками (частки або суми) з необов'язковою лінією тієї ж одиниці ----------
export function StackCols({ xs, series, height = 300, fmt, tick, T, share = false, marks = [], line = null, hidden = {}, focus = null, label, xFmt = String, pick = null, onPick }) {
  const ref = useRef(null); const W = useWidth(ref, 820); const uid = useUid('oes');
  const [hov, setHov] = useState(null); const [tip, setTip] = useState(null);
  const vis = series.filter(s => !hidden[s.id]);
  const H = height, m = { l: W < 520 ? 40 : 52, r: 10, t: 12, b: 26 };
  const cols = xs.map((_, t) => {
    const raw = vis.map(s => Math.max(0, s.values[t] || 0));
    const tot = raw.reduce((a, b) => a + b, 0);
    return { raw, tot, vals: share ? raw.map(v => (tot > 0 ? (v / tot) * 100 : 0)) : raw };
  });
  const maxV = share ? 100 : Math.max(1, ...cols.map(c => c.tot), ...(line ? line.values.filter(Number.isFinite) : [0]));
  const ticks = share ? [0, 25, 50, 75, 100] : niceTicks(0, maxV, H < 240 ? 3 : 4);
  const top = share ? 100 : ticks[ticks.length - 1];
  const y = lin(0, top, H - m.b, m.t);
  const band = (W - m.l - m.r) / xs.length, bw = Math.max(3, Math.min(34, band * 0.7));
  const x = t => m.l + band * t + band / 2;
  const anim = useSpring(cols.flatMap(c => c.vals), { stiff: 150, damp: 20 });
  const show = (e, t) => {
    setHov(t);
    const c = cols[t];
    const rows = vis.map((s, k) => ({ label: s.label, value: fmt(s.values[t] || 0) + (c.tot > 0 && !share ? '' : '') + (c.tot > 0 ? ` · ${T.pctShare(Math.round(((Math.max(0, s.values[t] || 0)) / c.tot) * 100))}` : ''), color: s.color })).reverse();
    if (vis.length > 1) rows.push({ label: T.total, value: fmt(c.tot) });
    if (line) rows.push({ label: line.label, value: fmt(line.values[t]), color: line.color });
    setTip({ ...tipAt(ref, e), title: xFmt(xs[t]), rows });
  };
  const step = Math.ceil(xs.length / Math.max(2, Math.floor((W - m.l - m.r) / (W < 520 ? 34 : 40))));
  return (
    <Frame height={H} label={label} inner={ref}>
      <svg width={W} height={H} onMouseLeave={() => { setHov(null); setTip(null); }}>
        <defs><Glow id={uid} W={W} H={H} s1={1.6} s2={5} /></defs>
        {ticks.map(v => <g key={v}><line className="oa-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="oa-tick" x={m.l - 6} y={y(v) + 3.5} textAnchor="end">{share ? v + '%' : tick(v)}</text></g>)}
        {marks.map(mk => { const t = xs.indexOf(mk.x); if (t < 0) return null; return <g key={mk.x}><line className="oa-mark" x1={x(t) - band / 2} x2={x(t) - band / 2} y1={m.t} y2={H - m.b} /><text className="oa-mark-t" x={x(t) - band / 2 + 4} y={m.t + 10}>{mk.label}</text></g>; })}
        {cols.map((c, t) => {
          let acc = 0;
          const on = hov === t || pick === xs[t];
          return (
            <g key={t} className={'oa-col' + (on ? ' on' : '')}>
              {vis.map((s, kk) => {
                const v = anim[t * vis.length + kk] ?? c.vals[kk];
                const y0 = y(acc), y1 = y(acc + v); acc += v;
                const h = Math.max(0, y0 - y1 - (v > 0 ? 1.5 : 0));
                const dim = focus && focus !== s.id;
                return h > 0.2 ? <rect key={s.id} x={x(t) - bw / 2} y={y1} width={bw} height={h} rx={Math.min(3, bw / 4)} fill={s.color} className={dim ? 'dim' : ''} /> : null;
              })}
              <rect className="oa-hit" x={x(t) - band / 2} y={m.t} width={band} height={H - m.t - m.b} onMouseMove={e => show(e, t)} onClick={() => { if (onPick) { buzz(); onPick(xs[t]); } }} />
            </g>
          );
        })}
        {line && (
          <g className="oa-line-ov" pointerEvents="none">
            <path d={'M' + line.values.map((v, t) => `${x(t).toFixed(1)} ${y(v || 0).toFixed(1)}`).join('L')} stroke={line.color} filter={`url(#${uid})`} />
            {line.values.map((v, t) => <circle key={t} cx={x(t)} cy={y(v || 0)} r={hov === t ? 4 : 2.4} fill={line.color} />)}
          </g>
        )}
        {xs.map((v, t) => (t % step === 0 || t === xs.length - 1) && (t === xs.length - 1 || xs.length - 1 - t >= step * 0.6) ? <text key={v} className={'oa-tick' + (hov === t ? ' on' : '')} x={x(t)} y={H - m.b + 15} textAnchor="middle">{xFmt(v)}</text> : null)}
      </svg>
      <Tip tip={tip} W={W} />
    </Frame>
  );
}

// ---------- лінії з перехрестям; логарифмічна вісь за потреби; підписи на кінцях ----------
export function Lines({ xs, series, height = 260, fmt, tick, xFmt = String, logY = false, yMin, yMax, marks = [], label, endLabels = false, focus = null, hidden = {}, zero = false, xTitle, yTitle, band = null }) {
  const ref = useRef(null); const W = useWidth(ref, 760); const uid = useUid('oel');
  const [hov, setHov] = useState(null); const [tip, setTip] = useState(null);
  const vis = series.filter(s => !hidden[s.id]);
  const H = height;
  const labW = endLabels ? Math.min(150, Math.max(...vis.map(s => (s.short || s.label).length)) * 6.4 + 12) : 0;
  const m = { l: W < 520 ? 40 : 50, r: 10 + (W < 520 ? 0 : labW), t: 12, b: xTitle ? 38 : 26 };
  const all = vis.flatMap(s => s.values).filter(v => Number.isFinite(v) && (!logY || v > 0));
  let lo = yMin ?? (logY ? Math.min(...all) * 0.85 : Math.min(0, ...all)), hi = yMax ?? Math.max(...all) * (logY ? 1.2 : 1.05);
  if (!(hi > lo)) hi = lo + 1;
  const ticks = logY ? logTicks(lo, hi) : niceTicks(lo, hi, H < 220 ? 3 : 4);
  if (!logY) { lo = Math.min(lo, ticks[0]); hi = ticks[ticks.length - 1]; }
  const y = logY ? logs(lo, hi, H - m.b, m.t) : lin(lo, hi, H - m.b, m.t);
  const X0 = xs[0], X1 = xs[xs.length - 1];
  const x = lin(X0, X1, m.l, W - m.r);
  const path = vals => { let d = '', pen = false; vals.forEach((v, t) => { if (!Number.isFinite(v) || (logY && v <= 0)) { pen = false; return; } d += (pen ? 'L' : 'M') + x(xs[t]).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; }); return d; };
  const show = e => {
    const p = tipAt(ref, e); const xv = x.inv(p.x);
    let t = 0; xs.forEach((v, k) => { if (Math.abs(v - xv) < Math.abs(xs[t] - xv)) t = k; });
    setHov(t);
    const rows = vis.filter(s => Number.isFinite(s.values[t])).map(s => ({ label: s.label, value: fmt(s.values[t]), color: s.color }));
    setTip({ ...p, title: xFmt(xs[t]), rows, note: band && band.note ? band.note(t) : null });
  };
  // підписи на кінцях без накладання
  const ends = useMemo(() => {
    if (!endLabels) return [];
    const L = vis.map(s => { let t = s.values.length - 1; while (t >= 0 && !Number.isFinite(s.values[t])) t--; return t < 0 ? null : { s, t, y: y(s.values[t]) }; }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let k = 1; k < L.length; k++) if (L[k].y - L[k - 1].y < 13) L[k].y = L[k - 1].y + 13;
    return L;
  }, [vis.length, W, H, lo, hi]);
  const xt = spaced(xs.filter((v, k) => k === 0 || k === xs.length - 1 || v % (xs.length > 14 ? 5 : xs.length > 8 ? 2 : 1) === 0), v => x(v), 30);
  return (
    <Frame height={H} label={label} inner={ref}>
      <svg width={W} height={H} onMouseMove={show} onMouseLeave={() => { setHov(null); setTip(null); }}>
        <defs><Glow id={uid} W={W} H={H} s1={1.6} s2={5} /></defs>
        {spaced(ticks, v => -y(v), 16).map(v => <g key={v}><line className="oa-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="oa-tick" x={m.l - 6} y={y(v) + 3.5} textAnchor="end">{tick(v)}</text></g>)}
        {zero && !logY && lo < 0 && <line className="oa-zero" x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} />}
        {marks.map(mk => <g key={mk.x + mk.label}><line className="oa-mark" x1={x(mk.x)} x2={x(mk.x)} y1={m.t} y2={H - m.b} /><text className="oa-mark-t" x={x(mk.x) + 4} y={m.t + 10}>{mk.label}</text></g>)}
        {band && band.lo && <path className="oa-band" d={'M' + xs.map((v, t) => `${x(v)} ${y(band.hi[t])}`).join('L') + 'L' + [...xs].reverse().map((v, k) => `${x(v)} ${y(band.lo[xs.length - 1 - k])}`).join('L') + 'Z'} fill={band.color} />}
        {xt.map(v => <text key={v} className={'oa-tick' + (hov != null && xs[hov] === v ? ' on' : '')} x={x(v)} y={H - (xTitle ? 22 : 11)} textAnchor="middle">{xFmt(v)}</text>)}
        {xTitle && <text className="oa-axis-t" x={W - m.r} y={H - 4} textAnchor="end">{xTitle}</text>}
        {yTitle && <text className="oa-axis-t" x={m.l + 4} y={m.t + 10}>{yTitle}</text>}
        {hov != null && <line className="oa-cross" x1={x(xs[hov])} x2={x(xs[hov])} y1={m.t} y2={H - m.b} />}
        {vis.map(s => {
          const dim = focus && focus !== s.id;
          return (
            <g key={s.id} className={'oa-ln' + (dim ? ' dim' : '') + (s.thin ? ' thin' : '')}>
              <path d={path(s.values)} stroke={s.color} strokeWidth={s.width || 2.2} strokeDasharray={s.dash} filter={s.glow ? `url(#${uid})` : undefined} />
              {(s.dots || hov != null) && s.values.map((v, t) => (Number.isFinite(v) && (s.dots || t === hov) && (!logY || v > 0) ? <circle key={t} cx={x(xs[t])} cy={y(v)} r={t === hov ? 4 : 2.4} fill={s.color} /> : null))}
            </g>
          );
        })}
        {W >= 520 && ends.map(e => <text key={e.s.id} className={'oa-end' + (focus && focus !== e.s.id ? ' dim' : '')} x={x(xs[e.t]) + 7} y={e.y + 4} fill={e.s.labelColor}>{e.s.short || e.s.label}</text>)}
      </svg>
      <Tip tip={tip} W={W} />
    </Frame>
  );
}

// ---------- горизонтальні смуги (HTML): рейтинг донорів чи отримувачів ----------
export function HBars({ rows, fmt, onPick, max: max0, sub, className = '' }) {
  const max = max0 || Math.max(1e-9, ...rows.map(r => Math.abs(r.value)));
  const anim = useSpring(rows.map(r => r.value), { stiff: 170, damp: 21 });
  return (
    <div className={'oa-hbars ' + className}>
      {rows.map((r, k) => (
        <button type="button" key={r.id} className={'oa-hbar' + (r.on ? ' on' : '') + (onPick ? '' : ' static')} onClick={() => { if (onPick) { buzz(); onPick(r.id); } }} style={{ '--c': r.color }}>
          <span className="oa-hbar-n">{r.rank != null && <em>{r.rank}</em>}{r.label}</span>
          <span className="oa-hbar-t">
            {r.parts
              ? r.parts.map((p, j) => <i key={j} style={{ width: `${(Math.max(0, p.v) / max) * 100}%`, background: p.c }} title={p.label} />)
              : <i style={{ width: `${(Math.max(0, anim[k] ?? r.value) / max) * 100}%` }} />}
          </span>
          <span className="oa-hbar-v">{fmt(r.value)}{r.sub && <small>{r.sub}</small>}</span>
        </button>
      ))}
      {sub && <p className="oa-note">{sub}</p>}
    </div>
  );
}

// ---------- крива Лоренца ----------
export function Lorenz({ pts, T, fmt, height = 240, label }) {
  const ref = useRef(null); const W = useWidth(ref, 320); const uid = useUid('oez');
  const S = Math.min(W, height), m = { l: 34, r: 8, t: 8, b: 28 };
  const x = lin(0, 1, m.l, S - m.r), y = lin(0, 1, S - m.b, m.t);
  const [tip, setTip] = useState(null);
  const d = 'M' + pts.map(p => `${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('L');
  const show = e => {
    const p = tipAt(ref, e); const fx = Math.max(0, Math.min(1, x.inv(p.x)));
    let k = 0; pts.forEach((q, j) => { if (Math.abs(q[0] - fx) < Math.abs(pts[k][0] - fx)) k = j; });
    setTip({ ...p, title: T.lorenzTip(fmt.pct(pts[k][0] * 100, 0)), rows: [{ label: T.lorenzShare, value: fmt.pct(pts[k][1] * 100, 1), color: BRAND.ruby }] });
  };
  return (
    <Frame height={S} label={label} inner={ref} className="oa-lorenz">
      <svg width={S} height={S} onMouseMove={show} onMouseLeave={() => setTip(null)}>
        <defs><Glow id={uid} W={S} H={S} s1={1.6} s2={5} /></defs>
        {[0, 0.25, 0.5, 0.75, 1].map(v => <g key={v}><line className="oa-grid" x1={x(0)} x2={x(1)} y1={y(v)} y2={y(v)} /><text className="oa-tick" x={m.l - 5} y={y(v) + 3.5} textAnchor="end">{v * 100}%</text><text className="oa-tick" x={x(v)} y={S - m.b + 14} textAnchor="middle">{v * 100}%</text></g>)}
        <path d={`M${x(0)} ${y(0)}L${x(1)} ${y(1)}`} className="oa-diag" />
        <path d={d + `L${x(1)} ${y(0)}Z`} className="oa-lorenz-a" />
        <path d={d} className="oa-lorenz-l" filter={`url(#${uid})`} />
      </svg>
      <Tip tip={tip} W={S} />
    </Frame>
  );
}

// ---------- діаграма розсіювання: точки, лінії моделі, підписи вибраних ----------
export function Scatter({ pts, height = 360, logX = false, logY = false, xTick, yTick, xTitle, yTitle, lines = [], onPick, tipOf, label, labelIds = [], xDom, yDom, quad = null }) {
  const ref = useRef(null); const W = useWidth(ref, 640);
  const [tip, setTip] = useState(null); const [hov, setHov] = useState(null);
  const H = height, m = { l: W < 520 ? 42 : 52, r: 12, t: 12, b: 38 };
  const xs = pts.map(p => p.x).filter(Number.isFinite), ys = pts.map(p => p.y).filter(Number.isFinite);
  const pad = (a, b, lg) => (lg ? [a / 1.35, b * 1.35] : [a - (b - a) * 0.06, b + (b - a) * 0.06]);
  const [x0, x1] = xDom || pad(Math.min(...xs), Math.max(...xs), logX), [y0, y1] = yDom || pad(Math.min(...ys), Math.max(...ys), logY);
  const x = logX ? logs(x0, x1, m.l, W - m.r) : lin(x0, x1, m.l, W - m.r);
  const y = logY ? logs(y0, y1, H - m.b, m.t) : lin(y0, y1, H - m.b, m.t);
  const xt = spaced(logX ? logTicks(x0, x1) : niceTicks(x0, x1, W < 520 ? 4 : 6), v => x(v), W < 520 ? 40 : 52).filter(v => x(v) >= m.l - 1 && x(v) <= W - m.r + 1);
  const yt = spaced(logY ? logTicks(y0, y1) : niceTicks(y0, y1, 5), v => -y(v), 18).filter(v => y(v) <= H - m.b + 1 && y(v) >= m.t - 1);
  const order = [...pts].sort((a, b) => (a.on ? 1 : 0) - (b.on ? 1 : 0) || (b.r || 5) - (a.r || 5));
  const lab = useMemo(() => {
    const boxes = [], out = [];
    for (const p of [...pts.filter(q => q.on), ...pts.filter(q => !q.on && labelIds.includes(q.id))]) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const cx = x(p.x), cy = y(p.y), w = (p.label || '').length * 6.3 + 4, r = (p.r || 5) + 3;
      const opts = [[cx + r, cy + 4, 'start', cx + r], [cx - r, cy + 4, 'end', cx - r - w], [cx, cy - r - 2, 'middle', cx - w / 2], [cx, cy + r + 11, 'middle', cx - w / 2]];
      for (const [tx, ty, anchor, bx] of opts) {
        const b = [bx, ty - 11, bx + w, ty + 3];
        if (b[0] < m.l || b[2] > W - m.r || b[1] < m.t || b[3] > H - m.b) continue;
        if (boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
        boxes.push(b); out.push({ id: p.id, x: tx, y: ty, anchor, t: p.label, on: p.on }); break;
      }
    }
    return out;
  }, [pts, W, H, labelIds.join(',')]);
  return (
    <Frame height={H} label={label} inner={ref}>
      <svg width={W} height={H} onMouseLeave={() => { setTip(null); setHov(null); }}>
        {xt.map(v => <g key={'x' + v}><line className="oa-grid" x1={x(v)} x2={x(v)} y1={m.t} y2={H - m.b} /><text className="oa-tick" x={x(v)} y={H - m.b + 15} textAnchor="middle">{xTick(v)}</text></g>)}
        {yt.map(v => <g key={'y' + v}><line className="oa-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="oa-tick" x={m.l - 6} y={y(v) + 3.5} textAnchor="end">{yTick(v)}</text></g>)}
        {quad && <><line className="oa-zero" x1={x(0)} x2={x(0)} y1={m.t} y2={H - m.b} /><line className="oa-zero" x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} /></>}
        {xTitle && <text className="oa-axis-t" x={W - m.r} y={H - 4} textAnchor="end">{xTitle}</text>}
        {yTitle && <text className="oa-axis-t" x={m.l + 4} y={m.t + 10}>{yTitle}</text>}
        {lines.map((L, k) => <path key={k} className="oa-fit" d={'M' + L.pts.filter(p => p[0] >= x0 && p[0] <= x1).map(p => `${x(p[0]).toFixed(1)} ${y(Math.max(y0, Math.min(y1, p[1]))).toFixed(1)}`).join('L')} stroke={L.color} strokeDasharray={L.dash} />)}
        {order.map(p => (!Number.isFinite(p.x) || !Number.isFinite(p.y) ? null : (
          <circle key={p.id} className={'oa-pt' + (p.on ? ' on' : '') + (hov === p.id ? ' hov' : '') + (p.dim ? ' dim' : '')} cx={x(p.x)} cy={y(p.y)} r={p.r || 5} fill={p.c}
            onMouseMove={e => { setHov(p.id); setTip({ ...tipAt(ref, e), ...tipOf(p) }); }} onClick={() => { if (onPick) { buzz(); onPick(p.id); } }} />
        )))}
        {lab.map(l => <text key={'l' + l.id} className={'oa-pt-l' + (l.on ? ' on' : '')} x={l.x} y={l.y} textAnchor={l.anchor}>{l.t}</text>)}
      </svg>
      <Tip tip={tip} W={W} />
    </Frame>
  );
}

// ---------- деревоподібна карта (squarified): групи й цільові призначення всередині ----------
function squarify(items, x, y, w, h) {
  const out = []; const total = items.reduce((s, it) => s + it.value, 0);
  if (total <= 0 || !items.length) return out;
  const scale = (w * h) / total;
  let rest = items.map(it => ({ ...it, a: it.value * scale })).filter(it => it.a > 0);
  let rx = x, ry = y, rw = w, rh = h;
  const worst = (row, side) => { const s = row.reduce((a, r) => a + r.a, 0); const mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a)); return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn)); };
  while (rest.length) {
    const side = Math.min(rw, rh); let row = [rest[0]]; let k = 1;
    while (k < rest.length && worst([...row, rest[k]], side) <= worst(row, side)) { row.push(rest[k]); k++; }
    const s = row.reduce((a, r) => a + r.a, 0);
    if (rw >= rh) { const cw = s / rh; let cy = ry; for (const r of row) { const ch = r.a / cw; out.push({ ...r, x: rx, y: cy, w: cw, h: ch }); cy += ch; } rx += cw; rw -= cw; }
    else { const ch = s / rw; let cx = rx; for (const r of row) { const cw2 = r.a / ch; out.push({ ...r, x: cx, y: ry, w: cw2, h: ch }); cx += cw2; } ry += ch; rh -= ch; }
    rest = rest.slice(k);
  }
  return out;
}

export function Treemap({ groups, height = 420, fmt, total, T, label, onGroup, sel }) {
  const ref = useRef(null); const W = useWidth(ref, 820);
  const [tip, setTip] = useState(null);
  const H = height;
  const outer = useMemo(() => squarify([...groups].sort((a, b) => b.value - a.value), 0, 0, W, H), [groups, W, H]);
  return (
    <Frame height={H} label={label} inner={ref} className="oa-tree">
      {outer.map(g => {
        const inner = squarify(g.items.filter(it => it.value > 0).sort((a, b) => b.value - a.value), 0, 0, Math.max(0, g.w - 2), Math.max(0, g.h - (g.h > 44 && g.w > 90 ? 20 : 2)));
        const head = g.h > 44 && g.w > 90;
        return (
          <div key={g.id} className={'oa-tg' + (sel === g.id ? ' on' : '')} style={{ left: g.x, top: g.y, width: g.w, height: g.h, '--c': g.color }} onClick={() => onGroup && onGroup(g.id)}>
            {head && <span className="oa-tg-h">{g.label} · {fmt.pct((g.value / total) * 100, g.value / total < 0.1 ? 1 : 0)}</span>}
            <div className="oa-tg-in" style={{ top: head ? 19 : 1 }}>
              {inner.map(it => (
                <div key={it.id} className="oa-tc" style={{ left: it.x, top: it.y, width: Math.max(0, it.w - 2), height: Math.max(0, it.h - 2) }}
                  onMouseMove={e => setTip({ ...tipAt(ref, e), title: it.label, rows: [{ label: g.label, value: fmt.money(it.value), color: g.color }, { label: T.ofTotal, value: fmt.pct((it.value / total) * 100, 1) }] })}
                  onMouseLeave={() => setTip(null)}>
                  {it.w > 64 && it.h > 30 && <><b>{it.label}</b><small>{fmt.money(it.value)}</small></>}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <Tip tip={tip} W={W} />
    </Frame>
  );
}

// ---------- теплова карта (HTML): рядки донорів, стовпці секторів, смуги кластерів ----------
export function Heat({ rows, cols, cell, fmtCell, colorOf, bands = [], onRow, selRow }) {
  return (
    <div className="oa-heat" style={{ '--n': cols.length }}>
      <div className="oa-heat-h"><span />{cols.map(c => <span key={c.id} title={c.label} style={{ '--c': c.color }}><i />{c.short || c.label}</span>)}</div>
      {rows.map((r, k) => {
        const b = bands.find(q => q.from === k);
        return (
          <div key={r.id}>
            {b && <div className="oa-heat-band" style={{ '--c': b.color }}><b>{b.label}</b>{b.sub && <small>{b.sub}</small>}</div>}
            <button type="button" className={'oa-heat-r' + (selRow === r.id ? ' on' : '')} onClick={() => onRow && onRow(r.id)}>
              <span className="oa-heat-n">{r.label}{r.sub && <small>{r.sub}</small>}</span>
              {cols.map((c, j) => { const v = cell(k, j); return <span key={c.id} className="oa-heat-c" style={{ background: colorOf(v, j) }} title={`${r.label} · ${c.label}: ${fmtCell(v)}`}>{v >= 0.1 ? fmtCell(v) : ''}</span>; })}
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ---------- Санкі на три стовпці: хто → як → у якій формі ----------
export function Sankey({ colsDef, links, height = 340, fmt, T, label }) {
  const ref = useRef(null); const W = useWidth(ref, 820);
  const [tip, setTip] = useState(null); const [hov, setHov] = useState(null);
  const H = height, nw = 12, pad = 10;
  const labelW = W < 560 ? 92 : 168;
  const colX = [labelW, (W - nw) / 2, W - labelW - nw];
  const layout = useMemo(() => {
    const val = {};
    for (const l of links) { val[l.s] = val[l.s] || { in: 0, out: 0 }; val[l.t] = val[l.t] || { in: 0, out: 0 }; val[l.s].out += l.v; val[l.t].in += l.v; }
    const nodes = {};
    colsDef.forEach((col, c) => {
      const items = col.filter(n => val[n.id]);
      const tot = items.reduce((s, n) => s + Math.max(val[n.id].in, val[n.id].out), 0);
      const k = (H - pad * (items.length - 1) - 4) / (tot || 1);
      let y0 = 2;
      for (const n of items) { const v = Math.max(val[n.id].in, val[n.id].out); nodes[n.id] = { ...n, c, x: colX[c], y: y0, h: Math.max(1.5, v * k), v, oy: 0, iy: 0 }; y0 += Math.max(1.5, v * k) + pad; }
      nodes._k = Math.min(nodes._k ?? Infinity, k);
    });
    const k = nodes._k;
    // перерахунок висот однаковим масштабом для всіх стовпців
    colsDef.forEach(col => {
      const items = col.filter(n => nodes[n.id]);
      const used = items.reduce((s, n) => s + nodes[n.id].v * k, 0) + pad * (items.length - 1);
      let y0 = (H - used) / 2;
      for (const n of items) { const nd = nodes[n.id]; nd.h = Math.max(1.5, nd.v * k); nd.y = y0; y0 += nd.h + pad; }
    });
    const paths = links.slice().sort((a, b) => nodes[a.s].y - nodes[b.s].y || nodes[a.t].y - nodes[b.t].y).map(l => {
      const s = nodes[l.s], t = nodes[l.t], w = Math.max(1, l.v * k);
      const y1 = s.y + s.oy + w / 2, y2 = t.y + t.iy + w / 2; s.oy += w; t.iy += w;
      const x1 = s.x + nw, x2 = t.x, mx = (x1 + x2) / 2;
      return { ...l, w, d: `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`, color: s.color };
    });
    return { nodes, paths };
  }, [links, W, H]);
  const { nodes, paths } = layout;
  const on = p => hov && (p.s === hov || p.t === hov || p.key === hov);
  return (
    <Frame height={H} label={label} inner={ref} className="oa-sankey">
      <svg width={W} height={H} onMouseLeave={() => { setTip(null); setHov(null); }}>
        {paths.map(p => (
          <path key={p.key} d={p.d} className={'oa-sk-l' + (hov ? (on(p) ? ' on' : ' dim') : '')} stroke={p.color} strokeWidth={p.w}
            onMouseMove={e => { setHov(p.key); setTip({ ...tipAt(ref, e), title: `${nodes[p.s].label} → ${nodes[p.t].label}`, rows: [{ label: T.amount, value: fmt.money(p.v), color: p.color }, { label: T.ofFlow(nodes[p.s].label), value: fmt.pct((p.v / nodes[p.s].v) * 100, 1) }] }); }} />
        ))}
        {Object.values(nodes).filter(n => n && n.id).map(n => (
          <g key={n.id} className="oa-sk-n" onMouseEnter={() => setHov(n.id)} onMouseMove={e => setTip({ ...tipAt(ref, e), title: n.label, rows: [{ label: T.amount, value: fmt.money(n.v), color: n.color }] })}>
            <rect x={n.x} y={n.y} width={nw} height={n.h} rx={2} fill={n.color} />
            <text className="oa-sk-t" x={n.c === 0 ? n.x - 6 : n.c === 2 ? n.x + nw + 6 : n.x + nw + 6} y={n.y + n.h / 2 + 4} textAnchor={n.c === 0 ? 'end' : 'start'}>
              {n.label}{n.h > 26 && <tspan className="oa-sk-v" x={n.c === 0 ? n.x - 6 : n.x + nw + 6} dy="14">{fmt.money(n.v)}</tspan>}
            </text>
          </g>
        ))}
      </svg>
      <Tip tip={tip} W={W} />
    </Frame>
  );
}

// ---------- програвач років ----------
export function Player({ years, value, onChange, play, onPlay, T, label }) {
  const n = years.length, k = years.indexOf(value);
  const step = Math.max(1, Math.ceil(n / 8));
  return (
    <div className="oa-player">
      <button type="button" className="oa-play" onClick={onPlay} aria-label={play ? T.pause : T.play}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">{play ? <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></> : <path d="M8 5.5v13l11-6.5z" />}</svg></button>
      <div className="oa-scrub">
        <input type="range" min={0} max={n - 1} step={1} value={k} aria-label={label} style={{ '--p': (k / (n - 1)) * 100 + '%' }} onChange={e => onChange(years[+e.target.value])} />
        <div className="oa-scrub-ticks">{years.map((y, j) => (j % step === 0 || j === n - 1) && (j === n - 1 || n - 1 - j >= step * 0.6) ? <button type="button" key={y} style={{ left: (j / (n - 1)) * 100 + '%' }} className={j === k ? 'on' : ''} onClick={() => onChange(y)}>{y}</button> : null)}</div>
      </div>
      <span className="oa-year">{value}</span>
    </div>
  );
}
