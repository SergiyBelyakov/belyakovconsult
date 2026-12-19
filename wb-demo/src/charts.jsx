// Графіки демо «Дослідження на відкритих даних Світового банку». SVG, неон у кольорах бренд-буку, підказки поруч із курсором.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useWidth, Glow, useUid, niceTicks } from '../../forecast-demo/src/charts.jsx';
import { Tip, useSpring, reduced } from '../../sales-demo/src/charts.jsx';
import { D, N, REG_COL, CL_COL, SEL, BRAND, MID, diverge, mix, cName, fmtV, VI, buzz } from './common.jsx';

export { useWidth, Tip, useSpring, reduced };

// ---------- шкали ----------
export const lin = (d0, d1, r0, r1) => { const f = v => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0); f.inv = p => d0 + ((p - r0) / (r1 - r0 || 1)) * (d1 - d0); return f; };
export const logs = (d0, d1, r0, r1) => { const a = Math.log(d0), b = Math.log(d1); const f = v => r0 + ((Math.log(v) - a) / (b - a)) * (r1 - r0); f.inv = p => Math.exp(a + ((p - r0) / (r1 - r0)) * (b - a)); return f; };
export function logTicks(lo, hi) {
  const out = []; const steps = [1, 2, 5];
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) for (const s of steps) { const v = s * 10 ** e; if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v); }
  return out;
}
export const usdTick = (v, T) => T.usdTick(v);
export const spaced = (ticks, fx, gap = 46) => { let last = -1e9; return ticks.filter(v => { const p = fx(v); if (p - last < gap) return false; last = p; return true; }); };

function Wrap({ height, children, className = '', label }) {
  return <div className={'wb-chart ' + className} style={{ height }} role="img" aria-label={label}>{children}</div>;
}

// Позиція точки в кадрі анімації t (дробовий індекс кадру): лінійно між сусідніми кадрами
export function framePos(i, t) {
  const F = D.panel.years.length; const f0 = Math.max(0, Math.min(F - 1, Math.floor(t))), f1 = Math.min(F - 1, f0 + 1), u = t - f0;
  const g0 = D.panel.gdp[f0][i], g1 = D.panel.gdp[f1][i], l0 = D.panel.le[f0][i], l1 = D.panel.le[f1][i], p0 = D.panel.pop[f0][i], p1 = D.panel.pop[f1][i];
  if (g0 == null || l0 == null || (u > 0.001 && (g1 == null || l1 == null))) return null;
  if (u <= 0.001) return { g: g0, l: l0, p: p0 };
  return { g: Math.exp(Math.log(g0) + (Math.log(g1) - Math.log(g0)) * u), l: l0 + (l1 - l0) * u, p: p0 + (p1 - p0) * u };
}
export const yearAt = t => { const Y = D.panel.years; const f0 = Math.floor(t), f1 = Math.min(Y.length - 1, f0 + 1); return Math.round(Y[f0] + (Y[f1] - Y[f0]) * (t - f0)); };

// ---------- анімована бульбашкова діаграма (у стилі Gapminder) ----------
export function BubbleChart({ t, sel, onPick, focusReg, showCurve, showTrails, lang, T, fmt, height = 460 }) {
  const ref = useRef(null); const W = useWidth(ref, 900); const uid = useUid('wbb');
  const [tip, setTip] = useState(null);
  const H = height, m = { l: 46, r: 14, t: 14, b: 38 };
  const x = logs(450, 170000, m.l, W - m.r), y = lin(30, 88, H - m.b, m.t);
  const maxPop = 1.45e6; // тис. осіб
  const rad = p => Math.max(2.6, Math.sqrt(p / maxPop) * Math.min(52, W / 17));
  const pts = useMemo(() => {
    const a = [];
    for (let i = 0; i < N; i++) { const q = framePos(i, t); if (q) a.push({ i, ...q, r: rad(q.p) }); }
    return a.sort((u, v) => v.r - u.r);
  }, [t, W]);
  const yr = yearAt(t);
  const Y = D.panel.years, F = Y.length;
  const f0 = Math.floor(t), u = t - f0;
  const P0 = D.preston[f0], P1 = D.preston[Math.min(F - 1, f0 + 1)];
  const pa = P0.a + (P1.a - P0.a) * u, pb = P0.b + (P1.b - P0.b) * u;
  const curve = useMemo(() => { const s = []; for (let k = 0; k <= 60; k++) { const g = Math.exp(Math.log(700) + (Math.log(150000) - Math.log(700)) * k / 60); s.push([x(g), y(pa + pb * Math.log(g))]); } return 'M' + s.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'); }, [pa, pb, W]);
  // Підписи: спершу обрана країна, далі найбільші; підпис ставиться праворуч, ліворуч, над або під бульбашкою, де не перекриває інші
  const labels = useMemo(() => {
    const cand = [...pts.filter(p => sel.includes(p.i)), ...pts.filter(p => !sel.includes(p.i) && (focusReg == null || D.countries[p.i].r === focusReg)).slice(0, W < 600 ? 4 : 10)];
    const boxes = [], out = [];
    for (const p of cand) {
      const on = sel.includes(p.i), name = cName(p.i, lang), w = name.length * (on ? 7.4 : 6.3) + 4, h = on ? 15 : 13;
      const cx = x(p.g), cy = y(p.l);
      const opts = [[cx + p.r + 4, cy + 4, 'start', cx + p.r + 2], [cx - p.r - 4, cy + 4, 'end', cx - p.r - 6 - w], [cx, cy - p.r - 5, 'middle', cx - w / 2], [cx, cy + p.r + 13, 'middle', cx - w / 2]];
      let done = false;
      for (const [tx, ty, anchor, bx] of opts) {
        const b = [bx, ty - h + 3, bx + w, ty + 3];
        if (b[0] < m.l || b[2] > W - m.r || b[1] < m.t) continue;
        if (boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
        boxes.push(b); out.push({ i: p.i, x: tx, y: ty, anchor, name, on }); done = true; break;
      }
      if (!done && on) { out.push({ i: p.i, x: cx + p.r + 4, y: cy + 4, anchor: 'start', name, on }); }
    }
    return out;
  }, [pts, W, sel, focusReg, lang]);
  const order = useMemo(() => [...pts.filter(p => !sel.includes(p.i)), ...pts.filter(p => sel.includes(p.i))], [pts, sel]);
  const flags = D.panel.flags;
  const flagAt = i => { const fl = flags.find(f => f[0] === i && Math.abs(f[1] - t) < 0.5); return fl ? fl[2] : null; };
  const show = (e, p) => {
    const box = ref.current.getBoundingClientRect();
    const fl = flagAt(p.i);
    setTip({ x: e.clientX - box.left, y: e.clientY - box.top, title: `${cName(p.i, lang)} · ${yr}`, rows: [
      { label: T.v.GDP, value: fmt.usd(p.g), color: REG_COL[D.countries[p.i].r] },
      { label: T.v.LE, value: fmt.num(p.l, 1) + ' ' + T.yearsShort },
      { label: T.population, value: fmt.people(p.p * 1000) },
    ], note: fl ? T.flagNote[fl] : null });
  };
  const trails = showTrails ? [...sel] : [];
  return (
    <Wrap height={H} className="wb-bubbles" label={T.bubbleAria}>
      <div ref={ref} className="wb-abs">
        <svg width={W} height={H} onMouseLeave={() => setTip(null)}>
          <defs><Glow id={uid} W={W} H={H} s1={2} s2={6} /></defs>
          <text className="wb-watermark" x={W - m.r - 6} y={H - m.b - 10} textAnchor="end">{yr}</text>
          {spaced(W < 560 ? [1000, 10000, 100000] : [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000], x, 44).map(v => (
            <g key={v}><line className="wb-grid" x1={x(v)} x2={x(v)} y1={m.t} y2={H - m.b} /><text className="wb-tick" x={x(v)} y={H - m.b + 15} textAnchor="middle">{usdTick(v, T)}</text></g>
          ))}
          {[30, 40, 50, 60, 70, 80].map(v => (
            <g key={v}><line className="wb-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="wb-tick" x={m.l - 8} y={y(v) + 4} textAnchor="end">{v}</text></g>
          ))}
          <text className="wb-axis-t" x={W - m.r} y={H - 4} textAnchor="end">{T.axGdp}</text>
          <text className="wb-axis-t" x={m.l + 6} y={m.t + 10}>{T.axLe}</text>
          {showCurve && <path d={curve} className="wb-preston" filter={`url(#${uid})`} />}
          {trails.map(i => {
            const ptsT = []; for (let f = 0; f <= Math.min(F - 1, Math.ceil(t)); f++) { const q = f <= t ? framePos(i, f) : framePos(i, t); if (q) ptsT.push([x(q.g), y(q.l), f]); }
            if (ptsT.length < 2) return null;
            return (
              <g key={'tr' + i} className="wb-trail">
                <path d={'M' + ptsT.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')} stroke={i === sel[0] ? SEL : REG_COL[D.countries[i].r]} />
                {ptsT.filter(p => p[2] <= t).map(p => <circle key={p[2]} cx={p[0]} cy={p[1]} r={2.4} fill={i === sel[0] ? SEL : REG_COL[D.countries[i].r]}><title>{Y[p[2]]}</title></circle>)}
              </g>
            );
          })}
          {order.map(p => {
            const c = D.countries[p.i], on = sel.includes(p.i), dim = focusReg != null && c.r !== focusReg && !on;
            const fl = flagAt(p.i);
            return (
              <g key={p.i} className={'wb-bub' + (on ? ' on' : '') + (dim ? ' dim' : '')} transform={`translate(${x(p.g).toFixed(1)} ${y(p.l).toFixed(1)})`}
                onMouseMove={e => show(e, p)} onClick={() => { buzz(); onPick(p.i); }}>
                <circle r={p.r} fill={REG_COL[c.r]} stroke={on ? SEL : mix(REG_COL[c.r], '#ffffff', 0.35)} filter={on ? `url(#${uid})` : undefined} />
                {fl && <circle r={p.r + 5} className="wb-flag" />}
              </g>
            );
          })}
          {labels.map(l => <text key={'l' + l.i} className={'wb-bub-l' + (l.on ? ' on' : '')} x={l.x.toFixed(1)} y={l.y.toFixed(1)} textAnchor={l.anchor}>{l.name}</text>)}
        </svg>
        <Tip tip={tip} W={W} />
      </div>
    </Wrap>
  );
}

// ---------- рій точок за регіонами ----------
export function Beeswarm({ id, logScale, sel, onPick, lang, T, fmt, height }) {
  const ref = useRef(null); const W = useWidth(ref, 900);
  const [tip, setTip] = useState(null);
  const vals = D.X[id];
  const ok = vals.map((v, i) => [v, i]).filter(([v]) => v != null && (!logScale || v > 0));
  const lo = Math.min(...ok.map(p => p[0])), hi = Math.max(...ok.map(p => p[0]));
  const m = { l: W < 560 ? 92 : 168, r: 14, t: 10, b: 30 };
  const rows = 7, r = W < 560 ? 3.4 : 4.6, rowH = W < 560 ? 34 : 44;
  const H = height || m.t + m.b + rows * rowH;
  const x = logScale ? logs(Math.max(lo * 0.9, 0.04), hi * 1.1, m.l, W - m.r) : lin(lo - (hi - lo) * 0.03, hi + (hi - lo) * 0.03, m.l, W - m.r);
  const placed = useMemo(() => {
    const out = [];
    for (let g = 0; g < rows; g++) {
      const pts = ok.filter(([, i]) => D.countries[i].r === g).map(([v, i]) => ({ v, i, x: x(v) })).sort((a, b) => a.x - b.x);
      const done = [];
      for (const p of pts) {
        let off = 0;
        for (let k = 0; k < 40; k++) {
          off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * r * 1.05;
          if (!done.some(q => Math.abs(q.x - p.x) < 2 * r && Math.abs(q.off - off) < 2 * r)) break;
        }
        off = Math.max(-rowH / 2 + r, Math.min(rowH / 2 - r, off));
        done.push({ ...p, off }); out.push({ ...p, g, off });
      }
    }
    return out;
  }, [id, logScale, W]);
  const ticks = logScale ? logTicks(Math.max(lo * 0.9, 0.04), hi * 1.1) : niceTicks(lo, hi, W < 560 ? 4 : 7);
  const medAll = D.desc[id].median;
  const show = (e, p) => { const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: cName(p.i, lang), rows: [{ label: T.v[id], value: fmtV(fmt, id, p.v), color: REG_COL[p.g] }], note: D.YR[id][p.i] != null ? `${T.dataYear} ${2000 + D.YR[id][p.i]}` : null }); };
  return (
    <Wrap height={H} label={T.swarmAria}>
      <div ref={ref} className="wb-abs">
        <svg width={W} height={H} onMouseLeave={() => setTip(null)}>
          {ticks.filter(v => x(v) >= m.l - 1 && x(v) <= W - m.r + 1).map(v => <g key={v}><line className="wb-grid" x1={x(v)} x2={x(v)} y1={m.t} y2={H - m.b} /><text className="wb-tick" x={x(v)} y={H - m.b + 16} textAnchor="middle">{id === 'GDP' ? usdTick(v, T) : fmt.num(v, Math.abs(v) < 10 && v % 1 ? 1 : 0)}</text></g>)}
          {Array.from({ length: rows }, (_, g) => {
            const cy = m.t + rowH * g + rowH / 2;
            const vs = ok.filter(([, i]) => D.countries[i].r === g).map(p => p[0]).sort((a, b) => a - b);
            const med = vs.length ? (vs.length % 2 ? vs[vs.length >> 1] : (vs[vs.length / 2 - 1] + vs[vs.length / 2]) / 2) : null;
            return (
              <g key={g}>
                <line className="wb-row" x1={m.l} x2={W - m.r} y1={cy} y2={cy} />
                <text className="wb-rowlab" x={m.l - 10} y={cy + 4} textAnchor="end" fill={REG_COL[g]}>{(W < 560 ? T.regTiny : T.regShort)[g]}</text>
                {med != null && <line className="wb-med" x1={x(med)} x2={x(med)} y1={cy - rowH / 2 + 4} y2={cy + rowH / 2 - 4} />}
              </g>
            );
          })}
          <line className="wb-medall" x1={x(medAll)} x2={x(medAll)} y1={m.t} y2={H - m.b} />
          {placed.map(p => {
            const on = sel === p.i, cy = m.t + rowH * p.g + rowH / 2 + p.off;
            return <circle key={p.i} className={'wb-dot' + (on ? ' on' : '')} cx={p.x} cy={cy} r={on ? r + 2 : r} fill={on ? SEL : REG_COL[p.g]} onMouseMove={e => show(e, p)} onClick={() => onPick(p.i)} />;
          })}
        </svg>
        <Tip tip={tip} W={W} />
      </div>
    </Wrap>
  );
}

// ---------- гістограма з кривою щільності й «ящиком з вусами» ----------
export function Distribution({ id, logScale, sel, T, fmt, height = 230 }) {
  const ref = useRef(null); const W = useWidth(ref, 600); const uid = useUid('wbd');
  const [tip, setTip] = useState(null);
  const vs = D.X[id].filter(v => v != null && (!logScale || v > 0));
  const tr = v => (logScale ? Math.log(v) : v);
  const tv = vs.map(tr).sort((a, b) => a - b);
  const lo = tv[0], hi = tv[tv.length - 1], n = tv.length;
  const q = p => { const k = (n - 1) * p, a = Math.floor(k), b = Math.ceil(k); return tv[a] + (tv[b] - tv[a]) * (k - a); };
  const iqr = q(0.75) - q(0.25);
  const bw = Math.max((2 * iqr) / Math.cbrt(n), (hi - lo) / 40) || 1;
  const nb = Math.max(8, Math.min(30, Math.ceil((hi - lo) / bw)));
  const step = (hi - lo) / nb || 1;
  const bins = Array.from({ length: nb }, (_, k) => ({ a: lo + k * step, b: lo + (k + 1) * step, c: 0 }));
  tv.forEach(v => { bins[Math.min(nb - 1, Math.floor((v - lo) / step))].c++; });
  const m = { l: 34, r: 12, t: 12, b: 56 };
  const H = height;
  const x = lin(lo - step * 0.5, hi + step * 0.5, m.l, W - m.r);
  const ymax = Math.max(...bins.map(b => b.c));
  const y = lin(0, ymax * 1.12, H - m.b, m.t);
  const sd = Math.sqrt(tv.reduce((s, v) => s + (v - tv.reduce((a, b) => a + b, 0) / n) ** 2, 0) / (n - 1));
  const h = 1.06 * Math.min(sd, iqr / 1.34) * n ** -0.2 || 1;
  const kd = useMemo(() => { const out = []; for (let k = 0; k <= 80; k++) { const xv = lo - step * 0.5 + ((hi - lo + step) * k) / 80; let s = 0; for (const v of tv) s += Math.exp(-0.5 * ((xv - v) / h) ** 2); out.push([xv, (s / (n * h * Math.sqrt(2 * Math.PI))) * n * step]); } return out; }, [id, logScale]);
  const path = 'M' + kd.map(([a, b]) => x(a).toFixed(1) + ' ' + y(b).toFixed(1)).join('L');
  const mean = vs.reduce((a, b) => a + b, 0) / n;
  const by = H - m.b + 26;
  const back = v => (logScale ? Math.exp(v) : v);
  const selV = sel != null && D.X[id][sel] != null ? tr(D.X[id][sel]) : null;
  const ticks = logScale ? logTicks(Math.exp(lo), Math.exp(hi)).map(Math.log) : niceTicks(lo, hi, W < 500 ? 4 : 6);
  return (
    <Wrap height={H} label={T.distAria}>
      <div ref={ref} className="wb-abs">
        <svg width={W} height={H} onMouseLeave={() => setTip(null)}>
          <defs><Glow id={uid} W={W} H={H} s1={1.6} s2={5} /><linearGradient id={uid + 'g'} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={BRAND.cobalt} stopOpacity=".55" /><stop offset="1" stopColor={BRAND.cobalt} stopOpacity=".08" /></linearGradient></defs>
          {ticks.filter(v => x(v) >= m.l && x(v) <= W - m.r).map(v => <g key={v}><line className="wb-grid" x1={x(v)} x2={x(v)} y1={m.t} y2={H - m.b} /><text className="wb-tick" x={x(v)} y={H - 6} textAnchor="middle">{id === 'GDP' ? usdTick(back(v), T) : fmt.num(back(v), Math.abs(back(v)) < 10 && back(v) % 1 ? 1 : 0)}</text></g>)}
          {bins.map((b, k) => (
            <rect key={k} className="wb-bin" x={x(b.a) + 1} y={y(b.c)} width={Math.max(1, x(b.b) - x(b.a) - 2)} height={H - m.b - y(b.c)} fill={`url(#${uid}g)`}
              onMouseMove={e => { const bb = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - bb.left, y: e.clientY - bb.top, title: `${fmtV(fmt, id, back(b.a))} … ${fmtV(fmt, id, back(b.b))}`, rows: [{ label: T.countriesN, value: String(b.c) }] }); }} />
          ))}
          <path d={path} className="wb-kde" filter={`url(#${uid})`} />
          {/* ящик з вусами */}
          <line className="wb-whisk" x1={x(Math.max(lo, q(0.25) - 1.5 * iqr))} x2={x(Math.min(hi, q(0.75) + 1.5 * iqr))} y1={by} y2={by} />
          <rect className="wb-box" x={x(q(0.25))} y={by - 8} width={Math.max(1, x(q(0.75)) - x(q(0.25)))} height={16} />
          <line className="wb-boxmed" x1={x(q(0.5))} x2={x(q(0.5))} y1={by - 8} y2={by + 8} />
          <path className="wb-mean" d={`M${x(tr(mean))} ${by - 13}l5 -7h-10z`}><title>{T.mean}</title></path>
          {tv.filter(v => v < q(0.25) - 1.5 * iqr || v > q(0.75) + 1.5 * iqr).map((v, k) => <circle key={k} className="wb-out" cx={x(v)} cy={by} r={2.4} />)}
          {selV != null && <g><line className="wb-selline" x1={x(selV)} x2={x(selV)} y1={m.t} y2={by + 10} /><circle cx={x(selV)} cy={by} r={4.5} fill={SEL} /></g>}
        </svg>
        <Tip tip={tip} W={W} />
      </div>
    </Wrap>
  );
}

// ---------- теплова карта кореляцій ----------
export function Heatmap({ method, onlySig, pair, onPair, T, fmt, lang }) {
  const ref = useRef(null); const W = useWidth(ref, 700);
  const [hov, setHov] = useState(null);
  const C = D.corr, ord = C.order, k = ord.length;
  const lab = W < 560 ? 74 : 146;
  const cell = Math.max(14, Math.min(34, Math.floor((W - lab - 4) / k)));
  const H = lab * 0.0 + cell * k + 92;
  const M = method === 'rho' ? C.rho : C.r;
  const top = 88;
  const name = id => (W < 560 ? T.vTiny[id] : T.vShort[id]);
  const [a, b] = pair;
  return (
    <div className="wb-heat" ref={ref}>
      <svg width={Math.min(W, lab + cell * k + 4)} height={H} onMouseLeave={() => setHov(null)}>
        {ord.map((vi, cj) => (
          <text key={'c' + vi} className={'wb-hlab' + (hov && hov[1] === cj ? ' on' : '')} transform={`translate(${lab + cj * cell + cell / 2 + 3} ${top - 6}) rotate(-55)`}>{name(C.vars[vi])}</text>
        ))}
        {ord.map((vi, ri) => (
          <g key={'r' + vi}>
            <text className={'wb-hlab' + (hov && hov[0] === ri ? ' on' : '')} x={lab - 6} y={top + ri * cell + cell / 2 + 4} textAnchor="end">{name(C.vars[vi])}</text>
            {ord.map((vj, cj) => {
              const r = M[vi][vj], p = C.p[vi][vj], sig = p < 0.05, isOn = (C.vars[vi] === a && C.vars[vj] === b) || (C.vars[vi] === b && C.vars[vj] === a);
              const show = !onlySig || sig || vi === vj;
              return (
                <rect key={vj} className={'wb-hcell' + (isOn ? ' on' : '') + (vi === vj ? ' diag' : '')} x={lab + cj * cell + 1} y={top + ri * cell + 1} width={cell - 2} height={cell - 2}
                  fill={vi === vj ? '#1A2130' : show ? diverge(r) : '#121822'}
                  onMouseEnter={() => setHov([ri, cj, vi, vj])} onClick={() => { if (vi !== vj) { buzz(); onPair([C.vars[vi], C.vars[vj]]); } }} />
              );
            })}
          </g>
        ))}
        {cell >= 24 && ord.map((vi, ri) => ord.map((vj, cj) => (vi === vj || (onlySig && C.p[vi][vj] >= 0.05)) ? null : (
          <text key={vi + '-' + vj} className="wb-hval" x={lab + cj * cell + cell / 2} y={top + ri * cell + cell / 2 + 3.5} textAnchor="middle">{fmt.num(M[vi][vj], 1)}</text>
        )))}
      </svg>
      <div className="wb-heat-info" aria-live="polite">
        {hov && hov[2] !== hov[3] ? (
          <span><b>{T.v[C.vars[hov[2]]]}</b> × <b>{T.v[C.vars[hov[3]]]}</b>: {method === 'rho' ? 'ρ' : 'r'} = <strong style={{ color: diverge(M[hov[2]][hov[3]]) }}>{fmt.num(M[hov[2]][hov[3]], 2)}</strong>, n = {C.n[hov[2]][hov[3]]}, p {C.p[hov[2]][hov[3]] < 0.001 ? '< 0,001'.replace(',', T.dec) : '= ' + fmt.num(C.p[hov[2]][hov[3]], 3)}</span>
        ) : <span className="muted">{T.heatHint}</span>}
      </div>
    </div>
  );
}

// ---------- точкова діаграма пари показників ----------
export function PairScatter({ a, b, sel, onPick, lang, T, fmt, height = 380 }) {
  const ref = useRef(null); const W = useWidth(ref, 700); const uid = useUid('wbp');
  const [tip, setTip] = useState(null);
  const tr = (id, v) => (v == null ? null : VI[id].log ? Math.log(Math.max(0.05, v)) : v);
  const pts = []; for (let i = 0; i < N; i++) { const xa = tr(a, D.X[a][i]), yb = tr(b, D.X[b][i]); if (xa != null && yb != null) pts.push({ i, x: xa, y: yb }); }
  const m = { l: 50, r: 14, t: 14, b: 40 }, H = height;
  const ex = pts.map(p => p.x), ey = pts.map(p => p.y);
  const x0 = Math.min(...ex), x1 = Math.max(...ex), y0 = Math.min(...ey), y1 = Math.max(...ey);
  const px = (x1 - x0) * 0.04 || 1, py = (y1 - y0) * 0.06 || 1;
  const x = lin(x0 - px, x1 + px, m.l, W - m.r), y = lin(y0 - py, y1 + py, H - m.b, m.t);
  const n = pts.length, mx = ex.reduce((s, v) => s + v, 0) / n, my = ey.reduce((s, v) => s + v, 0) / n;
  let sxx = 0, sxy = 0, syy = 0; pts.forEach(p => { sxx += (p.x - mx) ** 2; sxy += (p.x - mx) * (p.y - my); syy += (p.y - my) ** 2; });
  const bb = sxy / sxx, aa = my - bb * mx; let sse = 0; pts.forEach(p => { sse += (p.y - aa - bb * p.x) ** 2; });
  const s = Math.sqrt(sse / (n - 2)), band = xv => 1.97 * s * Math.sqrt(1 / n + (xv - mx) ** 2 / sxx);
  const xs = Array.from({ length: 41 }, (_, k) => x0 - px + ((x1 - x0 + 2 * px) * k) / 40);
  const top = xs.map(v => [x(v), y(aa + bb * v + band(v))]), bot = xs.map(v => [x(v), y(aa + bb * v - band(v))]).reverse();
  const back = (id, v) => (VI[id].log ? Math.exp(v) : v);
  const xt = VI[a].log ? logTicks(back(a, x0 - px), back(a, x1 + px)).map(Math.log) : niceTicks(x0, x1, W < 520 ? 4 : 6);
  const yt = VI[b].log ? logTicks(back(b, y0 - py), back(b, y1 + py)).map(Math.log) : niceTicks(y0, y1, 5);
  const show = (e, p) => { const bx = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - bx.left, y: e.clientY - bx.top, title: cName(p.i, lang), rows: [{ label: T.v[a], value: fmtV(fmt, a, D.X[a][p.i]), color: REG_COL[D.countries[p.i].r] }, { label: T.v[b], value: fmtV(fmt, b, D.X[b][p.i]) }] }); };
  const lab = (id, v) => { const t = +back(id, v).toPrecision(6); return id === 'GDP' ? usdTick(t, T) : fmt.num(t, Math.abs(t) < 10 && t % 1 ? (Math.abs(t) < 1 ? 2 : 1) : 0); };
  return (
    <Wrap height={H} label={T.pairAria}>
      <div ref={ref} className="wb-abs">
        <svg width={W} height={H} onMouseLeave={() => setTip(null)}>
          <defs><Glow id={uid} W={W} H={H} s1={1.8} s2={5} /></defs>
          {spaced(xt.filter(v => x(v) >= m.l && x(v) <= W - m.r), x, VI[a].log || a === 'GDP' ? 52 : 34).map(v => <g key={'x' + v}><line className="wb-grid" x1={x(v)} x2={x(v)} y1={m.t} y2={H - m.b} /><text className="wb-tick" x={x(v)} y={H - m.b + 16} textAnchor="middle">{lab(a, v)}</text></g>)}
          {yt.filter(v => y(v) >= m.t && y(v) <= H - m.b).map(v => <g key={'y' + v}><line className="wb-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="wb-tick" x={m.l - 7} y={y(v) + 4} textAnchor="end">{lab(b, v)}</text></g>)}
          <text className="wb-axis-t" x={W - m.r} y={H - 4} textAnchor="end">{T.v[a]}{VI[a].log ? ', ' + T.logScale : ''}</text>
          <text className="wb-axis-t" x={m.l + 6} y={m.t + 10}>{T.v[b]}{VI[b].log ? ', ' + T.logScale : ''}</text>
          <path className="wb-band" d={'M' + top.concat(bot).map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z'} />
          <line className="wb-fit" x1={x(x0 - px)} x2={x(x1 + px)} y1={y(aa + bb * (x0 - px))} y2={y(aa + bb * (x1 + px))} filter={`url(#${uid})`} />
          {pts.map(p => <circle key={p.i} className={'wb-dot' + (sel === p.i ? ' on' : '')} cx={x(p.x)} cy={y(p.y)} r={sel === p.i ? 6 : 4.2} fill={sel === p.i ? SEL : REG_COL[D.countries[p.i].r]} onMouseMove={e => show(e, p)} onClick={() => onPick(p.i)} />)}
          {sel != null && pts.find(p => p.i === sel) && (() => { const p = pts.find(q => q.i === sel); return <text className="wb-bub-l on" x={x(p.x) + 8} y={y(p.y) - 8}>{cName(sel, lang)}</text>; })()}
        </svg>
        <Tip tip={tip} W={W} />
      </div>
    </Wrap>
  );
}

// ---------- мережа кореляцій (вершини по колу, дуги для |r| від порогу) ----------
export function CorrNetwork({ thr, method, onPair, T, fmt }) {
  const ref = useRef(null); const W = useWidth(ref, 600); const uid = useUid('wbn');
  const [hov, setHov] = useState(null);
  const C = D.corr, k = C.vars.length, M = method === 'rho' ? C.rho : C.r;
  const H = Math.min(500, Math.max(340, W * 0.72));
  // Вузли на колі в порядку напрямку їхніх навантажень на дві перші головні компоненти
  // (степеневий метод з вилученням першої компоненти): схожі показники поруч, протилежні навпроти.
  // Кути розсуваються до мінімального кроку, щоб підписи не накладалися. Від порогу не залежить.
  const s0 = Math.max(90, Math.min(W - 2 * (W < 520 ? 74 : 118), H - 60) / 2), cx = W / 2, cy = H / 2;
  const ang = useMemo(() => {
    const eig = A => {
      let v = Array(k).fill(1 / Math.sqrt(k));
      for (let it = 0; it < 300; it++) {
        const w = A.map(row => row.reduce((t, x, j) => t + x * v[j], 0)), L = Math.hypot(...w) || 1;
        v = w.map(x => x / L);
      }
      return [v, A.reduce((t, row, i) => t + v[i] * row.reduce((u, x, j) => u + x * v[j], 0), 0)];
    };
    const [v1, l1] = eig(M);
    const [v2] = eig(M.map((row, i) => row.map((x, j) => x - l1 * v1[i] * v1[j])));
    const s1 = v1[0] < 0 ? -1 : 1, s2 = v2[C.vars.indexOf('FLFP')] < 0 ? -1 : 1;
    const th = v1.map((x, i) => Math.atan2(s2 * v2[i], s1 * x));
    const o = th.map((t, i) => [t, i]).sort((p, q) => p[0] - q[0]), t = o.map(p => p[0]), step = (2 * Math.PI) / k * 0.92;
    for (let it = 0; it < 400; it++) for (let j = 0; j < k; j++) {
      const n = (j + 1) % k, gap = (t[n] + (n === 0 ? 2 * Math.PI : 0)) - t[j];
      if (gap < step) { const f = (step - gap) / 2; t[j] -= f; t[n] += n === 0 ? f : f; }
    }
    const out = Array(k); o.forEach((p, j) => { out[p[1]] = t[j]; });
    return out;
  }, [method]);
  const pos = ang.map((t, vi) => ({ vi, ang: t, x: cx + s0 * Math.cos(t), y: cy - s0 * Math.sin(t) }));
  const edges = [];
  for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) { const r = M[a][b]; if (Math.abs(r) >= thr) edges.push([a, b, r]); }
  const deg = Array(k).fill(0); edges.forEach(([a, b]) => { deg[a]++; deg[b]++; });
  const labels = Object.fromEntries(pos.map(p => {
    const c = Math.cos(p.ang), sn = Math.sin(p.ang), rr = 4 + deg[p.vi] * 0.9 + 8;
    return [p.vi, { lx: p.x + c * rr, ly: p.y - sn * rr + 4 + (sn < -0.6 ? 6 : 0), anchor: c > 0.25 ? 'start' : c < -0.25 ? 'end' : 'middle', txt: (W < 520 ? T.vTiny : T.vShort)[C.vars[p.vi]] }];
  }));
  return (
    <div className="wb-net" ref={ref} style={{ height: H }}>
      <svg width={W} height={H} onMouseLeave={() => setHov(null)}>
        <defs><Glow id={uid} W={W} H={H} s1={1.4} s2={4} /></defs>
        <circle cx={cx} cy={cy} r={s0} className="wb-net-ring" />
        {edges.map(([a, b, r]) => {
          const A = pos[a], B = pos[b];
          const on = hov == null || hov === a || hov === b;
          const qx = cx + ((A.x + B.x) / 2 - cx) * 0.3, qy = cy + ((A.y + B.y) / 2 - cy) * 0.3;
          return <path key={a + '-' + b} className={'wb-edge' + (on ? '' : ' dim')} d={`M${A.x.toFixed(1)} ${A.y.toFixed(1)}Q${qx.toFixed(1)} ${qy.toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}`} stroke={r > 0 ? BRAND.cyan : BRAND.coral}
            strokeWidth={0.8 + (Math.abs(r) - thr) * 9} filter={hov != null && on ? `url(#${uid})` : undefined} onClick={() => onPair([C.vars[a], C.vars[b]])}><title>{`${T.v[C.vars[a]]} × ${T.v[C.vars[b]]}: ${fmt.num(r, 2)}`}</title></path>;
        })}
        {pos.map(p => {
          const L = labels[p.vi];
          return (
            <g key={p.vi} className={'wb-node' + (hov === p.vi ? ' on' : '')} onMouseEnter={() => setHov(p.vi)} onFocus={() => setHov(p.vi)} tabIndex={0}>
              <circle cx={p.x} cy={p.y} r={4 + deg[p.vi] * 0.9} fill={p.vi === 0 ? BRAND.ruby : '#C9D2DE'} />
              <text x={L.lx} y={L.ly} textAnchor={L.anchor}>{L.txt}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- головні компоненти з кластерами ----------
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
export function PcaPlot({ k, sel, onPick, showLoad, names, lang, T, fmt, height = 440 }) {
  const ref = useRef(null); const W = useWidth(ref, 700); const uid = useUid('wbc');
  const [tip, setTip] = useState(null);
  const C = D.clus, lab = C.k[k].labels, pc = C.pca;
  const H = height, m = { l: 34, r: 14, t: 14, b: 34 };
  const xs = pc.map(p => p[0]), ys = pc.map(p => p[1]);
  const x = lin(Math.min(...xs) - 0.4, Math.max(...xs) + 0.4, m.l, W - m.r), y = lin(Math.min(...ys) - 0.4, Math.max(...ys) + 0.4, H - m.b, m.t);
  const hulls = useMemo(() => Array.from({ length: +k }, (_, c) => hull(pc.map((p, i) => [x(p[0]), y(p[1]), i]).filter(p => lab[p[2]] === c).map(p => [p[0], p[1]]))), [k, W]);
  const sc = Math.min(W - m.l - m.r, H - m.t - m.b) * 0.42;
  const ox = x(0), oy = y(0);
  const show = (e, i) => { const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: cName(i, lang), rows: [{ label: T.cluster, value: names[lab[i]], color: CL_COL[lab[i]] }, { label: T.silhouette, value: fmt.num(C.k[k].silI[i], 2) }] }); };
  return (
    <Wrap height={H} label={T.pcaAria}>
      <div ref={ref} className="wb-abs">
        <svg width={W} height={H} onMouseLeave={() => setTip(null)}>
          <defs><Glow id={uid} W={W} H={H} s1={2} s2={6} /><marker id={uid + 'a'} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#E6EBF2" /></marker></defs>
          <line className="wb-grid" x1={m.l} x2={W - m.r} y1={oy} y2={oy} /><line className="wb-grid" x1={ox} x2={ox} y1={m.t} y2={H - m.b} />
          <text className="wb-axis-t" x={W - m.r} y={H - 8} textAnchor="end">{T.pc1(fmt.num(C.expl[0] * 100, 0))}</text>
          <text className="wb-axis-t" x={m.l + 4} y={m.t + 10}>{T.pc2(fmt.num(C.expl[1] * 100, 0))}</text>
          {hulls.map((h, c) => h.length > 2 && <path key={c} className="wb-hull" d={'M' + h.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z'} fill={CL_COL[c]} stroke={CL_COL[c]} />)}
          {pc.map((p, i) => <circle key={i} className={'wb-dot wb-cdot' + (sel === i ? ' on' : '')} cx={x(p[0])} cy={y(p[1])} r={sel === i ? 6.5 : 4.4} fill={sel === i ? SEL : CL_COL[lab[i]]} style={{ '--c': CL_COL[lab[i]] }} onMouseMove={e => show(e, i)} onClick={() => onPick(i)} />)}
          {showLoad && (() => {
            const placed = [];
            const L = C.load.map((l, j) => ({ j, l, ex: ox + l[0] * sc, ey: oy - l[1] * sc })).sort((p, q) => p.ey - q.ey).map(p => {
              const right = p.l[0] >= 0, txt = T.vShort[C.feat[p.j]], w = txt.length * 6.3, tx = p.ex + (right ? 5 : -5);
              let ty = p.ey + (p.l[1] >= 0 ? -4 : 12);
              const box = y => (right ? [tx, y - 10, tx + w, y + 3] : [tx - w, y - 10, tx, y + 3]);
              for (let n = 0; n < 8 && placed.some(q => { const b = box(ty); return b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; }); n++) ty += 12;
              placed.push(box(ty));
              return { ...p, tx, ty, anchor: right ? 'start' : 'end', txt };
            });
            return L.map(p => (
              <g key={p.j} className="wb-load">
                <line x1={ox} y1={oy} x2={p.ex} y2={p.ey} markerEnd={`url(#${uid}a)`} />
                <text x={p.tx} y={p.ty} textAnchor={p.anchor}>{p.txt}</text>
              </g>
            ));
          })()}
          {sel != null && <text className="wb-bub-l on" x={x(pc[sel][0]) + 9} y={y(pc[sel][1]) - 9}>{cName(sel, lang)}</text>}
        </svg>
        <Tip tip={tip} W={W} />
      </div>
    </Wrap>
  );
}

// Силует і «лікоть» для k від 2 до 7
export function KChart({ k, setK, T, fmt, height = 220 }) {
  const ref = useRef(null); const W = useWidth(ref, 400); const uid = useUid('wbk');
  const ks = [2, 3, 4, 5, 6, 7], H = height, m = { l: 34, r: 40, t: 16, b: 34 };
  const sil = ks.map(q => D.clus.k[q].sil), ine = ks.map(q => D.clus.k[q].inertia);
  const bw = (W - m.l - m.r) / ks.length;
  const y = lin(0, Math.max(...sil) * 1.15, H - m.b, m.t), y2 = lin(Math.min(...ine) * 0.9, Math.max(...ine) * 1.02, H - m.b, m.t);
  const cx = j => m.l + bw * j + bw / 2;
  return (
    <div className="wb-chart" ref={ref} style={{ height: H }}>
      <svg width={W} height={H}>
        <defs><Glow id={uid} W={W} H={H} s1={1.6} s2={5} /></defs>
        {[0, 0.1, 0.2, 0.3, 0.4, 0.5].filter(v => y(v) > m.t).map(v => <g key={v}><line className="wb-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="wb-tick" x={m.l - 6} y={y(v) + 4} textAnchor="end">{fmt.num(v, 1)}</text></g>)}
        {ks.map((q, j) => (
          <g key={q} className={'wb-kbar' + (q === +k ? ' on' : '')} onClick={() => { buzz(); setK(q); }} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') setK(q); }}>
            <rect x={cx(j) - bw * 0.3} y={y(sil[j])} width={bw * 0.6} height={H - m.b - y(sil[j])} />
            <text className="wb-tick" x={cx(j)} y={H - m.b + 16} textAnchor="middle">k = {q}</text>
            <text className="wb-kval" x={cx(j)} y={y(sil[j]) - 5} textAnchor="middle">{fmt.num(sil[j], 2)}</text>
          </g>
        ))}
        <path className="wb-elbow" d={'M' + ks.map((q, j) => cx(j) + ' ' + y2(ine[j])).join('L')} filter={`url(#${uid})`} />
        {ks.map((q, j) => <circle key={q} className="wb-elbow-d" cx={cx(j)} cy={y2(ine[j])} r={3.5} />)}
        <text className="wb-axis-t" x={W - 2} y={m.t + 8} textAnchor="end">{T.inertiaShort}</text>
      </svg>
    </div>
  );
}

// ---------- гекс-карта ----------
export function HexMap({ color, sel, onPick, tipRows, lang, T, height, label }) {
  const ref = useRef(null); const W = useWidth(ref, 900);
  const [tip, setTip] = useState(null);
  const C = D.countries, par = D.meta.hexPar;
  const maxX = Math.max(...C.map(c => c.hx)) + 1.5, maxY = Math.max(...C.map(c => c.hy));
  const s = (W - 8) / maxX, r = s / Math.sqrt(3);
  const H = height || Math.ceil(maxY * 0.866 * s + 2 * r + 8);
  const pos = c => [4 + s * (c.hx + 0.5 * ((c.hy + par) % 2)) + s / 2, r + 4 + c.hy * 0.866 * s];
  const hexPath = useMemo(() => { const a = []; for (let k = 0; k < 6; k++) { const ang = Math.PI / 6 + (Math.PI / 3) * k; a.push([(r * 0.94) * Math.cos(ang), (r * 0.94) * Math.sin(ang)]); } return 'M' + a.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L') + 'Z'; }, [r]);
  const show = (e, i) => { const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: cName(i, lang), rows: tipRows(i) }); };
  return (
    <div className="wb-chart wb-hexmap" ref={ref} style={{ height: H }} role="img" aria-label={label}>
      <svg width={W} height={H} onMouseLeave={() => setTip(null)}>
        {C.map((c, i) => {
          const [px, py] = pos(c), on = sel === i, col = color(i);
          return (
            <g key={c.id} className={'wb-hex' + (on ? ' on' : '')} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`} onMouseMove={e => show(e, i)} onClick={() => { buzz(); onPick(i); }}>
              <path d={hexPath} fill={col} style={{ '--c': col }} />
              {r >= 10.5 && <text y={3.5} textAnchor="middle" style={{ fontSize: Math.min(10, r * 0.62) }}>{c.id}</text>}
            </g>
          );
        })}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}

// ---------- профілі кластерів: теплова смуга z-оцінок ----------
export function ProfileHeat({ k, names, T, fmt }) {
  const ref = useRef(null); const W = useWidth(ref, 700);
  const [hov, setHov] = useState(null);
  const C = D.clus, K = C.k[k], F = C.feat;
  const lab = W < 560 ? 112 : Math.min(380, Math.max(260, W - 46 * F.length - 6)), cell = Math.max(16, Math.min(46, Math.floor((W - lab - 6) / F.length)));
  const maxCh = Math.floor((lab - 30) / 6.6);
  const top = 76, H = top + cell * +k + 8;
  return (
    <div className="wb-heat" ref={ref}>
      <svg width={Math.min(W, lab + cell * F.length + 6)} height={H} onMouseLeave={() => setHov(null)}>
        {F.map((f, j) => <text key={f} className={'wb-hlab' + (hov && hov[1] === j ? ' on' : '')} transform={`translate(${lab + j * cell + cell / 2 + 3} ${top - 6}) rotate(-55)`}>{T.vShort[f]}</text>)}
        {K.cz.map((z, c) => (
          <g key={c}>
            <rect x={2} y={top + c * cell + cell / 2 - 5} width={10} height={10} rx={2} fill={CL_COL[c]} />
            <text className={'wb-hlab' + (hov && hov[0] === c ? ' on' : '')} x={18} y={top + c * cell + cell / 2 + 4}>{W < 560 ? `${c + 1} · ${K.sizes[c]}` : `${names[c].length > maxCh ? names[c].slice(0, maxCh - 1) + '…' : names[c]} · ${K.sizes[c]}`}</text>
            {z.map((v, j) => <rect key={j} className="wb-hcell" x={lab + j * cell + 1} y={top + c * cell + 1} width={cell - 2} height={cell - 2} fill={diverge(v / 1.6)} onMouseEnter={() => setHov([c, j])} />)}
          </g>
        ))}
      </svg>
      <div className="wb-heat-info" aria-live="polite">
        {hov ? <span><b style={{ color: CL_COL[hov[0]] }}>{names[hov[0]]}</b>: {T.v[F[hov[1]]]}, {T.medianShort} <strong>{fmtV(fmt, F[hov[1]], K.med[hov[0]][F[hov[1]]])}</strong> ({T.zScore} {fmt.signed(K.cz[hov[0]][hov[1]], 1)})</span> : <span className="muted">{T.profileHint}</span>}
      </div>
    </div>
  );
}

// Силует кожної країни, згруповано за кластерами
export function SilhouetteBars({ k, sel, onPick, lang, T, fmt, height = 150 }) {
  const ref = useRef(null); const W = useWidth(ref, 700);
  const [tip, setTip] = useState(null);
  const K = D.clus.k[k];
  const order = useMemo(() => K.labels.map((c, i) => [c, K.silI[i], i]).sort((a, b) => a[0] - b[0] || b[1] - a[1]), [k]);
  const H = height, m = { l: 26, r: 6, t: 8, b: 8 }, gap = 6;
  const bw = (W - m.l - m.r - gap * (+k - 1)) / order.length;
  const lo = Math.min(-0.1, ...K.silI), hi = Math.max(...K.silI);
  const y = lin(lo, hi, H - m.b, m.t);
  let xpos = m.l, prev = 0;
  return (
    <div className="wb-chart" ref={ref} style={{ height: H }}>
      <svg width={W} height={H} onMouseLeave={() => setTip(null)}>
        <line className="wb-grid" x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} />
        <text className="wb-tick" x={m.l - 4} y={y(0) + 4} textAnchor="end">0</text>
        {order.map(([c, s, i]) => {
          if (c !== prev) { xpos += gap; prev = c; }
          const xx = xpos; xpos += bw;
          return <rect key={i} x={xx} y={Math.min(y(0), y(s))} width={Math.max(0.6, bw - 0.4)} height={Math.abs(y(s) - y(0))} fill={sel === i ? SEL : CL_COL[c]} opacity={s < 0 ? 0.55 : 0.9}
            onMouseMove={e => { const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: cName(i, lang), rows: [{ label: T.silhouette, value: fmt.num(s, 2), color: CL_COL[c] }] }); }} onClick={() => onPick(i)} />;
        })}
      </svg>
      <Tip tip={tip} W={W} />
    </div>
  );
}
