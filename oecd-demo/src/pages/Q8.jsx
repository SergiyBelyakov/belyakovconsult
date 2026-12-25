// Q8. Що рухає світову ціну зерна: ціни 2000-2035, панельна регресія, симулятор «без українського експорту», дерево стрибків.
import { useMemo, useState } from 'react';
import { Panel, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { D, BRAND, AY, BASE, CROP_C, yi } from '../common.jsx';
import { Bars, Forest, Lines, Scatter, Tree, Importance } from '../charts.jsx';
import { Answer } from '../charts2.jsx';
import { answers } from '../answers.js';

const GROUPS = { grains: ['wheat', 'maize', 'barley', 'rice'], oils: ['sun', 'vegoil', 'soy', 'meal'] };
export default function Q8({ ctx }) {
  const { T, fmt, lang, track } = ctx;
  const t = T.q8, A = answers(T, fmt, lang).q8, Q = D.q8;
  const [grp, setGrp] = useState('grains');
  const [spec, setSpec] = useState('model');
  const [x, setX] = useState(100);
  const [sc, setSc] = useState('wheat');
  const fut = yi(BASE + 1);
  const usd = v => '$' + fmt.num(v, 0);
  const priceSeries = grp === 'inputs'
    ? [{ id: 'oil', label: t.oil, color: BRAND.slate, v: Q.oil.map(v => (100 * v) / Q.oil[0]) }, { id: 'fert', label: t.fert, color: BRAND.amber, v: Q.fert.map(v => (100 * v) / Q.fert[0]) }]
    : GROUPS[grp].map(k => ({ id: k, label: t.crop[k], color: CROP_C[k], v: Q.price[k], w: k === 'wheat' ? 3 : 2 }));
  const M = Q[spec];
  const coefRows = M.coefs.map(c => ({ label: t.coef[c.v], sub: t.coefSub[c.v], b: c.b, lo: c.lo, hi: c.hi, p: c.p }));
  const sim = useMemo(() => Object.entries(Q.sim).map(([k, s]) => {
    const lost = s.uex * (x / 100);
    const a1 = Q.bS * (Math.log(Math.max(1e-6, s.st - lost) / s.qc) - Math.log(s.st / s.qc));
    const a2 = Q.bB * (-100 * lost / s.wex);
    const tot = (Math.exp(a1 + a2) - 1) * 100, c1 = (Math.exp(a1) - 1) * 100, c2 = tot - c1;
    return { id: k, label: t.crop[k], v: tot, segs: [{ k: 'st', v: Math.max(0, c1), c: BRAND.cyan }, { k: 'bs', v: Math.max(0, c2), c: BRAND.amber }], text: fmt.signed(tot, 1) + '%', usd: s.p * (1 + tot / 100), base: s };
  }).sort((a, b) => b.v - a.v), [x, lang]);
  const scPts = AY.slice(0, yi(BASE) + 1).map((y, i) => ({ id: String(y), x: Q.stu[sc][i], y: Q.price[sc][i], lab: String(y), c: y >= 2020 ? BRAND.amber : BRAND.cyan }));
  const cm = Q.cm, rec = cm.tp / (cm.tp + cm.fn), prec = cm.tp / (cm.tp + cm.fp);
  const fLab = f => t.sf[f];
  return (
    <>
      <Answer q={t.q} big={A.big} text={A.text} chips={t.chips} />

      <Panel title={t.prTitle} sub={t.prSub} aside={<Segmented value={grp} onChange={v => { setGrp(v); track('q8_grp', { v }); }} label={t.group} options={[['grains', t.grains], ['oils', t.oils], ['inputs', t.inputs]].map(([value, label]) => ({ value, label }))} />}>
        <Lines xs={AY} series={priceSeries} height={320} yFmt={grp === 'inputs' ? v => fmt.num(v, 0) : usd} future={fut} futureLabel={T.forecast} marks={[{ x: 2008, label: '2008' }, { x: 2022, label: t.war }]} label={t.prTitle} />
        <p className="oe-note">{grp === 'inputs' ? t.inputsNote : t.prNote}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.regTitle} sub={t.regSub(Q.n)} aside={<Select value={spec} onChange={v => { setSpec(v); track('q8_spec', { v }); }} label={t.spec} options={[['model', t.specLev], ['modelD', t.specDiff], ['modelY', t.specYear], ['modelW', t.specWorld]].map(([value, label]) => ({ value, label }))} />}>
          <Forest rows={coefRows} fmt={v => fmt.num(v, 3)} T={T} label={t.regTitle} />
          <div className="oe-kv"><span><em>R²</em><b>{fmt.num(M.r2, 2)}</b><small>{t.r2Note[spec]}</small></span><span><em>n</em><b>{M.n}</b><small>{t.clYears}</small></span></div>
          <div className="oe-callout"><strong>{t.regHead(fmt, Q.model, Q.modelD)}</strong><p>{t.regText}</p></div>
        </Panel>
        <Panel title={t.simTitle} sub={t.simSub}>
          <div className="oe-slider">
            <label htmlFor="oe-sim">{t.simLabel}</label>
            <input id="oe-sim" type="range" min={0} max={100} step={5} value={x} onChange={e => setX(+e.target.value)} onPointerUp={() => track('q8_sim', { x })} />
            <b>−{x}%</b>
          </div>
          <Bars rows={sim} fmt={v => fmt.signed(v, 1) + '%'} label={t.simTitle} legend={[{ label: t.chStocks, c: BRAND.cyan }, { label: t.chShare, c: BRAND.amber }]} />
          <p className="oe-note">{t.simNote(fmt, Q.bS, Q.bB, sim.find(s => s.id === 'wheat'))}</p>
        </Panel>
      </div>

      <div className="grid sm-two">
        <Panel title={t.scTitle(t.crop[sc])} sub={t.scSub} aside={<Select value={sc} onChange={setSc} label={t.cropL} options={[...GROUPS.grains, ...GROUPS.oils].map(k => ({ value: k, label: t.crop[k] }))} />}>
          <Scatter pts={scPts} xFmt={v => fmt.num(v, 0) + '%'} yFmt={usd} xTitle={t.scX} yTitle={t.scY} height={300} label={t.scTitle(t.crop[sc])} labelIds={['2007', '2008', '2012', '2021', '2022', '2025']} />
          <div className="oe-legend inline"><span style={{ '--c': BRAND.cyan }}><i />2000-2019</span><span style={{ '--c': BRAND.amber }}><i />2020-{BASE}</span></div>
        </Panel>
        <Panel title={t.spTitle} sub={t.spSub(Q.spikes, Q.nObs)}>
          <Tree nodes={Q.tree} featLabel={fLab} thrFmt={(f, v) => (f === 'db' ? fmt.signed(v, 1) + ' ' + T.pp : fmt.signed(v * 100, 0) + '%')} leafFmt={n => t.spikeP(fmt.num(100 * n.p, 0))} leafScale={n => n.p} T={T} label={t.spTitle} yes={T.yes} no={T.no} />
          <div className="oe-kv">
            <span><em>{t.recall}</em><b>{fmt.num(100 * rec, 0)}%</b><small>{t.recallSub(cm.tp, cm.tp + cm.fn)}</small></span>
            <span><em>{t.precision}</em><b>{fmt.num(100 * prec, 0)}%</b><small>{t.precisionSub(cm.tp, cm.tp + cm.fp)}</small></span>
            <span><em>{t.rfR2}</em><b className="neg">{fmt.num(Q.cv, 2)}</b><small>{t.rfR2Sub}</small></span>
          </div>
          <p className="oe-note">{t.spNote(Object.keys(Q.spikeYears).filter(y => Q.spikeYears[y].length >= 5))}</p>
        </Panel>
      </div>

      <Panel title={t.impTitle} sub={t.impSub}>
        <Importance rows={Object.entries(Q.imp).map(([k, v]) => ({ label: t.sf[k], m: v.m, sd: v.sd, c: BRAND.cyan })).sort((a, b) => b.m - a.m)} fmt={v => fmt.num(v, 2)} label={t.impTitle} />
        <p className="oe-note">{t.impNote}</p>
      </Panel>
      <div className="oe-callout big"><strong>{t.meanTitle}</strong><p>{t.meanText}</p></div>
    </>
  );
}
