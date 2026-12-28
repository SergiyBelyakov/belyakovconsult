// Дані й методика: джерела, кроки, формули, застереження, перевірки (національна статистика, порівняння з 2021 роком),
// CSV і код на Python.
import { useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { D, VARS, MODELS, C3, cName } from '../common.jsx';

const csvCell = v => (v == null ? '' : /[",\n;]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
function download(name, rows) {
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export const PY = `# Monthly mean tropospheric NO2 from Copernicus Sentinel-5P (TROPOMI L2) on a 0.125 degree grid, reading only what is needed.
# pip install pystac-client planetary-computer fsspec aiohttp h5py numpy
import numpy as np, fsspec, h5py, planetary_computer as pc, pystac_client

BBOX, RES = (14.0, 43.5, 40.25, 55.0), 0.125
NX, NY = round((BBOX[2] - BBOX[0]) / RES), round((BBOX[3] - BBOX[1]) / RES)
cat = pystac_client.Client.open("https://planetarycomputer.microsoft.com/api/stac/v1")
items = cat.search(collections=["sentinel-5p-l2-netcdf"], bbox=BBOX, datetime="2025-01-01/2025-01-31",
                   query={"s5p:product_name": {"eq": "no2"}, "s5p:processing_mode": {"eq": "OFFL"}}).items()
S, C = np.zeros(NX * NY), np.zeros(NX * NY)
for it in items:
    with fsspec.open(pc.sign(it.assets["no2"].href), "rb", block_size=8 * 2**20) as f, h5py.File(f) as h:
        P = h["PRODUCT"]
        lat, lon = P["latitude"][0], P["longitude"][0]          # orbit swath: scanline x ground pixel
        inside = (lat >= BBOX[1]) & (lat < BBOX[3]) & (lon >= BBOX[0]) & (lon < BBOX[2])
        rows = np.where(inside.any(1))[0]
        if not len(rows):
            continue
        r0, r1 = rows.min(), rows.max() + 1                     # read only scanlines over the region
        no2 = P["nitrogendioxide_tropospheric_column"][0, r0:r1]
        qa = P["qa_value"][0, r0:r1]                             # stored as 0..100, scale 0.01
        v = inside[r0:r1] & (qa >= 75) & (np.abs(no2) < 1e10)
        k = ((BBOX[3] - lat[r0:r1][v]) / RES).astype(int) * NX + ((lon[r0:r1][v] - BBOX[0]) / RES).astype(int)
        S += np.bincount(k, weights=no2[v], minlength=NX * NY); C += np.bincount(k, minlength=NX * NY)
month_mean = np.where(C >= 3, S / np.maximum(C, 1) * 1e6, np.nan).reshape(NY, NX)   # umol/m2
# annual value = mean of monthly means; GWR: gwr-demo/analysis/gwr.py (checked against mgwr)
`;

export default function Method({ ctx }) {
  const { T, lang, notify, track, params, fmt, cells } = ctx;
  const t = T.m;
  const [copied, setCopied] = useState(false);
  const done = f => { track('download', { f }); notify(T.downloaded, 'download'); };
  const B = D.meta.bbox, R = D.meta.res;
  const cellsCsv = () => {
    if (!cells) return;
    const g = cells.gwr[String(D.gwr.stable)];
    const rows = [['lon_center', 'lat_center', 'country', 'no2_2025_umol_m2', 'major_roads_km_per_km2', 'industrial_land_pct', 'population_per_km2_worldpop2020',
      'ols_residual', ...VARS.map(v => 'gwr_' + v + '_effect'), ...VARS.map(v => 'gwr_' + v + '_significant'), 'local_r2', 'condition_number', 'gwr_residual']];
    for (let i = 0; i < cells.n; i++) {
      rows.push([(B[0] + (cells.c[i] + 0.5) * R).toFixed(4), (B[3] - (cells.r[i] + 0.5) * R).toFixed(4), C3[cells.ctry[i]], cells.no2[i], cells.roads[i], cells.ind[i], cells.popd[i],
        cells.olsRes[i], ...VARS.map((v, k) => g.e[k][i]), ...VARS.map((v, k) => g.s[k][i]), g.lr2[i], g.cn[i], g.res[i]]);
    }
    download('air-no2-gwr-cells-0125deg.csv', rows); done('cells');
  };
  const countriesCsv = () => {
    const rows = [['country', 'cells', 'area_km2', 'no2_area_mean', 'no2_population_weighted', 'no2_p90', 'major_roads_km_per_km2', 'industrial_land_pct', 'population_per_km2',
      'population_worldpop2020', 'population_eurostat', 'eurostat_year', ...VARS.map(v => 'gwr_' + v + '_median'), ...VARS.map(v => 'gwr_' + v + '_significant_share'), 'local_r2_median']];
    D.countries.forEach(c => rows.push([cName(c.a3, 'en'), c.n, c.area, c.no2, c.no2Pop, c.no2p90, c.roads, c.ind, c.popd, c.pop, c.est ? c.est.pop : '', c.est ? c.est.year : '', ...c.eff, ...c.sig, c.lr2]));
    download('air-no2-countries.csv', rows); done('countries');
  };
  const modelsCsv = () => {
    const O = D.ols;
    const rows = [['model', 'bandwidth_neighbours', 'radius_km', 'r2', 'aicc', 'moran_i_residuals', 'mean_abs_error', ...VARS.flatMap(v => [v + '_median', v + '_p10', v + '_p90', v + '_significant_share'])]];
    rows.push(['OLS', '', '', O.R2, O.aicc, O.moran, O.mae, ...VARS.flatMap((v, k) => [O.eff[k], '', '', O.p[k + 1] < 0.05 ? 1 : 0])]);
    MODELS.forEach(m => rows.push(['GWR' + (m.opt ? ' (AICc optimum)' : '') + (m.stable ? ' (regional)' : ''), m.bw, m.km, m.R2, m.aicc, m.moran, m.mae, ...m.vars.flatMap(v => [v.med, v.p10, v.p90, v.sig])]));
    download('air-no2-models.csv', rows); done('models');
  };
  const copy = () => { try { navigator.clipboard.writeText(PY); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy_code'); } catch { /* немає доступу до буфера */ } };
  const rowsC = D.countries.slice().sort((a, b) => b.pop - a.pop);
  return (
    <>
      <Panel title={t.srcTitle} sub={t.srcSub}>
        <div className="scroll">
          <table className="aq-src">
            <thead><tr>{t.cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{t.src(fmt).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </Panel>
      <div className="grid sm-two">
        <Panel title={t.stepsTitle}>
          <ol className="aq-steps">{t.steps.map((s, j) => <li key={j}><b>{s[0]}</b> {s[1]}</li>)}</ol>
        </Panel>
        <Panel title={t.cavTitle}>
          <ul className="oe-caveats">{t.caveats.map((c, j) => <li key={j}>{c}</li>)}</ul>
        </Panel>
      </div>
      <Panel title={t.fTitle}>
        <div className="oe-methods">{t.formulas.map((f, j) => <div key={j} className="oe-m"><b>{f[0]}</b><p>{f[2]}</p><code className="oe-formula">{f[1]}</code></div>)}</div>
      </Panel>
      <Panel title={t.qTitle}>
        <div className="grid sm-two" style={{ gap: 14 }}>
          <div>
            <h4 className="aq-h4">{t.natTitle}</h4>
            <div className="scroll">
              <table className="aq-src">
                <thead><tr>{t.natCols.map(c => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{rowsC.map(c => <tr key={c.a3}><td>{cName(c.a3, lang)}</td><td>{fmt.num(c.pop / 1e6, 2)}</td><td>{c.est ? fmt.num(c.est.pop / 1e6, 2) + ' (' + c.est.year + ')' : '·'}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="oe-note">{t.natNote}</p>
          </div>
          <div>
            <h4 className="aq-h4">{t.chgTitle}</h4>
            <div className="scroll">
              <table className="aq-src">
                <thead><tr>{t.chgCols.map(c => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{rowsC.map(c => <tr key={c.a3}><td>{cName(c.a3, lang)}</td><td>{fmt.signed(c.chgTest.augDec, 1)}%</td><td>{fmt.signed(c.chgTest.augNov, 1)}%</td></tr>)}</tbody>
              </table>
            </div>
            <p className="oe-note">{t.chgNote(fmt)}</p>
          </div>
        </div>
        <div className="oe-methods" style={{ marginTop: 14 }}>{t.q(fmt).map((q, j) => <div key={j} className="oe-m"><b>{q[0]}</b><p>{q[1]}</p></div>)}</div>
      </Panel>
      <Panel title={t.filesTitle} sub={t.filesSub} id="files" className={params.files ? 'oe-flash' : ''}>
        <div className="oe-files">
          <Button icon="download" kind="primary" onClick={cellsCsv} disabled={!cells}>{t.fCells}</Button>
          <Button icon="download" onClick={countriesCsv}>{t.fCountries}</Button>
          <Button icon="download" onClick={modelsCsv}>{t.fModels}</Button>
        </div>
        <div className="oe-code-h"><b>{t.codeTitle}</b><Button icon="file" onClick={copy}>{copied ? T.copiedCode : T.copyCode}</Button></div>
        <pre className="oe-code"><code>{PY}</code></pre>
        <p className="oe-note">{t.codeNote} <a href="https://planetarycomputer.microsoft.com/dataset/sentinel-5p-l2-netcdf" target="_blank" rel="noopener">Sentinel-5P L2</a> · <a href="https://download.geofabrik.de/" target="_blank" rel="noopener">Geofabrik</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://www.worldpop.org/" target="_blank" rel="noopener">WorldPop</a> · <a href="https://ec.europa.eu/eurostat/databrowser/view/demo_gind/default/table" target="_blank" rel="noopener">Eurostat</a></p>
      </Panel>
    </>
  );
}
