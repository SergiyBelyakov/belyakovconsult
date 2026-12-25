// Форми допомоги: Санкі «хто → як → гранти чи позики», типи допомоги за роками, частка позик за групами донорів
// і якість даних (частка виплат без розкритого каналу).
import { useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { Sankey, StackCols, Legend, HBars } from '../charts.jsx';
import { D, GROUPS, GROUP_COL, MODS, MOD_COL, INST_COL, BRAND, DON } from '../common.jsx';

const KEYS = ['2022-2025', '2025', '2024', '2023', '2022', '2021'];

export default function Forms({ ctx }) {
  const { T, fmt, lang, period, setPeriod, track, narrow } = ctx;
  const key = KEYS.includes(period) ? period : '2022-2025';
  const [share, setShare] = useState(false);
  const [hidden, setHidden] = useState({});
  const raw = D.sankey[key];
  const gm = {}, mi = {}, gi = {};
  for (const [g, m, inst, v] of raw) {
    gm[g + '>' + m] = (gm[g + '>' + m] || 0) + v;
    mi[m + '>' + inst] = (mi[m + '>' + inst] || 0) + v;
    gi[g] = gi[g] || { g: 0, l: 0 }; gi[g][inst] += v;
  }
  const links = [
    ...Object.entries(gm).map(([k, v]) => { const [s, t] = k.split('>'); return { key: k, s: 'g_' + s, t: 'm_' + t, v }; }),
    ...Object.entries(mi).map(([k, v]) => { const [s, t] = k.split('>'); return { key: k, s: 'm_' + s, t: 'i_' + t, v }; }),
  ];
  const colsDef = [
    GROUPS.map(g => ({ id: 'g_' + g, label: T.grp[g], color: GROUP_COL[g] })),
    ['A', 'C', 'B', 'O'].map(m => ({ id: 'm_' + m, label: T.modS[m], color: m === 'O' ? BRAND.silver : MOD_COL[m] })),
    [{ id: 'i_g', label: T.grants, color: INST_COL.g }, { id: 'i_l', label: T.loans, color: INST_COL.l }],
  ];
  const tot = Object.values(gi).reduce((s, x) => s + x.g + x.l, 0), loansAll = Object.values(gi).reduce((s, x) => s + x.l, 0);
  const M = D.modal;
  const modSeries = MODS.map((m, k) => ({ id: m, label: T.mod[m], color: MOD_COL[m], values: M.v[k] }));
  const kA = M.years.length - 1;
  const ch = D.chan.other;

  return (
    <>
      <div className="oa-ctlbar glass">
        <span className="oa-ctl-l">{T.periodL}</span>
        <Segmented value={key} onChange={p => { setPeriod(p); track('period', { p }); }} label={T.periodL} options={KEYS.map(p => ({ value: p, label: p === '2022-2025' ? T.warPeriodS : p }))} />
      </div>

      <Panel title={T.skTitle(key === '2022-2025' ? T.warPeriod : key)} sub={T.skSub}>
        <Sankey colsDef={colsDef} links={links} height={narrow ? 340 : 400} fmt={fmt} T={T} label={T.skTitle(key)} />
        <div className="oa-mini-stats">
          <div><span>{T.skTotal}</span><b>{fmt.money(tot)}</b></div>
          <div><span>{T.skLoans}</span><b>{fmt.pct((loansAll / tot) * 100, 1)}</b></div>
          <div><span>{T.skBudget}</span><b>{fmt.pct(((Object.entries(gm).filter(([k2]) => k2.endsWith('>A')).reduce((s, [, v]) => s + v, 0)) / tot) * 100, 1)}</b></div>
        </div>
        <p className="oa-note">{T.skNote}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={T.giTitle} sub={T.giSub(key === '2022-2025' ? T.warPeriod : key)}>
          <HBars rows={GROUPS.filter(g => gi[g]).map(g => ({ id: g, label: T.grp[g], value: gi[g].g + gi[g].l, color: GROUP_COL[g], sub: T.loanShare(fmt.pct((gi[g].l / (gi[g].g + gi[g].l)) * 100, 0)), parts: [{ v: gi[g].g, c: INST_COL.g, label: T.grants }, { v: gi[g].l, c: INST_COL.l, label: T.loans }] }))} fmt={v => fmt.money(v)} />
          <div className="oa-legend static"><span style={{ '--c': INST_COL.g }}><i />{T.grants}</span><span style={{ '--c': INST_COL.l }}><i />{T.loans}</span></div>
          <p className="oa-note">{T.giNote}</p>
        </Panel>
        <Panel title={T.dqTitle} sub={T.dqSub}>
          <div className="oa-dq">
            {Object.entries(ch).map(([y, v]) => <div key={y} className="oa-dq-c"><span>{y}</span><b>{fmt.pct(v, 0)}</b><i style={{ '--p': v + '%' }} /></div>)}
          </div>
          <p className="oa-note">{T.dqNote(D.chan.who.map(i => DON[i][lang]).join(', '))}</p>
        </Panel>
      </div>

      <Panel title={T.modTitle} sub={T.modSub(D.meta.base)} aside={
        <Segmented value={share ? 's' : 'a'} onChange={v => setShare(v === 's')} label={T.viewL} options={[{ value: 'a', label: T.abs }, { value: 's', label: T.shares }]} />
      }>
        <Legend items={modSeries.map(s => ({ id: s.id, label: s.label, color: s.color }))} hidden={hidden} onToggle={id => setHidden(h => ({ ...h, [id]: !h[id] }))} />
        <StackCols xs={M.years} series={modSeries} hidden={hidden} share={share} fmt={v => fmt.money(v)} tick={fmt.tick} T={T} height={narrow ? 260 : 320} label={T.modTitle} marks={[{ x: 2022, label: '2022' }]} />
        <p className="oa-note">{T.modNote(fmt.pct((M.v[0][kA] / M.v.reduce((s, r) => s + (r[kA] || 0), 0)) * 100, 0), M.years[kA])}</p>
      </Panel>
    </>
  );
}
