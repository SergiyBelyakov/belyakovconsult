// Описова статистика: таблиця всіх показників і розподіл обраного за регіонами.
import { useMemo, useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Beeswarm, Distribution } from '../charts.jsx';
import { D, N, VI, REG_COL, cName, fmtV, median, buzz } from '../common.jsx';

function Spark({ id }) {
  const vs = D.X[id].filter(v => v != null).map(v => (VI[id].log ? Math.log(Math.max(0.05, v)) : v));
  const lo = Math.min(...vs), hi = Math.max(...vs), nb = 14, c = Array(nb).fill(0);
  vs.forEach(v => { c[Math.min(nb - 1, Math.floor(((v - lo) / (hi - lo || 1)) * nb))]++; });
  const mx = Math.max(...c);
  return <span className="wb-spark" aria-hidden="true">{c.map((v, k) => <i key={k} style={{ height: 3 + (v / mx) * 19 + 'px' }} />)}</span>;
}

export default function Stats({ ctx }) {
  const { T, fmt, lang, sel, setSel, statVar, setStatVar, track } = ctx;
  const v = VI[statVar], d = D.desc[statVar];
  const skewed = Math.abs(d.skew) > 1 && Math.abs(d.lskew) < Math.abs(d.skew);
  const [log, setLog] = useState(null);
  const logOn = log == null ? !!v.log : log;
  const [view, setView] = useState('swarm');
  const pick = i => { setSel(i); track('pick', { c: D.countries[i].id, where: 'stats' }); };
  const inc = useMemo(() => [0, 1, 2, 3].map(g => median(D.X[statVar].filter((x, i) => x != null && D.countries[i].inc === g))), [statVar]);
  const yrs = useMemo(() => { const c = {}; D.YR[statVar].forEach(y => { if (y != null) c[2000 + y] = (c[2000 + y] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); }, [statVar]);
  const incMax = Math.max(...inc.filter(Number.isFinite));
  const selV = sel != null ? D.X[statVar][sel] : null;
  return (
    <>
      <Panel title={T.descTitle} sub={T.descSub}>
        <div className="scroll">
          <table className="data-table wb-desc">
            <thead><tr><th>{T.indicator}</th><th>n</th><th>{T.medianShort}</th><th>{T.mean}</th><th>{T.sd}</th><th>{T.min}</th><th>{T.max}</th><th>{T.skew}</th><th>{T.shape}</th></tr></thead>
            <tbody>
              {D.vars.map(x => {
                const s = D.desc[x.id];
                return (
                  <tr key={x.id} className={statVar === x.id ? 'picked' : ''} onClick={() => { buzz(); setStatVar(x.id); setLog(null); track('stat_var', { v: x.id }); }}>
                    <td><b>{T.v[x.id]}</b><small>{lang === 'uk' ? x.uU : x.uE}</small></td>
                    <td><span className="wb-cov" style={{ '--p': (s.n / N) * 100 + '%' }}>{s.n}</span></td>
                    <td>{fmtV(fmt, x.id, s.median)}</td>
                    <td>{fmtV(fmt, x.id, s.mean)}</td>
                    <td>{fmtV(fmt, x.id, s.sd)}</td>
                    <td><span className="wb-mm">{fmtV(fmt, x.id, s.min)}<small>{cName(s.minC, lang)}</small></span></td>
                    <td><span className="wb-mm">{fmtV(fmt, x.id, s.max)}<small>{cName(s.maxC, lang)}</small></span></td>
                    <td className={Math.abs(s.skew) > 1 ? 'wb-skew' : ''}>{fmt.num(s.skew, 2)}</td>
                    <td><Spark id={x.id} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="wb-note">{T.descNote}</p>
      </Panel>

      <Panel title={T.v[statVar]} sub={`${lang === 'uk' ? v.uU : v.uE} · ${v.code} · ${yrs.map(([y, c]) => `${y}: ${c}`).join(', ')}`} aside={
        <div className="wb-ctl">
          <div className="segmented glass-control" role="radiogroup" aria-label={T.view}>
            {[['swarm', T.byRegion], ['hist', T.histogram]].map(([id, l]) => <button type="button" key={id} role="radio" aria-checked={view === id} className={view === id ? 'active' : ''} onClick={() => setView(id)}>{l}</button>)}
          </div>
          <button type="button" className={'wb-tog' + (logOn ? ' on' : '')} onClick={() => { setLog(!logOn); track('log', { v: statVar, on: !logOn }); }}><i />{T.logBtn}</button>
        </div>
      }>
        <div className="wb-chips">
          <span><em>{T.mean}</em><b>{fmtV(fmt, statVar, d.mean)}</b></span>
          <span><em>{T.medianShort}</em><b>{fmtV(fmt, statVar, d.median)}</b></span>
          <span><em>{T.wmean}</em><b>{fmtV(fmt, statVar, d.wmean)}</b></span>
          <span><em>{T.iqr}</em><b>{fmtV(fmt, statVar, d.q1)} … {fmtV(fmt, statVar, d.q3)}</b></span>
          <span><em>{T.cv}</em><b>{fmt.num(d.cv * 100, 0)}%</b></span>
          <span><em>{T.skew}</em><b>{fmt.num(d.skew, 2)}</b></span>
          {selV != null && <span className="sel"><em>{cName(sel, lang)}</em><b>{fmtV(fmt, statVar, selV)}</b></span>}
        </div>
        {view === 'swarm'
          ? <Beeswarm id={statVar} logScale={logOn} sel={sel} onPick={pick} lang={lang} T={T} fmt={fmt} />
          : <Distribution id={statVar} logScale={logOn} sel={sel} T={T} fmt={fmt} height={250} />}
        <p className="wb-note">{skewed ? T.skewNote(fmt.num(d.skew, 1), fmt.num(d.lskew, 1)) : T.symNote}{' '}{T.meanVsW(fmtV(fmt, statVar, d.mean), fmtV(fmt, statVar, d.wmean))}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={T.byIncome} sub={T.byIncomeSub}>
          <div className="wb-hbars">
            {inc.map((x, g) => (
              <div key={g} className="wb-hbar"><span>{T.inc[g]}</span><span className="wb-hbar-t"><i style={{ width: (Number.isFinite(x) ? Math.max(2, (Math.abs(x) / (incMax || 1)) * 100) : 0) + '%' }} /></span><b>{fmtV(fmt, statVar, x)}</b></div>
            ))}
          </div>
        </Panel>
        <Panel title={T.byRegMed} sub={T.byRegMedSub}>
          <div className="wb-hbars">
            {T.regShort.map((r, g) => { const x = median(D.X[statVar].filter((q, i) => q != null && D.countries[i].r === g)); const mx = Math.max(...T.regShort.map((_, h) => median(D.X[statVar].filter((q, i) => q != null && D.countries[i].r === h)) || 0)); return (
              <div key={g} className="wb-hbar"><span>{r}</span><span className="wb-hbar-t"><i style={{ width: (Number.isFinite(x) ? Math.max(2, (Math.abs(x) / (mx || 1)) * 100) : 0) + '%', background: REG_COL[g] }} /></span><b>{fmtV(fmt, statVar, x)}</b></div>
            ); })}
          </div>
        </Panel>
      </div>
    </>
  );
}
