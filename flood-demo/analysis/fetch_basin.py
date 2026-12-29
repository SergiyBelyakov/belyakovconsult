"""Басейн Бебжі до гідропоста Бурзин: межа за цифровою моделлю рельєфу Copernicus GLO-30 (Planetary Computer) з
впаленими річками OpenStreetMap (Geofabrik), підбасейни постів IMGW, висота над найближчим водотоком (HAND), статичні шари
(JRC Global Surface Water, ESA WorldCover 2021) на сітці 60 м (UTM 34N).

Запуск лише в GitHub Actions (flood-data.yml, задача basin). Вихід: raw/static/*.npz, *.geojson, sources_basin.json."""
import json, time, subprocess, datetime as dt, traceback
from pathlib import Path
import numpy as np
import requests
import rasterio
from rasterio.merge import merge
from rasterio.warp import reproject, Resampling, transform_bounds, transform as wtransform
from rasterio.transform import from_origin
from rasterio import features
import planetary_computer as pcs
import pystac_client
from shapely.geometry import shape, mapping, LineString, MultiLineString
from shapely.ops import transform as stransform
import pyproj
from common import RAW, BBOX, GAUGE, CRS, log_to

OUT = RAW / 'static'; OUT.mkdir(parents=True, exist_ok=True)
TMP = Path('/tmp/basin'); TMP.mkdir(exist_ok=True)
log = log_to(RAW / 'log_basin.txt')
RES = 60.0
SOURCES = []
TO_UTM = pyproj.Transformer.from_crs('EPSG:4326', CRS, always_xy=True)
TO_LL = pyproj.Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True)


def grid60():
    xs, ys = TO_UTM.transform([BBOX[0], BBOX[2], BBOX[0], BBOX[2]], [BBOX[1], BBOX[1], BBOX[3], BBOX[3]])
    x0, x1 = np.floor(min(xs) / RES) * RES, np.ceil(max(xs) / RES) * RES
    y0, y1 = np.floor(min(ys) / RES) * RES, np.ceil(max(ys) / RES) * RES
    W, H = int((x1 - x0) / RES), int((y1 - y0) / RES)
    return from_origin(x0, y1, RES, RES), W, H


def stac():
    return pystac_client.Client.open('https://planetarycomputer.microsoft.com/api/stac/v1', modifier=pcs.sign_inplace)


def warp_items(items, asset, T, W, H, resampling, dtype='float32', nodata=None):
    dst = np.full((H, W), np.nan if dtype == 'float32' else (nodata or 0), dtype=dtype)
    for it in items:
        href = it.assets[asset].href
        SOURCES.append({'collection': it.collection_id, 'id': it.id, 'asset': asset})
        with rasterio.open(href) as src:
            tmp = np.full((H, W), np.nan if dtype == 'float32' else (nodata or 0), dtype=dtype)
            reproject(rasterio.band(src, 1), tmp, dst_transform=T, dst_crs=CRS, resampling=resampling,
                      dst_nodata=np.nan if dtype == 'float32' else (nodata or 0))
            if dtype == 'float32':
                m = np.isfinite(tmp) & ~np.isfinite(dst)
            else:
                m = (tmp != (nodata or 0)) & (dst == (nodata or 0))
            dst[m] = tmp[m]
    return dst


def osm_rivers():
    """Річки й струмки з витягів Geofabrik для Підляського і Вармінсько-Мазурського воєводств."""
    feats = []
    for reg in ['podlaskie', 'warminsko-mazurskie']:
        pbf = TMP / f'{reg}.osm.pbf'
        # Geofabrik, запасне дзеркало OSM France (як у демо якості повітря)
        for url in [f'https://download.geofabrik.de/europe/poland/{reg}-latest.osm.pbf',
                    f'http://download.openstreetmap.fr/extracts/europe/poland/{reg}.osm.pbf'] * 2:
            r = subprocess.run(['curl', '-4', '-L', '-sS', '--fail', '--retry', '4', '--retry-all-errors', '--connect-timeout', '30',
                                '-o', str(pbf), url])
            if r.returncode == 0 and pbf.exists() and pbf.stat().st_size > 1e6:
                break
            log('download failed', url, r.returncode)
            time.sleep(15)
        SOURCES.append({'url': url, 'bytes': pbf.stat().st_size})
        flt = TMP / f'{reg}.water.osm.pbf'
        subprocess.run(['osmium', 'tags-filter', '-O', '-o', str(flt), str(pbf), 'w/waterway=river,stream,canal'], check=True)
        gj = TMP / f'{reg}.water.geojson'
        subprocess.run(['osmium', 'export', '-O', '-o', str(gj), '--geometry-types=linestring', str(flt)], check=True)
        for f in json.loads(gj.read_text())['features']:
            p = f['properties']
            feats.append({'type': 'Feature', 'geometry': f['geometry'],
                          'properties': {'w': p.get('waterway'), 'name': p.get('name'), 'id': p.get('@id') or f.get('id')}})
    # дублікати на межі воєводств
    seen, out = set(), []
    for f in feats:
        k = (f['properties']['id'], json.dumps(f['geometry']['coordinates'][:2]))
        if k in seen:
            continue
        seen.add(k); out.append(f)
    log('osm waterways', len(out), {w: sum(1 for f in out if f['properties']['w'] == w) for w in ['river', 'stream', 'canal']})
    return out


def main():
    T, W, H = grid60()
    log('grid60', W, H, T)
    cat = stac()
    dem_items = list(cat.search(collections=['cop-dem-glo-30'], bbox=BBOX).items())
    log('dem tiles', len(dem_items))
    dem = warp_items(dem_items, 'data', T, W, H, Resampling.average)
    log('dem', np.nanmin(dem), np.nanmax(dem), np.isnan(dem).mean())
    dem = np.where(np.isfinite(dem), dem, np.nanmax(dem))

    rivers = osm_rivers()
    burn = np.zeros((H, W), np.float32)
    shapes = []
    from shapely.geometry import box
    west = box(20.0, 50.0, 23.10, 56.0)
    # Впалювання підібране перевіркою площ підбасейнів постів IMGW (scratchpad: exp.py): річки OSM на 5 м, струмки не
    # впалюються (дрібна мережа з'єднує сусідні водозбори), два канали на 15 м: каналізована Нетта (Августівський канал на
    # захід від 23,10° сх. д.; далі на схід він перетинає вододіл з Німаном) і Бистрий канал в Августові. Без них рельєф
    # (модель поверхні з лісом) відводить озера Августова й річку Нетту повз Бебжу.
    for f in rivers:
        w = f['properties']['w']
        nm = (f['properties'].get('name') or '').lower()
        gll = shape(f['geometry'])
        if w == 'stream':
            continue
        if w == 'canal':
            if nm not in ('kanał augustowski', 'kanał bystry'):
                continue
            if nm == 'kanał augustowski':
                gll = gll.intersection(west)
                if gll.is_empty:
                    continue
        g = stransform(lambda x, y, z=None: TO_UTM.transform(x, y), gll)
        shapes.append((g, 15.0 if w == 'canal' else 5.0))
    for depth in (5.0, 15.0):
        m = features.rasterize([(g, 1) for g, d in shapes if d == depth], out_shape=(H, W), transform=T, all_touched=True, dtype='uint8')
        burn = np.maximum(burn, m * depth)
    log('burned cells', int((burn > 0).sum()))

    prof = {'driver': 'GTiff', 'height': H, 'width': W, 'count': 1, 'dtype': 'float32', 'crs': CRS, 'transform': T, 'nodata': -9999}
    with rasterio.open(TMP / 'dem_burn.tif', 'w', **prof) as d:
        d.write((dem - burn).astype('float32'), 1)
    with rasterio.open(TMP / 'dem.tif', 'w', **prof) as d:
        d.write(dem.astype('float32'), 1)

    from pysheds.grid import Grid
    grid = Grid.from_raster(str(TMP / 'dem_burn.tif'))
    dd = grid.read_raster(str(TMP / 'dem_burn.tif'))
    t0 = time.time()
    pit = grid.fill_pits(dd); fl = grid.fill_depressions(pit); infl = grid.resolve_flats(fl)
    fdir = grid.flowdir(infl)
    np.savez_compressed(TMP / 'fdir.npz', fdir=np.asarray(fdir).astype('int16'))
    acc = grid.accumulation(fdir)
    log('hydro conditioning', f'{time.time() - t0:.0f} s', 'max acc km2', float(acc.max()) * RES * RES / 1e6)
    cell_km2 = RES * RES / 1e6

    # пости IMGW басейну (код річки 262...): координати з API
    api = json.loads(requests.get('https://danepubliczne.imgw.pl/api/data/hydro/', timeout=60).text)
    lst = requests.get('https://danepubliczne.imgw.pl/data/dane_pomiarowo_obserwacyjne/dane_hydrologiczne/lista_stacji_hydro.csv', timeout=60).content.decode('cp1250')
    basin_codes = {}
    for ln in lst.splitlines():
        p = [c.strip().strip('"').strip() for c in ln.split('","')]
        if len(p) >= 3 and '(262' in p[2]:
            basin_codes[p[0].strip('" ')] = (p[1], p[2])
    gauges = []
    for a in api:
        if a.get('id_stacji') in basin_codes and a.get('lon') and float(a['lon']) > 10:
            gauges.append({'code': a['id_stacji'], 'name': a['stacja'], 'river': a['rzeka'], 'lon': float(a['lon']), 'lat': float(a['lat']),
                           'alarm': a.get('stan_alarmowy'), 'warn': a.get('stan_ostrzegawczy'), 'zero': a.get('rzedna_zerawodowskazu'),
                           'km': a.get('kilometr_biegu_rzeki')})
    log('basin gauges with coords', len(gauges), [g['name'] + '/' + g['river'] for g in gauges])
    if not any(g['code'] == GAUGE['code'] for g in gauges):
        gauges.append({'code': GAUGE['code'], 'name': 'Burzyn', 'river': 'Biebrza', 'lon': GAUGE['lon'], 'lat': GAUGE['lat']})

    labels = np.zeros((H, W), np.uint8)
    out_g = []
    # спершу великі басейни, потім менші перекривають (мітка = найближчий пост вище за течією)
    tmp = []
    for g in gauges:
        gx, gy = TO_UTM.transform(g['lon'], g['lat'])
        try:
            sx, sy = grid.snap_to_mask(acc > 20 / cell_km2, (gx, gy))
            c = grid.catchment(x=sx, y=sy, fdir=fdir, xytype='coordinate')
            area = float(np.asarray(c).sum()) * cell_km2
            snap_m = float(np.hypot(sx - gx, sy - gy))
            tmp.append((area, g, np.asarray(c).astype(bool), snap_m))
            log('catchment', g['name'], g['river'], round(area, 1), 'km2, snap', round(snap_m), 'm')
        except Exception as e:
            log('catchment FAIL', g['name'], e)
    tmp.sort(key=lambda t: -t[0])
    main_mask = None
    for k, (area, g, c, snap_m) in enumerate(tmp, 1):
        labels[c] = k
        g2 = dict(g, area_km2=round(area, 1), snap_m=round(snap_m), label=k)
        out_g.append(g2)
        if g['code'] == GAUGE['code']:
            main_mask = c
    assert main_mask is not None, 'no Burzyn catchment'
    # замкнені западини всередині басейну (у моделі рельєфу без поверхневого виходу) належать басейну
    from scipy import ndimage
    holes = ndimage.binary_fill_holes(main_mask) & ~main_mask
    log('closed depressions inside basin km2', round(float(holes.sum()) * cell_km2, 1))
    main_mask = main_mask | holes

    # HAND: висота над найближчим водотоком (канали від 5 км² водозбору)
    try:
        hand = grid.compute_hand(fdir, grid.read_raster(str(TMP / 'dem.tif')), acc > 5 / cell_km2)
        hand = np.asarray(hand, dtype='float32')
    except Exception as e:
        log('hand FAIL', e)
        hand = np.full((H, W), np.nan, np.float32)
    log('hand in basin p50/p90', np.nanpercentile(hand[main_mask], [50, 90]))

    # статичні шари: JRC GSW і ESA WorldCover на 60 м (частки)
    gsw = list(cat.search(collections=['jrc-gsw'], bbox=BBOX).items())
    occ = warp_items(gsw, 'occurrence', T, W, H, Resampling.average)
    seas = warp_items(gsw, 'seasonality', T, W, H, Resampling.average)
    wc_items = [i for i in cat.search(collections=['esa-worldcover'], bbox=BBOX).items() if '2021' in i.id]
    wc = warp_items(wc_items, 'map', T, W, H, Resampling.mode, dtype='uint8')
    log('jrc occ>50 km2 in basin', float(((occ > 50) & main_mask).sum()) * cell_km2, 'wc classes', np.unique(wc[main_mask], return_counts=True))

    # полігон басейну (lon/lat), спрощений
    shp = [shape(s) for s, v in features.shapes(main_mask.astype('uint8'), mask=main_mask, transform=T) if v == 1]
    from shapely.geometry import Polygon
    poly = Polygon(max(shp, key=lambda p: p.area).exterior).simplify(90)
    poly_ll = stransform(lambda x, y, z=None: TO_LL.transform(x, y), poly)
    (OUT / 'basin.geojson').write_text(json.dumps({'type': 'Feature', 'properties': {'area_km2': round(float(main_mask.sum()) * cell_km2, 1)},
                                                   'geometry': mapping(poly_ll)}), encoding='utf8')
    # річки басейну (з буфером 1 км) для карти
    keep = []
    buf = poly.buffer(1000)
    for f in rivers:
        if f['properties']['w'] not in ('river', 'canal'):
            continue
        g = stransform(lambda x, y, z=None: TO_UTM.transform(x, y), shape(f['geometry']))
        if g.intersects(buf):
            gi = g.intersection(buf).simplify(30)
            if not gi.is_empty:
                keep.append({'type': 'Feature', 'properties': f['properties'],
                             'geometry': mapping(stransform(lambda x, y, z=None: TO_LL.transform(x, y), gi))})
    (OUT / 'rivers.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': keep}), encoding='utf8')
    log('rivers kept', len(keep))

    # водотоки OSM у прямокутнику (для перевірки межі басейну) і напрямки стоку D8
    allw = []
    for f in rivers:
        gg = shape(f['geometry']).simplify(0.0002)
        allw.append({'type': 'Feature', 'properties': f['properties'], 'geometry': mapping(gg)})
    (OUT / 'waterways_bbox.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': allw}), encoding='utf8')
    np.savez_compressed(OUT / 'fdir60.npz', fdir=np.asarray(fdir).astype('int16'))
    np.savez_compressed(OUT / 'grid60.npz', transform=np.array(T)[:6], W=W, H=H, crs=CRS, basin=main_mask,
                        dem=np.round(dem * 10).astype('int16'), hand=np.round(np.nan_to_num(hand, nan=-1) * 10).clip(-1, 32000).astype('int16'),
                        labels=labels, acc=np.log10(1 + np.asarray(acc, dtype='float64')).astype('float32'),
                        occ=np.nan_to_num(occ, nan=0).round().astype('uint8'), seas=np.nan_to_num(seas, nan=0).round().astype('uint8'), wc=wc)
    (OUT / 'gauges.json').write_text(json.dumps(out_g, ensure_ascii=False, indent=1), encoding='utf8')
    (RAW / 'sources_basin.json').write_text(json.dumps({'fetched': dt.datetime.utcnow().isoformat(timespec='seconds') + 'Z', 'items': SOURCES},
                                                       ensure_ascii=False, indent=0), encoding='utf8')
    log('done basin area km2', round(float(main_mask.sum()) * cell_km2, 1))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        log(traceback.format_exc()[-3000:])
        raise
