// Дані й методика: джерела, кроки, формули, застереження, файли CSV і код Python для води з Sentinel-1.
import { useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { D } from '../common.jsx';

export const PY = `# Water in the upper Dniester valley from Sentinel-1 RTC (Microsoft Planetary Computer): VV backscatter below -18 dB.
import numpy as np, planetary_computer as pc, pystac_client, rasterio
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_origin

BBOX = (23.25, 49.28, 24.20, 49.68)                       # valley window, lon/lat
GRID = dict(crs='EPSG:32635', transform=from_origin(227280, 5509820, 20, 20), width=3537, height=2374)

cat = pystac_client.Client.open('https://planetarycomputer.microsoft.com/api/stac/v1', modifier=pc.sign_inplace)
items = cat.search(collections=['sentinel-1-rtc'], bbox=BBOX, datetime='2021-03-12/2021-03-16').item_collection()
for it in items:
    vv = np.zeros((GRID['height'], GRID['width']), 'float32')
    # overview level 0 = 20 m, so the 10 m image is not read in full
    with rasterio.open(it.assets['vv'].href, OVERVIEW_LEVEL=0) as src, \\
         WarpedVRT(src, resampling=Resampling.average, src_nodata=-32768, nodata=-32768, **GRID) as v:
        a = v.read(1)
    ok = a > 0
    db = 10 * np.log10(np.where(ok, a, np.nan))
    water = ok & (db < -18)                                  # open water is dark for the radar
    print(it.id[:33], 'covered km2:', round(ok.sum() * 4e-4), 'water km2:', round(water.sum() * 4e-4, 1))`;

export default function Method({ ctx }) {
  const { T, track, params, fmt, assetBase } = ctx;
  const t = T.m;
  const [copied, setCopied] = useState(false);
  const copy = () => { try { navigator.clipboard.writeText(PY); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy_code'); } catch { /* немає доступу до буфера */ } };
  const files = [['daily.csv', t.fDaily], ['runoff_models.csv', t.fRunoff], ['water_models.csv', t.fWater], ['snow_validation.csv', t.fSnow], ['winters.csv', t.fWinters]];
  return (
    <>
      <Panel title={t.srcTitle} sub={t.srcSub}>
        <div className="scroll">
          <table className="sf-src">
            <thead><tr>{t.cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{t.src(fmt).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </Panel>
      <div className="grid sm-two">
        <Panel title={t.stepsTitle}>
          <ol className="sf-steps">{t.steps(fmt).map((s, j) => <li key={j}><b>{s[0]}</b> {s[1]}</li>)}</ol>
        </Panel>
        <Panel title={t.cavTitle}>
          <ul className="oe-caveats">{t.caveats(fmt).map((c, j) => <li key={j}>{c}</li>)}</ul>
        </Panel>
      </div>
      <Panel title={t.fTitle}>
        <div className="oe-methods">{t.formulas.map((f, j) => <div key={j} className="oe-m"><b>{f[0]}</b><p>{f[2]}</p><code className="oe-formula">{f[1]}</code></div>)}</div>
      </Panel>
      <Panel title={t.filesTitle} sub={t.filesSub} id="files" className={params.files ? 'oe-flash' : ''}>
        <div className="oe-files">
          {files.map(([f, lab], j) => (
            <a key={f} className={'btn ' + (j ? 'btn-ghost' : 'btn-primary')} href={assetBase + 'data/dniester/' + f} download={'dniester-' + f} onClick={() => track('download', { f })}>
              <span>{lab}</span>
            </a>
          ))}
        </div>
        <div className="oe-code-h"><b>{t.codeTitle}</b><Button icon="file" onClick={copy}>{copied ? T.copiedCode : T.copyCode}</Button></div>
        <pre className="oe-code"><code>{PY}</code></pre>
        <p className="oe-note">{t.codeNote} <a href="https://planetarycomputer.microsoft.com/dataset/sentinel-1-rtc" target="_blank" rel="noopener">Sentinel-1 RTC</a> · <a href="https://planetarycomputer.microsoft.com/dataset/sentinel-2-l2a" target="_blank" rel="noopener">Sentinel-2 L2A</a> · <a href="https://planetarycomputer.microsoft.com/dataset/modis-10A1-061" target="_blank" rel="noopener">MODIS 10A1</a> · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo (ERA5)</a> · <a href="https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily" target="_blank" rel="noopener">GHCN-Daily</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p>
      </Panel>
    </>
  );
}
