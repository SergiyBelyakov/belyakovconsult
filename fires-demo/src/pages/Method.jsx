// Дані й методика: джерела з архівами FIRMS і знімками Sentinel-2, кроки обробки, методи, застереження, перевірки якості, файли й код.
import { useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { D, C, REG, YEARS, VYEARS, TYEARS, cName, rName, sum } from '../common.jsx';
import { facts } from '../facts.js';

const csvCell = v => (v == null ? '' : /[",\n;]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
function download(name, rows) {
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export const PY = `# Reproduce the core of the study (Python 3.11+: pandas, pyarrow, scipy). Run where firms.modaps.eosdis.nasa.gov is reachable.
import io, zipfile, requests, numpy as np, pandas as pd
from scipy import stats

FIRMS = "https://firms.modaps.eosdis.nasa.gov/data/country/zips"
def modis_year(year):
    """MODIS C6.1 archive for one year: one CSV per country inside the zip."""
    z = zipfile.ZipFile(io.BytesIO(requests.get(f"{FIRMS}/modis_{year}_all_countries.zip", timeout=900).content))
    cols = ["latitude", "longitude", "acq_date", "satellite", "confidence", "frp", "daynight", "type"]
    df = pd.concat(pd.read_csv(z.open(n), usecols=cols) for n in z.namelist() if n.endswith(".csv"))
    return df[(df["type"] == 0) & (df["confidence"] >= 30)]          # presumed vegetation fires only

# yearly detections per 1 degree cell (Terra + Aqua, 2003-2025)
cells = {}
for y in range(2003, 2026):
    d = modis_year(y)
    cell = (np.floor(d.latitude + 90) * 360 + np.floor(d.longitude + 180)).astype(int)
    cells[y] = cell.value_counts()
Y = pd.DataFrame(cells).fillna(0)                                    # cells x years

# Theil-Sen slope (% of the mean per year) and Mann-Kendall test, then Benjamini-Hochberg FDR across cells
Y = Y[(Y.mean(axis=1) >= 10) & ((Y > 0).sum(axis=1) >= 15)]
years = np.arange(Y.shape[1])
slope = Y.apply(lambda r: stats.theilslopes(r.values, years)[0], axis=1) / Y.mean(axis=1) * 100
p = Y.apply(lambda r: stats.kendalltau(years, r.values).pvalue, axis=1)   # Kendall tau = Mann-Kendall for trend
q = stats.false_discovery_control(p.values)
print("cells tested:", len(Y), "significant decline:", ((q < 0.05) & (slope < 0)).sum(), "increase:", ((q < 0.05) & (slope > 0)).sum())

# dNBR from Copernicus Sentinel-2 L2A (Earth Search on AWS, no account needed): pre and post fire
# NBR = (B8A - B12) / (B8A + B12); dNBR = NBR_pre - NBR_post; >= 0.27 moderate or high severity (Key & Benson)
`;

export default function Method({ ctx }) {
  const { T, lang, notify, track, params, fmt } = ctx;
  const t = T.m, F = facts();
  const [copied, setCopied] = useState(false);
  const done = f => { track('download', { f }); notify(T.downloaded, 'download'); };
  // Sentinel-2: скільки сцен використано в композитах і за які роки
  const s2Items = D.cases.flatMap(c => c.pre.items.concat(c.post.items));
  const nScenes = s2Items.length;
  const s2Y = [...new Set(s2Items.map(id => id.split('_')[2].slice(0, 4)))].sort();
  const s2Years = s2Y.length > 1 ? s2Y[0] + '-' + s2Y[s2Y.length - 1] : s2Y[0] || '';
  const countriesCsv = () => {
    const head = ['iso3', 'country', 'region', 'area_km2', ...YEARS.map(y => 'modis_' + y), ...VYEARS.map(y => 'viirs_' + y), 'detections_per_1000km2_year',
      'trend_pct_per_year', 'mann_kendall_p', 'fdr_q', 'record_year', 'anomalous_months', 'static_sources_2003_2025', 'mean_frp_mw', 'day_share', ...T.monthsShort.map((m, k) => 'month_' + (k + 1))];
    const rows = C.map((c, i) => [c.id, cName(i, lang), rName(c.reg, lang), c.area, ...c.n, ...c.v, c.dens, c.tr?.s, c.tr?.p, c.tr?.q, c.rec, c.anom, c.st2, c.frp, c.day, ...c.clim]);
    download('firms-countries-2003-2025.csv', [head, ...rows]); done('countries');
  };
  const regionsCsv = () => {
    const rows = [['region', 'year', 'modis_detections']];
    REG.forEach((r, i) => YEARS.forEach((y, k) => rows.push([rName(i, lang), y, r.n[k]])));
    YEARS.forEach((y, k) => rows.push([T.prof.world, y, D.global.n[k]]));
    download('firms-regions-2003-2025.csv', rows); done('regions');
  };
  const anomCsv = () => {
    const rows = [['iso3', 'country', 'year', 'month', 'detections', 'median_same_month', 'ratio', 'robust_z', 'excess']];
    D.anom.forEach(a => rows.push([a.id, cName(C.findIndex(c => c.id === a.id), lang), a.y, a.m, a.x, a.med, a.ratio, a.z, a.excess]));
    download('firms-anomalous-months.csv', rows); done('anomalies');
  };
  const casesCsv = () => {
    const rows = [['case', 'pre_date', 'post_date', 'burned_dnbr_ge_0_10_ha', 'burned_dnbr_ge_0_27_ha', 'linked_to_firms_ha', 'unlinked_ge_0_27_ha', 'viirs_detections', 'viirs_on_burned_share', 'burned_within_750m_of_viirs_share', 'valid_share', 'sentinel2_items']];
    D.cases.forEach(c => rows.push([c.id, c.pre.date, c.post.date, c.burned_ha, c.burned27_ha, c.linked_total_ha, c.unlinked27_ha, c.viirs_n, c.viirs_on_burned, c.burned27_near_viirs_750, c.valid_share, c.pre.items.concat(c.post.items).join(' ')]));
    download('sentinel2-burn-scars.csv', rows); done('cases');
  };
  const copy = () => { try { navigator.clipboard.writeText(PY); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy_code'); } catch { /* немає доступу до буфера */ } };
  const src = D.meta.sources;
  const modis = src.filter(s => s.url.includes('/modis_')), viirs = src.filter(s => s.url.includes('viirs-snpp_'));
  return (
    <>
      <Panel title={t.srcTitle} sub={t.srcSub(fmt.big(D.meta.rows), D.meta.snapshot)}>
        <div className="scroll">
          <table className="data-table fw-src" style={{ minWidth: 0 }}>
            <thead><tr><th>{t.cSource}</th><th>{t.cWhat}</th><th>{t.cYears}</th><th>{t.cRows}</th></tr></thead>
            <tbody>
              <tr className="plain-row"><td>NASA FIRMS · MODIS C6.1</td><td>{t.sModis}</td><td>{TYEARS[0]}-{TYEARS[TYEARS.length - 1]}</td><td>{fmt.big(D.meta.rowsModis)}</td></tr>
              <tr className="plain-row"><td>NASA FIRMS · VIIRS S-NPP 375 m</td><td>{t.sViirs}</td><td>{VYEARS[0]}-{VYEARS[VYEARS.length - 1]}</td><td>{fmt.big(D.meta.rowsViirs)}</td></tr>
              <tr className="plain-row"><td>Copernicus Sentinel-2 L2A</td><td>{t.sS2}</td><td>{s2Years}</td><td>{fmt.int(nScenes)} {t.scenes(nScenes)}</td></tr>
              <tr className="plain-row"><td>Natural Earth 10m</td><td>{t.sNe}</td><td>5.1</td><td>·</td></tr>
            </tbody>
          </table>
        </div>
        <details className="oe-note"><summary>{t.archives(modis.length + viirs.length)}</summary>
          <div className="scroll"><table className="fw-src"><tbody>{src.filter(s => s.url.includes('/zips/')).map(s => <tr key={s.url}><td><code>{s.url.split('/').pop()}</code></td><td>{fmt.big(s.rows || 0)}</td><td><code>{(s.sha256 || '').slice(0, 16)}…</code></td></tr>)}</tbody></table></div>
        </details>
        <p className="oe-note">{t.srcNote}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.stepsTitle}>
          <ol className="fw-steps">{t.steps.map((s, j) => <li key={j}><b>{s[0]}</b> {s[1]}</li>)}</ol>
        </Panel>
        <Panel title={t.cavTitle}>
          <ul className="oe-caveats">{t.caveats.map((c, j) => <li key={j}>{c}</li>)}</ul>
        </Panel>
      </div>

      <Panel title={t.qTitle} sub={t.qSub}>
        <div className="oe-kv">
          <span><em>{t.qAssign}</em><b>{D.meta.assign != null ? fmt.pct(D.meta.assign, 1) : '·'}</b><small>{t.qAssignSub}</small></span>
          <span><em>{t.qStatic}</em><b>{fmt.pct(F.stShare, 1)}</b><small>{t.qStaticSub(F.st[0] ? cName(F.st[0].i, lang) : '', F.st[0] ? fmt.pct(F.st[0].sh, 0) : '')}</small></span>
          <span><em>{t.qRatio}</em><b>{fmt.num(F.r13, 2)} → {fmt.num(F.rLast, 2)}</b><small>{t.qRatioSub}</small></span>
          <span><em>{t.qCells}</em><b>{fmt.int(F.nCells)}</b><small>{t.qCellsSub(fmt.int(F.landCells))}</small></span>
        </div>
      </Panel>

      <Panel title={t.methTitle} sub={t.methSub}>
        <div className="oe-methods">{t.methods.map((m, j) => <div key={j} className="oe-m"><b>{m[0]}</b><p>{m[1]}</p>{m[2] && <code className="oe-formula">{m[2]}</code>}</div>)}</div>
      </Panel>

      <Panel title={t.filesTitle} sub={t.filesSub} id="files" className={params.files ? 'oe-flash' : ''}>
        <div className="oe-files">
          <Button icon="download" kind="primary" onClick={countriesCsv}>{t.fCountries}</Button>
          <Button icon="download" onClick={regionsCsv}>{t.fRegions}</Button>
          <Button icon="download" onClick={anomCsv}>{t.fAnom}</Button>
          <Button icon="download" onClick={casesCsv}>{t.fCases}</Button>
        </div>
        <div className="oe-code-h"><b>{t.codeTitle}</b><Button icon="file" onClick={copy}>{copied ? T.copiedCode : T.copyCode}</Button></div>
        <pre className="oe-code"><code>{PY}</code></pre>
        <p className="oe-note">{t.codeNote} <a href="https://firms.modaps.eosdis.nasa.gov/" target="_blank" rel="noopener">NASA FIRMS</a> · <a href="https://dataspace.copernicus.eu/" target="_blank" rel="noopener">Copernicus</a> · <a href="https://www.earthdata.nasa.gov/engage/open-data-services-software-policies" target="_blank" rel="noopener">{t.licNasa}</a> · <a href="https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice" target="_blank" rel="noopener">{t.licCop}</a></p>
      </Panel>
    </>
  );
}
