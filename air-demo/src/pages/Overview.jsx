// Повітря регіону: ключові числа, карта NO₂ і ознак, профіль клітинки, країни, сезонність, гарячі точки, висновки.
import { useMemo, useState } from 'react';
import { Panel, Segmented } from '../../../dashboard/src/ui.jsx';
import { Lines } from '../../../oecd-demo/src/charts.jsx';
import { D, STABLE, VARS, C3, NO2C, ROADC, INDC, POPC, NO2_LO, NO2_HI, ramp, no2Color, cName, BRAND } from '../common.jsx';
import { RegionMap, Scale } from '../map.jsx';

export const LAYERS = {
  no2: { stops: NO2C, val: (c, i) => c.no2[i], col: v => no2Color(v) },
  roads: { stops: ROADC, val: (c, i) => c.roads[i], col: v => ramp(ROADC, Math.sqrt(v / 0.6)) },
  ind: { stops: INDC, val: (c, i) => c.ind[i], col: v => ramp(INDC, Math.sqrt(v / 10)) },
  pop: { stops: POPC, val: (c, i) => c.popd[i], col: v => ramp(POPC, Math.log10(1 + v) / 3.5) },
};
export const layerStyle = (cells, id) => i => [LAYERS[id].col(LAYERS[id].val(cells, i)), 1];
export const layerScale = (id, fmt, T) => ({
  no2: { lo: fmt.int(NO2_LO), hi: fmt.int(NO2_HI) + '+ ' + T.unitShort },
  roads: { lo: '0', hi: fmt.num(0.6, 1) + '+ ' + T.kmKm2 },
  ind: { lo: '0', hi: '10%+' },
  pop: { lo: '0', hi: fmt.int(3000) + '+ ' + T.perKm2 },
})[id];
export const cellRows = (cells, i, T, fmt) => [
  { label: T.v.no2, value: fmt.num(cells.no2[i], 1) + ' ' + T.unitShort, color: no2Color(cells.no2[i]) },
  { label: T.v.roads, value: fmt.num(cells.roads[i], 2) + ' ' + T.kmKm2 },
  { label: T.v.ind, value: fmt.num(cells.ind[i], 1) + '%' },
  { label: T.v.pop, value: fmt.int(cells.popd[i]) + ' ' + T.perKm2 },
];
export const CCOL = { UKR: BRAND.ruby, POL: BRAND.cyan, SVK: BRAND.amber, HUN: BRAND.emerald, ROU: '#B388FF', MDA: '#F4F6F8' };

// список гарячих точок: місто (або координати клітинки, якщо міста поблизу немає), країна, відстань, значення
export function HotList({ items, T, fmt, lang, cells, signed }) {
  return (
    <ol className="aq-hot">
      {items.map(h => {
        const name = h.near ? (lang === 'en' ? h.near.en : h.near.uk) : cells && h.i < cells.n ? T.ov.cellAt(cells.c[h.i], cells.r[h.i]) : '·';
        const km = h.near && h.near.km >= 15 ? ` · ${fmt.int(h.near.km)} ${T.km}` : '';
        return <li key={h.i}><span className="n"><b>{name}</b><small>{cName(h.a3, lang)}{km}</small></span><span className="v">{signed ? fmt.signed(h.v, 1) : fmt.num(h.v, 1)}</span></li>;
      })}
    </ol>
  );
}

function Profile({ cells, sel, setSel, T, fmt, lang }) {
  const t = T.ov;
  const ext = useMemo(() => {
    if (!cells) return null;
    let hot = 0; for (let i = 1; i < cells.n; i++) if (cells.no2[i] > cells.no2[hot]) hot = i;
    return { hot };
  }, [cells]);
  const picks = ext && <div className="aq-pick"><button type="button" className={sel === ext.hot ? 'on' : ''} onClick={() => setSel(ext.hot)}>{t.pickHot}</button></div>;
  if (!cells || sel == null || sel >= cells.n) return <div className="aq-prof"><p className="aq-prof-empty">{t.profEmpty}</p>{picks}</div>;
  const g = cells.gwr[String(STABLE.bw)];
  const a3 = C3[cells.ctry[sel]];
  const c = D.countries.find(x => x.a3 === a3);
  const eff = (j) => { const v = g.e[j][sel]; return v == null ? <b className="ns">·</b> : <b className={!g.s[j][sel] ? 'ns' : v > 0 ? 'warm' : 'cool'}>{fmt.signed(v, 2)}<small style={{ display: 'block', font: '500 11px var(--body)', color: 'var(--faint)', textAlign: 'right' }}>{T.unitE[VARS[j]]}</small></b>; };
  return (
    <div className="aq-prof">
      <h3>{cName(a3, lang)}<small>{t.cellAt(cells.c[sel], cells.r[sel])}</small></h3>
      <div className="aq-prof-big"><b style={{ color: no2Color(cells.no2[sel]) }}>{fmt.num(cells.no2[sel], 1)}</b><small>{T.unitShort} · {t.profVsCountry(cells.no2[sel] / c.no2)}</small></div>
      <div className="oe-kv">
        <span><em>{T.v.roads}</em><b>{fmt.num(cells.roads[sel], 2)}</b><small>{T.kmKm2}</small></span>
        <span><em>{T.v.ind}</em><b>{fmt.num(cells.ind[sel], 1)}%</b></span>
        <span><em>{T.v.pop}</em><b>{fmt.int(cells.popd[sel])}</b><small>{T.perKm2}</small></span>
      </div>
      <h4>{t.profEff}</h4>
      <div className="aq-eff">{VARS.map((v, j) => <div key={v}><span>{T.v[v]}</span>{eff(j)}</div>)}<div><span>{T.v.lr2}</span><b>{fmt.num(g.lr2[sel], 2)}</b></div></div>
      {picks}
    </div>
  );
}

export default function Overview({ ctx }) {
  const { T, fmt, lang, go, cells, cErr, sel, setSel, track } = ctx;
  const t = T.ov;
  const [layer, setLayer] = useState('no2');
  const style = useMemo(() => (cells ? layerStyle(cells, layer) : null), [cells, layer]);
  const sc = layerScale(layer, fmt, T);
  const kp = t.kpis(fmt);
  const finds = t.finds(fmt, lang);
  const rows = D.countries.slice().sort((a, b) => b.no2 - a.no2);
  const months = T.monthsShort;
  return (
    <>
      <div className="aq-kpis">
        {kp.map((k, j) => <div key={j} className={'aq-kpi glass' + (j < 2 ? ' hot' : '')}><em>{k[0]}</em><b>{k[1]}</b><p>{k[2]}</p></div>)}
      </div>
      <div className="aq-two">
        <Panel title={t.mapTitle} sub={t.mapSub[layer]}>
          <div className="aq-mapbar">
            <Segmented value={layer} onChange={v => { setLayer(v); track('layer', { v, where: 'overview' }); }} label={t.layer}
              options={Object.keys(t.layers).map(k => ({ value: k, label: t.layers[k] }))} />
          </div>
          <RegionMap cells={cells} style={style} sel={sel} onPick={i => setSel(i)} tip={i => cellRows(cells, i, T, fmt)} label={t.mapTitle} T={T} lang={lang} />
          {cErr && <p className="oe-note">{T.loadErr}</p>}
          <div className="aq-mapfoot">
            <Scale stops={LAYERS[layer].stops} lo={sc.lo} hi={sc.hi} title={t.layers[layer]} />
            <span className="oe-note" style={{ margin: 0 }}>{t.mapHint}</span>
          </div>
        </Panel>
        <Panel title={t.profTitle}>
          <Profile cells={cells} sel={sel} setSel={setSel} T={T} fmt={fmt} lang={lang} />
        </Panel>
      </div>
      <Panel title={t.cTitle} sub={t.cSub}>
        <div className="scroll">
          <table className="data-table aq-table" style={{ minWidth: 640 }}>
            <thead><tr>{t.cCols.map((c, j) => <th key={c} className={j ? 'num' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.a3} className="plain-row">
                  <td><i className="aq-dot" style={{ background: CCOL[c.a3] }} />{cName(c.a3, lang)}</td>
                  <td className="num" style={{ color: no2Color(c.no2) }}>{fmt.num(c.no2, 1)}</td>
                  <td className="num">{fmt.num(c.no2Pop, 1)}</td>
                  <td className="num">{fmt.num(c.roads, 3)}</td>
                  <td className="num">{fmt.num(c.ind, 2)}%</td>
                  <td className="num">{fmt.int(c.popd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid sm-two">
        <Panel title={t.mTitle} sub={t.mSub}>
          <Lines xs={months} series={C3.map(a3 => ({ id: a3, label: cName(a3, lang), v: D.monthly[D.meta.year][a3], color: CCOL[a3] }))} height={280}
            yFmt={v => fmt.num(v, 0)} label={t.mTitle} hoverAll />
          <p className="oe-note">{t.mNote}</p>
        </Panel>
        <Panel title={t.hTitle} sub={t.hSub}>
          <HotList items={D.hot.no2} T={T} fmt={fmt} lang={lang} cells={cells} />
          <p className="oe-note">{t.hNote}</p>
        </Panel>
      </div>
      <h2 className="oe-h2">{t.findsTitle}<small>{t.findsSub}</small></h2>
      <div className="aq-finds">
        {finds.map((f, j) => (
          <button key={j} type="button" className="aq-find glass" onClick={() => { go(f.go); track('find', { j }); }}>
            <small>{f.k}</small><b>{f.big}</b><p>{f.text}</p><span>{T.titles[f.go]} →</span>
          </button>
        ))}
      </div>
      <div className="oe-callout"><strong>{t.colTitle}</strong><p>{t.colText}</p></div>
    </>
  );
}
