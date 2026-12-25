// Динаміка: гранти й позики за роками, описова статистика трьох періодів, зобов'язання проти виплат,
// частка України у світовій допомозі, допомога на особу і у % ВНД, гуманітарна допомога.
import { useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { StackCols, Lines, Legend } from '../charts.jsx';
import { D, YEARS, WAR, LAST, yi, sumYears, INST_COL, GROUPS, GROUP_COL, BRAND, UKR_COL } from '../common.jsx';

export default function Trends({ ctx }) {
  const { T, fmt, real, setReal, track, narrow } = ctx;
  const U = D.ukr;
  const [hidden, setHidden] = useState({});
  const [grp, setGrp] = useState('ALL');
  const g = real ? U.grants : U.grantsV, l = real ? U.loans : U.loansV, net = real ? U.total : U.cur;
  const series = [{ id: 'g', label: T.grants, color: INST_COL.g, values: g }, { id: 'l', label: T.loansGross, color: INST_COL.l, values: l }];
  const C = grp === 'ALL' ? D.commit : D.commit.grp[grp];
  const cs = sumYears(C.c, WAR), ds = sumYears(C.d, WAR);
  const priceL = real ? T.priceReal(D.meta.base) : T.priceCur;
  const ps = D.pstats;
  const hk = U.hum.reduce((b, v, k) => ((v || 0) > (U.hum[b] || 0) ? k : b), 0);

  return (
    <>
      <div className="oa-ctlbar glass">
        <span className="oa-ctl-l">{T.priceL}</span>
        <Segmented value={real ? 'q' : 'v'} onChange={v => { setReal(v === 'q'); track('price', { v }); }} label={T.priceL} options={[{ value: 'q', label: T.priceRealS(D.meta.base) }, { value: 'v', label: T.priceCurS }]} />
        <span className="oa-ctl-note">{T.priceNote}</span>
      </div>

      <Panel title={T.glTitle} sub={T.glSub(priceL)}>
        <Legend items={[...series.map(s => ({ id: s.id, label: s.label, color: s.color }))]} hidden={hidden} onToggle={id => setHidden(h => ({ ...h, [id]: !h[id] }))} />
        <StackCols xs={YEARS} series={series} hidden={hidden} fmt={v => fmt.money(v)} tick={fmt.tick} T={T} height={narrow ? 260 : 320} label={T.glTitle}
          line={{ label: T.netLine, color: '#F4F6F8', values: net }} marks={[{ x: 2014, label: '2014' }, { x: 2022, label: '2022' }]} />
        <p className="oa-note">{T.glNote}</p>
      </Panel>

      <Panel title={T.psTitle} sub={T.psSub(D.meta.base)}>
        <div className="scroll">
          <table className="data-table oa-stats">
            <thead><tr><th>{T.period}</th><th>{T.psN}</th><th>{T.psMean}</th><th>{T.psMedian}</th><th>{T.psSd}</th><th>{T.psMin}</th><th>{T.psMax}</th><th>{T.psCagr}</th><th>{T.psGrant}</th><th>{T.psHum}</th><th>{T.psSum}</th></tr></thead>
            <tbody>
              {ps.map((p, j) => (
                <tr key={j} className="plain-row">
                  <td><b>{p.a}-{p.b}</b><small>{T.psName[j]}</small></td><td>{p.n}</td><td>{fmt.money(p.mean)}</td><td>{fmt.money(p.median)}</td><td>{fmt.money(p.sd)}</td>
                  <td>{fmt.money(p.min)}</td><td>{fmt.money(p.max)}</td><td>{fmt.signed(p.cagr, 1)}%</td><td>{fmt.pct(p.grant, 0)}</td><td>{fmt.pct(p.hum, 1)}</td><td>{fmt.money(p.sum)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="oa-note">{T.psNote(fmt.times(ps[2].mean / ps[1].mean), fmt.times(ps[1].mean / ps[0].mean))}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={T.cdTitle} sub={T.cdSub(D.meta.base)} aside={
          <select className="oa-select" value={grp} onChange={e => { setGrp(e.target.value); track('commit_grp', { g: e.target.value }); }} aria-label={T.grpL}>
            <option value="ALL">{T.allDonors}</option>
            {GROUPS.map(gg => <option key={gg} value={gg}>{T.grp[gg]}</option>)}
          </select>
        }>
          <Lines xs={YEARS} series={[{ id: 'c', label: T.commitments, color: BRAND.violet, values: C.c, dash: '5 4' }, { id: 'd', label: T.disbursements, color: grp === 'ALL' ? UKR_COL : GROUP_COL[grp], values: C.d, glow: true }]}
            fmt={v => fmt.money(v)} tick={fmt.tick} height={narrow ? 220 : 250} label={T.cdTitle} endLabels />
          <div className="oa-mini-stats">
            <div><span>{T.cdC}</span><b>{fmt.money(cs)}</b></div>
            <div><span>{T.cdD}</span><b>{fmt.money(ds)}</b></div>
            <div><span>{T.cdGap}</span><b className={cs - ds > 0 ? 'neg' : 'pos'}>{fmt.money(cs - ds)}</b></div>
          </div>
          <p className="oa-note">{T.cdNote}</p>
        </Panel>
        <Panel title={T.shTitle} sub={T.shSub}>
          <Lines xs={YEARS} series={[{ id: 's', label: T.shareL, color: UKR_COL, values: U.share, glow: true, dots: true }]} fmt={v => fmt.pct(v, 1)} tick={v => fmt.num(v, 0) + '%'}
            height={narrow ? 220 : 250} label={T.shTitle} band={{ note: t => T.rankNote(U.rank[t]) }} marks={[{ x: 2022, label: T.rank1 }]} />
          <p className="oa-note">{T.shNote(fmt.pct(U.share[yi(2021)], 1), fmt.pct(U.share[yi(LAST)], 1), U.rank[yi(2021)])}</p>
        </Panel>
      </div>

      <div className="grid sm-two">
        <Panel title={T.pcTitle} sub={T.pcSub}>
          <Lines xs={YEARS} series={[{ id: 'pc', label: T.perCap, color: BRAND.cyan, values: U.pc, glow: true }]} fmt={v => fmt.usd(v)} tick={v => fmt.num(v, 0) + ' $'} height={narrow ? 200 : 220} label={T.pcTitle} />
          <p className="oa-note">{T.pcNote(fmt.usd(U.pc[yi(2021)]), fmt.usd(U.pc[yi(LAST)]))}</p>
        </Panel>
        <Panel title={T.gniTitle} sub={T.gniSub}>
          <Lines xs={YEARS} series={[{ id: 'gni', label: T.pctGni, color: BRAND.amber, values: U.gni, glow: true }]} fmt={v => fmt.pct(v, 2)} tick={v => fmt.num(v, 0) + '%'} height={narrow ? 200 : 220} label={T.gniTitle} />
          <p className="oa-note">{T.gniNote(fmt.pct(U.gni[yi(2021)], 1), fmt.pct(U.gni[yi(LAST)], 1))}</p>
        </Panel>
      </div>

      <Panel title={T.humTitle} sub={T.humSub(priceL)}>
        <Lines xs={YEARS} series={[{ id: 'h', label: T.hum, color: BRAND.amber, values: real ? U.hum : U.humV, glow: true }, { id: 'tc', label: T.tc, color: BRAND.cyan, values: real ? U.tc : U.tcV }]}
          fmt={v => fmt.money(v)} tick={fmt.tick} height={narrow ? 220 : 250} label={T.humTitle} endLabels />
        <p className="oa-note">{T.humNote(YEARS[hk], fmt.money(U.hum[hk]), LAST, fmt.money(U.hum[yi(LAST)]))}</p>
      </Panel>
    </>
  );
}
