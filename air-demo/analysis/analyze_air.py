"""Аналіз для демо «Повітря України і сусідів: NO₂ і геозважена регресія» (/cases/air-quality/).

Вхід (raw/, збирає GitHub Actions air-data.yml): тропосферний NO₂ Copernicus Sentinel-5P за місяцями 2025 і 2021 років
(fetch_no2.py), головні дороги й промислові землі OpenStreetMap (fetch_osm.py), населення GHSL 2025 і Eurostat
(fetch_pop.py), кордони й міста Natural Earth (prep_ne.py, точка зору України: Крим і Севастополь у складі України).
Регіон: Україна, Польща, Словаччина, Угорщина, Румунія, Молдова; клітинки 0,125°, країна клітинки за її центром.
Модель: середній за 2025 рік NO₂ (мкмоль/м², середнє місячних середніх) пояснюється щільністю головних доріг (км/км²),
часткою промислових земель (%) і щільністю населення (log10 осіб/км²). OLS, кореляції, VIF, I Морана; GWR (власна
реалізація gwr-demo/analysis/gwr.py, звірена з mgwr) для низки ширин вікна з оптимумом AICc і стійкою шириною
(найменша з перевірених, за якої число обумовленості понад 30 мають не більше 10% околів).
Також: експозиція населення (середнє NO₂, зважене на населення), гарячі точки з найближчим містом і перевірка, чи можна
порівнювати 2025 рік з 2021-м (ні: у січні-червні 2021 року інша версія обробки, а висновок для серпня-грудня і
серпня-листопада різний за знаком).
Вихід: air-demo/src/model/data.js, air-demo/public/air/cells.json. Числа для текстів друкуються наприкінці.
Запуск: python3 air-demo/analysis/analyze_air.py   (numpy, scipy, shapely, pyproj)
"""
import json, sys
from pathlib import Path
import numpy as np
import shapely
from shapely.geometry import shape
from pyproj import Transformer

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[1] / 'gwr-demo' / 'analysis'))
from common_grid import BBOX, RES, NX, NY, YEAR, COUNTRIES
from gwr import GWR, ols, vif, morans_i

RAW = HERE / 'raw'
PUB = HERE.parent / 'public' / 'air'
OUT_JS = HERE.parent / 'src' / 'model' / 'data.js'
PUB.mkdir(parents=True, exist_ok=True)
BASE = 2021                                    # рік для порівняння (до повномасштабної війни)
VARS = ['roads', 'ind', 'pop']                 # щільність головних доріг, частка промислових земель, log10 щільності населення
UNIT = {'roads': 0.1, 'ind': 1.0, 'pop': 1.0}  # ефект на +0,1 км/км², +1 в.п., ×10 щільності населення
MIN_MONTHS, MIN_PIX = 9, 3                     # клітинка має середнє, якщо є щонайменше 9 з 11 місяців по 3 чисті пікселі
CHG_SETS = {'augDec': [8, 9, 10, 11, 12], 'augNov': [8, 9, 10, 11]}   # перевірка порівняння з 2021 роком (лише місяці з обробкою версій 2.x)
CHG_MIN = 3                                    # щонайменше 3 місяці з набору
FINE = [50, 75, 100, 150, 200, 300, 400, 600, 800, 1200, 1600, 2400, 3200]
CELL_EXTRA = [1600]                            # ширини, клітинки яких ідуть у демо, крім оптимуму і регіональної
CN_LIM, CN_SHARE = 30.0, 0.10
SIG_SHARE = 0.5                                # регіональна ширина: найменша, де ефект населення значущий щонайменше в половині клітинок
BIG_RES = 5.0                                  # мкмоль/м²: «помітна» похибка моделі
K_PROJ = float(np.cos(np.radians((BBOX[1] + BBOX[3]) / 2)))   # рівнопроміжна проєкція з масштабом на середній широті
SC = 1000.0 / ((BBOX[2] - BBOX[0]) * K_PROJ)
MAPH = round((BBOX[3] - BBOX[1]) * SC, 1)


def r(x, d=3):
    return None if x is None or not np.isfinite(x) else round(float(x), d)


def wmean(v, w):
    v = np.asarray(v, float); w = np.asarray(w, float); m = np.isfinite(v) & np.isfinite(w)
    return float((v[m] * w[m]).sum() / w[m].sum()) if w[m].sum() > 0 else np.nan


# ---------------------------------------------------------------- NO₂: середнє місячних середніх
EXCLUDE = {(2025, 7)}                          # у липні 2025 року в архіві Planetary Computer лише 9 орбіт (ні OFFL, ні NRTI): місяць не береться


def no2_year(year):
    mm = []
    for m in range(1, 13):
        p = RAW / 'no2' / f'{year}-{m:02d}.npz'
        if not p.exists() or (year, m) in EXCLUDE:
            mm.append(np.full((NY, NX), np.nan)); continue
        d = np.load(p)
        mm.append(np.where(d['cnt'] >= MIN_PIX, d['sum'] / np.maximum(d['cnt'], 1) * 1e6, np.nan))
    M = np.stack(mm)                                   # 12 × NY × NX, мкмоль/м²
    nmon = np.isfinite(M).sum(0)
    ann = np.where(nmon >= MIN_MONTHS, np.nanmean(np.where(np.isfinite(M), M, np.nan), axis=0), np.nan)
    return M, ann, nmon


M25, NO2, NMON = no2_year(YEAR)
M21, _, _ = no2_year(BASE)


def months_mean(M, months):
    S = M[[m - 1 for m in months]]
    n = np.isfinite(S).sum(0)
    return np.where(n >= CHG_MIN, np.nanmean(np.where(np.isfinite(S), S, np.nan), axis=0), np.nan)


CHG = {k: (months_mean(M25, ms), months_mean(M21, ms)) for k, ms in CHG_SETS.items()}
files, excl_files = {}, {}
for y in (YEAR, BASE):
    n_f, n_m, n_fail = 0, 0, 0
    for m in range(1, 13):
        p = RAW / f'sources_no2-{m:02d}.json' if y == YEAR else RAW / f'sources_no2-{y}-{m:02d}.json'
        if p.exists():
            s = json.loads(p.read_text(encoding='utf8'))
            if (y, m) in EXCLUDE:
                excl_files[f'{y}-{m:02d}'] = s['read']; continue
            n_f += s['read']; n_m += 1; n_fail += s['failed']
    files[y] = {'files': n_f, 'months': n_m, 'failed': n_fail}

# ---------------------------------------------------------------- країни, площі, OSM, населення
cfeat = json.loads((RAW / 'ne' / 'countries.geojson').read_text(encoding='utf8'))['features']
geoms = {f['properties']['a3']: shape(f['geometry']) for f in cfeat}
cname = {f['properties']['a3']: {'uk': f['properties']['uk'], 'en': f['properties']['en']} for f in cfeat}
lon_c = BBOX[0] + (np.arange(NX) + 0.5) * RES
lat_c = BBOX[3] - (np.arange(NY) + 0.5) * RES
LON, LAT = np.meshgrid(lon_c, lat_c)
CID = np.full((NY, NX), -1)
for i, a3 in enumerate(COUNTRIES):
    CID[shapely.contains_xy(geoms[a3], LON, LAT)] = i
Rr = 6371.0088
lat_top = BBOX[3] - np.arange(NY) * RES
AREA = np.repeat((Rr ** 2 * np.radians(RES) * (np.sin(np.radians(lat_top)) - np.sin(np.radians(lat_top - RES))))[:, None], NX, 1)
osm = np.load(RAW / 'osm' / 'osm_cells.npz')
ROADS = (osm['road_mt'] + osm['road_ps']) / AREA
ROADS_MT = osm['road_mt'] / AREA
IND = osm['industrial'] / AREA * 100
POP = np.load(RAW / 'pop' / 'pop_cells.npz')['pop']
POPD = POP / AREA
LPOP = np.log10(1 + POPD)
src_osm = json.loads((RAW / 'sources_osm.json').read_text(encoding='utf8'))
src_pop = json.loads((RAW / 'sources_pop.json').read_text(encoding='utf8'))
est_path = RAW / 'pop' / 'eurostat_population.json'
EST = json.loads(est_path.read_text(encoding='utf8')) if est_path.exists() else {}

sel = (CID >= 0) & np.isfinite(NO2)
iy, ix = np.where(sel)
N = len(iy)
y = NO2[sel]
X = np.column_stack([ROADS[sel], IND[sel], LPOP[sel]])
cid = CID[sel]
pop = POP[sel]
area = AREA[sel]
tr = Transformer.from_crs('EPSG:4326', 'EPSG:3035', always_xy=True)
ex, ey = tr.transform(LON[sel], LAT[sel])
coords = np.column_stack([ex, ey]) / 1000.0          # км, LAEA Europe
print('клітинок у моделі', N, 'з них за країнами', {COUNTRIES[k]: int((cid == k).sum()) for k in range(len(COUNTRIES))})

# ---------------------------------------------------------------- описова статистика
q10, q50, q90 = np.percentile(y, [10, 50, 90])
hot = y >= q90; cool = y <= q10
gap_ratio = float(y[hot].mean() / y[cool].mean())
by_country = []
for k, a3 in enumerate(COUNTRIES):
    m = cid == k
    row = {'a3': a3, 'n': int(m.sum()), 'area': r(float(area[m].sum()), 0), 'no2': r(wmean(y[m], area[m]), 1), 'no2Pop': r(wmean(y[m], pop[m]), 1),
           'roads': r(wmean(X[m, 0], area[m]), 3), 'ind': r(wmean(X[m, 1], area[m]), 2), 'popd': r(float(pop[m].sum() / area[m].sum()), 1),
           'pop': r(float(pop[m].sum()), 0), 'no2p90': r(float(np.percentile(y[m], 90)), 1)}
    row['chgTest'] = {}
    for kk, (A_, B_) in CHG.items():
        a_, b = A_[sel][m], B_[sel][m]
        ok = np.isfinite(a_) & np.isfinite(b)
        row['chgTest'][kk] = r((wmean(a_[ok], area[m][ok]) / wmean(b[ok], area[m][ok]) - 1) * 100, 1)
    est = EST.get({'UKR': 'UA', 'POL': 'PL', 'SVK': 'SK', 'HUN': 'HU', 'ROU': 'RO', 'MDA': 'MD'}[a3], {})
    if est:
        yr = max(est); row['est'] = {'year': int(yr), 'pop': est[yr]}
    by_country.append(row)
reg = {'no2': r(wmean(y, area), 1), 'no2Pop': r(wmean(y, pop), 1), 'pop': r(float(pop.sum()), 0), 'area': r(float(area.sum()), 0)}
reg['chgTest'] = {}
for kk, (A_, B_) in CHG.items():
    a_, b = A_[sel], B_[sel]; ok = np.isfinite(a_) & np.isfinite(b)
    reg['chgTest'][kk] = r((wmean(a_[ok], area[ok]) / wmean(b[ok], area[ok]) - 1) * 100, 1)


def by_bins(v, edges, w=None):
    out = []
    for a, b in zip(edges[:-1], edges[1:]):
        m = (v >= a) & (v < b)
        if m.sum() == 0:
            continue
        out.append({'a': a, 'b': b if np.isfinite(b) else None, 'n': int(m.sum()), 'no2': r(float(y[m].mean()), 1), 'pop': r(float(pop[m].sum()), 0)})
    return out


POPD_S = POPD[sel]
by_popd = by_bins(POPD_S, [0, 25, 50, 100, 250, 1000, np.inf])
by_roads = by_bins(X[:, 0], [0, 0.05, 0.1, 0.15, 0.25, 0.4, np.inf])
by_ind = by_bins(X[:, 1], [0, 0.1, 0.5, 1, 2, 5, np.inf])
# експозиція: частка населення за смугами NO₂
BANDS = [0, 20, 30, 40, 60, np.inf]
expo = []
for k, a3 in enumerate(COUNTRIES + ['ALL']):
    m = np.ones(N, bool) if a3 == 'ALL' else cid == k
    tot = pop[m].sum()
    expo.append({'a3': a3, 'shares': [r(float(pop[m][(y[m] >= a) & (y[m] < b)].sum() / tot), 4) for a, b in zip(BANDS[:-1], BANDS[1:])],
                 'top10': r(float(pop[m][y[m] >= q90].sum() / tot), 4)})
# помісячні середні за країнами (зважені на площу), 2025 і 2021
monthly = {}
for yr, MM in ((YEAR, M25), (BASE, M21)):
    monthly[yr] = {}
    for k, a3 in enumerate(COUNTRIES):
        mk = (CID == k)
        monthly[yr][a3] = [r(wmean(MM[mi][mk], AREA[mk]), 1) for mi in range(12)]
# грудень проти листопада 2025 року за країнами і для порівняння над Білоруссю (поза моделлю): чи падіння в Україні локальне
BLR = shapely.contains_xy(geoms['BLR'], LON, LAT) if 'BLR' in geoms else np.zeros((NY, NX), bool)
dec_check = {}
for a3, mk in [(a, CID == k) for k, a in enumerate(COUNTRIES)] + [('BLR', BLR)]:
    if mk.any():
        dec_check[a3] = r(wmean(M25[11][mk], AREA[mk]) / wmean(M25[10][mk], AREA[mk]), 2)
print('грудень / листопад', dec_check)
corr_keys = ['no2', 'roads', 'ind', 'pop']
Z = np.column_stack([y, X])
CM = np.corrcoef(Z.T)
corr = {a: {b: r(float(CM[i, j]), 3) for j, b in enumerate(corr_keys)} for i, a in enumerate(corr_keys)}
vifs = vif(X)

# ---------------------------------------------------------------- OLS
mu, sd = X.mean(0), X.std(0)
Xs = (X - mu) / sd
conv = np.array([UNIT[v] for v in VARS]) / sd
o = ols(y, Xs)
mo = morans_i(o['resid'], coords, perms=199)
single = {v: ols(y, X[:, [k]]) for k, v in enumerate(VARS)}
ols_out = {'beta': [r(b, 4) for b in o['beta']], 'se': [r(s, 4) for s in o['se']], 'p': [r(p, 6) for p in o['p']],
           'eff': [r(o['beta'][k + 1] * conv[k], 3) for k in range(len(VARS))], 'effSe': [r(o['se'][k + 1] * conv[k], 3) for k in range(len(VARS))],
           'R2': r(o['R2'], 4), 'adjR2': r(o['adjR2'], 4), 'aicc': r(o['aicc'], 1), 'moran': r(mo['I'], 3), 'moranP': r(mo['p'], 4), 'moranZ': r(mo['z'], 1),
           'mae': r(float(np.abs(o['resid']).mean()), 3), 'big': r(float((np.abs(o['resid']) > BIG_RES).mean()), 3)}
print('OLS R2', ols_out['R2'], 'ефекти', ols_out['eff'], 'Moran', ols_out['moran'], 'VIF', [round(v, 2) for v in vifs])

# ---------------------------------------------------------------- GWR
g = GWR(coords, y, Xs, chunk=300)
bw_opt, cache = g.select_bw(bw_max=min(N, 4000), log=print)
fine = {}
for bw in FINE:
    if bw >= N:
        continue
    rr = g.fit(bw)
    sg = (np.abs(rr['t'][:, 1:]) > rr['tcrit']) & ~rr['degen']
    fine[bw] = {'aicc': rr['aicc'], 'cn30': float((rr['cn'] > CN_LIM).mean()), 'R2': rr['R2'], 'sig': [float(v) for v in sg.mean(0)]}
    print('  тонка шкала', bw, round(rr['aicc'], 1), round(fine[bw]['cn30'], 3), round(rr['R2'], 4), [round(v, 3) for v in fine[bw]['sig']])
KPOP = VARS.index('pop')
stable = next((bw for bw in sorted(fine) if bw >= bw_opt and fine[bw]['sig'][KPOP] >= SIG_SHARE and fine[bw]['cn30'] <= CN_SHARE), max(fine))
bw_list = sorted(set([bw_opt, stable, 100, 200, 1600]))
cell_bws = sorted(set([bw_opt, stable] + CELL_EXTRA))
# лише місцевий фон: GWR без ознак (локальне середнє) з тією самою шириною, що й оптимум AICc
g0 = GWR(coords, y, np.zeros((N, 0)), chunk=300)
r0 = g0.fit(bw_opt)
bg = {'bw': int(bw_opt), 'R2': r0['R2'], 'aicc': r0['aicc']}
r0s = g0.fit(stable)
bg_st = {'bw': int(stable), 'R2': r0s['R2'], 'aicc': r0s['aicc']}
print('лише фон (локальне середнє): оптимум', round(bg['R2'], 4), round(bg['aicc'], 1), '; регіональна', round(bg_st['R2'], 4), round(bg_st['aicc'], 1))
radius = lambda bw: float(np.median(g.tree.query(coords, k=bw)[0][:, -1]))
models, cells_gwr, local_st = [], {}, None
for bw in bw_list:
    rr = g.fit(bw)
    mg = morans_i(rr['resid'], coords, perms=199)
    eff = rr['beta'][:, 1:] * conv
    sig = (np.abs(rr['t'][:, 1:]) > rr['tcrit']) & ~rr['degen']
    m = {'bw': int(bw), 'km': r(radius(bw), 0), 'aicc': r(rr['aicc'], 1), 'R2': r(rr['R2'], 4), 'adjR2': r(rr['adjR2'], 4), 'trS': r(rr['trS'], 1),
         'moran': r(mg['I'], 3), 'moranP': r(mg['p'], 4), 'tcrit': r(rr['tcrit'], 3), 'cn30': r(float((rr['cn'] > CN_LIM).mean()), 3),
         'cnMed': r(float(np.median(rr['cn'])), 1), 'lr2Med': r(float(np.median(rr['localR2'])), 3), 'opt': bool(bw == bw_opt), 'stable': bool(bw == stable),
         'mae': r(float(np.abs(rr['resid']).mean()), 3), 'big': r(float((np.abs(rr['resid']) > BIG_RES).mean()), 3), 'vars': []}
    for k, v in enumerate(VARS):
        e = eff[:, k]; ok = ~rr['degen'][:, k]
        m['vars'].append({'id': v, 'med': r(np.median(e[ok]), 3), 'p10': r(np.percentile(e[ok], 10), 3), 'p90': r(np.percentile(e[ok], 90), 3),
                          'sig': r(float(sig[:, k].mean()), 3), 'pos': r(float((e[ok] > 0).mean()), 3), 'sigPos': r(float((sig[:, k] & (e > 0)).mean()), 3),
                          'sigNeg': r(float((sig[:, k] & (e < 0)).mean()), 3), 'degen': r(float(rr['degen'][:, k].mean()), 3)})
    models.append(m)
    print(' bw', bw, m['km'], 'км R2', m['R2'], 'AICc', m['aicc'], 'Moran', m['moran'], 'CN>30', m['cn30'], [(v['id'], v['med'], v['p10'], v['p90'], v['sig']) for v in m['vars']])
    if bw in cell_bws:
        cells_gwr[str(bw)] = {'e': [[r(eff[i, k], 2) if not rr['degen'][i, k] else None for i in range(N)] for k in range(len(VARS))],
                              's': [[int(sig[i, k]) for i in range(N)] for k in range(len(VARS))],
                              'lr2': [r(v, 2) for v in rr['localR2']], 'cn': [r(v, 0) for v in rr['cn']], 'res': [r(v, 1) for v in rr['resid']]}
    if bw == stable:
        local_st = (eff, sig, rr)
ST = next(m for m in models if m['stable']); OPT = next(m for m in models if m['opt'])

# ефекти за країнами (стійка ширина)
eff_st, sig_st, rr_st = local_st
for k, row in enumerate(by_country):
    mk = cid == k
    row['eff'] = [r(float(np.median(eff_st[mk, j][~rr_st['degen'][mk, j]])), 3) if (~rr_st['degen'][mk, j]).any() else None for j in range(len(VARS))]
    row['sig'] = [r(float(sig_st[mk, j].mean()), 3) for j in range(len(VARS))]
    row['lr2'] = r(float(np.median(rr_st['localR2'][mk])), 3)
    row['resOls'] = r(float(o['resid'][mk].mean()), 2); row['resGwr'] = r(float(rr_st['resid'][mk].mean()), 2)

# ---------------------------------------------------------------- гарячі точки з найближчим містом
places = json.loads((RAW / 'ne' / 'places.json').read_text(encoding='utf8'))
P_LL = np.array([[p['lon'], p['lat']] for p in places])
pex, pey = tr.transform(P_LL[:, 0], P_LL[:, 1])
P_XY = np.column_stack([pex, pey]) / 1000.0


P_A3 = np.array([p['a3'] for p in places])


def nearest(i, max_km=45, far_km=90):
    """Найближче помітне місто тієї самої країни: у межах 45 км більше місто важить більше, інакше найближче в межах 90 км."""
    d = np.hypot(P_XY[:, 0] - coords[i, 0], P_XY[:, 1] - coords[i, 1])
    d = np.where(P_A3 == COUNTRIES[cid[i]], d, np.inf)
    cand = np.where(d <= max_km)[0]
    if not len(cand):
        j = int(np.argmin(d))
        return None if d[j] > far_km else {'uk': places[j]['uk'], 'en': places[j]['en'], 'a3': places[j]['a3'], 'km': r(float(d[j]), 0)}
    j = cand[np.argmax([places[c]['pop'] / (1 + d[c] / 10) ** 2 for c in cand])]   # більше місто ближче важить більше
    return {'uk': places[j]['uk'], 'en': places[j]['en'], 'a3': places[j]['a3'], 'km': r(float(d[j]), 0)}


def top_cells(score, n=10, min_sep=60):
    out, taken = [], []
    for i in np.argsort(-score):
        if not np.isfinite(score[i]):
            continue
        if any(np.hypot(*(coords[i] - coords[t])) < min_sep for t in taken):
            continue
        taken.append(i)
        out.append({'i': int(i), 'v': r(float(score[i]), 1), 'near': nearest(i), 'a3': COUNTRIES[cid[i]]})
        if len(out) >= n:
            break
    return out


hot_no2 = top_cells(y, 10)
res_pos = top_cells(rr_st['resid'], 8)
res_neg = top_cells(-rr_st['resid'], 6)
for t in res_neg:
    t['v'] = -t['v']

# ---------------------------------------------------------------- контури країн і мітки міст у координатах карти
def proj(lon, lat):
    return (np.asarray(lon) - BBOX[0]) * K_PROJ * SC, (BBOX[3] - np.asarray(lat)) * SC


def path_of(geom, tol=0.012):
    polys = [geom] if geom.geom_type == 'Polygon' else [p for p in getattr(geom, 'geoms', []) if p.geom_type == 'Polygon']
    out = []
    for p in polys:
        p = p.simplify(tol, preserve_topology=True)
        if p.is_empty or p.area < 0.0015:
            continue
        for ring in [p.exterior] + list(p.interiors):
            cs = np.array(ring.coords)
            px, py = proj(cs[:, 0], cs[:, 1])
            out.append('M' + 'L'.join(f'{a:.1f} {b:.1f}' for a, b in zip(px, py)) + 'Z')
    return ''.join(out)


paths = [{'a3': f['properties']['a3'], 'data': f['properties']['a3'] in COUNTRIES, 'd': path_of(shape(f['geometry']))} for f in cfeat]
paths = [p for p in paths if p['d']]
labels, lab_xy = [], []
for p in places:
    if p['a3'] not in COUNTRIES or p['pop'] < 350000:
        continue
    x, yy = proj(p['lon'], p['lat'])
    if not (0 <= x <= 1000 and 0 <= yy <= MAPH):
        continue
    if any(np.hypot(x - a, yy - b) < 38 for a, b in lab_xy):
        continue
    lab_xy.append((float(x), float(yy)))
    labels.append({'uk': p['uk'], 'en': p['en'], 'x': r(float(x), 1), 'y': r(float(yy), 1), 'pop': p['pop']})
    if len(labels) >= 22:
        break

# ---------------------------------------------------------------- вихід
cells = {'n': N, 'res': RES, 'c': [int(v) for v in ix], 'r': [int(v) for v in iy], 'ctry': [int(v) for v in cid],
         'no2': [r(v, 1) for v in y], 'roads': [r(v, 3) for v in X[:, 0]], 'ind': [r(v, 2) for v in X[:, 1]],
         'popd': [r(v, 1) for v in POPD_S], 'olsRes': [r(v, 1) for v in o['resid']], 'gwr': cells_gwr}
(PUB / 'cells.json').write_text(json.dumps(cells, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
D = {
    'meta': {'snapshot': '2026-12-28', 'year': YEAR, 'base': BASE, 'chgSets': CHG_SETS, 'excluded': sorted(f'{a}-{b:02d}' for a, b in EXCLUDE), 'excludedFiles': excl_files, 'bbox': BBOX, 'res': RES, 'k': r(K_PROJ, 5), 'sc': r(SC, 4), 'mapH': MAPH, 'nx': NX, 'ny': NY,
             'n': N, 'countries': COUNTRIES, 'names': {a: cname[a] for a in cname}, 'files': files, 'minMonths': MIN_MONTHS, 'minPix': MIN_PIX,
             'osm': {k: v for k, v in src_osm.items() if k != 'extracts'}, 'osmExtracts': {k: {kk: vv for kk, vv in v.items() if kk in ('url', 'osm_timestamp', 'km_motorway_trunk', 'km_primary_secondary', 'industrial_km2')} for k, v in src_osm.get('extracts', {}).items()},
             'pop': {k: src_pop[k] for k in ('source', 'url', 'licence', 'fetched_at') if k in src_pop}, 'bigRes': BIG_RES},
    'vars': VARS, 'unit': UNIT, 'mu': [r(v, 4) for v in mu], 'sd': [r(v, 4) for v in sd],
    'desc': {'q10': r(q10, 1), 'q50': r(q50, 1), 'q90': r(q90, 1), 'min': r(float(y.min()), 1), 'max': r(float(y.max()), 1), 'mean': r(float(y.mean()), 1),
             'ratio': r(gap_ratio, 2), 'hot': r(float(y[hot].mean()), 1), 'cool': r(float(y[cool].mean()), 1),
             'byPopd': by_popd, 'byRoads': by_roads, 'byInd': by_ind, 'corr': corr, 'vif': [r(v, 2) for v in vifs]},
    'region': reg, 'decCheck': dec_check, 'countries': by_country, 'expo': expo, 'bands': [b if np.isfinite(b) else None for b in BANDS], 'monthly': monthly,
    'single': {v: {'a': r(single[v]['beta'][0], 3), 'b': r(single[v]['beta'][1], 3), 'R2': r(single[v]['R2'], 3)} for v in VARS},
    'ols': ols_out,
    'gwr': {'opt': int(bw_opt), 'stable': int(stable), 'cellBws': cell_bws, 'models': models,
            'fine': [{'bw': bw, 'aicc': r(v['aicc'], 1), 'cn30': r(v['cn30'], 3), 'R2': r(v['R2'], 4), 'sigPop': r(v['sig'][KPOP], 3), 'sig': [r(x, 3) for x in v['sig']]} for bw, v in fine.items()],
            'bg': {'opt': {'R2': r(bg['R2'], 4), 'aicc': r(bg['aicc'], 1)}, 'main': {'R2': r(bg_st['R2'], 4), 'aicc': r(bg_st['aicc'], 1)}}, 'sigShare': SIG_SHARE,
            'curve': sorted([[int(k), r(v, 1)] for k, v in cache.items()])},
    'hot': {'no2': hot_no2, 'resPos': res_pos, 'resNeg': res_neg},
    'paths': paths, 'labels': labels,
}
OUT_JS.parent.mkdir(parents=True, exist_ok=True)
OUT_JS.write_text('// Згенеровано air-demo/analysis/analyze_air.py. Не редагувати вручну.\nexport const D = ' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf8')

# ---------------------------------------------------------------- числа для текстів
print('файлів', files)
print('NO2 p10/p50/p90', r(q10, 1), r(q50, 1), r(q90, 1), 'min/max', r(float(y.min()), 1), r(float(y.max()), 1), 'найгарячіші/найчистіші 10%', r(gap_ratio, 2), r(float(y[hot].mean()), 1), r(float(y[cool].mean()), 1))
print('регіон', reg)
for row in by_country:
    print(' ', row['a3'], {k: row[k] for k in ('n', 'no2', 'no2Pop', 'chgTest', 'roads', 'ind', 'popd', 'pop', 'eff', 'sig', 'lr2', 'resOls', 'resGwr', 'est') if k in row})
print('за щільністю населення', by_popd)
print('за дорогами', by_roads)
print('за промисловими землями', by_ind)
print('експозиція', expo)
print('кореляції', corr)
print('GWR оптимум', bw_opt, 'стійка', stable)
print('гарячі точки NO2', [(t['v'], t['near'] and t['near']['uk'], t['a3']) for t in hot_no2])
print('залишки +', [(t['v'], t['near'] and t['near']['uk'], t['a3']) for t in res_pos])
print('залишки -', [(t['v'], t['near'] and t['near']['uk'], t['a3']) for t in res_neg])
print('розмір cells.json', round((PUB / 'cells.json').stat().st_size / 1024), 'КБ; data.js', round(OUT_JS.stat().st_size / 1024), 'КБ')
