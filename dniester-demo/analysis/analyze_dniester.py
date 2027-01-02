"""Аналіз для демо «Повінь на Дністрі: сніг, дощ і стік у моделях» (/cases/dniester-flood/). Основа: analyze_flood.py Бебжі.

Вхід (raw/): погода ERA5 і ERA5-Land (fetch_era5.py), витрата в Заліщиках за відкритими глобальними моделями
(fetch_flow.py), виміряний стік EStreams та IMGW (fetch_obs.py), висота снігу GHCN, басейн (fetch_dbasin.py), MODIS,
Sentinel-1 і Sentinel-2 на долині Самбір - Галич (спільні скрипти flood-demo/analysis).
Еталон витрати: реконструкція Google 2026 (LSTM), бо щоденних вимірювань у відкритому доступі немає.
Вихід: dniester-demo/src/model/data.js, dniester-demo/public/dniester/. Запуск: python3 dniester-demo/analysis/analyze_dniester.py
"""
import json, sys, csv, io, datetime as dt
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.stats import spearmanr, pearsonr

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'flood-demo' / 'analysis')); sys.path.insert(0, str(HERE))
from common import RAW, GAUGE, CRS, LAT
import data_dn as dn
from runoff import models, CAL, VAL
from snow import load_modis, scf_daily, station_validation, confusion, melt_date, winters
from mapgeo import Frame, background
from hydro_models import oudin_pet, kge, nse

PUB = HERE.parent / 'public' / 'dniester'
PUB.mkdir(parents=True, exist_ok=True)
OUT_JS = HERE.parent / 'src' / 'model' / 'data.js'
OUT_JS.parent.mkdir(parents=True, exist_ok=True)
CACHE = HERE / '.cache'; CACHE.mkdir(exist_ok=True)
FOCAL = 2021
SNAPSHOT = '2027-01-02'


def r(x, d=3):
    try:
        return None if x is None or not np.isfinite(x) else round(float(x), d)
    except TypeError:
        return x


def iso(d):
    return None if d is None or (isinstance(d, float) and not np.isfinite(d)) else pd.Timestamp(d).strftime('%Y-%m-%d')


P = {}          # числа для друку наприкінці
D = {'meta': {'snapshot': SNAPSHOT, 'focal': FOCAL, 'cal': list(CAL), 'val': list(VAL)}}

# ---------------------------------------------------------------- басейн і карта
fr = Frame()
basin_km2 = json.loads((RAW / 'static' / 'basin.geojson').read_text())['properties']['area_km2']
gauges = json.loads((RAW / 'static' / 'gauges.json').read_text())
rivers = json.loads((RAW / 'static' / 'rivers.geojson').read_text())['features']
from shapely.geometry import shape
MAIN = {'Дністер': 3, 'Стрий': 2, 'Свіча': 2, 'Лімниця': 2, 'Бистриця': 2, 'Бистриця-Солотвинська': 2, 'Бистриця-Надвірнянська': 2,
        'Гнила Липа': 2, 'Золота Липа': 2, 'Стрипа': 2, 'Серет': 2, 'Опір': 2, 'Стривігор': 2, 'Верещиця': 2}
riv = []
for f in rivers:
    nm = f['properties'].get('name') or ''
    w = MAIN.get(nm, 1)
    if f['properties']['w'] == 'canal' and nm not in MAIN:
        continue
    d = fr.path(shape(f['geometry']), tol=120)
    if d and (w > 1 or shape(f['geometry']).length > 0.12):
        riv.append({'n': nm, 'w': w, 'd': d})
gl = []
for g in gauges:
    x, y = fr.ll(g['lon'], g['lat'])
    gl.append({'code': g['code'], 'name': g['name'], 'river': g['river'], 'x': x, 'y': y,
               'area': round(basin_km2) if g['code'] == GAUGE['code'] else round(g['area_km2']), 'main': g['code'] == GAUGE['code']})
from grid20 import AOI_LL
ax0, ay0 = fr.ll(AOI_LL[0], AOI_LL[3]); ax1, ay1 = fr.ll(AOI_LL[2], AOI_LL[1])
D['map'] = {'w': fr.W, 'h': fr.H, 'basin': fr.path(fr.basin_ll, tol=60), 'rivers': riv, 'gauges': gl,
            'aoi': [ax0, ay0, ax1, ay1], 'kmPerUnit': round(1 / fr.k / 1000, 5)}
background(fr).save(PUB / 'basin_bg.webp', quality=86)
P['basin'] = {'km2': basin_km2, 'areas': {g['name']: [g['area_km2'], g['ref_km2']] for g in gauges}}

# ---------------------------------------------------------------- погода і стік
f, fmeta = dn.forcing()
FL = dn.flow()
m = load_modis()
scf = scf_daily(m)
scf40 = scf_daily(m, col='gf_basin_scf40')
ref = FL.google26
R = models(f, basin_km2, scf, CACHE, obs=(ref, ref * 86.4 / basin_km2, ref * np.nan))
idx = R['idx']
q_m3s = R['q_m3s'].reindex(idx)
k_mm = basin_km2 / 86.4                               # мм/добу → м³/с
sims_m3s = {k: R['sims'][k] * k_mm for k in ['clim', 'gr4j', 'gr4j_cn', 'gr4j_cn_modis', 'gbm', 'gbm_modis']}
hb = q_m3s                                            # замість рівня на посту: витрата за реконструкцією

# щоденні ряди для графіків (листопад 2000 ... жовтень 2025)
sel = (idx >= '2000-11-01') & (idx <= '2025-10-31')
def arr(v, d=2):
    return [None if not np.isfinite(x) else round(float(x), d) for x in np.asarray(v, float)[sel]]
series = {'start': str(idx[sel][0].date()), 'n': int(sel.sum()),
          'q': arr(q_m3s.values, 1), 'gg': arr(FL.geoglows.reindex(idx).values, 1), 'g24': arr(FL.google24.reindex(idx).values, 1),
          'p': arr(f.p.values, 1), 't': arr(f.tmean.values, 1), 'snow': arr(f.snow.values, 1),
          'scf': arr(scf.reindex(idx).values, 3), 'scf40': arr(scf40.reindex(idx).values, 3),
          'swe': arr(R['sims']['gr4j_cn_swe'], 1), 'scfm': arr(R['sims']['gr4j_cn_scf'], 3),
          'swe2': arr(R['sims']['gr4j_cn_modis_swe'], 1), 'scfm2': arr(R['sims']['gr4j_cn_modis_scf'], 3),
          'sims': {k: arr(v, 1) for k, v in sims_m3s.items()}}
(PUB / 'series.json').write_text(json.dumps(series, separators=(',', ':')), encoding='utf8')

# ---------------------------------------------------------------- моделі стоку: метрики й піки
spring = (idx.month >= 2) & (idx.month <= 5)
Qo = R['Qo']
cal = (idx >= CAL[0]) & (idx <= CAL[1]) & np.isfinite(Qo)
val = (idx >= VAL[0]) & (idx <= VAL[1]) & np.isfinite(Qo)
MODELS = ['clim', 'gr4j', 'gr4j_cn', 'gr4j_cn_modis', 'gbm', 'gbm_modis']
peaks_cal = __import__('runoff').spring_peaks(idx, Qo, {k: R['sims'][k] for k in MODELS}, range(2003, 2014))
peaks_val = R['peaks']
def peak_summary(peaks):
    out = {}
    for k in MODELS:
        e = [abs(p[k]['err_pct']) for p in peaks]; t = [abs(p[k]['dt_days']) for p in peaks]
        out[k] = {'err_med': r(np.median(e), 1), 'dt_med': r(np.median(t), 1), 'dt_le7': int(sum(1 for x in t if x <= 7))}
    return out
runoff = {'metrics': R['res'], 'params': R['params'], 'peaks': peaks_val, 'peaksCal': peaks_cal,
          'peakCal': peak_summary(peaks_cal), 'peakVal': peak_summary(peaks_val), 'gthr': r(R['gthr'], 1), 'qnbv': r(R['qnbv'], 1)}
# зміна режиму: середні за періодами калібрування і перевірки
def per(mask):
    return {'q': r(np.nanmean(q_m3s.values[mask]), 2), 'p': r(np.nanmean(f.p.values[mask]) * 365.25, 0),
            't': r(np.nanmean(f.tmean.values[mask]), 2), 'runoff_mm': r(np.nanmean(Qo[mask]) * 365.25, 0),
            'snow_days': r(np.nanmean((f.snow.values[mask] >= 1)) * 365.25, 0),
            'pet': r(np.nanmean(oudin_pet(f.tmean.values[mask], idx.dayofyear.values[mask], LAT)) * 365.25, 0)}
calm = (idx >= CAL[0]) & (idx <= CAL[1]); valm = (idx >= VAL[0]) & (idx <= VAL[1])
runoff['regime'] = {'cal': per(calm), 'val': per(valm)}
runoff['regime']['coef_cal'] = r(runoff['regime']['cal']['runoff_mm'] / runoff['regime']['cal']['p'], 3)
runoff['regime']['coef_val'] = r(runoff['regime']['val']['runoff_mm'] / runoff['regime']['val']['p'], 3)
D['runoff'] = runoff
P['runoff'] = {k: {'cal': v['cal']['kge'], 'val': v['val']['kge'], 'calS': v['cal_spring']['kge'], 'valS': v['val_spring']['kge'],
                   'nseV': v['val']['nse'], 'nseVS': v['val_spring']['nse'], 'beta': v['val']['beta']} for k, v in R['res'].items()}
P['peaks'] = {'cal': runoff['peakCal'], 'val': runoff['peakVal']}
P['regime'] = runoff['regime']
P['params'] = R['params']

# ---------------------------------------------------------------- дощ чи сніг: найбільша витрата кожного гідрологічного року
# Вода, що надійшла в басейн за 10 днів до піку: рідкі опади і танення снігу (баланс снігового запасу CemaNeige)
psol = pd.Series(R['P'] * R['fs'], index=idx); pliq = pd.Series(R['P'], index=idx) - psol
swe_ = pd.Series(R['sims']['gr4j_cn_modis_swe'], index=idx)
melt_ = (psol - swe_.diff().fillna(0)).clip(lower=0)
def driver(d, n=10):
    a, b = pliq[d - pd.Timedelta(days=n - 1):d].sum(), melt_[d - pd.Timedelta(days=n - 1):d].sum()
    return r(a, 0), r(b, 0), r(b / (a + b) if a + b > 0 else np.nan, 3)
ann = []
for y in range(2001, 2026):
    w = ref[f'{y - 1}-11-01':f'{y}-10-31']; d = w.idxmax()
    sp_, su_ = ref[f'{y}-02-01':f'{y}-04-30'], ref[f'{y}-05-01':f'{y}-10-31']
    rain, melt, share = driver(d); dsp = sp_.idxmax()
    ann.append({'y': y, 'q': r(w.max(), 0), 'd': iso(d), 'rain': rain, 'melt': melt, 'share': share, 'spring': r(sp_.max(), 0), 'dSpring': iso(dsp),
                'shareSpring': driver(dsp)[2], 'summer': r(su_.max(), 0), 'dSummer': iso(su_.idxmax())})
top = sorted(ann, key=lambda a: -a['q'])[:5]
D['drivers'] = {'years': ann, 'nRain': sum(1 for a in ann if a['share'] < 0.5), 'nSummer': sum(1 for a in ann if a['summer'] > a['spring']),
                'n': len(ann), 'springMed': r(np.median([a['spring'] for a in ann]), 0), 'summerMed': r(np.median([a['summer'] for a in ann]), 0),
                'springMax': max(a['spring'] for a in ann), 'summerMax': max(a['summer'] for a in ann)}
P['drivers'] = {**{k: v for k, v in D['drivers'].items() if k != 'years'}, 'top': top}

# ---------------------------------------------------------------- три реконструкції витрати і те, що виміряно
def ev(a, b):
    return {k: {'q': r(FL[k][a:b].max(), 0), 'd': iso(FL[k][a:b].idxmax()) if FL[k][a:b].notna().any() else None} for k in FL.columns}
both = FL['2001':'2023-12-23'].dropna()
D['recon'] = {'mean': {k: r(both[k].mean(), 0) for k in FL.columns}, 'period': [iso(both.index[0]), iso(both.index[-1])],
              'kge': {k: r(kge(both.google26.values, both[k].values)[0], 2) for k in ['google24', 'geoglows']},
              'r': {k: r(np.corrcoef(both.google26, both[k])[0, 1], 2) for k in ['google24', 'geoglows']},
              'ev2008': ev('2008-07-15', '2008-08-10'), 'ev2020': ev('2020-06-15', '2020-07-10')}
P['recon'] = D['recon']
OBS = HERE / 'obs_check.py'
if OBS.exists():
    import obs_check
    D['obs'] = obs_check.run(FL, r); P['obs'] = D['obs']

# ---------------------------------------------------------------- сніг
met = dn.stations(); coords = None
v = station_validation(met, coords)
valid = {f'{s}{t}': confusion(v, s, t) for s in ['terra', 'aqua', 'comb'] for t in [10, 40]}
# заповнений хмарами «разом» за кубами 2021 і 2024 років (той самий центральний піксель станції)
gfv = []
for y in [2021, 2024]:
    p = RAW / 'modis' / f'{y}_cube.npz'
    if not p.exists():
        continue
    z = np.load(p)
    days = [pd.Timestamp(dt.date.fromordinal(int(o))) for o in z['days']]
    codes = [str(c) for c in z['st_codes']]
    import pyproj
    tr = pyproj.Transformer.from_crs('EPSG:4326', '+proj=sinu +lon_0=0 +x_0=0 +y_0=0 +R=6371007.181 +units=m +no_defs', always_xy=True)
    c0, r0, Wm, Hm = z['win']; tm = z['tm']
    snow_obs = met.dropna(subset=['snow']).groupby(['code', 'date']).snow.max()
    api = {str(s['kod_stacji']): s for s in json.loads((RAW / 'imgw' / 'stations_api_meteo.json').read_text())}
    for c in codes:
        s = api.get(c)
        if not s:
            continue
        sx, sy = tr.transform(float(s['lon']), float(s['lat']))
        col = int((sx - tm[2]) / tm[0] - c0); row = int((sy - tm[5]) / tm[4] - r0)
        if not (0 <= row < Hm and 0 <= col < Wm):
            continue
        for k, d in enumerate(days):
            o = snow_obs.get((c, d))
            if o is None or not np.isfinite(o):
                continue
            gfv.append((y, c, d, float(o), int(z['cube'][k, row, col])))
gfv = pd.DataFrame(gfv, columns=['winter', 'code', 'date', 'depth', 'gf'])
gfv['terra'] = gfv.gf; gfv['aqua'] = gfv.gf; gfv['comb'] = gfv.gf
valid_gf = {f'gf{t}': confusion(gfv, 'comb', t) for t in [10, 40]} if len(gfv) else {}
P['snow_valid'] = {**valid, **valid_gf}

# по зимах: сніг і весняна повінь
hy = np.where(idx.month >= 11, idx.year + 1, idx.year)
swe = pd.Series(R['sims']['gr4j_cn_swe'], index=idx); scfm = pd.Series(R['sims']['gr4j_cn_scf'], index=idx)
rows = []
for y in range(2001, 2026):
    w = (idx >= f'{y - 1}-11-01') & (idx <= f'{y}-05-31')
    sp = (idx >= f'{y}-02-01') & (idx <= f'{y}-05-31')
    qs = q_m3s[sp]
    md = melt_date(scf, y); mdm = melt_date(scfm, y)
    st_s = f.snow[w]
    st_md = st_s[(st_s.index >= f'{y}-01-01') & (st_s >= 1)].index.max() if (st_s[(st_s.index >= f'{y}-01-01')] >= 1).any() else None
    rows.append({'y': y, 'qmax': r(qs.max(), 1), 'qmaxDate': iso(qs.idxmax()), 'qmean': r(qs.mean(), 1),
                 'modisDays': int((scf[(scf.index >= f'{y - 1}-11-01') & (scf.index <= f'{y}-05-31')] >= 0.5).sum()),
                 'snowMax': r(st_s.max(), 1), 'snowDays': int((st_s >= 1).sum()), 'sweMax': r(swe[w].max(), 1),
                 'melt': iso(md), 'meltModel': iso(mdm), 'meltStation': iso(st_md)})
years = pd.DataFrame(rows)
corr = {}
for c in ['modisDays', 'snowMax', 'snowDays', 'sweMax']:
    a = spearmanr(years[c], years.qmax); b = spearmanr(years[c], years.qmean)
    corr[c] = {'rho_max': r(a.statistic, 3), 'p_max': r(a.pvalue, 4), 'rho_mean': r(b.statistic, 3), 'p_mean': r(b.pvalue, 4)}
# CemaNeige проти MODIS: частка снігового покриву листопад-травень
wm = idx.month.isin([11, 12, 1, 2, 3, 4, 5])
def scf_cmp(s_model):
    o = scf.reindex(idx).values; s = np.asarray(s_model)
    mm = wm & np.isfinite(o)
    out = {'r': r(np.corrcoef(o[mm], s[mm])[0, 1], 3), 'bias': r(np.mean(s[mm] - o[mm]), 3)}
    for nm, msk in [('cal', mm & (idx >= CAL[0]) & (idx <= CAL[1])), ('val', mm & (idx >= VAL[0]) & (idx <= VAL[1]))]:
        out[nm] = r(np.corrcoef(o[msk], s[msk])[0, 1], 3)
    return out
dm = []
for rw in rows:
    if rw['melt'] and rw['meltModel']:
        dm.append((pd.Timestamp(rw['meltModel']) - pd.Timestamp(rw['melt'])).days)
# затримка піку після сходу снігу (MODIS): роки, де пік прийшов не раніше ніж за 10 днів до сходу
lags = []
for rw in rows:
    if rw['melt'] and rw['qmaxDate']:
        lg = (pd.Timestamp(rw['qmaxDate']) - pd.Timestamp(rw['melt'])).days
        rw['lag'] = lg
        if lg >= -10:
            lags.append(lg)
D_lag = {'median': r(np.median(lags), 1) if lags else None, 'n': len(lags), 'within14': int(sum(1 for x in lags if 0 <= x <= 14))}
D['snow'] = {'valid': valid, 'validGf': valid_gf, 'years': rows, 'corr': corr, 'lag': D_lag,
             'cn': scf_cmp(R['sims']['gr4j_cn_scf']), 'cnModis': scf_cmp(R['sims']['gr4j_cn_modis_scf']),
             'meltDiffMed': r(np.median(np.abs(dm)), 1) if dm else None,
             'clearShare': {s: r(np.nanmean(m[f'{s}_clear']), 3) for s in ['terra', 'aqua', 'comb']},
             'clearGf': r(np.nanmean(m['gf_basin_clear']), 3), 'nStations': int(v.code.nunique()), 'nObs': int(len(v))}
P['lag'] = D_lag
P['snow'] = {'corr': corr, 'cn': D['snow']['cn'], 'cnModis': D['snow']['cnModis'], 'meltDiffMed': D['snow']['meltDiffMed'],
             'clear': D['snow']['clearShare'], 'clearGf': D['snow']['clearGf'], 'nst': D['snow']['nStations'], 'nobs': D['snow']['nObs']}

# анімація снігу MODIS на карті басейну (зима FOCAL): стани щодня 1 січня ... 15 квітня, по 4 пікселі в байті, gzip
import gzip, pyproj
from rasterio import features as rfeat
from rasterio.transform import Affine
zc = RAW / 'modis' / f'{FOCAL}_cube.npz'
if zc.exists():
    z = np.load(zc)
    days = [dt.date.fromordinal(int(o)) for o in z['days']]
    d0 = days.index(dt.date(FOCAL, 1, 1)); d1 = days.index(dt.date(FOCAL, 4, 15)) + 1
    FW = 250; FH = int(round(fr.H * FW / fr.W))
    s = fr.W / FW
    uu, vv = np.meshgrid((np.arange(FW) + 0.5) * s, (np.arange(FH) + 0.5) * s)
    ux = fr.x0 + uu / fr.k; uy = fr.y1 - vv / fr.k
    tr = pyproj.Transformer.from_crs(CRS, '+proj=sinu +lon_0=0 +x_0=0 +y_0=0 +R=6371007.181 +units=m +no_defs', always_xy=True)
    sx, sy = tr.transform(ux.ravel(), uy.ravel())
    c0, r0, Wm, Hm = z['win']; tm = z['tm']
    col = ((sx - tm[2]) / tm[0] - c0).astype(int); row = ((sy - tm[5]) / tm[4] - r0).astype(int)
    ok = (col >= 0) & (col < Wm) & (row >= 0) & (row < Hm)
    Tf = Affine(1 / fr.k * s, 0, fr.x0, 0, -1 / fr.k * s, fr.y1)
    inb = rfeat.rasterize([(fr.basin, 1)], out_shape=(FH, FW), transform=Tf, dtype='uint8').ravel().astype(bool)
    # для анімації хмарний піксель бере останній ясний стан, якщо він не старший за 8 днів (інакше лишається хмарою)
    PERSIST = 8
    cube = z['cube'][:, np.clip(row, 0, Hm - 1), np.clip(col, 0, Wm - 1)]          # дні × пікселі карти
    last = np.full(cube.shape[1], 255, np.uint8); age = np.full(cube.shape[1], 999, np.int32)
    frames = []
    for k in range(0, d1):
        cs = cube[k]
        clear_k = cs <= 2
        last = np.where(clear_k, cs, last); age = np.where(clear_k, 0, age + 1)
        if k < d0:
            continue
        use = np.where(clear_k, cs, np.where(age <= PERSIST, last, 3))
        st = np.where(ok & inb, np.where(use <= 1, 0, np.where(use == 2, 1, np.where(use == 3, 2, 3))), 3).astype(np.uint8)
        frames.append(st)
    A = np.stack(frames)                                   # кадри × пікселі
    packed = (A[:, 0::4] | (A[:, 1::4] << 2) | (A[:, 2::4] << 4) | (A[:, 3::4] << 6)).astype(np.uint8) if FW * FH % 4 == 0 else None
    if packed is None:
        pad = (-A.shape[1]) % 4
        A2 = np.concatenate([A, np.full((A.shape[0], pad), 3, np.uint8)], 1)
        packed = (A2[:, 0::4] | (A2[:, 1::4] << 2) | (A2[:, 2::4] << 4) | (A2[:, 3::4] << 6)).astype(np.uint8)
    (PUB / f'snow{FOCAL % 100}.bin').write_bytes(packed.tobytes())
    (PUB / f'snow{FOCAL % 100}.gz').write_bytes(gzip.compress(packed.tobytes(), 9, mtime=0))
    shares = [{'snow': r(float((fr_ == 0).sum()) / max(1, (fr_ <= 2).sum()), 3), 'cloud': r(float((fr_ == 2).sum()) / max(1, (fr_ <= 2).sum()), 3)} for fr_ in frames]
    D['snow']['anim'] = {'start': str(dt.date(FOCAL, 1, 1)), 'n': d1 - d0, 'w': FW, 'h': FH, 'file': f'snow{FOCAL % 100}', 'shares': shares,
                         'persist': PERSIST, 'best': int(np.argmax([sh['snow'] * (1 - sh['cloud']) for sh in shares]))}
    P['anim'] = {'n': d1 - d0, 'bytes': len(packed.tobytes()), 'gz': (PUB / f'snow{FOCAL % 100}.gz').stat().st_size}

# ---------------------------------------------------------------- вода на знімках
S2M = ['ndwi', 'mndwi', 'mndwi_otsu', 'awei', 'scl', 'mndwi_nir', 'rf']
S1M = ['vv_fixed', 'vv_otsu', 'vh_fixed', 'change']
qd = q_m3s.copy()


def iou_table(recs, models):
    """Середній індекс Жаккара (перетин / об'єднання) між парами моделей на перевірних блоках."""
    out = {}
    for i, a in enumerate(models):
        for b in models[i + 1:]:
            vals = []
            for rc in recs:
                k = f'{a}|{b}' if f'{a}|{b}' in rc['pair'] else f'{b}|{a}'
                if k not in rc['pair'] or a not in rc['eval_water'] or b not in rc['eval_water']:
                    continue
                both = rc['pair'][k]; ua = rc['eval_water'][a] + rc['eval_water'][b] - both
                if ua > 0.5:
                    vals.append(both / ua)
            out[f'{a}|{b}'] = r(np.mean(vals), 3) if vals else None
    return out


def gauge_corr(recs, models, key_area, min_clear, clear_key):
    out = {}
    for mdl in models:
        xs, ys = [], []
        for rc in recs:
            if rc.get(clear_key, 0) < min_clear or mdl not in rc['water']:
                continue
            d = pd.Timestamp(rc['date'][:4] + '-' + rc['date'][4:6] + '-' + rc['date'][6:])
            h = hb.get(d)
            if h is None or not np.isfinite(h):
                continue
            xs.append(key_area(rc['water'][mdl])); ys.append(h)
        if len(xs) >= 5:
            s_ = spearmanr(xs, ys)
            out[mdl] = {'rho': r(s_.statistic, 3), 'n': len(xs)}
    return out


temp_area = lambda w: w['basin'] - w['perm']              # вода поза постійними водоймами JRC
# статистика Sentinel-2: повний файл року і/або частини за проміжками дат (задачі s2p), дати без повторів
S2 = None
for p_ in sorted((RAW / 's2').glob(f'{FOCAL}*.json')) if (RAW / 's2').exists() else []:
    J_ = json.loads(p_.read_text())
    if S2 is None:
        S2 = {**J_, 'dates': []}
    have = {x['date'] for x in S2['dates']}
    S2['dates'] += [x for x in J_['dates'] if x['date'] not in have]
if S2 is not None:
    S2['dates'].sort(key=lambda x: x['date'])
    recs = [x for x in S2['dates'] if x['clear_frac'] >= 0.3]
    s2 = {'dates': [x['date'] for x in recs], 'clear': [x['clear_frac'] for x in recs], 'otsu': [x['otsu'] for x in recs],
          'snow': [x['snow']['ndsi']['basin'] for x in recs], 'snowScl': [x['snow']['scl']['basin'] for x in recs],
          'zones': S2['zones_km2'], 'models': {}}
    for mdl in S2M:
        s2['models'][mdl] = {k: [x['water'].get(mdl, {}).get(k) for x in recs] for k in ['basin', 'low', 'perm', 'seas', 'never', 'on_snow']}
        s2['models'][mdl]['recall'] = [x['ref'].get(mdl, {}).get('recall') for x in recs]
        s2['models'][mdl]['fa'] = [x['ref'].get(mdl, {}).get('false_alarm') for x in recs]
    s2['otsuGlobal'] = [x.get('otsu_global') for x in recs]; s2['otsuGlobalKm2'] = [x.get('otsu_global_km2') for x in recs]
    s2['iou'] = iou_table(recs, S2M)
    s2['gauge'] = gauge_corr(recs, S2M, temp_area, 0.85, 'clear_frac')
    s2['rfImp'] = next((x['rf_importance'] for x in recs if x.get('rf_importance')), None)
    s2['hist'] = {x['date']: x['mndwi_hist'] for x in recs}
    # перша версія лісу (мітки води: постійна вода JRC разом із замерзлими озерами під снігом, суша: ліс і забудова):
    # на найсніжнішій ясній даті вона назвала водою більшу частину снігу; ряд лишено в raw/s2_naive для пастки
    pn = RAW / 's2_naive' / f'{FOCAL}.json'
    if pn.exists():
        NV = [x for x in json.loads(pn.read_text())['dates'] if x['clear_frac'] >= 0.5 and x['water'].get('rf')]
        if NV:
            x = max(NV, key=lambda x: x['snow']['ndsi']['basin'])
            y = next((z for z in recs if z['date'] == x['date']), None)
            s2['naive'] = {'date': x['date'], 'clear': x['clear_frac'], 'snow': x['snow']['ndsi']['basin'],
                           'rf': r(temp_area(x['water']['rf']), 1), 'recall': x['ref']['rf']['recall'],
                           'fa': x['ref']['rf']['false_alarm'], 'rfNew': r(temp_area(y['water']['rf']), 1) if y and y['water'].get('rf') else None}
    # усі дати каталогу з часткою ясного басейну: оброблені (JSON) і пропущені через хмари (рядки «skip clear» у журналах)
    alld = {x['date']: x['clear_frac'] for x in S2['dates']}
    for lp in sorted(RAW.glob(f'log_s2*-{FOCAL}*.txt')):
        for line in lp.read_text().splitlines():
            q_ = line.split()
            if len(q_) >= 4 and q_[1:3] == ['skip', 'clear'] and q_[0].startswith(str(FOCAL)):
                alld.setdefault(q_[0], float(q_[3]))
    s2['allDates'] = sorted([d_, r(c_, 3)] for d_, c_ in alld.items())
    # випадковий ліс біля хмар: на датах із картами частка води, яку бачить лише ліс (не MNDWI з темним NIR і не Sen2Cor),
    # не далі 200 м від хмар, тіней і пікселів без даних, проти такої ж частки всіх ясних пікселів долини
    from scipy.ndimage import distance_transform_edt
    sh = []
    for p_ in sorted((RAW / 's2maps').glob(f'{FOCAL}*_aoi_bits.npz')) if (RAW / 's2maps').exists() else []:
        z_ = np.load(p_); b_ = z_['bits']; res_ = float(z_['res'])
        valid_ = ((b_ >> 9) & 1) == 1; inb = ((b_ >> 10) & 1) == 1
        only = ((b_ >> 6) & 1 == 1) & ((b_ >> 5) & 1 == 0) & ((b_ >> 4) & 1 == 0) & valid_ & inb
        if not only.any():
            continue
        near = distance_transform_edt(valid_) * res_ <= 200
        v_ = valid_ & inb
        sh.append({'date': p_.name[:8], 'onlyKm2': r(only.sum() * res_ * res_ / 1e6, 1), 'nearOnly': r(float((only & near).sum()) / only.sum(), 3),
                   'nearAll': r(float((v_ & near).sum()) / v_.sum(), 3), 'distM': 200})
    if sh:
        s2['shadow'] = max(sh, key=lambda x: x['onlyKm2'])
    D['water'] = {'s2': s2}
    P['s2'] = {'n': len(recs), 'clear≥0.85': sum(1 for x in recs if x['clear_frac'] >= 0.85), 'gauge': s2['gauge']}
# Sentinel-1: повний файл року і/або частини (задачі s1p); прохід = дата, супутник, орбіта
S1 = None
for p_ in sorted((RAW / 's1').glob(f'{FOCAL}*.json')) if (RAW / 's1').exists() else []:
    if p_.name.endswith('_y.json'):
        continue
    J_ = json.loads(p_.read_text())
    if S1 is None:
        S1 = {**J_, 'scenes': []}
    have = {(x['date'], x['platform'], x['orbit']) for x in S1['scenes']}
    S1['scenes'] += [x for x in J_['scenes'] if (x['date'], x['platform'], x['orbit']) not in have]
if S1 is not None:
    S1['scenes'].sort(key=lambda x: (x['date'], x['orbit']))
    recs = [x for x in S1['scenes'] if x['cover'] >= 0.6]
    s1 = {'dates': [x['date'] for x in recs], 'orbit': [x['orbit'] for x in recs], 'pass': [x['pass'] for x in recs],
          'platform': [x['platform'] for x in recs], 'cover': [x['cover'] for x in recs], 'otsu': [x['otsu'] for x in recs],
          'modisSnow': [x.get('modis_snow_km2') for x in recs], 'zones': S1['zones_km2'], 'models': {}}
    for mdl in S1M:
        s1['models'][mdl] = {k: [x['water'].get(mdl, {}).get(k) for x in recs] for k in ['basin', 'low', 'perm', 'seas', 'never', 'on_snow', 'on_land']}
        s1['models'][mdl]['recall'] = [x['ref'].get(mdl, {}).get('recall') for x in recs]
        s1['models'][mdl]['fa'] = [x['ref'].get(mdl, {}).get('false_alarm') for x in recs]
    s1['otsuGlobal'] = [x.get('otsu_global') for x in recs]; s1['otsuGlobalKm2'] = [x.get('otsu_global_km2') for x in recs]
    s1['iou'] = iou_table(recs, S1M)
    s1['gauge'] = gauge_corr(recs, S1M, temp_area, 0.9, 'cover')
    s1['hist'] = {x['date'] + '_' + str(x['orbit']): x['vv_hist'] for x in recs}
    # мокрий сніг: найбільша «вода» за Оцу на проході, коли MODIS бачить сніг щонайменше на 80% басейну, і найближчий
    # ранковий (низхідний) прохід після нього; погода басейну тих днів з рядів IMGW
    from zoneinfo import ZoneInfo
    def local_time(x):
        t = min(fr.split('_')[4] for fr in x['frames'])
        u = pd.Timestamp(t[:8] + ' ' + t[9:11] + ':' + t[11:13], tz='UTC').tz_convert(ZoneInfo('Europe/Kyiv'))
        return u.strftime('%H:%M')
    # частка басейну під снігом у день проходу: ряд MODIS із заповненням хмар (той самий, що на графіках)
    scf_at = lambda d: float(scf.get(pd.Timestamp(d[:4] + '-' + d[4:6] + '-' + d[6:]), np.nan))
    s1['scf'] = [r(scf_at(x['date']), 3) if np.isfinite(scf_at(x['date'])) else None for x in recs]
    snowy = [x for x in recs if x['cover'] >= 0.9 and scf_at(x['date']) >= 0.8]
    if snowy:
        w_ = max(snowy, key=lambda x: temp_area(x['water']['vv_otsu']))
        dw = pd.Timestamp(w_['date'])
        mor = sorted([x for x in snowy if x['pass'] == 'descending' and 0 < (pd.Timestamp(x['date']) - dw).days <= 5], key=lambda x: x['date'])
        fx = lambda d, c: r(float(f[c].get(pd.Timestamp(d), np.nan)), 1)
        s1['wet'] = {'date': w_['date'], 'pass': w_['pass'], 'time': local_time(w_), 'scf': r(scf_at(w_['date']), 3),
                     'otsu': r(temp_area(w_['water']['vv_otsu']), 1),
                     'change': r(temp_area(w_['water']['change']), 1) if 'change' in w_['water'] else None,
                     'vh': r(temp_area(w_['water']['vh_fixed']), 1), 'tmax': fx(w_['date'], 'tmax'), 'tmin': fx(w_['date'], 'tmin'),
                     'snowSt': fx(w_['date'], 'snow')}
        if mor:
            m_ = mor[0]
            s1['wet']['morning'] = {'date': m_['date'], 'time': local_time(m_), 'scf': r(scf_at(m_['date']), 3), 'otsu': r(temp_area(m_['water']['vv_otsu']), 1),
                                    'change': r(temp_area(m_['water']['change']), 1) if 'change' in m_['water'] else None,
                                    'tmin': fx(m_['date'], 'tmin'), 'tmax': fx(m_['date'], 'tmax')}
    D.setdefault('water', {})['s1'] = s1
    P['s1'] = {'n': len(recs), 'gauge': s1['gauge']}

# багаторічний радарний ряд (40 м) і супутниковий «витратомір»: log Q = a + b · log A (A: вода поза постійними водоймами)
yrs = []
for p in sorted((RAW / 's1').glob('*_y.json')):
    J = json.loads(p.read_text())
    for x in J['scenes']:
        if x['cover'] < 0.9:
            continue
        d = pd.Timestamp(x['date'][:4] + '-' + x['date'][4:6] + '-' + x['date'][6:])
        q = qd.get(d)
        if q is None or not np.isfinite(q):
            continue
        yrs.append({'date': str(d.date()), 'y': d.year, 'orbit': x['orbit'], 'q': float(q),
                    **{m_: temp_area(x['water'][m_]) for m_ in ['vv_fixed', 'vv_otsu', 'vh_fixed'] if m_ in x['water']}})
if yrs:
    Y = pd.DataFrame(yrs)
    sat = {'n': len(Y), 'years': sorted(Y.y.unique().tolist()), 'fits': {}}
    for mdl in ['vv_fixed', 'vv_otsu', 'vh_fixed']:
        if mdl not in Y:
            continue
        ok_ = (Y[mdl] > 0.5) & (Y.q > 0)
        Yk = Y[ok_]
        la, lq = np.log(Yk[mdl].values), np.log(Yk.q.values)
        pred = np.full(len(Yk), np.nan)
        for yy in Yk.y.unique():
            tr_ = Yk.y.values != yy
            if tr_.sum() < 10:
                continue
            b, a = np.polyfit(la[tr_], lq[tr_], 1)
            pred[~tr_] = np.exp(a + b * la[~tr_])
        okp = np.isfinite(pred)
        b, a = np.polyfit(la, lq, 1)
        sat['fits'][mdl] = {'a': r(a, 4), 'b': r(b, 4), 'rho': r(spearmanr(Yk[mdl], Yk.q).statistic, 3), 'n': int(len(Yk)),
                            'loyo_nse_log': r(nse(np.log(Yk.q.values[okp]), np.log(pred[okp])), 3),
                            'loyo_mape': r(np.median(np.abs(pred[okp] / Yk.q.values[okp] - 1)) * 100, 1),
                            'pts': [[r(x_, 2), r(q_, 1), int(y_)] for x_, q_, y_ in zip(Yk[mdl], Yk.q, Yk.y)]}
    D['runoff']['sat'] = sat
    P['sat'] = {k: {kk: vv for kk, vv in v_.items() if kk != 'pts'} for k, v_ in sat['fits'].items()}

# ---------------------------------------------------------------- карти моделей для демо
# зображення долини (webp) і біти моделей у PNG: R = молодший байт, G = старший, A = 255 (браузер читає без втрат)
from PIL import Image
import shutil
MPUB = PUB / 'maps'
if MPUB.exists():
    shutil.rmtree(MPUB)
MPUB.mkdir(parents=True)


def webp_small(src, dst, q=74):
    # знімки для сторінки: та сама ширина, менша якість стиснення (кожна дата вантажиться окремо)
    Image.open(src).save(dst, quality=q, method=6)


def bits_png(npz, name):
    b = np.load(npz)['bits'].astype(np.uint16)
    rgba = np.dstack([(b & 255).astype(np.uint8), (b >> 8).astype(np.uint8), np.zeros(b.shape, np.uint8), np.full(b.shape, 255, np.uint8)])
    Image.fromarray(rgba, 'RGBA').save(MPUB / name, optimize=True)
    return b.shape


maps = {'s2': [], 's1': []}
for p_ in sorted((RAW / 's2maps').glob('*_aoi_bits.npz')) if (RAW / 's2maps').exists() else []:
    d = p_.name[:8]
    if d[:4] != str(FOCAL):
        continue
    h_, w_ = bits_png(p_, f's2_{d}_bits.png')
    for k in ['tc', 'fc']:
        webp_small(RAW / 's2maps' / f'{d}_aoi_{k}.webp', MPUB / f's2_{d}_{k}.webp')
    im = Image.open(MPUB / f's2_{d}_tc.webp')
    maps['s2'].append({'date': d, 'tc': f'maps/s2_{d}_tc.webp', 'fc': f'maps/s2_{d}_fc.webp', 'bits': f'maps/s2_{d}_bits.png', 'w': im.width, 'h': im.height})
s1info = {}
for x in (S1['scenes'] if S1 is not None else []):
    s1info.setdefault(x['date'], []).append(x)
for p_ in sorted((RAW / 's1maps').glob('*_aoi_bits.npz')) if (RAW / 's1maps').exists() else []:
    d = p_.name[:8]
    if d[:4] != str(FOCAL):
        continue
    bits_png(p_, f's1_{d}_bits.png')
    webp_small(RAW / 's1maps' / f'{d}_aoi_vv.webp', MPUB / f's1_{d}_vv.webp')
    im = Image.open(MPUB / f's1_{d}_vv.webp')
    sc = max(s1info.get(d, [{}]), key=lambda x: x.get('cover', 0))
    maps['s1'].append({'date': d, 'orbit': sc.get('orbit'), 'vv': f'maps/s1_{d}_vv.webp', 'bits': f'maps/s1_{d}_bits.png', 'w': im.width, 'h': im.height})
if maps['s2'] or maps['s1']:
    W2_ = D.get('water', {}).get('s2')
    if W2_ and len(maps['s2']) >= 2:
        def i2(d):
            return W2_['dates'].index(d) if d in W2_['dates'] else None
        cand = [m_ for m_ in maps['s2'] if i2(m_['date']) is not None]
        before = max(cand, key=lambda m_: W2_['snow'][i2(m_['date'])] or 0)
        # після: перший ясний (від половини басейну) знімок після весняного піку витрати
        fpk = next((x for x in rows if x['y'] == FOCAL), None)
        qpk = str(fpk['qmaxDate']).replace('-', '')[:8] if fpk and fpk.get('qmaxDate') else before['date']
        late = [m_ for m_ in cand if m_['date'] > max(before['date'], qpk) and W2_['clear'][i2(m_['date'])] >= 0.5]
        after = min(late, key=lambda m_: m_['date']) if late else max([m_ for m_ in cand if m_['date'] > before['date']] or cand,
                    key=lambda m_: (W2_['models']['rf']['basin'][i2(m_['date'])] or 0) - (W2_['models']['rf']['perm'][i2(m_['date'])] or 0))
        maps['swipe'] = {'before': before['tc'], 'after': after['tc'], 'bitsAfter': after['bits'], 'w': after['w'], 'h': after['h'],
                         'dateBefore': before['date'], 'dateAfter': after['date'], 'iBefore': i2(before['date']), 'iAfter': i2(after['date'])}
    D['maps'] = maps
    P['maps'] = {'s2': [m_['date'] for m_ in maps['s2']], 's1': [m_['date'] for m_ in maps['s1']], 'swipe': maps.get('swipe')}

# ---------------------------------------------------------------- мета, CSV, data.js
D['meta'].update({'basinKm2': basin_km2, 'gauge': {'code': GAUGE['code'], 'name': 'Zalishchyky'}, 'nCells': fmeta['cells'], 'qMean': r(np.nanmean(q_m3s.values), 2),
                  'modisImages': int(sum(int(np.load(p)['nimg'][0]) for p in winters().values())), 'winters': len(winters()),
                  'focalPeak': next((x for x in rows if x['y'] == FOCAL), None)})
def write_csv(name, header, rows_):
    buf = io.StringIO(); w = csv.writer(buf); w.writerow(header); w.writerows(rows_)
    (PUB / name).write_text(buf.getvalue(), encoding='utf8')
dd = idx[sel]
write_csv('daily.csv', ['date', 'Q_google2026', 'Q_google2024', 'Q_geoglows', 'P_mm_ERA5', 'T_C_ERA5', 'snow_cm_ERA5Land', 'snow_cover_MODIS',
                        'SWE_mm_CemaNeige'] + [f'Q_{k}' for k in MODELS],
          [[str(d.date())] + [series[k][i] for k in ['q', 'g24', 'gg', 'p', 't', 'snow', 'scf', 'swe']] + [series['sims'][k][i] for k in MODELS]
           for i, d in enumerate(dd)])
write_csv('runoff_models.csv', ['model', 'period', 'NSE', 'KGE', 'r', 'alpha', 'beta'],
          [[k, per_, *[R['res'][k][per_][mm] for mm in ['nse', 'kge', 'r', 'alpha', 'beta']]] for k in MODELS
           for per_ in ['cal', 'val', 'cal_spring', 'val_spring']])
write_csv('snow_validation.csv', ['sensor_threshold', 'n_clear', 'clear_share', 'accuracy', 'omission', 'commission', 'omission_thin', 'omission_thick'],
          [[k, v_['n'], v_['clear_share'], v_['acc'], v_['omission'], v_['commission'], v_['omission_thin'], v_['omission_thick']]
           for k, v_ in {**valid, **valid_gf}.items()])
write_csv('winters.csv', list(rows[0].keys()), [list(x.values()) for x in rows])
wr = []
for sensor, key, ms in [('S2', 's2', S2M), ('S1', 's1', S1M)]:
    W_ = D.get('water', {}).get(key)
    if not W_:
        continue
    for i, d in enumerate(W_['dates']):
        for mdl in ms:
            mm = W_['models'][mdl]
            wr.append([sensor, d, mdl] + [mm[k][i] if k in mm else None for k in ['basin', 'low', 'perm', 'seas', 'never', 'on_snow', 'recall', 'fa']])
if wr:
    write_csv('water_models.csv', ['sensor', 'date', 'model', 'km2_basin', 'km2_hand_lt2m', 'km2_permanent', 'km2_seasonal', 'km2_never_water',
                                   'km2_on_snow', 'recall_permanent_water', 'false_alarm_stable_land'], wr)
OUT_JS.write_text('// Згенеровано dniester-demo/analysis/analyze_dniester.py. Не редагувати вручну.\nexport const D = ' +
                  json.dumps(D, ensure_ascii=False, separators=(',', ':'), default=lambda o: o.item() if hasattr(o, 'item') else str(o)) + ';\n', encoding='utf8')
(CACHE / 'numbers.json').write_text(json.dumps(P, ensure_ascii=False, indent=1, default=str), encoding='utf8')
print(json.dumps(P, ensure_ascii=False, indent=1, default=str))
print('data.js', round(OUT_JS.stat().st_size / 1024), 'КБ; series.json', round((PUB / 'series.json').stat().st_size / 1024), 'КБ')
