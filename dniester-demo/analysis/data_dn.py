"""Ряди для аналізу Дністра: погода басейну (ERA5, ERA5-Land), станції GHCN (висота снігу), витрата за відкритими
моделями, виміряний стік EStreams і IMGW."""
import csv, gzip, json
import numpy as np
import pandas as pd
import pyproj
from common import RAW, CRS

START, END = '2000-11-01', '2026-10-31'


def _weights(lat, lon):
    """Частка басейну в кожній клітинці сітки ERA5 (центри комірок 60 м)."""
    g = np.load(RAW / 'static' / 'grid60.npz'); T = g['transform']
    rows, cols = np.nonzero(g['basin'][::4, ::4])
    x = T[2] + (cols * 4 + 0.5) * T[0]; y = T[5] + (rows * 4 + 0.5) * T[4]
    lo, la = pyproj.Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True).transform(x, y)
    i = np.round((la - lat[0]) / (lat[1] - lat[0])).astype(int); j = np.round((lo - lon[0]) / (lon[1] - lon[0])).astype(int)
    w = np.zeros((len(lat), len(lon))); np.add.at(w, (i, j), 1)
    return w / w.sum()


def forcing():
    z = np.load(RAW / 'era5' / 'daily.npz')
    w = _weights(z['lat'], z['lon']); w1 = _weights(z['lat1'], z['lon1'])
    idx = pd.date_range(str(z['start']), periods=z['p'].shape[2])
    f = pd.DataFrame({k: np.tensordot(w, z[k].astype(float), axes=([0, 1], [0, 1])) / 10 for k in ['p', 'tmean', 'tmin', 'tmax']}, index=idx)
    f['snow'] = np.tensordot(w1, z['sd'].astype(float), axes=([0, 1], [0, 1])) / 10          # см
    return f.loc[START:END], {'cells': int((w > 0).sum()), 'cells1': int((w1 > 0).sum())}


def flow():
    return pd.read_csv(RAW / 'flow' / 'zalishchyky.csv.gz', parse_dates=['date']).set_index('date')


def stations():
    """Висота снігу GHCN (см) і день, коли снігу напевно немає. Станції повідомляють лише висоту понад 0, тож «немає снігу»
    це день без повідомлення про сніг, коли станція працювала й середня температура п'яти попередніх днів була від 5 °C."""
    d = pd.read_csv(RAW / 'ghcn' / 'obs.csv.gz')
    d['date'] = pd.to_datetime(d.DATE.astype(str))
    out = []
    for c, g in d.groupby('ID'):
        p = g.pivot_table(index='date', columns='ELEMENT', values='DATA_VALUE').asfreq('D')
        if 'SNWD' not in p or p.SNWD.notna().sum() < 100:
            continue
        s = p.SNWD / 10
        s = s.where(s <= 100)
        t = p.TAVG / 10 if 'TAVG' in p else (p.TMAX + p.TMIN) / 20
        warm = t.rolling(5, min_periods=4).mean() >= 5
        s = s.mask(s.isna() & warm & t.notna() & p.SNWD.isna(), 0.0)
        out.append(pd.DataFrame({'code': c, 'date': s.index, 'snow': s.values}).dropna())
    return pd.concat(out, ignore_index=True)


def strwiaz():
    p = RAW / 'obs' / 'strwiaz.csv.gz'
    if not p.exists():
        return None
    rows = list(csv.reader(gzip.open(p, 'rt', encoding='utf8')))
    out = {}
    for r in rows:
        hy, hm, d = int(r[3]), int(r[4]), int(r[5])
        m = (hm + 9) % 12 + 1; y = hy - 1 if m >= 11 else hy
        q = float(r[7]) if r[7] else np.nan
        try:
            out[pd.Timestamp(y, m, d)] = q if q < 99999 else np.nan
        except ValueError:
            pass
    return pd.Series(out).sort_index()
