// Графіки демо закупівель (SVG): смуги з вибором, місяці стовпцями з накопиченням, коефіцієнти з довірчими
// інтервалами, квартилі, скупчення біля порогу з контрфактом, крива Лоренца, гістограма. Підказки зі спільного Tip.
import { useRef, useState } from 'react';
import { useWidth, niceTicks } from '../../forecast-demo/src/charts.jsx';
import { Tip } from '../../sales-demo/src/charts.jsx';
import { RUBY } from './common.jsx';

const isF = Number.isFinite;
// ліве поле під підписи рядків: за довжиною найдовшого підпису, але не більше половини ширини; задовгі скорочуються
const labMargin = (rows, W) => Math.round(Math.max(60, Math.min(W * 0.48, 16 + 6.1 * Math.max(...rows.map(r => String(r.label).length)))));
const fitLab = (s, px) => { const n = Math.floor((px - 14) / 6.1); return s.length > n ? s.slice(0, Math.max(3, n - 1)) + '…' : s; };

// Горизонтальні смуги: підпис, смуга, значення; клік обирає (фільтр), обрана смуга рубінова
export function BarList({ rows, onPick, selected = null, max, label, compact = false }) {
  const mx = max || Math.max(1e-9, ...rows.map(r => r.value || 0));
  return (
    <div className={'pz-bars' + (compact ? ' compact' : '')} role="list" aria-label={label}>
      {rows.map(r => {
        const on = selected != null && r.key === selected;
        const Tag = onPick ? 'button' : 'div';
        return (
          <Tag key={r.key} type={onPick ? 'button' : undefined} role="listitem" className={'pz-bar' + (on ? ' on' : '') + (onPick ? ' pick' : '')}
            onClick={onPick ? () => onPick(on ? null : r.key) : undefined} aria-pressed={onPick ? on : undefined} title={r.title}>
            <span className="pz-bar-l">{r.color && <i style={{ background: r.color }} />}<span>{r.label}</span></span>
            <span className="pz-bar-t"><i style={{ width: `${Math.max(0.5, (100 * (r.value || 0)) / mx)}%`, background: on ? RUBY : (r.color || '#7C8AA5') }} /></span>
            <span className="pz-bar-v">{r.valueText}{r.sub && <small>{r.sub}</small>}</span>
          </Tag>
        );
      })}
    </div>
  );
}

// Місяці: стовпці з двох частин (конкурентні знизу, решта зверху), обраний діапазон, підказка
export function MonthBars({ a, b, labels, fmt, label, height = 190, aLabel, bLabel, aCol = '#22D3EE', bCol = '#7C8AA5', mark = null, tipTitle }) {
  const ref = useRef(null), W = useWidth(ref, 480);
  const [hv, setHv] = useState(null);
  const H = height, M = { l: 44, r: 8, t: 12, b: 22 };
  const tot = a.map((v, i) => (v || 0) + (b ? b[i] || 0 : 0));
  const ticks = niceTicks(0, Math.max(1, ...tot), 4);
  const y1 = ticks[ticks.length - 1];
  const iw = W - M.l - M.r, ih = H - M.t - M.b, bw = iw / a.length;
  const Y = v => M.t + ih - (v / y1) * ih;
  return (
    <div className="pz-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerLeave={() => setHv(null)}>
        {ticks.map(v => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="pz-grid" /><text x={M.l - 6} y={Y(v) + 3.5} textAnchor="end" className="pz-tick">{fmt.uah(v)}</text></g>)}
        {a.map((v, i) => {
          const x = M.l + i * bw + bw * 0.14, w = bw * 0.72;
          const bv = b ? b[i] || 0 : 0;
          return (
            <g key={i} onPointerMove={e => { const r = ref.current.getBoundingClientRect(); setHv({ i, x: e.clientX - r.left, y: e.clientY - r.top }); }}>
              <rect x={M.l + i * bw} y={M.t} width={bw} height={ih} fill="transparent" />
              <rect x={x} y={Y(v || 0)} width={w} height={Math.max(0, ih - (Y(v || 0) - M.t))} fill={mark === i ? RUBY : aCol} rx="2" opacity={hv && hv.i !== i ? 0.55 : 0.95} />
              {b && <rect x={x} y={Y((v || 0) + bv)} width={w} height={Math.max(0, Y(v || 0) - Y((v || 0) + bv))} fill={bCol} rx="2" opacity={hv && hv.i !== i ? 0.45 : 0.8} />}
              {(W > 420 || i % 2 === 0) && <text x={M.l + i * bw + bw / 2} y={H - 6} textAnchor="middle" className="pz-tick">{labels[i]}</text>}
            </g>
          );
        })}
      </svg>
      <Tip W={W} tip={hv && { x: hv.x, y: hv.y, title: tipTitle ? tipTitle(hv.i) : labels[hv.i], rows: [
        { label: aLabel, value: fmt.uahU(a[hv.i] || 0), color: aCol },
        ...(b ? [{ label: bLabel, value: fmt.uahU(b[hv.i] || 0), color: bCol }] : []),
      ] }} />
    </div>
  );
}

// Коефіцієнти з 95% інтервалами (точка й вуса), нуль пунктиром
export function CoefPlot({ rows, fmtV, label, zero = 0, unit = '', lo: LO, hi: HI }) {
  const ref = useRef(null), W = useWidth(ref, 520);
  const rowH = 30, M = { l: labMargin(rows, W), r: W < 420 ? 52 : 70, t: 10, b: 24 };
  const H = M.t + M.b + rows.length * rowH;
  const lo = LO ?? Math.min(zero, ...rows.map(r => r.lo)), hi = HI ?? Math.max(zero, ...rows.map(r => r.hi));
  const ticks = niceTicks(lo, hi, 5), t0 = ticks[0], t1 = ticks[ticks.length - 1];
  const X = v => M.l + ((v - t0) / (t1 - t0 || 1)) * (W - M.l - M.r);
  return (
    <div className="pz-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H}>
        {ticks.map(v => <g key={v}><line x1={X(v)} x2={X(v)} y1={M.t} y2={H - M.b} className="pz-grid" /><text x={X(v)} y={H - 6} textAnchor="middle" className="pz-tick">{fmtV(v)}</text></g>)}
        <line x1={X(zero)} x2={X(zero)} y1={M.t} y2={H - M.b} className="pz-zero" />
        {rows.map((r, i) => {
          const y = M.t + i * rowH + rowH / 2, sig = r.lo > zero || r.hi < zero;
          return (
            <g key={r.label}>
              <text x={M.l - 10} y={y + 4} textAnchor="end" className="pz-lab">{fitLab(r.label, M.l)}<title>{r.label}</title></text>
              <line x1={X(r.lo)} x2={X(r.hi)} y1={y} y2={y} stroke={sig ? RUBY : '#94A3B8'} strokeWidth="2" strokeLinecap="round" />
              <circle cx={X(r.b)} cy={y} r="5" fill={sig ? RUBY : '#94A3B8'} stroke="#0B0F16" strokeWidth="1.5" />
              <text x={W - M.r + 8} y={y + 4} className="pz-val">{fmtV(r.b)}{unit}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// Квартилі: смуга від Q1 до Q3, медіана рискою, вуса до p5 і p95 (якщо є)
export function QuartileRows({ rows, fmtV, label, axisMax, axisMin = 0, mark = null }) {
  const ref = useRef(null), W = useWidth(ref, 520);
  const rowH = 30, M = { l: labMargin(rows, W), r: W < 420 ? 50 : 64, t: 8, b: 24 };
  const H = M.t + M.b + rows.length * rowH;
  const hi = axisMax ?? Math.max(...rows.map(r => r.p95 ?? r.q3));
  const ticks = niceTicks(axisMin, hi, 4), t1 = ticks[ticks.length - 1];
  const X = v => M.l + ((Math.max(axisMin, Math.min(t1, v)) - axisMin) / (t1 - axisMin || 1)) * (W - M.l - M.r);
  return (
    <div className="pz-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H}>
        {ticks.map(v => <g key={v}><line x1={X(v)} x2={X(v)} y1={M.t} y2={H - M.b} className="pz-grid" /><text x={X(v)} y={H - 6} textAnchor="middle" className="pz-tick">{fmtV(v)}</text></g>)}
        {mark != null && <line x1={X(mark)} x2={X(mark)} y1={M.t} y2={H - M.b} className="pz-zero" />}
        {rows.map((r, i) => {
          const y = M.t + i * rowH + rowH / 2;
          return (
            <g key={r.label}>
              <text x={M.l - 10} y={y + 4} textAnchor="end" className="pz-lab">{fitLab(r.label, M.l)}<title>{r.label}</title></text>
              {isF(r.p5) && <line x1={X(r.p5)} x2={X(r.p95)} y1={y} y2={y} stroke="#56627A" strokeWidth="1.5" />}
              <rect x={X(r.q1)} y={y - 8} width={Math.max(2, X(r.q3) - X(r.q1))} height="16" rx="3" fill={r.color || '#22D3EE'} opacity="0.35" />
              <line x1={X(r.med)} x2={X(r.med)} y1={y - 10} y2={y + 10} stroke={r.hot ? RUBY : (r.color || '#22D3EE')} strokeWidth="3" strokeLinecap="round" />
              <text x={W - M.r + 8} y={y + 4} className="pz-val">{r.valText ?? fmtV(r.med)}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// Розподіл сум біля порогу: стовпці за 1% порогу, контрфакт без скупчення лінією, поріг рубіновою рискою
export function BunchChart({ h, cf, T: thr, fmt, label, height = 200, tipRow }) {
  const ref = useRef(null), W = useWidth(ref, 460);
  const [hv, setHv] = useState(null);
  const H = height, M = { l: 36, r: 8, t: 12, b: 24 };
  const ticks = niceTicks(0, Math.max(1, ...h, ...cf), 4), y1 = ticks[ticks.length - 1];
  const iw = W - M.l - M.r, ih = H - M.t - M.b, bw = iw / h.length;
  const Y = v => M.t + ih - (v / y1) * ih;
  const xAt = k => M.l + k * bw;
  const kT = h.length / 2;
  return (
    <div className="pz-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerLeave={() => setHv(null)}>
        {ticks.map(v => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="pz-grid" /><text x={M.l - 6} y={Y(v) + 3.5} textAnchor="end" className="pz-tick">{fmt.int(v)}</text></g>)}
        {h.map((v, k) => (
          <rect key={k} x={xAt(k) + 0.5} y={Y(v)} width={Math.max(1, bw - 1)} height={ih - (Y(v) - M.t)} rx="1"
            fill={k >= kT - 6 && k < kT ? '#FFB020' : '#5B6B86'} opacity={hv && hv.k !== k ? 0.6 : 0.95}
            onPointerMove={e => { const r = ref.current.getBoundingClientRect(); setHv({ k, x: e.clientX - r.left, y: e.clientY - r.top }); }} />
        ))}
        <path d={cf.map((v, k) => (k ? 'L' : 'M') + (xAt(k) + bw / 2).toFixed(1) + ' ' + Y(Math.max(0, v)).toFixed(1)).join('')} fill="none" stroke="#E6EDF7" strokeWidth="1.6" strokeDasharray="4 3" />
        <line x1={xAt(kT)} x2={xAt(kT)} y1={M.t} y2={H - M.b} stroke={RUBY} strokeWidth="2" />
        {[0, 10, 20, 30, 40].map(k => <text key={k} x={xAt(k)} y={H - 6} textAnchor={k === 0 ? 'start' : k === 40 ? 'end' : 'middle'} className="pz-tick">{fmt.uah(thr * (0.8 + k * 0.01))}</text>)}
      </svg>
      <Tip W={W} tip={hv && { x: hv.x, y: hv.y, title: `${fmt.uah(thr * (0.8 + hv.k * 0.01))} … ${fmt.uah(thr * (0.81 + hv.k * 0.01))}`, rows: tipRow(h[hv.k], cf[hv.k]) }} />
    </div>
  );
}

// Крива Лоренца з діагоналлю рівності
export function Lorenz({ pts, label, xLab, yLab, height = 240, fmt }) {
  const ref = useRef(null), W = useWidth(ref, 360);
  const H = height, M = { l: 36, r: 12, t: 10, b: 30 };
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const X = v => M.l + v * iw, Y = v => M.t + ih - v * ih;
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
  return (
    <div className="pz-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H}>
        {[0, 0.25, 0.5, 0.75, 1].map(v => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="pz-grid" /><text x={M.l - 6} y={Y(v) + 3.5} textAnchor="end" className="pz-tick">{fmt.share(v)}</text><text x={X(v)} y={H - 14} textAnchor="middle" className="pz-tick">{fmt.share(v)}</text></g>)}
        <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke="#56627A" strokeDasharray="4 3" />
        <path d={d + `L${X(1)} ${Y(0)}Z`} fill="rgba(34,211,238,.10)" />
        <path d={d} fill="none" stroke="#22D3EE" strokeWidth="2.2" />
        <text x={M.l + iw / 2} y={H - 1} textAnchor="middle" className="pz-axis-t">{xLab}</text>
        <text x={M.l + 4} y={M.t + 10} className="pz-axis-t">{yLab}</text>
      </svg>
    </div>
  );
}

// Проста гістограма (кошики однакової ширини)
export function Hist({ h, edges, fmtX, label, height = 170, hotFrom = null }) {
  const ref = useRef(null), W = useWidth(ref, 360);
  const H = height, M = { l: 30, r: 8, t: 10, b: 22 };
  const ticks = niceTicks(0, Math.max(1, ...h), 3), y1 = ticks[ticks.length - 1];
  const iw = W - M.l - M.r, ih = H - M.t - M.b, bw = iw / h.length;
  const Y = v => M.t + ih - (v / y1) * ih;
  return (
    <div className="pz-chart" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H}>
        {ticks.map(v => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} className="pz-grid" /><text x={M.l - 5} y={Y(v) + 3.5} textAnchor="end" className="pz-tick">{v}</text></g>)}
        {h.map((v, k) => <rect key={k} x={M.l + k * bw + 0.5} y={Y(v)} width={Math.max(1, bw - 1)} height={ih - (Y(v) - M.t)} rx="1" fill={hotFrom != null && edges[k] >= hotFrom ? RUBY : '#5B6B86'} />)}
        {edges.filter((_, k) => k % Math.ceil(edges.length / 5) === 0).map(e => { const k = edges.indexOf(e); return <text key={k} x={M.l + k * bw} y={H - 6} textAnchor="middle" className="pz-tick">{fmtX(e)}</text>; })}
      </svg>
    </div>
  );
}
