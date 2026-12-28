"""Дані для демо «Пожежі світу» (/cases/world-fires/): NASA FIRMS і Copernicus Sentinel-2.

Запускається в GitHub Actions (.github/workflows/fires-data.yml), бо мережа сесії до firms.modaps.eosdis.nasa.gov
і AWS закрита. Аргумент задає задачу:
  probe  перевірка джерел (raw/probe.txt)
  firms  річні архіви FIRMS за країнами: MODIS 2001-2025 і VIIRS S-NPP 2012-2025 → агрегати в raw/*.parquet
  s2     Sentinel-2 L2A до і після для трьох пожеж → знімки, dNBR і статистика в raw/s2/<випадок>/
  all    firms, потім s2

Сирі виявлення FIRMS (понад 100 млн рядків) у репозиторій не кладуться: лише агрегати першого рівня,
з яких analyze.py рахує все інше, і sources.json з адресами, розмірами й sha256 кожного архіву.

Правила відбору (як у методиці демо):
- MODIS C6.1, тип 0 (імовірна пожежа рослинності), достовірність ≥ 30; типи 1 (вулкан), 2 (інше статичне
  джерело на суші: факели, промисловість) і 3 (у морі) рахуються окремо.
- VIIRS 375 м (S-NPP, колекція 2), тип 0, достовірність n або h.
- Країна точки: власна прив'язка до Natural Earth 10m з точки зору України (АР Крим і Севастополь у складі України),
  растр 0,02°; точки поза контурами отримують найближчу країну в межах 0,05°. Для звірки зберігається, з якого
  файлу FIRMS прийшла точка.

Запуск: python fires-demo/analysis/fetch.py <задача> <тека geojson Natural Earth>
"""
import hashlib, io, json, sys, time, zipfile
from datetime import date, datetime, timezone
from pathlib import Path

import numpy as np
import requests

HERE = Path(__file__).resolve().parent
RAW = HERE / 'raw'
RAW.mkdir(exist_ok=True)
TMP = Path('/tmp/firms')
UA = {'User-Agent': 'belyakovconsult-data-lab (+https://www.belyakovconsult.com)'}
FIRMS = 'https://firms.modaps.eosdis.nasa.gov'
MODIS_YEARS = list(range(2001, 2026))
VIIRS_YEARS = list(range(2012, 2026))
CLIM = (2003, 2025)          # роки з обома супутниками MODIS (Terra і Aqua) для кліматології
LOG = []
SPECIAL = {'KOS': 'XKX', 'SOL': 'SOM', 'CYN': 'CYP', 'PSX': 'PSE', 'SDS': 'SSD'}   # як у wb-demo/analysis/worldmap.py

# випадки для Sentinel-2: прямокутник (lon0, lat0, lon1, lat1), вікна до і після, початок пожежі
CASES = [
    {'id': 'chornobyl-2020', 'bbox': [29.30, 51.05, 30.30, 51.60], 'pre': '2020-03-10/2020-04-03',
     'post': '2020-04-16/2020-05-12', 'start': '2020-04-03', 'end': '2020-04-30', 'country': 'Ukraine', 'years': [2020]},
    {'id': 'evros-2023', 'bbox': [25.70, 40.82, 26.40, 41.25], 'pre': '2023-07-25/2023-08-18',
     'post': '2023-09-05/2023-10-05', 'start': '2023-08-18', 'end': '2023-09-08', 'country': 'Greece', 'years': [2023]},
    {'id': 'kangaroo-2020', 'bbox': [136.50, -36.10, 137.40, -35.65], 'pre': '2019-11-05/2019-12-19',
     'post': '2020-01-22/2020-03-05', 'start': '2019-12-19', 'end': '2020-02-05', 'country': 'Australia', 'years': [2019, 2020]},
]


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    LOG.append(s)


def save_log(name):
    (RAW / name).write_text('\n'.join(LOG), encoding='utf8')


# ---------------------------------------------------------------- завантаження

SOURCES = {}


def download(url, dest):
    """Завантажує файл, рахує sha256; повертає шлях або None, якщо файлу немає."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(4):
        try:
            with requests.get(url, headers=UA, timeout=900, stream=True) as r:
                if r.status_code == 404:
                    log('немає', url)
                    return None
                r.raise_for_status()
                h = hashlib.sha256()
                n = 0
                with open(dest, 'wb') as f:
                    for chunk in r.iter_content(1 << 22):
                        f.write(chunk); h.update(chunk); n += len(chunk)
                SOURCES[url] = {'bytes': n, 'sha256': h.hexdigest(), 'last_modified': r.headers.get('Last-Modified'),
                                'fetched_at': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}
                return dest
        except Exception as e:
            log('спроба', attempt + 1, url, repr(e)[:200])
            time.sleep(10 * (attempt + 1))
    raise RuntimeError(f'не вдалося завантажити {url}')


# ---------------------------------------------------------------- країни

def fid(p):
    for k in ('ISO_A3_EH', 'ISO_A3'):
        if p.get(k) and p[k] != '-99':
            return p[k]
    return SPECIAL.get(p['ADM0_A3']) or p['ADM0_A3']


class Countries:
    """Растр країн 0,02° і запасна прив'язка до найближчого контуру."""
    RES = 0.02
    TOP, BOTTOM = 84.0, -60.0

    def __init__(self, nev):
        import rasterio.features, rasterio.transform
        import shapely
        from shapely.geometry import shape
        from pyproj import Geod
        g = json.load(open(Path(nev) / 'ne_10m_admin_0_countries_ukr.geojson', encoding='utf8'))
        self.codes = ['']           # індекс 0 = поза країнами
        geoms, rows, shapes = {}, [], []
        geod = Geod(ellps='WGS84')
        for f in g['features']:
            p = f['properties']
            iso = fid(p)
            if p['ADM0_A3'] == 'ATA':
                continue
            if iso not in self.codes:
                self.codes.append(iso)
                rows.append({'iso': iso, 'adm0': p['ADM0_A3'], 'name_en': p.get('NAME_EN') or p.get('NAME'),
                             'name_uk': p.get('NAME_UK') or '', 'continent': p.get('CONTINENT'), 'subregion': p.get('SUBREGION'),
                             'region_wb': p.get('REGION_WB'), 'label_x': p.get('LABEL_X'), 'label_y': p.get('LABEL_Y'), 'area_km2': 0.0})
            k = self.codes.index(iso)
            shp = shape(f['geometry'])
            geoms.setdefault(k, []).append(shp)
            rows[k - 1]['area_km2'] += abs(geod.geometry_area_perimeter(shp)[0]) / 1e6
            shapes.append((f['geometry'], k))
        H = int(round((self.TOP - self.BOTTOM) / self.RES)); W = int(round(360 / self.RES))
        self.tf = rasterio.transform.from_origin(-180, self.TOP, self.RES, self.RES)
        t = time.time()
        self.R = rasterio.features.rasterize(shapes, out_shape=(H, W), transform=self.tf, fill=0, dtype='uint16')
        # запасний растр: пікселі, яких контур лише торкається (узбережжя, дрібні острови)
        self.R2 = rasterio.features.rasterize(shapes, out_shape=(H, W), transform=self.tf, fill=0, dtype='uint16', all_touched=True)
        log('растр країн', W, 'x', H, round(time.time() - t, 1), 'с,', len(self.codes) - 1, 'країн')
        self.keys = sorted(geoms)
        self.union = [shapely.union_all(geoms[k]) for k in self.keys]
        self.tree = shapely.STRtree(self.union)
        self.table = rows
        # Крим і Севастополь мають бути в Україні
        ua = self.codes.index('UKR')
        for lon, lat in [(34.10, 44.95), (34.40, 45.70), (36.20, 45.30), (33.52, 44.60)]:
            got = int(self.lookup(np.array([lat]), np.array([lon]))[0])
            assert got == ua, f'точка {lon},{lat} у растрі не в Україні: {self.codes[got]}'

    def lookup(self, lat, lon, R=None):
        R = self.R if R is None else R
        r = np.floor((self.TOP - lat) / self.RES).astype(np.int64)
        c = np.floor((lon + 180) / self.RES).astype(np.int64)
        ok = (r >= 0) & (r < R.shape[0]) & (c >= 0) & (c < R.shape[1])
        out = np.zeros(len(lat), np.uint16)
        out[ok] = R[r[ok], np.clip(c[ok], 0, R.shape[1] - 1)]
        return out

    def assign(self, lat, lon, need):
        """Індекс країни: растр центрів пікселів, далі растр дотику до контуру, далі найближчий контур у межах 0,05°."""
        import shapely
        idx = self.lookup(lat, lon)
        m0 = np.where((idx == 0) & need)[0]
        if len(m0):
            idx[m0] = self.lookup(lat[m0], lon[m0], self.R2)
        miss = np.where((idx == 0) & need)[0]
        if len(miss):
            pts = shapely.points(lon[miss], lat[miss])
            pi, ti = self.tree.query_nearest(pts, max_distance=0.05, return_distance=False)
            seen = set()
            for a, b in zip(pi, ti):
                if a in seen:
                    continue
                seen.add(a)
                idx[miss[a]] = self.keys[b]
        return idx


# ---------------------------------------------------------------- читання архівів FIRMS

COLS = ['latitude', 'longitude', 'acq_date', 'acq_time', 'satellite', 'confidence', 'frp', 'daynight', 'type']


def read_csv_bytes(data, viirs):
    import pyarrow as pa, pyarrow.csv as pv, pyarrow.compute as pc
    types = {'latitude': pa.float64(), 'longitude': pa.float64(), 'acq_date': pa.date32(), 'acq_time': pa.int32(),
             'frp': pa.float64(), 'type': pa.int32(), 'satellite': pa.string(), 'daynight': pa.string(),
             'confidence': pa.string() if viirs else pa.int32()}
    t = pv.read_csv(io.BytesIO(data), convert_options=pv.ConvertOptions(
        include_columns=COLS, include_missing_columns=True, column_types=types))
    if t.num_rows == 0:
        return None
    lat = t['latitude'].to_numpy(zero_copy_only=False)
    lon = t['longitude'].to_numpy(zero_copy_only=False)
    d = t['acq_date']
    month = pc.month(d).to_numpy(zero_copy_only=False).astype(np.int8)
    dayn = pc.cast(d, pa.int32()).to_numpy(zero_copy_only=False)        # днів від 1970-01-01
    hhmm = pc.fill_null(t['acq_time'], 0).to_numpy(zero_copy_only=False)
    frp = pc.fill_null(t['frp'], 0).to_numpy(zero_copy_only=False)
    typ = pc.fill_null(t['type'], 0).to_numpy(zero_copy_only=False).astype(np.int8)
    day = pc.equal(pc.fill_null(t['daynight'], 'D'), 'D').to_numpy(zero_copy_only=False)
    if viirs:
        conf = pc.fill_null(t['confidence'], 'n').to_numpy(zero_copy_only=False)
        ok = (conf == 'n') | (conf == 'h')
        hi = conf == 'h'
        sat = np.zeros(len(lat), np.int8)
    else:
        conf = pc.fill_null(t['confidence'], 0).to_numpy(zero_copy_only=False)
        ok = conf >= 30
        hi = conf >= 80
        sat = pc.equal(pc.fill_null(t['satellite'], ''), 'Aqua').to_numpy(zero_copy_only=False).astype(np.int8)
    return {'lat': lat, 'lon': lon, 'month': month, 'dayn': dayn, 'hhmm': hhmm, 'frp': frp, 'type': typ,
            'day': day, 'ok': ok, 'hi': hi, 'sat': sat}


def cell(lat, lon, res):
    nx = int(round(360 / res)); ny = int(round(180 / res))
    iy = np.clip(np.floor((lat + 90) / res).astype(np.int64), 0, ny - 1)
    ix = np.clip(np.floor((lon + 180) / res).astype(np.int64), 0, nx - 1)
    return iy * nx + ix


def bc(keys, n, w=None):
    return np.bincount(keys, weights=w, minlength=n)


def in_case(case, lat, lon, dayn):
    lon0, lat0, lon1, lat1 = case['bbox']
    d0 = (date.fromisoformat(case['pre'][:10]) - date(1970, 1, 1)).days
    d1 = (date.fromisoformat(case['post'][-10:]) - date(1970, 1, 1)).days
    return (lon >= lon0) & (lon <= lon1) & (lat >= lat0) & (lat <= lat1) & (dayn >= d0) & (dayn <= d1)


def firms(nev, parts=('modis', 'viirs')):
    import pandas as pd
    t0 = time.time()
    C = Countries(nev)
    NC = len(C.codes)
    pd.DataFrame(C.table).assign(idx=range(1, NC)).to_csv(RAW / 'countries.csv', index=False)
    N1, N25 = 360 * 180, 1440 * 720
    cm = {k: np.zeros(N1 * 12) for k in ('n', 'nday', 'frp')}          # клітинка 1° × місяць, 2003-2025
    q25 = {k: np.zeros(N25) for k in ('n', 'frp')}                      # 0,25°, 2003-2025
    hist = np.zeros(N1 * 20)                                             # клітинка × кошик log10 FRP (0,2)
    cy_rows, cty_rows, st_rows, chk_rows, pts = [], [], [], [], []
    for year in (MODIS_YEARS if 'modis' in parts else []):
        ty = time.time()
        url = f'{FIRMS}/data/country/zips/modis_{year}_all_countries.zip'
        path = download(url, TMP / f'modis_{year}.zip')
        if path is None:
            continue
        acc = {k: np.zeros(N1) for k in ('nT', 'nA', 'nday', 'frp', 'n100', 'nhi')}
        ctm = {k: np.zeros(NC * 12) for k in ('nT', 'nA', 'nday', 'frp')}
        st_cell = np.zeros(N1 * 4); st_cty = np.zeros(NC * 4)
        rows = 0
        with zipfile.ZipFile(path) as z:
            for name in z.namelist():
                if not name.endswith('.csv'):
                    continue
                r = read_csv_bytes(z.read(name), viirs=False)
                if r is None:
                    continue
                rows += len(r['lat'])
                veg = (r['type'] == 0) & r['ok']
                iso = C.assign(r['lat'], r['lon'], need=(r['type'] != 3))
                # звірка: куди наша прив'язка відносить точки файлу FIRMS
                bcnt = np.bincount(iso, minlength=NC)
                top = np.argsort(bcnt)[::-1][:2]
                chk_rows.append({'sensor': 'modis', 'year': year, 'file': name.split('/')[-1], 'n': int(len(iso)),
                                 'iso1': C.codes[top[0]], 'n1': int(bcnt[top[0]]), 'iso2': C.codes[top[1]], 'n2': int(bcnt[top[1]])})
                c1 = cell(r['lat'], r['lon'], 1.0)
                v = veg
                acc['nT'] += bc(c1[v & (r['sat'] == 0)], N1)
                acc['nA'] += bc(c1[v & (r['sat'] == 1)], N1)
                acc['nday'] += bc(c1[v & r['day']], N1)
                acc['frp'] += bc(c1[v], N1, r['frp'][v])
                acc['n100'] += bc(c1[v & (r['frp'] > 100)], N1)
                acc['nhi'] += bc(c1[v & r['hi']], N1)
                k = iso.astype(np.int64) * 12 + (r['month'] - 1)
                ctm['nT'] += bc(k[v & (r['sat'] == 0)], NC * 12)
                ctm['nA'] += bc(k[v & (r['sat'] == 1)], NC * 12)
                ctm['nday'] += bc(k[v & r['day']], NC * 12)
                ctm['frp'] += bc(k[v], NC * 12, r['frp'][v])
                s = ~veg & (r['type'] > 0)
                st_cell += bc(c1[s] * 4 + r['type'][s], N1 * 4)
                st_cty += bc(iso[s].astype(np.int64) * 4 + r['type'][s], NC * 4)
                if CLIM[0] <= year <= CLIM[1]:
                    km = c1 * 12 + (r['month'] - 1)
                    cm['n'] += bc(km[v], N1 * 12)
                    cm['nday'] += bc(km[v & r['day']], N1 * 12)
                    cm['frp'] += bc(km[v], N1 * 12, r['frp'][v])
                    c25 = cell(r['lat'], r['lon'], 0.25)
                    q25['n'] += bc(c25[v], N25)
                    q25['frp'] += bc(c25[v], N25, r['frp'][v])
                    fb = np.clip(np.floor(np.log10(np.maximum(r['frp'][v], 1.0)) / 0.2).astype(np.int64), 0, 19)
                    hist += bc(c1[v] * 20 + fb, N1 * 20)
                for case in CASES:
                    if year in case['years']:
                        m = in_case(case, r['lat'], r['lon'], r['dayn'])
                        for i in np.where(m)[0]:
                            pts.append({'case': case['id'], 'sensor': 'modis', 'lat': round(float(r['lat'][i]), 5), 'lon': round(float(r['lon'][i]), 5),
                                        'dayn': int(r['dayn'][i]), 'hhmm': int(r['hhmm'][i]), 'frp': float(r['frp'][i]), 'type': int(r['type'][i]),
                                        'ok': bool(r['ok'][i]), 'day': bool(r['day'][i])})
        nz = np.where(acc['nT'] + acc['nA'] > 0)[0]
        cy_rows.append(pd.DataFrame({'cell': nz.astype(np.int32), 'year': np.int16(year), **{k: acc[k][nz].astype(np.float32 if k == 'frp' else np.int32) for k in acc}}))
        nzc = np.where(ctm['nT'] + ctm['nA'] > 0)[0]
        cty_rows.append(pd.DataFrame({'iso': [C.codes[i // 12] for i in nzc], 'year': np.int16(year), 'month': (nzc % 12 + 1).astype(np.int8),
                                      **{k: ctm[k][nzc].astype(np.float32 if k == 'frp' else np.int32) for k in ctm}}))
        nzs = np.where(st_cell > 0)[0]
        st_rows.append(pd.DataFrame({'cell': (nzs // 4).astype(np.int32), 'year': np.int16(year), 'type': (nzs % 4).astype(np.int8), 'n': st_cell[nzs].astype(np.int32)}))
        nzt = np.where(st_cty > 0)[0]
        st_rows.append(pd.DataFrame({'iso': [C.codes[i // 4] for i in nzt], 'year': np.int16(year), 'type': (nzt % 4).astype(np.int8), 'n': st_cty[nzt].astype(np.int32)}))
        SOURCES[url]['rows'] = rows
        log('MODIS', year, 'рядків', rows, 'пожеж (тип 0, ≥30)', int(acc['nT'].sum() + acc['nA'].sum()), 'Terra', int(acc['nT'].sum()), 'Aqua', int(acc['nA'].sum()),
            round(time.time() - ty, 1), 'с')
        path.unlink()
    if 'modis' in parts:
        pd.concat(cy_rows).to_parquet(RAW / 'modis_cell_year.parquet', index=False)
        pd.concat(cty_rows).to_parquet(RAW / 'modis_country_month.parquet', index=False)
        st = pd.concat(st_rows)
        st[st['cell'].notna()].drop(columns=['iso']).astype({'cell': 'int32'}).to_parquet(RAW / 'modis_static_cell.parquet', index=False)
        st[st['iso'].notna()].drop(columns=['cell']).to_parquet(RAW / 'modis_static_country.parquet', index=False)
        nz = np.where(cm['n'] > 0)[0]
        pd.DataFrame({'cell': (nz // 12).astype(np.int32), 'month': (nz % 12 + 1).astype(np.int8), 'n': cm['n'][nz].astype(np.int32),
                      'nday': cm['nday'][nz].astype(np.int32), 'frp': cm['frp'][nz].astype(np.float32)}).to_parquet(RAW / 'modis_cell_month.parquet', index=False)
        nz = np.where(q25['n'] > 0)[0]
        pd.DataFrame({'cell': nz.astype(np.int32), 'n': q25['n'][nz].astype(np.int32), 'frp': q25['frp'][nz].astype(np.float32)}).to_parquet(RAW / 'modis_q25.parquet', index=False)
        nz = np.where(hist > 0)[0]
        pd.DataFrame({'cell': (nz // 20).astype(np.int32), 'bin': (nz % 20).astype(np.int8), 'n': hist[nz].astype(np.int32)}).to_parquet(RAW / 'modis_frp_hist.parquet', index=False)
    log('MODIS готово', round(time.time() - t0, 1), 'с')

    # VIIRS S-NPP: країни за місяцями, клітинки 1° за роками, сітка 0,1° за 2025 рік
    vct_rows, vcy_rows = [], []
    N01 = 3600 * 1800
    for year in (VIIRS_YEARS if 'viirs' in parts else []):
        ty = time.time()
        url = f'{FIRMS}/data/country/zips/viirs-snpp_{year}_all_countries.zip'
        path = download(url, TMP / f'viirs_{year}.zip')
        if path is None:
            continue
        ctm = {k: np.zeros(NC * 12) for k in ('n', 'nday', 'frp')}
        cyv = np.zeros(N1)
        g01 = {k: np.zeros(N01) for k in ('n', 'frp', 'nday')} if year == VIIRS_YEARS[-1] else None
        rows = 0
        with zipfile.ZipFile(path) as z:
            for name in z.namelist():
                if not name.endswith('.csv'):
                    continue
                r = read_csv_bytes(z.read(name), viirs=True)
                if r is None:
                    continue
                rows += len(r['lat'])
                v = (r['type'] == 0) & r['ok']
                iso = C.assign(r['lat'], r['lon'], need=v)
                if year in (2016, 2025):
                    bcnt = np.bincount(iso, minlength=NC); top = np.argsort(bcnt)[::-1][:2]
                    chk_rows.append({'sensor': 'viirs', 'year': year, 'file': name.split('/')[-1], 'n': int(len(iso)),
                                     'iso1': C.codes[top[0]], 'n1': int(bcnt[top[0]]), 'iso2': C.codes[top[1]], 'n2': int(bcnt[top[1]])})
                k = iso.astype(np.int64) * 12 + (r['month'] - 1)
                ctm['n'] += bc(k[v], NC * 12)
                ctm['nday'] += bc(k[v & r['day']], NC * 12)
                ctm['frp'] += bc(k[v], NC * 12, r['frp'][v])
                c1 = cell(r['lat'], r['lon'], 1.0)
                cyv += bc(c1[v], N1)
                if g01 is not None:
                    c01 = cell(r['lat'], r['lon'], 0.1)
                    g01['n'] += bc(c01[v], N01)
                    g01['frp'] += bc(c01[v], N01, r['frp'][v])
                    g01['nday'] += bc(c01[v & r['day']], N01)
                for case in CASES:
                    if year in case['years']:
                        m = in_case(case, r['lat'], r['lon'], r['dayn'])
                        for i in np.where(m)[0]:
                            pts.append({'case': case['id'], 'sensor': 'viirs', 'lat': round(float(r['lat'][i]), 5), 'lon': round(float(r['lon'][i]), 5),
                                        'dayn': int(r['dayn'][i]), 'hhmm': int(r['hhmm'][i]), 'frp': float(r['frp'][i]), 'type': int(r['type'][i]),
                                        'ok': bool(r['ok'][i]), 'day': bool(r['day'][i])})
        nzc = np.where(ctm['n'] > 0)[0]
        vct_rows.append(pd.DataFrame({'iso': [C.codes[i // 12] for i in nzc], 'year': np.int16(year), 'month': (nzc % 12 + 1).astype(np.int8),
                                      **{k: ctm[k][nzc].astype(np.float32 if k == 'frp' else np.int32) for k in ctm}}))
        nz = np.where(cyv > 0)[0]
        vcy_rows.append(pd.DataFrame({'cell': nz.astype(np.int32), 'year': np.int16(year), 'n': cyv[nz].astype(np.int32)}))
        if g01 is not None:
            nz = np.where(g01['n'] > 0)[0]
            pd.DataFrame({'cell': nz.astype(np.int32), 'n': g01['n'][nz].astype(np.int32), 'frp': g01['frp'][nz].astype(np.float32),
                          'nday': g01['nday'][nz].astype(np.int32)}).to_parquet(RAW / f'viirs_d01_{year}.parquet', index=False)
        SOURCES[url]['rows'] = rows
        log('VIIRS', year, 'рядків', rows, 'пожеж', int(ctm['n'].sum()), round(time.time() - ty, 1), 'с')
        path.unlink()
    if 'viirs' in parts:
        pd.concat(vct_rows).to_parquet(RAW / 'viirs_country_month.parquet', index=False)
        pd.concat(vcy_rows).to_parquet(RAW / 'viirs_cell_year.parquet', index=False)
    tag = '_'.join(parts)
    pd.DataFrame(chk_rows).to_csv(RAW / ('assign_check.csv' if len(parts) == 2 else f'assign_check_{tag}.csv'), index=False)
    pd.DataFrame(pts).to_csv(RAW / ('case_points.csv.gz' if len(parts) == 2 else f'case_points_{tag}.csv.gz'), index=False)
    log('FIRMS готово', round(time.time() - t0, 1), 'с')


# ---------------------------------------------------------------- Sentinel-2

VALID_SCL = (2, 4, 5)        # темні ділянки (сюди часто потрапляють опіки), рослинність, ґрунт; без хмар, тіней, води, снігу і «некласифікованого» (7: краї хмар і серпанок)
SEV = [0.10, 0.27, 0.44, 0.66]   # пороги dNBR (Key & Benson, USGS): низька, помірно низька, помірно висока, висока
SEV_COL = [(255, 214, 102), (248, 150, 30), (232, 93, 4), (217, 4, 41)]


def case_points_direct():
    """Виявлення VIIRS і MODIS у прямокутниках випадків з річних файлів FIRMS окремих країн (без повного збору)."""
    import pandas as pd
    rows = []
    for case in CASES:
        for year in case['years']:
            for sensor, path, viirs in (('viirs', f'viirs-snpp/{year}/viirs-snpp_{year}_{case["country"]}.csv', True),
                                        ('modis', f'modis/{year}/modis_{year}_{case["country"]}.csv', False)):
                url = f'{FIRMS}/data/country/{path}'
                f = download(url, TMP / path.replace('/', '_'))
                if f is None:
                    continue
                r = read_csv_bytes(f.read_bytes(), viirs=viirs)
                SOURCES[url]['rows'] = int(len(r['lat'])) if r else 0
                if r is None:
                    continue
                m = in_case(case, r['lat'], r['lon'], r['dayn'])
                for i in np.where(m)[0]:
                    rows.append({'case': case['id'], 'sensor': sensor, 'lat': round(float(r['lat'][i]), 5), 'lon': round(float(r['lon'][i]), 5),
                                 'dayn': int(r['dayn'][i]), 'hhmm': int(r['hhmm'][i]), 'frp': float(r['frp'][i]), 'type': int(r['type'][i]),
                                 'ok': bool(r['ok'][i]), 'day': bool(r['day'][i])})
                log('точки', case['id'], sensor, year, int(m.sum()))
    df = pd.DataFrame(rows)
    df.to_csv(RAW / 'case_points_s2.csv.gz', index=False)
    return df


def s2(only=None):
    import pandas as pd
    from pystac_client import Client
    cat = Client.open('https://earth-search.aws.element84.com/v1')
    pts = pd.read_csv(RAW / 'case_points.csv.gz') if (RAW / 'case_points.csv.gz').exists() else case_points_direct()
    for case in CASES:
        if only and only != 'all' and case['id'] != only:
            continue
        try:
            s2_case(case, cat, pts[pts['case'] == case['id']] if len(pts) else pts)
        except Exception as e:
            import traceback
            log('S2 помилка', case['id'], repr(e)[:400])
            log(traceback.format_exc()[-1500:])


def s2_case(case, cat, pts):
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from rasterio.vrt import WarpedVRT
    from pyproj import Transformer
    from scipy import ndimage
    from PIL import Image

    t0 = time.time()
    out = RAW / 's2' / case['id']
    out.mkdir(parents=True, exist_ok=True)
    lon0, lat0, lon1, lat1 = case['bbox']
    lonc, latc = (lon0 + lon1) / 2, (lat0 + lat1) / 2
    epsg = (32600 if latc >= 0 else 32700) + int((lonc + 180) // 6) + 1
    tr = Transformer.from_crs(4326, epsg, always_xy=True)
    xs, ys = tr.transform([lon0, lon1, lon0, lon1, lonc, lonc], [lat0, lat0, lat1, lat1, lat0, lat1])
    RES = 20
    x0, x1 = min(xs), max(xs); y0, y1 = min(ys), max(ys)
    W, H = int((x1 - x0) // RES), int((y1 - y0) // RES)
    TF = from_origin(x0, y1, RES, RES)
    crs = f'EPSG:{epsg}'
    log('S2', case['id'], crs, W, 'x', H)

    def scale_offset(it, a):
        """Масштаб і зсув відбиття. Без метаданих: 0,0001; для базової лінії обробки від 04.00 зсув −0,1,
        якщо Earth Search його ще не врахував (earthsearch:boa_offset_applied)."""
        rb = a.extra_fields.get('raster:bands') or []
        sc = float((rb[0].get('scale') if rb else None) or 0.0001)
        if rb and rb[0].get('offset') is not None:
            return sc, float(rb[0]['offset'])
        try:
            pb = float(it.properties.get('s2:processing_baseline') or 0)
        except (TypeError, ValueError):
            pb = 0.0
        return sc, (-0.1 if pb >= 4.0 and not it.properties.get('earthsearch:boa_offset_applied') else 0.0)

    def read(items, key, w, h, tf, resampling, reflect=True, only=None):
        arr = np.zeros((h, w), np.float32); got = np.zeros((h, w), bool)
        for it in items:
            a = it.assets[key]
            sc, off = scale_offset(it, a) if reflect else (1.0, 0.0)
            with rasterio.open(a.href) as src:
                with WarpedVRT(src, crs=crs, transform=tf, width=w, height=h, resampling=resampling, src_nodata=0, nodata=0) as vrt:
                    x = vrt.read(1).astype(np.float32)
            m = (x != 0) & ~got
            if only is not None:
                m &= only
            arr[m] = x[m] * sc + off if reflect else x[m]
            got |= m
        return arr, got

    def search(window):
        """Знімки за вікном: спершу перероблена колекція 1 (однакова обробка всіх років), далі звичайна L2A.
        Для кожної плитки й дати лишається один знімок з найновішою обробкою."""
        for coll in ('sentinel-2-c1-l2a', 'sentinel-2-l2a'):
            try:
                items = list(cat.search(collections=[coll], bbox=case['bbox'], datetime=window,
                                        query={'eo:cloud_cover': {'lt': 80}}, max_items=400).items())
            except Exception as e:
                log('  пошук', coll, repr(e)[:160]); items = []
            if items:
                break
        best = {}
        for it in items:
            p = it.properties
            tile = (p.get('mgrs:utm_zone'), p.get('mgrs:latitude_band'), p.get('mgrs:grid_square')) if p.get('mgrs:grid_square') else it.id.split('_')[1]
            k = (str(tile), p['datetime'][:10])
            v = (str(p.get('s2:processing_baseline') or ''), it.id)
            if k not in best or v > best[k][0]:
                best[k] = (v, it)
        by = {}
        for (tile, d), (_, it) in best.items():
            by.setdefault(d, []).append(it)
        log('  колекція', coll, 'знімків', len(items), 'після відбору', sum(len(v) for v in by.values()))
        return by

    def order_dates(window, prefer_late):
        """Дати від найближчої до пожежі; дуже хмарні (чисто < 10%) пропускаються."""
        by = search(window)
        f = 10
        tfl = from_origin(x0, y1, RES * f, RES * f)
        out = []
        for d in sorted(by, reverse=prefer_late):
            scl, got = read(by[d], 'scl', W // f, H // f, tfl, Resampling.nearest, reflect=False)
            clear = float(np.isin(scl, VALID_SCL).sum() / max(1, got.size))
            log('  ', d, len(by[d]), 'плиток', 'покриття', round(float(got.mean()), 3), 'чисто', round(clear, 3))
            if clear >= 0.10:
                out.append((d, by[d], clear))
        if not out:
            raise RuntimeError(f'немає знімків {window}')
        it0 = out[0][1][0]
        a0 = it0.assets['red']
        log('  приклад метаданих', it0.id, 'baseline', it0.properties.get('s2:processing_baseline'), 'offset_applied',
            it0.properties.get('earthsearch:boa_offset_applied'), 'raster:bands', (a0.extra_fields.get('raster:bands') or [None])[0])
        return out

    def composite(dates, tag):
        """Найкращий доступний піксель: кожен піксель бере перша дата (найближча до пожежі), де він без хмар."""
        bands = {k: np.zeros((H, W), np.float32) for k in ('red', 'green', 'blue', 'nir08', 'swir22')}
        scl_c = np.zeros((H, W), np.float32); got_c = np.zeros((H, W), bool); filled = np.zeros((H, W), bool)
        used = []
        for d, items, clear in dates:
            if filled.mean() >= 0.985 or len(used) >= 6:
                break
            scl, got = read(items, 'scl', W, H, TF, Resampling.nearest, reflect=False)
            okd = np.isin(scl, VALID_SCL)
            new = okd & ~filled
            fill_vis = got & ~got_c          # для картинки: хмари першої дати, якщо інших немає
            if new.sum() < 0.003 * new.size and not fill_vis.any():
                continue
            take = new | (fill_vis & ~filled)
            for k, rs in (('red', Resampling.average), ('green', Resampling.average), ('blue', Resampling.average),
                          ('nir08', Resampling.bilinear), ('swir22', Resampling.bilinear)):
                x, _ = read(items, k, W, H, TF, rs)
                bands[k][take] = x[take]
            scl_c[take] = scl[take]; got_c |= got
            filled |= new
            used.append((d, [(i.id, i.properties.get('eo:cloud_cover', 0)) for i in items], round(float(new.mean()), 4)))
            log('   ', tag, d, 'нових чистих пікселів', round(float(new.mean()), 3), 'разом', round(float(filled.mean()), 3))
        for k in bands:
            band[tag, k] = bands[k]
        band[tag, 'scl'] = scl_c; band[tag, 'got'] = got_c
        return used

    band = {}
    upre = composite(order_dates(case['pre'], prefer_late=True), 'pre')
    upost = composite(order_dates(case['post'], prefer_late=False), 'post')
    dpre, dpost = upre[0][0], upost[0][0]
    log('  до', [u[0] for u in upre], 'після', [u[0] for u in upost])
    meta = {'pre': (dpre, [x for u in upre for x in u[1]]), 'post': (dpost, [x for u in upost for x in u[1]]),
            'preDates': [[u[0], u[2]] for u in upre], 'postDates': [[u[0], u[2]] for u in upost]}
    finish_case(case, band, meta, pts, tr, x0, y1, W, H, RES, epsg, out, t0)


def finish_case(case, band, meta, pts, tr, x0, y1, W, H, RES, epsg, out, t0):
    """dNBR, звʼязок опіків з виявленнями FIRMS, статистика й зображення (окремо, щоб перевіряти без мережі)."""
    from scipy import ndimage
    from PIL import Image
    dpre, mpre = meta['pre']; dpost, mpost = meta['post']
    valid = np.isin(band['pre', 'scl'], VALID_SCL) & np.isin(band['post', 'scl'], VALID_SCL)

    def nbr(t):
        n, s = band[t, 'nir08'], band[t, 'swir22']
        return np.where(n + s > 0, (n - s) / np.maximum(n + s, 1e-6), 0)
    dnbr = np.where(valid, nbr('pre') - nbr('post'), np.nan).astype(np.float32)

    # виявлення FIRMS у вікні пожежі → пікселі сітки
    start = (date.fromisoformat(case['start']) - date(1970, 1, 1)).days
    end = (date.fromisoformat(dpost) - date(1970, 1, 1)).days
    P = pts[(pts['dayn'] >= start - 1) & (pts['dayn'] <= end) & (pts['type'] == 0)].copy() if len(pts) else pts
    det = {}
    for sensor, buf in (('viirs', 375), ('modis', 1000)):
        q = P[P['sensor'] == sensor] if len(P) else P
        if len(q):
            px, py = tr.transform(q['lon'].values, q['lat'].values)
            col = ((np.array(px) - x0) // RES).astype(int); row = ((y1 - np.array(py)) // RES).astype(int)
            ok = (col >= 0) & (col < W) & (row >= 0) & (row < H)
            det[sensor] = {'col': col[ok], 'row': row[ok], 'day': (q['dayn'].values[ok] - start), 'frp': q['frp'].values[ok], 'buf': buf,
                           'conf': q['ok'].values[ok]}
        else:
            det[sensor] = {'col': np.array([], int), 'row': np.array([], int), 'day': np.array([], int), 'frp': np.array([]), 'buf': buf, 'conf': np.array([], bool)}
    V = det['viirs']
    mask_det = np.zeros((H, W), bool)
    mask_det[V['row'], V['col']] = True
    burned = (dnbr >= SEV[0])
    if mask_det.any():
        dist, (ir, ic) = ndimage.distance_transform_edt(~mask_det, return_indices=True)
        dist = dist * RES
        dayr = np.full((H, W), -1, np.int32)
        dayr[V['row'], V['col']] = np.maximum(V['day'], 0)   # перший день, якщо кілька в пікселі: нижче
        for rr, cc, dd in sorted(zip(V['row'], V['col'], V['day']), key=lambda t: -t[2]):
            dayr[rr, cc] = max(dd, 0)
        # опік dNBR ≥ 0,27: цілі ділянки, яких торкається виявлення (375 м); слабкий опік 0,1-0,27 лише в межах 1 км
        near = dist <= V['buf']
        strong = dnbr >= SEV[1]
        lab27, _ = ndimage.label(strong, structure=np.ones((3, 3)))
        ids = np.unique(lab27[near & strong]); ids = ids[ids > 0]
        linked = (np.isin(lab27, ids) & strong) | (burned & ~strong & (dist <= 1000))
        nearest_day = dayr[ir, ic]
        prog = np.where(linked & (dist <= 1500), nearest_day, -1)
    else:
        dist = np.full((H, W), np.inf); linked = np.zeros((H, W), bool); prog = np.full((H, W), -1)
    PX_HA = RES * RES / 1e4
    vfrac = float(valid.mean())
    cls = np.digitize(np.nan_to_num(dnbr, nan=-9), SEV)        # 0 ненеушкоджене … 4 висока
    area = {k: round(float(((cls == i + 1) & valid).sum() * PX_HA), 1) for i, k in enumerate(['low', 'modlow', 'modhigh', 'high'])}
    linked_area = {k: round(float(((cls == i + 1) & linked).sum() * PX_HA), 1) for i, k in enumerate(['low', 'modlow', 'modhigh', 'high'])}
    sev27 = (dnbr >= SEV[1])
    daily = np.bincount(np.clip(V['day'], 0, 400), minlength=1).tolist() if len(V['day']) else []
    pg = prog[prog >= 0]
    grow = np.bincount(pg, minlength=(int(pg.max()) + 1 if len(pg) else 1)).astype(float) * PX_HA
    stats = {
        'id': case['id'], 'bbox': case['bbox'], 'epsg': epsg, 'res_m': RES, 'w': W, 'h': H, 'start': case['start'],
        'pre': {'date': dpre, 'items': [m[0] for m in mpre], 'cloud': [round(m[1], 2) for m in mpre]},
        'post': {'date': dpost, 'items': [m[0] for m in mpost], 'cloud': [round(m[1], 2) for m in mpost]},
        'preDates': meta.get('preDates', [[dpre, 1]]), 'postDates': meta.get('postDates', [[dpost, 1]]),
        'valid_share': round(vfrac, 4), 'aoi_ha': round(W * H * PX_HA, 0),
        'area_ha': area, 'linked_ha': linked_area,
        'burned_ha': round(float((burned & valid).sum() * PX_HA), 1), 'burned27_ha': round(float((sev27 & valid).sum() * PX_HA), 1),
        'linked_total_ha': round(float(linked.sum() * PX_HA), 1),
        'unlinked27_ha': round(float((sev27 & ~linked & valid).sum() * PX_HA), 1),
        'viirs_n': int(len(V['day'])), 'modis_n': int(len(det['modis']['day'])),
        'viirs_on_burned': round(float(burned[V['row'], V['col']].sum() / max(1, valid[V['row'], V['col']].sum())) if len(V['day']) else 0, 4),
        'viirs_on_valid': int(valid[V['row'], V['col']].sum()) if len(V['day']) else 0,
        'modis_on_burned': round(float(burned[det['modis']['row'], det['modis']['col']].sum() / max(1, valid[det['modis']['row'], det['modis']['col']].sum())) if len(det['modis']['day']) else 0, 4),
        'burned27_near_viirs_750': round(float(((dist <= 750) & sev27 & valid).sum() / max(1, (sev27 & valid).sum())), 4),
        'viirs_daily': daily, 'growth_ha': [round(x, 1) for x in grow.tolist()],
        'viirs_first': int(V['day'].min()) if len(V['day']) else None, 'viirs_last': int(V['day'].max()) if len(V['day']) else None,
        'frp_viirs_sum': round(float(V['frp'].sum()), 1),
    }

    # зображення для демо: ширина до 1400 px
    f = max(1, int(round(W / 1400)))
    w2, h2 = W // f, H // f

    def shrink(a, mode):
        a = a[:h2 * f, :w2 * f]
        if mode == 'mean':
            return np.nanmean(a.reshape(h2, f, w2, f), axis=(1, 3))
        if mode == 'max':
            return a.reshape(h2, f, w2, f).max(axis=(1, 3))
        return a[::f, ::f]

    rgbkeys = ('red', 'green', 'blue')
    lo, hi = {}, {}
    both = band['pre', 'got'] & band['post', 'got'] & valid
    if both.sum() < 1000:
        both = band['pre', 'got'] & band['post', 'got']
    for k in rgbkeys + ('nir08', 'swir22'):
        v = np.concatenate([band['pre', k][both], band['post', k][both]])
        v = v[np.isfinite(v)]
        lo[k], hi[k] = (np.percentile(v, 1), np.percentile(v, 99)) if len(v) else (0, 0.3)

    def rgb(t, keys, gamma=1.0):
        ch = []
        for k in keys:
            x = shrink(band[t, k], 'mean')
            x = np.clip((x - lo[k]) / max(hi[k] - lo[k], 1e-6), 0, 1) ** gamma
            ch.append((x * 255).astype(np.uint8))
        img = np.dstack(ch)
        got = shrink(band[t, 'got'].astype(np.float32), 'mean') > 0.5
        # пікселі, що на всіх датах композиту були під хмарами, тінню чи без даних, приглушуємо: це не попіл і не опік.
        # Клас 11 (сніг) теж: у вікнах пожеж снігу немає, а яскраві хмари SCL часто відносить саме до нього
        cloudy = shrink(np.isin(band[t, 'scl'], (0, 1, 3, 7, 8, 9, 10, 11)).astype(np.float32), 'mean') > 0.5
        img[cloudy] = (img[cloudy].astype(np.float32) * 0.28 + np.array([38, 44, 56], np.float32) * 0.72).astype(np.uint8)
        img[~got] = (11, 14, 20)
        stats.setdefault('cloudy', {})[t] = round(float(cloudy.mean()), 4)
        return img

    Image.fromarray(rgb('pre', rgbkeys, 0.85)).save(out / 'before.webp', quality=78, method=6)
    Image.fromarray(rgb('post', rgbkeys, 0.85)).save(out / 'after.webp', quality=78, method=6)
    Image.fromarray(rgb('post', ('swir22', 'nir08', 'red'), 0.9)).save(out / 'swir.webp', quality=78, method=6)
    ov = np.zeros((h2, w2, 4), np.uint8)
    c2 = shrink(np.where(valid, cls, 0).astype(np.float32), 'nearest').astype(int)
    for i, col in enumerate(SEV_COL):
        m = c2 == i + 1
        ov[m, :3] = col; ov[m, 3] = 200
    Image.fromarray(ov, 'RGBA').save(out / 'dnbr.webp', lossless=True)
    ul = np.zeros((h2, w2, 4), np.uint8)
    m = shrink((sev27 & ~linked & valid).astype(np.float32), 'mean') > 0.5
    ul[m] = (6, 214, 232, 190)
    Image.fromarray(ul, 'RGBA').save(out / 'unlinked.webp', lossless=True)
    pd2 = shrink(np.where(prog >= 0, prog + 1, 0).astype(np.float32), 'nearest')
    Image.fromarray(np.clip(pd2, 0, 255).astype(np.uint8), 'L').save(out / 'days.png', optimize=True)
    stats['img'] = {'w': w2, 'h': h2, 'f': f}
    # точки виявлень у пікселях зображення: один запис на піксель і датчик (найраніший день, сума FRP, кількість)
    agg = {}
    for si, sensor in enumerate(('viirs', 'modis')):
        D = det[sensor]
        for c, r_, d, fr in zip(D['col'], D['row'], D['day'], D['frp']):
            k = (int(c // f), int(r_ // f), si)
            a = agg.get(k)
            agg[k] = [min(a[0], int(d)), a[1] + float(fr), a[2] + 1] if a else [int(d), float(fr), 1]
    stats['points'] = [[k[0], k[1], v[0], round(v[1], 1), v[2], k[2]] for k, v in sorted(agg.items(), key=lambda t: t[1][0])]
    (out / 'stats.json').write_text(json.dumps(stats, ensure_ascii=False), encoding='utf8')
    log('  S2', case['id'], 'готово', round(time.time() - t0, 1), 'с; згоріло (dNBR≥0,1)', stats['burned_ha'], 'га; повʼязано з FIRMS', stats['linked_total_ha'],
        'га; VIIRS', stats['viirs_n'], 'на опіках', stats['viirs_on_burned'])


# ---------------------------------------------------------------- перевірка джерел (перший запуск)

def probe(nev):
    log('probe: див. попередню версію fetch.py; зараз перевіряється лише наявність архівів')
    for u in [f'{FIRMS}/data/country/zips/modis_2001_all_countries.zip', f'{FIRMS}/data/country/zips/viirs-snpp_2012_all_countries.zip']:
        r = requests.get(u, headers={**UA, 'Range': 'bytes=0-63'}, timeout=60)
        log(r.status_code, r.headers.get('Content-Range'), u)


if __name__ == '__main__':
    task = sys.argv[1] if len(sys.argv) > 1 else 'probe'
    nev = sys.argv[2] if len(sys.argv) > 2 else '/tmp/nev/geojson'
    t0 = time.time()
    try:
        if task == 'probe':
            probe(nev)
        if task in ('firms', 'all', 'modis', 'viirs'):
            firms(nev, parts=('modis', 'viirs') if task in ('firms', 'all') else (task,))
        if task in ('s2', 'all') or task.startswith('s2:'):
            s2(task.split(':', 1)[1] if ':' in task else None)
    finally:
        if SOURCES:
            name = 'sources_' + task.split(':')[0] + '.json'      # окремо за задачею: паралельні запуски не конфліктують
            (RAW / name).write_text(json.dumps(SOURCES, ensure_ascii=False, indent=1), encoding='utf8')
        log('усього', round(time.time() - t0, 1), 'с')
        save_log(f'log_{task.replace(":", "_")}.txt')
