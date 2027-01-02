"""Басейн Дністра до Заліщиків: межа за Copernicus GLO-30 (60 м) з впаленими річками OpenStreetMap, площі водозборів
створів для перевірки, HAND, JRC GSW, ESA WorldCover. Спільні функції з fetch_basin.py Бебжі. Запуск у GitHub Actions
(dniester-data.yml, задача dbasin). Вихід: raw/static/*."""
import json, subprocess, time, traceback, datetime as dt
import numpy as np
import rasterio
from rasterio import features
from rasterio.warp import Resampling
from scipy import ndimage
from shapely.geometry import shape, mapping, Polygon, box
from shapely.ops import transform as stransform
import fetch_basin as fb
from common import RAW, BBOX, GAUGE, POINTS, CRS, ZONE, ZONE_LL, log_to

OUT = fb.OUT; TMP = fb.TMP; RES = fb.RES; TO_UTM = fb.TO_UTM; TO_LL = fb.TO_LL
log = log_to(RAW / 'log_dbasin.txt')
MAIN_RIVERS = None


def osm_rivers():
    feats, seen = [], set()
    for reg, url in [('ukraine', 'https://download.geofabrik.de/europe/ukraine-latest.osm.pbf'),
                     ('podkarpackie', 'https://download.geofabrik.de/europe/poland/podkarpackie-latest.osm.pbf')]:
        pbf = TMP / f'{reg}.pbf'
        subprocess.run(['curl', '-4', '-L', '-sS', '--fail', '--retry', '5', '--retry-all-errors', '-o', str(pbf), url], check=True)
        fb.SOURCES.append({'url': url, 'bytes': pbf.stat().st_size})
        clip = TMP / f'{reg}.clip.pbf'; flt = TMP / f'{reg}.w.pbf'; gj = TMP / f'{reg}.geojson'
        subprocess.run(['osmium', 'extract', '-O', '-b', ','.join(map(str, BBOX)), '-o', str(clip), str(pbf)], check=True)
        subprocess.run(['osmium', 'tags-filter', '-O', '-o', str(flt), str(clip), 'w/waterway=river'], check=True)
        subprocess.run(['osmium', 'export', '-O', '-u', 'type_id', '-o', str(gj), '--geometry-types=linestring', str(flt)], check=True)
        for f in json.loads(gj.read_text())['features']:
            k = f.get('id')
            if k in seen:
                continue
            seen.add(k); p = f['properties']
            feats.append({'type': 'Feature', 'geometry': f['geometry'], 'properties': {'w': 'river', 'name': p.get('name') or '', 'id': k}})
    log('osm rivers', len(feats))
    return feats


def main():
    T, W, H = fb.grid60(); km2 = RES * RES / 1e6
    log('grid60', W, H)
    cat = fb.stac()
    dem = fb.warp_items(list(cat.search(collections=['cop-dem-glo-30'], bbox=BBOX).items()), 'data', T, W, H, Resampling.average)
    log('dem', np.nanmin(dem), np.nanmax(dem), 'nan', np.isnan(dem).mean())
    dem = np.where(np.isfinite(dem), dem, np.nanmax(dem))
    rivers = osm_rivers()
    sh = [(stransform(lambda x, y, z=None: TO_UTM.transform(x, y), shape(f['geometry'])), 1) for f in rivers]
    burn = features.rasterize(sh, out_shape=(H, W), transform=T, all_touched=True, dtype='uint8') * 8.0
    prof = {'driver': 'GTiff', 'height': H, 'width': W, 'count': 1, 'dtype': 'float32', 'crs': CRS, 'transform': T, 'nodata': -9999}
    for nm, a in (('dem_burn.tif', dem - burn), ('dem.tif', dem)):
        with rasterio.open(TMP / nm, 'w', **prof) as d:
            d.write(a.astype('float32'), 1)
    from pysheds.grid import Grid
    grid = Grid.from_raster(str(TMP / 'dem_burn.tif')); dd = grid.read_raster(str(TMP / 'dem_burn.tif'))
    t0 = time.time()
    fdir = grid.flowdir(grid.resolve_flats(grid.fill_depressions(grid.fill_pits(dd))))
    acc = grid.accumulation(fdir)
    log('conditioning', f'{time.time() - t0:.0f} s')
    tmp = []
    for g in POINTS:
        gx, gy = TO_UTM.transform(g['lon'], g['lat'])
        # прилипання: комірка з найбільшим водозбором у радіусі 0,7 км (створи на головному руслі)
        c, r = int((gx - T.c) / RES), int((T.f - gy) / RES); k = 12
        win = np.asarray(acc)[r - k:r + k + 1, c - k:c + k + 1]
        i, j = np.unravel_index(np.argmax(win), win.shape)
        sx, sy = T.c + (c - k + j + 0.5) * RES, T.f - (r - k + i + 0.5) * RES
        m = np.asarray(grid.catchment(x=c - k + j, y=r - k + i, fdir=fdir, xytype='index')).astype(bool)
        a = float(m.sum()) * km2
        tmp.append((a, dict(g, area_km2=round(a, 1), snap_m=round(float(np.hypot(sx - gx, sy - gy)))), m))
        log('catchment', g['name'], round(a), 'acc', round(float(win.max()) * km2), 'ref', g['ref_km2'])
    tmp.sort(key=lambda t: -t[0])
    labels = np.zeros((H, W), np.uint8); gs = []; main_mask = None
    for n, (a, g, m) in enumerate(tmp, 1):
        labels[m] = n; gs.append(dict(g, label=n))
        if g['code'] == GAUGE['code']:
            main_mask = ndimage.binary_fill_holes(m)
    edge = main_mask[0].any() or main_mask[-1].any() or main_mask[:, 0].any() or main_mask[:, -1].any()
    log('touches bbox edge', bool(edge))
    hand = np.asarray(grid.compute_hand(fdir, grid.read_raster(str(TMP / 'dem.tif')), acc > 5 / km2), dtype='float32')
    occ = fb.warp_items(list(cat.search(collections=['jrc-gsw'], bbox=BBOX).items()), 'occurrence', T, W, H, Resampling.average)
    wc = fb.warp_items([i for i in cat.search(collections=['esa-worldcover'], bbox=BBOX).items() if '2021' in i.id], 'map', T, W, H, Resampling.mode, dtype='uint8')
    polys = [shape(s) for s, v in features.shapes(main_mask.astype('uint8'), mask=main_mask, transform=T) if v == 1]
    poly = Polygon(max(polys, key=lambda p: p.area).exterior).simplify(90)
    ll = lambda g: stransform(lambda x, y, z=None: TO_LL.transform(x, y), g)
    area = round(float(main_mask.sum()) * km2, 1)
    (OUT / 'basin.geojson').write_text(json.dumps({'type': 'Feature', 'properties': {'area_km2': area}, 'geometry': mapping(ll(poly))}))
    zone = max(getattr(z := ll(poly).intersection(box(*ZONE_LL)), 'geoms', [z]), key=lambda p: p.area)
    (OUT / ZONE).write_text(json.dumps({'type': 'Feature', 'properties': {}, 'geometry': mapping(zone)}))
    buf = poly.buffer(1000); keep = []
    for f, (g, _) in zip(rivers, sh):
        if g.intersects(buf):
            gi = g.intersection(buf).simplify(40)
            if not gi.is_empty:
                keep.append({'type': 'Feature', 'properties': f['properties'], 'geometry': mapping(ll(gi))})
    (OUT / 'rivers.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': keep}, ensure_ascii=False))
    # сітку обрізано за басейном з полем 6 км, висоту й HAND округлено до метра: файл лежить у репозиторії
    ri, ci = np.nonzero(main_mask); p = 100
    r0, r1, c0, c1 = max(0, ri.min() - p), min(H, ri.max() + p), max(0, ci.min() - p), min(W, ci.max() + p)
    cut = lambda a: a[r0:r1, c0:c1]
    dem, hand, occ, wc, labels, main_mask = map(cut, (dem, hand, occ, wc, labels, main_mask))
    dem = np.round(dem); hand = np.where(hand > 10, np.round(hand), np.round(hand, 1))
    T = T * rasterio.Affine.translation(c0, r0); H, W = dem.shape
    np.savez_compressed(OUT / 'grid60.npz', transform=np.array(T)[:6], W=W, H=H, crs=CRS, basin=main_mask,
                        dem=np.round(dem * 10).clip(-32000, 32000).astype('int16'),
                        hand=np.round(np.nan_to_num(hand, nan=-1) * 10).clip(-1, 32000).astype('int16'), labels=labels,
                        occ=np.nan_to_num(occ, nan=0).round().astype('uint8'), wc=wc)
    (OUT / 'gauges.json').write_text(json.dumps(gs, ensure_ascii=False, indent=1))
    (RAW / 'sources_basin.json').write_text(json.dumps({'fetched': dt.datetime.utcnow().isoformat(timespec='seconds') + 'Z', 'items': fb.SOURCES}))
    log('done basin km2', area, 'rivers', len(keep), 'grid MB', round((OUT / 'grid60.npz').stat().st_size / 1e6, 1))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        log(traceback.format_exc()[-3000:]); raise
