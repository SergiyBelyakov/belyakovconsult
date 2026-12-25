# Аналіз для демо «Допомога Україні: дослідження на відкритих даних OECD» (/cases/oecd-aid-ukraine/).
# Вхід: raw/ (вибірки OECD Data Explorer через SDMX API, див. fetch.py; точки Natural Earth, див. places.py).
# Вихід: oecd-aid-demo/src/model/data.js. Запуск: python3 oecd-aid-demo/analysis/analyze.py (numpy, pandas, scipy, scikit-learn),
# далі node shared/build-demo.mjs oecd-aid-ukraine. Числа в текстах демо, на /cases/ і в чернетці статті беруться
# з результату (вони друкуються наприкінці): після оновлення даних звіряти їх.
import json, math, sys
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats
from scipy.cluster.hierarchy import linkage, leaves_list, fcluster
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from names import NAMES
from purposes import PURPOSE

HERE = Path(__file__).resolve().parent
RAW = HERE / 'raw'
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / 'src' / 'model' / 'data.js'
Y0, Y1 = 2005, 2025                     # Україна в списку отримувачів ODA з 2005 року
YEARS = list(range(Y0, Y1 + 1))
WAR = [2022, 2023, 2024, 2025]
CL = json.loads((RAW / 'codelists.json').read_text(encoding='utf8'))
AREA = CL['CL_AREA_ORG']['codes']
SRC = json.loads((RAW / 'sources.json').read_text(encoding='utf8'))
CODES = ['DONOR', 'RECIPIENT', 'SECTOR', 'MEASURE', 'CHANNEL', 'MODALITY', 'FLOW_TYPE', 'PRICE_BASE', 'UNIT_MEASURE']


def load(name):
    df = pd.read_csv(RAW / f'{name}.csv.gz', dtype={c: str for c in CODES}, low_memory=False)
    return df[[c for c in CODES if c in df.columns] + ['TIME_PERIOD', 'OBS_VALUE']].dropna(subset=['OBS_VALUE'])


def piv(df, index, **flt):
    for k, v in flt.items():
        df = df[df[k].isin(v) if isinstance(v, (list, tuple, set)) else (df[k] == v)]
    return df.pivot_table(index=index, columns='TIME_PERIOD', values='OBS_VALUE', aggfunc='sum')


def row(p, key, years=YEARS, d=1):
    """Ряд за роками з таблиці (рядок key), None для відсутніх значень, округлений."""
    if key not in p.index:
        return [None] * len(years)
    s = p.loc[key]
    return [None if (y not in s.index or pd.isna(s[y])) else round(float(s[y]), d) for y in years]


def nz(a):
    return [0.0 if v is None else v for v in a]


def nm(code):
    if code in NAMES:
        return NAMES[code]
    n = AREA.get(code, {}).get('name', code)
    return (n, n)


# ---------- геометрія: проєкція Equal Earth, як у wb-demo/analysis/worldmap.py (той самий viewBox) ----------
def equal_earth(lon, lat):
    A1, A2, A3, A4 = 1.340264, -0.081106, 0.000893, 0.003796
    lam, phi = np.radians(lon), np.radians(lat)
    th = np.arcsin(np.sqrt(3) / 2 * np.sin(phi))
    x = 2 * np.sqrt(3) * lam * np.cos(th) / (3 * (9 * A4 * th**8 + 7 * A3 * th**6 + 3 * A2 * th**2 + A1))
    y = th * (A4 * th**8 + A3 * th**6 + A2 * th**2 + A1)
    return x, y


XMAX = equal_earth(np.array([180.0]), np.array([0.0]))[0][0]
SCALE = 1000.0 / (2 * XMAX)
TOP = equal_earth(np.array([0.0]), np.array([84.0]))[1][0]


def proj(lon, lat):
    x, y = equal_earth(np.array([lon]), np.array([lat]))
    return [round(float((x[0] + XMAX) * SCALE), 1), round(float((TOP - y[0]) * SCALE), 1)]


def haversine(a, b):
    (lo1, la1), (lo2, la2) = a, b
    p1, p2 = math.radians(la1), math.radians(la2)
    dl, dp = math.radians(lo2 - lo1), p2 - p1
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(math.sqrt(h))


places = pd.read_csv(RAW / 'places.csv').set_index('code')
KYIV = (places.loc['KYIV', 'lon'], places.loc['KYIV', 'lat'])
PT = lambda c: (places.loc[c, 'lon'], places.loc[c, 'lat'])

# ================= 1. Україна: ряди DAC2A =================
dac2a = load('dac2a_ukr')
Q = lambda m: piv(dac2a, 'DONOR', MEASURE=m, PRICE_BASE='Q')
V = lambda m: piv(dac2a, 'DONOR', MEASURE=m, PRICE_BASE='V')
q206, q240, q201, q204, q218, q216, q207, q106 = (Q(m) for m in ['206', '240', '201', '204', '218', '216', '207', '106'])
v206, v106, v286, v296 = V('206'), V('106'), V('286'), V('296')

ukr = {
    'total': row(q206, 'ALLD'), 'gross': row(q240, 'ALLD'), 'grants': row(q201, 'ALLD'), 'loans': row(q204, 'ALLD'),
    'loansNet': row(q218, 'ALLD'), 'hum': row(q216, 'ALLD'), 'tc': row(q207, 'ALLD'), 'cur': row(v206, 'ALLD'),
    'gni': row(v286, 'ALLD', d=2), 'pc': row(v296, 'ALLD'),
    'grossV': row(V('240'), 'ALLD'), 'grantsV': row(V('201'), 'ALLD'), 'loansV': row(V('204'), 'ALLD'), 'humV': row(V('216'), 'ALLD'), 'tcV': row(V('207'), 'ALLD'),
}

# групи донорів: інституції ЄС, США, інші країни DAC, інші багатосторонні, країни поза DAC
GROUPS = ['EUI', 'USA', 'DACO', 'MULO', 'NON']
grp = {
    'EUI': nz(row(q206, '4EU001')), 'USA': nz(row(q206, 'USA')),
    'DACO': [a - b for a, b in zip(nz(row(q206, 'DAC')), nz(row(q206, 'USA')))],
    'MULO': [a - b for a, b in zip(nz(row(q206, 'ALLM')), nz(row(q206, '4EU001')))],
    'NON': nz(row(q206, 'WXDAC')),
}
grpV = {
    'EUI': nz(row(v206, '4EU001')), 'USA': nz(row(v206, 'USA')),
    'DACO': [a - b for a, b in zip(nz(row(v206, 'DAC')), nz(row(v206, 'USA')))],
    'MULO': [a - b for a, b in zip(nz(row(v206, 'ALLM')), nz(row(v206, '4EU001')))],
    'NON': nz(row(v206, 'WXDAC')),
}
for t, y in enumerate(YEARS):
    s = sum(grp[g][t] for g in GROUPS)
    assert abs(s - (ukr['total'][t] or 0)) < 1.0 + 0.002 * abs(s), (y, s, ukr['total'][t])
grp = {g: [round(v, 1) for v in a] for g, a in grp.items()}
grpV = {g: [round(v, 1) for v in a] for g, a in grpV.items()}

# ================= 2. Україна серед отримувачів =================
wq, wv = load('dac2a_world_q'), load('dac2a_world_v')
SHAPES = set(pd.read_csv(RAW / 'places.csv').code)
W206 = piv(wq, 'RECIPIENT', MEASURE='206')
W250 = piv(wq, 'RECIPIENT', MEASURE='250')
W206v = piv(wv, 'RECIPIENT', MEASURE='206')
W296 = piv(wv, 'RECIPIENT', MEASURE='296')
W286 = piv(wv, 'RECIPIENT', MEASURE='286')
POP = (W206v / W296).where(W296 > 0)        # млн осіб: ODA у поточних цінах / ODA на особу
recips = sorted(c for c in W206.index if c in SHAPES and c not in ('ACP', 'LDC', 'EAC') and c in NAMES)
RY = list(range(2010, Y1 + 1))
share, rank = [], []
for y in YEARS:
    s = W206.loc[recips, y].dropna().sort_values(ascending=False)
    share.append(round(float(W206.loc['UKR', y] / W206.loc['DPGC', y] * 100), 2))
    rank.append(int(list(s.index).index('UKR') + 1))
ukr['share'], ukr['rank'] = share, rank
ukr['pcq'] = [round(float(W206.loc['UKR', y] / POP.loc['UKR', y]), 1) for y in YEARS]
ukr['pop'] = [round(float(POP.loc['UKR', y]), 2) for y in YEARS]
world_total = [round(float(W206.loc['DPGC', y]), 1) for y in YEARS]

recipients = []
for c in recips:
    tot = row(W206, c, RY)
    if not any(v for v in tot if v):
        continue
    recipients.append({'id': c, 'uk': NAMES[c][0], 'en': NAMES[c][1], 'v': tot, 'pc': row(W296, c, RY), 'gni': row(W286, c, RY, d=2)})
RIX = {r['id']: i for i, r in enumerate(recipients)}

# ================= 3. Сплески допомоги: як змінювалася допомога після різкого зростання =================
W250pc = (W250 / POP)
episodes = []
for c in recips:
    if c not in W250pc.index:
        continue
    s = W250pc.loc[c].dropna()
    s = s[(s.index >= 1990)]
    for t in s.index:
        if t < 1995:
            continue
        prev = s[(s.index < t) & (s.index >= t - 5)]
        if len(prev) < 3:
            continue
        base = prev.mean()
        nxt = s[(s.index > t) & (s.index <= t + 2)]
        if (base > 0 and s[t] >= 3 * base and s[t] >= 80 and POP.loc[c, t] >= 1.5 and W250.loc[c, t] >= 500
                and (len(nxt) == 0 or (nxt >= 2 * base).all())):
            episodes.append({'id': c, 'start': int(t), 'base': round(float(base), 1),
                             'pc': [round(float(s[y]), 1) if y in s.index else None for y in range(t - 5, min(Y1, t + 15) + 1)]})
            break
ep_hist = [e for e in episodes if e['start'] <= 2019]
for e in episodes:
    after = [(k, v) for k, v in enumerate(e['pc'][5:]) if v is not None]
    pk = max(after, key=lambda kv: kv[1])
    e['peakAt'], e['peak'] = pk[0], pk[1]
    later = [(k, v) for k, v in after if k > pk[0]]
    half = next((k for k, v in later if v < 0.5 * pk[1]), None)
    e['half'] = None if half is None else half - pk[0]     # років від піку до падіння нижче половини піку
    e['r10'] = None if len(e['pc']) <= 15 or e['pc'][15] is None else round(e['pc'][15] / pk[1], 3)   # 10 років після старту / пік
    e['uk'], e['en'] = NAMES[e['id']]
episodes.sort(key=lambda e: e['start'])
assert any(e['id'] == 'UKR' for e in episodes), 'Україна має бути серед епізодів сплеску'

# ================= 4. Донори =================
OECD_MEMBERS = ['AUS', 'AUT', 'BEL', 'CAN', 'CHE', 'CZE', 'DEU', 'DNK', 'ESP', 'EST', 'FIN', 'FRA', 'GBR', 'GRC', 'HUN', 'IRL', 'ISL',
                'ISR', 'ITA', 'JPN', 'KOR', 'LTU', 'LUX', 'LVA', 'NLD', 'NOR', 'NZL', 'POL', 'PRT', 'SVK', 'SVN', 'SWE', 'TUR', 'USA']
EU27 = {'AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LVA', 'LTU', 'LUX', 'MLT',
        'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE'}
AGG = {'ALLD', 'ALLM', 'DAC', 'DAC_EC', 'DACEU', 'DACEU_EC', 'G7', 'WXDAC', 'EU00', '1UN0', '9OTH0', '5RDB0'}
dac1 = load('dac1_donors')
GNI = piv(dac1, 'DONOR', MEASURE='1', FLOW_TYPE='1140', UNIT_MEASURE='USD', PRICE_BASE='V')
POPD = piv(dac1, 'DONOR', MEASURE='4', FLOW_TYPE='1140', UNIT_MEASURE='HB')
ODAALL = piv(dac1, 'DONOR', MEASURE='1010', FLOW_TYPE='1140', UNIT_MEASURE='USD', PRICE_BASE='V')
countries = sorted(c for c in q206.index if len(c) == 3 and c.isalpha() and c.isupper() and c not in AGG)
DY = YEARS
donors = []
for c in countries + ['4EU001', 'MULO']:
    if c == 'MULO':
        mul = lambda p: [None if (a is None and b is None) else round((a or 0) - (b or 0), 1) for a, b in zip(row(p, 'ALLM'), row(p, '4EU001'))]
        rec = {'id': 'MULO', 'kind': 'multi', 'q': mul(q206), 'g': mul(q201), 'l': mul(q204), 'h': mul(q216), 'v': mul(v206)}
    else:
        rec = {'id': c, 'kind': 'eu' if c == '4EU001' else 'country', 'q': row(q206, c), 'g': row(q201, c), 'l': row(q204, c),
               'h': row(q216, c), 'v': row(v206, c)}
    if c in countries:
        rec['imp'], rec['impv'] = row(q106, c), row(v106, c)
        rec['gniv'] = row(GNI, c, d=0)
        rec['pop'] = row(POPD, c, d=3)   # млн осіб (у DAC1 уже в мільйонах)
        rec['odaall'] = row(ODAALL, c, d=0)
        rec['oecd'] = c in OECD_MEMBERS
        rec['eu'] = c in EU27
        pt = PT(c)
        rec['xy'] = proj(*pt)
        rec['dist'] = round(haversine(pt, KYIV))
    elif c == '4EU001':
        rec['xy'] = proj(*PT('BRUSSELS'))
        rec['dist'] = round(haversine(PT('BRUSSELS'), KYIV))
    nmc = ('Інші багатосторонні організації', 'Other multilateral organisations') if c == 'MULO' else nm(c)
    rec['uk'], rec['en'] = nmc
    if sum(abs(v or 0) for v in rec['q']) < 0.05:
        continue
    donors.append(rec)
DIX = {d['id']: i for i, d in enumerate(donors)}
KYIV_XY = proj(*KYIV)


def in_shape(pt, code):
    """Точка (у координатах карти) лежить у контурі країни з wb-demo/src/model/world.js (та сама проєкція)."""
    txt = (HERE.parents[1] / 'wb-demo' / 'src' / 'model' / 'world.js').read_text(encoding='utf8')
    d = json.loads(txt[txt.index('shapes:') + 7:txt.rindex('}')])
    path = next(s['d'] for s in d if s['id'] == code)
    hit = False
    for part in path.split('Z')[:-1]:
        r = np.array([[float(v) for v in q.split()] for q in part[1:].split('L')])
        c = False
        for (x1, y1), (x2, y2) in zip(r, np.roll(r, -1, 0)):
            if (y1 > pt[1]) != (y2 > pt[1]) and pt[0] < (x2 - x1) * (pt[1] - y1) / (y2 - y1) + x1:
                c = not c
        hit = hit or c
    return hit


assert in_shape(KYIV_XY, 'UKR'), ('Київ поза контуром України на карті', KYIV_XY)
assert in_shape(proj(*PT('USA')), 'USA') and in_shape(proj(*PT('DEU')), 'DEU'), 'проєкція точок не збігається з картою'

# концентрація донорів: індекс Герфіндаля-Гіршмана й частка трьох найбільших (брутто-виплати, окремі донори)
indiv = [c for c in q240.index if (c in countries or c == '4EU001' or (c[:1] in '159' and c not in AGG and not c.startswith('9PRIV') and not c.startswith('9PLG')))]
conc = {'hhi': [], 'top3': [], 'n': []}
for y in YEARS:
    s = q240.loc[indiv, y].dropna().clip(lower=0)
    s = s[s > 0]
    sh = s / s.sum()
    conc['hhi'].append(round(float((sh ** 2).sum() * 10000)))
    conc['top3'].append(round(float(sh.sort_values(ascending=False).head(3).sum() * 100), 1))
    conc['n'].append(int((s >= 1).sum()))
cum = q240.loc[indiv, WAR].clip(lower=0).sum(axis=1)
cum = cum[cum > 0].sort_values()
lx = np.concatenate([[0], np.arange(1, len(cum) + 1) / len(cum)])
ly = np.concatenate([[0], np.cumsum(cum.values) / cum.sum()])
gini = float(1 - np.sum((lx[1:] - lx[:-1]) * (ly[1:] + ly[:-1])))
conc['lorenz'] = [[round(float(a), 4), round(float(b), 4)] for a, b in zip(lx, ly)]
conc['gini'] = round(gini, 3)
conc['nCum'] = int(len(cum))
conc['top1Cum'] = [cum.index[-1], round(float(cum.iloc[-1] / cum.sum() * 100), 1)]

# зусилля країн-донорів і регресія: частка ВНД у 2022-2025 (двосторонні + імпутовані багатосторонні)
eff = []
for c in OECD_MEMBERS:
    d = donors[DIX[c]] if c in DIX else None
    if d is None:
        continue
    idx = [YEARS.index(y) for y in WAR]
    bil = sum(nz([d['v'][k] for k in idx])); imp = sum(nz([d['impv'][k] for k in idx]))
    gni = sum(nz([d['gniv'][k] for k in idx])); pop = np.mean([d['pop'][k] for k in idx if d['pop'][k]])
    if gni <= 0 or bil + imp <= 0:
        continue
    eff.append({'id': c, 'bil': bil / gni * 100, 'tot': (bil + imp) / gni * 100, 'pc': (bil + imp) / 4 / pop,
                'dist': d['dist'], 'gnipc': gni / 4 / pop, 'eu': int(d['eu'])})   # ВНД на особу, $
E = pd.DataFrame(eff).set_index('id')
E['ly'] = np.log(E.tot); E['ld'] = np.log(E.dist); E['lg'] = np.log(E.gnipc)


def ols_hc3(y, X):
    n, k = X.shape
    XtX = np.linalg.inv(X.T @ X)
    b = XtX @ X.T @ y
    e = y - X @ b
    h = np.einsum('ij,jk,ik->i', X, XtX, X)
    cov = XtX @ (X.T * (e / (1 - h)) ** 2) @ X @ XtX
    se = np.sqrt(np.diag(cov))
    t = b / se
    p = 2 * stats.t.sf(np.abs(t), n - k)
    r2 = 1 - (e @ e) / ((y - y.mean()) @ (y - y.mean()))
    return b, se, p, r2, 1 - (1 - r2) * (n - 1) / (n - k), e, X @ b


Xr = np.column_stack([np.ones(len(E)), E.ld, E.lg, E.eu])
b, se, p, r2, adj, res, fit = ols_hc3(E.ly.values, Xr)
X1 = np.column_stack([np.ones(len(E)), E.ld])
b1, se1, p1, r21, _, _, _ = ols_hc3(E.ly.values, X1)
rho, prho = stats.spearmanr(E.dist, E.tot)
reg = {
    'n': int(len(E)), 'r2': round(float(r2), 3), 'adj': round(float(adj), 3), 'r2d': round(float(r21), 3),
    'coefs': [{'v': v, 'b': round(float(bb), 4), 'se': round(float(ss), 4), 'p': round(float(pp), 4)} for v, bb, ss, pp in zip(['_c', 'ld', 'lg', 'eu'], b, se, p)],
    'd1': {'b': round(float(b1[1]), 4), 'se': round(float(se1[1]), 4), 'p': round(float(p1[1]), 4)},
    'rho': round(float(rho), 3), 'prho': round(float(prho), 4),
    'rows': [{'i': DIX[c], 'tot': round(float(E.loc[c, 'tot']), 4), 'bil': round(float(E.loc[c, 'bil']), 4), 'pc': round(float(E.loc[c, 'pc']), 1),
              'fit': round(float(math.exp(fit[k])), 4), 'res': round(float(res[k]), 3), 'gnipc': round(float(E.loc[c, 'gnipc'])), 'eu': int(E.loc[c, 'eu'])}
             for k, c in enumerate(E.index)],
    'medLg': round(float(np.median(E.lg)), 4),
}

# ================= 5. CRS: сектори, типи допомоги, зобов'язання =================
crs = load('crs_ukr_sector')
SG = [  # група, назва uk/en, коди трьох перших цифр цільового призначення
    ('gbs', 'Загальна бюджетна підтримка', 'General budget support', ['510']),
    ('gov', 'Держуправління і громадянське суспільство', 'Government and civil society', ['151']),
    ('peace', 'Безпека, мир і розмінування', 'Peace, security and demining', ['152']),
    ('hum', 'Гуманітарна допомога', 'Humanitarian aid', ['720', '730', '740']),
    ('energy', 'Енергетика', 'Energy', ['231', '232', '233', '234', '235', '236']),
    ('transport', 'Транспорт і зв’язок', 'Transport and communications', ['210', '220']),
    ('econ', 'Фінанси, бізнес і виробництво', 'Finance, business and production', ['240', '250', '311', '312', '313', '321', '322', '323', '331', '332']),
    ('edu', 'Освіта', 'Education', ['111', '112', '113', '114']),
    ('health', 'Охорона здоров’я', 'Health', ['121', '122', '123', '130']),
    ('social', 'Соціальний захист і житло', 'Social protection and housing', ['160']),
    ('water', 'Вода й санітарія', 'Water and sanitation', ['140']),
    ('multi', 'Довкілля, громади й багатогалузеве', 'Environment, communities and multisector', ['410', '430']),
    ('other', 'Інше й не розподілено', 'Other and unallocated', ['520', '530', '600', '910', '930', '998']),
]
G_OF = {p: g for g, _, _, ps in SG for p in ps}
c5 = crs[(crs.SECTOR.str.len() == 5) & crs.SECTOR.str.isdigit()].copy()
c5['G'] = c5.SECTOR.str[:3].map(G_OF)
assert c5.G.notna().all(), sorted(set(c5[c5.G.isna()].SECTOR))
SY = list(range(2010, Y1 + 1))
all100 = c5[(c5.DONOR == 'ALLD') & (c5.MEASURE == '100')]
tot1000 = piv(crs, 'DONOR', SECTOR='1000', MEASURE='100')
for y in SY:
    s5 = all100[all100.TIME_PERIOD == y].OBS_VALUE.sum()
    assert abs(s5 - tot1000.loc['ALLD', y]) < 0.01 * tot1000.loc['ALLD', y] + 1, (y, s5, tot1000.loc['ALLD', y])
sec_year = all100.pivot_table(index='G', columns='TIME_PERIOD', values='OBS_VALUE', aggfunc='sum')
sectors = {'years': SY, 'groups': [{'id': g, 'uk': u, 'en': e, 'v': row(sec_year, g, SY)} for g, u, e, _ in SG],
           'total': row(tot1000, 'ALLD', SY)}
gl = c5[(c5.DONOR == 'ALLD') & c5.MEASURE.isin(['11', '13'])].pivot_table(index=['G', 'MEASURE'], columns='TIME_PERIOD', values='OBS_VALUE', aggfunc='sum')
for gobj in sectors['groups']:
    gobj['loan'] = [None if (gobj['id'], '13') not in gl.index or pd.isna(gl.loc[(gobj['id'], '13'), y]) else round(float(gl.loc[(gobj['id'], '13'), y]), 1) for y in SY]

# дерево для treemap: періоди × групи × цільові призначення (до 6 найбільших, решта «інше»)
PERIODS = [('2021', [2021]), ('2022', [2022]), ('2023', [2023]), ('2024', [2024]), ('2025', [2025]), ('2022-2025', WAR)]
tree = {}
need_purp = set()
for key, ys in PERIODS:
    sub = all100[all100.TIME_PERIOD.isin(ys)].groupby(['G', 'SECTOR']).OBS_VALUE.sum()
    out = []
    for g, *_ in SG:
        if g not in sub.index.get_level_values(0):
            continue
        s = sub.loc[g].sort_values(ascending=False)
        s = s[s > 0]
        top = s.head(6)
        items = [[k, round(float(v), 1)] for k, v in top.items()]
        rest = float(s.iloc[6:].sum())
        if rest > 0:
            items.append(['_', round(rest, 1)])
        need_purp |= set(top.index)
        out.append({'g': g, 'items': items})
    tree[key] = out
missing = sorted(p for p in need_purp if p not in PURPOSE)
assert not missing, 'немає назв цільових призначень: ' + ', '.join(f"{m} {CL['CL_DAC_SECTOR']['codes'].get(m, {}).get('name')}" for m in missing)
purposes = {p: PURPOSE[p] for p in sorted(need_purp)}

# окремі призначення, корисні для громад і бізнесу: ряди 2014-2025
FOCUS = ['15112', '43030', '14020', '23630', '23620', '16030', '15250', '32130', '24030', '73010', '15111', '11120']
pur_year = all100.pivot_table(index='SECTOR', columns='TIME_PERIOD', values='OBS_VALUE', aggfunc='sum')
focus = [{'code': p, 'v': row(pur_year, p, SY)} for p in FOCUS]
for p in FOCUS:
    purposes.setdefault(p, PURPOSE[p])

# донори × сектори 2022-2025: частки й кластеризація (відстань Геллінгера, метод Варда)
c5w = c5[(c5.MEASURE == '100') & c5.TIME_PERIOD.isin(WAR)]
by_d = c5w.groupby(['DONOR', 'G']).OBS_VALUE.sum().unstack(fill_value=0).clip(lower=0)
cand = [d for d in by_d.index if d in countries or d == '4EU001']
topd = by_d.loc[cand].sum(axis=1).sort_values(ascending=False).head(22).index.tolist()
M = by_d.loc[topd, [g for g, *_ in SG]]
Msh = M.div(M.sum(axis=1), axis=0)
Hd = np.sqrt(Msh.values)
Z = linkage(Hd, method='ward')
order = leaves_list(Z).tolist()
KD = 6
lab = fcluster(Z, KD, criterion='maxclust') - 1
# впорядкувати кластери за порядком листків
seen = []
for o in order:
    if lab[o] not in seen:
        seen.append(lab[o])
remap = {c: k for k, c in enumerate(seen)}
dclus = [remap[l] for l in lab]
dsec = {'donors': [DIX[d] for d in topd], 'order': order, 'share': np.round(Msh.values, 4).tolist(),
        'total': [round(float(v), 1) for v in M.sum(axis=1)], 'cl': dclus, 'k': KD,
        'cz': [[round(float(Msh.values[[i for i in range(len(topd)) if dclus[i] == k]][:, j].mean()), 4) for j in range(len(SG))] for k in range(KD)]}

# типи допомоги (CRS): бюджетна підтримка, проєкти, внески у фонди, експерти, стипендії, інше; гранти й позики
mod = load('crs_ukr_modality')
# верхній рівень класифікації типів допомоги (нижчі рівні B031..B033 з'явилися лише з 2019 року)
MG = [('A', ['A']), ('C', ['C']), ('B', ['B']), ('D', ['D']), ('E', ['E']), ('X', ['F', 'G', 'H', 'J', '0'])]
M_OF = {m: g for g, ms in MG for m in ms}
leaf = mod[mod.MODALITY.isin(M_OF)].copy()
leaf['MG'] = leaf.MODALITY.map(M_OF)
modal = {'years': SY, 'ids': [g for g, _ in MG]}
for meas, key in (('100', 'v'), ('11', 'g'), ('13', 'l')):
    pt = leaf[(leaf.DONOR == 'ALLD') & (leaf.MEASURE == meas)].pivot_table(index='MG', columns='TIME_PERIOD', values='OBS_VALUE', aggfunc='sum')
    modal[key] = [row(pt, g, SY) for g, _ in MG]
for t, y in enumerate(SY):
    s = sum((modal['v'][k][t] or 0) for k in range(len(MG)))
    assert abs(s - tot1000.loc['ALLD', y]) < 0.01 * tot1000.loc['ALLD', y] + 1, (y, s)


def grp_crs(df, meas, ys):
    """Сума CRS за групами донорів і групами типів допомоги."""
    d = df[(df.MEASURE == meas) & df.TIME_PERIOD.isin(ys)].groupby(['DONOR', 'MG']).OBS_VALUE.sum().unstack(fill_value=0)
    get = lambda c: d.loc[c] if c in d.index else pd.Series(0, index=d.columns)
    return {'EUI': get('4EU001'), 'USA': get('USA'), 'DACO': get('DAC') - get('USA'), 'MULO': get('ALLM') - get('4EU001'), 'NON': get('WXDAC')}


sankey = {}
for key, ys in [('2022-2025', WAR)] + [(str(y), [y]) for y in WAR] + [('2021', [2021])]:
    G11, G13 = grp_crs(leaf, '11', ys), grp_crs(leaf, '13', ys)
    links = []
    for g in GROUPS:
        for m, _ in MG:
            mm = m if m in ('A', 'C', 'B') else 'O'
            for inst, src in (('g', G11), ('l', G13)):
                v = float(src[g].get(m, 0)) if m in src[g].index else 0.0
                if v > 0.05:
                    links.append([g, mm, inst, round(v, 1)])
    agg = {}
    for g, mm, inst, v in links:
        agg[(g, mm, inst)] = round(agg.get((g, mm, inst), 0) + v, 1)
    sankey[key] = [[g, mm, inst, v] for (g, mm, inst), v in agg.items()]

# зобов'язання й виплати (CRS)
com = load('crs_ukr_commit')
cpt = com[com.DONOR.isin(['ALLD', '4EU001', 'USA', 'DAC', 'ALLM', 'WXDAC'])].pivot_table(index=['DONOR', 'FLOW_TYPE'], columns='TIME_PERIOD', values='OBS_VALUE', aggfunc='sum')
crow = lambda dn, ft: [None if (dn, ft) not in cpt.index or pd.isna(cpt.loc[(dn, ft), y]) else round(float(cpt.loc[(dn, ft), y]), 1) for y in YEARS]
commit = {'c': crow('ALLD', 'C'), 'd': crow('ALLD', 'D'),
          'grp': {g: {'c': None, 'd': None} for g in GROUPS}}
for g, (a, bsub) in {'EUI': ('4EU001', None), 'USA': ('USA', None), 'DACO': ('DAC', 'USA'), 'MULO': ('ALLM', '4EU001'), 'NON': ('WXDAC', None)}.items():
    for ft in ('C', 'D'):
        A, B_ = nz(crow(a, ft)), nz(crow(bsub, ft)) if bsub else [0] * len(YEARS)
        commit['grp'][g][ft.lower()] = [round(x - y, 1) for x, y in zip(A, B_)]

# канали: яка частка ODA без розкритого каналу (для розділу про якість даних)
chn = load('crs_ukr_channel')
chp = chn[chn.DONOR == 'ALLD'].pivot_table(index='CHANNEL', columns='TIME_PERIOD', values='OBS_VALUE', aggfunc='sum')
chan_other = {str(y): round(float((chp.loc['90000', y] + chp.loc['0', y]) / chp.loc['_T', y] * 100), 1) for y in WAR}
chan_who = sorted(chn[(chn.TIME_PERIOD == 2025) & (chn.CHANNEL == '90000') & chn.DONOR.isin(countries)].groupby('DONOR').OBS_VALUE.sum().sort_values(ascending=False).head(4).index.tolist())

# профіль донора: сектори й типи допомоги за 2022-2025 і роки
dprof = {}
by_dy = c5[(c5.MEASURE == '100')].groupby(['DONOR', 'G', 'TIME_PERIOD']).OBS_VALUE.sum()
for d in donors:
    cid = d['id']
    if cid == 'MULO':
        continue
    if cid not in by_d.index:
        continue
    sec = by_d.loc[cid].reindex([g for g, *_ in SG]).fillna(0)
    md = leaf[(leaf.DONOR == cid) & (leaf.MEASURE == '100') & leaf.TIME_PERIOD.isin(WAR)].groupby('MG').OBS_VALUE.sum().reindex([g for g, _ in MG]).fillna(0)
    dprof[DIX[cid]] = {'sec': [round(float(v), 1) for v in sec.values], 'mod': [round(float(v), 1) for v in md.values]}
allsec = by_d.loc[[c for c in by_d.index if c in ('ALLD',)]] if 'ALLD' in by_d.index else None
all_sec = c5w[c5w.DONOR == 'ALLD'].groupby('G').OBS_VALUE.sum().reindex([g for g, *_ in SG]).fillna(0)
all_mod = leaf[(leaf.DONOR == 'ALLD') & (leaf.MEASURE == '100') & leaf.TIME_PERIOD.isin(WAR)].groupby('MG').OBS_VALUE.sum().reindex([g for g, _ in MG]).fillna(0)

# ================= 6. Профілі отримувачів 2022-2025 і кластери =================
ws, wm = load('crs_world_sector'), load('crs_world_modality')
ws = ws[ws.RECIPIENT.isin(RIX)]
wm = wm[wm.RECIPIENT.isin(RIX)]
g100 = ws[ws.MEASURE == '100'].groupby(['RECIPIENT', 'SECTOR']).OBS_VALUE.sum().unstack(fill_value=0)
tot = g100['1000']
gsh = g100.div(tot, axis=0)
cols = lambda L: gsh[[c for c in L if c in gsh.columns]].sum(axis=1)
loans = ws[(ws.MEASURE == '13') & (ws.SECTOR == '1000')].groupby('RECIPIENT').OBS_VALUE.sum().reindex(tot.index).fillna(0) / tot
mm = wm.groupby(['RECIPIENT', 'MODALITY']).OBS_VALUE.sum().unstack(fill_value=0)
msh = mm.div(mm.sum(axis=1), axis=0)
FEAT = ['budget', 'project', 'pooled', 'hum', 'social', 'infra', 'prod', 'loan']
prof = pd.DataFrame({'budget': msh.get('A', 0), 'project': msh.get('C', 0), 'pooled': msh.get('B', 0), 'hum': cols(['700']),
                     'social': cols(['110', '120', '130', '140', '150', '160']), 'infra': cols(['210', '220', '230', '240', '250']),
                     'prod': cols(['310', '320', '330']), 'loan': loans}).fillna(0)
prof['tot'] = tot
P = prof[prof.tot >= 2000].copy()          # отримувачі з виплатами від 2 млрд $ за чотири роки
Zs = (P[FEAT] - P[FEAT].mean()) / P[FEAT].std(ddof=0)
sil = {}
for k in range(2, 8):
    km = KMeans(n_clusters=k, n_init=100, random_state=7).fit(Zs.values)
    sil[k] = round(float(silhouette_score(Zs.values, km.labels_)), 3)
KR = 4
km = KMeans(n_clusters=KR, n_init=200, random_state=7).fit(Zs.values)
labels = km.labels_
# кластери впорядковані за часткою бюджетної підтримки (спадання), щоб назви були стабільні
cent = pd.DataFrame(km.cluster_centers_, columns=FEAT)
rank_c = cent.sort_values('budget', ascending=False).index.tolist()
remap = {c: k for k, c in enumerate(rank_c)}
labels = np.array([remap[l] for l in labels])
U, Sv, Vt = np.linalg.svd(Zs.values - Zs.values.mean(axis=0), full_matrices=False)
pcs = U[:, :2] * Sv[:2]
if pcs[list(P.index).index('UKR'), 0] < 0:
    pcs[:, 0] *= -1; Vt[0] *= -1
evr = (Sv ** 2 / (Sv ** 2).sum())[:2]
zu = Zs.loc['UKR'].values
dist_u = np.sqrt(((Zs.values - zu) ** 2).sum(axis=1))
nn = [P.index[i] for i in np.argsort(dist_u)[1:6]]
rprof = {
    'feat': FEAT, 'ids': [RIX[c] for c in P.index], 'x': np.round(P[FEAT].values, 4).tolist(), 'tot': [round(float(v)) for v in P.tot],
    'cl': labels.tolist(), 'k': KR, 'sil': sil, 'pc': np.round(pcs, 3).tolist(), 'evr': [round(float(v), 3) for v in evr],
    'load': np.round(Vt[:2].T, 3).tolist(), 'nn': [RIX[c] for c in nn],
    'cm': [[round(float(P[FEAT].values[labels == k][:, j].mean()), 4) for j in range(len(FEAT))] for k in range(KR)],
    'cn': [int((labels == k).sum()) for k in range(KR)],
}

# ================= 7. Описова статистика рядів України =================
def period_stats(a, b):
    ys = [y for y in YEARS if a <= y <= b]
    v = np.array([ukr['total'][YEARS.index(y)] for y in ys], float)
    g = np.array([ukr['grants'][YEARS.index(y)] for y in ys], float); gr = np.array([ukr['gross'][YEARS.index(y)] for y in ys], float)
    h = np.array([ukr['hum'][YEARS.index(y)] or 0 for y in ys], float)
    cagr = (v[-1] / v[0]) ** (1 / (len(v) - 1)) - 1 if len(v) > 1 and v[0] > 0 else None
    return {'a': a, 'b': b, 'n': len(v), 'mean': round(float(v.mean()), 1), 'median': round(float(np.median(v)), 1), 'sd': round(float(v.std(ddof=1)), 1) if len(v) > 1 else None,
            'min': round(float(v.min()), 1), 'max': round(float(v.max()), 1), 'cagr': None if cagr is None else round(cagr * 100, 1),
            'grant': round(float(g.sum() / gr.sum() * 100), 1), 'hum': round(float(h.sum() / v.sum() * 100), 1), 'sum': round(float(v.sum()), 1)}


pstats = [period_stats(2005, 2013), period_stats(2014, 2021), period_stats(2022, 2025)]

# ================= запис =================
meta = {
    'fetched': SRC['dac2a_ukr']['fetched_at'][:10],
    'flows': {k: SRC[k]['dataflow'] for k in ['dac2a_ukr', 'crs_ukr_sector', 'dac1_donors']},
    'crsFiles': (SRC.get('struct_crs', {}).get('files') or [''])[0],
    'base': int(dac2a[dac2a.PRICE_BASE == 'Q'].TIME_PERIOD.max()) - 1,
    'rows': sum(v.get('rows', 0) for v in SRC.values()),
    'queries': [{'f': k, 'url': v['url'], 'rows': v['rows']} for k, v in SRC.items() if 'url' in v and 'rows' in v],
}
# перевірка якості: населення Ліхтенштейну в DAC1 за 2023 рік збігається з Кувейтом (помилка в джерелі)
try:
    lie, kwt = float(POPD.loc['LIE', 2023]), float(POPD.loc['KWT', 2023])
    if lie > 1 and abs(lie - kwt) < 0.005:
        meta['lie'] = [round(lie, 2), 2023]
except KeyError:
    pass
DATA = {
    'meta': meta, 'years': YEARS, 'ukr': ukr, 'groups': GROUPS, 'grp': grp, 'grpV': grpV, 'world': world_total,
    'donors': donors, 'kyiv': KYIV_XY, 'conc': conc, 'reg': reg, 'pstats': pstats,
    'sectors': sectors, 'tree': tree, 'purposes': purposes, 'focus': focus, 'dsec': dsec,
    'allSec': [round(float(v), 1) for v in all_sec.values], 'allMod': [round(float(v), 1) for v in all_mod.values], 'dprof': dprof,
    'modal': modal, 'sankey': sankey, 'commit': commit, 'chan': {'other': chan_other, 'who': [DIX[c] for c in chan_who if c in DIX]},
    'ry': RY, 'recipients': recipients, 'rprof': rprof, 'episodes': episodes,
}
js = ('// Згенеровано oecd-aid-demo/analysis/analyze.py з вибірок OECD Data Explorer (DAC2A, CRS, DAC1). Не редагувати вручну.\n'
      'export const D = ' + json.dumps(DATA, ensure_ascii=False, separators=(',', ':')).replace('NaN', 'null') + ';\n')
OUT.write_text(js, encoding='utf8')
print('записано', OUT, round(len(js) / 1024), 'КБ')

# ================= ключові числа для текстів =================
t = {y: k for k, y in enumerate(YEARS)}
k25, k24, k21 = t[2025], t[2024], t[2021]
cumw = sum(ukr['total'][t[y]] for y in WAR)
print('\n--- Україна ---')
print('ODA 2021, 2022, 2023, 2024, 2025 (млн $ 2024):', [ukr['total'][t[y]] for y in [2021] + WAR], 'сума 2022-2025:', round(cumw, 1))
print('у поточних цінах 2025:', ukr['cur'][k25], '% ВНД 2025:', ukr['gni'][k25], 'на особу 2025 (поточні $):', ukr['pc'][k25], 'на особу (пост.):', ukr['pcq'][k25])
print('частка у всій ODA країнам, що розвиваються:', dict(zip(YEARS, share)))
print('місце:', dict(zip(YEARS, rank)))
gross25 = ukr['gross'][k25]
print('позики брутто 2025:', ukr['loans'][k25], 'гранти:', ukr['grants'][k25], 'частка позик у брутто:', round(ukr['loans'][k25] / gross25 * 100, 1))
print('частка позик 2022-2024:', [round(ukr['loans'][t[y]] / ukr['gross'][t[y]] * 100, 1) for y in WAR])
print('інституції ЄС 2025:', grp['EUI'][k25], 'частка:', round(grp['EUI'][k25] / ukr['total'][k25] * 100, 1), '2022:', round(grp['EUI'][t[2022]] / ukr['total'][t[2022]] * 100, 1))
print('США 2024 → 2025:', grp['USA'][k24], '→', grp['USA'][k25], 'зміна %:', round((grp['USA'][k25] / grp['USA'][k24] - 1) * 100, 1), 'частка США 2023:', round(grp['USA'][t[2023]] / ukr['total'][t[2023]] * 100, 1))
print('гуманітарна:', [ukr['hum'][t[y]] for y in [2021] + WAR])
print('зростання 2021 → 2022 у разах:', round(ukr['total'][t[2022]] / ukr['total'][k21], 1))
print('описова статистика періодів:', pstats)
print('концентрація HHI:', dict(zip(YEARS, conc['hhi'])), 'топ-3:', dict(zip(YEARS, conc['top3'])), 'Джині 2022-2025:', conc['gini'], 'донорів:', conc['nCum'], 'найбільший:', conc['top1Cum'])
print('зобов’язання/виплати 2022-2025:', round(sum(commit['c'][t[y]] for y in WAR), 1), round(sum(commit['d'][t[y]] for y in WAR), 1))
print('\n--- Сектори ---')
for gobj in sectors['groups']:
    print(gobj['id'], [gobj['v'][SY.index(y)] for y in [2021] + WAR])
print('загальна бюджетна підтримка частка 2025:', round(sectors['groups'][0]['v'][-1] / sectors['total'][-1] * 100, 1))
print('типи допомоги 2025 (A C B D E X):', [modal['v'][k][-1] for k in range(len(MG))], 'частка A:', round(modal['v'][0][-1] / sectors['total'][-1] * 100, 1))
print('без розкритого каналу:', chan_other, 'хто:', chan_who)
print('\n--- Донори × сектори (кластери) ---')
for k in range(KD):
    print(k, [donors[DIX[topd[i]]]['uk'] for i in range(len(topd)) if dclus[i] == k], [SG[j][0] + ' ' + str(round(dsec['cz'][k][j] * 100)) for j in np.argsort(dsec['cz'][k])[::-1][:3]])
print('\n--- Регресія зусиль донорів ---')
print('n', reg['n'], 'R2', reg['r2'], 'adj', reg['adj'], 'R2 лише відстань', reg['r2d'], 'rho', reg['rho'], reg['prho'])
for c in reg['coefs']:
    print('  ', c)
print('подвоєння відстані → частка ×', round(2 ** reg['coefs'][1]['b'], 3), '; ЄС ×', round(math.exp(reg['coefs'][3]['b']), 3))
rs = sorted(reg['rows'], key=lambda r: -r['tot'])
print('частка ВНД 2022-2025 (з імпут.):', [(donors[r['i']]['uk'], round(r['tot'], 3), round(r['bil'], 3), r['pc']) for r in rs[:10]])
print('найбільші залишки +:', [(donors[r['i']]['uk'], r['res']) for r in sorted(reg['rows'], key=lambda r: -r['res'])[:5]])
print('найбільші залишки −:', [(donors[r['i']]['uk'], r['res']) for r in sorted(reg['rows'], key=lambda r: r['res'])[:5]])
print('\n--- Отримувачі ---')
print('силует k:', sil)
for k in range(KR):
    print(k, rprof['cn'][k], [recipients[rprof['ids'][i]]['uk'] for i in range(len(P)) if labels[i] == k][:14], dict(zip(FEAT, [round(v * 100) for v in rprof['cm'][k]])))
print('кластер України:', labels[list(P.index).index('UKR')], 'сусіди:', [recipients[RIX[c]]['uk'] for c in nn], 'PCA', rprof['evr'])
print('Україна 2022-2025 CRS:', round(float(P.loc['UKR', 'tot'])), 'друга:', P.tot.drop('UKR').idxmax(), round(float(P.tot.drop('UKR').max())))
print('\n--- Сплески ---')
for e in episodes:
    print(e['id'], e['start'], 'база', e['base'], 'пік', e['peak'], 'через', e['peakAt'], 'половина через', e['half'], 'r10', e['r10'])
hist = [e for e in episodes if e['start'] <= 2015]
print('історичні (до 2015):', len(hist), 'нижче половини піку через 10 років:', sum(1 for e in hist if e['r10'] is not None and e['r10'] < 0.5))
