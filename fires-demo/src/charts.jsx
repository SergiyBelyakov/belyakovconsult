// Графіки демо «Пожежі світу», яких немає в спільних: місяці, теплова таблиця рік × місяць, розподіл FRP, профілі режимів.
import { useMemo, useRef, useState } from 'react';
import { useWidth, niceTicks, Tip } from '../../oecd-demo/src/charts.jsx';
import { D, heat, BRAND, MONTH_C } from './common.jsx';

const isF = Number.isFinite;

// ---------- лінії за 12 місяцями з підписами місяців ----------
export function MonthLines({ series, T, yFmt, height = 260, label }) {
  const ref = useRef(null), W = useWidth(ref, 600);
  const [hv, setHv] = useState(null);
  const H = height, narrow = W < 480;
  const max = Math.max(1, ...series.flatMap(s => s.v));
  const ticks = niceTicks(0, max * 1.05, 4);
  const top = ticks[ticks.length - 1];
  const M = { l: 40, r: 12, t: 12, b: 26 };
  const X = m => M.l + ((m + 0.5) / 12) * (W - M.l - M.r), Y = v => M.t + (1 - v / top) * (H - M.t - M.b);
  const move = e => { const b = ref.current.getBoundingClientRect(); const m = Math.max(0, Math.min(11, Math.floor(((e.clientX - b.left - M.l) / (W - M.l - M.r)) * 12))); setHv({ m, x: e.clientX - b.left, y: e.clientY - b.top }); };
  const tip = hv ? { x: hv.x, y: hv.y, title: T.months[hv.m], rows: series.map(s => ({ label: s.label, value: yFmt(s.v[hv.m]), color: s.color })) } : null;
  return (
    <div className="oe-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHv(null)}>
        {ticks.map(t => <g key={t}><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'oe-zero' : 'oe-grid'} /><text x={M.l - 7} y={Y(t) + 3.5} textAnchor="end" className="oe-tick">{yFmt(t)}</text></g>)}
        {T.monthsShort.map((m, k) => ((!narrow || k % 2 === 0) ? <text key={m} x={X(k)} y={H - 8} textAnchor="middle" className="oe-tick">{m}</text> : null))}
        {series.map(s => <g key={s.id}>
          <path d={s.v.map((v, k) => (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinejoin="round" />
          {s.v.map((v, k) => <circle key={k} cx={X(k)} cy={Y(v)} r="2.6" fill={s.color} />)}
        </g>)}
        {hv && <line x1={X(hv.m)} x2={X(hv.m)} y1={M.t} y2={H - M.b} className="oe-guide" />}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// ---------- рік × місяць: відношення до норми місяця, аномалії обведено ----------
export function YearMonthHeat({ series, years, anomSet, T, fmt, label }) {
  // series: 12 × роки підряд (рік 0 січень … рік N грудень); норма = медіана місяця за всі роки
  const n = years.length;
  const med = useMemo(() => Array.from({ length: 12 }, (_, m) => { const a = years.map((_, y) => series[y * 12 + m]).sort((x, z) => x - z); return a[Math.floor(n / 2)] || 0; }), [series]);
  return (
    <div className="fw-heat" role="img" aria-label={label} style={{ minWidth: 460 }}>
      <div className="fw-heat-row y head"><span /> {T.monthsShort.map(m => <span key={m}>{m}</span>)}</div>
      {years.map((y, yi) => (
        <div key={y} className="fw-heat-row y">
          <span>{y}</span>
          {T.monthsShort.map((m, k) => {
            const v = series[yi * 12 + k], r = v / Math.max(1, med[k]);
            const t = v ? Math.max(0.06, Math.min(1, 0.5 + Math.log2(Math.max(r, 1e-3)) / 6)) : 0;
            const an = anomSet && anomSet.has(y * 100 + k + 1);
            return <i key={k} className={an ? 'an' : ''} style={{ '--c': v ? heat(t) : 'rgba(255,255,255,.03)' }} title={`${T.months[k]} ${y}: ${fmt.int(v)} · ${T.anomRatio(fmt.num(r, 1))}`} />;
          })}
        </div>
      ))}
    </div>
  );
}

// ---------- розподіл FRP за режимами (частка виявлень у кошиках log10 МВт) ----------
export function FrpLines({ hists, colors, names, fb, T, fmt, height = 260, label }) {
  const ref = useRef(null), W = useWidth(ref, 600);
  const [hv, setHv] = useState(null);
  const H = height, nb = fb.length - 1;
  const sh = hists.map(h => { const s = h.reduce((a, b) => a + b, 0) || 1; return h.map(v => (100 * v) / s); });
  const max = Math.max(1, ...sh.flat());
  const ticks = niceTicks(0, max * 1.05, 4), top = ticks[ticks.length - 1];
  const M = { l: 40, r: 12, t: 12, b: 34 };
  const X = b => M.l + ((b + 0.5) / nb) * (W - M.l - M.r), Y = v => M.t + (1 - v / top) * (H - M.t - M.b);
  const labs = [0, 5, 10, 15].filter(b => b < nb);
  const move = e => { const bb = ref.current.getBoundingClientRect(); const b = Math.max(0, Math.min(nb - 1, Math.floor(((e.clientX - bb.left - M.l) / (W - M.l - M.r)) * nb))); setHv({ b, x: e.clientX - bb.left, y: e.clientY - bb.top }); };
  const tip = hv ? { x: hv.x, y: hv.y, title: T.frpBin(fmt.num(10 ** fb[hv.b], 0), fmt.num(10 ** fb[hv.b + 1], 0)), rows: sh.map((s, k) => ({ label: names[k], value: fmt.pct(s[hv.b], 1), color: colors[k] })) } : null;
  return (
    <div className="oe-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHv(null)}>
        {ticks.map(t => <g key={t}><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'oe-zero' : 'oe-grid'} /><text x={M.l - 7} y={Y(t) + 3.5} textAnchor="end" className="oe-tick">{fmt.num(t, 0)}%</text></g>)}
        {labs.map(b => <text key={b} x={M.l + (b / nb) * (W - M.l - M.r)} y={H - 18} textAnchor="middle" className="oe-tick">{fmt.num(10 ** fb[b], 0)}</text>)}
        <text x={W - M.r} y={H - 3} textAnchor="end" className="oe-axis-t">{T.frpAxis}</text>
        {sh.map((s, k) => <path key={k} d={s.map((v, b) => (b ? 'L' : 'M') + X(b).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')} fill="none" stroke={colors[k]} strokeWidth="2.2" strokeLinejoin="round" />)}
        {hv && <line x1={X(hv.b)} x2={X(hv.b)} y1={M.t} y2={H - M.b} className="oe-guide" />}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// ---------- профіль режиму: відхилення центру від середнього (z) за ознаками ----------
export function FeatBars({ z, labels, vals, color }) {
  return (
    <div className="fw-feat">
      {z.map((v, k) => {
        const c = Math.max(-2.5, Math.min(2.5, v));
        const left = c < 0 ? 50 + (c / 2.5) * 50 : 50, width = Math.abs(c / 2.5) * 50;
        return <div key={k}><span>{labels[k]}</span><span className="tr"><b style={{ left: left + '%', width: Math.max(1, width) + '%', '--c': color }} /></span><span>{vals[k]}</span></div>;
      })}
    </div>
  );
}

// ---------- малі стовпці за 12 місяців (сезон режиму) ----------
export function MiniMonths({ values, color, height = 44 }) {
  const ref = useRef(null), W = useWidth(ref, 220);
  const mx = Math.max(1, ...values), bw = W / 12;
  return (
    <div ref={ref} aria-hidden="true"><svg width={W} height={height} className="fw-spark">
      {values.map((v, m) => { const h = (v / mx) * (height - 4); return <rect key={m} x={m * bw + 1} y={height - h} width={bw - 2} height={Math.max(0.5, h)} rx="1" fill={color} fillOpacity={0.35 + 0.65 * (v / mx)} />; })}
    </svg></div>
  );
}

// ---------- стовпці за днями (виявлення VIIRS) і накопичена площа ----------
export function DayChart({ daily, growth, start, T, fmt, height = 220, label, addDays }) {
  const ref = useRef(null), W = useWidth(ref, 600);
  const [hv, setHv] = useState(null);
  const n = Math.max(daily.length, growth.length);
  const cum = []; growth.reduce((a, v, i) => { cum[i] = a + v; return cum[i]; }, 0);
  const H = height, M = { l: 44, r: 52, t: 14, b: 26 };
  const maxD = Math.max(1, ...daily), maxC = Math.max(1, ...cum);
  const bw = (W - M.l - M.r) / Math.max(1, n);
  const X = i => M.l + i * bw, Yd = v => M.t + (1 - v / maxD) * (H - M.t - M.b), Yc = v => M.t + (1 - v / maxC) * (H - M.t - M.b);
  const move = e => { const b = ref.current.getBoundingClientRect(); const i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - b.left - M.l) / bw))); setHv({ i, x: e.clientX - b.left, y: e.clientY - b.top }); };
  const tip = hv ? { x: hv.x, y: hv.y, title: T.s2DayN(hv.i + 1) + ' · ' + fmt.date(addDays(start, hv.i)), rows: [{ label: T.s2DailyLeg, value: fmt.int(daily[hv.i] || 0), color: BRAND.amber }, { label: T.s2CumLeg, value: fmt.ha(cum[hv.i] ?? cum[cum.length - 1] ?? 0), color: BRAND.ruby }] } : null;
  const step = n > 40 ? 10 : n > 20 ? 5 : 2;
  return (
    <div className="oe-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHv(null)}>
        {[0, 0.5, 1].map(f => <line key={f} x1={M.l} x2={W - M.r} y1={Yd(maxD * f)} y2={Yd(maxD * f)} className={f === 0 ? 'oe-zero' : 'oe-grid'} />)}
        {[0.5, 1].map(f => <text key={f} x={M.l - 6} y={Yd(maxD * f) + 3.5} textAnchor="end" className="oe-tick">{fmt.int(maxD * f)}</text>)}
        {[0.5, 1].map(f => <text key={'c' + f} x={W - M.r + 6} y={Yc(maxC * f) + 3.5} className="oe-tick" style={{ fill: '#FF7A90' }}>{fmt.big(maxC * f)}</text>)}
        {daily.map((v, i) => <rect key={i} x={X(i) + 0.5} y={Yd(v)} width={Math.max(1, bw - 1)} height={Math.max(0, H - M.b - Yd(v))} fill={BRAND.amber} fillOpacity=".75" />)}
        <path d={cum.map((v, i) => (i ? 'L' : 'M') + (X(i) + bw / 2).toFixed(1) + ' ' + Yc(v).toFixed(1)).join('')} fill="none" stroke={BRAND.ruby} strokeWidth="2.4" />
        {Array.from({ length: n }, (_, i) => i).filter(i => i % step === 0).map(i => <text key={i} x={X(i) + bw / 2} y={H - 8} textAnchor="middle" className="oe-tick">{i + 1}</text>)}
        {hv && <line x1={X(hv.i) + bw / 2} x2={X(hv.i) + bw / 2} y1={M.t} y2={H - M.b} className="oe-guide" />}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// ---------- крива Лоренца: частка клітинок (від найменш активних) → частка виявлень, обидві осі 0-100% ----------
export function Lorenz({ pts, T, fmt, color = BRAND.ruby, height = 300, label, names }) {
  const ref = useRef(null), W = useWidth(ref, 600);
  const [hv, setHv] = useState(null);
  const H = height, M = { l: 44, r: 16, t: 14, b: 30 };
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const X = v => M.l + v * iw, Y = v => M.t + (1 - v) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const move = e => {
    const b = ref.current.getBoundingClientRect(); const x = Math.max(0, Math.min(1, (e.clientX - b.left - M.l) / iw));
    const j = pts.reduce((best, p, k) => (Math.abs(p[0] - x) < Math.abs(pts[best][0] - x) ? k : best), 0);
    setHv({ j, x: e.clientX - b.left, y: e.clientY - b.top });
  };
  const p = hv ? pts[hv.j] : null;
  const tip = p ? { x: hv.x, y: hv.y, title: names.tip(fmt.num(p[0] * 100, 0)), rows: [{ label: names.line, value: fmt.pct(p[1] * 100, 1), color }, { label: names.eq, value: fmt.pct(p[0] * 100, 0), color: '#5B6577' }] } : null;
  const area = 'M' + X(0) + ' ' + Y(0) + pts.map(q => 'L' + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('') + 'L' + X(1) + ' ' + Y(1) + 'Z';
  return (
    <div className="oe-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHv(null)}>
        {ticks.map(t => <g key={t}>
          <line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'oe-zero' : 'oe-grid'} />
          <text x={M.l - 7} y={Y(t) + 3.5} textAnchor="end" className="oe-tick">{fmt.num(t * 100, 0)}%</text>
          <text x={X(t)} y={H - 10} textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'} className="oe-tick">{fmt.num(t * 100, 0)}%</text>
        </g>)}
        <path d={area} fill={color} opacity="0.12" />
        <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke="#5B6577" strokeWidth="1.5" strokeDasharray="4 4" />
        <path d={pts.map((q, k) => (k ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('')} fill="none" stroke={color} strokeWidth="2.6" strokeLinejoin="round" />
        {p && <g><line x1={X(p[0])} x2={X(p[0])} y1={M.t} y2={H - M.b} className="oe-guide" /><circle cx={X(p[0])} cy={Y(p[1])} r="4" fill={color} /></g>}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}
