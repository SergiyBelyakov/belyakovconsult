"""Читання даних IMGW-PIB і середні по басейну ряди погоди для демо весняної повені Бебжі."""
import json, re, unicodedata
import numpy as np
import pandas as pd
import pyproj
from common import RAW, CRS

IM = RAW / 'imgw'
TO_UTM = pyproj.Transformer.from_crs('EPSG:4326', CRS, always_xy=True)


def _num(s, status=None, miss=None):
    v = pd.to_numeric(s, errors='coerce')
    if status is not None:
        st = status.fillna('').astype(str).str.strip()
        v = v.where(st != '8')                   # 8: немає вимірювання
        v = v.where(st != 'Z')                   # Z: сумарний опад за кілька днів
        v = v.mask(st == '9', 0.0)               # 9: явища не було
    if miss is not None:
        v = v.where(v < miss)
    return v


def hydro():
    h = pd.read_csv(IM / 'hydro.csv.gz', dtype=str, keep_default_na=False)
    h['code'] = h.code.str.strip().str.strip('"').str.strip()
    hy = pd.to_numeric(h.hyear, errors='coerce').astype(int); mo = pd.to_numeric(h.month, errors='coerce').astype(int)
    yr = np.where(mo >= 11, hy - 1, hy)
    h['date'] = pd.to_datetime(dict(year=yr, month=mo, day=pd.to_numeric(h.day, errors='coerce').astype(int)), errors='coerce')
    h['H'] = _num(h.H_cm, miss=9999); h['Q'] = _num(h.Q_m3s, miss=99999); h['Tw'] = _num(h.Tw_C, miss=99.9)
    h = h.dropna(subset=['date']).drop_duplicates(['code', 'date'], keep='last')
    return h[['code', 'name', 'river', 'date', 'H', 'Q', 'Tw']]


def ice():
    rows = []
    import gzip, csv
    with gzip.open(IM / 'ice.csv.gz', 'rt', encoding='utf8') as f:
        for r in csv.reader(f):
            if len(r) >= 9:
                rows.append(r[:10] + [''] * (10 - len(r[:10])))
    d = pd.DataFrame(rows, columns=['code', 'name', 'river', 'hyear', 'hmonth', 'day', 'thick', 'kod', 'pct', 'zr'])
    d['code'] = d.code.str.strip().str.strip('"').str.strip()
    hy = pd.to_numeric(d.hyear, errors='coerce'); hm = pd.to_numeric(d.hmonth, errors='coerce')
    mo = ((hm + 9) % 12) + 1                       # 1 = листопад
    yr = np.where(mo >= 11, hy - 1, hy)
    d['date'] = pd.to_datetime(dict(year=yr, month=mo, day=pd.to_numeric(d.day, errors='coerce')), errors='coerce')
    d['kod'] = d.kod.str.strip().str.strip('"')
    d['pct'] = pd.to_numeric(d.pct, errors='coerce') * 10
    return d.dropna(subset=['date'])


def meteo():
    """Повертає довгу таблицю: code, name, date, tmax, tmin, tmean, p, snow (см), swe (мм), kind."""
    out = []
    k = pd.read_csv(IM / 'klimat.csv.gz', header=None, dtype=str, keep_default_na=False)
    k = k.iloc[:, :18]
    k.columns = ['code', 'name', 'y', 'm', 'd', 'tmax', 'wtmax', 'tmin', 'wtmin', 'tmean', 'wtmean', 'tg', 'wtg', 'p', 'wp', 'roop', 'snow', 'wsnow']
    k['tmax'] = _num(k.tmax, k.wtmax); k['tmin'] = _num(k.tmin, k.wtmin); k['tmean'] = _num(k.tmean, k.wtmean)
    k['p'] = _num(k.p, k.wp); k['snow'] = _num(k.snow, k.wsnow); k['swe'] = np.nan; k['kind'] = 'klimat'
    out.append(k)
    o = pd.read_csv(IM / 'opad.csv.gz', header=None, dtype=str, keep_default_na=False)
    o = o.iloc[:, :12]
    o.columns = ['code', 'name', 'y', 'm', 'd', 'p', 'wp', 'roop', 'snow', 'wsnow', 'hss', 'whss']
    o['p'] = _num(o.p, o.wp); o['snow'] = _num(o.snow, o.wsnow)
    for c in ['tmax', 'tmin', 'tmean', 'swe']:
        o[c] = np.nan
    o['kind'] = 'opad'
    out.append(o)
    s = pd.read_csv(IM / 'synop.csv.gz', header=None, dtype=str, keep_default_na=False)
    s = s.iloc[:, :20]
    s.columns = ['code', 'name', 'y', 'm', 'd', 'tmax', 'wtmax', 'tmin', 'wtmin', 'tmean', 'wtmean', 'tg', 'wtg', 'p', 'wp', 'roop', 'snow', 'wsnow', 'rwsn', 'wrwsn']
    s['tmax'] = _num(s.tmax, s.wtmax); s['tmin'] = _num(s.tmin, s.wtmin); s['tmean'] = _num(s.tmean, s.wtmean)
    s['p'] = _num(s.p, s.wp); s['snow'] = _num(s.snow, s.wsnow)
    rw = _num(s.rwsn, s.wrwsn)
    s['swe'] = rw * s.snow                          # мм/см × см = мм води
    s['kind'] = 'synop'
    out.append(s)
    cols = ['code', 'name', 'y', 'm', 'd', 'tmax', 'tmin', 'tmean', 'p', 'snow', 'swe', 'kind']
    m = pd.concat([x[cols] for x in out], ignore_index=True)
    m['code'] = m.code.str.strip()
    m['date'] = pd.to_datetime(dict(year=pd.to_numeric(m.y, errors='coerce'), month=pd.to_numeric(m.m, errors='coerce'),
                                    day=pd.to_numeric(m.d, errors='coerce')), errors='coerce')
    m = m.dropna(subset=['date']).drop(columns=['y', 'm', 'd'])
    return m


def _norm(s):
    s = unicodedata.normalize('NFKD', s.upper())
    return ''.join(c for c in s if not unicodedata.combining(c)).replace('Ł', 'L').replace('-', ' ').strip()


def station_coords(codes_names):
    """Координати станцій: API IMGW (діючі станції), інакше населений пункт GeoNames з тією самою назвою в клітинці
    1° × 1°, яку задає код станції (2-3 цифри: широта, 4-5: довгота)."""
    api = {}
    for fn in ['stations_api_meteo.json']:
        for s in json.loads((IM / fn).read_text()):
            if s.get('lon') and s.get('lat'):
                api[str(s.get('kod_stacji')).strip()] = (float(s['lon']), float(s['lat']), 'api')
    gn = json.loads((IM / 'geonames_region.json').read_text())
    idx = {}
    for name, ascii_, la, lo, fc, pop in gn:
        for k in {_norm(name), _norm(ascii_)}:
            idx.setdefault(k, []).append((lo, la, pop))
    out = {}
    for code, name in codes_names:
        if code in api:
            out[code] = api[code]; continue
        lat0, lon0 = int(code[1:3]), int(code[3:5])
        cands = []
        for part in [name] + re.split(r'[-\s]+', name)[::-1]:
            for lo, la, pop in idx.get(_norm(part), []):
                if lat0 <= la < lat0 + 1 and lon0 <= lo < lon0 + 1:
                    cands.append((lo, la, pop))
            if cands:
                break
        if cands:
            lo, la, pop = max(cands, key=lambda t: t[2])
            out[code] = (lo, la, 'geonames')
    return out


def basin_cells(step=5000.0):
    """Центри клітинок 5 км усередині басейну (UTM)."""
    g = np.load(RAW / 'static' / 'grid60.npz')
    T = g['transform']; basin = g['basin'] if 'basin' in g.files else g['labels'] > 0
    rows, cols = np.nonzero(basin)
    x = T[2] + (cols + 0.5) * T[0]; y = T[5] + (rows + 0.5) * T[4]
    kx = np.floor(x / step); ky = np.floor(y / step)
    key = kx * 100000 + ky
    u, inv, cnt = np.unique(key, return_inverse=True, return_counts=True)
    cx = np.bincount(inv, x) / cnt; cy = np.bincount(inv, y) / cnt
    return cx, cy, cnt


def basin_series(m, coords, var, cx, cy, w, radius=40000.0, k=6, power=2.0):
    """Середнє по басейну щодня: зважування оберненою відстанню (k найближчих станцій з даними в радіусі 40 км від клітинки)."""
    d = m.dropna(subset=[var])
    d = d[d.code.isin(coords)]
    st = sorted(d.code.unique())
    xy = np.array([TO_UTM.transform(coords[c][0], coords[c][1]) for c in st])
    piv = d.pivot_table(index='date', columns='code', values=var, aggfunc='mean').reindex(columns=st)
    D = np.hypot(cx[:, None] - xy[None, :, 0], cy[:, None] - xy[None, :, 1])   # клітинки × станції
    vals = piv.to_numpy()
    out = np.full(len(piv), np.nan); nst = np.zeros(len(piv), int)
    for i in range(len(piv)):
        v = vals[i]; ok = np.isfinite(v)
        if ok.sum() == 0:
            continue
        Dd = np.where(ok[None, :] & (D <= radius), D, np.inf)
        order = np.argsort(Dd, axis=1)[:, :k]
        dd = np.take_along_axis(Dd, order, 1)
        vv = v[order]
        ww = np.where(np.isfinite(dd), 1.0 / np.maximum(dd, 500.0) ** power, 0.0)
        good = ww.sum(1) > 0
        if not good.any():
            continue
        cell = (ww * np.nan_to_num(vv)).sum(1)[good] / ww.sum(1)[good]
        out[i] = np.sum(cell * w[good]) / np.sum(w[good])
        nst[i] = int((np.isfinite(dd) & (ww > 0)).any(0).sum())
    return pd.Series(out, index=piv.index), pd.Series(nst, index=piv.index), st
