// Профіль донора: головні числа за 2022-2025, гранти й позики за роками, частка через міжнародні організації,
// сектори й типи допомоги проти всіх донорів, місце відносно моделі на сторінці «Донори».
import { Panel, Select, Button } from '../../../dashboard/src/ui.jsx';
import { StackCols, Lines, HBars } from '../charts.jsx';
import { D, YEARS, WAR, DON, groupOf, GROUP_COL, INST_COL, SEC, secCol, MODS, MOD_COL, sumYears, sum, BRAND, DK_NAMES } from '../common.jsx';
import { donorMetric } from './Donors.jsx';

export default function Donor({ ctx }) {
  const { T, fmt, lang, sel, setSel, track, narrow } = ctx;
  const order = DON.map((d, i) => [i, sumYears(d.q, WAR)]).filter(x => x[1] > 0.05).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const i = order.includes(sel) ? sel : order[0];
  const d = DON[i], pos = order.indexOf(i);
  const all = sumYears(D.ukr.total, WAR), mine = sumYears(d.q, WAR);
  const gross = sumYears(d.g, WAR) + sumYears(d.l, WAR);
  const country = d.kind === 'country';
  const gni = country ? donorMetric(d, 'gni', WAR) : null, pc = country ? donorMetric(d, 'pc', WAR) : null;
  const odaAll = country ? sumYears(d.odaall, WAR) : 0;
  const ownShare = odaAll > 0 ? (sumYears(d.v, WAR) / odaAll) * 100 : null;
  const pr = D.dprof[i];
  const R = D.reg.rows.find(r => r.i === i);
  const S = D.dsec, si = S.donors.indexOf(i);
  const pick = j => { setSel(j); track('donor', { d: DON[j].id }); };
  const step = k => pick(order[(pos + k + order.length) % order.length]);
  const allSec = D.allSec, allMod = D.allMod, sa = sum(allSec), ma = sum(allMod);

  return (
    <>
      <div className="oa-ctlbar glass">
        <span className="oa-ctl-l">{T.donorL}</span>
        <Select value={String(i)} onChange={v => pick(+v)} label={T.donorL} options={order.map(j => ({ value: String(j), label: DON[j][lang] }))} />
        <Button icon="back" onClick={() => step(-1)} title={T.prev} />
        <Button icon="arrowRight" onClick={() => step(1)} title={T.next} />
        <span className="oa-ctl-note">{T.donorPos(pos + 1, order.length)}</span>
      </div>

      <div className="oa-kpis">
        <div className="oa-kpi glass ruby"><span>{T.dk1}</span><b>{fmt.money(mine)}</b><small>{T.dk1s(fmt.pct((mine / all) * 100, 1), pos + 1)}</small></div>
        <div className="oa-kpi glass"><span>{T.dk2}</span><b>{gross > 0 ? fmt.pct((sumYears(d.g, WAR) / gross) * 100, 0) : '·'}</b><small>{T.dk2s(fmt.money(sumYears(d.l, WAR)))}</small></div>
        {country && <div className="oa-kpi glass"><span>{T.dk3}</span><b>{gni != null ? fmt.pct(gni, gni < 0.1 ? 3 : 2) : '·'}</b><small>{T.dk3s(pc != null ? fmt.usd(pc) : '·')}</small></div>}
        {country && <div className="oa-kpi glass"><span>{T.dk4}</span><b>{ownShare != null ? fmt.pct(ownShare, 1) : '·'}</b><small>{T.dk4s}</small></div>}
        {country && <div className="oa-kpi glass"><span>{T.dk5}</span><b>{fmt.money(sumYears(d.imp, WAR))}</b><small>{T.dk5s}</small></div>}
        {!country && <div className="oa-kpi glass"><span>{T.dk6}</span><b>{fmt.money(sumYears(d.h, WAR))}</b><small>{T.dk6s}</small></div>}
      </div>

      <Panel title={T.dTsTitle(d[lang])} sub={T.dTsSub(D.meta.base)}>
        <StackCols xs={YEARS} series={[{ id: 'g', label: T.grants, color: INST_COL.g, values: d.g }, { id: 'l', label: T.loansGross, color: INST_COL.l, values: d.l }]} fmt={v => fmt.money(v)} tick={fmt.tick} T={T}
          height={narrow ? 240 : 300} label={T.dTsTitle(d[lang])} line={{ label: T.netLine, color: '#F4F6F8', values: d.q }} marks={[{ x: 2022, label: '2022' }]} />
        <div className="oa-legend static"><span style={{ '--c': INST_COL.g }}><i />{T.grants}</span><span style={{ '--c': INST_COL.l }}><i />{T.loansGross}</span><span style={{ '--c': '#F4F6F8' }}><i />{T.netLine}</span></div>
      </Panel>

      <div className="grid sm-two">
        <Panel title={T.dSecTitle} sub={T.dSecSub}>
          {pr ? <HBars rows={SEC.map((g, j) => ({ id: g.id, label: g[lang], value: (pr.sec[j] / (sum(pr.sec) || 1)) * 100, color: secCol(g.id), sub: T.allShare(fmt.pct((allSec[j] / sa) * 100, 0)) })).filter(r => r.value >= 0.5 || (allSec[SEC.findIndex(g => g.id === r.id)] / sa) * 100 >= 3).sort((a, b) => b.value - a.value)} fmt={v => fmt.pct(v, v < 10 ? 1 : 0)} max={100} />
            : <p className="oa-note">{T.noCrs}</p>}
          {si >= 0 && <p className="oa-note">{T.dCluster(DK_NAMES[lang][S.cl[si]])}</p>}
        </Panel>
        <div className="oa-side">
          <Panel title={T.dModTitle} sub={T.dModSub}>
            {pr ? <HBars rows={MODS.map((m, j) => ({ id: m, label: T.mod[m], value: (pr.mod[j] / (sum(pr.mod) || 1)) * 100, color: MOD_COL[m], sub: T.allShare(fmt.pct((allMod[j] / ma) * 100, 0)) })).filter(r => r.value >= 0.5).sort((a, b) => b.value - a.value)} fmt={v => fmt.pct(v, v < 10 ? 1 : 0)} max={100} />
              : <p className="oa-note">{T.noCrs}</p>}
          </Panel>
          {country && (
            <Panel title={T.dImpTitle} sub={T.dImpSub}>
              <Lines xs={YEARS.filter(y => y >= 2010)} series={[{ id: 'b', label: T.bilateral, color: GROUP_COL[groupOf(d)], values: d.q.slice(YEARS.indexOf(2010)), glow: true }, { id: 'imp', label: T.imputed, color: BRAND.violet, values: d.imp.slice(YEARS.indexOf(2010)), dash: '5 4' }]}
                fmt={v => fmt.money(v)} tick={fmt.tick} height={200} label={T.dImpTitle} endLabels />
            </Panel>
          )}
        </div>
      </div>

      {R && (
        <Panel title={T.dRegTitle} sub={T.dRegSub}>
          <div className="oa-mini-stats">
            <div><span>{T.regY}</span><b>{fmt.pct(R.tot, 3)}</b></div>
            <div><span>{T.regFit}</span><b>{fmt.pct(R.fit, 3)}</b></div>
            <div><span>{T.dRatio}</span><b className={R.tot >= R.fit ? 'pos' : 'neg'}>{fmt.times(R.tot >= R.fit ? R.tot / R.fit : R.fit / R.tot)}</b><small>{R.tot >= R.fit ? T.above : T.below}</small></div>
          </div>
          <p className="oa-note">{T.dRegNote}</p>
        </Panel>
      )}
    </>
  );
}
