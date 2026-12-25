# Аналіз для демо «Дані ОЕСР: 9 питань про працю і їжу» (/cases/oecd-research/).
# Вхід: raw/*.csv.gz (вибірки з OECD Data Explorer, див. fetch.py). Вихід: oecd-demo/src/model/data.js.
# Запуск: python3 oecd-demo/analysis/analyze.py (numpy, pandas, scipy, scikit-learn, statsmodels),
# далі node shared/build-demo.mjs oecd-research. Числа в текстах демо, на /cases/ і в чернетці статті беруться звідси:
# після оновлення даних звіряти їх. Без довгих і середніх тире в усіх рядках, що йдуть у демо.
import json, math, sys, itertools, warnings
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats
import statsmodels.api as sm
from statsmodels.tsa.exponential_smoothing.ets import ETSModel
from statsmodels.tsa.arima.model import ARIMA
from sklearn.tree import DecisionTreeRegressor, DecisionTreeClassifier
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import GroupKFold
from sklearn.inspection import permutation_importance
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score, r2_score
from sklearn.decomposition import PCA
from sklearn.linear_model import LinearRegression

warnings.filterwarnings('ignore')
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'wb-demo' / 'analysis'))
from names import NAMES  # noqa: E402  назви країн українською й англійською (спільні з демо Світового банку)

RAW = HERE / 'raw'
OUT = sys.argv[1] if len(sys.argv) > 1 else str(HERE.parent / 'src' / 'model' / 'data.js')
rd = lambda n: pd.read_csv(RAW / f'{n}.csv.gz', low_memory=False)
RNG = 20261225

OECD38 = 'AUS AUT BEL CAN CHL COL CRI CZE DNK EST FIN FRA DEU GRC HUN ISL IRL ISR ITA JPN KOR LVA LTU LUX MEX NLD NZL NOR POL PRT SVK SVN ESP SWE CHE TUR GBR USA'.split()
EUROPE = set('AUT BEL CZE DNK EST FIN FRA DEU GRC HUN ISL IRL ITA LVA LTU LUX NLD NOR POL PRT SVK SVN ESP SWE CHE GBR TUR'.split())


def r(v, d=1):
    if v is None: return None
    v = float(v)
    return None if math.isnan(v) or math.isinf(v) else round(v, d)


def series(df, area, y0=2000, y1=2025, d=1):
    """Ряд значень за роками (None, де даних немає)."""
    s = df.get(area)
    return [r(s.get(y), d) if s is not None and y in s.index else None for y in range(y0, y1 + 1)]


YEARS = list(range(2000, 2026))

# =====================================================================================================
# ЧАСТИНА 1. ПРАЦЯ В ЄВРОПІ І ОЕСР
# =====================================================================================================
# ---------- Q1. Скільки з зарплати лишається на руки (Taxing Wages 2026) ----------
tw = rd('taxwedge')
tw = tw[tw.UNIT_MEASURE == 'PT_COS_LB']
twp = tw.pivot_table(index=['REF_AREA', 'HOUSEHOLD_TYPE', 'INCOME_PRINCIPAL'], columns='MEASURE', values='OBS_VALUE')
twp['IT'] = twp.AV_TW - twp.EESSC - twp.ERSSC_PT + twp.CB          # прибутковий податок як залишок тотожності клина
comp = rd('taxwages_comp')
cav = comp[(comp.MEASURE == 'AV_TW') & (comp.UNIT_MEASURE == 'PT_COS_LB')]
tw_hist = {}
for (hh, inc, sp), g in cav.groupby(['HOUSEHOLD_TYPE', 'INCOME_PRINCIPAL', 'INCOME_SPOUSE']):
    tw_hist[(hh, inc, sp)] = g.pivot_table(index='TIME_PERIOD', columns='REF_AREA', values='OBS_VALUE')
H1 = tw_hist[('S_C0', 'AW100', '_Z')]
niat = comp[(comp.MEASURE == 'NIAT') & (comp.UNIT_MEASURE == 'USD_PPP') & (comp.HOUSEHOLD_TYPE == 'S_C0') & (comp.INCOME_PRINCIPAL == 'AW100')]
niat = niat.pivot_table(index='TIME_PERIOD', columns='REF_AREA', values='OBS_VALUE')
glc = comp[(comp.MEASURE == 'GLCBT') & (comp.UNIT_MEASURE == 'USD_PPP') & (comp.HOUSEHOLD_TYPE == 'S_C0') & (comp.INCOME_PRINCIPAL == 'AW100')]
glc = glc.pivot_table(index='TIME_PERIOD', columns='REF_AREA', values='OBS_VALUE')

# Україна: власний розрахунок за ставками 2025 року (не дані ОЕСР). ПДФО 18% і військовий збір 5% з нарахованої зарплати,
# ЄСВ 22% понад неї з боку роботодавця; середня зарплата нижча за стелю ЄСВ (15 мінімальних), пільг немає.
UA_RATES = dict(pit=0.18, mil=0.05, ssc=0.22)
ua_lc = 1 + UA_RATES['ssc']
UA_TW = dict(it=r(100 * UA_RATES['pit'] / ua_lc, 2), mil=r(100 * UA_RATES['mil'] / ua_lc, 2), ee=0.0, er=r(100 * UA_RATES['ssc'] / ua_lc, 2))
UA_TW['tw'] = r(UA_TW['it'] + UA_TW['mil'] + UA_TW['er'], 2)
UA_TW['net'] = r(100 - UA_TW['tw'], 2)
UA_TW['netShareGross'] = r(100 * (1 - UA_RATES['pit'] - UA_RATES['mil']), 1)

q1_rows = []
for c in OECD38 + ['OECD_REP']:
    k = (c, 'S_C0', 'AW100')
    if k not in twp.index: continue
    a = twp.loc[k]
    fam = twp.loc[(c, 'C_C2', 'AW100')] if (c, 'C_C2', 'AW100') in twp.index else None
    lo = twp.loc[(c, 'S_C0', 'AW67')].AV_TW if (c, 'S_C0', 'AW67') in twp.index else np.nan
    hi = twp.loc[(c, 'S_C0', 'AW167')].AV_TW if (c, 'S_C0', 'AW167') in twp.index else np.nan
    h = H1[c] if c in H1 else pd.Series(dtype=float)
    q1_rows.append(dict(id=c, tw=r(a.AV_TW, 2), it=r(a.IT, 2), ee=r(a.EESSC, 2), er=r(a.ERSSC_PT, 2), cb=r(a.CB, 2), mr=r(a.MR_TW, 2),
                        fam=r(fam.AV_TW, 2) if fam is not None else None, lo=r(lo, 2), hi=r(hi, 2),
                        t00=r(h.get(2000), 2), t16=r(h.get(2016), 2), t19=r(h.get(2019), 2), hist=[r(h.get(y), 2) for y in YEARS],
                        niat=r(niat[c].get(2025), 0) if c in niat else None, lc=r(glc[c].get(2025), 0) if c in glc else None))
q1 = pd.DataFrame(q1_rows).set_index('id')
q1c = q1.drop('OECD_REP')
# Внесок складових у різницю клина між країнами: cov(складова, клин) / var(клин) (сума часток = 1)
var_tw = q1c.tw.var()
q1_vdec = {k: r(q1c[k].cov(q1c.tw) / var_tw * 100, 1) for k in ['it', 'ee', 'er']}
q1_vdec['cb'] = r(-q1c.cb.cov(q1c.tw) / var_tw * 100, 1)
oecd_tw = q1.loc['OECD_REP']
oecd_hist = H1['OECD_REP'] if 'OECD_REP' in H1 else None
peak_year_since = None
if oecd_hist is not None:
    v25 = oecd_hist.get(2025)
    prev = [y for y in range(2000, 2025) if oecd_hist.get(y) is not None and oecd_hist.get(y) >= v25 - 1e-9]
    peak_year_since = max(prev) if prev else None   # останній рік, коли клин був не нижчим, ніж у 2025
Q1 = dict(
    rows=[dict(id=i, **{k: (v if not (isinstance(v, float) and math.isnan(v)) else None) for k, v in row.items()}) for i, row in q1.iterrows()],
    oecd=dict(tw=r(oecd_tw.tw, 2), hist=[r(oecd_hist.get(y), 2) for y in YEARS] if oecd_hist is not None else None, highestSince=peak_year_since),
    ua=UA_TW, uaRates=UA_RATES, vdec=q1_vdec,
    nUp=int(((q1c.tw - q1c.t00) > 0.05).sum()), nDown=int(((q1c.tw - q1c.t00) < -0.05).sum()),
    famGapMax=None,
)
fg = (q1c.tw - q1c.fam).dropna().sort_values()
Q1['famGapMax'] = dict(id=fg.index[-1], v=r(fg.iloc[-1], 1))
Q1['famGapMin'] = dict(id=fg.index[0], v=r(fg.iloc[0], 1))
Q1['famGapMed'] = r(fg.median(), 1)
Q1['uaRankTw'] = int((q1c.tw > UA_TW['tw']).sum()) + 1   # місце України серед 38 країн за клином, якби вона була в рейтингу
print('Q1: клин ОЕСР', oecd_tw.tw, 'Україна', UA_TW['tw'], 'місце', Q1['uaRankTw'], 'внесок', q1_vdec, 'сім’я', Q1['famGapMax'], Q1['famGapMed'])

# ---------- Q2. Де зарплата купує найбільше і що буде далі (середні річні зарплати, ціни 2025 року, ПКС) ----------
aw = rd('avwage')
aw = aw[(aw.UNIT_MEASURE == 'USD_PPP') & (aw.PRICE_BASE == 'Q')].pivot_table(index='TIME_PERIOD', columns='REF_AREA', values='OBS_VALUE')
W_C = [c for c in OECD38 if c in aw and aw[c].notna().sum() >= 20]
wage = aw[W_C + (['OECD'] if 'OECD' in aw else [])].reindex(YEARS)
print('Q2: країн з рядами зарплат', len(W_C), 'пропущені', [c for c in OECD38 if c not in W_C])


def ts_models(y, h):
    """Три моделі для логарифма ряду: дрейф, демпфований тренд Холта (ETS AAdN), ARIMA(p,1,q) з дрейфом за AICc.
    Повертає прогнози на h кроків (у логарифмах)."""
    y = np.asarray(y, float); n = len(y)
    d = np.diff(y); mu = d.mean()
    out = {'drift': y[-1] + mu * np.arange(1, h + 1), 'drift10': y[-1] + d[-10:].mean() * np.arange(1, h + 1)}
    try:
        m = ETSModel(y, error='add', trend='add', damped_trend=True).fit(disp=False, maxiter=2000)
        out['holt'] = np.asarray(m.forecast(h))
    except Exception:
        out['holt'] = out['drift']
    best = None
    for p, q in [(0, 0), (1, 0), (0, 1), (1, 1)]:
        try:
            m = ARIMA(y, order=(p, 1, q), trend='t').fit()
            k = p + q + 2
            aicc = m.aic + 2 * k * (k + 1) / max(1, n - 1 - k - 1)
            if best is None or aicc < best[0]: best = (aicc, m, (p, q))
        except Exception:
            pass
    out['arima'] = np.asarray(best[1].forecast(h)) if best else out['drift']
    out['ens'] = (out['drift'] + out['drift10'] + out['holt'] + out['arima']) / 4
    return out, (best[2] if best else None)


MODELS = ['drift', 'drift10', 'holt', 'arima', 'ens']
BASE = ['drift', 'drift10', 'holt', 'arima']
H = 5
bt = {m: {h: [] for h in range(1, H + 1)} for m in MODELS}     # |помилка| / масштаб (для MASE)
errs = {m: {h: [] for h in range(1, H + 1)} for m in MODELS}      # помилки в логарифмах (для емпіричних інтервалів)
best_cnt = {m: 0 for m in MODELS}
per_c_mase = {}
for c in W_C:
    s = np.log(wage[c].dropna())
    yrs = list(s.index)
    cm = {m: [] for m in MODELS}
    for o in range(2010, 2021):
        if o not in yrs: continue
        tr = s.loc[:o]
        if len(tr) < 9: continue
        te = s.loc[o + 1:o + H]
        if not len(te): continue
        scale = np.mean(np.abs(np.diff(tr.values)))
        fc, _ = ts_models(tr.values, len(te))
        for m in MODELS:
            for j, (yy, v) in enumerate(te.items()):
                e = abs(fc[m][j] - v) / scale
                bt[m][j + 1].append(e); cm[m].append(e)
            for j, (yy, v) in enumerate(te.items()):
                errs[m][j + 1].append(v - fc[m][j])
    mase = {m: float(np.mean(cm[m])) for m in MODELS}
    per_c_mase[c] = mase
    best_cnt[min(BASE, key=lambda m: mase[m])] += 1
MASE = {m: [r(np.mean(bt[m][h]), 3) for h in range(1, H + 1)] for m in MODELS}
MASE_ALL = {m: r(np.mean([e for h in range(1, H + 1) for e in bt[m][h]]), 3) for m in MODELS}
CHOSEN = min(MODELS, key=lambda m: MASE_ALL[m])        # модель для прогнозу обирає бектест, а не ми
PI = {h: [float(np.quantile(errs[CHOSEN][h], q)) for q in (0.025, 0.1, 0.5, 0.9, 0.975)] for h in range(1, H + 1)}
print('Q2: MASE', MASE_ALL, 'обрана', CHOSEN, 'найкраща модель у країнах', best_cnt)

fc_rows = {}
for c in W_C + ['OECD']:
    s = np.log(wage[c].dropna())
    if s.index[-1] != 2025: continue
    fc, order = ts_models(s.values, H)
    e = fc[CHOSEN]
    fc_rows[c] = dict(mid=[r(math.exp(v), 0) for v in e],
                      lo80=[r(math.exp(e[h] + PI[h + 1][1]), 0) for h in range(H)], hi80=[r(math.exp(e[h] + PI[h + 1][3]), 0) for h in range(H)],
                      lo95=[r(math.exp(e[h] + PI[h + 1][0]), 0) for h in range(H)], hi95=[r(math.exp(e[h] + PI[h + 1][4]), 0) for h in range(H)],
                      order=order, **{m: [r(math.exp(v), 0) for v in fc[m]] for m in MODELS})
# Хто кого обжене до 2030 року за центральним прогнозом
cross = []
for a, b in itertools.permutations(W_C, 2):
    if a not in fc_rows or b not in fc_rows: continue
    if wage[a][2025] < wage[b][2025]:
        for h in range(H):
            if fc_rows[a]['mid'][h] > fc_rows[b]['mid'][h]:
                cross.append(dict(a=a, b=b, year=2026 + h, gap25=r(wage[b][2025] - wage[a][2025], 0))); break
growth = {c: r((wage[c][2025] / wage[c][2000] - 1) * 100, 1) for c in W_C if not np.isnan(wage[c].get(2000, np.nan)) and not np.isnan(wage[c].get(2025, np.nan))}
g22 = {c: r((wage[c][2022] / wage[c][2021] - 1) * 100, 2) for c in W_C if not np.isnan(wage[c].get(2021, np.nan)) and not np.isnan(wage[c].get(2022, np.nan))}
below21 = [c for c in W_C if not np.isnan(wage[c].get(2025, np.nan)) and not np.isnan(wage[c].get(2021, np.nan)) and wage[c][2025] < wage[c][2021]]
Q2 = dict(years=YEARS, wage={c: [r(wage[c].get(y), 0) for y in YEARS] for c in W_C + ['OECD']}, fc=fc_rows, mase=MASE, maseAll=MASE_ALL, bestCnt=best_cnt, chosen=CHOSEN,
          pi={str(h): [r(v, 4) for v in PI[h]] for h in PI}, cross=cross, growth=growth, g22=g22, below21=below21,
          nFall22=int(sum(1 for v in g22.values() if v < 0)), nC=len(W_C), btN=len(bt['ens'][1]))
print('Q2: падіння 2022 у', Q2['nFall22'], 'з', len(g22), '; нижче 2021 досі', len(below21), below21)
print('Q2: обгони', [(x['a'], x['b'], x['year']) for x in cross][:20])
top_g = sorted(growth.items(), key=lambda kv: -kv[1])
print('Q2: зростання з 2000', top_g[:5], top_g[-5:])

# ---------- Q3. Чи більше працюєш, то більше заробляєш (продуктивність, години, зарплати) ----------
pdb = rd('pdb_total')
def pdbm(measure, unit=None, pb=None):
    x = pdb[pdb.MEASURE == measure]
    if unit: x = x[x.UNIT_MEASURE == unit]
    if pb: x = x[x.PRICE_BASE == pb]
    return x.pivot_table(index='TIME_PERIOD', columns='REF_AREA', values='OBS_VALUE').reindex(YEARS)
prod = pdbm('GDPHRS', 'USD_PPP_H', 'LR')      # ВВП на годину праці, постійні ціни, ПКС
prodV = pdbm('GDPHRS', 'USD_PPP_H', 'V')      # те саме в поточних цінах (для порівняння рівнів у 2024-2025)
hours = pdbm('HRSAV')                         # години на одного зайнятого на рік
emp = pdbm('EMP'); pop = pdbm('POP')
emprate = emp / pop * 100                     # зайняті на 100 мешканців (усього населення)
panel = []
for c in OECD38:
    for y in YEARS:
        w_ = wage[c].get(y) if c in wage else np.nan
        row = dict(c=c, y=y, wage=w_, prod=prod[c].get(y) if c in prod else np.nan, hrs=hours[c].get(y) if c in hours else np.nan,
                   tw=H1[c].get(y) if c in H1 else np.nan, er=emprate[c].get(y) if c in emprate else np.nan)
        panel.append(row)
P3 = pd.DataFrame(panel).dropna()
P3['lw'] = np.log(P3.wage); P3['lp'] = np.log(P3['prod']); P3['lh'] = np.log(P3.hrs)
print('Q3: спостережень', len(P3), 'країн', P3.c.nunique(), 'роки', P3.y.min(), P3.y.max())

def ols_cluster(df, xcols, fe_year=True, fe_country=False):
    X = df[xcols].copy()
    if fe_year: X = X.join(pd.get_dummies(df.y, prefix='y', drop_first=True, dtype=float))
    if fe_country: X = X.join(pd.get_dummies(df.c, prefix='c', drop_first=True, dtype=float))
    X = sm.add_constant(X.astype(float))
    m = sm.OLS(df.lw.values, X).fit(cov_type='cluster', cov_kwds={'groups': pd.factorize(df.c)[0]})
    ci = m.conf_int()
    return dict(n=int(m.nobs), r2=r(m.rsquared, 4), r2w=None,
                coefs=[dict(v=v, b=r(m.params[v], 4), se=r(m.bse[v], 4), lo=r(ci.loc[v, 0], 4), hi=r(ci.loc[v, 1], 4), p=float(f'{m.pvalues[v]:.2e}')) for v in xcols]), m

XV = ['lp', 'lh', 'tw', 'er']
m_pool, mp = ols_cluster(P3, XV, fe_year=True)
m_fe, mf = ols_cluster(P3, XV, fe_year=True, fe_country=True)
# внутрішній R²: частка варіації всередині країн, яку пояснюють змінні (після вилучення середніх країни й року)
dm = P3[['lw'] + XV].groupby(P3.c).transform(lambda v: v - v.mean())
dm = dm - dm.groupby(P3.y).transform('mean')
m_fe['r2w'] = r(sm.OLS(dm.lw, dm[XV]).fit().rsquared, 4)
print('Q3: між країнами', [(c['v'], c['b'], c['p']) for c in m_pool['coefs']], m_pool['r2'])
print('Q3: всередині країн', [(c['v'], c['b'], c['p']) for c in m_fe['coefs']], m_fe['r2w'])

# Відносна важливість LMG: середній приріст R² за всіма порядками додавання змінних (рік як фіксований ефект завжди в моделі)
yfe = pd.get_dummies(P3.y, prefix='y', drop_first=True, dtype=float)
def r2_of(cols):
    X = sm.add_constant(pd.concat([P3[list(cols)], yfe], axis=1).astype(float))
    return sm.OLS(P3.lw.values, X).fit().rsquared
base_r2 = r2_of([])
lmg = {v: 0.0 for v in XV}
perms = list(itertools.permutations(XV))
cache = {}
for perm in perms:
    cur = []
    for v in perm:
        k0 = tuple(sorted(cur)); k1 = tuple(sorted(cur + [v]))
        if k0 not in cache: cache[k0] = r2_of(k0)
        if k1 not in cache: cache[k1] = r2_of(k1)
        lmg[v] += (cache[k1] - cache[k0]) / len(perms)
        cur.append(v)
print('Q3: LMG', {k: round(v, 3) for k, v in lmg.items()}, 'рік', round(base_r2, 3))

# Перехресний зріз 2024 року (найповніший): години, продуктивність, зарплата
yx = 2024
xs = pd.DataFrame({'hrs': hours.loc[yx], 'prod': prodV.loc[yx], 'wage': wage.loc[yx]}).reindex(OECD38).dropna()
r_hw = stats.pearsonr(xs.hrs, np.log(xs.wage)); r_hp = stats.pearsonr(xs.hrs, np.log(xs['prod']))
# всередині країн: кореляція змін годин і зарплати 2000-2024 (середня по країнах)
within = []
for c in OECD38:
    a = hours[c].loc[2000:2024] if c in hours else None
    b = wage[c].loc[2000:2024] if c in wage else None
    if a is None or b is None: continue
    d = pd.DataFrame({'h': a, 'w': np.log(b)}).dropna()
    if len(d) >= 15: within.append(stats.pearsonr(d.h, d.w)[0])
hrs_change = {c: r(hours[c][2024] - hours[c][2000], 0) for c in OECD38 if c in hours and not np.isnan(hours[c].get(2000, np.nan)) and not np.isnan(hours[c].get(2024, np.nan))}
print('Q3: r(години, ln зарплата) між країнами', r_hw, 'r(години, ln продуктивність)', r_hp, 'всередині медіана', np.median(within), len(within))

# Дерево рішень і випадковий ліс: зарплата (тис. $) з продуктивності, годин, клина і зайнятості; перехресна перевірка за країнами
FEAT = ['prod', 'hrs', 'tw', 'er']
Xf = P3[FEAT].values; yf = P3.wage.values / 1000; grp = P3.c.values
gkf = GroupKFold(n_splits=5)
cv = {'lin': [], 'tree': [], 'rf': []}
oof = {k: np.zeros(len(yf)) for k in cv}
for tr_i, te_i in gkf.split(Xf, yf, grp):
    for k, mdl in [('lin', LinearRegression()), ('tree', DecisionTreeRegressor(max_depth=3, min_samples_leaf=25, random_state=RNG % 2**31)),
                   ('rf', RandomForestRegressor(n_estimators=400, min_samples_leaf=5, random_state=RNG % 2**31, n_jobs=-1))]:
        mdl.fit(Xf[tr_i], yf[tr_i]); oof[k][te_i] = mdl.predict(Xf[te_i])
cv = {k: r(r2_score(yf, oof[k]), 3) for k in oof}
cv_mae = {k: r(np.mean(np.abs(yf - oof[k])), 2) for k in oof}
tree = DecisionTreeRegressor(max_depth=3, min_samples_leaf=25, random_state=RNG % 2**31).fit(Xf, yf)
def tree_json(t, feats, val_dec=1, cls=False):
    T_ = t.tree_; nodes = []
    for i in range(T_.node_count):
        leaf = T_.children_left[i] == -1
        v = T_.value[i][0]
        node = dict(i=i, n=int(T_.n_node_samples[i]), leaf=bool(leaf))
        if cls: node['p'] = r(v[1] / v.sum() if v.sum() else 0, 3)
        else: node['v'] = r(v[0], val_dec)
        if not leaf:
            node.update(f=feats[T_.feature[i]], t=r(T_.threshold[i], 2), l=int(T_.children_left[i]), r=int(T_.children_right[i]))
        nodes.append(node)
    return nodes
rf = RandomForestRegressor(n_estimators=400, min_samples_leaf=5, random_state=RNG % 2**31, n_jobs=-1).fit(Xf, yf)
# важливість перестановкою на відкладених країнах
imp = {f: [] for f in FEAT}
for tr_i, te_i in gkf.split(Xf, yf, grp):
    m_ = RandomForestRegressor(n_estimators=300, min_samples_leaf=5, random_state=RNG % 2**31, n_jobs=-1).fit(Xf[tr_i], yf[tr_i])
    pi_ = permutation_importance(m_, Xf[te_i], yf[te_i], n_repeats=20, random_state=RNG % 2**31, scoring='r2')
    for j, f in enumerate(FEAT): imp[f].append(pi_.importances_mean[j])
IMP = {f: dict(m=r(np.mean(v), 3), sd=r(np.std(v), 3)) for f, v in imp.items()}
# часткова залежність: як змінюється прогноз лісу при зміні однієї ознаки
PD = {}
for j, f in enumerate(FEAT):
    grid = np.quantile(Xf[:, j], np.linspace(0.03, 0.97, 25))
    vals = []
    for g in grid:
        Xg = Xf.copy(); Xg[:, j] = g
        vals.append(rf.predict(Xg).mean())
    PD[f] = dict(x=[r(g, 2) for g in grid], y=[r(v, 2) for v in vals])
latest_feat = {}
for c in OECD38:
    sub = P3[P3.c == c].sort_values('y')
    if not len(sub): continue
    row = sub.iloc[-1]; xrow = np.array([[row['prod'], row.hrs, row.tw, row.er]])
    latest_feat[c] = dict(y=int(row.y), prod=r(row['prod'], 1), hrs=r(row.hrs, 0), tw=r(row.tw, 1), er=r(row.er, 1), wage=r(row.wage / 1000, 1),
                          tree=r(tree.predict(xrow)[0], 1), rf=r(rf.predict(xrow)[0], 1))
print('Q3: CV R2', cv, 'MAE', cv_mae, 'важливість', IMP)
Q3 = dict(year=yx, pts=[dict(id=c, h=r(row.hrs, 0), p=r(row['prod'], 1), w=r(row.wage, 0)) for c, row in xs.iterrows()],
          rHW=r(r_hw[0], 3), pHW=float(f'{r_hw[1]:.2e}'), rHP=r(r_hp[0], 3), pHP=float(f'{r_hp[1]:.2e}'),
          withinMed=r(np.median(within), 3), withinNeg=int(sum(1 for v in within if v < 0)), withinN=len(within), hrsChange=hrs_change,
          pool=m_pool, fe=m_fe, lmg={k: r(v, 4) for k, v in lmg.items()}, r2year=r(base_r2, 4), nObs=len(P3), nC=int(P3.c.nunique()),
          y0=int(P3.y.min()), y1=int(P3.y.max()),
          cv=cv, cvMae=cv_mae, tree=tree_json(tree, FEAT, 1), imp=IMP, pd=PD, feat=latest_feat,
          series={c: dict(h=[r(hours[c].get(y), 0) for y in YEARS] if c in hours else None, p=[r(prod[c].get(y), 1) for y in YEARS] if c in prod else None) for c in OECD38})

# ---------- Q4. Де житло найменше по кишені (ціни на житло, доходи, оренда) ----------
hp = rd('house')
def hpm(m):
    return hp[hp.MEASURE == m].pivot_table(index='TIME_PERIOD', columns='REF_AREA', values='OBS_VALUE').reindex(YEARS)
HPI, RHP, PTI, PTIA, PRA = hpm('HPI'), hpm('RHP'), hpm('HPI_YDH'), hpm('HPI_YDH_AVG'), hpm('HPI_RPI_AVG')
H_C = [c for c in OECD38 if c in PTI and PTI[c].loc[2005:2025].notna().sum() >= 21]
print('Q4: країн з повним рядом ціна/дохід 2005-2025', len(H_C), [c for c in OECD38 if c not in H_C])
q4 = []
for c in OECD38:
    if c not in RHP: continue
    rh = RHP[c].dropna()
    if rh.empty: continue
    pk_y = int(rh.loc[:2025].idxmax()); last_y = int(rh.index.max())
    row = dict(id=c, last=last_y, pti=r(PTI[c].get(2025), 1) if c in PTI else None, ptia=r(PTIA[c].get(2025), 1) if c in PTIA else None,
               pra=r(PRA[c].get(2025), 1) if c in PRA else None,
               rhpPeak=pk_y, dd=r((rh[last_y] / rh[pk_y] - 1) * 100, 1),
               r07=r((rh[last_y] / rh[2007] - 1) * 100, 1) if 2007 in rh.index else None,
               g15=r((HPI[c][2025] / HPI[c][2015] - 1) * 100, 1) if c in HPI and not np.isnan(HPI[c].get(2025, np.nan)) and not np.isnan(HPI[c].get(2015, np.nan)) else None)
    # доходи на особу: індекс цін, поділений на індекс «ціна/дохід» (обидва 2015 = 100)
    if c in PTI and row['g15'] is not None and not np.isnan(PTI[c].get(2025, np.nan)):
        row['inc15'] = r((HPI[c][2025] / PTI[c][2025] - 1) * 100, 1)
    q4.append(row)
q4d = pd.DataFrame(q4).set_index('id')
# Кластеризація траєкторій «ціна/дохід» 2005-2025 (індекс 2015 = 100): k-середніх на стандартизованих траєкторіях
TR = np.array([PTI[c].loc[2005:2025].interpolate().values for c in H_C])
best_k, sil = None, {}
for k in range(2, 7):
    km = KMeans(n_clusters=k, n_init=50, random_state=RNG % 2**31).fit(TR)
    sil[k] = silhouette_score(TR, km.labels_)
KCH = 4 if sil.get(4, 0) >= max(sil.values()) - 0.05 else max(sil, key=sil.get)
km = KMeans(n_clusters=KCH, n_init=50, random_state=RNG % 2**31).fit(TR)
# порядок кластерів: за значенням центроїда у 2025 році (від найдоступнішого до найменш доступного)
order = np.argsort(km.cluster_centers_[:, -1])
remap = {int(o): i for i, o in enumerate(order)}
lab = {c: remap[int(l)] for c, l in zip(H_C, km.labels_)}
cent = [[r(v, 1) for v in km.cluster_centers_[o]] for o in order]
print('Q4: силует', {k: round(v, 3) for k, v in sil.items()}, 'k =', KCH)
for i in range(KCH):
    mem = [c for c in H_C if lab[c] == i]
    print('  кластер', i, mem, 'центр 2005/2015/2025', cent[i][0], cent[i][10], cent[i][-1], 'пік', 2005 + int(np.argmax(cent[i])))
print('Q4: найменш доступне до власної історії', q4d.ptia.dropna().sort_values().tail(6).to_dict())
print('Q4: реальні ціни нижчі за 2007', q4d.r07.dropna().sort_values().head(8).to_dict())
print('Q4: падіння від піку', q4d.dd.dropna().sort_values().head(8).to_dict(), q4d.rhpPeak.loc[q4d.dd.dropna().sort_values().head(8).index].to_dict())
print('Q4: ціни vs доходи з 2015', q4d[['g15', 'inc15']].dropna().assign(d=lambda x: x.g15 - x.inc15).sort_values('d').tail(6).to_dict('index'))
Q4 = dict(years=YEARS, rows=[dict(id=i, **{k: (None if isinstance(v, float) and math.isnan(v) else v) for k, v in row.items()}) for i, row in q4d.iterrows()],
          pti={c: [r(PTI[c].get(y), 1) for y in YEARS] for c in OECD38 if c in PTI and PTI[c].notna().sum() >= 10},
          rhp={c: [r(RHP[c].get(y), 1) for y in YEARS] for c in OECD38 if c in RHP and RHP[c].notna().sum() >= 10},
          clus=dict(k=KCH, sil={str(k): r(v, 3) for k, v in sil.items()}, lab=lab, cent=cent, y0=2005),
          oecdPtia=r(PTIA['OECD'].get(2025), 1) if 'OECD' in PTIA else None)

# ---------- Q5. Наскільки менше заробляють жінки (гендерний розрив у медіанних зарплатах) ----------
gg = rd('gendergap')
def ggm(a):
    return gg[gg.AGGREGATION_OPERATION == a].pivot_table(index='TIME_PERIOD', columns='REF_AREA', values='OBS_VALUE').reindex(YEARS)
GM, G1, G9 = ggm('MEDIAN'), ggm('D1'), ggm('D9')
q5 = []
for c in OECD38 + ['OECD']:
    if c not in GM: continue
    s = GM[c].dropna()
    if s.empty: continue
    ly = int(s.index.max()); row = dict(id=c, y=ly, gap=r(s[ly], 1))
    s05 = s.loc[2005:]
    if len(s05) >= 8:
        ts = stats.theilslopes(s05.values, s05.index.values)
        kt = stats.kendalltau(s05.index.values, s05.values)
        row.update(slope=r(ts[0], 3), slo=r(ts[2], 3), shi=r(ts[3], 3), ktau=r(kt[0], 3), kp=float(f'{kt[1]:.2e}'), y0=int(s05.index.min()), g0=r(s05.iloc[0], 1))
    d1 = G1[c].dropna() if c in G1 else pd.Series(dtype=float); d9 = G9[c].dropna() if c in G9 else pd.Series(dtype=float)
    yy = sorted(set(d1.index) & set(d9.index))
    if yy:
        y_ = yy[-1]; row.update(d1=r(d1[y_], 1), d9=r(d9[y_], 1), dy=int(y_))
    row['days'] = int(round(365 * row['gap'] / 100)) if row['gap'] > 0 else 0
    q5.append(row)
q5d = pd.DataFrame(q5).set_index('id')
cc = q5d.drop('OECD', errors='ignore').dropna(subset=['slope'])
# β-конвергенція: чи швидше скорочують розрив ті, де він був більшим
conv = stats.linregress(cc.g0, cc.slope)
ceiling = cc.dropna(subset=['d1', 'd9'])
n_ceil = int((ceiling.d9 > ceiling.d1).sum()); n_floor = int((ceiling.d9 < ceiling.d1).sum())
print('Q5: розрив останній', q5d.gap.sort_values().to_dict())
print('Q5: конвергенція нахил', conv.slope, 'p', conv.pvalue, 'R2', conv.rvalue**2, 'скорочується у', int((cc.slope < 0).sum()), 'з', len(cc))
print('Q5: скляна стеля', n_ceil, 'липка підлога', n_floor)
Q5 = dict(years=YEARS, rows=[dict(id=i, **{k: (None if isinstance(v, float) and math.isnan(v) else v) for k, v in row.items()}) for i, row in q5d.iterrows()],
          gm={c: [r(GM[c].get(y), 1) for y in YEARS] for c in OECD38 + ['OECD'] if c in GM and GM[c].notna().sum() >= 3},
          conv=dict(b=r(conv.slope, 4), a=r(conv.intercept, 4), p=float(f'{conv.pvalue:.2e}'), r2=r(conv.rvalue**2, 3), n=len(cc)),
          nShrink=int((cc.slope < 0).sum()), nTrend=len(cc), nCeil=n_ceil, nFloor=n_floor)

# =====================================================================================================
# ЧАСТИНА 2. УКРАЇНА І ЇЖА СВІТУ (OECD-FAO Agricultural Outlook 2026-2035)
# =====================================================================================================
AY = list(range(2000, 2036)); BASE_Y = 2025          # з 2026 року значення є прогнозом OECD-FAO
ao = rd('ao2026_main'); ao = pd.concat([ao, rd('ao2026_extra')])
ao = ao[['REF_AREA', 'COMMODITY', 'MEASURE', 'TIME_PERIOD', 'OBS_VALUE']]
AO = ao.pivot_table(index=['REF_AREA', 'COMMODITY', 'MEASURE'], columns='TIME_PERIOD', values='OBS_VALUE')
AGG = {'W', 'OECD', 'DPDC', 'DPGC', 'A2', 'A8', 'E', 'F', 'O', 'S'}
ENT = sorted(a for a in ao.REF_AREA.unique() if a not in AGG)      # 35 країн і ЄС як одне ціле
NAMES['EU'] = ('ЄС', 'EU')
COM = {'wheat': 'CPC_0111', 'maize': 'CPC_0112', 'barley': 'CPC_0114T0119', 'sun': 'CPC_0144', 'vegoil': 'CPC_216', 'meal': 'CPC_21920',
       'soy': 'CPC_0141', 'rice': 'CPC_0113'}
CEREALS = ['wheat', 'maize', 'barley', 'rice']


def ao_s(area, com, m, years=AY):
    k = (area, COM.get(com, com), m)
    if k not in AO.index: return np.full(len(years), np.nan)
    return AO.loc[k].reindex(years).values.astype(float)


print('Частина 2: суб’єктів', len(ENT), ENT)
# ---------- Q6. Скільки світу годує Україна ----------
share = {k: [r(100 * u / w, 2) if w else None for u, w in zip(ao_s('UKR', k, 'EX'), ao_s('W', k, 'EX'))] for k in COM if k != 'rice'}
ranks, exp_all = {}, {}
for k in ['wheat', 'maize', 'barley', 'sun', 'vegoil', 'meal', 'soy']:
    M = np.array([ao_s(e, k, 'EX') for e in ENT])
    exp_all[k] = {e: [r(v / 1000, 2) for v in M[i]] for i, e in enumerate(ENT)}          # млн т
    rk = []
    for j in range(len(AY)):
        col = np.nan_to_num(M[:, j], nan=-1)
        rk.append(int((col > col[ENT.index('UKR')]).sum()) + 1)
    ranks[k] = rk
# Еквівалент людей: експорт / середнє споживання на їжу на особу у світі (кг на рік)
people = {}
for k in ['wheat', 'vegoil']:
    ex = ao_s('UKR', k, 'EX'); pc = ao_s('W', k, 'FO_PC')
    people[k] = [r(e * 1e6 / p / 1e6, 1) if p else None for e, p in zip(ex, pc)]     # тис. т * 1e6 г... -> млн осіб
# перевірка одиниць: тис. т = 1e6 кг; кг / (кг на особу) = осіб; ділимо на 1e6 -> млн осіб
for k in people:
    people[k] = [r(e * 1e6 / p / 1e6, 1) if p else None for e, p in zip(ao_s('UKR', k, 'EX'), ao_s('W', k, 'FO_PC'))]
# Баланс України (діаграма Санкі): ресурси -> використання, 2021 і 2025
def balance(com, y):
    g = lambda m: float(np.nan_to_num(ao_s('UKR', com, m, [y])[0]))
    gp = lambda m: float(np.nan_to_num(ao_s('UKR', com, m, [y - 1])[0]))
    qp, im, st0, st1, ex = g('QP'), g('IM'), gp('ST'), g('ST'), g('EX')
    fo, fe, bf, ou, cr = g('FO'), g('FE'), g('BF'), g('OU'), g('CR')
    qc = g('QC')
    other = qc - fo - fe - bf - cr
    return dict(qp=r(qp / 1000, 2), im=r(im / 1000, 2), draw=r(max(0, st0 - st1) / 1000, 2), build=r(max(0, st1 - st0) / 1000, 2), ex=r(ex / 1000, 2),
                fo=r(fo / 1000, 2), fe=r(fe / 1000, 2), bf=r(bf / 1000, 2), cr=r(cr / 1000, 2), other=r(other / 1000, 2), qc=r(qc / 1000, 2),
                gap=r((qp + im + st0 - st1 - ex - qc) / 1000, 3))
sank = {com: {str(y): balance(com, y) for y in (2021, 2025)} for com in ['wheat', 'maize', 'sun']}
print('Q6: баланс пшениці 2025', sank['wheat']['2025'])
# Розрив урожайності з ЄС: скільки зібрала б Україна на тій самій площі з урожайністю ЄС
ygap = {}
for k in ['wheat', 'maize']:
    yu, ye, ah = ao_s('UKR', k, 'YLD'), ao_s('EU', k, 'YLD'), ao_s('UKR', k, 'AH')
    ygap[k] = dict(ua=[r(v, 2) for v in yu], eu=[r(v, 2) for v in ye], extra=[r(a_ * (e - u) / 1000, 2) for a_, e, u in zip(ah, ye, yu)])
# Концентрація світового експорту пшениці: частка п’яти найбільших і індекс Герфіндаля
conc = {}
for k in ['wheat', 'maize', 'vegoil', 'sun']:
    M = np.nan_to_num(np.array([ao_s(e, k, 'EX') for e in ENT])); Wd = ao_s('W', k, 'EX')
    S = M / Wd
    conc[k] = dict(cr5=[r(100 * np.sort(S[:, j])[-5:].sum(), 1) for j in range(len(AY))], hhi=[r(10000 * (S[:, j] ** 2).sum(), 0) for j in range(len(AY))])
yi = AY.index(BASE_Y)
print('Q6: частки 2021/2025', {k: (share[k][AY.index(2021)], share[k][yi]) for k in share}, 'місця 2025', {k: ranks[k][yi] for k in ranks})
print('Q6: людей (млн) пшениця 2021/2025', people['wheat'][AY.index(2021)], people['wheat'][yi], 'олія', people['vegoil'][AY.index(2021)], people['vegoil'][yi])
print('Q6: розрив урожайності 2025 (млн т)', ygap['wheat']['extra'][yi], ygap['maize']['extra'][yi])
Q6 = dict(years=AY, base=BASE_Y, ent=ENT, share=share, ranks=ranks, exp=exp_all, people=people, sank=sank, ygap=ygap, conc=conc,
          wex={k: [r(v / 1000, 2) for v in ao_s('W', k, 'EX')] for k in ['wheat', 'maize', 'barley', 'sun', 'vegoil', 'meal', 'soy']},
          uqp={k: [r(v / 1000, 2) for v in ao_s('UKR', k, 'QP')] for k in ['wheat', 'maize', 'barley', 'sun', 'vegoil', 'meal', 'soy']},
          uex={k: [r(v / 1000, 2) for v in ao_s('UKR', k, 'EX')] for k in ['wheat', 'maize', 'barley', 'sun', 'vegoil', 'meal', 'soy']},
          fopc={k: [r(v, 1) for v in ao_s('W', k, 'FO_PC')] for k in ['wheat', 'vegoil']})

# ---------- Q7. Що забрала війна в українського зерна ----------
Y7 = list(range(2000, 2026)); W0, W1 = 2022, 2025
K7 = ['wheat', 'maize', 'barley', 'sun']
qp7 = {k: ao_s('UKR', k, 'QP', Y7) / 1000 for k in K7}                  # млн т
ex7 = {k: ao_s('UKR', k, 'EX', Y7) / 1000 for k in K7}
qp7['total'] = sum(qp7[k] for k in K7); ex7['total'] = sum(ex7[k] for k in K7)
tr_end = Y7.index(2021)
cf = {}
rng = np.random.default_rng(RNG)
for k in K7 + ['total']:
    out = {}
    for nm, s_ in (('qp', qp7[k]), ('ex', ex7[k])):
        y = s_[:tr_end + 1]
        # 1) середнє за п’ять довоєнних років 2017-2021
        naive = float(np.mean(y[-5:]))
        # 2) демпфований тренд Холта (ETS AAdN) на 2000-2021 з 80% інтервалом із симуляції 4000 траєкторій
        m = ETSModel(y, error='add', trend='add', damped_trend=True).fit(disp=False, maxiter=4000)
        h = W1 - 2021
        sims = np.asarray(m.simulate(h, repetitions=4000, anchor='end', random_errors='bootstrap', rng=np.random.default_rng(RNG)))
        sims = np.maximum(sims, 0)
        mid = np.asarray(m.forecast(h))
        act = s_[tr_end + 1:]
        loss_paths = (sims - act[:, None]).sum(axis=0)
        out[nm] = dict(act=[r(v, 2) for v in s_], naive=r(naive, 2), ets=[r(v, 2) for v in mid],
                       lo=[r(v, 2) for v in np.quantile(sims, 0.1, axis=1)], hi=[r(v, 2) for v in np.quantile(sims, 0.9, axis=1)],
                       lossEts=r(float((mid - act).sum()), 1), lossLo=r(float(np.quantile(loss_paths, 0.1)), 1), lossHi=r(float(np.quantile(loss_paths, 0.9)), 1),
                       lossNaive=r(float((naive - act).sum()), 1))
    cf[k] = out
# 3) прогноз самої ОЕСР і ФАО, зроблений до повномасштабного вторгнення (випуск 2021-2030, липень 2021 року)
ED = {}
for ed in ['2021_2030', '2022_2031', '2023_2032', '2024_2033', '2025_2034']:
    d = rd(f'ao{ed}_hist')
    ED[ed] = d.pivot_table(index=['REF_AREA', 'COMMODITY', 'MEASURE'], columns='TIME_PERIOD', values='OBS_VALUE')
def ed_s(ed, area, com, m, years):
    k = (area, COM[com], m)
    src = ED[ed] if ed != '2026_2035' else AO
    if k not in src.index: return [None] * len(years)
    return [r(float(v) / 1000, 2) if not pd.isna(v) else None for v in src.loc[k].reindex(years).values]
for k in K7:
    for nm, m in (('qp', 'QP'), ('ex', 'EX')):
        pre = ed_s('2021_2030', 'UKR', k, m, list(range(W0, W1 + 1)))
        act = cf[k][nm]['act'][Y7.index(W0):]
        cf[k][nm]['oecd21'] = pre
        cf[k][nm]['lossOecd'] = r(sum(p - a_ for p, a_ in zip(pre, act)), 1) if None not in pre else None
for nm in ('qp', 'ex'):
    pre = [sum(cf[k][nm]['oecd21'][j] for k in K7) for j in range(W1 - W0 + 1)]
    cf['total'][nm]['oecd21'] = [r(v, 2) for v in pre]
    cf['total'][nm]['lossOecd'] = r(sum(p - a_ for p, a_ in zip(pre, cf['total'][nm]['act'][Y7.index(W0):])), 1)
print('Q7: втрати виробництва 2022-2025, млн т (ETS, інтервал, середнє 2017-2021, ОЕСР 2021):',
      {k: (cf[k]['qp']['lossEts'], cf[k]['qp']['lossLo'], cf[k]['qp']['lossHi'], cf[k]['qp']['lossNaive'], cf[k]['qp']['lossOecd']) for k in K7 + ['total']})
print('Q7: втрати експорту:', {k: (cf[k]['ex']['lossEts'], cf[k]['ex']['lossNaive'], cf[k]['ex']['lossOecd']) for k in K7 + ['total']})
# Пошук структурного зламу: кусково-лінійний тренд логарифма зерна (пшениця, кукурудза, ячмінь та інші) з F-статистикою Чоу
gr = np.log(qp7['wheat'] + qp7['maize'] + qp7['barley']); t = np.arange(len(Y7), dtype=float)
X0 = sm.add_constant(t); m0 = sm.OLS(gr, X0).fit()
brk = []
for tau in range(2004, 2024):
    D_ = (np.array(Y7) >= tau).astype(float)
    X1 = np.column_stack([np.ones_like(t), t, D_, D_ * (t - Y7.index(tau))])
    m1 = sm.OLS(gr, X1).fit()
    F = ((m0.ssr - m1.ssr) / 2) / (m1.ssr / (len(t) - 4))
    brk.append(dict(y=tau, F=r(F, 2), p=float(f'{stats.f.sf(F, 2, len(t) - 4):.2e}')))
bmax = max(brk, key=lambda b: b['F'])
print('Q7: злам', bmax, 'у 2022', [b for b in brk if b['y'] == 2022][0])
# Площі збирання: скільки посівів зникло
AH7 = {k: ao_s('UKR', k, 'AH', Y7) / 1000 for k in K7}       # млн га
ah_tot = sum(AH7[k] for k in K7)
ah_drop = r((ah_tot[Y7.index(2023)] / ah_tot[Y7.index(2021)] - 1) * 100, 1)
# «Спагеті» випусків: прогнози кожного випуску для українського експорту пшениці і кукурудзи проти факту
SPY = list(range(2015, 2036))
spag = {}
for k in ['wheat', 'maize']:
    spag[k] = {nm: {ed[:4]: ed_s(ed, 'UKR', k, m, SPY) for ed in list(ED) + ['2026_2035']} for nm, m in (('qp', 'QP'), ('ex', 'EX'))}
# Точність прогнозів: середня абсолютна похибка у відсотках (MAPE) кожного випуску на роках, що вже стали фактом
acc = {}
for area in ['UKR', 'W']:
    for k in ['wheat', 'maize']:
        for nm, m in (('qp', 'QP'), ('ex', 'EX')):
            act = dict(zip(SPY, ed_s('2026_2035', area, k, m, SPY)))
            row = {}
            for ed in ED:
                e0 = int(ed[:4])
                prd = dict(zip(SPY, ed_s(ed, area, k, m, SPY)))
                errs_ = [abs(prd[y] / act[y] - 1) * 100 for y in range(e0, 2026) if prd.get(y) and act.get(y)]
                row[ed[:4]] = r(np.mean(errs_), 1) if errs_ else None
            acc[f'{area}_{k}_{nm}'] = row
print('Q7: MAPE', acc)
Q7 = dict(years=Y7, w0=W0, w1=W1, cf=cf, brk=brk, bmax=bmax, ahDrop=ah_drop, ah={k: [r(v, 2) for v in AH7[k]] for k in K7},
          spag=spag, spy=SPY, acc=acc)

# ---------- Q8. Що рухає світову ціну зерна ----------
wp = rd('ao2026_wp')
WP = wp.pivot_table(index='COMMODITY', columns='TIME_PERIOD', values='OBS_VALUE')
K8 = ['wheat', 'maize', 'barley', 'rice', 'soy', 'sun', 'vegoil', 'meal']
price = {k: WP.loc[COM[k]].reindex(AY).values.astype(float) for k in K8}
oil = WP.loc['CPC_1201'].reindex(AY).values.astype(float); fert = WP.loc['CPC_346'].reindex(AY).values.astype(float)
# Запаси до споживання без Китаю: китайські державні запаси майже не виходять на світовий ринок (поширена практика аналітиків)
stuW = {k: ao_s('W', k, 'ST') / ao_s('W', k, 'QC') * 100 for k in K8}
stu = {k: (ao_s('W', k, 'ST') - np.nan_to_num(ao_s('CHN', k, 'ST'))) / (ao_s('W', k, 'QC') - np.nan_to_num(ao_s('CHN', k, 'QC'))) * 100 for k in K8}
bss = {k: (np.nan_to_num(ao_s('UKR', k, 'EX')) + np.nan_to_num(ao_s('RUS', k, 'EX')) + np.nan_to_num(ao_s('KAZ', k, 'EX'))) / ao_s('W', k, 'EX') * 100 for k in K8}
rows = []
for k in K8:
    for j, y in enumerate(AY):
        if y > BASE_Y: continue        # лише історія: прогнози OECD-FAO самі є результатом моделі
        rows.append(dict(k=k, y=y, lp=math.log(price[k][j]), ls=math.log(stu[k][j]), lsw=math.log(stuW[k][j]), lo=math.log(oil[j]), lf=math.log(fert[j]), b=bss[k][j]))
P8 = pd.DataFrame(rows).sort_values(['k', 'y'])
def ols8(df, xv, fe_year=False, y='lp'):
    X = df[xv].join(pd.get_dummies(df.k, prefix='k', drop_first=True, dtype=float))
    if fe_year: X = X.join(pd.get_dummies(df.y, prefix='y', drop_first=True, dtype=float))
    X = sm.add_constant(X.astype(float))
    m = sm.OLS(df[y].values, X).fit(cov_type='cluster', cov_kwds={'groups': pd.factorize(df.y)[0]})
    ci = m.conf_int()
    return dict(n=int(m.nobs), r2=r(m.rsquared, 4), coefs=[dict(v=v, b=r(m.params[v], 4), se=r(m.bse[v], 4), lo=r(ci.loc[v, 0], 4), hi=r(ci.loc[v, 1], 4),
                                                         p=float(f'{m.pvalues[v]:.2e}')) for v in xv]), m
m8, _ = ols8(P8, ['ls', 'lo', 'lf', 'b'])                       # рівні: довгострокові зв’язки
m8w, _ = ols8(P8, ['lsw', 'lo', 'lf', 'b'])                     # те саме із запасами всього світу (перевірка)
m8y, _ = ols8(P8, ['ls', 'b'], fe_year=True)                    # з ефектами років: лише те, що відрізняє культури в один рік
for c_ in ['lp', 'ls', 'lo', 'lf', 'b']:
    P8['d' + c_] = P8.groupby('k')[c_].diff()
P8d = P8.dropna(subset=['dlp', 'dls', 'dlo', 'dlf', 'db'])
m8d, _ = ols8(P8d, ['dls', 'dlo', 'dlf', 'db'], y='dlp')       # річні зміни: короткострокові реакції (на них стоїть симулятор)
for nm_, mm in (('рівні', m8), ('світ', m8w), ('роки', m8y), ('зміни', m8d)):
    print('Q8:', nm_, [(c['v'], c['b'], c['p']) for c in mm['coefs']], mm['r2'])
# Стрибки ціни: дерево рішень для Δln ціни > 0,15 (рік до року)
P8['lag'] = P8.groupby('k')['dlp'].shift(1)
D8 = P8.dropna(subset=['dlp', 'dls', 'dlo', 'dlf', 'db', 'lag']).copy()
D8['spike'] = (D8.dlp > 0.15).astype(int)
F8 = ['dls', 'dlo', 'dlf', 'db', 'lag']
Xs, ys_ = D8[F8].values, D8.spike.values
clf = DecisionTreeClassifier(max_depth=2, min_samples_leaf=8, class_weight='balanced', random_state=RNG % 2**31).fit(Xs, ys_)
# перевірка без підглядання: щоразу відкладаємо один рік цілком
pred = np.zeros(len(ys_))
for y in sorted(D8.y.unique()):
    te = (D8.y == y).values
    c2 = DecisionTreeClassifier(max_depth=2, min_samples_leaf=8, class_weight='balanced', random_state=RNG % 2**31).fit(Xs[~te], ys_[~te])
    pred[te] = c2.predict(Xs[te])
tp = int(((pred == 1) & (ys_ == 1)).sum()); fp = int(((pred == 1) & (ys_ == 0)).sum()); fn = int(((pred == 0) & (ys_ == 1)).sum()); tn = int(((pred == 0) & (ys_ == 0)).sum())
spike_years = D8[D8.spike == 1].groupby('y').k.apply(list).to_dict()
print('Q8: стрибків', int(ys_.sum()), 'з', len(ys_), 'роки', spike_years, 'відкладено: TP FP FN TN', tp, fp, fn, tn)
# Випадковий ліс для Δln ціни і важливість перестановкою (відкладаємо роки групами)
Xr = D8[F8].values; yr_ = D8.dlp.values; gy = D8.y.values
imp8 = {f: [] for f in F8}; oof8 = np.zeros(len(yr_))
for tr_i, te_i in GroupKFold(n_splits=5).split(Xr, yr_, gy):
    m_ = RandomForestRegressor(n_estimators=400, min_samples_leaf=4, random_state=RNG % 2**31, n_jobs=-1).fit(Xr[tr_i], yr_[tr_i])
    oof8[te_i] = m_.predict(Xr[te_i])
    pi_ = permutation_importance(m_, Xr[te_i], yr_[te_i], n_repeats=30, random_state=RNG % 2**31, scoring='r2')
    for j, f in enumerate(F8): imp8[f].append(pi_.importances_mean[j])
IMP8 = {f: dict(m=r(np.mean(v), 3), sd=r(np.std(v), 3)) for f, v in imp8.items()}
cv8 = r(r2_score(yr_, oof8), 3)
print('Q8: ліс R2 на відкладених роках', cv8, 'важливість', IMP8)
# Симулятор: Україна експортує на x% менше, решта світу не заміщує, різниця йде із запасів поза Китаєм.
# Δln ціни = b_s * Δln(запаси/споживання) + b_b * Δ(частка Чорноморського регіону), коефіцієнти з моделі річних змін.
b_s = next(c['b'] for c in m8d['coefs'] if c['v'] == 'dls'); b_b = next(c['b'] for c in m8d['coefs'] if c['v'] == 'db')
sim = {}
for k in ['wheat', 'maize', 'barley', 'sun', 'vegoil', 'meal']:
    j = AY.index(BASE_Y)
    stx = ao_s('W', k, 'ST')[j] - np.nan_to_num(ao_s('CHN', k, 'ST')[j]); qcx = ao_s('W', k, 'QC')[j] - np.nan_to_num(ao_s('CHN', k, 'QC')[j])
    sim[k] = dict(st=r(stx / 1000, 3), qc=r(qcx / 1000, 3), wex=r(ao_s('W', k, 'EX')[j] / 1000, 3),
                  uex=r(ao_s('UKR', k, 'EX')[j] / 1000, 3), p=r(price[k][j], 1), stu=r(stu[k][j], 2), bss=r(bss[k][j], 2))
def sim_pct(k, x):
    s_ = sim[k]; lost = s_['uex'] * x
    a1 = b_s * (math.log(max(1e-6, s_['st'] - lost) / s_['qc']) - math.log(s_['st'] / s_['qc']))
    a2 = b_b * (-100 * lost / s_['wex'])
    return r((math.exp(a1 + a2) - 1) * 100, 1), r((math.exp(a1) - 1) * 100, 1), r((math.exp(a2) - 1) * 100, 1)
for k in sim: sim[k]['full'] = sim_pct(k, 1.0)
print('Q8: симуляція без українського експорту (разом, канал запасів, канал частки):', {k: sim[k]['full'] for k in sim})
p22 = {k: r((price[k][AY.index(2022)] / price[k][AY.index(2021)] - 1) * 100, 1) for k in K8}
pk = {k: dict(y=int(AY[int(np.nanargmax(price[k][:AY.index(BASE_Y) + 1]))]), v=r(np.nanmax(price[k][:AY.index(BASE_Y) + 1]), 1)) for k in K8}
print('Q8: зміна ціни 2022', p22, 'піки', pk)
Q8 = dict(years=AY, base=BASE_Y, price={k: [r(v, 1) for v in price[k]] for k in K8}, oil=[r(v, 1) for v in oil], fert=[r(v, 1) for v in fert],
          stu={k: [r(v, 2) for v in stu[k]] for k in K8}, bss={k: [r(v, 2) for v in bss[k]] for k in K8},
          stuW={k: [r(v, 2) for v in stuW[k]] for k in K8}, p22=p22, peak=pk,
          model=m8, modelW=m8w, modelY=m8y, modelD=m8d, n=len(P8), tree=tree_json(clf, F8, cls=True), spikes=int(ys_.sum()), nObs=len(ys_), spikeYears={str(k): v for k, v in spike_years.items()},
          cm=dict(tp=tp, fp=fp, fn=fn, tn=tn), imp=IMP8, cv=cv8, sim=sim, bS=b_s, bB=b_b)

# ---------- Q9. Хто залежить від імпорту і хто нагодує світ у 2035 році ----------
EU27 = 'AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE'.split()
def cer(area, m, years=AY):
    return sum(np.nan_to_num(ao_s(area, k, m, years)) for k in CEREALS)
q9 = {}
for e in ENT:
    qp_, qc_, ex_, im_ = cer(e, 'QP'), cer(e, 'QC'), cer(e, 'EX'), cer(e, 'IM')
    q9[e] = dict(ssr=[r(100 * a_ / b_, 1) if b_ else None for a_, b_ in zip(qp_, qc_)], net=[r((a_ - b_) / 1000, 2) for a_, b_ in zip(ex_, im_)],
                 ex=[r(v / 1000, 2) for v in ex_], im=[r(v / 1000, 2) for v in im_], qp=[r(v / 1000, 2) for v in qp_], qc=[r(v / 1000, 2) for v in qc_])
j25, j35 = AY.index(2025), AY.index(2035)
wex35 = cer('W', 'EX')[j35]
top_exp35 = sorted(ENT, key=lambda e: -q9[e]['ex'][j35])[:8]
print('Q9: найбільші експортери зерна 2035', [(e, q9[e]['ex'][j35], r(100 * q9[e]['ex'][j35] * 1000 / wex35, 1)) for e in top_exp35])
net35 = sorted(ENT, key=lambda e: q9[e]['net'][j35])
print('Q9: найбільші чисті імпортери 2035', [(e, q9[e]['net'][j35], q9[e]['net'][j25], q9[e]['ssr'][j35]) for e in net35[:8]])
# Місця експортерів зерна в роки для діаграми «бамп»
BY = [2000, 2005, 2010, 2015, 2021, 2025, 2030, 2035]
bump = {}
for y in BY:
    j = AY.index(y)
    order_ = sorted(ENT, key=lambda e: -q9[e]['ex'][j])
    bump[str(y)] = {e: order_.index(e) + 1 for e in ENT}
# Профілі торгівлі: індекс торговельного балансу (EX - IM) / (EX + IM) за 8 продуктами, 2025 рік; k-середніх і головні компоненти
PK = ['wheat', 'maize', 'barley', 'rice', 'soy', 'sun', 'vegoil', 'meal']
TB = []
for e in ENT:
    row = []
    for k in PK:
        ex_, im_ = np.nan_to_num(ao_s(e, k, 'EX', [2025])[0]), np.nan_to_num(ao_s(e, k, 'IM', [2025])[0])
        row.append((ex_ - im_) / (ex_ + im_) if ex_ + im_ > 0 else 0.0)
    TB.append(row)
TB = np.array(TB)
sil9, labk, centk = {}, {}, {}
for k in range(2, 7):
    km = KMeans(n_clusters=k, n_init=100, random_state=RNG % 2**31).fit(TB)
    sil9[k] = silhouette_score(TB, km.labels_)
    if k <= 4:   # кластери впорядковано від найбільших чистих експортерів до найбільших імпортерів
        o_ = np.argsort(-km.cluster_centers_.mean(axis=1)); rm_ = {int(o): i for i, o in enumerate(o_)}
        labk[k] = {e: rm_[int(l)] for e, l in zip(ENT, km.labels_)}
        centk[k] = [[r(v, 3) for v in km.cluster_centers_[o]] for o in o_]
K9 = max(sil9, key=sil9.get)
lab9 = labk[K9]
pca9 = PCA(n_components=2, random_state=0).fit(TB)
pc9 = pca9.transform(TB)
if pc9[ENT.index('UKR'), 0] < 0: pc9[:, 0] *= -1; pca9.components_[0] *= -1
print('Q9: силует', {k: round(v, 3) for k, v in sil9.items()}, 'k =', K9, 'пояснена дисперсія', pca9.explained_variance_ratio_.round(3))
for k in (2, 3, 4):
    for i in range(k):
        print('  k', k, 'кластер', i, [e for e in ENT if labk[k][e] == i], 'центр', centk[k][i])
Q9 = dict(years=AY, base=BASE_Y, ent=ENT, eu=EU27, rows=q9, bump=bump, bumpY=BY, top35=top_exp35,
          wex=[r(v / 1000, 2) for v in cer('W', 'EX')], prof=dict(k=K9, sil={str(k): r(v, 3) for k, v in sil9.items()}, lab={str(k): v for k, v in labk.items()}, feat=PK,
          tb={e: [r(v, 3) for v in TB[i]] for i, e in enumerate(ENT)}, pc={e: [r(pc9[i, 0], 3), r(pc9[i, 1], 3)] for i, e in enumerate(ENT)},
          expl=[r(v, 3) for v in pca9.explained_variance_ratio_], load=[[r(v, 3) for v in row] for row in pca9.components_],
          cent={str(k): v for k, v in centk.items()}))

# =====================================================================================================
# ЕКСПОРТ
# =====================================================================================================
ids = set(OECD38) | set(ENT) | {'UKR'}
names = {c: list(NAMES[c]) for c in sorted(ids) if c in NAMES}
names['OECD'] = ['Середнє ОЕСР', 'OECD average']; names['OECD_REP'] = names['OECD']
missing = [c for c in ids if c not in names]
assert not missing, missing
out = dict(meta=dict(vintage='2026-12-25', base=BASE_Y, oecd=OECD38, europe=sorted(EUROPE), eu=EU27),
           names=names, q1=Q1, q2=Q2, q3=Q3, q4=Q4, q5=Q5, q6=Q6, q7=Q7, q8=Q8, q9=Q9)

def clean(o):
    if isinstance(o, dict): return {str(k): clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)): return [clean(v) for v in o]
    if isinstance(o, (np.integer,)): return int(o)
    if isinstance(o, (np.floating, float)):
        o = float(o)
        return None if math.isnan(o) or math.isinf(o) else o
    if isinstance(o, np.bool_): return bool(o)
    return o
js = ('// Згенеровано oecd-demo/analysis/analyze.py з даних OECD Data Explorer (знімок 25.12.2026, ліцензія CC BY 4.0).\n'
      '// Не редагувати вручну: числа в текстах демо беруться звідси.\n'
      'export const D = ' + json.dumps(clean(out), ensure_ascii=False, separators=(',', ':')) + ';\n')
Path(OUT).parent.mkdir(parents=True, exist_ok=True)
Path(OUT).write_text(js, encoding='utf8')
print('записано', OUT, len(js.encode()) // 1024, 'КБ')
