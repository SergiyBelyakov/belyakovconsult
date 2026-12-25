// Q3. Чи більше працюєш, то більше заробляєш: години, продуктивність, множинна регресія, дерево рішень і випадковий ліс.
import { useState } from 'react';
import { Panel, Select, Segmented } from '../../../dashboard/src/ui.jsx';
import { D, BRAND, YEARS, EUROPE, cName, oecdOptions } from '../common.jsx';
import { Scatter, Forest, Importance, Tree, treePath, Lines } from '../charts.jsx';
import { Answer } from '../charts2.jsx';
import { answers } from '../answers.js';

export default function Q3({ ctx }) {
  const { T, fmt, lang, sel, setSel, track } = ctx;
  const t = T.q3, A = answers(T, fmt, lang).q3, Q = D.q3;
  const [yv, setYv] = useState('w');
  const [spec, setSpec] = useState('pool');
  const [pdf, setPdf] = useState('hrs');
  const pts = Q.pts.map(p => ({ id: p.id, x: p.h, y: yv === 'w' ? p.w : p.p, lab: cName(p.id, lang), c: EUROPE.has(p.id) ? BRAND.cyan : BRAND.amber }));
  const M = Q[spec];
  const coefRows = M.coefs.map(c => ({ label: t.coef[c.v], sub: t.coefSub[c.v], b: c.b, lo: c.lo, hi: c.hi, p: c.p }));
  const lmgTot = Object.values(Q.lmg).reduce((a, b) => a + b, 0) + Q.r2year;
  const feat = Q.feat[sel];
  const path = treePath(Q.tree, feat);
  const thr = (f, v) => (f === 'prod' ? fmt.usd(v) + T.perH : f === 'hrs' ? fmt.num(v, 0) + ' ' + T.hShort : fmt.num(v, 1) + '%');
  const leafLo = Math.min(...Q.tree.filter(n => n.leaf).map(n => n.v)), leafHi = Math.max(...Q.tree.filter(n => n.leaf).map(n => n.v));
  const pdx = Q.pd[pdf];
  const pdAll = Object.values(Q.pd).flatMap(d => d.y), pdDom = [Math.min(...pdAll), Math.max(...pdAll)];
  const hs = Q.series[sel];
  return (
    <>
      <Answer q={t.q} big={A.big} text={A.text} chips={t.chips} />

      <Panel title={t.scTitle(Q.year)} sub={t.scSub} aside={<div className="oe-ctl">
        <Segmented value={yv} onChange={v => { setYv(v); track('q3_y', { v }); }} label={t.yAxis} options={[['w', t.yWage], ['p', t.yProd]].map(([value, label]) => ({ value, label }))} />
        <Select value={sel} onChange={v => { setSel(v); track('pick', { c: v, p: 'q3' }); }} label={T.country} options={oecdOptions(lang)} />
      </div>}>
        <Scatter pts={pts} yLog xFmt={v => fmt.num(v, 0)} yFmt={yv === 'w' ? fmt.usd : v => fmt.usd(v) + T.perH} xTitle={t.xHours} yTitle={yv === 'w' ? t.yWageT : t.yProdT}
          picked={sel} onPick={setSel} height={400} label={t.scTitle(Q.year)} labelIds={['MEX', 'COL', 'DEU', 'DNK', 'NOR', 'LUX', 'USA', 'KOR', 'GRC']}
          quad={[{ x: 'l', y: 't', t: t.quadLT }, { x: 'r', y: 'b', t: t.quadRB }]} />
        <div className="oe-legend inline"><span style={{ '--c': BRAND.cyan }}><i />{t.europe}</span><span style={{ '--c': BRAND.amber }}><i />{t.other}</span></div>
        <p className="oe-note">{t.scNote(fmt, Q)}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.regTitle} sub={t.regSub(Q.nObs, Q.nC, Q.y0, Q.y1)} aside={<Segmented value={spec} onChange={v => { setSpec(v); track('q3_spec', { v }); }} label={t.spec} options={[['pool', t.specPool], ['fe', t.specFe]].map(([value, label]) => ({ value, label }))} />}>
          <Forest rows={coefRows} fmt={v => fmt.num(v, 3)} T={T} label={t.regTitle} />
          <div className="oe-kv">
            <span><em>R²</em><b>{fmt.num(spec === 'pool' ? M.r2 : M.r2w, 2)}</b><small>{spec === 'pool' ? t.r2Pool : t.r2Within}</small></span>
            <span><em>n</em><b>{M.n}</b><small>{t.clusters(Q.nC)}</small></span>
          </div>
          <div className="oe-callout"><strong>{t.regHead(fmt, M)}</strong><p>{t.regText(fmt, M)}</p></div>
        </Panel>
        <Panel title={t.lmgTitle} sub={t.lmgSub}>
          <Importance rows={[...Object.entries(Q.lmg).map(([k, v]) => ({ label: t.coef[k], m: v / lmgTot, c: k === 'lp' ? BRAND.ruby : BRAND.cyan })), { label: t.yearFe, m: Q.r2year / lmgTot, c: BRAND.slate }].sort((a, b) => b.m - a.m)}
            fmt={v => fmt.num(100 * v, 0) + '%'} label={t.lmgTitle} />
          <p className="oe-note">{t.lmgNote}</p>
          <h4 className="oe-h4">{t.impTitle}</h4>
          <Importance rows={Object.entries(Q.imp).map(([k, v]) => ({ label: t.feat[k], m: v.m, sd: v.sd, c: k === 'prod' ? BRAND.ruby : BRAND.cyan })).sort((a, b) => b.m - a.m)} fmt={v => fmt.num(v, 2)} label={t.impTitle} />
          <p className="oe-note">{t.impNote(fmt, Q.cv)}</p>
        </Panel>
      </div>

      <Panel title={t.treeTitle} sub={t.treeSub} aside={<Select value={sel} onChange={setSel} label={T.country} options={oecdOptions(lang)} />}>
        <Tree nodes={Q.tree} featLabel={f => t.feat[f]} thrFmt={thr} leafFmt={n => fmt.usd(n.v * 1000)} leafScale={n => (n.v - leafLo) / (leafHi - leafLo)} path={path} T={T} label={t.treeTitle} yes={T.yes} no={T.no} />
        {feat && <div className="oe-kv">
          <span><em>{t.fact(feat.y)}</em><b>{fmt.usd(feat.wage * 1000)}</b><small>{cName(sel, lang)}</small></span>
          <span><em>{t.treePred}</em><b>{fmt.usd(feat.tree * 1000)}</b><small>{t.treePredSub}</small></span>
          <span><em>{t.rfPred}</em><b>{fmt.usd(feat.rf * 1000)}</b><small>{t.rfPredSub}</small></span>
        </div>}
        <p className="oe-note">{t.treeNote(fmt, Q.cv, Q.cvMae)}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.pdTitle} sub={t.pdSub} aside={<Select value={pdf} onChange={setPdf} label={t.feature} options={Object.keys(Q.pd).map(k => ({ value: k, label: t.feat[k] }))} />}>
          <Lines xs={pdx.x.map((_, i) => i)} series={[{ id: 'pd', label: t.rfShort, color: BRAND.ruby, v: pdx.y, w: 3 }]} height={240} yFmt={v => fmt.usd(v * 1000)} endLabels={false} hideX yDomain={pdDom} label={t.pdTitle}
            tipTitle={i => t.feat[pdf] + ': ' + thr(pdf, pdx.x[i])} />
          <div className="oe-axis-under"><span>{thr(pdf, pdx.x[0])}</span><span>{t.feat[pdf]}</span><span>{thr(pdf, pdx.x[pdx.x.length - 1])}</span></div>
          <p className="oe-note">{t.pdNote}</p>
        </Panel>
        <Panel title={t.hrsTitle(cName(sel, lang))} sub={t.hrsSub}>
          <Lines xs={YEARS} height={240} yFmt={v => fmt.num(v, 0)} label={t.hrsTitle(cName(sel, lang))} series={[
            ...[['DEU', BRAND.cyan], ['MEX', BRAND.amber]].filter(([id]) => id !== sel).map(([id, c]) => ({ id, label: cName(id, lang), color: c, v: Q.series[id].h })),
            { id: sel, label: cName(sel, lang), color: BRAND.ruby, v: hs.h, w: 3 },
          ]} />
          <p className="oe-note">{t.hrsNote(Q.withinNeg, Q.withinN, fmt.num(Q.withinMed, 2))}</p>
        </Panel>
      </div>
      <div className="oe-callout big"><strong>{t.meanTitle}</strong><p>{t.meanText}</p></div>
    </>
  );
}
