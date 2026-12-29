"""Перевірка доступу до джерел для демо весняної повені (Бебжа): IMGW, Planetary Computer, HydroSHEDS, SMHI.
Запуск лише в GitHub Actions (flood-data.yml, задача probe): мережа сесії до цих сервісів закрита.
Вихід: raw/log_probe.txt."""
import sys, json, re, time, traceback
from pathlib import Path
import requests

HERE = Path(__file__).resolve().parent
LOG = HERE / 'raw' / 'log_probe.txt'
LOG.parent.mkdir(parents=True, exist_ok=True)
BBOX = [21.8, 53.1, 23.75, 54.3]


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(s + '\n')


def listing(url, n=60):
    try:
        r = requests.get(url, timeout=60)
        names = re.findall(r'href="([^"?/][^"]*)"', r.text)
        log('LIST', url, r.status_code, len(names), names[:n])
        return names
    except Exception as e:
        log('LIST FAIL', url, type(e).__name__, e)
        return []


def head(url):
    try:
        r = requests.head(url, timeout=60, allow_redirects=True)
        log('HEAD', url, r.status_code, r.headers.get('content-length'), r.headers.get('content-type'))
    except Exception as e:
        log('HEAD FAIL', url, type(e).__name__, e)


def imgw():
    base = 'https://danepubliczne.imgw.pl/data/dane_pomiarowo_obserwacyjne/'
    listing(base)
    hyd = listing(base + 'dane_hydrologiczne/')
    years = listing(base + 'dane_hydrologiczne/dobowe/', 200)
    yrs = sorted(int(y.strip('/')) for y in years if re.fullmatch(r'\d{4}/?', y))
    log('hydro dobowe years', yrs[:3], '...', yrs[-5:])
    if yrs:
        last = yrs[-1]
        files = listing(base + f'dane_hydrologiczne/dobowe/{last}/', 50)
        # перший файл: подивитися формат
        z = [f for f in files if f.endswith('.zip')]
        if z:
            import zipfile, io
            r = requests.get(base + f'dane_hydrologiczne/dobowe/{last}/' + z[0], timeout=120)
            zz = zipfile.ZipFile(io.BytesIO(r.content))
            for nm in zz.namelist()[:3]:
                raw = zz.read(nm)
                txt = raw.decode('cp1250', 'replace')
                lines = txt.splitlines()
                log('ZIP', z[0], nm, len(raw), len(lines))
                for ln in lines[:3]:
                    log('   ', ln)
                bie = [ln for ln in lines if 'BIEBRZA' in ln.upper() or 'BURZYN' in ln.upper()]
                log('   biebrza rows', len(bie))
                for ln in bie[:12]:
                    log('   B', ln)
    listing(base + 'dane_hydrologiczne/dobowe/2021/', 50)
    for sub in ['dane_meteorologiczne/', 'dane_meteorologiczne/dobowe/', 'dane_meteorologiczne/dobowe/klimat/',
                'dane_meteorologiczne/dobowe/synop/', 'dane_meteorologiczne/dobowe/opad/',
                'dane_meteorologiczne/dobowe/klimat/2021/', 'dane_meteorologiczne/dobowe/synop/2021/',
                'dane_meteorologiczne/dobowe/opad/2021/']:
        listing(base + sub, 80)
    for sub in ['dane_hydrologiczne/', 'dane_hydrologiczne/zjawiska_lodowe/', 'dane_hydrologiczne/miesieczne/']:
        listing(base + sub, 40)
    # опис форматів
    for nm in ['dane_hydrologiczne/dobowe/info.txt', 'dane_hydrologiczne/dobowe/codz_info.txt']:
        try:
            r = requests.get(base + nm, timeout=60)
            log('INFO', nm, r.status_code)
            if r.ok:
                log(r.content.decode('cp1250', 'replace')[:1500])
        except Exception as e:
            log('INFO FAIL', nm, e)


def pc():
    import pystac_client, planetary_computer as pcs, rasterio
    from rasterio.windows import from_bounds
    from rasterio.warp import transform_bounds
    cat = pystac_client.Client.open('https://planetarycomputer.microsoft.com/api/stac/v1', modifier=pcs.sign_inplace)
    for col, dt in [('sentinel-1-rtc', '2021-03-01/2021-03-20'), ('sentinel-1-grd', '2021-03-01/2021-03-20'),
                    ('sentinel-2-l2a', '2021-03-01/2021-04-30'), ('modis-10A1-061', '2021-03-01/2021-03-05'),
                    ('cop-dem-glo-30', None), ('jrc-gsw', None), ('esa-worldcover', None), ('landsat-c2-l2', '2021-03-01/2021-04-30'),
                    ('modis-10A2-061', '2021-03-01/2021-03-20'), ('alos-palsar-mosaic', None), ('io-lulc-annual-v02', None),
                    ('hgb', None), ('era5-pds', '2021-03-01/2021-03-05')]:
        try:
            kw = dict(collections=[col], bbox=BBOX, max_items=200)
            if dt:
                kw['datetime'] = dt
            items = list(cat.search(**kw).items())
            log('PC', col, len(items), [i.id for i in items[:4]])
            if items:
                it = items[0]
                log('   assets', list(it.assets.keys())[:20])
                log('   props', {k: it.properties.get(k) for k in list(it.properties)[:25]})
                # спроба прочитати маленьке вікно першого растрового асету
                for k, a in it.assets.items():
                    if a.media_type and 'tiff' in a.media_type:
                        try:
                            with rasterio.open(a.href) as ds:
                                log('   read', k, ds.crs, ds.res, ds.width, ds.height, ds.dtypes[0], 'gcps' if ds.gcps[0] else '')
                                if ds.crs:
                                    b = transform_bounds('EPSG:4326', ds.crs, 22.3, 53.3, 22.6, 53.5)
                                    w = from_bounds(*b, ds.transform)
                                    arr = ds.read(1, window=w, boundless=True)
                                    log('   window', arr.shape, float(arr.mean()) if arr.size else None)
                        except Exception as e:
                            log('   read FAIL', k, type(e).__name__, str(e)[:300])
                        break
        except Exception as e:
            log('PC FAIL', col, type(e).__name__, str(e)[:300])


def others():
    for u in ['https://data.hydrosheds.org/file/HydroBASINS/standard/hybas_eu_lev01-12_v1c.zip',
              'https://data.hydrosheds.org/file/HydroRIVERS/HydroRIVERS_v10_eu_shp.zip',
              'https://data.hydrosheds.org/file/hydrosheds-v1-dir/hyd_eu_dir_15s.zip',
              'https://data.hydrosheds.org/file/hydrosheds-v1-acc/hyd_eu_acc_15s.zip',
              'https://opendata-download-hydroobs.smhi.se/api/version/1.0/parameter/1.json',
              'https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M&community=AG&longitude=22.5&latitude=53.4&start=20210101&end=20210105&format=JSON',
              'https://knmi-ecad-assets-prd.s3.amazonaws.com/ensembles/data/Grid_0.1deg_reg_ensemble/tg_ens_mean_0.1deg_reg_v30.0e.nc',
              'https://knmi-ecad-assets-prd.s3.amazonaws.com/ensembles/data/Grid_0.1deg_reg_ensemble/rr_ens_mean_0.1deg_reg_v30.0e.nc',
              'https://knmi-ecad-assets-prd.s3.amazonaws.com/ensembles/data/Grid_0.1deg_reg_ensemble/tg_ens_mean_0.1deg_reg_v29.0e.nc',
              'https://dane.gov.pl/pl/dataset/1916', 'https://www.kzgw.gov.pl/']:
        head(u)


if __name__ == '__main__':
    for fn in (imgw, pc, others):
        try:
            fn()
        except Exception:
            log('FAIL', fn.__name__, traceback.format_exc()[-1500:])
