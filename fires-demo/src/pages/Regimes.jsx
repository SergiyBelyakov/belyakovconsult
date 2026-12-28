// Режими вогню: кластери k-середніх за шістьма ознаками клітинок, карта, профілі, PCA, силует, FRP і концентрація.
import { useState } from 'react';
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Scatter, Bars } from '../../../oecd-demo/src/charts.jsx';
import { D, CI, cName, sum, CL_C, BRAND } from '../common.jsx';
import { FireMap, MapLegend } from '../map.jsx';
import { FeatBars, MiniMonths, FrpLines, Lorenz } from '../charts.jsx';
import { cellTip } from './Overview.jsx';
import { facts } from '../facts.js';

export default function Regimes({ ctx }) {
  const { T, fmt, lang, track, g, sel, setSel, assetBase } = ctx;
  const t = T.rg, F = facts(), K = D.clusters;
  const [pick, setPick] = useState(null);
  // z-оцінки центрів відносно середнього всіх клітинок за кожною ознакою
  const cent = K.cent, nF = K.feat.length;
  const mu = Array.from({ length: nF }, (_, f) => sum(cent.map((c, k) => c[f] * K.size[k])) / sum(K.size));
  const sd = Array.from({ length: nF }, (_, f) => Math.sqrt(sum(cent.map((c, k) => (c[f] - mu[f]) ** 2 * K.size[k])) / sum(K.size)) || 1);
  const val = (f, v) => (f === 0 ? fmt.num(10 ** v, 10 ** v < 10 ? 1 : 0) : f === 3 ? fmt.num(10 ** v, 0) : f === 2 ? fmt.num(v, 2) : fmt.pct(v * 100, 0));
  const pts = K.pca.pts.map((p, j) => ({ id: 'p' + j, x: p[0], y: p[1], c: CL_C[p[2]], r: 3, lab: T.clNames[p[2]] }));
  const silK = Object.keys(K.sil).map(Number).sort((a, b) => a - b);
  const totDet = sum(K.det);
  return (
    <>
      <div className="oe-callout big"><strong>{t.leadTitle(K.k)}</strong><p>{t.leadText(fmt.num(K.sil[String(K.k)], 2))}</p></div>
      <Panel title={t.mapTitle} sub={t.mapSub}>
        <FireMap g={g} mode="regime" sel={sel} onPick={setSel} base={assetBase} T={T} lang={lang} fmt={fmt} label={t.mapTitle}
          tipExtra={p => (g ? cellTip(g, p, T, fmt, lang, 'regime', 0) : [])} />
        <div className="fw-mapfoot"><MapLegend mode="regime" T={T} fmt={fmt} /></div>
      </Panel>
      <div className="fw-reg-grid">
        {cent.map((c, k) => {
          const tops = (K.topC[k] || []).slice(0, 3).map(x => CI[x[0]]).filter(i => i != null);
          return (
            <div key={k} className="fw-reg glass" style={{ '--c': CL_C[k] }} onMouseEnter={() => setPick(k)} onMouseLeave={() => setPick(null)}>
              <h4><i />{T.clNames[k]}</h4>
              <p>{T.clDesc[k]}</p>
              <div className="oe-kv" style={{ marginTop: 0, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                <span><em>{t.cells}</em><b>{fmt.int(K.size[k])}</b></span>
                <span><em>{t.det}</em><b>{fmt.pct((100 * K.det[k]) / (totDet || 1), (100 * K.det[k]) / (totDet || 1) < 1 ? 1 : 0)}</b></span>
              </div>
              <FeatBars z={c.map((v, f) => (v - mu[f]) / sd[f])} labels={t.feat} vals={c.map((v, f) => val(f, v))} color={CL_C[k]} />
              <MiniMonths values={K.season[k]} color={CL_C[k]} />
              <p className="oe-note" style={{ margin: 0 }}>{t.where(tops.map(i => cName(i, lang)).join(', '))}</p>
            </div>
          );
        })}
      </div>
      <div className="sm-two">
        <Panel title={t.pcaTitle} sub={t.pcaSub(fmt.num(K.pca.var[0], 0), fmt.num(K.pca.var[1], 0))}>
          <Scatter pts={pts} fit={false} height={360} xFmt={v => fmt.num(v, 1)} yFmt={v => fmt.num(v, 1)} xTitle={t.pc1} yTitle={t.pc2} label={t.pcaTitle}
            tipRows={p => [{ label: t.regime, value: p.lab, color: p.c }]} />
          <p className="oe-note">{t.pcaNote}</p>
        </Panel>
        <Panel title={t.silTitle} sub={t.silSub(K.k)}>
          <Bars rows={silK.map(k => ({ id: k, label: t.kLabel(k), v: K.sil[String(k)], c: k === K.k ? BRAND.ruby : BRAND.cobalt, text: fmt.num(K.sil[String(k)], 3) }))} fmt={v => fmt.num(v, 3)} label={t.silTitle} valueW={56} />
          <p className="oe-note">{t.silNote}</p>
        </Panel>
      </div>
      <div className="sm-two">
        <Panel title={t.frpTitle} sub={t.frpSub(fmt.pct(D.global.frpTop, 0))}>
          <FrpLines hists={K.hist} colors={CL_C} names={T.clNames} fb={K.fb} T={T} fmt={fmt} label={t.frpTitle} />
          <p className="oe-note">{t.frpNote}</p>
        </Panel>
        <Panel title={t.lorTitle} sub={t.lorSub(fmt.pct(F.top10cells, 0), fmt.int(F.cells80), fmt.int(F.nCells))}>
          <Lorenz pts={D.global.lor} T={T} fmt={fmt} height={280} label={t.lorTitle} names={{ line: t.lorLine, eq: t.lorEq, tip: t.lorTip }} />
          <div className="fw-legend" style={{ marginTop: 8 }}><span style={{ '--c': BRAND.ruby }}><i />{t.lorLine}</span><span style={{ '--c': '#5B6577' }}><i />{t.lorEq}</span></div>
          <p className="oe-note">{t.lorNote(fmt.num(D.global.gini, 2))}</p>
        </Panel>
      </div>
    </>
  );
}
