"""Аналіз для демо «Пожежі світу» (/cases/world-fires/): NASA FIRMS і Copernicus Sentinel-2.

Вхід: raw/ (агрегати fetch.py з GitHub Actions, cells.csv з cells.py, s2/<випадок>/).
Вихід: fires-demo/src/model/data.js (усе для текстів і графіків) і fires-demo/public/ (сітка 1° у grid.bin,
карти-підкладки map_clim.webp і map_viirs.webp, знімки Sentinel-2). Далі node shared/build-demo.mjs world-fires.
Запуск: python3 fires-demo/analysis/analyze.py   (numpy, pandas, scipy, scikit-learn, pillow; близько хвилини)

Усі числа в текстах демо, на /cases/ і в чернетці статті беруться звідси (друкуються наприкінці).
"""
import json, math, shutil, sys
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats, ndimage
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RAW = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / 'raw'
OUT_JS = HERE.parent / 'src' / 'model' / 'data.js'
PUB = HERE.parent / 'public'
sys.path.insert(0, str(ROOT / 'wb-demo' / 'analysis'))
from names import NAMES   # (uk, en) для 177 економік демо Світового банку

Y0, Y1 = 2003, 2025                       # обидва супутники MODIS (Terra з 2000, Aqua з середини 2002)
YEARS = list(range(Y0, Y1 + 1))
TYEARS = list(range(2001, Y1 + 1))        # лише Terra: довший ряд для перевірки
VYEARS = list(range(2012, Y1 + 1))        # VIIRS S-NPP (2012 рік неповний: дані з 20 січня)
NY = len(YEARS)
R_EARTH = 6371.0088
EXTRA_NAMES = {   # назви країн поза демо Світового банку, яких немає в NAME_UK Natural Earth або вони задовгі
    'USA': ('США', 'United States'), 'RUS': ('Росія', 'Russia'), 'COD': ('ДР Конго', 'DR Congo'), 'SSD': ('Південний Судан', 'South Sudan'),
    'TWN': ('Тайвань', 'Taiwan'), 'PRK': ('КНДР', 'North Korea'), 'SYR': ('Сирія', 'Syria'), 'VEN': ('Венесуела', 'Venezuela'),
    'PSE': ('Палестина', 'Palestine'), 'XKX': ('Косово', 'Kosovo'), 'ESH': ('Західна Сахара', 'Western Sahara'), 'GRL': ('Гренландія', 'Greenland'),
    'NCL': ('Нова Каледонія', 'New Caledonia'), 'PRI': ('Пуерто-Рико', 'Puerto Rico'), 'GUF': ('Французька Гвіана', 'French Guiana'),
    'SOM': ('Сомалі', 'Somalia'), 'ERI': ('Еритрея', 'Eritrea'), 'CUB': ('Куба', 'Cuba'), 'YEM': ('Ємен', 'Yemen'), 'LBY': ('Лівія', 'Libya'),
}
REGIONS = [  # id, укр., англ.
    ('nam', 'Північна Америка', 'North America'),
    ('lat', 'Латинська Америка', 'Latin America'),
    ('eur', 'Європа', 'Europe'),
    ('nca', 'Росія, Центральна Азія і Монголія', 'Russia, Central Asia and Mongolia'),
    ('mena', 'Близький Схід і Північна Африка', 'Middle East and North Africa'),
    ('afn', 'Африка на північ від екватора', 'Africa north of the equator'),
    ('afs', 'Африка на південь від екватора', 'Africa south of the equator'),
    ('sas', 'Південна Азія', 'South Asia'),
    ('eas', 'Східна і Південно-Східна Азія', 'East and Southeast Asia'),
    ('oce', 'Австралія і Океанія', 'Australia and Oceania'),
]
RID = {r[0]: i for i, r in enumerate(REGIONS)}


def region_of(c, lat=None):
    """Регіон країни (рядок countries.csv); для Африки на південь від Сахари поділ за екватором."""
    iso, sub, cont = c['iso'], c['subregion'] or '', c['continent'] or ''
    if iso in ('RUS', 'MNG') or sub == 'Central Asia':
        return 'nca'
    if sub == 'Northern America':
        return 'nam'
    if sub in ('Central America', 'Caribbean') or cont == 'South America':
        return 'lat'
    if cont == 'Europe':
        return 'eur'
    if (sub == 'Western Asia' or sub == 'Northern Africa') and iso != 'SDN':
        return 'mena'
    if cont == 'Africa':
        y = lat if lat is not None else (c['label_y'] if pd.notna(c['label_y']) else 0)
        return 'afn' if y >= 0 else 'afs'
    if sub == 'Southern Asia':
        return 'sas'
    if cont == 'Asia':
        return 'eas'
    if cont == 'Oceania':
        return 'oce'
    return 'mena' if cont == 'Asia' else 'lat'


def cell_area_km2(iy):
    lat0 = np.radians(iy - 90.0); lat1 = np.radians(iy - 89.0)
    return R_EARTH ** 2 * np.radians(1.0) * (np.sin(lat1) - np.sin(lat0))


# ---------------------------------------------------------------- статистика

def mann_kendall(X):
    """Тест Манна-Кендалла з поправкою на зв'язки для кожного рядка X (клітинки × роки); p двобічне."""
    n = X.shape[1]
    S = np.zeros(X.shape[0])
    for i in range(n - 1):
        S += np.sign(X[:, i + 1:] - X[:, [i]]).sum(axis=1)
    var = np.full(X.shape[0], n * (n - 1) * (2 * n + 5) / 18.0)
    for r in range(X.shape[0]):
        _, t = np.unique(X[r], return_counts=True)
        t = t[t > 1]
        if len(t):
            var[r] -= (t * (t - 1) * (2 * t + 5)).sum() / 18.0
    var = np.maximum(var, 1e-9)
    Z = np.where(S > 0, (S - 1) / np.sqrt(var), np.where(S < 0, (S + 1) / np.sqrt(var), 0))
    return S, Z, 2 * stats.norm.sf(np.abs(Z))


def theil_sen(X):
    n = X.shape[1]
    sl = []
    for i in range(n - 1):
        for j in range(i + 1, n):
            sl.append((X[:, j] - X[:, i]) / (j - i))
    return np.median(np.stack(sl, axis=1), axis=1)


def bh(p):
    """Поправка Бенджаміні-Хохберга: q-значення."""
    p = np.asarray(p); n = len(p)
    if n == 0:
        return p
    o = np.argsort(p)
    q = p[o] * n / np.arange(1, n + 1)
    q = np.minimum.accumulate(q[::-1])[::-1]
    out = np.empty(n); out[o] = np.minimum(q, 1)
    return out


def gini(v):
    v = np.sort(np.asarray(v, float)); n = len(v)
    if n == 0 or v.sum() == 0:
        return 0.0
    return float((2 * np.arange(1, n + 1) - n - 1).dot(v) / (n * v.sum()))


def r(x, d=1):
    return None if x is None or not np.isfinite(x) else round(float(x), d)


# ---------------------------------------------------------------- дані

cy = pd.read_parquet(RAW / 'modis_cell_year.parquet')
cmon = pd.read_parquet(RAW / 'modis_cell_month.parquet')
cty = pd.read_parquet(RAW / 'modis_country_month.parquet')
def opt_parquet(name, cols):
    f = RAW / name
    return pd.read_parquet(f) if f.exists() else pd.DataFrame({c: pd.Series(dtype='float64' if c not in ('iso',) else 'object') for c in cols})


vct = opt_parquet('viirs_country_month.parquet', ['iso', 'year', 'month', 'n', 'nday', 'frp'])
vcy = opt_parquet('viirs_cell_year.parquet', ['cell', 'year', 'n'])
stc = pd.read_parquet(RAW / 'modis_static_cell.parquet')
stn = pd.read_parquet(RAW / 'modis_static_country.parquet')
fh = pd.read_parquet(RAW / 'modis_frp_hist.parquet')
q25 = pd.read_parquet(RAW / 'modis_q25.parquet')
v01 = opt_parquet(f'viirs_d01_{Y1}.parquet', ['cell', 'n', 'frp', 'nday'])
countries = pd.read_csv(RAW / 'countries.csv', keep_default_na=False, na_values=[''])
cells_cc = pd.read_csv(RAW / 'cells.csv', keep_default_na=False)
sources = {}
for f in sorted(RAW.glob('sources*.json')):                 # sources_modis.json, sources_viirs.json, sources_s2.json
    sources.update(json.loads(f.read_text(encoding='utf8')))
check = pd.concat([pd.read_csv(f, keep_default_na=False) for f in sorted(RAW.glob('assign_check*.csv'))]) if list(RAW.glob('assign_check*.csv')) else pd.DataFrame()
CT = {c['iso']: c for c in countries.to_dict('records')}


def cname(iso):
    if iso in NAMES:
        return list(NAMES[iso])
    if iso in EXTRA_NAMES:
        return list(EXTRA_NAMES[iso])
    c = CT.get(iso, {})
    return [c.get('name_uk') or c.get('name_en') or iso, c.get('name_en') or iso]


cy = cy[(cy.year >= TYEARS[0])]
cy['n'] = cy['nT'] + cy['nA']

# ---------------------------------------------------------------- клітинки 1°
ma = cy[cy.year.between(Y0, Y1)]
cells = np.sort(ma['cell'].unique())
NC = len(cells)
ci = {c: i for i, c in enumerate(cells)}
Yc = np.zeros((NC, NY))
for col, arr in (('n', Yc),):
    idx = ma['cell'].map(ci).values; yi = (ma['year'] - Y0).values
    np.add.at(arr, (idx, yi), ma[col].values)
agg = ma.groupby('cell')[['nday', 'frp', 'n100', 'nhi', 'n']].sum().reindex(cells)
tot = Yc.sum(1)
M12 = np.zeros((NC, 12))
cm = cmon[cmon.cell.isin(ci)]
np.add.at(M12, (cm['cell'].map(ci).values, cm['month'].values - 1), cm['n'].values)
iy = cells // 360; ix = cells % 360
lat_c = iy - 89.5; lon_c = ix - 179.5
cc = cells_cc.set_index('cell').reindex(cells)
land = np.clip(cc['land_share'].fillna(0).values, 0.02, 1)
iso_cell = cc['iso'].fillna('').values
area = cell_area_km2(iy) * land
dens = tot / NY / area * 1000                       # виявлень на 1000 км² суходолу за рік
reg_cell = np.array([RID[region_of(CT[i], lat=la)] if i in CT else -1 for i, la in zip(iso_cell, lat_c)])

# сезонність: кругове середнє місяця, концентрація R, пік, місяців до 80%
ang = 2 * np.pi * (np.arange(12) + 0.5) / 12
Ssum = M12.sum(1)
C = (M12 * np.cos(ang)).sum(1); Sn = (M12 * np.sin(ang)).sum(1)
Rconc = np.where(Ssum > 0, np.hypot(C, Sn) / np.maximum(Ssum, 1), 0)
cmean = (np.arctan2(Sn, C) % (2 * np.pi)) / (2 * np.pi) * 12          # 0..12, місяць як дробове число
peak = M12.argmax(1)
srt = -np.sort(-M12, axis=1)
cum = np.cumsum(srt, axis=1) / np.maximum(Ssum[:, None], 1)
season80 = (cum < 0.8).sum(1) + 1

# тренди 2003-2025: Тейл-Сен і Манн-Кендалл, поправка FDR на всі перевірені клітинки
mean_y = tot / NY
nz_years = (Yc > 0).sum(1)
testable = (mean_y >= 10) & (nz_years >= 15)
slope = np.full(NC, np.nan); pval = np.full(NC, np.nan); qval = np.full(NC, np.nan)
ti = np.where(testable)[0]
slope[ti] = theil_sen(Yc[ti]) / mean_y[ti] * 100            # % середнього на рік
_, _, pval[ti] = mann_kendall(Yc[ti])
qval[ti] = bh(pval[ti])
sig = np.zeros(NC, int)
sig[ti] = np.where(qval[ti] < 0.05, np.where(slope[ti] > 0, 1, 2), 3)   # 1 зростає, 2 спадає, 3 без значущого тренду; 0 не перевірялась

# режими вогню: кластеризація клітинок за ознаками (без часу сезону, щоб савани обох півкуль були разом)
frp_mean = agg['frp'].values / np.maximum(agg['n'].values, 1)
day_sh = agg['nday'].values / np.maximum(agg['n'].values, 1)
sh100 = agg['n100'].values / np.maximum(agg['n'].values, 1)
cv = Yc.std(1) / np.maximum(Yc.mean(1), 1e-9)
use = tot >= 100
FEAT = ['dens', 'R', 'cv', 'frp', 'sh100', 'day']
Xf = np.column_stack([np.log10(dens + 0.01), Rconc, np.minimum(cv, 4.8), np.log10(np.maximum(frp_mean, 1)), sh100, day_sh])[use]
sc = StandardScaler().fit(Xf)
Z = sc.transform(Xf)
rng = np.random.default_rng(7)
samp = rng.choice(len(Z), size=min(6000, len(Z)), replace=False) if len(Z) > 10 else np.arange(len(Z))
sil = {}
models = {}
for k in range(3, 9):
    if len(Z) <= k:
        continue
    km = KMeans(n_clusters=k, n_init=10, random_state=0).fit(Z)
    models[k] = km
    sil[k] = float(silhouette_score(Z[samp], km.labels_[samp])) if len(set(km.labels_[samp])) > 1 else 0.0
K = max((k for k in sil if 4 <= k <= 7), key=lambda k: sil[k]) if any(4 <= k <= 7 for k in sil) else min(sil)
km = models[K]
# порядок кластерів: за щільністю центру (від найактивніших)
cent = sc.inverse_transform(km.cluster_centers_)
order = np.argsort(-cent[:, 0])
relab = {int(o): i for i, o in enumerate(order)}
lab = np.full(NC, 255)
lab[np.where(use)[0]] = [relab[int(l)] for l in km.labels_]
cent = cent[order]
pca = PCA(n_components=2, random_state=0).fit(Z)
P2 = pca.transform(Z)
pidx = rng.choice(len(Z), size=min(1800, len(Z)), replace=False) if len(Z) > 10 else np.arange(len(Z))
uidx = np.where(use)[0]

# країни, де режим займає найбільше виявлень (для підписів карток)
topC = []
for k in range(K):
    m = lab == k
    dfk = pd.DataFrame({'iso': iso_cell[m], 'n': tot[m]})
    dfk = dfk[dfk.iso != ''].groupby('iso')['n'].agg(['size', 'sum']).sort_values(['size', 'sum'], ascending=False).head(6)   # за кількістю клітинок
    topC.append([[i, int(row['size']), int(row['sum'])] for i, row in dfk.iterrows()])

# статичні джерела (тип 2) і вулкани (тип 1) за клітинками
stc2 = stc[(stc.type == 2) & stc.year.between(Y0, Y1)].groupby('cell')['n'].sum()
st2_cell = np.array([stc2.get(c, 0) for c in cells])

# VIIRS 2025 за клітинками
v25 = vcy[vcy.year == Y1].set_index('cell')['n']
v25_cell = np.array([v25.get(c, 0) for c in cells])

# ---------------------------------------------------------------- країни
cty = cty[cty.iso.notna() & (cty.iso != '')].copy()
cty['n'] = cty['nT'] + cty['nA']
vct = vct[vct.iso.notna() & (vct.iso != '')]
cyr = cty.groupby(['iso', 'year'])['n'].sum().unstack(fill_value=0)
tyr = cty.groupby(['iso', 'year'])['nT'].sum().unstack(fill_value=0)
vyr = vct.groupby(['iso', 'year'])['n'].sum().unstack(fill_value=0)
cmo = cty[cty.year.between(Y0, Y1)].groupby(['iso', 'month'])['n'].sum().unstack(fill_value=0)
cfr = cty[cty.year.between(Y0, Y1)].groupby('iso')[['frp', 'n', 'nday']].sum()
st_c = stn[(stn.type == 2) & stn.year.between(Y0, Y1) & stn.iso.notna() & (stn.iso != '')].groupby('iso')['n'].sum()
vol_c = stn[(stn.type == 1) & stn.year.between(Y0, Y1) & stn.iso.notna() & (stn.iso != '')].groupby('iso')['n'].sum()
mon_series = cty[cty.year.between(Y0, Y1)].pivot_table(index='iso', columns=['year', 'month'], values='n', aggfunc='sum', fill_value=0)
full_cols = pd.MultiIndex.from_product([YEARS, range(1, 13)])
mon_series = mon_series.reindex(columns=full_cols, fill_value=0)

ctab = []
for iso in cyr.index:
    if iso not in CT:
        continue
    ys = [int(cyr.loc[iso].get(y, 0)) for y in YEARS]
    if sum(ys) < 50:
        continue
    c = CT[iso]
    ctab.append({'id': iso, 'n': ys, 't': [int(tyr.loc[iso].get(y, 0)) if iso in tyr.index else 0 for y in TYEARS],
                 'v': [int(vyr.loc[iso].get(y, 0)) if iso in vyr.index else 0 for y in VYEARS],
                 'clim': [int(cmo.loc[iso].get(m, 0)) if iso in cmo.index else 0 for m in range(1, 13)],
                 'area': round(float(c['area_km2'])), 'reg': RID[region_of(c)],
                 'frp': r(cfr.loc[iso, 'frp'] / max(cfr.loc[iso, 'n'], 1), 1) if iso in cfr.index else None,
                 'day': r(cfr.loc[iso, 'nday'] / max(cfr.loc[iso, 'n'], 1), 3) if iso in cfr.index else None,
                 'st2': int(st_c.get(iso, 0)), 'vol': int(vol_c.get(iso, 0))})
ctab.sort(key=lambda d: -sum(d['n']))
X = np.array([d['n'] for d in ctab], float)
ok = (X.mean(1) >= 20) & ((X > 0).sum(1) >= 15)
cs = np.full(len(ctab), np.nan); cp = np.full(len(ctab), np.nan); cq = np.full(len(ctab), np.nan)
oi = np.where(ok)[0]
cs[oi] = theil_sen(X[oi]) / X[oi].mean(1) * 100
_, _, cp[oi] = mann_kendall(X[oi])
cq[oi] = bh(cp[oi])
for j, d in enumerate(ctab):
    total = sum(d['n'])
    d['dens'] = r(total / NY / max(d['area'], 1) * 1000, 2)
    d['tr'] = None if not ok[j] else {'s': r(cs[j], 2), 'p': r(cp[j], 4), 'q': r(cq[j], 4)}
    d['rec'] = YEARS[int(np.argmax(d['n']))]
    d['rank'] = j + 1
    d['name'] = cname(d['id'])
NAME = {d['id']: d['name'] for d in ctab}

# аномальні місяці: робастна норма кожного календарного місяця (медіана й MAD на log1p) за 2003-2025.
# Поріг z ≥ 2 разом з умовами «щонайменше втричі більше за медіану» і «≥ 300 виявлень»: місячні ряди пожеж дуже мінливі,
# тож при z ≥ 3 випадають і відомі рекордні сезони (Канада, червень 2023: z = 2,15 при восьмикратному перевищенні).
ZT, RT, XT = 2.0, 3.0, 300
anoms = []
for d in ctab:
    if sum(d['n']) / NY < 300 or d['id'] not in mon_series.index:
        continue
    M = mon_series.loc[d['id']].values.reshape(NY, 12).astype(float)
    L = np.log1p(M)
    med = np.median(L, axis=0); mad = np.median(np.abs(L - med), axis=0)
    zz = (L - med) / (1.4826 * mad + 0.15)
    medn = np.median(M, axis=0)
    for yi_, mi in zip(*np.where((zz >= ZT) & (M >= XT) & (M >= RT * np.maximum(medn, 1)))):
        anoms.append({'id': d['id'], 'y': YEARS[yi_], 'm': int(mi + 1), 'x': int(M[yi_, mi]), 'med': int(round(medn[mi])),
                      'ratio': r(M[yi_, mi] / max(medn[mi], 1), 1), 'z': r(zz[yi_, mi], 1), 'excess': int(M[yi_, mi] - medn[mi])})
anoms.sort(key=lambda a: -a['excess'])
for d in ctab:
    mine = [a for a in anoms if a['id'] == d['id']]
    d['anom'] = len(mine)
TOPM = [d['id'] for d in ctab[:60]]
for x in ['UKR'] + [a['id'] for a in anoms]:        # календар потрібен кожній країні з аномаліями
    if x not in TOPM:
        TOPM.append(x)
# головна аномалія для карток: найбільше перевищення норми серед великих подій (від 10 тис. виявлень за місяць)
BIG = 10000
anom_top = max((a for a in anoms if a['x'] >= BIG), key=lambda a: a['ratio'], default=anoms[0] if anoms else None)
monthly = {iso: [int(v) for v in mon_series.loc[iso].values] for iso in TOPM if iso in mon_series.index}

# ---------------------------------------------------------------- регіони, світ, півкулі
gyears = [int(cyr[y].sum()) if y in cyr else 0 for y in YEARS]
gt = [int(tyr[y].sum()) if y in tyr else 0 for y in TYEARS]
gv = [int(vyr[y].sum()) if y in vyr else 0 for y in VYEARS]
gclim = M12.sum(0)
north = M12[lat_c >= 0].sum(0); south = M12[lat_c < 0].sum(0)
regs = []
for i, (rid, uk, en) in enumerate(REGIONS):
    m = reg_cell == i
    ys = Yc[m].sum(0)
    ok_r = ys.mean() > 0
    s_ = theil_sen(ys[None, :])[0] / max(ys.mean(), 1e-9) * 100 if ok_r else np.nan
    _, z_, p_ = mann_kendall(ys[None, :]) if ok_r else (0, 0, np.array([np.nan]))
    regs.append({'id': rid, 'name': [uk, en], 'n': [int(v) for v in ys], 'clim': [int(v) for v in M12[m].sum(0)],
                 'share': r(ys.sum() / max(Yc.sum(), 1) * 100, 1), 'tr': {'s': r(s_, 2), 'p': r(float(p_[0]), 4)},
                 'dens': r(ys.sum() / NY / max(area[m].sum(), 1) * 1000, 2), 'cells': int(m.sum())})
reg_p = bh([x['tr']['p'] if x['tr']['p'] is not None else 1 for x in regs])
for x, q in zip(regs, reg_p):
    x['tr']['q'] = r(q, 4)
sg_slope = theil_sen(np.array(gyears, float)[None, :])[0] / np.mean(gyears) * 100
_, _, sg_p = mann_kendall(np.array(gyears, float)[None, :])

# концентрація: крива Лоренца за клітинками, топ-10% клітинок і топ-10 країн
srt_tot = np.sort(tot)
cumc = np.cumsum(srt_tot) / srt_tot.sum()
lor = [[r(i / 100, 2), r(cumc[int(round(i / 100 * (NC - 1)))] if NC else 0, 4)] for i in range(0, 101, 2)]   # частка клітинок → частка виявлень
top10cells = float(np.sort(tot)[::-1][:max(1, NC // 10)].sum() / tot.sum())
cells80 = int((np.cumsum(np.sort(tot)[::-1]) / tot.sum() < 0.8).sum() + 1)
land_cells = int((cells_cc['land_share'] > 0.05).sum())

# FRP: гістограми за кластерами (log10 кошики по 0,2 від 1 МВт)
FB = np.arange(21) * 0.2
H = np.zeros((NC, 20))
fh2 = fh[fh.cell.isin(ci)]
np.add.at(H, (fh2['cell'].map(ci).values, fh2['bin'].values), fh2['n'].values)
hist_k = [[int(v) for v in H[lab == k].sum(0)] for k in range(K)]
hist_all = [int(v) for v in H.sum(0)]
mid = 10 ** (FB[:-1] + 0.1)
frp_share_top = None
if H.sum() > 0:
    e = H.sum(0) * mid
    frp_share_top = r(e[10:].sum() / e.sum() * 100, 1)      # частка енергії від виявлень ≥ 100 МВт (оцінка за кошиками)

# MODIS проти VIIRS: однаковість рядів (перевірка якості даних)
ratio = [r(v / max(gyears[YEARS.index(y)], 1), 3) if y in YEARS else None for y, v in zip(VYEARS, gv)]

# зміщення орбіт: Terra до дрейфу (2003-2019) проти останніх років; тренди MODIS і VIIRS на спільних повних роках 2013-2025
ayr = cty.groupby(['iso', 'year'])['nA'].sum().unstack(fill_value=0)
ga = [int(ayr[y].sum()) if y in ayr else 0 for y in YEARS]
PRE = [y for y in YEARS if y <= 2019]
terra_pre = float(np.mean([gt[TYEARS.index(y)] for y in PRE])); aqua_pre = float(np.mean([ga[YEARS.index(y)] for y in PRE]))
CY = [y for y in VYEARS if y >= 2013]


def tr_of(vals):
    v = np.array(vals, float)[None, :]
    if v.mean() <= 0:
        return {'s': None, 'p': None}
    s_ = theil_sen(v)[0] / v.mean() * 100
    _, _, p_ = mann_kendall(v)
    return {'s': r(s_, 2), 'p': r(float(p_[0]), 4)}


drift = {'terraPre': int(round(terra_pre)), 'aquaPre': int(round(aqua_pre)), 'a': ga,
         'terraLast': gt[-1], 'aquaLast': ga[-1],
         'terraDrop': r((gt[-1] / terra_pre - 1) * 100, 1), 'aquaDrop': r((ga[-1] / aqua_pre - 1) * 100, 1),
         'trM': tr_of([gyears[YEARS.index(y)] for y in CY]), 'trV': tr_of([gv[VYEARS.index(y)] for y in CY]),
         'trT': tr_of([gt[TYEARS.index(y)] for y in CY]), 'trA': tr_of([ga[YEARS.index(y)] for y in CY]),
         'years': [CY[0], CY[-1]],
         # останній рік проти середнього попередніх спільних років: скільки «просів» кожен датчик
         'lastM': r((gyears[-1] / np.mean([gyears[YEARS.index(y)] for y in CY[:-1]]) - 1) * 100, 1),
         'lastV': r((gv[-1] / np.mean([gv[VYEARS.index(y)] for y in CY[:-1]]) - 1) * 100, 1),
         'minM': YEARS[int(np.argmin(gyears))], 'minV': VYEARS[int(np.argmin(gv[1:])) + 1]}

# ---------------------------------------------------------------- Sentinel-2
cases = []
PUB.mkdir(parents=True, exist_ok=True)
for cid in ('evros-2023', 'kangaroo-2020', 'chornobyl-2020'):     # перший випадок відкривається за замовчуванням
    src = RAW / 's2' / cid
    if not (src / 'stats.json').exists():
        print('немає Sentinel-2 для', cid)
        continue
    st = json.loads((src / 'stats.json').read_text(encoding='utf8'))
    dst = PUB / 's2' / cid
    dst.mkdir(parents=True, exist_ok=True)
    for f in ('before.webp', 'after.webp', 'swir.webp', 'dnbr.webp', 'unlinked.webp', 'days.png'):
        if (src / f).exists():
            shutil.copy2(src / f, dst / f)
    (dst / 'points.json').write_text(json.dumps(st.pop('points', []), separators=(',', ':')), encoding='utf8')
    cases.append(st)

# ---------------------------------------------------------------- сітка в бінарний файл
def clamp_u16(a):
    return np.clip(np.round(a), 0, 65535).astype(np.uint16)


yr_u = Yc.max() <= 65535
msh = np.where(Ssum[:, None] > 0, np.round(M12 / np.maximum(Ssum[:, None], 1) * 255), 0).astype(np.uint8)
fields = [
    ('id', cells.astype(np.uint16)),
    ('y', (Yc.astype(np.uint16) if yr_u else Yc.astype(np.uint32)).ravel()),
    ('m', msh.ravel()),
    ('tot', tot.astype(np.uint32)),
    ('dens', (np.round(np.minimum(dens, 6000) * 10)).astype(np.uint16)),
    ('frp', clamp_u16(np.minimum(frp_mean, 6553) * 10)),
    ('day', np.round(day_sh * 255).astype(np.uint8)),
    ('sh100', np.round(sh100 * 255).astype(np.uint8)),
    ('tr', np.round(np.nan_to_num(np.clip(slope, -300, 300)) * 100).astype(np.int16)),
    ('sig', sig.astype(np.uint8)),
    ('cl', lab.astype(np.uint8)),
    ('peak', peak.astype(np.uint8)),
    ('cm', np.round(cmean * 20).astype(np.uint8)),
    ('R', np.round(Rconc * 255).astype(np.uint8)),
    ('s80', season80.astype(np.uint8)),
    ('st2', clamp_u16(st2_cell)),
    ('v25', clamp_u16(v25_cell)),
    ('reg', np.where(reg_cell >= 0, reg_cell, 255).astype(np.uint8)),
    ('land', np.round(land * 255).astype(np.uint8)),
]
cidx = {d['id']: j for j, d in enumerate(ctab)}
fields.append(('c', np.array([cidx.get(i, 65535) for i in iso_cell], np.uint16)))
buf = bytearray(); layout = []
for name, arr in fields:
    while len(buf) % 4:
        buf.append(0)
    layout.append({'k': name, 't': arr.dtype.name, 'o': len(buf), 'len': int(arr.size)})
    buf += arr.tobytes()
(PUB / 'grid.bin').write_bytes(bytes(buf))
import gzip
(PUB / 'grid.gz').write_bytes(gzip.compress(bytes(buf), compresslevel=9, mtime=0))   # браузер розпаковує DecompressionStream; grid.bin лишається запасним

# VIIRS за клітинками й роками для карти «до і після»: окремий файл, браузер вантажить його лише коли обрано VIIRS
NV = len(VYEARS)
Vc = np.zeros((NC, NV), np.uint32)
vv = vcy[vcy['cell'].isin(ci)]
if len(vv):
    np.add.at(Vc, (vv['cell'].map(ci).values.astype(int), (vv['year'] - VYEARS[0]).values.astype(int)), vv['n'].values.astype(np.uint32))
(PUB / 'gridv.bin').write_bytes(Vc.tobytes())
(PUB / 'gridv.gz').write_bytes(gzip.compress(Vc.tobytes(), compresslevel=9, mtime=0))

# ---------------------------------------------------------------- карти-підкладки в проєкції Equal Earth
A1, A2, A3, A4 = 1.340264, -0.081106, 0.000893, 0.003796
MM = np.sqrt(3) / 2


def ee_fwd(lon, lat):
    lam, phi = np.radians(lon), np.radians(lat)
    th = np.arcsin(MM * np.sin(phi))
    x = lam * np.cos(th) / (MM * (A1 + 3 * A2 * th ** 2 + th ** 6 * (7 * A3 + 9 * A4 * th ** 2)))
    y = th * (A1 + A2 * th ** 2 + th ** 6 * (A3 + A4 * th ** 2))
    return x, y


def ee_inv(x, y):
    l = y.copy()
    for _ in range(12):
        l2 = l * l; l6 = l2 ** 3
        fy = l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2)) - y
        fpy = A1 + 3 * A2 * l2 + l6 * (7 * A3 + 9 * A4 * l2)
        l = l - fy / fpy
    l2 = l * l; l6 = l2 ** 3
    lam = MM * x * (A1 + 3 * A2 * l2 + l6 * (7 * A3 + 9 * A4 * l2)) / np.cos(l)
    phi = np.arcsin(np.clip(np.sin(l) / MM, -1, 1))
    return np.degrees(lam), np.degrees(phi)


XMAX = ee_fwd(np.array([180.0]), np.array([0.0]))[0][0]
SCALE = 1000 / (2 * XMAX)
TOP = ee_fwd(np.array([0.0]), np.array([84.0]))[1][0]
BOTTOM = ee_fwd(np.array([0.0]), np.array([-57.0]))[1][0]
MAP_H = round((TOP - BOTTOM) * SCALE, 1)
IW = 3000
IH = int(round(MAP_H * IW / 1000))
jj, ii = np.mgrid[0:IH, 0:IW]
Xr = (ii + 0.5) / (IW / 1000) / SCALE - XMAX
Yr = TOP - (jj + 0.5) / (IW / 1000) / SCALE
LON, LAT = ee_inv(Xr, Yr)
inside = np.abs(LON) <= 180


def heat_png(grid, res, path, years, pct=99.6, blur=0.7):
    """Щільність (виявлень на 1000 км² за рік) у логарифмічній шкалі → тепла палітра з прозорістю."""
    nx = int(round(360 / res)); ny = int(round(180 / res))
    G = np.zeros(nx * ny); G[grid['cell'].values.astype(np.int64)] = grid['n'].values
    G = G.reshape(ny, nx)
    latc = (np.arange(ny) + 0.5) * res - 90
    a_km2 = R_EARTH ** 2 * np.radians(res) * (np.sin(np.radians(latc + res / 2)) - np.sin(np.radians(latc - res / 2)))
    Dn = G / years / a_km2[:, None] * 1000
    gy = np.clip(np.floor((LAT + 90) / res).astype(int), 0, ny - 1); gx = np.clip(np.floor((LON + 180) / res).astype(int), 0, nx - 1)
    V = np.where(inside, Dn[gy, gx], 0)
    L = np.log10(1 + V)
    hi = np.percentile(L[L > 0], pct) if (L > 0).any() else 1
    t = np.clip(L / hi, 0, 1)
    t = ndimage.gaussian_filter(t, blur) if blur else t
    stops = np.array([[0.00, 90, 0, 16, 0], [0.06, 120, 0, 20, 70], [0.22, 190, 2, 36, 150], [0.42, 230, 30, 30, 205],
                      [0.62, 255, 110, 26, 235], [0.82, 255, 180, 40, 248], [1.00, 255, 244, 200, 255]], float)
    out = np.zeros((IH, IW, 4), np.uint8)
    for ch in range(4):
        out[..., ch] = np.interp(t, stops[:, 0], stops[:, ch + 1]).astype(np.uint8)
    out[t <= 0.004] = 0
    Image.fromarray(out, 'RGBA').save(path, quality=80, alpha_quality=70, method=6)
    return float(hi)


hi_clim = heat_png(q25, 0.25, PUB / 'map_clim.webp', NY)
hi_v = heat_png(v01, 0.1, PUB / 'map_viirs.webp', 1)

# ---------------------------------------------------------------- data.js
def iround(a):
    return [int(round(v)) for v in a]


ua = next((d for d in ctab if d['id'] == 'UKR'), None)
D = {
    'meta': {'snapshot': '2026-12-28', 'years': YEARS, 'tyears': TYEARS, 'vyears': VYEARS, 'map': {'w': 1000, 'h': MAP_H},
             'gridLayout': layout, 'nCells': NC, 'yearsU16': bool(yr_u), 'landCells': land_cells,
             'gridV': {'t': 'uint32', 'years': VYEARS, 'len': int(Vc.size), 'sum': int(Vc.sum())},
             'sources': [{'url': u, 'bytes': s.get('bytes'), 'sha256': s.get('sha256'), 'rows': s.get('rows'), 'at': s.get('fetched_at')}
                         for u, s in sorted(sources.items())],
             'rows': int(sum(s.get('rows') or 0 for u, s in sources.items() if u.endswith('_all_countries.zip'))),
             'rowsModis': int(sum(s.get('rows') or 0 for u, s in sources.items() if '/modis_' in u and u.endswith('_all_countries.zip'))),
             'rowsViirs': int(sum(s.get('rows') or 0 for u, s in sources.items() if '/viirs-snpp_' in u and u.endswith('_all_countries.zip'))),
             'heat': {'clim': r(hi_clim, 3), 'viirs': r(hi_v, 3)},
             'assign': r(check[check.sensor == 'modis']['n1'].sum() / max(check[check.sensor == 'modis']['n'].sum(), 1) * 100, 2) if len(check) else None},
    'global': {'n': gyears, 't': gt, 'v': gv, 'ratio': ratio, 'clim': iround(gclim), 'north': iround(north), 'south': iround(south),
               'tr': {'s': r(sg_slope, 2), 'p': r(float(sg_p[0]), 4)}, 'top10cells': r(top10cells * 100, 1), 'cells80': cells80,
               'gini': r(gini(tot), 3), 'lor': lor, 'frpTop': frp_share_top,
               'st2': int(st_c.sum()), 'vol': int(vol_c.sum()), 'veg': int(sum(gyears)), 'drift': drift},
    'regions': regs,
    'countries': ctab,
    'monthly': monthly,
    'anom': anoms, 'anomTop': anom_top, 'anomRule': {'z': ZT, 'ratio': RT, 'min': XT, 'big': BIG},
    'trend': {'tested': int(testable.sum()), 'up': int((sig == 1).sum()), 'down': int((sig == 2).sum()),
              'shUp': r(tot[sig == 1].sum() / max(tot.sum(), 1) * 100, 1), 'shDown': r(tot[sig == 2].sum() / max(tot.sum(), 1) * 100, 1),
              'byReg': [[int(((sig == 1) & (reg_cell == i)).sum()), int(((sig == 2) & (reg_cell == i)).sum()), int((testable & (reg_cell == i)).sum())] for i in range(len(REGIONS))]},
    'clusters': {'k': K, 'sil': {str(k): r(v, 3) for k, v in sil.items()}, 'feat': FEAT,
                 'cent': [[r(v, 3) for v in row] for row in cent],
                 'size': [int((lab == k).sum()) for k in range(K)], 'det': [int(tot[lab == k].sum()) for k in range(K)],
                 'regMix': [[int(((lab == k) & (reg_cell == i)).sum()) for i in range(len(REGIONS))] for k in range(K)],
                 'season': [[int(v) for v in M12[lab == k].sum(0)] for k in range(K)],
                 'pca': {'var': [r(v * 100, 1) for v in pca.explained_variance_ratio_], 'load': [[r(v, 3) for v in row] for row in pca.components_],
                         'pts': [[r(P2[i, 0], 2), r(P2[i, 1], 2), int(lab[uidx[i]])] for i in pidx]},
                 'hist': hist_k, 'histAll': hist_all, 'fb': [r(v, 1) for v in FB], 'topC': topC},
    'cases': cases,
}
OUT_JS.parent.mkdir(parents=True, exist_ok=True)
js = ('// Згенеровано fires-demo/analysis/analyze.py з агрегатів NASA FIRMS (MODIS C6.1, VIIRS S-NPP) і Copernicus Sentinel-2. Не редагувати вручну.\n'
      'export const D = ' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n')
OUT_JS.write_text(js, encoding='utf8')

# ---------------------------------------------------------------- підсумок для текстів
print('data.js', len(js) // 1024, 'КБ; grid.bin', len(buf) // 1024, 'КБ; клітинок', NC, '; країн', len(ctab))
print('рядків FIRMS', D['meta']['rows'], 'MODIS', D['meta']['rowsModis'], 'VIIRS', D['meta']['rowsViirs'])
print('світ MODIS (T+A) за роками', dict(zip(YEARS, gyears)))
print('світ: середнє', round(np.mean(gyears)), 'тренд', r(sg_slope, 2), '%/рік p', r(float(sg_p[0]), 4))
print('Terra 2001-2025', dict(zip(TYEARS, gt)))
print('VIIRS', dict(zip(VYEARS, gv)), 'VIIRS/MODIS', dict(zip(VYEARS, ratio)))
print('зміщення орбіт', drift)
print('регіони', [(x['id'], x['share'], x['tr']) for x in regs])
print('топ-10 країн', [(d['id'], sum(d['n'])) for d in ctab[:10]], 'частка', r(sum(sum(d['n']) for d in ctab[:10]) / sum(gyears) * 100, 1))
print('клітинки: 10% найактивніших дають', r(top10cells * 100, 1), '% виявлень; 80% у', cells80, 'з', NC, 'клітинок; Джині', r(gini(tot), 3))
print('тренди: перевірено', int(testable.sum()), 'зростання', int((sig == 1).sum()), 'спад', int((sig == 2).sum()),
      'частка виявлень у клітинках зі спадом', D['trend']['shDown'], 'зі зростанням', D['trend']['shUp'])
print('кластери k', K, 'силует', {k: r(v, 3) for k, v in sil.items()})
for k in range(K):
    print(' кластер', k, 'клітинок', D['clusters']['size'][k], 'виявлень', D['clusters']['det'][k], 'центр', dict(zip(FEAT, [r(v, 2) for v in cent[k]])),
          'регіони', {REGIONS[i][0]: v for i, v in enumerate(D['clusters']['regMix'][k]) if v})
for k in range(K):
    print(' кластер', k, 'країни', topC[k])
print('Україна за режимами', {int(k): int(((lab == k) & (iso_cell == 'UKR')).sum()) for k in range(K)}, 'не класифіковано', int(((lab == 255) & (iso_cell == 'UKR')).sum()))
print('Terra/Aqua за роками', {y: r(gt[TYEARS.index(y)] / max(ga[YEARS.index(y)], 1), 3) for y in YEARS}, 'до 2019', r(terra_pre / aqua_pre, 3))
print('статичні джерела (тип 2)', int(st_c.sum()), 'вулкани', int(vol_c.sum()), 'топ', st_c.sort_values(ascending=False).head(8).to_dict())
print('частка енергії від виявлень ≥100 МВт', frp_share_top)
print('аномалії: усього', len(anoms), 'головна', anom_top, 'топ-15', [(a['id'], a['y'], a['m'], a['x'], a['ratio']) for a in anoms[:15]])
if ua:
    print('Україна', ua['n'], 'місце', ua['rank'], 'тренд', ua['tr'], 'клім', ua['clim'], 'рекорд', ua['rec'], 'VIIRS', ua['v'])
for c in cases:
    print('S2', c['id'], {k: c[k] for k in ('burned_ha', 'burned27_ha', 'linked_total_ha', 'unlinked27_ha', 'viirs_n', 'viirs_on_burned', 'burned27_near_viirs_750', 'valid_share')}, c['pre']['date'], c['post']['date'])
if len(check):
    m = check[check.sensor == 'modis']
    agree = (m['n1'].sum()) / max(m['n'].sum(), 1)
    print('звірка прив\'язки до країн (MODIS): точок у «своїй» країні', r(agree * 100, 2), '%')
