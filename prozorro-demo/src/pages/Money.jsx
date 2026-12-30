// Гроші й залежність: нерівність виручки постачальників (крива Лоренца, Джині), концентрація в замовників (HHI,
// частка головного постачальника), куди йдуть гроші області, ціни за одиницю однорідних товарів, грудень.
import { Panel } from '../../../dashboard/src/ui.jsx';
import { BarList, Lorenz, Hist, QuartileRows, MonthBars } from '../charts.jsx';
import { D, BT_COL, HOME_COL, BRAND, RUBY } from '../common.jsx';

export default function Money({ ctx }) {
  const { T, fmt, openNode, track } = ctx;
  const t = T.mo;
  const C = D.conc, O = D.ov;
  const hEdges = Array.from({ length: (C.hist || []).length }, (_, k) => k * 500);
  return (
    <>
      <div className="sf-kpis">
        {t.kpis(fmt).map((k, j) => <div key={j} className={'sf-kpi glass' + (j === 0 ? ' hot' : '')}><em>{k[0]}</em><b>{k[1]}</b><p>{k[2]}</p></div>)}
      </div>

      <div className="grid sm-two">
        <Panel title={t.lorTitle} sub={t.lorSub(fmt)}>
          <Lorenz pts={C.lorenz} fmt={fmt} label={t.lorTitle} xLab={t.lorX} yLab={t.lorY} />
          <p className="pz-note">{t.lorNote(fmt)}</p>
        </Panel>
        <Panel title={t.homeTitle} sub={t.homeSub}>
          <BarList label={t.homeTitle}
            rows={[...['local', 'kyiv', 'other', 'foreign'].map(h => ({ key: h, label: T.homeNames[h], value: O.homeShareV[h] || 0, valueText: fmt.share(O.homeShareV[h] || 0, 1), color: HOME_COL[h] })),
              { key: 'fop', label: T.fopAll, value: O.fopShareV, valueText: fmt.share(O.fopShareV, 1), color: BRAND.pale },
              { key: 'unk', label: T.homeNames.unknown, value: O.homeShareV.unknown || 0, valueText: fmt.share(O.homeShareV.unknown || 0, 1), color: '#56627A' }]} />
          <p className="pz-note">{t.homeNote(fmt)}</p>
        </Panel>
      </div>

      <Panel title={t.hhiTitle} sub={t.hhiSub(fmt)}>
        <div className="grid sm-two pz-flat">
          <div>
            <Hist h={C.hist || []} edges={hEdges} fmtX={v => fmt.int(v)} label={t.hhiTitle} hotFrom={2500} />
            <p className="pz-note">{t.hhiNote(fmt)}</p>
            <BarList label={t.hhiBt} compact
              rows={(C.byBt || []).sort((a, b) => b.hhi - a.hhi).map(x => ({ key: x.b, label: T.btNames[x.b], value: x.hhi, valueText: fmt.int(x.hhi), sub: t.btSub(fmt, x), color: BT_COL[x.b] }))} />
          </div>
          <div>
            <h4 className="pz-h4">{t.listTitle}</h4>
            <div className="scroll">
              <table className="pz-table">
                <thead><tr>{t.listCols.map(c => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>
                  {(C.list || []).slice(0, 14).map(x => (
                    <tr key={x.b} onClick={() => { openNode(0, x.b); track('conc_open'); }}>
                      <td>{fmt.buyer(x.b)}<small>{T.btNames[x.bt]}</small></td>
                      <td className="num">{fmt.int(x.hhi)}</td>
                      <td className="num">{fmt.share(x.top)}</td>
                      <td className="num">{fmt.int(x.n)}</td>
                      <td className="num">{fmt.uah(x.v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="pz-note">{t.listNote}</p>
          </div>
        </div>
      </Panel>

      {D.units.length > 0 && (
        <Panel title={t.unitTitle} sub={t.unitSub(fmt)}>
          <QuartileRows label={t.unitTitle} fmtV={v => fmt.num(v, 0) + '%'} axisMin={40} axisMax={200} mark={100}
            rows={D.units.map(u => ({ label: t.unitLabel(u), p5: 100 * u.q[0] / u.q[2], q1: 100 * u.q[1] / u.q[2], med: 100, q3: 100 * u.q[3] / u.q[2], p95: 100 * u.q[4] / u.q[2],
              color: BRAND.cyan, valText: fmt.num(u.q[2], u.q[2] < 100 ? 2 : 0) }))} />
          <div className="scroll">
            <table className="pz-table">
              <thead><tr>{t.unitCols.map(c => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {D.units.map(u => (
                  <tr key={u.k}>
                    <td>{t.unitName[u.k] || u.k}<small>{t.unitOf[u.unit] || u.unit}</small></td>
                    <td className="num">{fmt.int(u.n)}</td>
                    <td className="num">{fmt.int(u.buyers)}</td>
                    <td className="num">{fmt.num(u.q[1], 2)} … {fmt.num(u.q[3], 2)}</td>
                    <td className="num">{fmt.num(u.q[2], 2)}</td>
                    <td className="num">{fmt.num(u.ratio, 1)}×</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pz-note">{t.unitNote}</p>
        </Panel>
      )}

      <Panel title={t.decTitle} sub={t.decSub(fmt)}>
        <MonthBars a={O.months.map(m => m.vComp)} b={O.months.map(m => m.v - m.vComp)} labels={T.monthsShort} fmt={fmt}
          aLabel={T.ov.sComp} bLabel={T.ov.sOther} label={t.decTitle} mark={11} aCol={BRAND.cyan} />
        <p className="pz-note">{t.decNote(fmt)}</p>
      </Panel>
    </>
  );
}
