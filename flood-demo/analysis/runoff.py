"""Середні по басейну ряди погоди і моделі стоку Бебжі в Бурзині: кліматологія, GR4J без снігу, GR4J + CemaNeige
(калібрування на стоці), GR4J + CemaNeige + MODIS (на стоці і сніговому покриві), градієнтний бустинг на погоді і з
супутниковим снігом. Калібрування листопад 2002 ... жовтень 2013, перевірка листопад 2013 ... жовтень 2025."""
import json
import numpy as np
import pandas as pd
from common import RAW, GAUGE, LAT
from hydro_models import run, calibrate, oudin_pet, solid_fraction, nse, kge

CAL = ('2002-11-01', '2013-10-31')
VAL = ('2013-11-01', '2025-10-31')
START = '2000-11-01'


def forcing(cache):
    from data_imgw import meteo, station_coords, basin_cells, basin_series
    p = cache / 'forcing.parquet'
    if p.exists():
        return pd.read_parquet(p), json.loads((cache / 'forcing_meta.json').read_text())
    m = meteo()
    coords = station_coords(sorted(set(zip(m.code, m.name))))
    cx, cy, w = basin_cells()
    out = {}; meta = {}
    for var in ['p', 'tmean', 'tmax', 'tmin', 'snow']:
        s, nst, used = basin_series(m, coords, var, cx, cy, w, radius=40000 if var in ('p', 'snow') else 80000, k=6)
        out[var] = s; out['n_' + var] = nst; meta[var] = used
    f = pd.DataFrame(out).sort_index()
    f = f.loc[START:'2025-12-31']
    f.to_parquet(p)
    meta['coords'] = {c: coords[c] for c in set(sum([meta[v] for v in ['p', 'tmean', 'snow']], []))}
    (cache / 'forcing_meta.json').write_text(json.dumps(meta, ensure_ascii=False))
    return f, meta


def obs_q(area_km2):
    from data_imgw import hydro
    h = hydro()
    b = h[h.code == GAUGE['code']].set_index('date').sort_index()
    q = b.Q.astype(float)
    return q, q * 86.4 / area_km2, b.H.astype(float)


def climatology(qmm, idx, cal_mask):
    doy = idx.dayofyear.values
    qc = pd.Series(qmm.values[cal_mask], index=doy[cal_mask]).groupby(level=0).mean().reindex(range(1, 367)).interpolate().bfill().ffill()
    sm = np.convolve(np.r_[qc.values[-15:], qc.values, qc.values[:15]], np.ones(31) / 31, mode='same')[15:-15]
    return sm[doy - 1]


def gbm_features(f, scf=None):
    P = f.p.fillna(0); T = f.tmean.interpolate(limit=3)
    X = pd.DataFrame(index=f.index)
    for k in [1, 3, 7, 15, 30, 60, 90, 180]:
        X[f'p{k}'] = P.rolling(k, min_periods=1).sum()
    for k in [1, 3, 7, 15, 30]:
        X[f't{k}'] = T.rolling(k, min_periods=1).mean()
    pdd = T.clip(lower=0)
    for k in [7, 15, 30]:
        X[f'pdd{k}'] = pdd.rolling(k, min_periods=1).sum()
    fs = pd.Series(solid_fraction(f.tmin.interpolate(limit=3).values, f.tmax.interpolate(limit=3).values), index=f.index)
    sol = P * fs
    hy = np.where(f.index.month >= 11, f.index.year + 1, f.index.year)
    X['solid_cum'] = sol.groupby(hy).cumsum()
    X['ndd_cum'] = (-T.clip(upper=0)).groupby(hy).cumsum()
    X['doy_s'] = np.sin(2 * np.pi * f.index.dayofyear / 365.25); X['doy_c'] = np.cos(2 * np.pi * f.index.dayofyear / 365.25)
    if scf is not None:
        s = scf.reindex(f.index)
        X['scf'] = s; X['scf_d7'] = s - s.shift(7); X['scf_d15'] = s - s.shift(15); X['scf_max30'] = s.rolling(30, min_periods=1).max()
    return X


def metrics(o, s, m):
    oo, ss = o[m], s[m]
    k = kge(oo, ss)
    return {'nse': round(nse(oo, ss), 3), 'kge': round(k[0], 3), 'r': round(k[1], 3), 'alpha': round(k[2], 3), 'beta': round(k[3], 3)}


def spring_peaks(idx, o, sims, years):
    out = []
    for y in years:
        m = (idx >= f'{y}-02-01') & (idx <= f'{y}-05-31')
        if m.sum() < 100 or not np.isfinite(o[m]).any():
            continue
        io = int(np.nanargmax(o[m])); po = float(np.nanmax(o[m])); do = idx[m][io]
        row = {'year': y, 'obs': round(po, 2), 'obs_date': str(do.date())}
        for k, s in sims.items():
            isim = int(np.nanargmax(s[m])); ps = float(np.nanmax(s[m]))
            row[k] = {'peak': round(ps, 2), 'err_pct': round((ps / po - 1) * 100, 1), 'dt_days': int((idx[m][isim] - do).days)}
        out.append(row)
    return out


def models(f, area_km2, scf, cache, log=print, obs=None):
    q_m3s, qmm, H = obs if obs is not None else obs_q(area_km2)
    idx = f.index
    Qo = qmm.reindex(idx).values
    P = f.p.fillna(0).values; T = f.tmean.interpolate(limit=5).fillna(0).values
    tmin = f.tmin.interpolate(limit=5).fillna(f.tmean).values; tmax = f.tmax.interpolate(limit=5).fillna(f.tmean).values
    fs = solid_fraction(tmin, tmax)
    E = oudin_pet(T, idx.dayofyear.values, LAT)
    years = idx.year
    hy = np.where(idx.month >= 11, years + 1, years)
    solid = P * fs
    qnbv = float(pd.Series(solid).groupby(hy).sum().loc[2001:2025].mean())
    gthr = 0.9 * qnbv
    cal = (idx >= CAL[0]) & (idx <= CAL[1]) & np.isfinite(Qo)
    val = (idx >= VAL[0]) & (idx <= VAL[1]) & np.isfinite(Qo)
    spring = (idx.month >= 2) & (idx.month <= 5)
    scf_a = scf.reindex(idx).values if scf is not None else None
    scf_m = cal & np.isfinite(scf_a) & ((idx.month >= 11) | (idx.month <= 5)) if scf is not None else None
    sims, params = {}, {}
    sims['clim'] = climatology(pd.Series(Qo, index=idx), idx, cal)
    pf = cache / 'gr4j_params.json'
    saved = json.loads(pf.read_text()) if pf.exists() else {}
    for name, snow, use_scf in [('gr4j', False, False), ('gr4j_cn', True, False), ('gr4j_cn_modis', True, True)]:
        if name in saved:
            x, score = saved[name]['x'], saved[name]['score']
        else:
            x, score = calibrate(P, T, E, fs, Qo, cal, gthr, snow=snow, scf_obs=scf_a if use_scf else None,
                                 scf_mask=scf_m if use_scf else None, seed=3)
            x = [float(v) for v in x]; score = float(score)
            saved[name] = {'x': x, 'score': score}
            pf.write_text(json.dumps(saved, indent=1))
        if snow:
            q, g, gr = run(P, T, E, fs, *x, gthr, True)
            sims[name] = q
            sims[name + '_swe'] = g; sims[name + '_scf'] = gr
        else:
            q, g, gr = run(P, T, E, fs, x[0], x[1], x[2], x[3], 0.0, 0.0, 1.0, False)
            sims[name] = q
        params[name] = {'x': [round(v, 3) for v in x], 'score': round(score, 3)}
        log('calibrated', name, params[name])
    # градієнтний бустинг (log стоку), без даних про стік у ознаках. На роках калібрування показуємо прогноз «залиш один
    # рік» (модель не бачила цього року), інакше дерева просто запам'ятовують навчальні дні
    from sklearn.ensemble import HistGradientBoostingRegressor
    def gbm():
        return HistGradientBoostingRegressor(max_iter=300, learning_rate=0.04, max_depth=5, min_samples_leaf=60,
                                             l2_regularization=1.0, random_state=0)
    for name, use in [('gbm', False), ('gbm_modis', True)]:
        X = gbm_features(f, scf if use else None)
        y = np.log1p(Qo)
        tr = cal & np.isfinite(y)
        reg = gbm().fit(X[tr], y[tr])
        pred = np.expm1(reg.predict(X))
        for yy in np.unique(hy[tr]):
            m_tr = tr & (hy != yy); m_te = cal & (hy == yy)
            pred[m_te] = np.expm1(gbm().fit(X[m_tr], y[m_tr]).predict(X[m_te]))
        sims[name] = pred
        imp = None
        params[name] = {'features': list(X.columns), 'n_train': int(tr.sum())}
    res = {}
    for k in ['clim', 'gr4j', 'gr4j_cn', 'gr4j_cn_modis', 'gbm', 'gbm_modis']:
        res[k] = {'cal': metrics(Qo, sims[k], cal), 'val': metrics(Qo, sims[k], val),
                  'val_spring': metrics(Qo, sims[k], val & spring), 'cal_spring': metrics(Qo, sims[k], cal & spring)}
    peaks = spring_peaks(idx, Qo, {k: sims[k] for k in res}, range(2014, 2026))
    return {'idx': idx, 'Qo': Qo, 'q_m3s': q_m3s, 'H': H, 'sims': sims, 'params': params, 'res': res, 'peaks': peaks,
            'gthr': gthr, 'qnbv': qnbv, 'P': P, 'T': T, 'E': E, 'fs': fs}
