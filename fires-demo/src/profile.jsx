// Профіль країни (або світу): роки, сезон, тренд, рекорди, статичні джерела, VIIRS. Малі графіки на SVG.
import { useRef } from 'react';
import { useWidth } from '../../oecd-demo/src/charts.jsx';
import { D, C, YEARS, VYEARS, NY, cName, rName, sum, argmax, BRAND, MONTH_C, UA_I } from './common.jsx';

export function Spark({ values, years, hi, color = BRAND.ruby, height = 64, label }) {
  const ref = useRef(null); const W = useWidth(ref, 300);
  const max = Math.max(1, ...values), n = values.length;
  const X = i => 4 + (i / Math.max(1, n - 1)) * (W - 8), Y = v => height - 14 - (v / max) * (height - 22);
  const d = values.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const area = d + `L${X(n - 1).toFixed(1)} ${height - 14}L${X(0).toFixed(1)} ${height - 14}Z`;
  return (
    <div ref={ref} className="oe-chart" role="img" aria-label={label}>
      <svg width={W} height={height}>
        <path d={area} fill={color} fillOpacity=".14" />
        <path d={d} fill="none" stroke={color} strokeWidth="1.8" />
        {hi != null && <circle cx={X(hi)} cy={Y(values[hi])} r="3.5" fill="#fff" stroke={color} strokeWidth="1.5" />}
        <text x={X(0)} y={height - 2} className="oe-tick">{years[0]}</text>
        <text x={X(n - 1)} y={height - 2} className="oe-tick" textAnchor="end">{years[n - 1]}</text>
        {hi != null && <text x={Math.min(W - 30, Math.max(30, X(hi)))} y={Math.max(10, Y(values[hi]) - 6)} className="oe-tick" textAnchor="middle" style={{ fill: '#fff', fontWeight: 700 }}>{years[hi]}</text>}
      </svg>
    </div>
  );
}

export function MonthBars({ values, T, height = 70, label }) {
  const ref = useRef(null); const W = useWidth(ref, 300);
  const max = Math.max(1, ...values), bw = W / 12;
  return (
    <div ref={ref} className="oe-chart" role="img" aria-label={label}>
      <svg width={W} height={height}>
        {values.map((v, m) => {
          const h = (v / max) * (height - 16);
          return <g key={m}><rect x={m * bw + 1.5} y={height - 14 - h} width={bw - 3} height={Math.max(0.5, h)} rx="1.5" fill={MONTH_C[m]} fillOpacity=".85" />
            <text x={m * bw + bw / 2} y={height - 2} className="oe-tick" textAnchor="middle">{T.monthsShort[m]}</text></g>;
        })}
      </svg>
    </div>
  );
}

export function Profile({ sel, setSel, T, fmt, lang, go }) {
  const t = T.prof;
  const c = sel != null ? C[sel] : null;
  const n = c ? c.n : D.global.n;
  const clim = c ? c.clim : D.global.clim;
  const tot = sum(n), hi = argmax(n);
  const peak = argmax(clim);
  const quick = [C.findIndex(x => x.id === 'UKR'), 0, 1, 2, 3, 4].filter((v, k, a) => v >= 0 && a.indexOf(v) === k);
  const tr = c ? c.tr : D.global.tr;
  const v = c ? c.v : D.global.v;
  return (
    <div className="fw-prof">
      <div className="fw-pick">
        <button type="button" className={sel == null ? 'on' : ''} onClick={() => setSel(null)}>{t.world}</button>
        {quick.map(i => <button key={i} type="button" className={sel === i ? 'on' : ''} onClick={() => setSel(i)}>{cName(i, lang)}</button>)}
      </div>
      <h3>{c ? cName(sel, lang) : t.world}<small>{c ? t.sub(c.rank, C.length, rName(c.reg, lang)) : t.worldSub}</small></h3>
      <div className="oe-kv">
        <span><em>{t.perYear}</em><b>{fmt.big(tot / NY)}</b><small>{t.perYearSub(YEARS[0], YEARS[NY - 1])}</small></span>
        <span><em>{t.record}</em><b>{YEARS[hi]}</b><small>{t.recordSub(fmt.big(n[hi]))}</small></span>
        <span><em>{t.trend}</em><b className={tr && tr.s != null ? (tr.s > 0 ? 'neg' : 'pos') : ''}>{tr && tr.s != null ? fmt.signed(tr.s, 1) + '%' : '·'}</b><small>{tr && tr.s != null ? t.trendSub(tr.q ?? tr.p, fmt, tr.q != null) : t.trendNa}</small></span>
        <span><em>{t.peak}</em><b>{T.months[peak]}</b><small>{t.peakSub(fmt.pct((100 * clim[peak]) / (sum(clim) || 1)))}</small></span>
        {c && <span><em>{t.dens}</em><b>{fmt.num(c.dens, c.dens < 10 ? 1 : 0)}</b><small>{t.densSub}</small></span>}
        <span><em>{t.viirs}</em><b>{fmt.big(v[v.length - 1])}</b><small>{t.viirsSub(VYEARS[VYEARS.length - 1], fmt.num(v[v.length - 1] / Math.max(1, n[NY - 1]), 1))}</small></span>
      </div>
      <Spark values={n} years={YEARS} hi={hi} label={t.sparkLabel} />
      <MonthBars values={clim} T={T} label={t.monthsLabel} />
      {c && c.st2 > 0 && <p className="oe-note">{t.static(fmt.big(c.st2), fmt.pct((100 * c.st2) / (c.st2 + tot), 1))}</p>}
      {c && c.anom > 0 && <p className="oe-note">{t.anom(c.anom)} <button type="button" className="fw-link" onClick={() => go('anomalies')}>{t.anomGo}</button></p>}
      {c && sel === UA_I && <div className="fw-note-ua">{t.uaNote}</div>}
    </div>
  );
}
