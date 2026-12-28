"""Населення: GHSL GHS-POP R2023A, епоха 2025, 30″ (JRC, CC BY 4.0), сума за клітинками 0,125°; і для звірки
населення країн на 1 січня з Eurostat (demo_gind, офіційна статистика національних статистичних служб).

Запуск (GitHub Actions, air-data.yml): python air-demo/analysis/fetch_pop.py pop
Вихід: raw/pop/pop_cells.npz (осіб у клітинці), raw/pop/eurostat_population.json, raw/sources_pop.json, raw/log_pop.txt.
"""
import sys, json, time, zipfile, datetime as dt
from pathlib import Path
import numpy as np, requests, rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from common_grid import BBOX, RES, NX, NY

TASK = sys.argv[1] if len(sys.argv) > 1 else 'pop'
HERE = Path(__file__).resolve().parent
OUT = HERE / 'raw' / 'pop'; OUT.mkdir(parents=True, exist_ok=True)
LOG = HERE / 'raw' / f'log_{TASK}.txt'
URL = ('https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2025_GLOBE_R2023A_4326_30ss/V1-0/'
       'GHS_POP_E2025_GLOBE_R2023A_4326_30ss_V1_0.zip')
EUROSTAT = ('https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_gind?format=JSON&lang=EN&indic_de=JAN'
            '&geo=PL&geo=SK&geo=HU&geo=RO&geo=MD&geo=UA&sinceTimePeriod=2018')


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(s + '\n')


def main():
    t0 = time.time()
    zp = Path('/tmp/ghs_pop.zip')
    import subprocess
    for attempt in range(4):
        r = subprocess.run(['curl', '-4', '-L', '-sS', '--retry', '4', '--retry-all-errors', '--connect-timeout', '30', '-w', '%{http_code} %{content_type} %{size_download}',
                            '-A', 'Mozilla/5.0 (belyakovconsult-data-demo)', '-o', str(zp), URL], capture_output=True, text=True)
        log('GHSL спроба', attempt + 1, r.returncode, r.stdout.strip(), r.stderr.strip()[:200])
        if zp.exists() and zipfile.is_zipfile(zp):
            break
        if zp.exists():
            log('не zip, початок відповіді:', zp.read_bytes()[:300])
        time.sleep(20 * (attempt + 1))
    tif = next(n for n in zipfile.ZipFile(zp).namelist() if n.lower().endswith('.tif'))
    log('GHSL завантажено', round(zp.stat().st_size / 2**20), 'МБ', tif)
    dst = np.zeros((NY, NX), np.float64)
    with rasterio.open(f'/vsizip/{zp}/{tif}') as src:
        nod = src.nodata if src.nodata is not None else -200
        win = rasterio.windows.from_bounds(BBOX[0] - 0.2, BBOX[1] - 0.2, BBOX[2] + 0.2, BBOX[3] + 0.2, src.transform).round_offsets().round_lengths()
        a = src.read(1, window=win).astype(np.float64)
        a[a == nod] = 0; a[a < 0] = 0
        tr = src.window_transform(win)
        reproject(a, dst, src_transform=tr, src_crs=src.crs, dst_transform=from_origin(BBOX[0], BBOX[3], RES, RES), dst_crs='EPSG:4326',
                  resampling=Resampling.sum, src_nodata=None, dst_nodata=None)
        meta = {'crs': str(src.crs), 'res': src.res, 'nodata': nod}
    log('сума населення в сітці', round(dst.sum()))
    np.savez_compressed(OUT / 'pop_cells.npz', pop=dst)
    est = None
    try:
        r = requests.get(EUROSTAT, timeout=60); r.raise_for_status(); est = r.json()
        geo = est['dimension']['geo']['category']['index']; tim = est['dimension']['time']['category']['index']
        vals = {}
        ng, nt = len(geo), len(tim)
        for g, gi in geo.items():
            for t, ti in tim.items():
                v = est['value'].get(str(gi * nt + ti))
                if v is not None:
                    vals.setdefault(g, {})[t] = v
        (OUT / 'eurostat_population.json').write_text(json.dumps(vals, ensure_ascii=False, indent=1), encoding='utf8')
        log('Eurostat:', {g: max(v) + ' ' + str(v[max(v)]) for g, v in vals.items()})
    except Exception as e:
        log('Eurostat не вдалося', e)
    src = {'source': 'GHSL GHS-POP R2023A, epoch 2025, 30 arcsec (European Commission, Joint Research Centre)', 'url': URL, 'meta': meta,
           'licence': 'CC BY 4.0; Schiavina M., Freire S., Carioli A., MacManus K. (2023): GHS-POP R2023A - GHS population grid multitemporal (1975-2030). European Commission, JRC. doi:10.2905/2FF68A52-5B5B-4A22-8F40-C41DA8332CFE',
           'national_statistics': {'url': EUROSTAT, 'dataset': 'Eurostat demo_gind, population on 1 January', 'ok': est is not None},
           'fetched_at': dt.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'), 'grid': {'bbox': BBOX, 'res': RES}}
    (HERE / 'raw' / f'sources_{TASK}.json').write_text(json.dumps(src, ensure_ascii=False, indent=1), encoding='utf8')
    log(f'готово за {time.time() - t0:.0f} с')


if __name__ == '__main__':
    main()
