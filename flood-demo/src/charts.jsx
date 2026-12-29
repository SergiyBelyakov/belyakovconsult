// Часовий графік з датами: лінії стоку, площа снігового покриву на правій осі, точки супутникових спостережень,
// підказка з усіма рядами на обраний день.
import { useMemo, useRef, useState } from 'react';
import { useWidth, niceTicks } from '../../forecast-demo/src/charts.jsx';
import { Tip } from '../../sales-demo/src/charts.jsx';

const isF = Number.isFinite;
const MS = 86400000;
const t = iso => Date.parse(iso + 'T00:00:00Z');

export function TimeChart({ dates, series, height = 300, yFmt, rFmt, yTitle, rTitle, rDomain = [0, 1], yDomain, marks = [], fmt, label, tipFmt }) {
  const ref = useRef(null), W = useWidth(ref, 720);
  const [hv, setHv] = useState(null);
  const narrow = W < 560, H = height;
  const left = series.filter(s => s.axis !== 'right' && !s.hidden), right = series.filter(s => s.axis === 'right' && !s.hidden);
  const { y0, y1, ticks } = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    for (const s of left) for (const v of s.v) if (isF(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (!isF(lo)) { lo = 0; hi = 1; }
    if (yDomain) { if (yDomain[0] != null) lo = Math.min(lo, yDomain[0]); if (yDomain[1] != null) hi = Math.max(hi, yDomain[1]); }
    const tk = niceTicks(Math.min(0, lo), hi * 1.04 || 1, H < 240 ? 4 : 5);
    return { y0: tk[0], y1: tk[tk.length - 1], ticks: tk };
  }, [series, H, yDomain]);
  const tl = Math.max(...ticks.map(v => String(yFmt(v)).length));
  const M = { l: Math.max(narrow ? 34 : 42, tl * 6.2 + 12), r: right.length ? (narrow ? 36 : 44) : 12, t: 18, b: 26 };
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const T0 = t(dates[0]), T1 = t(dates[dates.length - 1]);
  const X = iso => M.l + ((t(iso) - T0) / Math.max(1, T1 - T0)) * iw;
  const Xi = i => M.l + (i / Math.max(1, dates.length - 1)) * iw;
  const Y = v => M.t + (1 - (v - y0) / (y1 - y0 || 1)) * ih;
  const R = v => M.t + (1 - (v - rDomain[0]) / (rDomain[1] - rDomain[0] || 1)) * ih;
  // підписи осі X: місяці або роки
  const span = (T1 - T0) / MS;
  const xt = [];
  if (span > 800) {
    for (let y = +dates[0].slice(0, 4) + 1; y <= +dates[dates.length - 1].slice(0, 4); y++) xt.push({ iso: `${y}-01-01`, lab: String(y), major: true });
    const step = Math.ceil(xt.length / Math.max(2, Math.floor(iw / 48)));
    xt.forEach((x, i) => { x.show = i % step === 0; });
  } else {
    let d = new Date(T0); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (d.getUTCDate() > 1 ? 1 : 0), 1));
    while (d.getTime() <= T1) { const iso = d.toISOString().slice(0, 10); xt.push({ iso, lab: fmt.monShort(iso), show: true, major: d.getUTCMonth() === 0 }); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)); }
    const step = Math.ceil(xt.length / Math.max(2, Math.floor(iw / 44)));
    xt.forEach((x, i) => { x.show = i % step === 0; });
  }
  const pathOf = (s, Yf) => { let d = '', pen = false; s.v.forEach((v, i) => { if (!isF(v)) { pen = false; return; } d += (pen ? 'L' : 'M') + Xi(i).toFixed(1) + ' ' + Yf(v).toFixed(1); pen = true; }); return d; };
  const areaOf = (s, Yf, base) => {
    let d = '', run = [];
    const flush = () => { if (run.length > 1) d += 'M' + run.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L') + `L${run[run.length - 1][0].toFixed(1)} ${base}L${run[0][0].toFixed(1)} ${base}Z`; run = []; };
    s.v.forEach((v, i) => { if (!isF(v)) { flush(); return; } run.push([Xi(i), Yf(v)]); }); flush();
    return d;
  };
  const move = e => {
    const b = ref.current.getBoundingClientRect(); const mx = e.clientX - b.left;
    const i = Math.max(0, Math.min(dates.length - 1, Math.round(((mx - M.l) / iw) * (dates.length - 1))));
    setHv({ i, x: mx, y: e.clientY - b.top });
  };
  let tip = null;
  if (hv) {
    const rows = series.filter(s => !s.hidden && !s.noTip && isF(s.v[hv.i])).map(s => ({ label: s.label, value: (s.axis === 'right' ? rFmt : (s.fmt || yFmt))(s.v[hv.i]), color: s.color }));
    if (rows.length) tip = { x: hv.x, y: hv.y, title: tipFmt ? tipFmt(dates[hv.i]) : fmt.date(dates[hv.i]), rows };
  }
  return (
    <div className="sf-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerMove={move} onPointerLeave={() => setHv(null)} onPointerDown={move}>
        {ticks.map(v => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className={v === 0 ? 'sf-zero' : 'sf-grid'} /><text x={M.l - 7} y={Y(v) + 3.5} textAnchor="end" className="sf-tick">{yFmt(v)}</text></g>)}
        {right.length > 0 && [0, 0.25, 0.5, 0.75, 1].map(f => { const v = rDomain[0] + f * (rDomain[1] - rDomain[0]); return <text key={f} x={W - M.r + 6} y={R(v) + 3.5} className="sf-tick">{rFmt(v)}</text>; })}
        {xt.map(x => (x.show ? <g key={x.iso}><line x1={X(x.iso)} x2={X(x.iso)} y1={H - M.b} y2={H - M.b + 4} className="sf-grid" /><text x={X(x.iso)} y={H - 8} textAnchor="middle" className={'sf-tick' + (x.major ? ' major' : '')}>{x.lab}</text></g> : null))}
        {yTitle && <text x={M.l} y={11} className="sf-axis-t">{yTitle}</text>}
        {rTitle && right.length > 0 && <text x={W - M.r} y={11} textAnchor="end" className="sf-axis-t">{rTitle}</text>}
        {right.filter(s => s.kind === 'area').map(s => <path key={s.id} d={areaOf(s, R, R(rDomain[0]))} fill={s.color} opacity={s.op ?? 0.22} />)}
        {left.filter(s => s.kind === 'area').map(s => <path key={s.id} d={areaOf(s, Y, Y(Math.max(0, y0)))} fill={s.color} opacity={s.op ?? 0.22} />)}
        {left.filter(s => s.kind === 'bars').map(s => <g key={s.id}>{s.v.map((v, i) => (isF(v) && v > 0 ? <rect key={i} x={Xi(i) - 0.8} y={Y(v)} width={1.6} height={Y(Math.max(0, y0)) - Y(v)} fill={s.color} opacity={0.55} /> : null))}</g>)}
        {marks.map(m => { const x = X(m.date); if (x < M.l || x > W - M.r) return null; const end = x > W - M.r - 90; return <g key={m.date + (m.label || '')}><line x1={x} x2={x} y1={M.t} y2={H - M.b} className="sf-mark" /><text x={end ? x - 5 : x + 5} y={M.t + 10 + (m.dy || 0)} textAnchor={end ? 'end' : 'start'} className="sf-mark-t">{m.label}</text></g>; })}
        {[...right, ...left].filter(s => !s.kind || s.kind === 'line').map(s => <path key={s.id} d={pathOf(s, s.axis === 'right' ? R : Y)} fill="none" stroke={s.color} strokeWidth={s.w || 1.8} strokeDasharray={s.dash || undefined} strokeLinejoin="round" opacity={s.op ?? 1} />)}
        {[...right, ...left].filter(s => s.kind === 'dots').map(s => <g key={s.id}>{s.v.map((v, i) => (isF(v) ? <circle key={i} cx={Xi(i)} cy={(s.axis === 'right' ? R : Y)(v)} r={s.r || 3.2} fill={s.color} stroke="#0B0F16" strokeWidth={1} /> : null))}</g>)}
        {hv && <line x1={Xi(hv.i)} x2={Xi(hv.i)} y1={M.t} y2={H - M.b} className="sf-guide" />}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// Таблиця-теплокарта метрик: рядки моделей, стовпці періодів, колір за значенням
export function MetricBar({ value, lo = -0.5, hi = 1, color }) {
  const f = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return <span className="sf-mbar"><i style={{ width: `${f * 100}%`, background: color }} /></span>;
}
