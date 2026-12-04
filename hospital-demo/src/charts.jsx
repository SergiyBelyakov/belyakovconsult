// Графіки демо лікарень: коло ваг з перетягуванням, рейтинг-перегони, радар, «рій» значень, крива нормування,
// графік зміни місць, діапазони місць. Рух пружинний (useSpring із демо продажів), без руху при prefers-reduced-motion.
import { useMemo, useRef, useState } from 'react';
import { useSpring, useWidth, Glow, useUid } from '../../sales-demo/src/charts.jsx';
import { BLOCKS } from './model/catalog.js';
import { HOSPITALS } from './model/data.js';
import { buzz, hShort } from './common.jsx';

const TAU = Math.PI * 2;
const TYPE_TAG = { uk: { super: 'надкластерна', cluster: 'кластерна', general: 'загальна' }, en: { super: 'supra-cluster', cluster: 'cluster', general: 'general' } };
const pol = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const arcPath = (cx, cy, r0, r1, a0, a1) => {
  if (a1 - a0 < 1e-4) return '';
  const big = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = pol(cx, cy, r1, a0), [x1, y1] = pol(cx, cy, r1, a1), [x2, y2] = pol(cx, cy, r0, a1), [x3, y3] = pol(cx, cy, r0, a0);
  return `M${x0},${y0} A${r1},${r1} 0 ${big} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${big} 0 ${x3},${y3} Z`;
};

// ——— Коло ваг: межі між сусідніми секторами перетягуються; межа між останнім і першим закріплена вгорі
export function WeightRing({ w, onChange, onCommit, lang, T, active, setActive, size = 300, compact = false }) {
  const uid = useUid('wr');
  const ref = useRef(null);
  const [drag, setDrag] = useState(null);
  const [hover, setHover] = useState(null);
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  const fr = w.map(v => v / sum);
  const cum = fr.reduce((acc, f, i) => { acc.push(acc[i] + f); return acc; }, [0]);
  const sp = useSpring(cum, { stiff: 260, damp: 24, immediate: drag != null });
  const cx = size / 2, cy = size / 2, R1 = size / 2 - (compact ? 16 : 30), R0 = R1 - (compact ? 26 : 34);
  const A = c => -Math.PI / 2 + c * TAU;
  const show = hover ?? active;

  const angleAt = e => {
    const r = ref.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * size - cx, y = ((e.clientY - r.top) / r.height) * size - cy;
    let a = Math.atan2(y, x) + Math.PI / 2; if (a < 0) a += TAU;
    return a / TAU;
  };
  const move = e => {
    if (drag == null) return;
    const j = drag, lo = cum[j], hi = cum[j + 2];
    const c = Math.max(lo, Math.min(hi, angleAt(e)));
    const snap = v => Math.round(v * 200) / 2;            // крок 0,5 відсотка
    const next = fr.map(f => f * 100);
    next[j] = snap(c - lo); next[j + 1] = snap(hi - lo) - next[j];
    if (next[j + 1] < 0) { next[j + 1] = 0; }
    onChange(next);
  };
  const end = () => { if (drag != null) { setDrag(null); onCommit && onCommit(); } };

  return (
    <div className={'hx-ring' + (compact ? ' compact' : '') + (drag != null ? ' dragging' : '')}>
      <svg ref={ref} viewBox={`0 0 ${size} ${size}`} width="100%" role="group" aria-label={T.weights}
        onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerLeave={() => setHover(null)} style={{ touchAction: drag != null ? 'none' : 'manipulation' }}>
        <defs><Glow id={uid} W={size} H={size} s1={2} s2={8} k={0.9} /></defs>
        <circle cx={cx} cy={cy} r={(R0 + R1) / 2} fill="none" stroke="rgba(255,255,255,.05)" strokeWidth={R1 - R0} />
        {BLOCKS.map((b, k) => {
          const a0 = A(sp[k]), a1 = A(sp[k + 1]), on = show === k;
          const mid = (a0 + a1) / 2, off = on ? 6 : 0;
          const dx = Math.cos(mid) * off, dy = Math.sin(mid) * off;
          const pct = fr[k] * 100;
          const [lx, ly] = pol(cx, cy, R1 + (compact ? 0 : 16), mid);
          return (
            <g key={b.id} transform={`translate(${dx},${dy})`} className="hx-ring-seg">
              <path d={arcPath(cx, cy, R0, R1, a0 + 0.004, a1 - 0.004)} fill={b.color} fillOpacity={on ? 0.95 : 0.72}
                filter={on ? `url(#${uid})` : undefined} tabIndex={0} role="slider" aria-label={b[lang]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}
                onPointerEnter={() => setHover(k)} onFocus={() => setActive && setActive(k)} onClick={() => setActive && setActive(k)}
                onKeyDown={e => {
                  const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
                  if (!d) return; e.preventDefault(); onChange(null, { k, d: e.shiftKey ? d * 5 : d }); onCommit && onCommit();
                }} />
              {!compact && pct >= 3.5 && <text x={lx} y={ly} className="hx-ring-pct" textAnchor={Math.cos(mid) > 0.25 ? 'start' : Math.cos(mid) < -0.25 ? 'end' : 'middle'} dominantBaseline="middle">{Math.round(pct)}%</text>}
            </g>
          );
        })}
        {cum.slice(1, -1).map((c, j) => {
          const [hx, hy] = pol(cx, cy, (R0 + R1) / 2, A(sp[j + 1]));
          return (
            <g key={j} className={'hx-ring-handle' + (drag === j ? ' on' : '')} onPointerDown={e => { e.preventDefault(); e.currentTarget.ownerSVGElement.setPointerCapture(e.pointerId); setDrag(j); buzz(6); }}>
              <circle cx={hx} cy={hy} r={compact ? 14 : 18} fill="transparent" />
              <circle cx={hx} cy={hy} r={compact ? 5 : 6.5} className="dot" />
            </g>
          );
        })}
        <g className="hx-ring-center" pointerEvents="none">
          {show != null ? (
            <>
              <text x={cx} y={cy - (compact ? 8 : 12)} textAnchor="middle" className="hx-ring-big" fill={BLOCKS[show].color}>{Math.round(fr[show] * 100)}%</text>
              <text x={cx} y={cy + (compact ? 12 : 16)} textAnchor="middle" className="hx-ring-lab">{BLOCKS[show][lang + 'S']}</text>
            </>
          ) : (
            <>
              <text x={cx} y={cy - (compact ? 8 : 12)} textAnchor="middle" className="hx-ring-big">7</text>
              <text x={cx} y={cy + (compact ? 12 : 16)} textAnchor="middle" className="hx-ring-lab">{T.blockNames}</text>
            </>
          )}
        </g>
      </svg>
    </div>
  );
}

// ——— Рейтинг-перегони: рядки їдуть на нові місця, смуга складається з внесків блоків
export function RankRace({ R, rows, sortBy, lang, T, fmt, rob, base, showRange, selected, onPick, focusBlock }) {
  const N = HOSPITALS.length, rowH = 40;
  const box = useRef(null); const W = useWidth(box, 900);
  const narrow = W < 620;
  const visible = new Set(rows);
  const val = h => (sortBy === 'idx' ? R.idx[h] : R.blk[h][sortBy] ?? -1);
  const ordered = rows.slice().sort((a, b) => val(b) - val(a) || R.rank[a] - R.rank[b]);
  const pos = new Array(N).fill(0); ordered.forEach((h, i) => { pos[h] = i; });
  const ys = useSpring(HOSPITALS.map((x, h) => pos[h] * rowH), { stiff: 150, damp: 20 });
  const widths = HOSPITALS.flatMap((x, h) => BLOCKS.map((b, k) => (sortBy === 'idx' ? R.contrib[h][k] : k === sortBy ? Math.max(0, R.blk[h][k] ?? 0) : 0)));
  const ws = useSpring(widths, { stiff: 170, damp: 21 });
  const [tip, setTip] = useState(null);
  return (
    <div className="hx-race" ref={box} style={{ height: ordered.length * rowH + 6 }} onPointerLeave={() => setTip(null)}>
      {HOSPITALS.map((H, h) => {
        if (!visible.has(h)) return null;
        const place = pos[h] + 1, rk = sortBy === 'idx' ? R.rank[h] : place;
        const delta = base && sortBy === 'idx' ? base.rank[h] - R.rank[h] : 0;
        const inc = R.missing[h].length > 0;
        let acc = 0;
        return (
          <button type="button" key={H.id} className={'hx-row' + (selected === h ? ' sel' : '') + (focusBlock != null && sortBy === 'idx' ? ' dim' : '')}
            style={{ transform: `translateY(${ys[h]}px)` }} onClick={() => onPick(h)} aria-label={`${place}. ${H[lang]}, ${fmt.sc1(val(h))}`}>
            <span className="hx-rk">{place}</span>
            <span className="hx-nm"><b>{narrow ? hShort(h, lang) : H[lang]}</b>{!narrow && <i className={'hx-tp ' + H.type}>{TYPE_TAG[lang][H.type]}</i>}{inc && <i className="hx-inc" title={T.incomplete}>!</i>}</span>
            <span className="hx-bar">
              {BLOCKS.map((b, k) => {
                const wv = ws[h * 7 + k]; const left = acc; acc += wv;
                if (!(wv > 0.05)) return null;
                return <i key={b.id} className={focusBlock != null && focusBlock !== k ? 'off' : ''} style={{ left: left + '%', width: wv + '%', background: b.color }}
                  onPointerEnter={e => setTip({ h, k, x: e.clientX, y: e.clientY })} />;
              })}
              <em style={{ left: Math.min(acc, 100) + '%' }}>{fmt.sc1(val(h))}</em>
            </span>
            {showRange && sortBy === 'idx' && rob && (
              <span className="hx-rng" title={T.rangeLabel + ': ' + T.range(rob[h].lo, rob[h].hi)}>
                <i className="tr" />
                <i className="bd" style={{ left: ((rob[h].lo - 1) / (N - 1)) * 100 + '%', width: Math.max(3, ((rob[h].hi - rob[h].lo) / (N - 1)) * 100) + '%' }} />
                <i className="pt" style={{ left: ((rk - 1) / (N - 1)) * 100 + '%' }} />
              </span>
            )}
            {sortBy === 'idx' && base && <span className={'hx-dl' + (delta > 0 ? ' up' : delta < 0 ? ' dn' : '')}>{delta > 0 ? '▲' + delta : delta < 0 ? '▼' + -delta : ''}</span>}
          </button>
        );
      })}
      {tip && (
        <div className="hx-tip" style={{ left: Math.min(tip.x - box.current.getBoundingClientRect().left + 12, W - 220), top: ys[tip.h] - 8 }}>
          <b>{HOSPITALS[tip.h][lang]}</b>
          <span><i style={{ background: BLOCKS[tip.k].color }} />{T.tipBlock(BLOCKS[tip.k][lang + 'S'], R.blk[tip.h][tip.k] == null ? '·' : fmt.sc(R.blk[tip.h][tip.k]), fmt.sc(100 * R.P.bw[tip.k] / R.P.bw.reduce((a, c) => a + c, 0)))}</span>
        </div>
      )}
    </div>
  );
}

// ——— Радар за блоками з пружинною зміною форми
export function Radar({ series, lang, size = 360, labels = true }) {
  const uid = useUid('rd');
  const cx = size / 2, cy = size / 2, R = size / 2 - (labels ? 64 : 12), n = BLOCKS.length;
  const flat = series.flatMap(s => s.values.map(v => (Number.isFinite(v) ? v : 0)));
  const sp = useSpring(flat, { stiff: 150, damp: 17 });
  const ang = k => -Math.PI / 2 + (k / n) * TAU;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" className="hx-radar" role="img">
      <defs><Glow id={uid} W={size} H={size} s1={2} s2={6} k={0.8} /></defs>
      {[25, 50, 75, 100].map(t => (
        <polygon key={t} points={BLOCKS.map((b, k) => pol(cx, cy, (R * t) / 100, ang(k)).join(',')).join(' ')} className={'hx-rd-grid' + (t === 50 ? ' mid' : '')} />
      ))}
      {BLOCKS.map((b, k) => { const [x, y] = pol(cx, cy, R, ang(k)); return <line key={b.id} x1={cx} y1={cy} x2={x} y2={y} className="hx-rd-axis" />; })}
      {series.map((s, si) => {
        const pts = BLOCKS.map((b, k) => pol(cx, cy, (R * Math.max(0, sp[si * n + k])) / 100, ang(k)));
        return (
          <g key={si} className="hx-rd-s">
            <polygon points={pts.map(p => p.join(',')).join(' ')} fill={s.color} fillOpacity={s.fill ?? 0.14} stroke={s.color} strokeWidth={s.width || 2}
              strokeDasharray={s.dashed ? '5 5' : undefined} filter={s.glow ? `url(#${uid})` : undefined} strokeLinejoin="round" />
            {!s.dashed && pts.map((p, k) => (Number.isFinite(s.values[k]) ? <circle key={k} cx={p[0]} cy={p[1]} r={3.4} fill={s.color} /> : <circle key={k} cx={p[0]} cy={p[1]} r={3.4} fill="none" stroke={s.color} strokeDasharray="2 2" />))}
          </g>
        );
      })}
      {labels && BLOCKS.map((b, k) => {
        const [x, y] = pol(cx, cy, R + 14, ang(k)), c = Math.cos(ang(k));
        return <text key={b.id} x={x} y={y} className="hx-rd-lab" fill={b.color} textAnchor={c > 0.2 ? 'start' : c < -0.2 ? 'end' : 'middle'} dominantBaseline={Math.sin(ang(k)) < -0.5 ? 'auto' : Math.sin(ang(k)) > 0.5 ? 'hanging' : 'middle'}>{b[lang + 'S']}</text>;
      })}
    </svg>
  );
}

// ——— Рій значень одного індикатора: точка це заклад, вісь у сирих одиницях
export function Strip({ ind, values, lang, fmt, selected, onPick, color, median, height = 150, fmtV }) {
  const box = useRef(null); const W = useWidth(box, 700);
  const padL = 16, padR = 16, top = 26, bot = 30;
  const xs = values.map(v => v).filter(v => v != null);
  const lo0 = Math.min(ind.lo, ...xs), hi0 = Math.max(ind.hi, ...xs);
  const flip = ind.dir === -1;
  const X = v => padL + ((flip ? hi0 - v : v - lo0) / (hi0 - lo0)) * (W - padL - padR);
  // розкладка «рою»: точки з однаковим x розходяться вгору і вниз
  const layout = useMemo(() => {
    const r = 7, out = new Array(values.length).fill(null), placed = [];
    values.map((v, h) => [v, h]).filter(p => p[0] != null).sort((a, b) => X(a[0]) - X(b[0])).forEach(([v, h]) => {
      const x = X(v); let k = 0, y = 0;
      for (;;) { y = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (r * 2 + 1); if (!placed.some(p => Math.abs(p[0] - x) < r * 2 && Math.abs(p[1] - y) < r * 2)) break; k++; if (k > 12) break; }
      placed.push([x, y]); out[h] = [x, y];
    });
    return out;
  }, [values.join(','), W, ind.id]);
  const mid = top + (height - top - bot) / 2;
  const sp = useSpring(layout.flatMap(p => (p ? p : [0, 0])), { stiff: 140, damp: 16 });
  const [hov, setHov] = useState(null);
  const ticks = 5, tv = Array.from({ length: ticks + 1 }, (_, i) => lo0 + ((hi0 - lo0) * i) / ticks);
  return (
    <div ref={box} className="hx-strip">
      <svg width={W} height={height} onPointerLeave={() => setHov(null)}>
        <line x1={padL} x2={W - padR} y1={height - bot} y2={height - bot} className="hx-axis" />
        {tv.map((v, i) => <g key={i}><line x1={X(v)} x2={X(v)} y1={height - bot} y2={height - bot + 4} className="hx-axis" /><text x={X(v)} y={height - bot + 16} className="hx-tick" textAnchor="middle">{fmtV(v)}</text></g>)}
        <text x={W - padR} y={12} className="hx-tick strong" textAnchor="end">{lang === 'uk' ? 'краще →' : 'better →'}</text>
        {ind.dir === 0 && <g><line x1={X(ind.opt)} x2={X(ind.opt)} y1={top - 6} y2={height - bot} className="hx-target" /><text x={X(ind.opt) + 4} y={top - 8} className="hx-tick strong">{lang === 'uk' ? 'ціль ' : 'target '}{fmtV(ind.opt)}</text></g>}
        {Number.isFinite(median) && <g><line x1={X(median)} x2={X(median)} y1={top} y2={height - bot} className="hx-med" /><text x={X(median) - 4} y={top + 2} className="hx-tick" textAnchor="end">{lang === 'uk' ? 'медіана' : 'median'}</text></g>}
        {values.map((v, h) => {
          if (v == null) return null;
          const x = sp[h * 2], y = mid + sp[h * 2 + 1], on = selected === h || hov === h;
          return (
            <g key={h} className="hx-dot" onPointerEnter={() => setHov(h)} onClick={() => onPick && onPick(h)}>
              <circle cx={x} cy={y} r={on ? 9 : 7} fill={selected === h ? '#D90429' : color(h)} fillOpacity={selected === h ? 1 : 0.85} stroke={on ? '#fff' : 'rgba(0,0,0,.4)'} strokeWidth={on ? 2 : 1} />
            </g>
          );
        })}
        {hov != null && values[hov] != null && (
          <g pointerEvents="none">
            <text x={Math.max(70, Math.min(W - 70, sp[hov * 2]))} y={mid + sp[hov * 2 + 1] - 14} textAnchor="middle" className="hx-dot-lab">{hShort(hov, lang)} · {fmtV(values[hov])}</text>
          </g>
        )}
      </svg>
    </div>
  );
}

// ——— Крива нормування: сире значення → бал 0..100
export function NormCurve({ ind, curve, points, fmtV, lang, selected, height = 190 }) {
  const box = useRef(null); const W = useWidth(box, 420);
  const padL = 34, padR = 12, top = 10, bot = 28;
  const xs = curve.map(p => p[0]);
  const lo = Math.min(...xs), hi = Math.max(...xs);
  const X = v => padL + ((v - lo) / (hi - lo || 1)) * (W - padL - padR), Y = s => top + (1 - s / 100) * (height - top - bot);
  const d = curve.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ');
  const len = useMemo(() => curve.length * 6, [curve]);
  return (
    <div ref={box} className="hx-curve">
      <svg width={W} height={height}>
        {[0, 50, 100].map(s => <g key={s}><line x1={padL} x2={W - padR} y1={Y(s)} y2={Y(s)} className="hx-grid" /><text x={padL - 6} y={Y(s) + 4} className="hx-tick" textAnchor="end">{s}</text></g>)}
        <line x1={padL} x2={W - padR} y1={height - bot} y2={height - bot} className="hx-axis" />
        {[lo, (lo + hi) / 2, hi].map((v, i) => <text key={i} x={X(v)} y={height - bot + 16} className="hx-tick" textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}>{fmtV(v)}</text>)}
        <path key={ind.id + curve.length} d={d} className="hx-curve-line" style={{ strokeDasharray: len, strokeDashoffset: len }} />
        {points.map(([v, s, h]) => <circle key={h} cx={X(v)} cy={Y(s)} r={selected === h ? 6 : 3.6} className={'hx-curve-pt' + (selected === h ? ' sel' : '')} />)}
      </svg>
    </div>
  );
}

// ——— Як змінилися місця: базовий набір ліворуч, поточні налаштування праворуч
export function Bump({ a, b, lang, onPick, selected, height }) {
  const box = useRef(null); const W = useWidth(box, 640);
  const N = a.length, row = Math.max(18, (height || 22 * 22) / N), H = N * row + 10;
  const lab = W < 520 ? 92 : 150, x0 = lab + 26, x1 = W - lab - 26;
  const yb = useSpring(b.map(r => (r - 0.5) * row + 5), { stiff: 130, damp: 18 });
  const [hov, setHov] = useState(null);
  const hi = hov ?? selected;
  return (
    <div ref={box} className="hx-bump">
      <svg width={W} height={H} onPointerLeave={() => setHov(null)}>
        {a.map((ra, h) => {
          const y0 = (ra - 0.5) * row + 5, y1 = yb[h], d = ra - b[h];
          const cls = d > 0 ? 'up' : d < 0 ? 'dn' : 'eq';
          const on = hi === h;
          return (
            <g key={h} className={'hx-bump-l ' + cls + (hi != null && !on ? ' fade' : '') + (on ? ' on' : '')} onPointerEnter={() => setHov(h)} onClick={() => onPick && onPick(h)}>
              <path d={`M${x0},${y0} C${(x0 + x1) / 2},${y0} ${(x0 + x1) / 2},${y1} ${x1},${y1}`} />
              <circle cx={x0} cy={y0} r={3.5} /><circle cx={x1} cy={y1} r={3.5} />
              <text x={x0 - 10} y={y0 + 4} textAnchor="end">{ra}. {hShort(h, lang)}</text>
              <text x={x1 + 10} y={y1 + 4}>{b[h]}. {hShort(h, lang)}{d ? (d > 0 ? ' ▲' + d : ' ▼' + -d) : ''}</text>
              <rect x={0} y={Math.min(y0, y1) - row / 2} width={W} height={Math.abs(y1 - y0) + row} fill="transparent" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ——— Діапазони місць: точка поточне місце, смуга 90% прогонів
export function Ranges({ R, rob, lang, onPick, selected }) {
  const box = useRef(null); const W = useWidth(box, 640);
  const N = HOSPITALS.length, row = 24, lab = W < 520 ? 104 : 190, padR = 18;
  const X = r => lab + ((r - 1) / (N - 1)) * (W - lab - padR);
  return (
    <div ref={box} className="hx-ranges">
      <svg width={W} height={R.order.length * row + 28}>
        {[1, 5, 10, 15, 20, N].map(r => <g key={r}><line x1={X(r)} x2={X(r)} y1={4} y2={R.order.length * row + 6} className="hx-grid" /><text x={X(r)} y={R.order.length * row + 22} textAnchor="middle" className="hx-tick">{r}</text></g>)}
        {R.order.map((h, i) => {
          const y = i * row + 16, r = rob[h], wide = r.hi - r.lo;
          return (
            <g key={h} className={'hx-rg' + (selected === h ? ' sel' : '')} onClick={() => onPick && onPick(h)} style={{ animationDelay: i * 25 + 'ms' }}>
              <text x={lab - 10} y={y + 4} textAnchor="end">{hShort(h, lang)}</text>
              <rect x={X(r.lo) - 5} y={y - 5} width={Math.max(10, X(r.hi) - X(r.lo) + 10)} height={10} rx={5} className={'bd' + (wide >= 6 ? ' wide' : wide <= 2 ? ' tight' : '')} />
              <circle cx={X(R.rank[h])} cy={y} r={5} className="pt" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ——— Hero: коло ваг обертається, три смуги рейтингу міняються місцями
export function HeroArt() {
  const cols = BLOCKS.map(b => b.color);
  const fr = [10, 15, 22, 15, 12, 12, 14];
  let c = 0;
  return (
    <div className="hero-art hx-art" aria-hidden="true">
      <svg viewBox="0 0 300 190">
        <g className="hx-art-ring">
          {fr.map((f, k) => { const a0 = -Math.PI / 2 + (c / 100) * TAU; c += f; const a1 = -Math.PI / 2 + (c / 100) * TAU; return <path key={k} d={arcPath(78, 95, 44, 64, a0 + 0.03, a1 - 0.03)} fill={cols[k]} fillOpacity=".8" />; })}
          <circle cx="78" cy="95" r="30" fill="none" stroke="rgba(255,255,255,.12)" />
        </g>
        <text x="78" y="101" textAnchor="middle" className="hx-art-num">100</text>
        {[0, 1, 2].map(i => (
          <g key={i} className={'hx-art-row r' + i}>
            <text x="166" y="0" className="hx-art-rk">{i + 1}</text>
            {[0, 1, 2, 3].map(k => <rect key={k} x={180 + [0, 30, 52, 70][k]} y="-7" width={[30, 22, 18, 14 + i * 6 - i * 3][k]} height="10" rx="2" fill={cols[(k + i) % 7]} />)}
          </g>
        ))}
        <circle cx="270" cy="36" r="4" className="hx-art-ping" />
      </svg>
    </div>
  );
}
