# Аналіз для демо «Дослідження на відкритих даних Світового банку» (/cases/world-bank-research/).
# Вхід: raw/ (вибірки World Development Indicators через API Світового банку, див. parse.py).
# Вихід: wb-demo/src/model/data.js. Запуск: python3 wb-demo/analysis/analyze.py (numpy, pandas, scipy, scikit-learn),
# далі node shared/build-demo.mjs world-bank-research. Числа в текстах демо, на /cases/ і в чернетці статті
# what-income-does-not-explain беруться з результату: після зміни даних звіряти їх.
import json, math, itertools, sys
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats
from scipy.cluster.hierarchy import linkage, leaves_list
from scipy.spatial.distance import squareform
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score, silhouette_samples
from sklearn.impute import KNNImputer
from names import NAMES
from centroids import CENTROIDS
from hexmap import layout
from parse import load

OUT = sys.argv[1] if len(sys.argv) > 1 else str(Path(__file__).resolve().parents[1] / 'src' / 'model' / 'data.js')
D = load()
meta, P, C = D['meta'], D['panel'], D['cross']
pop24 = P['POP|2024']
S = [k for k in meta if pop24.get(k) and pop24[k] >= 300]   # економіки з населенням від 300 тис.
N = len(S); idx = {k: i for i, k in enumerate(S)}
REG = ['ECS', 'EAS', 'LCN', 'MEA', 'NAC', 'SAS', 'SSF']
INC = ['HIC', 'UMC', 'LMC', 'LIC']

# ---------- показники ----------
VARS = [  # id, код WDI, назва uk/en, одиниця uk/en, знаків, log-шкала, напрям (1 більше краще, -1 менше краще, 0 нейтрально)
    ('LE', 'SP.DYN.LE00.IN', 'Тривалість життя', 'Life expectancy', 'років', 'years', 1, 0, 1),
    ('GDP', 'NY.GDP.PCAP.PP.KD', 'ВВП на особу (ПКС)', 'GDP per capita (PPP)', '$ 2021', '2021 $', 0, 1, 1),
    ('HEXP', 'SH.XPD.CHEX.GD.ZS', 'Витрати на охорону здоров’я', 'Health spending', '% ВВП', '% of GDP', 1, 0, 0),
    ('SAN', 'SH.STA.BASS.ZS', 'Базова санітарія', 'Basic sanitation', '% населення', '% of people', 1, 0, 1),
    ('ELEC', 'EG.ELC.ACCS.ZS', 'Доступ до електрики', 'Access to electricity', '% населення', '% of people', 1, 0, 1),
    ('NET', 'IT.NET.USER.ZS', 'Користувачі інтернету', 'Internet users', '% населення', '% of people', 1, 0, 1),
    ('URB', 'SP.URB.TOTL.IN.ZS', 'Міське населення', 'Urban population', '%', '%', 1, 0, 0),
    ('TFR', 'SP.DYN.TFRT.IN', 'Народжуваність', 'Fertility rate', 'дітей на жінку', 'births per woman', 2, 0, 0),
    ('U5M', 'SH.DYN.MORT', 'Смертність до 5 років', 'Under-5 mortality', 'на 1 000 народжених', 'per 1,000 births', 1, 1, -1),
    ('CO2', 'EN.GHG.CO2.PC.CE.AR5', 'Викиди CO₂', 'CO₂ emissions', 'т на особу', 't per person', 2, 1, -1),
    ('MEAS', 'SH.IMM.MEAS', 'Щеплення від кору', 'Measles immunisation', '% дітей 12-23 міс.', '% of children 12-23 m', 0, 0, 1),
    ('UND', 'SN.ITK.DEFC.ZS', 'Недоїдання', 'Undernourishment', '% населення', '% of people', 1, 0, -1),
    ('HIV', 'SH.DYN.AIDS.ZS', 'Поширеність ВІЛ', 'HIV prevalence', '% віком 15-49', '% aged 15-49', 1, 1, -1),
    ('OLD', 'SP.POP.65UP.TO.ZS', 'Населення 65+', 'Population 65+', '%', '%', 1, 0, 0),
    ('AGR', 'NV.AGR.TOTL.ZS', 'Сільське господарство', 'Agriculture', '% ВВП', '% of GDP', 1, 0, 0),
    ('FLFP', 'SL.TLF.CACT.FE.ZS', 'Жінки в робочій силі', 'Women in the labour force', '% жінок 15+', '% of women 15+', 1, 0, 0),
    ('REN', 'EG.FEC.RNEW.ZS', 'Відновлювана енергія', 'Renewable energy', '% кінцевого споживання', '% of final use', 1, 0, 0),
]
VID = [v[0] for v in VARS]
X = {}; YR = {}
X['LE'] = [P['LE|2024'].get(k) for k in S]; YR['LE'] = [2024 if v is not None else None for v in X['LE']]
X['GDP'] = [P['GDP|2024'].get(k) for k in S]; YR['GDP'] = [2024 if v is not None else None for v in X['GDP']]
for vid, code, *_ in VARS[2:]:
    d = C[code]; vals, yrs = [], []
    for k in S:
        if k in d and d[k][0] >= 2015: vals.append(d[k][1]); yrs.append(d[k][0])
        else: vals.append(None); yrs.append(None)
    X[vid] = vals; YR[vid] = yrs
df = pd.DataFrame({v: [np.nan if x is None else x for x in X[v]] for v in VID}, index=S)
df['POP'] = [pop24[k] for k in S]
lnv = lambda v: np.log(df[v])
T = df.copy()  # перетворені для аналізу
for v in ['GDP', 'U5M', 'CO2', 'HIV']: T[v] = np.log(df[v].clip(lower=0.05))
TLAB = {'GDP': ('ln ВВП', 'ln GDP'), 'U5M': ('ln смертності до 5', 'ln under-5 mortality'), 'CO2': ('ln CO₂', 'ln CO₂'), 'HIV': ('ln ВІЛ', 'ln HIV')}

# ---------- панель для анімації ----------
FRAMES = [1990, 2000, 2010, 2015, 2019, 2021, 2024]
def series(code, y): return [P[f'{code}|{y}'].get(k) for k in S]
panel = {'years': FRAMES, 'le': [series('LE', y) for y in FRAMES], 'gdp': [series('GDP', y) for y in FRAMES], 'pop': [series('POP', y) for y in FRAMES]}
le1980 = series('LE', 1980)
# помітні точки: оцінки ООН, що різко стрибають, і справжні кризи (не виправляємо, лише позначаємо)
NOTES = [('CAF', 2019, 'jump'), ('CAF', 2021, 'jump'), ('HTI', 2010, 'quake'), ('SSD', 2015, 'war'), ('PRK', 2000, 'famine')]
flags = [[idx[c], FRAMES.index(y), t] for c, y, t in NOTES]
for i, t, ty in flags: print('позначка', S[i], FRAMES[t], panel['le'][t][i], ty)
wle = {}
for t, y in enumerate(FRAMES):
    le = np.array(panel['le'][t], dtype=float); w = np.array(panel['pop'][t], dtype=float); ok = ~np.isnan(le) & ~np.isnan(w)
    wle[y] = float(np.average(le[ok], weights=w[ok]))
print('зважена LE', {y: round(v, 1) for y, v in wle.items()})
world = {y: {'wle': wle.get(y), 'le': P[f'LE|{y}'].get('WLD'), 'gdp': P[f'GDP|{y}'].get('WLD') if f'GDP|{y}' in P else None, 'pop': P[f'POP|{y}'].get('WLD') if f'POP|{y}' in P else None} for y in [1980] + FRAMES}

# ---------- описова статистика ----------
def describe(v):
    s = df[v].dropna(); w = df.loc[s.index, 'POP']
    q = s.quantile([.1, .25, .5, .75, .9])
    return dict(n=int(s.size), mean=float(s.mean()), median=float(q[.5]), sd=float(s.std(ddof=1)), min=float(s.min()), minC=idx[s.idxmin()],
                max=float(s.max()), maxC=idx[s.idxmax()], q1=float(q[.25]), q3=float(q[.75]), p10=float(q[.1]), p90=float(q[.9]),
                skew=float(stats.skew(s, bias=False)), kurt=float(stats.kurtosis(s, bias=False)), cv=float(s.std(ddof=1) / s.mean()),
                wmean=float(np.average(s, weights=w)), lskew=float(stats.skew(np.log(s.clip(lower=0.05)), bias=False)),
                sw=float(stats.shapiro(s).pvalue) if s.size >= 3 else None)
desc = {v: describe(v) for v in VID}
print('опис', {v: (desc[v]['n'], round(desc[v]['median'], 1)) for v in VID})

# ---------- кореляції ----------
CV = VID[:]  # усі 17 (GDP, U5M, CO2, HIV у логарифмі для Пірсона)
k = len(CV)
pear = np.full((k, k), np.nan); spear = np.full((k, k), np.nan); nn = np.zeros((k, k), int); pp = np.full((k, k), np.nan)
for a in range(k):
    for b in range(k):
        m = T[[CV[a], CV[b]]].dropna()
        nn[a, b] = len(m)
        if a == b: pear[a, b] = spear[a, b] = 1; pp[a, b] = 0; continue
        r, p = stats.pearsonr(m.iloc[:, 0], m.iloc[:, 1]); pear[a, b] = r; pp[a, b] = p
        spear[a, b] = stats.spearmanr(m.iloc[:, 0], m.iloc[:, 1]).statistic
dist = 1 - np.abs(np.nan_to_num(pear)); np.fill_diagonal(dist, 0); dist = (dist + dist.T) / 2
order = leaves_list(linkage(squareform(dist, checks=False), 'average')).tolist()
# лінійні підгонки для пар (OLS на перетворених змінних)
print('кореляції з LE', {CV[b]: round(pear[0, b], 2) for b in range(k)})

# ---------- кластери ----------
FEAT = ['GDP', 'LE', 'TFR', 'U5M', 'SAN', 'ELEC', 'NET', 'URB', 'OLD', 'CO2', 'AGR', 'FLFP', 'REN']
F = T[FEAT].copy()
mask = F.isna().values
mu, sd = F.mean(), F.std(ddof=0)
Z = (F - mu) / sd
Zi = pd.DataFrame(KNNImputer(n_neighbors=5).fit_transform(Z), index=S, columns=FEAT)
imputed = [[int(i), int(j)] for i, j in zip(*np.where(mask))]
print('імпутовано клітинок', len(imputed))
Zv = Zi.values
# PCA
U, Sv, Vt = np.linalg.svd(Zv - Zv.mean(0), full_matrices=False)
expl = (Sv**2 / (Sv**2).sum())
pcs = (Zv - Zv.mean(0)) @ Vt.T
if np.corrcoef(pcs[:, 0], Zi['GDP'])[0, 1] < 0: pcs[:, 0] *= -1; Vt[0] *= -1
if np.corrcoef(pcs[:, 1], Zi['FLFP'])[0, 1] < 0: pcs[:, 1] *= -1; Vt[1] *= -1
load = (Vt[:2].T * Sv[:2] / np.sqrt(len(Zv) - 1))  # кореляції ознак з ГК
print('PCA', np.round(expl[:4], 3))
clus = {}
for kk in range(2, 8):
    km = KMeans(n_clusters=kk, n_init=100, random_state=7).fit(Zv)
    lab = km.labels_
    # упорядкувати кластери за середнім ln ВВП (0 = найбідніші)
    ordr = np.argsort([Zv[lab == c, 0].mean() for c in range(kk)])
    remap = {int(o): r for r, o in enumerate(ordr)}
    lab = np.array([remap[int(x)] for x in lab])
    cent = np.array([Zv[lab == c].mean(0) for c in range(kk)])
    sil = silhouette_samples(Zv, lab)
    raw = [{f: float(np.nanmedian(df.loc[np.array(S)[lab == c], f])) for f in FEAT} for c in range(kk)]
    clus[kk] = dict(labels=lab.tolist(), cz=np.round(cent, 3).tolist(), sizes=np.bincount(lab).tolist(),
                    sil=float(sil.mean()), silC=[float(sil[lab == c].mean()) for c in range(kk)], silI=np.round(sil, 3).tolist(),
                    inertia=float(km.inertia_), med=raw)
    print('k', kk, 'sil', round(sil.mean(), 3), 'sizes', np.bincount(lab).tolist())
for kk in [4, 5]:
    lab = np.array(clus[kk]['labels'])
    for c in range(kk):
        mem = [S[i] for i in np.where(lab == c)[0]]
        print(kk, c, len(mem), ' '.join(mem[:40]))
        print('   ', {f: round(clus[kk]['med'][c][f], 1) for f in FEAT})

# ---------- регресія ----------
def ols(dfm, yv, xv):
    y = dfm[yv].values; Xm = np.column_stack([np.ones(len(y))] + [dfm[v].values for v in xv]); n, p = Xm.shape
    b = np.linalg.lstsq(Xm, y, rcond=None)[0]; e = y - Xm @ b
    XtXi = np.linalg.inv(Xm.T @ Xm); h = np.sum(Xm @ XtXi * Xm, 1)
    hc3 = XtXi @ (Xm.T * (e**2 / (1 - h)**2)) @ Xm @ XtXi; se = np.sqrt(np.diag(hc3))
    sse = e @ e; sst = ((y - y.mean())**2).sum(); r2 = 1 - sse / sst; ar2 = 1 - (1 - r2) * (n - 1) / (n - p)
    s2 = sse / (n - p); Fst = ((sst - sse) / (p - 1)) / s2; pF = 1 - stats.f.cdf(Fst, p - 1, n - p)
    tq = stats.t.ppf(.975, n - p)
    sdx = [dfm[v].std(ddof=1) for v in xv]; sdy = y.std(ddof=1)
    vif = []
    for j, v in enumerate(xv):
        if len(xv) == 1: vif.append(1.0); continue
        o = [w for w in xv if w != v]; Xo = np.column_stack([np.ones(n)] + [dfm[w].values for w in o])
        bo = np.linalg.lstsq(Xo, dfm[v].values, rcond=None)[0]; eo = dfm[v].values - Xo @ bo
        r2o = 1 - eo @ eo / ((dfm[v].values - dfm[v].mean())**2).sum(); vif.append(1 / (1 - r2o))
    coefs = []
    for j, v in enumerate(['_c'] + xv):
        t = b[j] / se[j]; pv = 2 * (1 - stats.t.cdf(abs(t), n - p))
        beta = b[j] * sdx[j - 1] / sdy if j else None
        coefs.append(dict(v=v, b=float(b[j]), se=float(se[j]), t=float(t), p=float(pv), lo=float(b[j] - tq * se[j]), hi=float(b[j] + tq * se[j]),
                          beta=None if beta is None else float(beta), betaLo=None if beta is None else float((b[j] - tq * se[j]) * sdx[j - 1] / sdy),
                          betaHi=None if beta is None else float((b[j] + tq * se[j]) * sdx[j - 1] / sdy), vif=None if not j else float(vif[j - 1])))
    # Breusch-Pagan (Кенкер)
    Xb = Xm; g = e**2; bb = np.linalg.lstsq(Xb, g, rcond=None)[0]; ge = g - Xb @ bb
    r2bp = 1 - ge @ ge / ((g - g.mean())**2).sum(); bp = n * r2bp; pbp = 1 - stats.chi2.cdf(bp, p - 1)
    jb = stats.jarque_bera(e)
    return dict(n=int(n), r2=float(r2), ar2=float(ar2), rmse=float(np.sqrt(s2)), F=float(Fst), pF=float(pF), coefs=coefs,
                bp=float(bp), pbp=float(pbp), jb=float(jb.statistic), pjb=float(jb.pvalue), b=b, e=e, idx=list(dfm.index), sdy=float(sdy))
R = pd.DataFrame({'LE': df.LE, 'lnGDP': np.log(df.GDP), 'SAN': df.SAN, 'HEXP': df.HEXP, 'MEAS': df.MEAS, 'HIV': df.HIV, 'UND': df.UND, 'URB': df.URB}, index=S)
MAIN = ['lnGDP', 'SAN', 'HEXP', 'MEAS']
base = R[['LE'] + MAIN].dropna()
models = []
for mid, xv in [('m1', ['lnGDP']), ('m2', ['lnGDP', 'SAN']), ('m3', MAIN)]:
    r = ols(base, 'LE', xv); models.append((mid, xv, r))
hivd = R[['LE'] + MAIN + ['HIV']].dropna()
r4 = ols(hivd, 'LE', MAIN + ['HIV']); models.append(('m4', MAIN + ['HIV'], r4))
r3h = ols(hivd, 'LE', MAIN)  # та сама вибірка без ВІЛ, для чесного порівняння
for mid, xv, r in models: print(mid, r['n'], round(r['r2'], 3), round(r['ar2'], 3), [(c['v'], round(c['b'], 3), round(c['p'], 4)) for c in r['coefs']])
print('m3 на вибірці m4', round(r3h['r2'], 3))
# LMG (Шеплі) для основної моделі
def r2sub(vs):
    if not vs: return 0.0
    return ols(base, 'LE', list(vs))['r2']
lmg = {}
for v in MAIN:
    others = [w for w in MAIN if w != v]; tot = 0; m = len(MAIN)
    for s in range(len(others) + 1):
        for comb in itertools.combinations(others, s):
            wgt = math.factorial(s) * math.factorial(m - s - 1) / math.factorial(m)
            tot += wgt * (r2sub(list(comb) + [v]) - r2sub(comb))
    lmg[v] = tot
print('LMG', {k: round(v, 3) for k, v in lmg.items()}, sum(lmg.values()))
main = models[2][2]
pred = [None] * N; resid = [None] * N
Xfull = np.column_stack([np.ones(N), np.log(df.GDP.values), df.SAN.values, df.HEXP.values, df.MEAS.values])
for i, k in enumerate(S):
    row = Xfull[i]
    if not np.isnan(row).any(): pred[i] = float(row @ main['b'])
    if pred[i] is not None and not np.isnan(df.LE.iloc[i]): resid[i] = float(df.LE.iloc[i] - pred[i])
inb = [1 if k in base.index else 0 for k in S]
# Cook's distance для основної моделі
Xm = np.column_stack([np.ones(len(base))] + [base[v].values for v in MAIN]); H = Xm @ np.linalg.inv(Xm.T @ Xm) @ Xm.T; hlev = np.diag(H)
e = main['e']; p_ = Xm.shape[1]; s2 = e @ e / (len(e) - p_)
cook = e**2 / (p_ * s2) * hlev / (1 - hlev)**2
cookd = [None] * N
for j, k in enumerate(base.index): cookd[idx[k]] = float(cook[j])
rs = pd.Series({k: resid[idx[k]] for k in base.index}).sort_values()
print('найнижчі', rs.head(10).round(1).to_dict()); print('найвищі', rs.tail(10).round(1).to_dict())
print('UKR', round(resid[idx['UKR']], 2), 'pred', round(pred[idx['UKR']], 2))

# ---------- динаміка ----------
grid = np.linspace(25, 90, 131)
kde = []
for y in [1980] + FRAMES:
    vals = np.array([P[f'LE|{y}'].get(kk) for kk in S], dtype=float)
    keep = ~np.isnan(vals)
    vv = vals[keep]
    dens = stats.gaussian_kde(vv, bw_method=0.18)(grid)
    kde.append(dict(y=y, d=np.round(dens / dens.max(), 4).tolist(), n=int(keep.sum()), med=float(np.median(vv)), p10=float(np.percentile(vv, 10)), p90=float(np.percentile(vv, 90))))
    print('kde', y, keep.sum(), round(np.median(vv), 1), round(np.percentile(vv, 90) - np.percentile(vv, 10), 1))
preston = []
for t, y in enumerate(FRAMES):
    le = np.array(panel['le'][t], dtype=float); g = np.array(panel['gdp'][t], dtype=float); w = np.array(panel['pop'][t], dtype=float)
    ok = ~np.isnan(le) & ~np.isnan(g)
    b1, b0 = np.polyfit(np.log(g[ok]), le[ok], 1)
    r2 = np.corrcoef(np.log(g[ok]), le[ok])[0, 1]**2
    # нерівність між країнами: Джині за ВВП на особу, зважений населенням
    gg = g[ok]; ww = w[ok]; o = np.argsort(gg); gg, ww = gg[o], ww[o]
    cw = np.cumsum(ww) / ww.sum(); cy = np.cumsum(gg * ww) / (gg * ww).sum()
    xs = np.concatenate([[0], cw]); ys = np.concatenate([[0], cy])
    gini = 1 - np.sum((xs[1:] - xs[:-1]) * (ys[1:] + ys[:-1]))
    lor = [[0, 0]] + [[round(float(a), 4), round(float(b), 4)] for a, b in zip(cw[::3], cy[::3])] + [[1, 1]]
    preston.append(dict(y=y, a=float(b0), b=float(b1), r2=float(r2), n=int(ok.sum()), gini=float(gini), lor=lor,
                        at10k=float(b0 + b1 * np.log(10000)), at5k=float(b0 + b1 * np.log(5000))))
    print('preston', y, ok.sum(), round(b0, 1), round(b1, 2), 'r2', round(r2, 2), 'gini', round(gini, 3), 'LE@10k', round(b0 + b1 * np.log(10000), 1))

# ---------- гекс-карта ----------
CENTROIDS['RUS'] = (58, 75)
lat = [CENTROIDS[k][0] if k in CENTROIDS else (meta[k]['lat'] if meta[k]['lat'] is not None else 31.9) for k in S]
lon = [CENTROIDS[k][1] if k in CENTROIDS else (meta[k]['lon'] if meta[k]['lon'] is not None else 35.2) for k in S]
hexpos, par = layout(lon, lat, r=0.055)

# ---------- експорт ----------
def rnd(v, d):
    if v is None: return None
    if isinstance(v, float) and math.isnan(v): return None
    return round(float(v), d)
countries = [dict(id=k, uk=NAMES[k][0], en=NAMES[k][1], r=REG.index(meta[k]['region']), inc=INC.index(meta[k]['income']), hx=int(hexpos[i][0]), hy=int(hexpos[i][1]))
             for i, k in enumerate(S)]
vars_out = [dict(id=v[0], code=v[1], uk=v[2], en=v[3], uU=v[4], uE=v[5], d=v[6], log=v[7], dir=v[8]) for v in VARS]
DEC = {v[0]: v[6] for v in VARS}
out = dict(
    meta=dict(n=N, vintage='2026-12', frames=FRAMES, popMin=300000, hexPar=par),
    countries=countries, vars=vars_out,
    X={v: [rnd(x, DEC[v] + 1 if v != 'GDP' else 0) for x in X[v]] for v in VID},
    YR={v: [y if y is None else y - 2000 for y in YR[v]] for v in VID},
    POP=[int(pop24[k]) for k in S],
    panel=dict(years=FRAMES, le=[[rnd(x, 1) for x in row] for row in panel['le']], gdp=[[rnd(x, 0) for x in row] for row in panel['gdp']],
               pop=[[None if x is None else int(x) for x in row] for row in panel['pop']], flags=flags),
    le1980=[rnd(x, 1) for x in le1980],
    world={str(y): v for y, v in world.items()},
    desc={v: {kk: (rnd(x, 4) if isinstance(x, float) else x) for kk, x in d.items()} for v, d in desc.items()},
    corr=dict(vars=CV, logv=['GDP', 'U5M', 'CO2', 'HIV'], tlab={k: list(v) for k, v in TLAB.items()}, r=np.round(pear, 3).tolist(), rho=np.round(spear, 3).tolist(), n=nn.tolist(),
              p=[[float(f'{x:.2e}') for x in row] for row in pp], order=order),
    clus=dict(feat=FEAT, mu=[float(x) for x in mu], sd=[float(x) for x in sd], imputed=imputed, pca=np.round(pcs[:, :2], 3).tolist(), expl=np.round(expl[:6], 4).tolist(),
              load=np.round(load, 3).tolist(),
              k={str(kk): dict(labels=c['labels'], cz=c['cz'], sizes=c['sizes'], sil=round(c['sil'], 4), silC=[round(x, 3) for x in c['silC']], silI=c['silI'],
                               inertia=round(c['inertia'], 2), med=[{f: rnd(x, 2) for f, x in m.items()} for m in c['med']]) for kk, c in clus.items()}),
    reg=dict(y='LE', main=MAIN,
             models=[dict(id=mid, vars=xv, n=r['n'], r2=round(r['r2'], 4), ar2=round(r['ar2'], 4), rmse=round(r['rmse'], 3), F=round(r['F'], 2), pF=r['pF'],
                          bp=round(r['bp'], 2), pbp=round(r['pbp'], 4), jb=round(r['jb'], 2), pjb=round(r['pjb'], 4),
                          coefs=[{kk: (rnd(x, 5) if isinstance(x, float) else x) for kk, x in c.items()} for c in r['coefs']]) for mid, xv, r in models],
             m3onM4=round(r3h['r2'], 4), lmg={k: round(v, 4) for k, v in lmg.items()},
             pred=[rnd(x, 2) for x in pred], resid=[rnd(x, 2) for x in resid], inb=inb, cook=[rnd(x, 4) for x in cookd],
             sdy=round(main['sdy'], 4)),
    kde=dict(grid=[round(float(g), 1) for g in grid], rows=kde),
    preston=preston,
)
import os
os.makedirs(os.path.dirname(OUT), exist_ok=True)
js = '// Згенеровано wb-demo/analysis/analyze.py з даних World Development Indicators (API Світового банку, оновлення 2026 року).\n' \
     '// Не редагувати вручну: числа в текстах демо беруться звідси.\n' \
     'export const D = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(OUT, 'w', encoding='utf8').write(js)
print('записано', OUT, len(js) // 1024, 'КБ')
