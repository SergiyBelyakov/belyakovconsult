// Стік: гідрограф обраного року (факт і шість моделей), метрики на роках калібрування і перевірки, похибки піків,
// зміна режиму басейну, супутниковий «витратомір» (площа води Sentinel-1 → витрата).
import { useMemo, useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Scatter } from '../../../oecd-demo/src/charts.jsx';
import { TimeChart, MetricBar } from '../../../flood-demo/src/charts.jsx';
import { D, BRAND, FOCAL, RUNOFF, RCOL, SNOW_C, slice } from '../common.jsx';

const R = D.runoff;

export default function Runoff({ ctx }) {
  const { T, fmt, series, year, setYear } = ctx;
  const t = T.ro;
  const y = year && year >= 2002 && year <= 2025 ? year : FOCAL;
  const [hidden, setHidden] = useState({ clim: true, gr4j: true, gbm: true, google24: true });
  const ch = useMemo(() => {
    if (!series) return null;
    const a = `${y - 1}-11-01`, b = `${y}-07-31`;
    const out = { dates: slice(series, 'q', a, b).dates, q: slice(series, 'q', a, b).v, scf: slice(series, 'scf', a, b).v };
    for (const k of RUNOFF) out[k] = slice(series, 'sims', a, b, k).v;
    out.google24 = slice(series, 'g24', a, b).v; out.geoglows = slice(series, 'gg', a, b).v;
    return out;
  }, [series, y]);
  const pk = [...R.peaksCal, ...R.peaks].find(p => p.year === y);
  const inCal = y <= +D.meta.cal[1].slice(0, 4);
  const yrs = Array.from({ length: 2025 - 2002 }, (_, i) => 2003 + i);
  const toggle = k => setHidden(h => ({ ...h, [k]: !h[k] }));
  const sat = R.sat;
  const satBest = sat ? Object.entries(sat.fits).sort((a, b) => b[1].loyo_nse_log - a[1].loyo_nse_log)[0] : null;
  return (
    <>
      <Panel title={t.hTitle(y)} sub={inCal ? t.hSubCal : t.hSubVal}>
        <div className="sf-years sf-years-row" role="group" aria-label={t.yearPick}>{yrs.map(v => <button key={v} type="button" className={(v === y ? 'on' : '') + (v === FOCAL ? ' focal' : '')} onClick={() => setYear(v)}>{v}</button>)}</div>
        <div className="sf-legend sf-toggles">
          <span style={{ '--c': RCOL.obs }}><i className="line" />{t.obs}</span>
          {[...RUNOFF, 'google24', 'geoglows'].map(k => (
            <button key={k} type="button" className={'sf-tg' + (hidden[k] ? ' off' : '')} style={{ '--c': RCOL[k] }} onClick={() => toggle(k)} aria-pressed={!hidden[k]}><i className="line" />{t.m[k]}</button>
          ))}
          <span style={{ '--c': SNOW_C }}><i />{t.scf}</span>
        </div>
        {ch ? (
          <TimeChart dates={ch.dates} height={330} fmt={fmt} label={t.hTitle(y)} yFmt={v => fmt.int(v)} rFmt={v => fmt.pct(v * 100, 0)}
            yTitle={T.m3s} rTitle={t.scf}
            series={[
              { id: 'scf', label: t.scf, v: ch.scf, color: SNOW_C, kind: 'area', axis: 'right', op: 0.16 },
              ...[...RUNOFF, 'google24', 'geoglows'].map(k => ({ id: k, label: t.m[k], v: ch[k], color: RCOL[k], w: 1.7, hidden: hidden[k], dash: ['clim', 'google24', 'geoglows'].includes(k) ? '4 4' : undefined })),
              { id: 'obs', label: t.obs, v: ch.q, color: RCOL.obs, w: 2.6 },
            ]}
            marks={pk ? [{ date: pk.obs_date, label: t.peakMark }] : []} />
        ) : <p className="oe-note">{T.loading}</p>}
        {pk && (
          <div className="scroll">
            <table className="data-table sf-table" style={{ minWidth: 560 }}>
              <thead><tr>{t.pkCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
              <tbody>
                {RUNOFF.map(k => (
                  <tr key={k} className="plain-row">
                    <td><i className="sf-dot" style={{ background: RCOL[k] }} />{t.m[k]}</td>
                    <td className="num">{fmt.int(pk[k].peak * D.meta.basinKm2 / 86.4)}</td>
                    <td className="num">{fmt.signed(pk[k].err_pct, 0)}%</td>
                    <td className="num">{fmt.signed(pk[k].dt_days, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pk && <p className="sf-note">{t.pkNote(pk, fmt)}</p>}
      </Panel>

      <Panel title={t.rcTitle} sub={t.rcSub}>
        <div className="scroll">
          <table className="data-table sf-table" style={{ minWidth: 620 }}>
            <thead><tr>{t.rcCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>{t.rcRows(fmt).map(rw => <tr key={rw[0]} className="plain-row">{rw.map((c, j) => <td key={j} className={j ? 'num' : ''}>{j === 0 ? <>{c}<small>{rw.note}</small></> : c}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="oe-note">{t.rcNote(fmt)}</p>
      </Panel>

      <Panel title={t.mTitle} sub={t.mSub}>
        <div className="scroll">
          <table className="data-table sf-table" style={{ minWidth: 760 }}>
            <thead><tr>{t.mCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              {RUNOFF.map(k => {
                const m = R.metrics[k], pc = R.peakCal[k], pv = R.peakVal[k];
                return (
                  <tr key={k} className="plain-row">
                    <td><i className="sf-dot" style={{ background: RCOL[k] }} />{t.m[k]}<small>{t.mDesc[k]}</small></td>
                    <td className="num">{fmt.num(m.cal.kge, 2)}<MetricBar value={m.cal.kge} color={RCOL[k]} /></td>
                    <td className="num">{fmt.num(m.val.kge, 2)}<MetricBar value={m.val.kge} color={RCOL[k]} /></td>
                    <td className="num">{fmt.num(m.cal_spring.nse, 2)}</td>
                    <td className="num">{fmt.num(m.val_spring.nse, 2)}</td>
                    <td className="num">{fmt.int(pc.dt_med)} / {fmt.int(pv.dt_med)}</td>
                    <td className="num">{fmt.int(pc.err_med)}% / {fmt.int(pv.err_med)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="oe-note">{t.mNote(fmt)}</p>
      </Panel>

      <div className="sf-side">
        <Panel title={t.dTitle} sub={t.dSub}>
          <div className="scroll">
            <table className="data-table sf-table compact" style={{ minWidth: 0 }}>
              <thead><tr><th>{t.dCols[0]}</th><th className="num">{t.dCols[1]}</th><th className="num">{t.dCols[2]}</th></tr></thead>
              <tbody>{t.dKv(fmt).map(([k, a, b]) => <tr key={k} className="plain-row"><td>{k}</td><td className="num">{a}</td><td className="num">{b}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="oe-note">{t.dNote(fmt)}</p>
        </Panel>
        <Panel title={t.pTitle} sub={t.pSub}>
          <div className="oe-kv">
            {t.pKv(fmt).map(([k, v]) => <span key={k}><em>{k}</em><b>{v}</b></span>)}
          </div>
          <p className="oe-note">{t.pNote(fmt)}</p>
        </Panel>
      </div>

      {sat && satBest && (
        <Panel title={t.sTitle} sub={t.sSub(fmt)}>
          <div className="sf-side">
            <Scatter pts={satBest[1].pts.map((p, i) => ({ id: 'p' + i, x: p[0], y: p[1], lab: String(p[2]), c: p[2] === FOCAL ? BRAND.ruby : BRAND.cyan, r: 4.5 }))}
              xLog yLog xFmt={v => fmt.int(v) + ' ' + T.km2} yFmt={v => fmt.int(v) + ' ' + T.m3s} xTitle={t.sX} yTitle={t.sY} height={330} label={t.sTitle} />
            <div className="oe-kv">
              {Object.entries(sat.fits).map(([k, f]) => (
                <span key={k}><em>{T.wm[k]}</em><b>{fmt.num(f.rho, 2)}</b><small>{t.sFit(f, fmt)}</small></span>
              ))}
            </div>
          </div>
          <p className="oe-note">{t.sNote(fmt, satBest[0], satBest[1])}</p>
        </Panel>
      )}
    </>
  );
}
