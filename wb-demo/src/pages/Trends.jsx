// Динаміка: розподіли тривалості життя 1980-2024, зсув кривої Престона, нерівність між країнами.
import { useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Ridgeline, PrestonShift, Lorenz, Dumbbell } from '../charts2.jsx';
import { D, buzz } from '../common.jsx';

export default function Trends({ ctx }) {
  const { T, fmt, lang, sel, setSel, track } = ctx;
  const [ry, setRy] = useState(2024);
  const F = D.panel.years.length;
  const [yi, setYi] = useState(F - 1);
  const row = D.kde.rows.find(r => r.y === ry), r0 = D.kde.rows[0];
  const P = D.preston;
  return (
    <>
      <div className="grid sm-two wb-trend-top">
        <Panel title={T.ridgeTitle} sub={T.ridgeSub}>
          <Ridgeline active={ry} setActive={y => { setRy(y); }} T={T} fmt={fmt} />
        </Panel>
        <div className="wb-side">
          <div className="wb-kpi glass ruby"><span>{T.ridgeYear(ry)}</span><b>{fmt.num(row.med, 1)}</b><small>{T.ridgeMed}</small></div>
          <div className="wb-kpi glass"><span>{T.ridgeSpread}</span><b>{fmt.num(row.p90 - row.p10, 1)}</b><small>{T.ridgeSpreadS(fmt.num(row.p10, 1), fmt.num(row.p90, 1))}</small></div>
          <div className="wb-kpi glass"><span>{T.ridgeN}</span><b>{row.n}</b><small>{T.ridgeNs}</small></div>
          <p className="wb-note">{T.ridgeNote(fmt.num(r0.p90 - r0.p10, 0), fmt.num(D.kde.rows[D.kde.rows.length - 1].p90 - D.kde.rows[D.kde.rows.length - 1].p10, 0))}</p>
        </div>
      </div>

      <Panel title={T.prestonTitle} sub={T.prestonSub} aside={
        <div className="segmented glass-control wb-years" role="radiogroup" aria-label={T.year}>
          {D.panel.years.map((y, j) => <button type="button" key={y} role="radio" aria-checked={yi === j} className={yi === j ? 'active' : ''} onClick={() => { buzz(); setYi(j); track('preston_year', { y }); }}>{y}</button>)}
        </div>
      }>
        <PrestonShift yearIdx={yi} sel={sel} onPick={i => setSel(i)} lang={lang} T={T} fmt={fmt} height={ctx.narrow ? 330 : 420} />
        <div className="scroll">
          <table className="data-table wb-ptab">
            <thead><tr><th>{T.year}</th>{P.map(p => <th key={p.y}>{p.y}</th>)}</tr></thead>
            <tbody>
              <tr className="plain-row"><td>{T.slope}</td>{P.map(p => <td key={p.y}>{fmt.num(p.b * Math.log(2), 2)}</td>)}</tr>
              <tr className="plain-row"><td>{T.at10k}</td>{P.map(p => <td key={p.y}>{fmt.num(p.at10k, 1)}</td>)}</tr>
              <tr className="plain-row"><td>R²</td>{P.map(p => <td key={p.y}>{fmt.num(p.r2, 2)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className="wb-note">{T.prestonNote}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={T.lorTitle} sub={T.lorSub}>
          <div className="wb-lor-wrap">
            <Lorenz T={T} fmt={fmt} />
            <ul className="wb-gini">
              {P.map(p => <li key={p.y}><span>{p.y}</span><span className="wb-gini-t"><i style={{ width: (p.gini * 100) + '%' }} /></span><b>{fmt.num(p.gini, 3)}</b></li>)}
            </ul>
          </div>
          <p className="wb-note">{T.lorNote}</p>
        </Panel>
        <Panel title={T.dumbTitle} sub={T.dumbSub}>
          <Dumbbell sel={sel} onPick={i => setSel(i)} lang={lang} T={T} fmt={fmt} />
        </Panel>
      </div>
    </>
  );
}
