// Острів тепла: ключові числа, карта температури поверхні й ознак, профіль клітинки, температура за забудовою і NDVI, райони, висновки.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { Bars } from '../../../oecd-demo/src/charts.jsx';
import { D, STABLE, HEAT, GREEN, CONCRETE, SEAL, COOL, WARM, ramp, distName } from '../common.jsx';
import { CityMap, Scale, WaterKey } from '../map.jsx';
import { estimate, hottest } from './Scenario.jsx';

const LR = D.meta.img.lstRange;
// шари карти: колір клітинки і межі шкали
export const LAYERS = {
  lst: { stops: HEAT, lo: LR[0], hi: LR[1], val: (c, i) => c.lst[i] },
  ndvi: { stops: GREEN, lo: 0.1, hi: 0.9, val: (c, i) => c.ndvi[i] },
  ndbi: { stops: CONCRETE, lo: -0.45, hi: 0.1, val: (c, i) => c.ndbi[i] },
  built: { stops: SEAL, lo: 0, hi: 1, val: (c, i) => c.built[i] },
};
export const layerStyle = (cells, id) => {
  const L = LAYERS[id];
  return i => [ramp(L.stops, (L.val(cells, i) - L.lo) / (L.hi - L.lo)), 1];
};
export const layerScale = (id, fmt) => {
  const L = LAYERS[id];
  const f = id === 'built' ? v => fmt.pct(v * 100, 0) : id === 'lst' ? v => fmt.num(v, 1) + ' °C' : v => fmt.num(v, 2);
  return { stops: L.stops, lo: f(L.lo), hi: f(L.hi) };
};
// підказка клітинки: температура й ознаки
export const cellRows = (cells, i, T, fmt) => [
  { label: T.v.lst, value: fmt.num(cells.lst[i], 1) + ' °C', color: ramp(HEAT, (cells.lst[i] - LR[0]) / (LR[1] - LR[0])) },
  { label: T.v.ndvi, value: fmt.num(cells.ndvi[i], 2) },
  { label: T.v.ndbi, value: fmt.num(cells.ndbi[i], 2) },
  { label: T.v.built, value: fmt.pct(cells.built[i] * 100, 0) },
];

function Profile({ cells, sel, setSel, T, fmt, lang }) {
  const t = T.ov;
  const ext = useMemo(() => {
    if (!cells) return null;
    let hot = 0, cool = 0;
    for (let i = 1; i < cells.n; i++) { if (cells.lst[i] > cells.lst[hot]) hot = i; if (cells.lst[i] < cells.lst[cool]) cool = i; }
    return { hot, cool };
  }, [cells]);
  const picks = ext && (
    <div className="gw-pick">
      <button type="button" className={sel === ext.hot ? 'on' : ''} onClick={() => setSel(ext.hot)}>{t.pickHot}</button>
      <button type="button" className={sel === ext.cool ? 'on' : ''} onClick={() => setSel(ext.cool)}>{t.pickCool}</button>
    </div>
  );
  if (!cells || sel == null || sel >= cells.n) return <div className="gw-prof"><p className="gw-prof-empty">{t.profEmpty}</p>{picks}</div>;
  const g = cells.gwr[String(STABLE.bw)];
  const d = cells.lst[sel] - D.desc.mean;
  const eff = (v, sig, unit) => <b className={!sig ? 'ns' : v < 0 ? 'cool' : 'warm'}>{fmt.signed(v, 2)} °C<small style={{ display: 'block', font: '500 11px var(--body)', color: 'var(--faint)', textAlign: 'right' }}>{unit}</small></b>;
  return (
    <div className="gw-prof">
      <h3>{cells.dist[sel] >= 0 ? distName(cells.dist[sel], lang) : T.cell}<small>{T.cell}</small></h3>
      <div className="gw-prof-big"><b style={{ color: ramp(HEAT, (cells.lst[sel] - LR[0]) / (LR[1] - LR[0])) }}>{fmt.num(cells.lst[sel], 1)} °C</b><small>{t.profVsCity(d)}</small></div>
      <div className="oe-kv">
        <span><em>{t.profRows.ndvi}</em><b>{fmt.num(cells.ndvi[sel], 2)}</b></span>
        <span><em>{t.profRows.ndbi}</em><b>{fmt.num(cells.ndbi[sel], 2)}</b></span>
        <span><em>{t.profRows.built}</em><b>{fmt.pct(cells.built[sel] * 100, 0)}</b></span>
        <span><em>{t.profRows.tree}</em><b>{fmt.pct(cells.tree[sel] * 100, 0)}</b></span>
      </div>
      <h4>{t.profEff}</h4>
      <div className="gw-eff">
        <div><span>{T.v.green}</span>{eff(g.g[sel], g.gs[sel], T.unitE.green)}</div>
        <div><span>{T.v.seal}</span>{eff(g.k[sel], g.ks[sel], T.unitE.seal)}</div>
        <div><span>{t.profR2}</span><b>{fmt.num(g.lr2[sel], 3)}</b></div>
      </div>
      {picks}
    </div>
  );
}

export default function Overview({ ctx }) {
  const { T, fmt, lang, go, cells, cErr, sel, setSel, assetBase, track } = ctx;
  const t = T.ov;
  const [layer, setLayer] = useState('lst25');
  const style = useMemo(() => (cells && layer !== 'lst25' ? layerStyle(cells, layer) : null), [cells, layer]);
  const sc = layerScale(layer === 'lst25' ? 'lst' : layer, fmt);
  const kp = t.kpis(fmt);
  const ex = useMemo(() => {
    if (!cells) return null;
    const ids = []; for (let i = 0; i < cells.n; i++) if (cells.dist[i] === hottest) ids.push(i);
    return { d: hottest, v: estimate(cells, ids, 0.05, 0).gwr };
  }, [cells]);
  const finds = t.finds(fmt, ex);
  const dev = rows => rows.map(r => r.lst - D.desc.mean);
  const bRows = D.desc.byBuilt.map((b, j) => ({ id: 'b' + j, label: t.binB(b.a, b.b), tag: t.cellsN(b.n, fmt), v: dev(D.desc.byBuilt)[j], c: b.lst > D.desc.mean ? WARM : COOL, text: fmt.num(b.lst, 1) + ' °C' }));
  const nRows = D.desc.byNdvi.map((b, j) => ({ id: 'n' + j, label: t.binN(b.a, b.b), tag: t.cellsN(b.n, fmt), v: dev(D.desc.byNdvi)[j], c: b.lst > D.desc.mean ? WARM : COOL, text: fmt.num(b.lst, 1) + ' °C' }));
  const dist = D.districts.map((d, i) => ({ ...d, i })).sort((a, b) => b.lst - a.lst);
  return (
    <>
      <div className="gw-kpis">
        {kp.map((k, j) => <div key={j} className={'gw-kpi glass' + (j === 0 || j === 1 ? ' hot' : j === 2 ? ' cool' : '')}><em>{k[0]}</em><b>{k[1]}</b><p>{k[2]}</p></div>)}
      </div>
      <div className="gw-two">
        <Panel title={t.mapTitle} sub={t.mapSub[layer]}>
          <div className="gw-mapbar">
            <Segmented value={layer} onChange={v => { setLayer(v); track('layer', { v, where: 'overview' }); }} label={t.layer}
              options={Object.keys(t.layers).map(k => ({ value: k, label: t.layers[k] }))} />
          </div>
          <CityMap cells={cells} style={style} image={layer === 'lst25' ? 'lst' : null} base={assetBase} sel={sel} onPick={i => setSel(i)}
            tip={i => cellRows(cells, i, T, fmt)} label={t.mapTitle} T={T} lang={lang} />
          {cErr && <p className="oe-note">{T.loadErr}</p>}
          <div className="gw-mapfoot">
            <Scale stops={sc.stops} lo={sc.lo} hi={sc.hi} title={layer === 'lst25' || layer === 'lst' ? T.v.lst : t.layers[layer]} />
            {layer !== 'lst25' && <WaterKey T={T} />}
            <span className="oe-note" style={{ margin: 0 }}>{t.mapHint}</span>
          </div>
        </Panel>
        <Panel title={t.profTitle}>
          <Profile cells={cells} sel={sel} setSel={setSel} T={T} fmt={fmt} lang={lang} />
        </Panel>
      </div>
      <div className="grid sm-two">
        <Panel title={t.bTitle} sub={t.bSub(fmt)}>
          <Bars rows={bRows} fmt={v => fmt.signed(v, 1)} label={t.bTitle} valueW={64} />
        </Panel>
        <Panel title={t.nTitle} sub={t.nSub(fmt)}>
          <Bars rows={nRows} fmt={v => fmt.signed(v, 1)} label={t.nTitle} valueW={64} />
        </Panel>
      </div>
      <Panel title={t.dTitle} sub={t.dSub}>
        <div className="scroll">
          <table className="data-table gw-table" style={{ minWidth: 560 }}>
            <thead><tr>{t.dCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              {dist.map(d => (
                <tr key={d.name} className="plain-row">
                  <td>{distName(d.i, lang)}</td>
                  <td className="num" style={{ color: ramp(HEAT, (d.lst - LR[0]) / (LR[1] - LR[0])) }}>{fmt.num(d.lst, 1)} °C</td>
                  <td className="num">{fmt.pct(d.hot * 100, 0)}</td>
                  <td className="num">{fmt.num(d.ndvi, 2)}</td>
                  <td className="num">{fmt.pct(d.built * 100, 0)}</td>
                  <td className="num gw-cool">{fmt.num(d.green, 2)} °C</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <h2 className="oe-h2">{t.findsTitle}<small>{t.findsSub}</small></h2>
      <div className="gw-finds">
        {finds.map((f, j) => (
          <button key={j} type="button" className="gw-find glass" onClick={() => { go(f.go); track('find', { j }); }}>
            <small>{f.k}</small><b>{f.big}</b><p>{f.text}</p><span>{T.titles[f.go]} →</span>
          </button>
        ))}
      </div>
      <div className="oe-callout"><strong>{t.lstTitle}</strong><p>{t.lstText}</p></div>
    </>
  );
}
