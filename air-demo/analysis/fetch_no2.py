"""Тропосферний NO₂ з Copernicus Sentinel-5P (TROPOMI, L2 OFFL) через Microsoft Planetary Computer: сума й кількість
чистих пікселів (qa_value ≥ 0,75) на сітці 0,125° за один місяць 2025 року.

Запуск (GitHub Actions, air-data.yml): python air-demo/analysis/fetch_no2.py no2-01   (місяць 01..12 року 2025)
    або no2-2021-01 (інший рік для порівняння; для 2018-2022 спершу береться перероблений архів RPRO)
Мережа сесії до Planetary Computer закрита, тож скрипт працює лише в Actions.
Читає з кожного файлу орбіти лише потрібні змінні й рядки сканування над регіоном (HTTP range через fsspec), а не весь
файл (≈ 450 МБ). Вихід: raw/no2/2025-MM.npz (sum, cnt у моль/м²), raw/sources_no2-MM.json, raw/log_no2-MM.txt.
"""
import sys, json, time, datetime as dt, traceback
from pathlib import Path
from multiprocessing import Pool
import numpy as np
from common_grid import BBOX, RES, NX, NY, YEAR

TASK = sys.argv[1] if len(sys.argv) > 1 else 'no2-01'
_p = TASK.split('-')
if len(_p) == 3:
    YEAR, MONTH = int(_p[1]), int(_p[2])
else:
    MONTH = int(_p[1])
HERE = Path(__file__).resolve().parent
OUT = HERE / 'raw' / 'no2'; OUT.mkdir(parents=True, exist_ok=True)
LOG = HERE / 'raw' / f'log_{TASK}.txt'
STAC = 'https://planetarycomputer.microsoft.com/api/stac/v1'
QA_MIN = 75            # qa_value зберігається як 0..100 (scale_factor 0,01); 0,75 рекомендує посібник продукту для тропосферного стовпа


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(s + '\n')


def read_one(href):
    import planetary_computer as pc, fsspec, h5py
    for attempt in range(3):
        try:
            url = pc.sign(href)
            fs = fsspec.filesystem('https')
            with fs.open(url, 'rb', block_size=8 * 2**20, cache_type='blockcache') as f, h5py.File(f, 'r') as h:
                P = h['PRODUCT']
                lat = P['latitude'][0]; lon = P['longitude'][0]
                inside = (lat >= BBOX[1]) & (lat < BBOX[3]) & (lon >= BBOX[0]) & (lon < BBOX[2])
                rows = np.where(inside.any(1))[0]
                if not len(rows):
                    return href, None, None, 0, 0
                r0, r1 = int(rows.min()), int(rows.max()) + 1
                no2 = P['nitrogendioxide_tropospheric_column'][0, r0:r1].astype(np.float64)
                qa = P['qa_value'][0, r0:r1]
                la, lo, ins = lat[r0:r1], lon[r0:r1], inside[r0:r1]
                v = ins & (qa >= QA_MIN) & np.isfinite(no2) & (np.abs(no2) < 1e10)
                ix = ((lo[v] - BBOX[0]) / RES).astype(np.int64); iy = ((BBOX[3] - la[v]) / RES).astype(np.int64)
                k = np.clip(iy, 0, NY - 1) * NX + np.clip(ix, 0, NX - 1)
                s = np.bincount(k, weights=no2[v], minlength=NX * NY)
                c = np.bincount(k, minlength=NX * NY)
                return href, s, c, int(ins.sum()), int(v.sum())
        except Exception as e:
            err = f'{type(e).__name__}: {e}'
            time.sleep(5 * (attempt + 1))
    return href, None, None, -1, err


def main():
    import pystac_client, planetary_computer as pc
    t0 = time.time()
    start = dt.date(YEAR, MONTH, 1)
    end = (start + dt.timedelta(days=32)).replace(day=1) - dt.timedelta(days=1)
    cat = pystac_client.Client.open(STAC)
    items = []
    for mode in (('RPRO', 'OFFL') if YEAR <= 2022 else ('OFFL', 'RPRO')):
        s = cat.search(collections=['sentinel-5p-l2-netcdf'], bbox=BBOX, datetime=f'{start}/{end}',
                       query={'s5p:product_name': {'eq': 'no2'}, 's5p:processing_mode': {'eq': mode}})
        found = list(s.items())
        log('режим', mode, 'знімків', len(found))
        if found:
            items = found
            break
    if YEAR > 2022 and len(items) < 40:
        # прогалина в архіві OFFL (так у липні 2025 року): доповнюємо орбітами оперативної обробки NRTI того самого алгоритму
        orbit = lambda it: it.id.split('_')[-1]
        have = {orbit(it) for it in items}
        s = cat.search(collections=['sentinel-5p-l2-netcdf'], bbox=BBOX, datetime=f'{start}/{end}',
                       query={'s5p:product_name': {'eq': 'no2'}, 's5p:processing_mode': {'eq': 'NRTI'}})
        extra = [it for it in s.items() if orbit(it) not in have]
        log('доповнення NRTI: орбіт', len(extra))
        items += extra
    items.sort(key=lambda it: it.datetime)
    hrefs = [it.assets['no2'].href for it in items]
    meta = {it.assets['no2'].href: {'id': it.id, 'datetime': it.datetime.isoformat(), 'mode': it.properties.get('s5p:processing_mode'),
                                    'version': it.properties.get('s5p:processor_version')} for it in items}
    S = np.zeros(NX * NY); C = np.zeros(NX * NY, np.int64)
    done, failed, rec = 0, 0, []
    with Pool(6) as pool:
        for href, s, c, nin, nv in pool.imap_unordered(read_one, hrefs):
            m = meta[href]
            if s is None and nin == -1:
                failed += 1; log('ПОМИЛКА', m['id'], nv); rec.append({**m, 'error': nv}); continue
            if s is not None:
                S += s; C += c
            done += 1
            rec.append({**m, 'pixels_region': nin, 'pixels_valid': nv})
            if done % 10 == 0:
                log(f'  {done}/{len(hrefs)} за {time.time() - t0:.0f} с')
    np.savez_compressed(OUT / f'{YEAR}-{MONTH:02d}.npz', sum=S.reshape(NY, NX), cnt=C.reshape(NY, NX).astype(np.int32))
    src = {'source': 'Copernicus Sentinel-5P TROPOMI L2 NO2 via Microsoft Planetary Computer (sentinel-5p-l2-netcdf)',
           'stac': STAC, 'month': f'{YEAR}-{MONTH:02d}', 'fetched_at': dt.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'),
           'qa_min': QA_MIN / 100, 'grid': {'bbox': BBOX, 'res': RES}, 'files': len(hrefs), 'read': done, 'failed': failed,
           'licence': f'Contains modified Copernicus Sentinel data ({YEAR}), free and open use under the Copernicus Sentinel Data legal notice',
           'items': sorted(rec, key=lambda r: r['datetime'])}
    (HERE / 'raw' / f'sources_{TASK}.json').write_text(json.dumps(src, ensure_ascii=False, indent=1), encoding='utf8')
    log(f'готово: {done} з {len(hrefs)}, помилок {failed}, клітинок з даними {(C > 0).sum()}, {time.time() - t0:.0f} с')


if __name__ == '__main__':
    main()
