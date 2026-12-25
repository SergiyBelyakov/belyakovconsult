// Q7. Що забрала війна в українського зерна: контрфактичні сценарії, пошук зламу, прогнози ОЕСР різних років, площі.
import { useState } from 'react';
import { Panel, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { D, BRAND, CROP_C, cName } from '../common.jsx';
import { Lines } from '../charts.jsx';
import { Answer } from '../charts2.jsx';
import { answers } from '../answers.js';

const ED_C = { 2021: BRAND.amber, 2022: BRAND.magenta, 2023: BRAND.violet, 2024: BRAND.cobalt, 2025: BRAND.teal, 2026: BRAND.silver };
export default function Q7({ ctx }) {
  const { T, fmt, lang, track } = ctx;
  const t = T.q7, A = answers(T, fmt, lang).q7, Q = D.q7;
  const [crop, setCrop] = useState('total');
  const [ms, setMs] = useState('qp');
  const [sc, setSc] = useState('wheat');
  const [sm, setSm] = useState('ex');
  const ys = Q.years, w0 = ys.indexOf(Q.w0);
  const c = Q.cf[crop][ms];
  const tail = arr => ys.map((_, i) => (i >= w0 - 1 ? (i === w0 - 1 ? c.act[i] : arr[i - w0]) : null));
  const mt = v => fmt.num(v, v < 10 ? 1 : 0) + ' ' + T.mt;
  const series = [
    { id: 'act', label: t.actual, color: BRAND.ruby, v: c.act, w: 3 },
    { id: 'ets', label: t.ets, color: BRAND.cyan, v: tail(c.ets), dash: '5 4', band: { lo: tail(c.lo), hi: tail(c.hi) } },
    { id: 'naive', label: t.naive, color: BRAND.silver, v: tail(c.ets.map(() => c.naive)), dash: '2 4' },
    ...(c.oecd21 ? [{ id: 'oecd', label: t.oecd21, color: BRAND.amber, v: tail(c.oecd21), dots: 3.5, w: 1.5 }] : []),
  ];
  const brk = Q.brk;
  const spy = Q.spy, eds = Object.keys(Q.spag[sc][sm]);
  const actual = Q.spag[sc][sm]['2026'].map((v, i) => (spy[i] <= 2025 ? v : null));
  const spag = [...eds.filter(e => e !== '2026').map(e => ({ id: e, label: t.edition(e), color: ED_C[e], v: Q.spag[sc][sm][e].map((v, i) => (spy[i] >= +e - 1 ? v : null)), dash: '4 3', w: 1.8 })),
    { id: '2026', label: t.edition('2026'), color: ED_C[2026], v: Q.spag[sc][sm]['2026'].map((v, i) => (spy[i] >= 2025 ? v : null)), dash: '4 3', w: 1.8 },
    { id: 'act', label: t.actual, color: BRAND.ruby, v: actual, w: 3 }];
  const ah = ['wheat', 'maize', 'barley', 'sun'].map(k => ({ id: k, label: t.crop[k], color: CROP_C[k], v: Q.ah[k] }));
  const ahTot = ys.map((_, i) => ['wheat', 'maize', 'barley', 'sun'].reduce((a, k) => a + (Q.ah[k][i] || 0), 0));
  const loss = [['oecd', c.lossOecd, BRAND.amber], ['ets', c.lossEts, BRAND.cyan], ['naive', c.lossNaive, BRAND.silver]];
  return (
    <>
      <Answer q={t.q} big={A.big} text={A.text} chips={t.chips} />

      <Panel title={t.cfTitle} sub={t.cfSub} aside={<div className="oe-ctl">
        <Select value={crop} onChange={v => { setCrop(v); track('q7_crop', { v }); }} label={t.cropL} options={['total', 'wheat', 'maize', 'barley', 'sun'].map(k => ({ value: k, label: t.crop[k] }))} />
        <Segmented value={ms} onChange={setMs} label={t.measure} options={[['qp', t.qp], ['ex', t.ex]].map(([value, label]) => ({ value, label }))} />
      </div>}>
        <Lines xs={ys} series={series} height={340} yFmt={mt} marks={[{ x: 2022, label: t.war }]} label={t.cfTitle} />
        <div className="oe-loss">
          {loss.map(([k, v, col]) => <div key={k} style={{ '--c': col }}><em>{t.lossBy[k]}</em><b>{v == null ? '·' : (v >= 0 ? '−' : '+') + mt(Math.abs(v))}</b>{k === 'ets' && <small>{t.band80(mt(c.lossLo), mt(c.lossHi))}</small>}</div>)}
        </div>
        <p className="oe-note">{t.cfNote}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.brTitle} sub={t.brSub}>
          <Lines xs={brk.map(b => b.y)} series={[{ id: 'F', label: 'F', color: BRAND.ruby, v: brk.map(b => b.F), w: 3, dots: 3 }]} height={250} yFmt={v => fmt.num(v, 1)} endLabels={false} marks={[{ x: Q.bmax.y, label: t.max }]} label={t.brTitle}
            tipTitle={y => t.breakAt(y)} />
          <div className="oe-callout"><strong>{t.brHead(Q.bmax.y, fmt.num(Q.bmax.F, 1), fmt.p(Q.bmax.p))}</strong><p>{t.brText}</p></div>
        </Panel>
        <Panel title={t.ahTitle} sub={t.ahSub}>
          <Lines xs={ys} height={250} yFmt={v => fmt.num(v, 1) + ' ' + T.mha} marks={[{ x: 2022, label: t.war }]} label={t.ahTitle} series={[...ah, { id: 'tot', label: t.total, color: BRAND.ruby, v: ahTot, w: 3 }]} />
          <p className="oe-note">{t.ahNote(fmt, Q.ahDrop)}</p>
        </Panel>
      </div>

      <Panel title={t.spTitle} sub={t.spSub} aside={<div className="oe-ctl">
        <Segmented value={sc} onChange={setSc} label={t.cropL} options={['wheat', 'maize'].map(k => ({ value: k, label: t.crop[k] }))} />
        <Segmented value={sm} onChange={setSm} label={t.measure} options={[['qp', t.qp], ['ex', t.ex]].map(([value, label]) => ({ value, label }))} />
      </div>}>
        <Lines xs={spy} series={spag} height={320} yFmt={mt} future={spy.indexOf(2026)} futureLabel={T.forecast} label={t.spTitle} />
        <div className="scroll">
          <table className="data-table oe-bt">
            <thead><tr><th>{t.mapeOf}</th>{['2021', '2022', '2023', '2024', '2025'].map(e => <th key={e}>{t.edShort(e)}</th>)}</tr></thead>
            <tbody>{[['UKR', cName('UKR', lang)], ['W', t.world]].map(([a, nm]) => (
              <tr key={a} className="plain-row"><td>{nm}</td>{['2021', '2022', '2023', '2024', '2025'].map(e => { const v = Q.acc[`${a}_${sc}_${sm}`][e]; return <td key={e} className={v > 15 ? 'neg' : ''}>{v == null ? '·' : fmt.num(v, 1) + '%'}</td>; })}</tr>
            ))}</tbody>
          </table>
        </div>
        <p className="oe-note">{t.spNote}</p>
      </Panel>
      <div className="oe-callout big"><strong>{t.meanTitle}</strong><p>{t.meanText}</p></div>
    </>
  );
}
