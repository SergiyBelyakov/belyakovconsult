// Графіки регресії, динаміки і профілю країни.
import { useMemo, useRef, useState } from 'react';
import { useWidth, Glow, useUid, niceTicks } from '../../forecast-demo/src/charts.jsx';
import { Tip } from '../../sales-demo/src/charts.jsx';
import { D, N, REG_COL, SEL, BRAND, diverge, mix, cName, fmtV, VI, REG, MAIN, buzz } from './common.jsx';
import { lin, logs, logTicks, usdTick, spaced } from './charts.jsx';

const R_COL = { lnGDP: BRAND.cobalt, SAN: BRAND.teal, HEXP: BRAND.violet, MEAS: BRAND.amber, HIV: BRAND.magenta };
export { R_COL };

// ---------- стандартизовані коефіцієнти з 95% інтервалами ----------
export function Forest({ model, T, fmt, lang }) {
  const ref = useRef(null); const W = useWidth(ref, 600); const uid = useUid('wbf');
  const rows = model.coefs.filter(c => c.v !== '_c');
  const lab = W < 520 ? 110 : 190, m = { r: 56, t: 16, b: 30 }, rowH = 42, H = m.t + m.b + rows.length * rowH;
  const lo = Math.min(-0.1, ...rows.map(c => c.betaLo)), hi = Math.max(0.1, ...rows.map(c => c.betaHi));
  const x = lin(lo - 0.05, hi + 0.05, lab, W - m.r);
  return (
    <div className="wb-chart" ref={ref} style={{ height: H }}>
      <svg width={W} height={H}>
        <defs><Glow id={uid} W={W} H={H} s1={1.6} s2={5} /></defs>
        {niceTicks(lo, hi, 5).filter(v => x(v) >= lab && x(v) <= W - m.r).map(v => <g key={v}><line className="wb-grid" x1={x(v)} x2={x(v)} y1={m.t} y2={H - m.b} /><text className="wb-tick" x={x(v)} y={H - 10} textAnchor="middle">{fmt.num(v, 1)}</text></g>)}
        <line className="wb-zero" x1={x(0)} x2={x(0)} y1={m.t - 4} y2={H - m.b} />
        {rows.map((c, j) => {
          const cy = m.t + rowH * j + rowH / 2, col = R_COL[c.v] || BRAND.silver, sig = c.p < 0.05;
          return (
            <g key={c.v}>
              <text className="wb-rowlab" x={lab - 10} y={cy + 4} textAnchor="end">{T.regVarShort[c.v]}</text>
              <line className="wb-ci" x1={x(c.betaLo)} x2={x(c.betaHi)} y1={cy} y2={cy} stroke={col} opacity={sig ? 1 : 0.5} />
              <line className="wb-ci" x1={x(c.betaLo)} x2={x(c.betaLo)} y1={cy - 5} y2={cy + 5} stroke={col} opacity={sig ? 1 : 0.5} />
              <line className="wb-ci" x1={x(c.betaHi)} x2={x(c.betaHi)} y1={cy - 5} y2={cy + 5} stroke={col} opacity={sig ? 1 : 0.5} />
              <circle cx={x(c.beta)} cy={cy} r={7} fill={sig ? col : 'transparent'} stroke={col} strokeWidth={2} filter={sig ? `url(#${uid})` : undefined} />
              <text className="wb-kval" x={W - m.r + 6} y={cy + 4}>{fmt.num(c.beta, 2)}{sig ? '' : ' ·'}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// Частка поясненої дисперсії (LMG): одна смуга, поділена між факторами
export function LmgBar({ T, fmt }) {
  const L = REG.lmg, tot = Object.values(L).reduce((a, b) => a + b, 0);
  return (
    <div className="wb-lmg">
      <div className="wb-lmg-bar">
        {Object.entries(L).map(([v, s]) => <i key={v} style={{ width: (s * 100) + '%', background: R_COL[v] }} title={`${T.regVar[v]}: ${fmt.num(s * 100, 1)}%`} />)}
        <i className="rest" style={{ width: ((1 - tot) * 100) + '%' }} title={T.unexplained} />
      </div>
      <ul className="wb-lmg-leg">
        {Object.entries(L).sort((a, b) => b[1] - a[1]).map(([v, s]) => <li key={v}><i style={{ background: R_COL[v] }} />{T.regVar[v]}<b>{fmt.num(s * 100, 1)}%</b></li>)}
        <li><i className="rest" />{T.unexplained}<b>{fmt.num((1 - tot) * 100, 1)}%</b></li>
      </ul>
    </div>
  );
}

// Сходи моделей: R² кожної наступної моделі
export function Ladder({ T, fmt, active, setActive }) {
  const ms = REG.models;
  return (
    <div className="wb-ladder" role="list">
      {ms.map((m, j) => {
        const prev = j ? ms[j - 1].r2 : 0;
        return (
          <button type="button" key={m.id} role="listitem" className={'wb-step' + (active === m.id ? ' on' : '')} onClick={() => { buzz(); setActive(m.id); }}>
            <span className="wb-step-k">{T.modelName[m.id]}</span>
            <span className="wb-step-bar"><i style={{ width: (m.r2 * 100) + '%' }} /><em style={{ left: (prev * 100) + '%', width: (Math.max(0, m.r2 - prev) * 100) + '%' }} /></span>
            <span className="wb-step-v"><b>{fmt.num(m.r2 * 100, 1)}%</b><small>n = {m.n}</small></span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- факт проти моделі ----------
export function ActualPred({ sel, onPick, lang, T, fmt, height = 380 }) {
  const ref = useRef(null); const W = useWidth(ref, 600); const uid = useUid('wba');
  const [tip, setTip] = useState(null);
  const pts = []; for (let i = 0; i < N; i++) if (REG.inb[i] && REG.pred[i] != null) pts.push({ i, p: REG.pred[i], a: D.X.LE[i], e: REG.resid[i] });
  const H = height, m = { l: 40, r: 14, t: 14, b: 36 };
  const x = lin(50, 88, m.l, W - m.r), y = lin(50, 88, H - m.b, m.t);
  const s = MAIN.rmse;
  const show = (ev, q) => { const b = ref.current.getBoundingClientRect(); setTip({ x: ev.clientX - b.left, y: ev.clientY - b.top, title: cName(q.i, lang), rows: [{ label: T.actual, value: fmt.num(q.a, 1) }, { label: T.predicted, value: fmt.num(q.p, 1) }, { label: T.residual, value: fmt.signed(q.e, 1) + ' ' + T.yearsShort, color: diverge(q.e / 6) }] }); };
  return (
    <div className="wb-chart" style={{ height: H }} role="img" aria-label={T.apAria}>
      <div ref={ref} className="wb-abs">
        <svg width={W} height={H} onMouseLeave={() => setTip(null)}>
          <defs><Glow id={uid} W={W} H={H} s1={1.6} s2={5} /></defs>
          {[50, 60, 70, 80].map(v => <g key={v}><line className="wb-grid" x1={x(v)} x2={x(v)} y1={m.t} y2={H - m.b} /><text className="wb-tick" x={x(v)} y={H - m.b + 16} textAnchor="middle">{v}</text><line className="wb-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="wb-tick" x={m.l - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
          <path className="wb-band" d={`M${x(50)} ${y(50 + 2 * s)}L${x(88 - 2 * s)} ${y(88)}L${x(88)} ${y(88)}L${x(88)} ${y(88 - 2 * s)}L${x(50 + 2 * s)} ${y(50)}L${x(50)} ${y(50)}Z`} />
          <line className="wb-fit" x1={x(50)} y1={y(50)} x2={x(88)} y2={y(88)} filter={`url(#${uid})`} />
          <text className="wb-axis-t" x={W - m.r} y={H - 4} textAnchor="end">{T.predicted}</text>
          <text className="wb-axis-t" x={m.l + 6} y={m.t + 10}>{T.actual}</text>
          {pts.map(q => <circle key={q.i} className={'wb-dot' + (sel === q.i ? ' on' : '')} cx={x(q.p)} cy={y(q.a)} r={sel === q.i ? 6.5 : 4.3} fill={sel === q.i ? SEL : diverge(q.e / 6)} onMouseMove={ev => show(ev, q)} onClick={() => onPick(q.i)} />)}
          {sel != null && REG.pred[sel] != null && <text className="wb-bub-l on" x={x(REG.pred[sel]) + 9} y={y(D.X.LE[sel]) - 9}>{cName(sel, lang)}</text>}
        </svg>
        <Tip tip={tip} W={W} />
      </div>
    </div>
  );
}

// Розбіжні смуги: найбільші відхилення від моделі в обидва боки
export function ResidBars({ n = 8, sel, onPick, lang, T, fmt }) {
  const rows = useMemo(() => {
    const a = []; for (let i = 0; i < N; i++) if (REG.inb[i] && REG.resid[i] != null) a.push([i, REG.resid[i]]);
    a.sort((p, q) => p[1] - q[1]);
    return [...a.slice(0, n), ...a.slice(-n).reverse()];
  }, [n]);
  const mx = Math.max(...rows.map(r => Math.abs(r[1])));
  return (
    <div className="wb-div">
      {rows.map(([i, e], j) => (
        <button type="button" key={i} className={'wb-div-row' + (sel === i ? ' on' : '') + (j === n ? ' gap' : '')} onClick={() => onPick(i)}>
          <span className="wb-div-name">{cName(i, lang)}</span>
          <span className="wb-div-track"><i className={e < 0 ? 'neg' : 'pos'} style={{ width: (Math.abs(e) / mx * 50) + '%', [e < 0 ? 'right' : 'left']: '50%' }} /></span>
          <span className={'wb-div-val ' + (e < 0 ? 'neg' : 'pos')}>{fmt.signed(e, 1)}</span>
        </button>
      ))}
    </div>
  );
}

// Залишки проти прогнозу: перевірка припущень моделі
export function ResidFitted({ sel, T, fmt, height = 200 }) {
  const ref = useRef(null); const W = useWidth(ref, 500);
  const pts = []; for (let i = 0; i < N; i++) if (REG.inb[i] && REG.resid[i] != null) pts.push([REG.pred[i], REG.resid[i], i]);
  const H = height, m = { l: 34, r: 10, t: 10, b: 28 };
  const lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1]));
  const px0 = Math.min(...pts.map(p => p[0])), px1 = Math.max(...pts.map(p => p[0]));
  const x = lin(px0 - 1.5, px1 + 1.5, m.l, W - m.r), y = lin(lo - 1, hi + 1, H - m.b, m.t);
  return (
    <div className="wb-chart" ref={ref} style={{ height: H }}>
      <svg width={W} height={H}>
        {niceTicks(lo, hi, 4).filter(v => y(v) >= m.t - 1 && y(v) <= H - m.b + 1).map(v => <g key={v}><line className="wb-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="wb-tick" x={m.l - 5} y={y(v) + 4} textAnchor="end">{fmt.num(v, 0)}</text></g>)}
        {[60, 70, 80].map(v => <text key={v} className="wb-tick" x={x(v)} y={H - 8} textAnchor="middle">{v}</text>)}
        <line className="wb-zero" x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} />
        {pts.map(([p, e, i]) => <circle key={i} cx={x(p)} cy={y(e)} r={sel === i ? 5 : 3} fill={sel === i ? SEL : diverge(e / 6)} opacity={0.9} />)}
      </svg>
    </div>
  );
}

// ---------- хребти розподілів тривалості життя ----------
export function Ridgeline({ active, setActive, T, fmt, height }) {
  const ref = useRef(null); const W = useWidth(ref, 800); const uid = useUid('wbr');
  const K = D.kde, rows = K.rows, n = rows.length;
  const m = { l: 52, r: 14, t: 30, b: 30 }, step = W < 560 ? 34 : 44, amp = step * 2.1;
  const H = height || m.t + m.b + step * (n - 1) + amp * 0.2 + 10;
  const x = lin(K.grid[0], K.grid[K.grid.length - 1], m.l, W - m.r);
  const col = j => mix('#5B6B82', BRAND.ruby, j / (n - 1));
  return (
    <div className="wb-chart" ref={ref} style={{ height: H }} role="img" aria-label={T.ridgeAria}>
      <svg width={W} height={H}>
        <defs><Glow id={uid} W={W} H={H} s1={1.4} s2={5} />{rows.map((r, j) => <linearGradient key={j} id={`${uid}g${j}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={col(j)} stopOpacity=".55" /><stop offset="1" stopColor={col(j)} stopOpacity=".04" /></linearGradient>)}</defs>
        {[30, 40, 50, 60, 70, 80, 90].map(v => <g key={v}><line className="wb-grid" x1={x(v)} x2={x(v)} y1={m.t - 20} y2={H - m.b} /><text className="wb-tick" x={x(v)} y={H - 10} textAnchor="middle">{v}</text></g>)}
        {rows.map((r, j) => {
          const base = m.t + step * j + amp * 0.1 + 14;
          const pts = K.grid.map((g, q) => [x(g), base - r.d[q] * amp]);
          const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
          const on = active === r.y;
          return (
            <g key={r.y} className={'wb-ridge' + (on ? ' on' : '')} onMouseEnter={() => setActive(r.y)} onClick={() => setActive(r.y)}>
              <path d={d + `L${x(K.grid[K.grid.length - 1])} ${base}L${x(K.grid[0])} ${base}Z`} fill={`url(#${uid}g${j})`} />
              <path d={d} className="wb-ridge-l" stroke={col(j)} filter={on ? `url(#${uid})` : undefined} />
              <line className="wb-ridge-r" x1={x(r.p10)} x2={x(r.p90)} y1={base + 4} y2={base + 4} stroke={col(j)} />
              <circle cx={x(r.med)} cy={base + 4} r={3.5} fill={col(j)} />
              <text className="wb-ridge-y" x={m.l - 10} y={base + 3} textAnchor="end" fill={on ? '#F4F6F8' : undefined}>{r.y}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- крива Престона: зсув за роками ----------
export function PrestonShift({ yearIdx, sel, onPick, lang, T, fmt, height = 400 }) {
  const ref = useRef(null); const W = useWidth(ref, 700); const uid = useUid('wbs');
  const [tip, setTip] = useState(null);
  const H = height, m = { l: 40, r: 14, t: 14, b: 36 };
  const x = logs(450, 170000, m.l, W - m.r), y = lin(34, 88, H - m.b, m.t);
  const Y = D.panel.years, F = Y.length;
  const col = j => mix('#5B6B82', BRAND.ruby, j / (F - 1));
  const curve = P => { const s = []; for (let k = 0; k <= 50; k++) { const g = Math.exp(Math.log(600) + (Math.log(150000) - Math.log(600)) * k / 50); s.push(x(g).toFixed(1) + ' ' + y(P.a + P.b * Math.log(g)).toFixed(1)); } return 'M' + s.join('L'); };
  const pts = []; for (let i = 0; i < N; i++) { const g = D.panel.gdp[yearIdx][i], l = D.panel.le[yearIdx][i]; if (g != null && l != null) pts.push({ i, g, l }); }
  const g10 = x(10000);
  return (
    <div className="wb-chart" style={{ height: H }} role="img" aria-label={T.prestonAria}>
      <div ref={ref} className="wb-abs">
        <svg width={W} height={H} onMouseLeave={() => setTip(null)}>
          <defs><Glow id={uid} W={W} H={H} s1={1.6} s2={5} /></defs>
          {spaced(W < 560 ? [1000, 10000, 100000] : [1000, 2000, 5000, 10000, 20000, 50000, 100000], x, 44).map(v => <g key={v}><line className="wb-grid" x1={x(v)} x2={x(v)} y1={m.t} y2={H - m.b} /><text className="wb-tick" x={x(v)} y={H - m.b + 16} textAnchor="middle">{usdTick(v, T)}</text></g>)}
          {[40, 50, 60, 70, 80].map(v => <g key={v}><line className="wb-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="wb-tick" x={m.l - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
          {pts.map(p => <circle key={p.i} className={'wb-dot' + (sel === p.i ? ' on' : '')} cx={x(p.g)} cy={y(p.l)} r={sel === p.i ? 6 : 3.4} fill={sel === p.i ? SEL : REG_COL[D.countries[p.i].r]} opacity={sel === p.i ? 1 : 0.55}
            onMouseMove={e => { const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, title: `${cName(p.i, lang)} · ${Y[yearIdx]}`, rows: [{ label: T.v.GDP, value: fmt.usd(p.g) }, { label: T.v.LE, value: fmt.num(p.l, 1) }] }); }} onClick={() => onPick(p.i)} />)}
          {D.preston.map((P, j) => <path key={P.y} d={curve(P)} className={'wb-pcurve' + (j === yearIdx ? ' on' : '')} stroke={col(j)} filter={j === yearIdx ? `url(#${uid})` : undefined} />)}
          <line className="wb-mark" x1={g10} x2={g10} y1={y(D.preston[0].at10k)} y2={y(D.preston[F - 1].at10k)} />
          <circle cx={g10} cy={y(D.preston[0].at10k)} r={4} fill={col(0)} /><circle cx={g10} cy={y(D.preston[F - 1].at10k)} r={4.5} fill={BRAND.ruby} />
          <text className="wb-mark-t" x={g10 + 8} y={(y(D.preston[0].at10k) + y(D.preston[F - 1].at10k)) / 2 + 4}>{T.atTenK(fmt.signed(D.preston[F - 1].at10k - D.preston[0].at10k, 1))}</text>
          <text className="wb-axis-t" x={W - m.r} y={H - 4} textAnchor="end">{T.axGdp}</text>
          <text className="wb-axis-t" x={m.l + 6} y={m.t + 10}>{T.axLe}</text>
        </svg>
        <Tip tip={tip} W={W} />
      </div>
    </div>
  );
}

// ---------- крива Лоренца для ВВП між країнами ----------
export function Lorenz({ T, fmt }) {
  const ref = useRef(null); const W0 = useWidth(ref, 360); const uid = useUid('wbl');
  const W = Math.min(W0, 420), H = W, m = 30;
  const x = lin(0, 1, m, W - 10), y = lin(0, 1, H - m, 10);
  const P = D.preston, F = P.length;
  const col = j => mix('#5B6B82', BRAND.ruby, j / (F - 1));
  return (
    <div className="wb-chart wb-lorenz" ref={ref} style={{ height: H }}>
      <svg width={W} height={H}>
        <defs><Glow id={uid} W={W} H={H} s1={1.4} s2={4} /></defs>
        {[0, 0.25, 0.5, 0.75, 1].map(v => <g key={v}><line className="wb-grid" x1={x(v)} x2={x(v)} y1={y(0)} y2={y(1)} /><line className="wb-grid" x1={x(0)} x2={x(1)} y1={y(v)} y2={y(v)} /><text className="wb-tick" x={x(v)} y={H - m + 16} textAnchor="middle">{v * 100}%</text><text className="wb-tick" x={m - 4} y={y(v) + 4} textAnchor="end">{v * 100}</text></g>)}
        <line className="wb-zero" x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} />
        {P.map((p, j) => (j === 0 || j === F - 1) && <path key={p.y} d={'M' + p.lor.map(q => x(q[0]).toFixed(1) + ' ' + y(q[1]).toFixed(1)).join('L')} className="wb-lor" stroke={col(j)} filter={j === F - 1 ? `url(#${uid})` : undefined} />)}
        <text className="wb-mark-t" x={x(0.04)} y={y(0.9)} fill={col(0)}>{P[0].y}: {T.gini} {fmt.num(P[0].gini, 2)}</text>
        <text className="wb-mark-t" x={x(0.04)} y={y(0.82)} fill={BRAND.ruby}>{P[F - 1].y}: {T.gini} {fmt.num(P[F - 1].gini, 2)}</text>
      </svg>
    </div>
  );
}

// ---------- гантелі: зміна тривалості життя 1990 → 2024 ----------
export function Dumbbell({ sel, onPick, lang, T, fmt, n = 7 }) {
  const rows = useMemo(() => {
    const a = []; const L = D.panel.le, F = L.length;
    for (let i = 0; i < N; i++) if (L[0][i] != null && L[F - 1][i] != null) a.push([i, L[0][i], L[F - 1][i]]);
    a.sort((p, q) => (q[2] - q[1]) - (p[2] - p[1]));
    return [...a.slice(0, n), ...a.slice(-n)];
  }, [n]);
  const x = v => ((v - 25) / (90 - 25)) * 100;
  return (
    <div className="wb-dumb">
      {rows.map(([i, a, b], j) => (
        <button type="button" key={i} className={'wb-dumb-row' + (sel === i ? ' on' : '') + (j === n ? ' gap' : '')} onClick={() => onPick(i)}>
          <span className="wb-dumb-name">{cName(i, lang)}</span>
          <span className="wb-dumb-track">
            <i className={b >= a ? 'up' : 'down'} style={{ left: Math.min(x(a), x(b)) + '%', width: Math.abs(x(b) - x(a)) + '%' }} />
            <b className="a" style={{ left: x(a) + '%' }} /><b className="b" style={{ left: x(b) + '%' }} />
          </span>
          <span className={'wb-dumb-val ' + (b >= a ? 'pos' : 'neg')}>{fmt.signed(b - a, 1)}</span>
        </button>
      ))}
    </div>
  );
}

// ---------- профіль країни: місце серед 177 за кожним показником ----------
export function Percentiles({ i, T, fmt, lang, onVar }) {
  const rows = D.vars.map(v => {
    const x = D.X[v.id][i]; if (x == null) return { v, x: null };
    let below = 0, eq = 0, n = 0; for (const y of D.X[v.id]) { if (y == null) continue; n++; if (y < x) below++; else if (y === x) eq++; }
    return { v, x, p: (100 * (below + 0.5 * eq)) / n, yr: D.YR[v.id][i] };
  });
  return (
    <div className="wb-pct">
      {rows.map(({ v, x, p, yr }) => {
        const good = v.dir === 0 ? null : v.dir > 0 ? p : 100 - p;
        const col = good == null ? BRAND.silver : diverge((good - 50) / 50);
        return (
          <button type="button" key={v.id} className="wb-pct-row" onClick={() => onVar && onVar(v.id)}>
            <span className="wb-pct-name">{T.v[v.id]}</span>
            <span className="wb-pct-track">{x != null && <><i style={{ width: p + '%', background: `linear-gradient(90deg, transparent, ${col})` }} /><b style={{ left: p + '%', background: col, boxShadow: `0 0 10px ${col}` }} /></>}<em /></span>
            <span className="wb-pct-val">{x == null ? T.noData : fmtV(fmt, v.id, x)}<small>{x == null ? '' : `${T.pctShort(Math.round(p))}${yr != null && yr !== 24 ? ` · ${2000 + yr}` : ''}`}</small></span>
          </button>
        );
      })}
    </div>
  );
}

// Внески факторів у прогноз тривалості життя відносно середньої країни вибірки
export function Contrib({ i, means, T, fmt }) {
  const C = MAIN.coefs.filter(c => c.v !== '_c');
  const xv = v => (v === 'lnGDP' ? Math.log(D.X.GDP[i]) : D.X[v][i]);
  const base = MAIN.coefs.reduce((s, c) => s + c.b * (c.v === '_c' ? 1 : means[c.v]), 0);
  if (C.some(c => xv(c.v) == null || !Number.isFinite(xv(c.v)))) return <p className="muted">{T.noModel}</p>;
  const parts = C.map(c => [c.v, c.b * (xv(c.v) - means[c.v])]);
  const pred = base + parts.reduce((s, p) => s + p[1], 0), act = D.X.LE[i];
  const steps = [[T.avgCountry, base, 'tot'], ...parts.map(([v, d]) => [T.regVar[v], d, v]), [T.predicted, pred, 'tot'], [T.residual, act - pred, 'res'], [T.actual, act, 'tot']];
  const lo = Math.min(base, pred, act) - 6, hi = Math.max(base, pred, act) + 4;
  const x = v => ((v - lo) / (hi - lo)) * 100;
  let run = base;
  return (
    <div className="wb-wf">
      {steps.map(([name, v, kind], j) => {
        let a, b;
        if (kind === 'tot') { a = lo; b = v; run = v; } else if (kind === 'res') { a = pred; b = act; } else { a = run; b = run + v; run = b; }
        const neg = b < a;
        return (
          <div key={j} className={'wb-wf-row ' + kind}>
            <span className="wb-wf-name">{name}</span>
            <span className="wb-wf-track"><i className={kind === 'tot' ? 'tot' : neg ? 'neg' : 'pos'} style={{ left: x(Math.min(a, b)) + '%', width: Math.max(0.6, Math.abs(x(b) - x(a))) + '%', ...(R_COL[kind] ? { '--c': R_COL[kind] } : {}) }} /></span>
            <span className={'wb-wf-val' + (kind === 'tot' ? '' : neg ? ' neg' : ' pos')}>{kind === 'tot' ? fmt.num(v, 1) : fmt.signed(v, 1)}</span>
          </div>
        );
      })}
    </div>
  );
}

// Траєкторія тривалості життя країни проти середнього у світі (зваженого населенням)
export function Trajectory({ i, lang, T, fmt, height = 200 }) {
  const ref = useRef(null); const W = useWidth(ref, 500); const uid = useUid('wbt');
  const Y = D.panel.years, H = height, m = { l: 34, r: 40, t: 14, b: 26 };
  const ys = Y.map((y, t) => D.panel.le[t][i]); const ws = Y.map(y => D.world[y].wle);
  const all = ys.concat(ws).filter(Number.isFinite);
  const lo = Math.floor(Math.min(...all) - 2), hi = Math.ceil(Math.max(...all) + 2);
  const x = lin(Y[0], Y[Y.length - 1], m.l, W - m.r), y = lin(lo, hi, H - m.b, m.t);
  const path = vs => 'M' + Y.map((yr, t) => vs[t] == null ? null : x(yr).toFixed(1) + ' ' + y(vs[t]).toFixed(1)).filter(Boolean).join('L');
  return (
    <div className="wb-chart" ref={ref} style={{ height: H }}>
      <svg width={W} height={H}>
        <defs><Glow id={uid} W={W} H={H} s1={1.6} s2={5} /></defs>
        {niceTicks(lo, hi, 4).filter(v => y(v) >= m.t - 1 && y(v) <= H - m.b + 1).map(v => <g key={v}><line className="wb-grid" x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} /><text className="wb-tick" x={m.l - 5} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {(() => { let last = -1e9; return Y.map(yr => { const px = x(yr), ok = px - last >= 38 && !(W < 420 && yr % 10); if (ok) last = px; return ok ? <text key={yr} className="wb-tick" x={px} y={H - 8} textAnchor="middle">{yr}</text> : null; }); })()}
        <path d={path(ws)} className="wb-world" />
        <path d={path(ys)} className="wb-traj" filter={`url(#${uid})`} />
        {Y.map((yr, t) => ys[t] != null && <circle key={yr} cx={x(yr)} cy={y(ys[t])} r={3.4} fill={BRAND.ruby} />)}
        <text className="wb-mark-t" x={W - m.r + 4} y={y(ws[ws.length - 1]) + 4} fill="#A8B0BC">{T.worldShort}</text>
      </svg>
    </div>
  );
}
