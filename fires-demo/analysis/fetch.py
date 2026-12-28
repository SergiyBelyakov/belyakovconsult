"""Дані для демо «Пожежі світу» (/cases/world-fires/): NASA FIRMS і Copernicus Sentinel-2.

Запускається в GitHub Actions (workflow .github/workflows/fires-data.yml), бо мережа сесії до
firms.modaps.eosdis.nasa.gov і AWS закрита. Що робити, задає аргумент: probe (перевірка джерел).
Результат пишеться в fires-demo/analysis/raw/ і комітиться в гілку.

Запуск: python fires-demo/analysis/fetch.py probe <тека geojson Natural Earth>
"""
import io, json, sys, time, zipfile
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
RAW = HERE / 'raw'
RAW.mkdir(exist_ok=True)
UA = {'User-Agent': 'belyakovconsult-data-lab (+https://www.belyakovconsult.com)'}
FIRMS = 'https://firms.modaps.eosdis.nasa.gov'
LOG = []


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    LOG.append(s)


def head(url):
    try:
        r = requests.get(url, headers={**UA, 'Range': 'bytes=0-511'}, timeout=60, stream=True)
        size = r.headers.get('Content-Range', '') or r.headers.get('Content-Length', '')
        body = r.raw.read(512)
        r.close()
        return r.status_code, size, r.headers.get('Content-Type', ''), body[:200]
    except Exception as e:
        return 'ERR', '', '', str(e)[:200].encode()


def probe(nev):
    t0 = time.time()
    cands = [
        f'{FIRMS}/data/country/zips/modis_2024_all_countries.zip',
        f'{FIRMS}/data/world/zips/modis_2024_all_countries.zip',
        f'{FIRMS}/data/country/modis/2024/modis_2024_Ukraine.csv',
        f'{FIRMS}/data/country/viirs-snpp/2023/viirs-snpp_2023_Greece.csv',
        f'{FIRMS}/data/country/zips/viirs-snpp_2023_all_countries.zip',
        f'{FIRMS}/data/country/viirs-snpp/2020/viirs-snpp_2020_Ukraine.csv',
        f'{FIRMS}/data/country/viirs-snpp/2020/viirs-snpp_2020_Australia.csv',
        f'{FIRMS}/data/country/modis/2003/modis_2003_Ukraine.csv',
        f'{FIRMS}/data/country/zips/modis_2003_all_countries.zip',
        f'{FIRMS}/data/country/zips/modis_2025_all_countries.zip',
        f'{FIRMS}/data/country/zips/modis_2026_all_countries.zip',
        f'{FIRMS}/data/country/zips/viirs-snpp_2025_all_countries.zip',
    ]
    for u in cands:
        st, size, ct, body = head(u)
        log('URL', st, size, ct, u, '|', body[:80])

    # повний річний архів MODIS 2024: склад і стовпці
    url = f'{FIRMS}/data/country/zips/modis_2024_all_countries.zip'
    t = time.time()
    r = requests.get(url, headers=UA, timeout=600)
    log('download', r.status_code, len(r.content), 'bytes', round(time.time() - t, 1), 's')
    if r.status_code == 200:
        z = zipfile.ZipFile(io.BytesIO(r.content))
        names = z.namelist()
        log('members', len(names), names[:8], names[-3:])
        tot = 0
        import pandas as pd
        cols = None
        for n in names:
            if not n.endswith('.csv'):
                continue
            df = pd.read_csv(z.open(n))
            tot += len(df)
            if cols is None:
                cols = list(df.columns)
                log('columns', cols)
                log(df.head(3).to_string())
            if 'Ukraine' in n or 'Russia' in n:
                log(n, len(df), 'lat', df.latitude.min(), df.latitude.max(), 'lon', df.longitude.min(), df.longitude.max())
                if 'type' in df:
                    log(' type', df['type'].value_counts().to_dict())
                log(' sat', df.satellite.value_counts().to_dict(), 'conf', df.confidence.min(), df.confidence.max(), 'ver', df.version.unique()[:3])
                crimea = df[(df.latitude.between(44.4, 46.0)) & (df.longitude.between(32.5, 36.6))]
                log(' у прямокутнику Криму', len(crimea))
        log('усього рядків 2024', tot)

    # Sentinel-2 L2A через Earth Search (AWS, без облікового запису)
    try:
        from pystac_client import Client
        cat = Client.open('https://earth-search.aws.element84.com/v1')
        for dates in ['2023-08-01/2023-08-18', '2023-09-05/2023-09-30']:
            s = cat.search(collections=['sentinel-2-l2a'], bbox=[25.70, 40.82, 26.40, 41.25], datetime=dates,
                           query={'eo:cloud_cover': {'lt': 30}}, max_items=40)
            items = list(s.items())
            log('S2', dates, len(items))
            for it in items[:12]:
                p = it.properties
                log(' ', it.id, p.get('datetime'), 'cloud', p.get('eo:cloud_cover'), 'tile', p.get('mgrs:utm_zone'), p.get('mgrs:latitude_band'), p.get('mgrs:grid_square'),
                    'epsg', p.get('proj:epsg') or p.get('proj:code'))
            if items:
                it = items[0]
                log(' assets', sorted(it.assets.keys()))
                for k in ('red', 'nir08', 'swir22', 'scl', 'visual'):
                    if k in it.assets:
                        log(' ', k, it.assets[k].href)
                import rasterio
                from rasterio.windows import Window
                t = time.time()
                with rasterio.open(it.assets['swir22'].href) as src:
                    log(' swir22', src.width, src.height, src.crs, src.res, src.dtypes, src.nodata)
                    a = src.read(1, window=Window(0, 0, 512, 512))
                    log(' window mean', float(a.mean()), round(time.time() - t, 1), 's')
    except Exception as e:
        log('S2 ERR', repr(e)[:500])

    # межі Natural Earth
    try:
        g = json.load(open(Path(nev) / 'ne_10m_admin_0_countries_ukr.geojson', encoding='utf8'))
        f0 = g['features'][0]['properties']
        log('NE features', len(g['features']), 'keys', sorted(f0.keys())[:60])
    except Exception as e:
        log('NE ERR', repr(e)[:300])
    log('час', round(time.time() - t0, 1), 's')
    (RAW / 'probe.txt').write_text('\n'.join(LOG), encoding='utf8')


if __name__ == '__main__':
    task = sys.argv[1] if len(sys.argv) > 1 else 'probe'
    nev = sys.argv[2] if len(sys.argv) > 2 else '/tmp/nev/geojson'
    if task == 'probe':
        probe(nev)
    else:
        raise SystemExit(f'невідома задача {task}')
