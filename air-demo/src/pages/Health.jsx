// Хто дихає NO₂: середнє, зважене на населення, частки населення за смугами NO₂ у кожній країні, NO₂ за щільністю
// населення, доріг і промислових земель.
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Bars } from '../../../oecd-demo/src/charts.jsx';
import { D, C3, cName, no2Color, NO2C, ramp } from '../common.jsx';
import { CCOL } from './Overview.jsx';

const BAND_C = D.bands.slice(0, -1).map((a, j, arr) => ramp(NO2C, (j + 0.5) / arr.length));

export default function Health({ ctx }) {
  const { T, fmt, lang } = ctx;
  const t = T.hl;
  const kp = t.kpis(fmt);
  const bandLab = j => { const a = D.bands[j], b = D.bands[j + 1]; return b == null ? `${fmt.int(a)}+` : `${fmt.int(a)}-${fmt.int(b)}`; };
  const rowsExpo = D.expo.filter(e => e.a3 !== 'ALL').map(e => ({ ...e, c: D.countries.find(c => c.a3 === e.a3) })).sort((a, b) => b.c.no2Pop - a.c.no2Pop);
  const all = D.expo.find(e => e.a3 === 'ALL');
  const binRows = (arr, lab) => arr.map((b, j) => ({ id: 'b' + j, label: lab(b), tag: t.cellsN(b.n, fmt), v: b.no2, c: no2Color(b.no2), text: fmt.num(b.no2, 1) }));
  const popLab = b => (b.b == null ? `${fmt.int(b.a)}+` : `${fmt.int(b.a)}-${fmt.int(b.b)}`);
  const roadLab = b => (b.b == null ? `${fmt.num(b.a, 2)}+` : `${fmt.num(b.a, 2)}-${fmt.num(b.b, 2)}`);
  const indLab = b => (b.b == null ? `${fmt.num(b.a, 1)}%+` : `${fmt.num(b.a, 1)}-${fmt.num(b.b, 1)}%`);
  return (
    <>
      <div className="aq-kpis">
        {kp.map((k, j) => <div key={j} className={'aq-kpi glass' + (j === 0 ? ' hot' : '')}><em>{k[0]}</em><b>{k[1]}</b><p>{k[2]}</p></div>)}
      </div>
      <Panel title={t.sTitle} sub={t.sSub}>
        <div className="oe-legend">{BAND_C.map((c, j) => <span key={j} style={{ '--c': c }}><i />{bandLab(j)} {T.unitShort}</span>)}</div>
        <div className="aq-stack" role="list" aria-label={t.sTitle}>
          {[...rowsExpo, { ...all, a3: 'ALL' }].map(e => (
            <div key={e.a3} role="listitem">
              <b>{e.a3 === 'ALL' ? t.all : cName(e.a3, lang)}</b>
              <i>{e.shares.map((s, j) => s > 0 && <em key={j} style={{ width: s * 100 + '%', background: BAND_C[j] }} title={`${bandLab(j)}: ${fmt.pct(s * 100, 1)}`} />)}</i>
              <small>{fmt.pct(((e.shares[3] || 0) + (e.shares[4] || 0)) * 100, 0)}</small>
            </div>
          ))}
        </div>
        <p className="oe-note">{t.sNote(fmt)}</p>
      </Panel>
      <Panel title={t.cTitle} sub={t.cSub}>
        <div className="scroll">
          <table className="data-table aq-table" style={{ minWidth: 600 }}>
            <thead><tr>{t.cCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              {rowsExpo.map(e => (
                <tr key={e.a3} className="plain-row">
                  <td><i className="aq-dot" style={{ background: CCOL[e.a3] }} />{cName(e.a3, lang)}</td>
                  <td className="num">{fmt.num(e.c.pop / 1e6, 1)}</td>
                  <td className="num" style={{ color: no2Color(e.c.no2Pop) }}>{fmt.num(e.c.no2Pop, 1)}</td>
                  <td className="num">{fmt.num(e.c.no2, 1)}</td>
                  <td className="num">{fmt.signed((e.c.no2Pop / e.c.no2 - 1) * 100, 0)}%</td>
                  <td className="num">{fmt.pct(e.top10 * 100, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid sm-two">
        <Panel title={t.pTitle} sub={t.pSub}>
          <Bars rows={binRows(D.desc.byPopd, popLab)} fmt={v => fmt.num(v, 1)} label={t.pTitle} valueW={52} />
        </Panel>
        <Panel title={t.rTitle} sub={t.rSub}>
          <Bars rows={binRows(D.desc.byRoads, roadLab)} fmt={v => fmt.num(v, 1)} label={t.rTitle} valueW={52} />
        </Panel>
      </div>
      <Panel title={t.iTitle} sub={t.iSub}>
        <Bars rows={binRows(D.desc.byInd, indLab)} fmt={v => fmt.num(v, 1)} label={t.iTitle} valueW={52} />
        <p className="oe-note">{t.iNote(fmt)}</p>
      </Panel>
      <div className="oe-callout"><strong>{t.limTitle}</strong><p>{t.limText}</p></div>
    </>
  );
}

export { C3 };
