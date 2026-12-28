"""Аналіз для демо геозваженої регресії, дослідження «Острів тепла Києва» (/cases/geo-regression/).

Вхід: raw/heat/ (fetch_heat.py у GitHub Actions): клітинки 250 м з LST, NDVI, NDBI і частками ESA WorldCover, межа міста.
Модель: LST (°C, медіана ясних літніх знімків Landsat 8/9 2023-2025, вирівняна за днями) пояснюється NDVI (покрив дерев),
NDBI (щільність забудови) і часткою непроникної (забудованої) поверхні. Сітка моделі 500 м: 250 м дають понад 11 тис.
сильно автокорельованих клітинок, і AICc тягне ширину вікна до нижньої межі.
Кроки: описова статистика, кореляції й VIF, OLS з I Морана залишків, GWR (адаптивне біквадратне ядро, власна реалізація
gwr.py, звірена з mgwr) для низки ширин вікна з оптимумом AICc і «стійкою» шириною (найменша, за якої число
обумовленості понад 30 мають не більше 10% околів), локальні ефекти в природних одиницях і їх значущість з поправкою.
Вихід: gwr-demo/src/model/data.js, gwr-demo/public/heat/cells.json, lst25.webp, ndvi25.webp. Усі числа для текстів друкуються.
Запуск: python3 gwr-demo/analysis/analyze_heat.py   (numpy, pandas, scipy, rasterio, shapely, geopandas, pillow; ~1-2 хв)
"""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from gwr import GWR, ols, vif, morans_i, combo

RAW = HERE / 'raw' / 'heat'
PUB = HERE.parent / 'public' / 'heat'
OUT_JS = HERE.parent / 'src' / 'model' / 'data.js'
PUB.mkdir(parents=True, exist_ok=True)
VARS = ['ndvi', 'ndbi', 'built']                 # порядок ознак у моделі
UNIT = {'ndvi': 0.1, 'ndbi': 0.1, 'built': 0.1}  # ефект подаємо на +0,1 NDVI, +0,1 NDBI, +10 в.п. забудови
BWS = [100, 200, 400, 800, 1600]                 # ширини для порівняння (кількість сусідів), крім оптимуму AICc
FINE = [50, 60, 80, 100, 130, 160, 200, 250, 300, 400, 500, 650, 800, 1000, 1300, 1600]
CN_LIM, CN_SHARE = 30.0, 0.10


def r(x, d=3):
    return None if x is None or not np.isfinite(x) else round(float(x), d)


# ---------------------------------------------------------------- дані
df = pd.read_parquet(RAW / 'cells.parquet')
scenes = pd.read_csv(RAW / 'scenes.csv')
sources = json.loads((RAW / 'sources.json').read_text(encoding='utf8'))
land250 = df[(df.inside >= 0.5) & df.lst.notna() & df.ndvi.notna() & df.ndbi.notna() & (df.water < 0.1)].copy()
x0 = df.cx.min() - 125; x1 = df.cx.max() + 125; y0 = df.cy.min() - 125; y1 = df.cy.max() + 125
land250['c2'] = land250.col // 2; land250['r2'] = land250.row // 2
agg = land250.groupby(['c2', 'r2']).agg(cx=('cx', 'mean'), cy=('cy', 'mean'), lst=('lst', 'mean'), ndvi=('ndvi', 'mean'), ndbi=('ndbi', 'mean'),
                                       built=('built', 'mean'), tree=('tree', 'mean'), grass=('grass', 'mean'), k=('lst', 'size'),
                                       district=('district', lambda s: s.mode().iloc[0] if len(s.mode()) else '')).reset_index()
d = agg[agg.k >= 3].reset_index(drop=True)
# вода для карти (500 м): клітинки, де вода займає щонайменше половину
w250 = df[(df.inside >= 0.25)].copy(); w250['c2'] = w250.col // 2; w250['r2'] = w250.row // 2
wat = w250.groupby(['c2', 'r2']).agg(water=('water', 'mean')).reset_index()
wat = wat[wat.water >= 0.5]
N = len(d)
coords = d[['cx', 'cy']].values
y = d.lst.values
mu = {v: float(d[v].mean()) for v in VARS}; sd = {v: float(d[v].std()) for v in VARS}
X = np.column_stack([(d[v].values - mu[v]) / sd[v] for v in VARS])
conv = np.array([UNIT[v] / sd[v] for v in VARS])          # з °C на 1 SD у °C на одиницю ефекту
# NDVI і NDBI майже дзеркальні (а забудова з ними тісно пов'язана), тож окремий коефіцієнт «за інших рівних» мало що каже.
# Сумарні ефекти рахуються для типових спільних змін ознак у місті (нахили парних регресій з даних):
#   озеленення: +0,1 NDVI і зміна NDBI, яка в місті зазвичай іде з нею; частка забудови та сама;
#   забудова: +10 в.п. непроникної поверхні і зміни NDVI та NDBI, які зазвичай ідуть разом з нею.
slope = lambda a, b: float(np.polyfit(d[b].values, d[a].values, 1)[0])
k_ndbi_ndvi = slope('ndbi', 'ndvi'); k_ndvi_built = slope('ndvi', 'built'); k_ndbi_built = slope('ndbi', 'built')
A_GREEN = np.array([0, 0.1 / sd['ndvi'], k_ndbi_ndvi * 0.1 / sd['ndbi'], 0])
A_SEAL = np.array([0, k_ndvi_built * 0.1 / sd['ndvi'], k_ndbi_built * 0.1 / sd['ndbi'], 0.1 / sd['built']])
COMBOS = {'green': A_GREEN, 'seal': A_SEAL}

# ---------------------------------------------------------------- описова статистика
q10, q50, q90 = np.percentile(y, [10, 50, 90])
hot = y >= np.percentile(y, 90); cool = y <= np.percentile(y, 10)
gap = float(y[hot].mean() - y[cool].mean())
bins = [0, 0.1, 0.3, 0.5, 0.7, 1.0001]
by_built = []
for a, b in zip(bins[:-1], bins[1:]):
    m = (d.built >= a) & (d.built < b)
    by_built.append({'a': a, 'b': min(b, 1), 'n': int(m.sum()), 'lst': r(d.lst[m].mean(), 2), 'ndvi': r(d.ndvi[m].mean(), 3)})
nb = [0, 0.3, 0.5, 0.6, 0.7, 0.8, 1.0]
by_ndvi = []
for a, b in zip(nb[:-1], nb[1:]):
    m = (d.ndvi >= a) & (d.ndvi < b)
    by_ndvi.append({'a': a, 'b': b, 'n': int(m.sum()), 'lst': r(d.lst[m].mean(), 2)})
corr = d[['lst'] + VARS + ['tree']].corr()
vifs = vif(X)

# ---------------------------------------------------------------- OLS
o = ols(y, X)
mo = morans_i(o['resid'], coords, perms=199)
X1 = np.column_stack([np.ones(N), X]); covb = np.linalg.inv(X1.T @ X1) * o['sigma2']
ols_combo = {k: {'eff': r(float(a @ o['beta']), 3), 'se': r(float(np.sqrt(a @ covb @ a)), 3)} for k, a in COMBOS.items()}
ols_out = {'beta': [r(b, 4) for b in o['beta']], 'se': [r(s, 4) for s in o['se']], 't': [r(t, 2) for t in o['t']], 'p': [r(p, 6) for p in o['p']],
           'combo': ols_combo,
           'eff': [r(o['beta'][k + 1] * conv[k], 3) for k in range(len(VARS))], 'effSe': [r(o['se'][k + 1] * conv[k], 3) for k in range(len(VARS))],
           'R2': r(o['R2'], 4), 'adjR2': r(o['adjR2'], 4), 'aicc': r(o['aicc'], 1), 'moran': r(mo['I'], 3), 'moranP': r(mo['p'], 4), 'moranZ': r(mo['z'], 1),
           'mae': r(float(np.abs(o['resid']).mean()), 3), 'big1': r(float((np.abs(o['resid']) > 1).mean()), 3)}
# по одній ознаці (для діаграм розсіювання)
single = {v: ols(y, d[[v]].values) for v in VARS}

# ---------------------------------------------------------------- GWR
g = GWR(coords, y, X, chunk=400)
bw_opt, cache = g.select_bw(log=None)
fine = {}
for bw in FINE:
    rr = g.fit(bw)
    fine[bw] = {'aicc': rr['aicc'], 'cn30': float((rr['cn'] > CN_LIM).mean()), 'R2': rr['R2']}
stable = next((bw for bw in FINE if fine[bw]['cn30'] <= CN_SHARE), FINE[-1])
bw_list = sorted(set([bw_opt, stable] + BWS))
radius = lambda bw: float(np.median(g.tree.query(coords, k=bw)[0][:, -1]))
models, cells_out = [], {}
for bw in bw_list:
    rr = g.fit(bw)
    mg = morans_i(rr['resid'], coords, perms=199)
    eff = rr['beta'][:, 1:] * conv                     # °C на одиницю ефекту
    sig = (np.abs(rr['t'][:, 1:]) > rr['tcrit']) & ~rr['degen']
    m = {'bw': int(bw), 'km': r(radius(bw) / 1000, 1), 'aicc': r(rr['aicc'], 1), 'R2': r(rr['R2'], 4), 'adjR2': r(rr['adjR2'], 4), 'trS': r(rr['trS'], 1),
         'moran': r(mg['I'], 3), 'moranP': r(mg['p'], 4), 'tcrit': r(rr['tcrit'], 3), 'cn30': r(float((rr['cn'] > CN_LIM).mean()), 3),
         'cnMed': r(float(np.median(rr['cn'])), 1), 'lr2Med': r(float(np.median(rr['localR2'])), 3), 'opt': bool(bw == bw_opt), 'stable': bool(bw == stable),
         'mae': r(float(np.abs(rr['resid']).mean()), 3), 'big1': r(float((np.abs(rr['resid']) > 1).mean()), 3),
         'vars': []}
    for k, v in enumerate(VARS):
        e = eff[:, k]; ok = ~rr['degen'][:, k]
        m['vars'].append({'id': v, 'med': r(np.median(e[ok]), 3), 'p10': r(np.percentile(e[ok], 10), 3), 'p90': r(np.percentile(e[ok], 90), 3),
                          'sig': r(float(sig[:, k].mean()), 3), 'neg': r(float((e[ok] < 0).mean()), 3), 'pos': r(float((e[ok] > 0).mean()), 3),
                          'sigNeg': r(float((sig[:, k] & (e < 0)).mean()), 3), 'sigPos': r(float((sig[:, k] & (e > 0)).mean()), 3),
                          'degen': r(float(rr['degen'][:, k].mean()), 3)})
    m['combo'] = {}
    combo_cells = {}
    for ck, a in COMBOS.items():
        val, se_, tt = combo(rr, a)
        sg = np.abs(tt) > rr['tcrit']
        m['combo'][ck] = {'med': r(np.median(val), 3), 'p10': r(np.percentile(val, 10), 3), 'p90': r(np.percentile(val, 90), 3),
                          'sig': r(float(sg.mean()), 3), 'neg': r(float((val < 0).mean()), 3), 'sigNeg': r(float((sg & (val < 0)).mean()), 3),
                          'sigPos': r(float((sg & (val > 0)).mean()), 3), 'min': r(float(val.min()), 3), 'max': r(float(val.max()), 3)}
        combo_cells[ck] = ([r(v, 3) for v in val], [int(v) for v in sg])
    models.append(m)
    cells_out[str(bw)] = {
        'g': combo_cells['green'][0], 'gs': combo_cells['green'][1], 'k': combo_cells['seal'][0], 'ks': combo_cells['seal'][1],
        'e': [[r(eff[i, k], 3) if not rr['degen'][i, k] else None for i in range(N)] for k in range(len(VARS))],
        's': [[int(sig[i, k]) for i in range(N)] for k in range(len(VARS))],
        'lr2': [r(v, 3) for v in rr['localR2']], 'cn': [r(v, 1) for v in rr['cn']], 'res': [r(v, 2) for v in rr['resid']],
        'b0': [r(v, 2) for v in rr['beta'][:, 0]],
    }
ST = next(m for m in models if m['stable']); OPT = next(m for m in models if m['opt'])

# ---------------------------------------------------------------- райони
dist_out = []
names = [n for n in sorted(d.district.unique()) if n]
if names:
    rs = cells_out[str(stable)]
    for nm in names:
        m = (d.district == nm).values
        row = {'name': nm, 'n': int(m.sum()), 'lst': r(d.lst[m].mean(), 2), 'ndvi': r(d.ndvi[m].mean(), 3), 'built': r(d.built[m].mean(), 3),
               'hot': r(float((y[m] >= np.percentile(y, 90)).mean()), 3)}
        for k, v in enumerate(VARS):
            vals = np.array([x for x, mm in zip(rs['e'][k], m) if mm and x is not None], float)
            row['e_' + v] = r(np.median(vals), 3) if len(vals) else None
        row['green'] = r(np.median(np.array(rs['g'], float)[m]), 3); row['seal'] = r(np.median(np.array(rs['k'], float)[m]), 3)
        row['resOls'] = r(float(o['resid'][m].mean()), 2); row['resGwr'] = r(float(np.array(rs['res'], float)[m].mean()), 2)
        dist_out.append(row)

# ---------------------------------------------------------------- підкладки 25 м
import rasterio
from rasterio.features import rasterize
import geopandas as gpd
bnd = gpd.read_file(RAW / 'kyiv_boundary.geojson').to_crs(32636)
city = bnd.geometry.iloc[0]
HEAT = np.array([[0.0, 30, 64, 175], [0.25, 34, 211, 238], [0.45, 250, 240, 200], [0.62, 255, 176, 32], [0.8, 242, 84, 27], [1.0, 166, 3, 36]])
GREEN = np.array([[0.0, 120, 90, 60], [0.4, 200, 190, 120], [0.7, 90, 170, 90], [1.0, 16, 110, 60]])


def colorize(path, lo, hi, stops, scale, out):
    with rasterio.open(path) as src:
        a = src.read(1).astype(np.float32); tf = src.transform
        nod = src.nodata
    m = rasterize([(city, 1)], out_shape=a.shape, transform=tf, fill=0, dtype='uint8').astype(bool)
    v = np.where((a != nod) & m, a / scale, np.nan)
    t = np.clip((v - lo) / (hi - lo), 0, 1)
    img = np.zeros(a.shape + (4,), np.uint8)
    for ch in range(3):
        img[..., ch] = np.interp(np.nan_to_num(t), stops[:, 0], stops[:, ch + 1]).astype(np.uint8)
    img[..., 3] = np.where(np.isfinite(v), 255, 0)
    im = Image.fromarray(img, 'RGBA')
    im.save(PUB / out, quality=82, alpha_quality=80, method=6)
    return {'w': im.width, 'h': im.height, 'x0': tf.c, 'y1': tf.f, 'res': tf.a}


L_LO, L_HI = [float(v) for v in np.percentile(land250.lst, [2, 98])]
img_lst = colorize(RAW / 'lst25.tif', L_LO, L_HI, HEAT, 100.0, 'lst25.webp')
img_ndvi = colorize(RAW / 'ndvi25.tif', 0.0, 0.9, GREEN, 10000.0, 'ndvi25.webp')

# ---------------------------------------------------------------- межі в координатах сітки (0..1000 по ширині)
SC = 1000.0 / (x1 - x0)
MAPH = round((y1 - y0) * SC, 1)


def path_of(geom):
    polys = [geom] if geom.geom_type == 'Polygon' else list(geom.geoms)
    out = []
    for p in polys:
        for ring in [p.exterior] + list(p.interiors):
            cs = np.array(ring.simplify(25).coords)
            out.append('M' + 'L'.join(f'{(x - x0) * SC:.1f} {(y1 - yy) * SC:.1f}' for x, yy in cs) + 'Z')
    return ''.join(out)


city_path = path_of(city)
dist_paths = []
if (RAW / 'kyiv_districts.geojson').exists():
    dg = gpd.read_file(RAW / 'kyiv_districts.geojson').to_crs(32636)
    for _, row in dg.iterrows():
        dist_paths.append({'name': row['name'], 'en': row.get('name:en') if 'name:en' in dg else None, 'd': path_of(row.geometry)})

# ---------------------------------------------------------------- вихід
cells = {'n': N, 'cell': 500, 'c': [int(v) for v in d.c2], 'r': [int(v) for v in d.r2],
         'lst': [r(v, 2) for v in d.lst], 'ndvi': [r(v, 3) for v in d.ndvi], 'ndbi': [r(v, 3) for v in d.ndbi],
         'built': [r(v, 3) for v in d.built], 'tree': [r(v, 3) for v in d.tree], 'dist': [names.index(n) if n in names else -1 for n in d.district],
         'olsRes': [r(v, 2) for v in o['resid']], 'water': {'c': [int(v) for v in wat.c2], 'r': [int(v) for v in wat.r2]},
         'gwr': cells_out}
(PUB / 'cells.json').write_text(json.dumps(cells, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
used = scenes[scenes.used == True]   # noqa: E712
D = {
    'meta': {'snapshot': '2026-12-28', 'city': 'Kyiv', 'epsg': 32636, 'cell': 500, 'x0': x0, 'x1': x1, 'y0': y0, 'y1': y1, 'mapH': MAPH,
             'cols': int(np.ceil((x1 - x0) / 500)), 'rows': int(np.ceil((y1 - y0) / 500)),
             'scenes': int(len(used)), 'scenesAll': int(len(scenes)), 'level': r(float(used.lst_city_median.median()), 2),
             'dates': [str(s) for s in used.date], 'sceneIds': list(used.id), 'years': sorted({int(s[:4]) for s in used.date}),
             'cells250': int(len(land250)), 'n': N, 'nobsMed': r(float(land250.nobs.median()), 0), 'sources': sources,
             'img': {'lst': img_lst, 'ndvi': img_ndvi, 'lstRange': [r(L_LO, 1), r(L_HI, 1)]}},
    'vars': VARS, 'unit': UNIT, 'co': {'ndbi_ndvi': r(k_ndbi_ndvi, 4), 'ndvi_built': r(k_ndvi_built, 4), 'ndbi_built': r(k_ndbi_built, 4)}, 'mu': {k: r(v, 4) for k, v in mu.items()}, 'sd': {k: r(v, 4) for k, v in sd.items()},
    'range': {v: [r(float(d[v].min()), 3), r(float(d[v].max()), 3)] for v in VARS},
    'desc': {'q10': r(q10, 2), 'q50': r(q50, 2), 'q90': r(q90, 2), 'min': r(float(y.min()), 2), 'max': r(float(y.max()), 2), 'mean': r(float(y.mean()), 2),
             'gap': r(gap, 2), 'byBuilt': by_built, 'byNdvi': by_ndvi,
             'corr': {a: {b: r(float(corr.loc[a, b]), 3) for b in corr.columns} for a in corr.index}, 'vif': [r(v, 2) for v in vifs]},
    'single': {v: {'a': r(single[v]['beta'][0], 3), 'b': r(single[v]['beta'][1], 3), 'R2': r(single[v]['R2'], 3)} for v in VARS},
    'ols': ols_out,
    'gwr': {'opt': int(bw_opt), 'stable': int(stable), 'models': models, 'fine': [{'bw': bw, 'aicc': r(v['aicc'], 1), 'cn30': r(v['cn30'], 3), 'R2': r(v['R2'], 4)} for bw, v in fine.items()],
            'curve': sorted([[int(k), r(v, 1)] for k, v in cache.items()])},
    'districts': dist_out, 'paths': {'city': city_path, 'districts': dist_paths},
}
OUT_JS.parent.mkdir(parents=True, exist_ok=True)
js = '// Згенеровано gwr-demo/analysis/analyze_heat.py. Не редагувати вручну.\nexport const D = ' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n'
OUT_JS.write_text(js, encoding='utf8')

# ---------------------------------------------------------------- підсумок для текстів
print('data.js', len(js) // 1024, 'КБ; cells.json', (PUB / 'cells.json').stat().st_size // 1024, 'КБ; клітинок 500 м', N, '(250 м:', len(land250), ')')
print('знімків', len(used), 'з', len(scenes), 'роки', D['meta']['years'], 'рівень', D['meta']['level'], '°C')
print('LST p10/p50/p90', r(q10, 2), r(q50, 2), r(q90, 2), 'min/max', r(y.min(), 2), r(y.max(), 2), 'найгарячіші 10% мінус найпрохолодніші 10%', r(gap, 2))
print('за забудовою', by_built)
print('за NDVI', by_ndvi)
print('кореляції', D['desc']['corr'])
print('VIF', D['desc']['vif'])
print('OLS', ols_out)
print('спільні зміни: NDBI на +1 NDVI', round(k_ndbi_ndvi, 3), '; NDVI і NDBI на +1 частку забудови', round(k_ndvi_built, 3), round(k_ndbi_built, 3))
print('по одній ознаці', D['single'])
print('GWR оптимум AICc', bw_opt, 'стійка ширина', stable, 'дрібна шкала', [(bw, round(v['aicc'], 1), round(v['cn30'], 3)) for bw, v in fine.items()])
for m in models:
    print(' bw', m['bw'], m['km'], 'км AICc', m['aicc'], 'R2', m['R2'], 'Moran', m['moran'], 'CN>30', m['cn30'], 'tcrit', m['tcrit'],
          [(v['id'], v['med'], v['p10'], v['p90'], v['sig'], v['neg'], v['degen']) for v in m['vars']], 'комбо', m['combo'])
print('райони', dist_out)
