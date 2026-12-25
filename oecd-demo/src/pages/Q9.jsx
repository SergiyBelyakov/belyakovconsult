// Q9. Хто залежить від імпорту і хто нагодує світ у 2035 році: самозабезпечення, місця експортерів, імпортери, профілі торгівлі.
import { useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { D, BRAND, EU27, CL_C, cName, diverge, yi } from '../common.jsx';
import { Bars, Scatter } from '../charts.jsx';
import { Answer, Bump } from '../charts2.jsx';
import { WorldMap, MapScale } from '../worldmap.jsx';
import { answers } from '../answers.js';

const mapId = id => (EU27.has(id) ? 'EU' : id);
export default function Q9({ ctx }) {
  const { T, fmt, lang, ent, setEnt, track } = ctx;
  const t = T.q9, A = answers(T, fmt, lang).q9, Q = D.q9;
  const [yr, setYr] = useState('2035');
  const [k, setK] = useState(String(Q.prof.k));
  const j = yi(+yr), j25 = yi(2025), j35 = yi(2035);
  const R = Q.rows;
  const colorOf = id => (R[id] ? diverge(Math.max(-1, Math.min(1, Math.log((R[id].ssr[j] || 1) / 100) / Math.log(2.5)))) : null);
  const tipRows = id => [{ label: t.ssr, value: fmt.num(R[id].ssr[j], 0) + '%' }, { label: t.net, value: fmt.signed(R[id].net[j], 1) + ' ' + T.mt }, { label: t.exp, value: fmt.num(R[id].ex[j], 1) + ' ' + T.mt }];
  const bumpIds = [...new Set([...Object.keys(Q.bump['2035']).filter(e => Q.bump['2035'][e] <= 10), 'UKR'])];
  const imp = Q.ent.filter(e => R[e].net[j35] < -5).map(e => ({ id: e, label: cName(e, lang), m1: R[e].net[j25], m2: R[e].net[j35], c1: BRAND.silver, c2: BRAND.coral, d: R[e].net[j35] - R[e].net[j25] }))
    .sort((a, b) => a.m2 - b.m2).map(x => ({ ...x, text: fmt.signed(x.m2, 1) + ' ' + T.mt }));
  const lab = Q.prof.lab[k], cent = Q.prof.cent[k];
  const pts = Q.ent.map(e => ({ id: e, x: Q.prof.pc[e][0], y: Q.prof.pc[e][1], lab: cName(e, lang), c: CL_C[lab[e]] }));
  const sel = ent;
  return (
    <>
      <Answer q={t.q} big={A.big} text={A.text} chips={t.chips} />

      <Panel title={t.mapTitle} sub={t.mapSub} aside={<Segmented value={yr} onChange={v => { setYr(v); track('q9_year', { v }); }} label={T.year} options={['2025', '2035'].map(y => ({ value: y, label: y }))} />}>
        <WorldMap colorOf={colorOf} sel={sel} onPick={id => { setEnt(id); track('map_pick', { e: id }); }} tipRows={tipRows} lang={lang} T={T} label={t.mapTitle} mapId={mapId} />
        <MapScale grad={[diverge(-1), diverge(0), diverge(1)]} lo={t.importer} mid="100%" hi={t.exporter} T={T} />
        {R[sel] && <div className="oe-mapsel"><b>{cName(sel, lang)}</b> · {t.ssr}: {fmt.num(R[sel].ssr[j25], 0)}% → {fmt.num(R[sel].ssr[j35], 0)}% · {t.net}: {fmt.signed(R[sel].net[j25], 1)} → {fmt.signed(R[sel].net[j35], 1)} {T.mt}</div>}
        <p className="oe-note">{t.mapNote}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.bumpTitle} sub={t.bumpSub}>
          <Bump cols={Q.bumpY} ranks={Q.bump} ids={bumpIds} maxRank={10} labelOf={id => cName(id, lang)} colorOf={id => (id === 'UKR' ? BRAND.ruby : id === sel ? BRAND.cyan : BRAND.slate)} picked="UKR" label={t.bumpTitle} future={2025} />
          <p className="oe-note">{t.bumpNote(fmt, R.UKR.ex[j35], (100 * R.UKR.ex[j35]) / Q.wex[j35])}</p>
        </Panel>
        <Panel title={t.impTitle} sub={t.impSub}>
          <Bars rows={imp} fmt={v => fmt.signed(v, 1)} max={0} picked={sel} onPick={setEnt} label={t.impTitle}
            legend={[{ label: '2025', c: BRAND.silver, kind: 'dot' }, { label: t.y2035, c: BRAND.coral, kind: 'dot' }]} />
          <p className="oe-note">{t.impNote(fmt, cName('EGY', lang), R.EGY, j25, j35)}</p>
        </Panel>
      </div>

      <Panel title={t.prTitle} sub={t.prSub} aside={<Segmented value={k} onChange={v => { setK(v); track('q9_k', { v }); }} label="k" options={['2', '3', '4'].map(v => ({ value: v, label: 'k = ' + v }))} />}>
        <Scatter pts={pts} xFmt={v => fmt.num(v, 1)} yFmt={v => fmt.num(v, 1)} xTitle={t.pc1(fmt.num(100 * Q.prof.expl[0], 0))} yTitle={t.pc2(fmt.num(100 * Q.prof.expl[1], 0))} fit={false} picked={sel} onPick={setEnt} height={360} label={t.prTitle}
          labelIds={['UKR', 'USA', 'CHN', 'EU', 'EGY', 'IDN', 'BRA', 'NGA', 'JPN', 'RUS', 'MYS']} tipRows={p => [{ label: t.cluster, value: t.clNames[k][lab[p.id]] }]} />
        <div className="oe-legend inline">{t.clNames[k].map((n, i) => <span key={n} style={{ '--c': CL_C[i] }}><i />{n}</span>)}</div>
        <div className="scroll oe-heatwrap">
          <table className="data-table oe-heat">
            <thead><tr><th />{Q.prof.feat.map(f => <th key={f}>{t.cropShort[f]}</th>)}</tr></thead>
            <tbody>{cent.map((row, i) => (
              <tr key={i} className="plain-row"><td><i className="oe-sw" style={{ background: CL_C[i] }} />{t.clNames[k][i]}</td>
                {row.map((v, q) => <td key={q} style={{ background: diverge(v), color: Math.abs(v) > 0.55 ? '#0B0F16' : undefined }}>{fmt.signed(v, 1)}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
        <p className="oe-note">{t.heatNote(fmt.num(Q.prof.sil[k], 2))}</p>
      </Panel>
      <div className="oe-callout big"><strong>{t.meanTitle}</strong><p>{t.meanText}</p></div>
    </>
  );
}
