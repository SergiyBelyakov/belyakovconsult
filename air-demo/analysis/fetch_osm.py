"""Дороги й промислові землі з OpenStreetMap (витяги Geofabrik) на сітці 0,125°: довжина головних доріг (км) і площа
landuse=industrial (км²) у кожній клітинці.

Запуск (GitHub Actions, air-data.yml, потрібен osmium-tool): python air-demo/analysis/fetch_osm.py osm
Головні дороги: motorway і trunk (магістралі) та primary і secondary (основні), разом із з’їздами *_link.
Довжина рахується в проєкції LAEA Europe (EPSG:3035) і відноситься до клітинки за серединою відрізка; промислові
полігони, що лежать у кількох клітинках, діляться за площею перетину. Шляхи на кордоні є у двох витягах, тож дублікати
відкидаються за ідентифікатором OSM. Вихід: raw/osm/osm_cells.npz, raw/sources_osm.json, raw/log_osm.txt.
"""
import sys, json, time, subprocess, datetime as dt
from pathlib import Path
import numpy as np, requests
from pyproj import Transformer
from shapely.geometry import shape, box
from shapely.ops import transform as stransform
from common_grid import BBOX, RES, NX, NY

TASK = sys.argv[1] if len(sys.argv) > 1 else 'osm'
HERE = Path(__file__).resolve().parent
OUT = HERE / 'raw' / 'osm'; OUT.mkdir(parents=True, exist_ok=True)
LOG = HERE / 'raw' / f'log_{TASK}.txt'
TMP = Path('/tmp/osm'); TMP.mkdir(exist_ok=True)
EXTRACTS = [('ukraine', 'europe/ukraine'), ('poland', 'europe/poland'), ('slovakia', 'europe/slovakia'), ('hungary', 'europe/hungary'),
            ('romania', 'europe/romania'), ('moldova', 'europe/moldova')]
CRIMEA = (32.4, 44.3, 36.7, 46.25)
MT = {'motorway', 'motorway_link', 'trunk', 'trunk_link'}
PS = {'primary', 'primary_link', 'secondary', 'secondary_link'}
TO_LAEA = Transformer.from_crs('EPSG:4326', 'EPSG:3035', always_xy=True)

road_mt = np.zeros((NY, NX)); road_ps = np.zeros((NY, NX)); ind = np.zeros((NY, NX))
seen = set()


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(s + '\n')


MIRRORS = ['https://download.geofabrik.de/{path}-latest.osm.pbf', 'http://download.openstreetmap.fr/extracts/{path}.osm.pbf']


def download(urls, path):
    """curl з IPv4 і повторами; якщо Geofabrik недоступний, дзеркало OSM France."""
    for url in urls:
        r = subprocess.run(['curl', '-4', '-L', '-sS', '--fail', '--retry', '4', '--retry-all-errors', '--connect-timeout', '30',
                            '-A', 'belyakovconsult-data-demo (+https://www.belyakovconsult.com)', '-o', str(path), url], capture_output=True, text=True)
        if r.returncode == 0 and path.exists() and path.stat().st_size > 1_000_000:
            with open(path, 'rb') as f:
                head = f.read(64)
            if b'OSMHeader' in head:
                return url, path.stat().st_size
        log('не вдалося', url, r.returncode, r.stderr.strip()[:200])
    raise RuntimeError('усі дзеркала недоступні: ' + ', '.join(urls))


def cell_of(lon, lat):
    ix = np.floor((lon - BBOX[0]) / RES).astype(np.int64); iy = np.floor((BBOX[3] - lat) / RES).astype(np.int64)
    ok = (ix >= 0) & (ix < NX) & (iy >= 0) & (iy < NY)
    return ix, iy, ok


def add_line(coords, cls, clip=None):
    a = np.asarray(coords, float)
    if len(a) < 2:
        return 0.0
    x, y = TO_LAEA.transform(a[:, 0], a[:, 1])
    seg = np.hypot(np.diff(x), np.diff(y)) / 1000.0
    mlon = (a[1:, 0] + a[:-1, 0]) / 2; mlat = (a[1:, 1] + a[:-1, 1]) / 2
    if clip:
        keep = (mlon >= clip[0]) & (mlon < clip[2]) & (mlat >= clip[1]) & (mlat < clip[3])
        seg, mlon, mlat = seg[keep], mlon[keep], mlat[keep]
    ix, iy, ok = cell_of(mlon, mlat)
    np.add.at(cls, (iy[ok], ix[ok]), seg[ok])
    return float(seg[ok].sum())


def area_km2(g):
    return stransform(lambda x, y, z=None: TO_LAEA.transform(x, y), g).area / 1e6


def add_poly(geom, clip=None):
    g = shape(geom)
    if not g.is_valid:
        g = g.buffer(0)
    if g.is_empty:
        return 0.0
    if clip:
        g = g.intersection(box(*clip))
        if g.is_empty:
            return 0.0
    x0, y0, x1, y1 = g.bounds
    ix0, iy1, _ = cell_of(np.array([x0]), np.array([y0])); ix1, iy0, _ = cell_of(np.array([x1]), np.array([y1]))
    ix0, ix1, iy0, iy1 = int(ix0[0]), int(ix1[0]), int(iy0[0]), int(iy1[0])
    tot = 0.0
    if ix0 == ix1 and iy0 == iy1:
        if 0 <= ix0 < NX and 0 <= iy0 < NY:
            a = area_km2(g); ind[iy0, ix0] += a; tot = a
        return tot
    for iy in range(max(0, iy0), min(NY - 1, iy1) + 1):
        for ix in range(max(0, ix0), min(NX - 1, ix1) + 1):
            cb = box(BBOX[0] + ix * RES, BBOX[3] - (iy + 1) * RES, BBOX[0] + (ix + 1) * RES, BBOX[3] - iy * RES)
            part = g.intersection(cb)
            if not part.is_empty:
                a = area_km2(part); ind[iy, ix] += a; tot += a
    return tot


def process(name, pbf, clip=None):
    filt = TMP / f'{name}-filt.osm.pbf'; seq = TMP / f'{name}.geojsonseq'
    subprocess.run(['osmium', 'tags-filter', str(pbf), 'w/highway=' + ','.join(sorted(MT | PS)), 'nwr/landuse=industrial',
                    '-o', str(filt), '--overwrite'], check=True)
    subprocess.run(['osmium', 'export', str(filt), '-f', 'geojsonseq', '-o', str(seq), '--overwrite',
                    '--geometry-types=linestring,polygon', '--add-unique-id=type_id'], check=True)
    n_l = n_p = dup = 0; km_mt = km_ps = km2 = 0.0
    with open(seq, encoding='utf8') as f:
        for line in f:
            line = line.lstrip('\x1e').strip()
            if not line:
                continue
            ft = json.loads(line)
            fid = ft.get('id')
            if fid in seen:
                dup += 1; continue
            seen.add(fid)
            tags = ft.get('properties') or {}
            geom = ft.get('geometry') or {}
            hw = tags.get('highway')
            if geom.get('type') == 'LineString' and hw in MT | PS:
                if hw in MT:
                    km_mt += add_line(geom['coordinates'], road_mt, clip)
                else:
                    km_ps += add_line(geom['coordinates'], road_ps, clip)
                n_l += 1
            elif geom.get('type') in ('Polygon', 'MultiPolygon') and tags.get('landuse') == 'industrial':
                km2 += add_poly(geom, clip); n_p += 1
    for p in (filt, seq):
        p.unlink(missing_ok=True)
    log(f'{name}: доріг {n_l} (магістралі {km_mt:.0f} км, основні {km_ps:.0f} км), промислових полігонів {n_p} ({km2:.0f} км²), дублікатів {dup}')
    return {'roads': n_l, 'km_motorway_trunk': round(km_mt, 1), 'km_primary_secondary': round(km_ps, 1), 'industrial_polygons': n_p,
            'industrial_km2': round(km2, 1), 'duplicates_skipped': dup}


def timestamp(pbf):
    try:
        r = subprocess.run(['osmium', 'fileinfo', '-g', 'header.option.osmosis_replication_timestamp', str(pbf)], capture_output=True, text=True)
        return r.stdout.strip() or None
    except Exception:
        return None


def main():
    t0 = time.time()
    src = {'source': 'OpenStreetMap via Geofabrik extracts', 'licence': 'ODbL 1.0, © OpenStreetMap contributors', 'grid': {'bbox': BBOX, 'res': RES},
           'roads': {'motorway_trunk': sorted(MT), 'primary_secondary': sorted(PS)}, 'industrial': 'landuse=industrial (ways and multipolygons)',
           'fetched_at': dt.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ'), 'extracts': {}}
    for name, path in EXTRACTS:
        pbf = TMP / f'{name}.osm.pbf'
        url, size = download([m.format(path=path) for m in MIRRORS], pbf)
        ts = timestamp(pbf)
        log(name, 'завантажено', round(size / 2**20), 'МБ', 'стан', ts)
        st = process(name, pbf)
        pbf.unlink(missing_ok=True)
        src['extracts'][name] = {'url': url, 'bytes': size, 'osm_timestamp': ts, **st}
        if name == 'ukraine':
            ix0 = int((CRIMEA[0] - BBOX[0]) / RES); ix1 = int((CRIMEA[2] - BBOX[0]) / RES)
            iy0 = int((BBOX[3] - CRIMEA[3]) / RES); iy1 = int((BBOX[3] - CRIMEA[1]) / RES)
            km_cr = float((road_mt + road_ps)[iy0:iy1 + 1, ix0:ix1 + 1].sum())
            log('Крим у витягу України: головних доріг', round(km_cr), 'км (прямокутник з частиною материка)')
            src['crimea_check_km'] = round(km_cr, 1)
            if km_cr < 2500:
                try:
                    pbf = TMP / 'crimea.osm.pbf'
                    url, size = download(['https://download.geofabrik.de/russia/crimean-fed-district-latest.osm.pbf',
                                          'http://download.openstreetmap.fr/extracts/europe/ukraine/crimea.osm.pbf'], pbf)
                    ts = timestamp(pbf)
                    st = process('crimea', pbf, clip=CRIMEA); pbf.unlink(missing_ok=True)
                    src['extracts']['crimea'] = {'url': url, 'bytes': size, 'osm_timestamp': ts, 'clip_bbox': CRIMEA, **st,
                                                 'note': 'only for the territory of the Autonomous Republic of Crimea and Sevastopol (Ukraine); the extract name is Geofabrik’s'}
                except Exception as e:
                    log('Крим: окремий витяг не вдалося взяти', e)
    np.savez_compressed(OUT / 'osm_cells.npz', road_mt=road_mt, road_ps=road_ps, industrial=ind)
    (HERE / 'raw' / f'sources_{TASK}.json').write_text(json.dumps(src, ensure_ascii=False, indent=1), encoding='utf8')
    log(f'готово за {time.time() - t0:.0f} с; разом магістралі {road_mt.sum():.0f} км, основні {road_ps.sum():.0f} км, промислові {ind.sum():.0f} км²')


if __name__ == '__main__':
    main()
