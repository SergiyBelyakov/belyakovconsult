// Що, якби: зміна температури поверхні від озеленення чи зміни забудови в районі, колі на карті або в усьому місті.
// ΔLST_i = (ΔNDVI_i / 0,1) · g_i + (Δзабудови_i / 0,1) · k_i, де g_i, k_i локальні сумарні ефекти GWR (стійка ширина);
// поруч та сама оцінка з одним ефектом OLS. Зміни обрізано межами: NDVI від найменшого в місті до 0,9, забудова від 0 до 1.
import { useMemo, useState } from 'react';
import { Panel, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { D, STABLE, DIV, DIV_STOPS, SC, distName, mean } from '../common.jsx';
import { CityMap, Scale, WaterKey, cellDist } from '../map.jsx';

const NMIN = D.range.ndvi[0], NMAX = 0.9, K_NB = D.co.ndvi_built, LIM = 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const hottest = D.districts.reduce((b, d, i) => (d.lst > D.districts[b].lst ? i : b), 0);

// оцінка сценарію для набору клітинок: зміни з обрізанням межами, ΔLST за GWR і за OLS
export function estimate(cells, ids, dn, db) {
  const g = cells.gwr[String(STABLE.bw)], G_OLS = D.ols.combo.green.eff, K_OLS = D.ols.combo.seal.eff;
  const d = new Map(), dO = new Map();
  let capped = 0;
  for (const i of ids) {
    const dbi = clamp(cells.built[i] + db / 100, 0, 1) - cells.built[i];
    const base = cells.ndvi[i] + K_NB * dbi;
    const dni = dn >= 0 ? Math.max(0, Math.min(dn, NMAX - base)) : Math.min(0, Math.max(dn, NMIN - base));
    if (Math.abs(dbi - db / 100) > 1e-6 || Math.abs(dni - dn) > 1e-6) capped++;
    d.set(i, (dni / 0.1) * g.g[i] + (dbi / 0.1) * g.k[i]);
    dO.set(i, (dni / 0.1) * G_OLS + (dbi / 0.1) * K_OLS);
  }
  const n = ids.length, vals = ids.map(i => d.get(i));
  return { d, dO, n, gwr: n ? mean(vals) : NaN, ols: n ? mean(ids.map(i => dO.get(i))) : NaN, capped: n ? capped / n : 0,
    before: n ? mean(ids.map(i => cells.lst[i])) : NaN, after: n ? mean(ids.map(i => cells.lst[i] + d.get(i))) : NaN };
}

function Range({ label, value, min, max, step, onChange, text }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <label>
      <span className="row"><span>{label}</span><b>{text}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} style={{ '--p': p + '%' }} onChange={e => onChange(+e.target.value)} />
    </label>
  );
}

export default function Scenario({ ctx }) {
  const { T, fmt, lang, cells, assetBase, track } = ctx;
  const t = T.sc;
  const [area, setArea] = useState('dist');
  const [dist, setDist] = useState(hottest);
  const [ctr, setCtr] = useState(null);           // центр кола в одиницях карти
  const [rad, setRad] = useState(1.5);            // км
  const [dn, setDn] = useState(0.05);             // зміна NDVI
  const [db, setDb] = useState(0);                // зміна частки непроникної поверхні, в.п.
  const res = useMemo(() => {
    if (!cells) return null;
    const ids = [];
    for (let i = 0; i < cells.n; i++) {
      if (area === 'city' || (area === 'dist' ? cells.dist[i] === dist : ctr && cellDist(cells, i, ctr.x, ctr.y) <= rad * 1000)) ids.push(i);
    }
    return estimate(cells, ids, dn, db);
  }, [cells, area, dist, ctr, rad, dn, db]);
  const style = useMemo(() => (res ? i => (res.d.has(i) ? [DIV(res.d.get(i) / LIM), 1] : ['#1A2230', 0.55]) : null), [res]);
  const circle = area === 'circle' && ctr ? { x: ctr.x, y: ctr.y, r: rad * 1000 * SC } : null;
  const pick = (i, p) => {
    if (area === 'circle') { setCtr({ x: p.mx, y: p.my }); track('sc_circle'); }
    else if (area === 'dist' && i != null && cells.dist[i] >= 0) { setDist(cells.dist[i]); track('sc_dist', { d: cells.dist[i] }); }
  };
  const tip = i => {
    const rows = [{ label: T.v.lst, value: fmt.num(cells.lst[i], 1) + ' °C' }];
    if (res && res.d.has(i)) rows.push({ label: t.rGwr, value: fmt.signed(res.d.get(i), 2) + ' °C', color: DIV(res.d.get(i) / LIM) });
    return rows;
  };
  const km2 = res ? res.n * (D.meta.cell / 1000) ** 2 : 0;
  const cls = v => (!Number.isFinite(v) || Math.abs(v) < 0.005 ? '' : v < 0 ? 'cool' : 'warm');
  return (
    <>
      <div className="oe-callout big"><p>{t.lead(fmt)}</p></div>
      <div className="gw-sc">
        <Panel title={t.area}>
          <div className="gw-ctrl">
            <Segmented value={area} onChange={v => { setArea(v); track('sc_area', { v }); }} label={t.area}
              options={[{ value: 'city', label: t.aCity }, { value: 'dist', label: t.aDist }, { value: 'circle', label: t.aCircle }]} />
            {area === 'dist' && (
              <Select value={String(dist)} onChange={v => setDist(+v)} label={t.aDist}
                options={D.districts.map((d, i) => ({ value: String(i), label: distName(i, lang) }))} />
            )}
            {area === 'circle' && (
              <>
                <Range label={t.radius} value={rad} min={0.5} max={4} step={0.25} onChange={setRad} text={fmt.num(rad, 2) + ' ' + T.km} />
                {!ctr && <p className="oe-note" style={{ margin: 0 }}>{t.circleHint}</p>}
              </>
            )}
            <Range label={t.green} value={dn} min={-0.2} max={0.2} step={0.01} onChange={v => { setDn(v); track('sc_green'); }} text={fmt.signed(dn, 2)} />
            <Range label={t.seal} value={db} min={-50} max={50} step={5} onChange={v => { setDb(v); track('sc_seal'); }} text={fmt.signed(db, 0) + ' ' + T.pp} />
            <div>
              <p className="oe-note" style={{ margin: '0 0 6px' }}>{t.presets}</p>
              <div className="gw-pre">
                {t.pre.map(([lab, a, b], j) => <button key={j} type="button" onClick={() => { setDn(a); setDb(b); track('sc_preset', { j }); }}>{lab}</button>)}
              </div>
            </div>
          </div>
        </Panel>
        <Panel title={t.rGwr} sub={t.mapSub}>
          {res && res.n > 0 ? (
            <div className="gw-res">
              <span className="main"><em>{t.rGwr}</em><b className={cls(res.gwr)}>{fmt.signed(res.gwr, 2)} °C</b><small>{t.rGwrSub} · {fmt.num(res.before, 1)} → {fmt.num(res.after, 1)} °C</small></span>
              <span><em>{t.rOls}</em><b className={cls(res.ols)}>{fmt.signed(res.ols, 2)} °C</b><small>{t.rOlsSub}</small></span>
              <span><em>{t.rCells}</em><b>{fmt.int(res.n)}</b><small>{t.rCellsSub(fmt.num(km2, km2 < 10 ? 2 : 0))}</small></span>
              <span><em>{t.rCap}</em><b>{fmt.pct(res.capped * 100, 0)}</b><small>{t.rCapSub}</small></span>
            </div>
          ) : <p className="oe-note">{t.none}</p>}
          <div style={{ marginTop: 12 }}>
            <CityMap cells={cells} style={style} base={assetBase} onPick={pick} tip={cells ? tip : null} label={t.mapSub} T={T} lang={lang} circle={circle} />
          </div>
          <div className="gw-mapfoot">
            <Scale stops={DIV_STOPS} lo={fmt.signed(-LIM, 0) + ' °C'} mid="0" hi={fmt.signed(LIM, 0) + ' °C'} title={t.mapSub} />
            <WaterKey T={T} />
            {area === 'circle' && <span className="oe-note" style={{ margin: 0 }}>{t.circleHint}</span>}
          </div>
        </Panel>
      </div>
      <div className="oe-callout"><p>{t.note(fmt)}</p></div>
    </>
  );
}
