// Графіки з рухом і структурою: перегони стовпців, баланс (Санкі), місця в рейтингу (бамп), частки, календар.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useWidth, Tip } from './charts.jsx';
import { BRAND, SEL, buzz } from './common.jsx';
import { Icon } from '../../dashboard/src/icons.jsx';

const isF = Number.isFinite;
const reduced = () => typeof window !== 'undefined' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- відповідь на питання: велике число, яке видно з першого кадру ----------
export function Answer({ q, big, unit, text, chips = [], note }) {
  return (
    <section className="oe-answer glass" aria-label={q}>
      <div className="oe-ans-q">{q}</div>
      <div className="oe-ans-main">
        <b className="oe-ans-big">{big}{unit && <small>{unit}</small>}</b>
        <p>{text}</p>
      </div>
      {chips.length > 0 && <div className="oe-ans-chips">{chips.map(c => <span key={c}>{c}</span>)}</div>}
      {note && <small className="oe-ans-note">{note}</small>}
    </section>
  );
}

// ---------- перегони стовпців за роками ----------
export function Race({ years, data, n = 10, fmt, labelOf, colorOf, future, futureLabel, picked, onPick, T, label, initial, rowH = 30, onPlay, speed = 1.6, unit }) {
  const ids = Object.keys(data);
  const [t, setT] = useState(initial ?? years.length - 1);
  const [play, setPlay] = useState(false);
  const raf = useRef(0), tRef = useRef(t);
  tRef.current = t;
  useEffect(() => {
    if (!play) return undefined;
    let last = performance.now();
    const tick = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const nt = tRef.current + dt * speed;
      if (nt >= years.length - 1) { setT(years.length - 1); setPlay(false); return; }
      setT(nt); raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [play]);
  const toggle = () => {
    buzz();
    if (play) { setPlay(false); return; }
    if (reduced()) { setT(years.length - 1); return; }
    if (t >= years.length - 1.001) setT(0);
    setPlay(true); onPlay && onPlay();
  };
  const f0 = Math.floor(t), f1 = Math.min(years.length - 1, f0 + 1), u = t - f0;
  const vals = ids.map(id => {
    const a = data[id][f0], b = data[id][f1];
    const v = isF(a) && isF(b) ? a + (b - a) * u : isF(a) ? a : isF(b) && u > 0.5 ? b : null;
    return { id, v };
  }).filter(x => isF(x.v) && x.v > 0).sort((a, b) => b.v - a.v);
  const rank = Object.fromEntries(vals.map((x, i) => [x.id, i]));
  const top = vals.slice(0, n), max = top.length ? top[0].v : 1;
  const show = new Set(top.map(x => x.id)); if (picked && rank[picked] != null) show.add(picked);
  const year = Math.round(years[0] + t);
  const isFut = future != null && t >= future - 0.5;
  const H = (n + (picked && rank[picked] >= n ? 1 : 0)) * rowH;
  return (
    <div className="oe-race" aria-label={label}>
      <div className="oe-race-stage" style={{ height: H }}>
        <div className="oe-race-year" aria-hidden="true">{year}{isFut && <small>{futureLabel}</small>}</div>
        {ids.filter(id => show.has(id)).map(id => {
          const r = rank[id], v = vals[r].v, out = r >= n;
          return (
            <button type="button" key={id} className={'oe-race-row' + (picked === id ? ' on' : '')} style={{ transform: `translateY(${(out ? n : r) * rowH}px)`, height: rowH - 6 }}
              onClick={() => { if (onPick) { buzz(); onPick(id); } }}>
              <span className="oe-race-lab"><em>{r + 1}</em>{labelOf(id)}</span>
              <span className="oe-race-track"><i style={{ width: Math.max(1, (100 * v) / max) + '%', background: picked === id ? SEL : colorOf(id) }} /></span>
              <span className="oe-race-val">{fmt(v)}</span>
            </button>
          );
        })}
      </div>
      <div className="oe-race-ctl">
        <button type="button" className="oe-play" onClick={toggle} aria-label={play ? T.pause : T.play}><Icon name={play ? 'pause' : 'play'} size={18} /></button>
        <input type="range" min={0} max={years.length - 1} step={0.01} value={t} onChange={e => { setPlay(false); setT(+e.target.value); }} aria-label={T.year} />
        <span className="oe-race-y">{year}</span>
      </div>
      {unit && <p className="oe-note">{unit}</p>}
    </div>
  );
}

// ---------- баланс: ресурси -> усього -> використання ----------
export function Sankey({ left, right, fmt, label, height = 320, totalLabel }) {
  const ref = useRef(null), W = useWidth(ref, 720);
  const [tip, setTip] = useState(null);
  const L = left.filter(x => x.v > 0.005), R = right.filter(x => x.v > 0.005);
  const tot = Math.max(L.reduce((a, x) => a + x.v, 0), R.reduce((a, x) => a + x.v, 0));
  const narrow = W < 560, gap = 8, H = height, top = 14, ih = H - top * 2;
  const k = (ih - gap * Math.max(L.length, R.length)) / tot;
  const nw = 12, lx = narrow ? 4 : 150, rx = W - (narrow ? 118 : 170), cx = (lx + rx) / 2 + (narrow ? 16 : 0), cw = 18;
  const lay = (arr, x) => { let y = top + (ih - (arr.reduce((a, s) => a + s.v * k, 0) + gap * (arr.length - 1))) / 2; return arr.map(s => { const o = { ...s, x, y, h: Math.max(1.5, s.v * k) }; y += o.h + gap; return o; }); };
  const Ln = lay(L, lx), Rn = lay(R, rx);
  const ch = tot * k, cy = top + (ih - ch) / 2;
  let ly = cy, ry = cy;
  const band = (x0, y0, h0, x1, y1, h1) => `M${x0} ${y0} C ${(x0 + x1) / 2} ${y0}, ${(x0 + x1) / 2} ${y1}, ${x1} ${y1} L ${x1} ${y1 + h1} C ${(x0 + x1) / 2} ${y1 + h1}, ${(x0 + x1) / 2} ${y0 + h0}, ${x0} ${y0 + h0} Z`;
  const tipAt = (e, s) => { const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: s.label, rows: [{ label: '', value: fmt(s.v) + ` (${((100 * s.v) / tot).toFixed(0)}%)`, color: s.c }] }); };
  return (
    <div className="oe-chart oe-sankey" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onPointerLeave={() => setTip(null)}>
        {Ln.map(s => { const p = band(s.x + nw, s.y, s.h, cx - cw / 2, ly, s.v * k); ly += s.v * k; return <path key={'l' + s.k} d={p} fill={s.c} className="oe-sk-link" onPointerMove={e => tipAt(e, s)} />; })}
        {Rn.map(s => { const p = band(cx + cw / 2, ry, s.v * k, s.x, s.y, s.h); ry += s.v * k; return <path key={'r' + s.k} d={p} fill={s.c} className="oe-sk-link" onPointerMove={e => tipAt(e, s)} />; })}
        <rect x={cx - cw / 2} y={cy} width={cw} height={ch} className="oe-sk-hub" />
        <text x={cx} y={cy - 5} textAnchor="middle" className="oe-sk-t">{totalLabel} {fmt(tot)}</text>
        {Ln.map(s => <g key={'ln' + s.k}><rect x={s.x} y={s.y} width={nw} height={s.h} fill={s.c} rx={2} />{narrow
          ? <text x={s.x + nw + 6} y={s.h > 30 ? s.y + s.h / 2 + 4 : s.y - 4} className="oe-sk-l in">{s.label} <tspan className="oe-sk-v">{fmt(s.v)}</tspan></text>
          : <text x={s.x - 6} y={s.y + s.h / 2 + 4} textAnchor="end" className="oe-sk-l">{s.label} <tspan className="oe-sk-v">{fmt(s.v)}</tspan></text>}</g>)}
        {Rn.map(s => <g key={'rn' + s.k}><rect x={s.x} y={s.y} width={nw} height={s.h} fill={s.c} rx={2} /><text x={s.x + nw + 6} y={s.y + s.h / 2 + 4} className="oe-sk-l">{s.label} <tspan className="oe-sk-v">{fmt(s.v)}</tspan></text></g>)}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// ---------- місця в рейтингу за роками ----------
export function Bump({ cols, ranks, ids, maxRank = 10, labelOf, colorOf, picked, onPick, label, future }) {
  const ref = useRef(null), W = useWidth(ref, 760);
  const narrow = W < 560, lw = narrow ? 64 : 104, H = 40 + maxRank * (narrow ? 26 : 30);
  const X = j => lw + (j / (cols.length - 1)) * (W - 2 * lw), Y = r => 24 + (r - 1) * ((H - 44) / (maxRank - 1));
  return (
    <div className="oe-chart oe-bump" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H}>
        {cols.map((c, j) => <g key={c}><line x1={X(j)} x2={X(j)} y1={14} y2={H - 14} className={'oe-grid' + (future != null && c > future ? ' fut' : '')} /><text x={X(j)} y={11} textAnchor="middle" className={'oe-tick' + (future != null && c > future ? ' fut' : '')}>{c}</text></g>)}
        {ids.map(id => {
          const on = picked === id, dim = picked && !on;
          const segs = []; let cur = [];
          cols.forEach((c, j) => { const r = ranks[c][id]; if (r && r <= maxRank) cur.push([X(j), Y(r)]); else { if (cur.length) segs.push(cur); cur = []; } });
          if (cur.length) segs.push(cur);
          const c0 = ranks[cols[0]][id], c1 = ranks[cols[cols.length - 1]][id];
          return (
            <g key={id} className={'oe-bump-l' + (on ? ' on' : '') + (dim ? ' dim' : '')} onClick={() => { if (onPick) { buzz(); onPick(id); } }} style={{ cursor: onPick ? 'pointer' : 'default' }}>
              {segs.map((s, k) => <g key={k}><path d={'M' + s.map(p => p.join(' ')).join('L')} stroke={on ? SEL : colorOf(id)} strokeWidth={on ? 4 : 2.4} fill="none" strokeLinejoin="round" />{s.map((p, q) => <circle key={q} cx={p[0]} cy={p[1]} r={on ? 5 : 3.6} fill={on ? SEL : colorOf(id)} />)}</g>)}
              {c0 && c0 <= maxRank && <text x={X(0) - 9} y={Y(c0) + 4} textAnchor="end" className="oe-bump-t">{labelOf(id)}</text>}
              {c1 && c1 <= maxRank && <text x={X(cols.length - 1) + 9} y={Y(c1) + 4} className="oe-bump-t">{c1}. {labelOf(id)}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- частки 100%: з чого складаються витрати роботодавця ----------
export function Stack100({ rows, fmt, legend }) {
  return (
    <div className="oe-stack">
      {legend && <div className="oe-legend">{legend.map(l => <span key={l.label} style={{ '--c': l.c }}><i />{l.label}</span>)}</div>}
      {rows.map(r => (
        <div key={r.id} className={'oe-stack-row' + (r.hl ? ' hl' : '')}>
          <span className="oe-stack-lab">{r.label}{r.tag && <small>{r.tag}</small>}</span>
          <span className="oe-stack-bar">
            {r.segs.filter(s => s.v > 0.05).map(s => <i key={s.k} style={{ flexBasis: s.v + '%', background: s.c, color: s.dark ? '#0B0F16' : '#fff' }} title={s.label + ': ' + fmt(s.v)}>{s.v >= 7 ? fmt(s.v) : ''}</i>)}
          </span>
        </div>
      ))}
    </div>
  );
}

// ---------- календар: скільки днів року «без оплати» ----------
export function Calendar({ days, T, lang }) {
  const months = useMemo(() => { const out = []; let d = 0; [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].forEach((n, m) => { out.push({ m, n, from: d }); d += n; }); return out; }, []);
  const end = new Date(Date.UTC(2026, 0, 1 + Math.max(0, days - 1)));
  return (
    <div className="oe-cal" role="img" aria-label={T.calLabel(days)}>
      <div className="oe-cal-grid">
        {months.map(({ m, n, from }) => (
          <div key={m} className="oe-cal-m">
            <small>{T.months[m]}</small>
            <div className="oe-cal-d">{Array.from({ length: n }, (_, i) => <i key={i} className={from + i < days ? 'on' : ''} style={{ animationDelay: (from + i) * 4 + 'ms' }} />)}</div>
          </div>
        ))}
      </div>
      <p className="oe-cal-cap">{days > 0 ? T.calCap(days, end.toLocaleDateString(T.locale, { day: 'numeric', month: 'long', timeZone: 'UTC' })) : T.calNone}</p>
    </div>
  );
}

// ---------- невеликі графіки для кластерів траєкторій ----------
export function Mini({ series, center, color, height = 120, y0: ya, y1: yb, label, ref100 = 100 }) {
  const ref = useRef(null), W = useWidth(ref, 260);
  const all = [...series.flat(), ...center].filter(isF);
  const lo = ya ?? Math.min(...all), hi = yb ?? Math.max(...all);
  const n = center.length, X = i => 4 + (i / (n - 1)) * (W - 8), Y = v => 6 + (1 - (v - lo) / (hi - lo || 1)) * (height - 12);
  const p = a => a.map((v, i) => (isF(v) ? `${i === 0 || !isF(a[i - 1]) ? 'M' : 'L'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}` : '')).join('');
  return (
    <div className="oe-mini" ref={ref} style={{ height }} role="img" aria-label={label}>
      <svg width={W} height={height}>
        {ref100 != null && ref100 >= lo && ref100 <= hi && <line x1={4} x2={W - 4} y1={Y(ref100)} y2={Y(ref100)} className="oe-zero" />}
        {series.map((s, j) => <path key={j} d={p(s)} fill="none" stroke={color} strokeOpacity={0.28} strokeWidth={1.2} />)}
        <path d={p(center)} fill="none" stroke={color} strokeWidth={3} />
      </svg>
    </div>
  );
}

export { BRAND };
