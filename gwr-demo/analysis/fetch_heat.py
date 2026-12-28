"""Дані для демо геозваженої регресії, дослідження «Острів тепла Києва»: Landsat 8/9 Collection 2 Level-2 з Microsoft
Planetary Computer, ESA WorldCover 2021 (10 м) з реєстру відкритих даних AWS, межі міста й районів з OpenStreetMap
(Nominatim, osmnx).

Запуск у GitHub Actions (мережа сесії до цих сервісів закрита): python gwr-demo/analysis/fetch_heat.py
Вихід у gwr-demo/analysis/raw/heat/:
  cells.parquet      клітинки 250 м у UTM 36N: LST, NDVI, NDBI (медіани ясних літніх знімків), частки класів WorldCover,
                     частка клітинки в межах міста, район, кількість знімків
  scenes.csv         використані й відкинуті знімки: дата, супутник, хмарність, частка чистого міста, медіана LST міста
  lst25.tif, ndvi25.tif   композити 25 м для підкладок карти (int16, ×100 і ×10000)
  kyiv_boundary.geojson, kyiv_districts.geojson, sources.json, log.txt
"""
import json, sys, time, traceback, hashlib
from datetime import datetime, timezone
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
RAW = HERE / 'raw' / 'heat'
RAW.mkdir(parents=True, exist_ok=True)
LOG = []
SOURCES = {}
T0 = time.time()

EPSG = 32636                     # UTM 36N: Київ лежить між 30° і 36° сх. д.
RES, CELL = 25.0, 250.0          # сітка Landsat (25 м) і клітинка аналізу (250 м = 10 × 10 пікселів)
WC_RES = 10.0                    # сітка WorldCover (10 м, 25 × 25 на клітинку)
SUMMERS = ['2023-06-01/2023-08-31', '2024-06-01/2024-08-31', '2025-06-01/2025-08-31']
MIN_CLEAR_CITY = 0.6             # знімок береться, якщо чистих пікселів у місті щонайменше 60%
MIN_CLEAR_CELL = 0.5             # клітинка знімка береться, якщо чистих пікселів у ній щонайменше половина
SR_SCALE, SR_OFF = 0.0000275, -0.2
ST_SCALE, ST_OFF = 0.00341802, 149.0
WC_URL = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{tile}_Map.tif'
WC_CLASSES = {10: 'tree', 20: 'shrub', 30: 'grass', 40: 'crop', 50: 'built', 60: 'bare', 70: 'snow', 80: 'water', 90: 'wetland', 95: 'mangrove', 100: 'moss'}


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    LOG.append(s)


def now():
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


# ---------------------------------------------------------------- межі міста й районів

def boundaries():
    """Межа Києва і райони з OpenStreetMap; якщо Nominatim недоступний, межа з Natural Earth (грубіша)."""
    import geopandas as gpd
    from shapely.geometry import shape
    city = None
    try:
        import osmnx as ox
        ox.settings.requests_timeout = 120
        g = ox.geocode_to_gdf('Kyiv, Ukraine')
        city = g.geometry.iloc[0]
        SOURCES['https://nominatim.openstreetmap.org/ (Kyiv, Ukraine)'] = {'fetched_at': now(), 'licence': 'ODbL, © OpenStreetMap contributors',
                                                                           'osm_id': str(g['osm_id'].iloc[0]) if 'osm_id' in g else ''}
        log('межа міста з OSM, площа градусів', round(city.area, 4))
        try:
            d = ox.features_from_polygon(city.buffer(0.01), tags={'boundary': 'administrative'})
            d = d[d.geometry.type.isin(['Polygon', 'MultiPolygon'])]
            d = d[d['name'].fillna('').str.contains('район')] if 'name' in d else d.iloc[0:0]
            lv = d['admin_level'].astype(str) if 'admin_level' in d else None
            log('райони-кандидати', len(d), 'рівні', sorted(set(lv)) if lv is not None else [])
            if lv is not None:
                for level in sorted(set(lv)):
                    x = d[lv == level]
                    log('  рівень', level, [(nm, bool(pt.within(city))) for nm, pt in zip(x['name'], x.geometry.representative_point())])
            best = None
            for level in ('7', '6', '8', '9', '10'):
                if lv is None:
                    break
                x = d[lv == level]
                x = x[x.geometry.representative_point().within(city)]
                if 5 <= len(x) <= 15:
                    best = x; break
            if best is not None:
                cols = [c for c in ('name', 'name:en', 'name:uk', 'admin_level') if c in best]
                best = best[cols + ['geometry']].reset_index(drop=True)
                best.to_file(RAW / 'kyiv_districts.geojson', driver='GeoJSON')
                log('райони', len(best), list(best['name']))
            else:
                log('райони не знайдено як 5-15 полігонів одного рівня')
        except Exception as e:
            log('райони: помилка', repr(e)[:300])
    except Exception as e:
        log('Nominatim/osmnx: помилка', repr(e)[:300])
    if city is None:
        p = Path('/tmp/nev/geojson/ne_10m_admin_1_states_provinces.geojson')
        js = json.loads(p.read_text(encoding='utf8'))
        for f in js['features']:
            pr = f['properties']
            nm = ' '.join(str(pr.get(k) or '') for k in ('name', 'name_en', 'type_en'))
            if pr.get('adm0_a3') == 'UKR' and ('Kiev' in nm or 'Kyiv' in nm) and 'City' in nm:
                city = shape(f['geometry']); break
        if city is None:
            raise RuntimeError('немає межі міста')
        SOURCES['Natural Earth 10m admin-1 (запасна межа Києва)'] = {'fetched_at': now(), 'licence': 'public domain'}
        log('межа міста з Natural Earth')
    gpd.GeoDataFrame({'name': ['Київ']}, geometry=[city], crs='EPSG:4326').to_file(RAW / 'kyiv_boundary.geojson', driver='GeoJSON')
    return city


# ---------------------------------------------------------------- сітка

def make_grid(city):
    from pyproj import Transformer
    from shapely.ops import transform as stransform
    tr = Transformer.from_crs(4326, EPSG, always_xy=True)
    cu = stransform(lambda x, y: tr.transform(x, y), city)
    x0, y0, x1, y1 = cu.bounds
    x0 = np.floor((x0 - 500) / CELL) * CELL; y0 = np.floor((y0 - 500) / CELL) * CELL
    x1 = np.ceil((x1 + 500) / CELL) * CELL; y1 = np.ceil((y1 + 500) / CELL) * CELL
    nx, ny = int(round((x1 - x0) / CELL)), int(round((y1 - y0) / CELL))
    log('сітка', nx, 'x', ny, 'клітинок 250 м; межі UTM', x0, y0, x1, y1)
    return cu, (x0, y0, x1, y1, nx, ny)


def block_mean(a, f, valid=None, min_share=0.5):
    """Середнє в блоках f × f з урахуванням маски; NaN, якщо валідних менше min_share."""
    h, w = a.shape
    a = a[:h - h % f, :w - w % f].reshape(h // f, f, w // f, f)
    if valid is None:
        valid = np.isfinite(a)
    else:
        valid = valid[:h - h % f, :w - w % f].reshape(h // f, f, w // f, f) & np.isfinite(a)
    s = np.where(valid, a, 0).sum(axis=(1, 3)); n = valid.sum(axis=(1, 3))
    out = np.where(n >= min_share * f * f, s / np.maximum(n, 1), np.nan)
    return out, n / (f * f)


# ---------------------------------------------------------------- Landsat 8/9

def landsat(city_u, grid):
    import rasterio
    from rasterio.vrt import WarpedVRT
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from rasterio.features import rasterize
    import pystac_client, planetary_computer
    from pyproj import Transformer
    x0, y0, x1, y1, nx, ny = grid
    W, H = int(round((x1 - x0) / RES)), int(round((y1 - y0) / RES))
    tf = from_origin(x0, y1, RES, RES)
    inside = rasterize([(city_u, 1)], out_shape=(H, W), transform=tf, fill=0, dtype='uint8').astype(bool)
    log('сітка 25 м', W, 'x', H, 'пікселів у місті', int(inside.sum()))
    trb = Transformer.from_crs(EPSG, 4326, always_xy=True)
    lo0, la0 = trb.transform(x0, y0); lo1, la1 = trb.transform(x1, y1)
    bbox = [min(lo0, lo1), min(la0, la1), max(lo0, lo1), max(la0, la1)]
    cat = pystac_client.Client.open('https://planetarycomputer.microsoft.com/api/stac/v1', modifier=planetary_computer.sign_inplace)
    items = []
    for dt in SUMMERS:
        s = cat.search(collections=['landsat-c2-l2'], bbox=bbox, datetime=dt,
                       query={'eo:cloud_cover': {'lt': 50}, 'platform': {'in': ['landsat-8', 'landsat-9']}})
        got = list(s.items())
        log('пошук', dt, 'знімків', len(got))
        items += got
    items.sort(key=lambda i: i.datetime)
    SOURCES['https://planetarycomputer.microsoft.com/api/stac/v1 (landsat-c2-l2)'] = {'fetched_at': now(), 'items': len(items),
        'licence': 'Landsat: public domain, courtesy of the U.S. Geological Survey'}
    env = dict(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif,.TIF', GDAL_HTTP_MULTIRANGE='YES',
               GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='2', VSI_CACHE='TRUE')

    def read(href, rs, dtype='float32'):
        with rasterio.open(href) as src:
            with WarpedVRT(src, crs=f'EPSG:{EPSG}', transform=tf, width=W, height=H, resampling=rs) as v:
                return v.read(1, out_dtype=dtype)

    f = int(CELL / RES)
    rows, cell_lst, cell_ndvi, cell_ndbi, anom25, ndvi25, med_city = [], [], [], [], [], [], []
    with rasterio.Env(**env):
        for it in items:
            t1 = time.time()
            rec = {'id': it.id, 'date': it.datetime.strftime('%Y-%m-%d'), 'platform': it.properties.get('platform'),
                   'cloud': it.properties.get('eo:cloud_cover'),
                   'path_row': f"{it.properties.get('landsat:wrs_path')}/{it.properties.get('landsat:wrs_row')}"}
            try:
                qa = read(it.assets['qa_pixel'].href, Resampling.nearest, 'uint16')
                fill = (qa & 1) == 1
                bad = ((qa >> 1) & 1) | ((qa >> 2) & 1) | ((qa >> 3) & 1) | ((qa >> 4) & 1) | ((qa >> 5) & 1)
                water = ((qa >> 7) & 1) == 1
                clear = (~fill) & (bad == 0)
                share = float((clear & inside).sum() / max(1, inside.sum()))
                cover = float(((~fill) & inside).sum() / max(1, inside.sum()))
                rec.update(clear_city=round(share, 3), cover_city=round(cover, 3))
                if share < MIN_CLEAR_CITY:
                    rec['used'] = False; rows.append(rec)
                    log('  відкинуто', rec['date'], rec['platform'], 'чисто', round(share, 2), 'покриття', round(cover, 2))
                    continue
                st = read(it.assets['lwir11'].href, Resampling.bilinear)
                red = read(it.assets['red'].href, Resampling.bilinear)
                nir = read(it.assets['nir08'].href, Resampling.bilinear)
                sw1 = read(it.assets['swir16'].href, Resampling.bilinear)
                ok = clear & (st > 0) & (red > 0) & (nir > 0) & (sw1 > 0)
                lst = np.where(ok, st * ST_SCALE + ST_OFF - 273.15, np.nan).astype(np.float32)
                r = red * SR_SCALE + SR_OFF; n = nir * SR_SCALE + SR_OFF; s1 = sw1 * SR_SCALE + SR_OFF
                ndvi = np.where(ok, (n - r) / np.maximum(n + r, 1e-6), np.nan).astype(np.float32)
                ndbi = np.where(ok, (s1 - n) / np.maximum(s1 + n, 1e-6), np.nan).astype(np.float32)
                land = ok & inside & ~water
                m = float(np.nanmedian(lst[land])) if land.any() else np.nan
                rec.update(used=True, lst_city_median=round(m, 2), lst_city_p10=round(float(np.nanpercentile(lst[land], 10)), 2),
                           lst_city_p90=round(float(np.nanpercentile(lst[land], 90)), 2))
                med_city.append(m)
                cl, _ = block_mean(lst, f, ok, MIN_CLEAR_CELL); cn, _ = block_mean(ndvi, f, ok, MIN_CLEAR_CELL); cb, _ = block_mean(ndbi, f, ok, MIN_CLEAR_CELL)
                cell_lst.append(cl - m); cell_ndvi.append(cn); cell_ndbi.append(cb)
                anom25.append(np.where(ok, np.round((lst - m) * 100), -32768).astype(np.int16))
                ndvi25.append(np.where(ok, np.round(ndvi * 10000), -32768).astype(np.int16))
                rows.append(rec)
                log('  знімок', rec['date'], rec['platform'], rec['path_row'], 'чисто', round(share, 2), 'медіана LST', round(m, 1), '°C', round(time.time() - t1, 1), 'с')
            except Exception as e:
                rec['used'] = False; rec['error'] = repr(e)[:200]; rows.append(rec)
                log('  помилка', it.id, repr(e)[:200])
    import pandas as pd
    pd.DataFrame(rows).to_csv(RAW / 'scenes.csv', index=False)
    if not cell_lst:
        raise RuntimeError('немає жодного чистого знімка')
    M = float(np.median(med_city))
    A = np.stack(cell_lst)
    with np.errstate(all='ignore'):
        lst_c = M + np.nanmedian(A, axis=0)
        ndvi_c = np.nanmedian(np.stack(cell_ndvi), axis=0)
        ndbi_c = np.nanmedian(np.stack(cell_ndbi), axis=0)
    nobs = np.isfinite(A).sum(axis=0)
    log('композит: знімків', len(cell_lst), 'рівень міста (медіана медіан)', round(M, 2), '°C')

    # композити 25 м для підкладок (медіана аномалій + рівень міста)
    def med_stack(stack, scale, add=0.0):
        S = np.stack(stack).astype(np.float32)
        S[S == -32768] = np.nan
        with np.errstate(all='ignore'):
            return np.nanmedian(S, axis=0) / scale + add
    lst25 = med_stack(anom25, 100.0, M); ndv25 = med_stack(ndvi25, 10000.0)
    prof = dict(driver='GTiff', width=W, height=H, count=1, dtype='int16', crs=f'EPSG:{EPSG}', transform=tf, nodata=-32768,
                compress='deflate', predictor=2, tiled=True)
    with rasterio.open(RAW / 'lst25.tif', 'w', **prof) as dst:
        dst.write(np.where(np.isfinite(lst25), np.round(lst25 * 100), -32768).astype(np.int16), 1)
    with rasterio.open(RAW / 'ndvi25.tif', 'w', **prof) as dst:
        dst.write(np.where(np.isfinite(ndv25), np.round(ndv25 * 10000), -32768).astype(np.int16), 1)
    return {'lst': lst_c, 'ndvi': ndvi_c, 'ndbi': ndbi_c, 'nobs': nobs, 'level': M, 'scenes': len(cell_lst),
            'inside': block_mean(inside.astype(np.float32), f, None, 0.0)[0]}


# ---------------------------------------------------------------- ESA WorldCover 2021

def worldcover(grid):
    import rasterio
    from rasterio.vrt import WarpedVRT
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from pyproj import Transformer
    x0, y0, x1, y1, nx, ny = grid
    W, H = int(round((x1 - x0) / WC_RES)), int(round((y1 - y0) / WC_RES))
    tf = from_origin(x0, y1, WC_RES, WC_RES)
    trb = Transformer.from_crs(EPSG, 4326, always_xy=True)
    lons, lats = zip(*[trb.transform(x, y) for x, y in ((x0, y0), (x1, y0), (x0, y1), (x1, y1))])
    tiles = sorted({f"N{int(np.floor(la / 3) * 3):02d}E{int(np.floor(lo / 3) * 3):03d}" for lo in (min(lons), max(lons)) for la in (min(lats), max(lats))})
    log('тайли WorldCover', tiles)
    cls = np.zeros((H, W), np.uint8)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MULTIRANGE='YES'):
        for t in tiles:
            url = WC_URL.format(tile=t)
            with rasterio.open(url) as src, WarpedVRT(src, crs=f'EPSG:{EPSG}', transform=tf, width=W, height=H, resampling=Resampling.nearest) as v:
                a = v.read(1)
            cls = np.where(cls == 0, a, cls)
            SOURCES[url] = {'fetched_at': now(), 'licence': 'CC BY 4.0, © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium'}
    f = int(CELL / WC_RES)
    out = {}
    for code, name in WC_CLASSES.items():
        out[name] = block_mean((cls == code).astype(np.float32), f, cls > 0, 0.0)[0]
    u, c = np.unique(cls, return_counts=True)
    log('WorldCover: класи в кадрі', {WC_CLASSES.get(int(k), int(k)): int(v) for k, v in zip(u, c)})
    return out


def main():
    import pandas as pd
    from pyproj import Transformer
    try:
        city = boundaries()
        city_u, grid = make_grid(city)
        x0, y0, x1, y1, nx, ny = grid
        L = landsat(city_u, grid)
        WCv = worldcover(grid)
        jj, ii = np.mgrid[0:ny, 0:nx]
        cx = x0 + (ii + 0.5) * CELL; cy = y1 - (jj + 0.5) * CELL
        trb = Transformer.from_crs(EPSG, 4326, always_xy=True)
        lon, lat = trb.transform(cx.ravel(), cy.ravel())
        df = pd.DataFrame({'col': ii.ravel(), 'row': jj.ravel(), 'cx': cx.ravel(), 'cy': cy.ravel(), 'lon': np.round(lon, 6), 'lat': np.round(lat, 6),
                           'inside': np.round(L['inside'].ravel(), 3), 'lst': np.round(L['lst'].ravel(), 3), 'ndvi': np.round(L['ndvi'].ravel(), 4),
                           'ndbi': np.round(L['ndbi'].ravel(), 4), 'nobs': L['nobs'].ravel()})
        for k, v in WCv.items():
            df[k] = np.round(v.ravel(), 4)
        dpath = RAW / 'kyiv_districts.geojson'
        df['district'] = ''
        if dpath.exists():
            import geopandas as gpd
            d = gpd.read_file(dpath)
            pts = gpd.GeoDataFrame(df[['lon', 'lat']], geometry=gpd.points_from_xy(df.lon, df.lat), crs='EPSG:4326')
            j = gpd.sjoin(pts, d[['name', 'geometry']], how='left', predicate='within')
            j = j[~j.index.duplicated()]
            df['district'] = j['name'].fillna('').values
        df.to_parquet(RAW / 'cells.parquet', index=False)
        keep = (df.inside >= 0.5)
        log('клітинок у місті', int(keep.sum()), 'з LST', int((keep & df.lst.notna()).sum()), 'медіана знімків на клітинку', float(df.loc[keep, 'nobs'].median()))
        log('LST у місті: p10', round(float(df.loc[keep, 'lst'].quantile(0.1)), 2), 'p90', round(float(df.loc[keep, 'lst'].quantile(0.9)), 2))
        log('кореляції', df.loc[keep, ['lst', 'ndvi', 'ndbi', 'built', 'tree', 'water']].corr().round(3).to_dict())
    except Exception:
        log('ПОМИЛКА', traceback.format_exc()[-2000:])
    finally:
        for f in sorted(RAW.glob('*')):
            if f.is_file() and f.name not in ('sources.json', 'log.txt'):
                SOURCES.setdefault('file:' + f.name, {})['sha256'] = hashlib.sha256(f.read_bytes()).hexdigest()
        (RAW / 'sources.json').write_text(json.dumps(SOURCES, ensure_ascii=False, indent=1), encoding='utf8')
        log('усього', round(time.time() - T0, 1), 'с')
        (RAW / 'log.txt').write_text('\n'.join(LOG) + '\n', encoding='utf8')


if __name__ == '__main__':
    main()
