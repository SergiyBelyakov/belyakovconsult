// Сніг: частка снігового покриву MODIS, модель CemaNeige і висота снігу на станціях за обрану зиму; перевірка MODIS за
// станціями; сніг зими і весняний пік стоку за 25 років.
import { useMemo } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Scatter } from '../../../oecd-demo/src/charts.jsx';
import { TimeChart } from '../../../flood-demo/src/charts.jsx';
import { D, BRAND, FOCAL, SNOW_C, slice } from '../common.jsx';

const ROWS = ['terra40', 'terra10', 'aqua40', 'aqua10', 'comb40', 'comb10'];

export default function Snow({ ctx }) {
  const { T, fmt, series, year, setYear } = ctx;
  const t = T.sn;
  const y = year && year >= 2001 && year <= 2025 ? year : FOCAL;
  const yr = D.snow.years.find(r => r.y === y);
  const ch = useMemo(() => {
    if (!series) return null;
    const a = `${y - 1}-11-01`, b = `${y}-05-31`;
    const sl = (k, sub) => slice(series, k, a, b, sub);
    return { dates: sl('scf').dates, scf: sl('scf').v, scfm: sl('scfm').v, snow: sl('snow').v, q: sl('q').v };
  }, [series, y]);
  const marks = [];
  if (yr?.melt) marks.push({ date: yr.melt, label: t.mMelt });
  if (yr?.qmaxDate) marks.push({ date: yr.qmaxDate, label: t.mPeak, dy: 14 });
  const valid = [...ROWS.map(k => [k, D.snow.valid[k]]), ...['gf40', 'gf10'].filter(k => D.snow.validGf[k]).map(k => [k, D.snow.validGf[k]])];
  const best = ROWS.reduce((b, k) => (D.snow.valid[k].acc > D.snow.valid[b].acc ? k : b), ROWS[0]);
  const pts = D.snow.years.map(r => ({ id: String(r.y), x: r.snowMax, y: r.qmax, lab: String(r.y), c: r.y >= 2014 ? BRAND.amber : BRAND.cyan }));
  const corrRows = ['snowMax', 'sweMax', 'snowDays', 'modisDays'].map(k => ({ k, ...D.snow.corr[k] })).sort((a, b) => b.rho_max - a.rho_max);
  return (
    <>
      <Panel title={t.wTitle(y)} sub={t.wSub}>
        <div className="sf-years sf-years-row" role="group" aria-label={t.yearPick}>{D.snow.years.map(r => <button key={r.y} type="button" className={(r.y === y ? 'on' : '') + (r.y === FOCAL ? ' focal' : '')} onClick={() => setYear(r.y)}>{r.y}</button>)}</div>
        {ch ? (
          <TimeChart dates={ch.dates} height={300} fmt={fmt} label={t.wTitle(y)}
            yFmt={v => fmt.int(v)} rFmt={v => fmt.pct(v * 100, 0)} yTitle={t.axSnow} rTitle={t.axShare}
            series={[
              { id: 'scf', label: t.sScf, v: ch.scf, color: SNOW_C, kind: 'area', axis: 'right', op: 0.14 },
              { id: 'scfl', label: t.sScf, v: ch.scf, color: SNOW_C, axis: 'right', w: 1.2, op: 0.7, noTip: true },
              { id: 'scfm', label: t.sScfm, v: ch.scfm, color: BRAND.emerald, axis: 'right', w: 1.6, dash: '5 4' },
              { id: 'snow', label: t.sSnow, v: ch.snow, color: BRAND.cyan, w: 2 },
            ]}
            marks={marks} />
        ) : <p className="oe-note">{T.loading}</p>}
        <div className="sf-legend">
          <span style={{ '--c': SNOW_C }}><i />{t.sScf}</span>
          <span style={{ '--c': BRAND.emerald }}><i className="line" />{t.sScfm}</span>
          <span style={{ '--c': BRAND.cyan }}><i className="line" />{t.sSnow}</span>
        </div>
        {yr && <p className="sf-note">{t.wNote(yr, fmt)}</p>}
      </Panel>

      <Panel title={t.vTitle} sub={t.vSub(fmt)}>
        <div className="scroll">
          <table className="data-table sf-table" style={{ minWidth: 640 }}>
            <thead><tr>{t.vCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              {valid.map(([k, v]) => (
                <tr key={k} className={'plain-row' + (k === best ? ' on' : '')}>
                  <td>{t.vRow[k]}</td>
                  <td className="num">{fmt.pct(v.clear_share * 100, 0)}</td>
                  <td className="num">{fmt.pct(v.acc * 100, 1)}</td>
                  <td className="num">{fmt.pct(v.omission * 100, 1)}</td>
                  <td className="num">{fmt.pct(v.commission * 100, 1)}</td>
                  <td className="num">{fmt.pct(v.omission_thin * 100, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="oe-note">{t.vNote(fmt)}</p>
      </Panel>

      <div className="sf-side">
        <Panel title={t.cTitle} sub={t.cSub}>
          <Scatter pts={pts} picked={String(y)} onPick={id => setYear(+id)} xFmt={v => fmt.int(v) + ' ' + T.cm} yFmt={v => fmt.int(v) + ' ' + T.m3s} xTitle={t.cX} yTitle={t.cY} height={340} label={t.cTitle}
            labelIds={D.snow.years.filter(r => r.qmax >= 900 || r.y === y).map(r => String(r.y))}
            tipRows={p => [{ label: t.cX, value: fmt.int(p.x) + ' ' + T.cm }, { label: t.cY, value: fmt.int(p.y) + ' ' + T.m3s }]} />
          <div className="sf-legend">
            <span style={{ '--c': BRAND.cyan }}><i className="dot" />{t.cOld}</span>
            <span style={{ '--c': BRAND.amber }}><i className="dot" />{t.cNew}</span>
          </div>
        </Panel>
        <Panel title={t.rTitle} sub={t.rSub}>
          <div className="sf-stack" role="list">
            {corrRows.map(r => (
              <div key={r.k} role="listitem">
                <b>{t.pred[r.k]}</b>
                <i><em style={{ width: Math.max(0, r.rho_max) * 100 + '%', background: r.p_max < 0.05 ? BRAND.ruby : BRAND.slate }} /></i>
                <small>{fmt.num(r.rho_max, 2)}</small>
              </div>
            ))}
          </div>
          <p className="oe-note">{t.rNote(fmt, corrRows)}</p>
        </Panel>
      </div>

      <Panel title={t.mTitle} sub={t.mSub}>
        <div className="oe-kv">
          {t.mKv(fmt).map(([k, v, n]) => <span key={k}><em>{k}</em><b>{v}</b>{n && <small>{n}</small>}</span>)}
        </div>
        <p className="oe-note">{t.mNote(fmt)}</p>
      </Panel>
    </>
  );
}
