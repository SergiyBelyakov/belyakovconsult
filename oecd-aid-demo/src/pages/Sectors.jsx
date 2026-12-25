// Сектори: деревоподібна карта цільових призначень, родини секторів за роками, донори × сектори з кластерами
// (відстань Геллінгера, метод Варда) і призначення, важливі для громад і бізнесу.
import { useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { Treemap, StackCols, Legend, Heat } from '../charts.jsx';
import { D, SEC, secCol, FAMS, FAM_COL, famSeries, DON, DIX, DK_NAMES, seq, BRAND, sum } from '../common.jsx';

const KEYS = ['2022-2025', '2025', '2024', '2023', '2022', '2021'];
const DK_COL = [BRAND.cobalt, BRAND.teal, BRAND.amber, BRAND.violet, BRAND.magenta, BRAND.cyan];

function Spark({ values, color = BRAND.cyan }) {
  const w = 120, h = 30, mx = Math.max(1e-9, ...values.map(v => v || 0));
  const pts = values.map((v, k) => `${((k / (values.length - 1)) * w).toFixed(1)},${(h - 2 - ((v || 0) / mx) * (h - 4)).toFixed(1)}`).join(' ');
  return <svg className="oa-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" /></svg>;
}

export default function Sectors({ ctx }) {
  const { T, fmt, lang, period, setPeriod, openDonor, track, narrow } = ctx;
  const key = KEYS.includes(period) ? period : '2022-2025';
  const [share, setShare] = useState(false);
  const [hidden, setHidden] = useState({});
  const L = lang === 'uk' ? 0 : 1;
  const secName = id => SEC.find(g => g.id === id)[lang];
  const groups = D.tree[key].map(b => ({
    id: b.g, label: secName(b.g), color: secCol(b.g), value: sum(b.items.map(it => it[1])),
    items: b.items.map(([code, v]) => ({ id: code, label: code === '_' ? T.otherPurp : D.purposes[code][L], value: v })),
  }));
  const total = sum(groups.map(g => g.value));
  const fam = famSeries();
  const famItems = FAMS.map((f, k) => ({ id: f, label: T.fam[f], color: FAM_COL[f], values: fam[k] }));
  const S = D.dsec;
  const rows = S.order.map(i => ({ id: DON[S.donors[i]].id, label: DON[S.donors[i]][lang], sub: fmt.money(S.total[i]), cl: S.cl[i], i }));
  const bands = []; rows.forEach((r, k) => { if (k === 0 || rows[k - 1].cl !== r.cl) bands.push({ from: k, label: DK_NAMES[lang][r.cl], color: DK_COL[r.cl] }); });
  const sy = D.sectors.years, k14 = sy.indexOf(2014), kW = [2022, 2023, 2024, 2025].map(y => sy.indexOf(y)), k21 = sy.indexOf(2021);

  return (
    <>
      <div className="oa-ctlbar glass">
        <span className="oa-ctl-l">{T.periodL}</span>
        <Segmented value={key} onChange={p => { setPeriod(p); track('period', { p }); }} label={T.periodL} options={KEYS.map(p => ({ value: p, label: p === '2022-2025' ? T.warPeriodS : p }))} />
      </div>

      <Panel title={T.tmTitle(key === '2022-2025' ? T.warPeriod : key)} sub={T.tmSub(fmt.money(total))}>
        <Treemap groups={groups} total={total} fmt={fmt} T={T} height={narrow ? 460 : 470} label={T.tmTitle(key)} />
        <div className="oa-legend static">{FAMS.map(f => <span key={f} style={{ '--c': FAM_COL[f] }}><i />{T.fam[f]}</span>)}</div>
        <p className="oa-note">{T.tmNote}</p>
      </Panel>

      <Panel title={T.famTitle} sub={T.famSub(D.meta.base)} aside={
        <Segmented value={share ? 's' : 'a'} onChange={v => setShare(v === 's')} label={T.viewL} options={[{ value: 'a', label: T.abs }, { value: 's', label: T.shares }]} />
      }>
        <Legend items={famItems.map(s => ({ id: s.id, label: s.label, color: s.color }))} hidden={hidden} onToggle={id => setHidden(h => ({ ...h, [id]: !h[id] }))} />
        <StackCols xs={sy} series={famItems} hidden={hidden} share={share} fmt={v => fmt.money(v)} tick={fmt.tick} T={T} height={narrow ? 260 : 320} label={T.famTitle} marks={[{ x: 2022, label: '2022' }]} />
        <p className="oa-note">{T.famNote}</p>
      </Panel>

      <Panel title={T.hmTitle} sub={T.hmSub(S.donors.length, S.k)}>
        <div className="scroll">
          <Heat rows={rows} cols={SEC.map(g => ({ id: g.id, label: g[lang], short: T.secShort[g.id], color: secCol(g.id) }))} cell={(k, j) => S.share[rows[k].i][j]}
            fmtCell={v => fmt.num(v * 100, 0)} colorOf={v => (v < 0.005 ? 'rgba(255,255,255,.025)' : seq(Math.sqrt(v), BRAND.cyan))} bands={bands}
            onRow={id => openDonor(DIX[id])} />
        </div>
        <p className="oa-note">{T.hmNote}</p>
      </Panel>

      <Panel title={T.fcTitle} sub={T.fcSub(D.meta.base)}>
        <div className="scroll">
          <table className="data-table oa-focus">
            <thead><tr><th>{T.fcPurpose}</th><th>2021</th><th>{T.warPeriod}</th><th>{T.fcTrend(sy[k14], sy[sy.length - 1])}</th></tr></thead>
            <tbody>
              {D.focus.map(f => {
                const w = sum(kW.map(k => f.v[k]));
                return (
                  <tr key={f.code} className="plain-row">
                    <td><b>{D.purposes[f.code][L]}</b><small>{T.code} {f.code}</small></td>
                    <td>{fmt.money(f.v[k21] || 0)}</td><td>{fmt.money(w)}</td><td><Spark values={f.v.slice(k14)} color={secCol(gOf(f.code))} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="oa-note">{T.fcNote}</p>
      </Panel>
    </>
  );
}

// перші три цифри коду → група сектору (для кольору мініграфіків)
const SECMAP = {
  gbs: ['510'], gov: ['151'], peace: ['152'], hum: ['720', '730', '740'], energy: ['231', '232', '233', '234', '235', '236'], transport: ['210', '220'],
  econ: ['240', '250', '311', '312', '313', '321', '322', '323', '331', '332'], edu: ['111', '112', '113', '114'], health: ['121', '122', '123', '130'],
  social: ['160'], water: ['140'], multi: ['410', '430'], other: ['520', '530', '600', '910', '930', '998'],
};
const gOf = code => Object.keys(SECMAP).find(g => SECMAP[g].includes(code.slice(0, 3))) || 'other';
