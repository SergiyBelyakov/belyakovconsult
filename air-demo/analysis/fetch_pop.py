"""Населення: GHSL GHS-POP R2023A, епоха 2025, 30″ (JRC, CC BY 4.0), а якщо сервіс JRC недоступний, WorldPop 2020 1 км
(з поправкою на оцінки ООН, CC BY 4.0), сума за клітинками 0,125°; і для звірки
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


WORLDPOP = 'https://data.worldpop.org/GIS/Population/Global_2000_2020_1km_UNadj/2020/{iso}/{low}_ppp_2020_1km_Aggregated_UNadj.tif'
ISO = ['UKR', 'POL', 'SVK', 'HUN', 'ROU', 'MDA']


def curl(url, path, ua='Mozilla/5.0 (belyakovconsult-data-demo)'):
    import subprocess
    r = subprocess.run(['curl', '-4', '-L', '-sS', '--retry', '4', '--retry-all-errors', '--connect-timeout', '30', '-w', '%{http_code} %{content_type} %{size_download}',
                        '-A', ua, '-o', str(path), url], capture_output=True, text=True)
    log('завантаження', url.split('/')[-1], r.returncode, r.stdout.strip(), r.stderr.strip()[:200])
    return r.returncode == 0 and path.exists() and path.stat().st_size > 10000


def add_raster(path, dst, meta_list, label):
    with rasterio.open(path) as src:
        nod = src.nodata
        win = rasterio.windows.from_bounds(BBOX[0] - 0.2, BBOX[1] - 0.2, BBOX[2] + 0.2, BBOX[3] + 0.2, src.transform)
        win = win.intersection(rasterio.windows.Window(0, 0, src.width, src.height)).round_offsets().round_lengths()
        a = src.read(1, window=win).astype(np.float64)
        if nod is not None:
            a[a == nod] = 0
        a[~np.isfinite(a) | (a < 0)] = 0
        part = np.zeros_like(dst)
        reproject(a, part, src_transform=src.window_transform(win), src_crs=src.crs, dst_transform=from_origin(BBOX[0], BBOX[3], RES, RES),
                  dst_crs='EPSG:4326', resampling=Resampling.sum, src_nodata=None, dst_nodata=None)
        dst += part
        meta_list.append({'file': label, 'crs': str(src.crs), 'res': list(src.res), 'nodata': nod, 'sum_in_grid': round(float(part.sum()))})


def main():
    t0 = time.time()
    dst = np.zeros((NY, NX), np.float64)
    used, metas = None, []
    zp = Path('/tmp/ghs_pop.zip')
    if curl(URL, zp) and zipfile.is_zipfile(zp):
        tif = next(n for n in zipfile.ZipFile(zp).namelist() if n.lower().endswith('.tif'))
        add_raster(f'/vsizip/{zp}/{tif}', dst, metas, tif)
        used = {'source': 'GHSL GHS-POP R2023A, epoch 2025, 30 arcsec (European Commission, Joint Research Centre)', 'url': URL,
                'licence': 'CC BY 4.0; Schiavina M., Freire S., Carioli A., MacManus K. (2023): GHS-POP R2023A. European Commission, JRC. doi:10.2905/2FF68A52-5B5B-4A22-8F40-C41DA8332CFE'}
    else:
        log('GHSL недоступний (сервіс JRC повідомляє про перерву), беру WorldPop 2020 1 км з поправкою на оцінки ООН')
        urls = []
        for iso in ISO:
            url = WORLDPOP.format(iso=iso, low=iso.lower()); tif = Path(f'/tmp/wp_{iso}.tif')
            if not curl(url, tif):
                raise RuntimeError('WorldPop недоступний: ' + url)
            add_raster(tif, dst, metas, url.split('/')[-1]); urls.append(url)
        used = {'source': 'WorldPop Global 2000-2020 1 km UN-adjusted, 2020 (University of Southampton)', 'urls': urls,
                'licence': 'CC BY 4.0; WorldPop (www.worldpop.org), School of Geography and Environmental Science, University of Southampton (2020). doi:10.5258/SOTON/WP00671',
                'note': 'GHSL (jeodpp.jrc.ec.europa.eu) was unavailable on the fetch date: "This service is temporarily unavailable until 4 January."'}
    log('сума населення в сітці', round(dst.sum()), metas)
    np.savez_compressed(OUT / 'pop_cells.npz', pop=dst)
    meta = {'rasters': metas, **used}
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
    src = {**meta,
           'national_statistics': {'url': EUROSTAT, 'dataset': 'Eurostat demo_gind, population on 1 January', 'ok': est is not None},
           'fetched_at': dt.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'), 'grid': {'bbox': BBOX, 'res': RES}}
    (HERE / 'raw' / f'sources_{TASK}.json').write_text(json.dumps(src, ensure_ascii=False, indent=1), encoding='utf8')
    log(f'готово за {time.time() - t0:.0f} с')


if __name__ == '__main__':
    main()
