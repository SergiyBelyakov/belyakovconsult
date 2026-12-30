"""Аналіз для демо «Закупівлі області: графи і дашборд на знеособлених даних Prozorro» (/cases/procurement-graph/).

Вхід (raw/, збирає GitHub Actions prozorro-data.yml, fetch_collect.py): знеособлені лоти, пропозиції, замовники,
постачальники й назви CPV закупівель, оголошених у 2025 році замовниками Вінницької області.
Методи: описова статистика; двочастковий граф «замовник → постачальник» за підписаними договорами (ядро графа,
спільноти Лейдена, укладка ForceAtlas2 з igraph, центральність); граф спільної участі постачальників у конкурентних
лотах (ринки, пари «завжди разом», ротація, близькі ціни); концентрація (HHI, частка головного постачальника, крива
Лоренца); регресія зниження ціни на кількість учасників (OLS, HC3, фіксовані ефекти місяця, методу й розділу CPV);
логістична регресія ймовірності одного учасника; скупчення сум під порогами (надлишкова маса щодо поліноміального
контрфакту); ціни за одиницю для однорідних товарів; сигнали як питання до перевірки.
Вихід: prozorro-demo/src/model/data.js, prozorro-demo/public/pz/ (lots.bin і lots.gz, graph.json, cobid.json, CSV).
Запуск: python3 prozorro-demo/analysis/analyze.py [test_]   (pandas, numpy, networkx, igraph, statsmodels)
"""
import csv, gzip, io, json, math, random, sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import pandas as pd
import igraph as ig
import statsmodels.formula.api as smf

HERE = Path(__file__).resolve().parent
RAW = HERE / 'raw'
PRE = sys.argv[1] if len(sys.argv) > 1 else ''
PUB = HERE.parent / 'public' / 'pz'
OUT_JS = HERE.parent / 'src' / 'model' / 'data.js'
PUB.mkdir(parents=True, exist_ok=True)
OUT_JS.parent.mkdir(parents=True, exist_ok=True)
SEED = 20261230

# групи методів: відкриті торги, спрощені, каталог, запит пропозицій, прямі договори (звіт), переговорна
MG = ['open', 'simplified', 'catalog', 'rfp', 'direct', 'negotiation']
MG_OF = {'aboveThreshold': 'open', 'aboveThresholdUA': 'open', 'aboveThresholdEU': 'open', 'competitiveDialogueUA': 'open',
         'competitiveDialogueEU': 'open', 'competitiveDialogueUA.stage2': 'open', 'competitiveDialogueEU.stage2': 'open',
         'esco': 'open', 'closeFrameworkAgreementUA': 'open', 'aboveThresholdUA.defense': 'open', 'simple.defense': 'open',
         'competitiveOrdering': 'open', 'belowThreshold': 'simplified', 'priceQuotation': 'catalog',
         'closeFrameworkAgreementSelectionUA': 'catalog', 'requestForProposal': 'rfp', 'reporting': 'direct',
         'negotiation': 'negotiation', 'negotiation.quick': 'negotiation'}
CATS = ['goods', 'services', 'works']
BTYPES = ['education', 'health', 'authority', 'utility', 'culture', 'social', 'roads', 'security', 'enterprise', 'other']
PLACES = ['center', 'town', 'settlement', 'village', 'unknown']
FORMS = ['tov', 'pp', 'at', 'state', 'communal', 'farm', 'ngo', 'coop', 'foreign', 'other']
HOMES = ['local', 'kyiv', 'other', 'foreign', 'unknown']
THRESHOLDS = [50_000, 100_000, 200_000, 1_500_000]


def r(x, d=3):
    if x is None:
        return None
    try:
        x = float(x)
    except Exception:
        return None
    return round(x, d) if np.isfinite(x) else None


def hhi(values):
    v = np.asarray([x for x in values if x > 0], float)
    if not len(v):
        return np.nan
    s = v / v.sum()
    return float((s ** 2).sum() * 10000)


def gini(values):
    v = np.sort(np.asarray([x for x in values if x > 0], float))
    if len(v) < 2:
        return np.nan
    n = len(v)
    return float((2 * np.arange(1, n + 1) - n - 1).dot(v) / (n * v.sum()))



def leiden_best(g, res, tries=6):
    """Лейден на модулярності з вагою w: найкраща з кількох спроб (відтворювано через random.seed)."""
    best = None
    for k in range(tries):
        random.seed(SEED + k)
        p = g.community_leiden(objective_function='modularity', weights='w', resolution=res, n_iterations=-1)
        q = g.modularity(p.membership, weights='w')
        if best is None or q > best[0]:
            best = (q, p.membership)
    return np.array(best[1]), best[0]


def community_layout(g, memb):
    """Дворівнева укладка: Фрюхтерман-Рейнгольд усередині кожної спільноти і для графа спільнот, диски спільнот
    розведено, щоб не накладалися. Повертає координати вузлів, центри й радіуси спільнот."""
    rng = np.random.default_rng(SEED)
    random.seed(SEED)
    n, K = g.vcount(), int(memb.max()) + 1
    size = np.bincount(memb, minlength=K)
    XY = np.zeros((n, 2))
    for c in range(K):
        ids = np.where(memb == c)[0]
        if len(ids) < 2:
            continue
        sg = g.induced_subgraph(ids.tolist())
        lay = (np.array(sg.layout_fruchterman_reingold(weights='w', niter=700, seed=rng.normal(size=(len(ids), 2)).tolist()).coords)
               if sg.ecount() else rng.normal(size=(len(ids), 2)))
        lay -= lay.mean(0)
        rr = np.percentile(np.hypot(lay[:, 0], lay[:, 1]), 95) or 1
        XY[ids] = lay / rr
    W = np.zeros((K, K))
    for e in g.es:
        a, b = memb[e.source], memb[e.target]
        if a != b:
            W[a, b] += e['w']
            W[b, a] += e['w']
    M = ig.Graph.Weighted_Adjacency((W > 0).astype(float).tolist(), mode='undirected', attr='w', loops=False)
    M.es['w'] = [math.log1p(W[e.source, e.target]) for e in M.es]
    C = (np.array(M.layout_fruchterman_reingold(weights='w', niter=2000, seed=rng.normal(size=(K, 2)).tolist()).coords)
         if M.ecount() else rng.normal(size=(K, 2)))
    R = np.sqrt(size.astype(float))
    R = R / R.max()
    C -= C.mean(0)
    C = C / (np.abs(C).max() or 1) * 2.5
    C0 = C.copy()
    for it in range(1000):
        moved = False
        for a in range(K):
            for b in range(a + 1, K):
                d = C[b] - C[a]
                dist = math.hypot(*d) or 1e-6
                need = (R[a] + R[b]) * 1.12
                if dist < need:
                    push = (need - dist) / 2 * d / dist
                    C[a] -= push * 2 * R[b] / (R[a] + R[b])
                    C[b] += push * 2 * R[a] / (R[a] + R[b])
                    moved = True
        C += (C0 - C) * 0.01
        if not moved and it > 50:
            break
    for c in range(K):
        ids = np.where(memb == c)[0]
        XY[ids] = C[c] + XY[ids] * R[c]
    # нормування в [-1,1] з м'яким стисканням далеких вузлів
    ctr = np.median(XY, 0)
    XY -= ctr
    C -= ctr
    sc = np.percentile(np.hypot(XY[:, 0], XY[:, 1]), 99.5) or 1
    XY /= sc
    C /= sc
    R = R / sc
    rr = np.hypot(XY[:, 0], XY[:, 1])
    k = np.where(rr > 1, (1 + np.log(np.maximum(rr, 1))) / np.maximum(rr, 1e-9), 1.0)
    XY *= k[:, None]
    return XY, C, R


# ---------------------------------------------------------------- дані
L = pd.read_csv(RAW / f'{PRE}lots.csv.gz', dtype={'cpv': str, 'month': str, 'smonth': str, 'unit': str})
BD = pd.read_csv(RAW / f'{PRE}bids.csv.gz')
BU = pd.read_csv(RAW / f'{PRE}buyers.csv')
SU = pd.read_csv(RAW / f'{PRE}suppliers.csv')
CPV = pd.read_csv(RAW / f'{PRE}cpv.csv', dtype={'cpv': str})
SRC = json.loads((RAW / f'{PRE}sources.json').read_text(encoding='utf8'))
YEAR = int(SRC['year'])
YEAR_GUESS = YEAR

for col in ('qty3', 'unit'):
    if col not in L:
        L[col] = np.nan
L['qty3'] = pd.to_numeric(L['qty3'], errors='coerce')
L['mg'] = L['method'].map(MG_OF).fillna('open')
L['m'] = L['month'].str.slice(5, 7).astype(float).fillna(0).astype(int)
# місяць підписання договору: 1..12 у році вибірки, 13 наступного року, 0 без договору
sm_y = pd.to_numeric(L['smonth'].str.slice(0, 4), errors='coerce')
sm_m = pd.to_numeric(L['smonth'].str.slice(5, 7), errors='coerce')
L['sm'] = np.where(sm_y == YEAR_GUESS, sm_m, np.where(sm_y > YEAR_GUESS, 13, 0))
L['sm'] = pd.Series(L['sm']).fillna(0).astype(int).values
L['div'] = L['cpv'].fillna('').str.slice(0, 2)
L['grp'] = L['cpv'].fillna('').str.slice(0, 3)
L['cls'] = L['cpv'].fillna('').str.slice(0, 4)
L['exp'] = pd.to_numeric(L['exp3'], errors='coerce')
L['con'] = pd.to_numeric(L['con3'], errors='coerce').fillna(0.0)
L['win'] = pd.to_numeric(L['winner'], errors='coerce').fillna(0).astype(int)
L['nbn'] = pd.to_numeric(L['nb'], errors='coerce')
L['sav'] = pd.to_numeric(L['sav'], errors='coerce')
L['lowr'] = pd.to_numeric(L['lowr'], errors='coerce')
L['comp'] = L['comp'].astype(int)
L['signed'] = L['con'] > 0
BU_T = dict(zip(BU.buyer, BU.btype))
BU_P = dict(zip(BU.buyer, BU.place))
BU_K = dict(zip(BU.buyer, BU.kind))
SU_F = dict(zip(SU.supplier, SU.form))
SU_H = dict(zip(SU.supplier, SU.home))
SU_S = dict(zip(SU.supplier, SU.scale.fillna('')))
L['btype'] = L['buyer'].map(BU_T).fillna('other')
L['vat_mis'] = (L['exp_vat'].notna() & L['win_vat'].notna() & (L['exp_vat'] != L['win_vat'])).astype(int)
# конкурентний лот з переможцем і порівнянною ціною (ПДВ однаково в очікуваній і переможній)
L['cmp_ok'] = (L.comp == 1) & (L.win != 0) & L.sav.notna() & (L.vat_mis == 0) & (L.sav > -5) & (L.sav < 90)
DIVS = sorted([d for d in L['div'].unique() if d and d.isdigit()], key=int)
print('лотів', len(L), 'закупівель', L.tender.nunique(), 'замовників', L.buyer.nunique(), 'постачальників з кодом', len(SU),
      'конкурентних', int(L.comp.sum()), 'пропозицій', len(BD))

# ---------------------------------------------------------------- огляд
sig = L[L.signed]
tot_con = float(sig.con.sum())
comp_bid = L[(L.comp == 1) & L.nbn.notna() & (L.nbn >= 1)]
ov = {
    'tenders': int(L.tender.nunique()), 'lots': int(len(L)), 'lotsSigned': int(L.signed.sum()),
    'buyers': int(L.buyer.nunique()), 'suppliersCoded': int(len(SU)), 'suppliersFop': int(SRC.get('suppliers_fop', 0)),
    'expSum': r(L.exp.sum(), 0), 'conSum': r(tot_con, 0),
    'compShareN': r(L.comp.mean()), 'compShareV': r(sig[sig.comp == 1].con.sum() / tot_con),
    'singleShare': r((comp_bid.nbn == 1).mean()), 'meanBidders': r(comp_bid.nbn.mean(), 2),
    'medSav': r(L[L.cmp_ok].sav.median(), 1), 'meanSav': r(L[L.cmp_ok].sav.mean(), 1),
    'fopShareV': r(sig[sig.win == -1].con.sum() / tot_con), 'fopShareN': r((sig.win == -1).mean()),
    'decShareV': r(sig[sig.smonth.fillna('').str.endswith('-12')].con.sum() / tot_con),
    'unsuccShare': r(L[L.comp == 1].status.isin(['unsuccessful', 'cancelled']).mean()),
}
loc = sig[sig.win > 0].copy()
loc['home'] = loc.win.map(SU_H).fillna('unknown')
ov['homeShareV'] = {h: r(loc[loc.home == h].con.sum() / tot_con) for h in HOMES}
by_mg = []
for g in MG:
    s = L[L.mg == g]
    if not len(s):
        continue
    by_mg.append({'g': g, 'n': int(len(s)), 'v': r(s[s.signed].con.sum(), 0),
                  'single': r((s[(s.comp == 1) & (s.nbn >= 1)].nbn == 1).mean()) if s.comp.any() else None,
                  'bidders': r(s[(s.comp == 1) & (s.nbn >= 1)].nbn.mean(), 2) if s.comp.any() else None,
                  'sav': r(s[s.cmp_ok].sav.median(), 1) if s.cmp_ok.any() else None})
ov['byMg'] = by_mg
by_div = []
for d, s in sig.groupby('div'):
    if not d:
        continue
    cb = L[(L['div'] == d) & (L.comp == 1) & (L.nbn >= 1)]
    by_div.append({'d': d, 'n': int(len(s)), 'v': r(s.con.sum(), 0), 'comp': r(s[s.comp == 1].con.sum() / max(1, s.con.sum())),
                   'single': r((cb.nbn == 1).mean()) if len(cb) >= 20 else None, 'nComp': int(len(cb)),
                   'sav': r(L[(L['div'] == d) & L.cmp_ok].sav.median(), 1) if (L[(L['div'] == d) & L.cmp_ok].shape[0] >= 20) else None,
                   'fop': r(s[s.win == -1].con.sum() / max(1, s.con.sum()))})
by_div.sort(key=lambda x: -x['v'])
ov['byDiv'] = by_div
months = []
for m in range(1, 13):
    s = L[L.m == m]
    ss = sig[sig.smonth.fillna('') == f'{YEAR}-{m:02d}']
    months.append({'m': m, 'n': int(len(s)), 'nComp': int(s.comp.sum()), 'v': r(ss.con.sum(), 0),
                   'vComp': r(ss[ss.comp == 1].con.sum(), 0), 'single': r((s[(s.comp == 1) & (s.nbn >= 1)].nbn == 1).mean())})
ov['months'] = months
by_bt = []
for b in BTYPES:
    s = sig[sig.btype == b]
    if not len(s):
        continue
    cb = L[(L.btype == b) & (L.comp == 1) & (L.nbn >= 1)]
    by_bt.append({'b': b, 'buyers': int(L[L.btype == b].buyer.nunique()), 'n': int(len(s)), 'v': r(s.con.sum(), 0),
                  'comp': r(s[s.comp == 1].con.sum() / max(1, s.con.sum())), 'single': r((cb.nbn == 1).mean()) if len(cb) else None,
                  'fop': r(s[s.win == -1].con.sum() / max(1, s.con.sum()))})
ov['byBt'] = by_bt
# частка найменших договорів
ov['small'] = {'n50k': r((sig.con < 50_000).mean()), 'v50k': r(sig[sig.con < 50_000].con.sum() / tot_con),
               'n5k': r((sig.con < 5_000).mean())}

# ---------------------------------------------------------------- двочастковий граф «замовник → постачальник»
E = sig[sig.win > 0].groupby(['buyer', 'win']).agg(v=('con', 'sum'), n=('con', 'size'),
                                                    vc=('con', lambda s: float(s[sig.loc[s.index, 'comp'] == 1].sum()))).reset_index()
sup_rev = E.groupby('win').v.sum()
sup_nb = E.groupby('win').buyer.nunique()
buy_sp = sig.groupby('buyer').con.sum()
buy_ns = E.groupby('buyer').win.nunique()
print('пар замовник-постачальник', len(E), 'постачальників з договорами', E.win.nunique(), 'замовників', E.buyer.nunique())
# ядро для показу: постачальники з двома і більше замовниками або з виручкою від 1 млн; замовники, пов'язані з ними
S_MIN_B, S_MIN_V = 2, 1_000_000
core_s = set(sup_rev.index[(sup_nb.reindex(sup_rev.index).fillna(0) >= S_MIN_B) | (sup_rev >= S_MIN_V)])
EC = E[E.win.isin(core_s)]
core_b = set(EC.buyer)
print('ядро: постачальників', len(core_s), 'замовників', len(core_b), 'ребер', len(EC))
nodes = [('b', int(b)) for b in sorted(core_b)] + [('s', int(s)) for s in sorted(core_s)]
idx = {n: i for i, n in enumerate(nodes)}
edges = [(idx[('b', int(a))], idx[('s', int(b))], float(v)) for a, b, v in zip(EC.buyer, EC.win, EC.v)]
G = ig.Graph(n=len(nodes), edges=[(a, b) for a, b, _ in edges])
G.es['w'] = [math.log1p(v / 1e4) for _, _, v in edges]
G.es['v'] = [v for _, _, v in edges]
comps = G.connected_components()
print('компонент', len(comps), 'найбільша', max(len(c) for c in comps))
# спільноти Лейдена на модулярності з вагою log(1 + сума/10 тис.), роздільність 0,7: менше дрібних спільнот
RES = 0.7
memb, modularity = leiden_best(G, RES)
XY, CC, CR = community_layout(G, memb)
deg = np.array(G.degree())
btw = np.array(G.betweenness(directed=False, cutoff=6)) if len(nodes) < 12000 else np.zeros(len(nodes))
# підсумки спільнот
cm_rows = []
div_tot = sig.groupby('div').con.sum()
div_share = div_tot / div_tot.sum()
for c in range(int(memb.max()) + 1):
    ids = np.where(memb == c)[0]
    bs = [nodes[i][1] for i in ids if nodes[i][0] == 'b']
    ss = [nodes[i][1] for i in ids if nodes[i][0] == 's']
    if len(ids) < 2:
        continue
    lots_c = sig[sig.buyer.isin(bs) & sig.win.isin(ss)]
    v = float(lots_c.con.sum())
    dv = lots_c.groupby('div').con.sum().sort_values(ascending=False)
    sh = dv / max(v, 1)
    lift = sh / div_share.reindex(sh.index).fillna(1e-9)
    # назва: розділ з найбільшим добутком частки на підйом (частка в спільноті / частка в області) і головний тип замовників
    cand = [d for d in sh.index if d and sh[d] >= 0.08]
    lab = sorted(cand, key=lambda d: -(sh[d] * lift[d]))[:1] or [d for d in dv.index[:1] if d]
    bt = Counter(BU_T.get(b, 'other') for b in bs).most_common(3)
    cb_ = L[L.buyer.isin(bs) & L.win.isin(ss) & (L.comp == 1) & (L.nbn >= 1)]
    cm_rows.append({'c': c, 'nb': len(bs), 'ns': len(ss), 'v': r(v, 0),
                    'divs': [[d, r(x / max(v, 1))] for d, x in dv.head(3).items() if d], 'lab': lab,
                    'bt': [[b, n] for b, n in bt], 'single': r((cb_.nbn == 1).mean()) if len(cb_) >= 10 else None,
                    'hhi': r(hhi(lots_c.groupby('win').con.sum().values), 0),
                    'x': r(float(XY[ids, 0].mean()), 4), 'y': r(float(XY[ids, 1].mean()), 4), 'n': int(len(ids))})
cm_rows.sort(key=lambda x: (x['n'] < 10, -x['v']))
# перенумерувати спільноти за сумою (0 найбільша)
remap = {row['c']: k for k, row in enumerate(cm_rows)}
for k, row in enumerate(cm_rows):
    row['c'] = k
memb2 = np.array([remap.get(int(c), -1) for c in memb])
gnodes = []
for i, (t, code) in enumerate(nodes):
    if t == 'b':
        gnodes.append([0, code, r(XY[i, 0], 4), r(XY[i, 1], 4), int(memb2[i]), BTYPES.index(BU_T.get(code, 'other')) if BU_T.get(code, 'other') in BTYPES else 9,
                       int(deg[i]), r(btw[i], 1)])
    else:
        gnodes.append([1, code, r(XY[i, 0], 4), r(XY[i, 1], 4), int(memb2[i]), FORMS.index(SU_F.get(code, 'other')) if SU_F.get(code, 'other') in FORMS else 9,
                       int(deg[i]), r(btw[i], 1), HOMES.index(SU_H.get(code, 'unknown')) if SU_H.get(code, 'unknown') in HOMES else 4])
graph = {'nodes': gnodes, 'communities': cm_rows, 'modularity': r(modularity), 'coreRule': [S_MIN_B, S_MIN_V],
         'nCore': [len(core_b), len(core_s)], 'nEdges': len(EC), 'nComponents': len(comps)}
(PUB / 'graph.json').write_text(json.dumps(graph, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
top_btw = [nodes[i] for i in np.argsort(-btw)[:10]]

# ---------------------------------------------------------------- граф спільної участі
cb = BD.merge(L[['row', 'buyer', 'win', 'div', 'exp', 'm', 'mg']], on='row', how='left')
cb = cb[cb.bidder > 0]
lots_bidders = cb.groupby('row').bidder.apply(lambda s: sorted(set(int(x) for x in s)))
nbids_s = cb.groupby('bidder').row.nunique()
wins_s = cb[cb.won == 1].groupby('bidder').row.nunique()
pair = defaultdict(lambda: [0, 0, 0, []])      # спільних лотів, перемог a, перемог b, розриви ціни
row_win = dict(zip(L.row, L.win))
bid_amt = {(int(a), int(b)): x for a, b, x in zip(cb.row, cb.bidder, cb.amt3)}
for row, bs in lots_bidders.items():
    if len(bs) < 2:
        continue
    w = row_win.get(row, 0)
    for i in range(len(bs)):
        for j in range(i + 1, len(bs)):
            a, b = bs[i], bs[j]
            p = pair[(a, b)]
            p[0] += 1
            if w == a:
                p[1] += 1
            elif w == b:
                p[2] += 1
            xa, xb = bid_amt.get((row, a)), bid_amt.get((row, b))
            if xa and xb and min(xa, xb) > 0:
                p[3].append(abs(xa - xb) / min(xa, xb))
PMIN = 2
P = [(a, b, *v[:3], float(np.median(v[3])) if v[3] else None) for (a, b), v in pair.items() if v[0] >= PMIN]
cnodes = sorted({x for a, b, *_ in P for x in (a, b)})
cidx = {s: i for i, s in enumerate(cnodes)}
CG = ig.Graph(n=len(cnodes), edges=[(cidx[a], cidx[b]) for a, b, *_ in P])
CG.es['w'] = [p[2] for p in P]
if len(cnodes) > 2:
    cmemb, cq = leiden_best(CG, 1.0)
    clay, CCc, CRc = community_layout(CG, cmemb)
else:
    cmemb, cq, clay = np.zeros(len(cnodes), int), 0.0, np.zeros((len(cnodes), 2))
# ринки: головні розділи CPV спільних лотів
c_rows = []
exp_div = L[L.comp == 1].groupby('div').exp.sum()
exp_share = exp_div / exp_div.sum()
for c in range(int(cmemb.max()) + 1 if len(cmemb) else 0):
    ids = np.where(cmemb == c)[0]
    if len(ids) < 3:
        continue
    ss = {cnodes[i] for i in ids}
    rows = cb[cb.bidder.isin(ss)].row.unique()
    dv = L[L.row.isin(rows)].groupby('div').exp.sum().sort_values(ascending=False)
    tot = float(dv.sum()) or 1
    sh = dv / tot
    lift = sh / exp_share.reindex(sh.index).fillna(1e-9)
    cand = [d for d in sh.index if d and sh[d] >= 0.08]
    ordc = sorted(cand, key=lambda d: -(sh[d] * lift[d]))
    lab = (ordc[:1] + [d for d in ordc[1:2] if sh[d] >= 0.25]) or [d for d in dv.index[:1] if d]
    c_rows.append({'c': int(c), 'n': len(ids), 'lots': int(len(rows)), 'divs': [[d, r(x / tot)] for d, x in dv.head(3).items() if d], 'lab': lab,
                   'x': r(float(clay[ids, 0].mean()), 4), 'y': r(float(clay[ids, 1].mean()), 4)})
c_rows.sort(key=lambda x: -x['lots'])
cremap = {row['c']: k for k, row in enumerate(c_rows)}
for k, row in enumerate(c_rows):
    row['c'] = k
# прапорці пар: «завжди разом, один не виграє», ротація, близькі ціни
flags = []
for a, b, co, wa, wb, gap in P:
    ba, bb = int(nbids_s.get(a, 0)), int(nbids_s.get(b, 0))
    f = []
    if co >= 4 and (wa == 0 or wb == 0) and (wa + wb) >= co - 1 and co / min(ba, bb) >= 0.6:
        f.append('cover')
    if co >= 4 and wa >= 2 and wb >= 2 and (wa + wb) >= 0.8 * co:
        f.append('rotation')
    if co >= 4 and gap is not None and gap < 0.005:
        f.append('close')
    if f:
        flags.append({'a': int(a), 'b': int(b), 'co': co, 'wa': wa, 'wb': wb, 'gap': r(gap, 4), 'f': f,
                      'ba': ba, 'bb': bb})
flags.sort(key=lambda x: -x['co'])
cobid = {'nodes': [[int(s), r(clay[i, 0], 4), r(clay[i, 1], 4), int(cremap.get(int(cmemb[i]), -1)) if len(cmemb) else -1,
                    int(nbids_s.get(s, 0)), int(wins_s.get(s, 0)), FORMS.index(SU_F.get(s, 'other')) if SU_F.get(s, 'other') in FORMS else 9]
                   for i, s in enumerate(cnodes)],
         'edges': [[cidx[a], cidx[b], co, wa, wb, r(gap, 4)] for a, b, co, wa, wb, gap in P],
         'markets': c_rows, 'flags': flags[:400], 'pmin': PMIN}
(PUB / 'cobid.json').write_text(json.dumps(cobid, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
print('спільна участь: вузлів', len(cnodes), 'пар', len(P), 'ринків', len(c_rows), 'прапорців', Counter(x for f in flags for x in f['f']))

# ---------------------------------------------------------------- регресія зниження ціни
R = L[L.cmp_ok & (L.nbn >= 1) & (L.exp > 0)].copy()
R['nbc'] = R.nbn.clip(upper=6).astype(int).astype(str)
R['lexp'] = np.log10(R.exp)
top_div = R['div'].value_counts()
R['divg'] = np.where(R['div'].map(top_div) >= 30, R['div'], 'xx')
R['mm'] = R.m.astype(str)
models = {}
try:
    f1 = smf.ols('sav ~ C(nbc, Treatment("1")) + lexp + C(mg) + C(divg) + C(mm)', data=R).fit(cov_type='HC3')
    coefs = []
    for k in ['2', '3', '4', '5', '6']:
        name = f'C(nbc, Treatment("1"))[T.{k}]'
        if name in f1.params:
            ci = f1.conf_int().loc[name]
            coefs.append({'k': k, 'b': r(f1.params[name], 2), 'lo': r(ci[0], 2), 'hi': r(ci[1], 2), 'p': r(f1.pvalues[name], 4),
                          'n': int((R.nbc == k).sum())})
    f2 = smf.ols('sav ~ nbn + lexp + C(mg) + C(divg) + C(mm)', data=R[R.nbn <= 10]).fit(cov_type='HC3')
    models['sav'] = {'n': int(f1.nobs), 'r2': r(f1.rsquared), 'coefs': coefs, 'n1': int((R.nbc == '1').sum()),
                     'base1': r(R[R.nbc == '1'].sav.median(), 1),
                     'slope': r(f2.params['nbn'], 2), 'slopeLo': r(f2.conf_int().loc['nbn'][0], 2), 'slopeHi': r(f2.conf_int().loc['nbn'][1], 2),
                     'lexp': r(f1.params['lexp'], 2),
                     'bins': [{'k': k, 'n': int((R.nbc == k).sum()), 'med': r(R[R.nbc == k].sav.median(), 1),
                               'q1': r(R[R.nbc == k].sav.quantile(0.25), 1), 'q3': r(R[R.nbc == k].sav.quantile(0.75), 1)}
                              for k in ['1', '2', '3', '4', '5', '6']]}
except Exception as e:
    print('регресія зниження ціни не вийшла:', e)
# логістична регресія: один учасник
S1 = L[(L.comp == 1) & (L.nbn >= 1) & (L.exp > 0)].copy()
S1['one'] = (S1.nbn == 1).astype(int)
S1['lexp'] = np.log10(S1.exp)
S1['bt'] = S1.btype.where(S1.btype.map(S1.btype.value_counts()) >= 100, 'other')   # малі групи разом з «іншими»
S1['mm'] = S1.m.astype(str)
try:
    base_bt = 'education' if 'education' in set(S1.bt) else S1.bt.value_counts().index[0]
    f3 = smf.logit(f'one ~ lexp + C(cat) + C(bt, Treatment("{base_bt}")) + C(mg) + C(mm)', data=S1).fit(disp=False, cov_type='HC3')
    ors = []
    for name in f3.params.index:
        if name.startswith('C(bt'):
            k = name.split('[T.')[1].rstrip(']')
            ci = f3.conf_int().loc[name]
            ors.append({'k': k, 'or': r(math.exp(f3.params[name]), 2), 'lo': r(math.exp(ci[0]), 2), 'hi': r(math.exp(ci[1]), 2),
                        'p': r(f3.pvalues[name], 4), 'n': int((S1.bt == k).sum()), 'share': r(S1[S1.bt == k].one.mean())})
    models['single'] = {'n': int(f3.nobs), 'base': base_bt, 'baseShare': r(S1[S1.bt == base_bt].one.mean()), 'baseN': int((S1.bt == base_bt).sum()),
                        'ors': sorted(ors, key=lambda x: -x['or']), 'lexpOr': r(math.exp(f3.params['lexp']), 2),
                        'pseudoR2': r(f3.prsquared)}
except Exception as e:
    print('логістична регресія не вийшла:', e)

# ---------------------------------------------------------------- скупчення під порогами
bunch = []
vals = L[L.exp > 0].exp.values
for T in THRESHOLDS:
    edges_b = np.arange(0.80, 1.2001, 0.01) * T
    h, _ = np.histogram(vals, bins=edges_b)
    x = (edges_b[:-1] + edges_b[1:]) / 2 / T
    excl = (x > 0.94) & (x < 1.03)
    if h.sum() < 50:
        continue
    cf = np.polyval(np.polyfit(x[~excl], h[~excl], 3), x)
    below = (x > 0.94) & (x < 1.0)
    excess = float(h[below].sum() - cf[below].sum())
    bunch.append({'t': T, 'h': h.tolist(), 'cf': [r(v, 1) for v in cf], 'excess': r(excess, 0),
                  'ratio': r(h[below].sum() / max(cf[below].sum(), 1), 2), 'justBelow': int(h[(x > 0.98) & (x < 1.0)].sum()),
                  'justAbove': int(h[(x > 1.0) & (x < 1.02)].sum())})
# можливе дроблення: замовник, постачальник і клас CPV з 3+ прямими договорами за місяць, кожен нижче 50 тис. або 200 тис.
DR = sig[(sig.mg == 'direct') & (sig.win > 0)].copy()     # ФОП сукупно не є одним постачальником, тож без них
DR['mon'] = DR.smonth.fillna(DR.month)
split = []
for (b, s, cl, mo), g in DR.groupby(['buyer', 'win', 'cls', 'mon']):
    if len(g) < 3:
        continue
    for T in (50_000, 200_000):
        under = g[(g.con < T) & (g.con >= 0.5 * T)]
        if len(under) >= 3 and under.con.sum() >= T:
            split.append({'b': int(b), 's': int(s), 'cls': cl, 'mon': mo, 'n': int(len(under)), 'sum': r(under.con.sum(), 0), 't': T})
split.sort(key=lambda x: -x['sum'])

# ---------------------------------------------------------------- концентрація
bh = []
fop_b = sig[sig.win == -1].groupby('buyer').con.sum()
for b, g in E.groupby('buyer'):
    tot_b = float(g.v.sum())                     # договори з постачальниками з кодами (без ФОП)
    if tot_b < 1_000_000 or g.n.sum() < 3:
        continue
    top = g.v.max()
    bh.append({'b': int(b), 'hhi': hhi(g.v.values), 'top': top / tot_b, 'n': int(g.win.nunique()), 'v': tot_b,
               'fop': float(fop_b.get(b, 0)) / float(buy_sp.get(b, tot_b)), 'bt': BU_T.get(b, 'other')})
BH = pd.DataFrame(bh)
conc = {}
if len(BH):
    conc = {'nBuyers': int(len(BH)), 'hhiMed': r(BH.hhi.median(), 0), 'topMed': r(BH.top.median()),
            'highHhi': int((BH.hhi >= 2500).sum()), 'top50': int((BH.top >= 0.5).sum()),
            'byBt': [{'b': b, 'n': int(len(g)), 'hhi': r(g.hhi.median(), 0), 'top': r(g.top.median())} for b, g in BH.groupby('bt') if len(g) >= 5],
            'hist': np.histogram(BH.hhi.clip(0, 10000), bins=np.arange(0, 10001, 500))[0].tolist(),
            'list': [{'b': int(x.b), 'hhi': r(x.hhi, 0), 'top': r(x.top), 'n': int(x.n), 'v': r(x.v, 0), 'bt': x.bt}
                     for x in BH.sort_values(['hhi', 'v'], ascending=[False, False]).head(30).itertuples()]}
rev = sup_rev.sort_values()
cum = np.cumsum(rev.values) / rev.sum()
qs = np.linspace(0, 1, 51)
lorenz = [[r(q, 3), r(float(np.interp(q, np.arange(1, len(cum) + 1) / len(cum), cum)), 4)] for q in qs]
conc['gini'] = r(gini(rev.values))
conc['lorenz'] = lorenz
conc['top1pct'] = r(rev.values[-max(1, len(rev) // 100):].sum() / rev.sum())
conc['top10'] = r(rev.values[-10:].sum() / tot_con)
conc['nSup'] = int(len(rev))
# залежність постачальника від одного замовника
sd = E.groupby('win').apply(lambda g: g.v.max() / g.v.sum(), include_groups=False)
conc['supDep'] = {'n': int((sup_rev >= 1_000_000).sum()), 'dep90': int(((sd >= 0.9) & (sup_rev >= 1_000_000)).sum())}
conc['hubs'] = {'n100': int((sup_nb >= 100).sum()), 'n300': int((sup_nb >= 300).sum()), 'max': int(sup_nb.max())}
# повторні пари
rp = E[(E.n >= 5)].copy()
rp['shareB'] = rp.v / rp.buyer.map(buy_sp)
conc['repeat'] = {'pairs5': int(len(rp)), 'pairsHalf': int(((rp.shareB >= 0.5) & (rp.v >= 1_000_000)).sum())}

# ---------------------------------------------------------------- ціни за одиницю
UNIT_GOODS = [('09310000', 'KWH', 'electricity'), ('09123000', 'MTQ', 'gas'), ('09134200', 'LTR', 'diesel'),
              ('09132000', 'LTR', 'petrol'), ('09133000', 'LTR', 'lpg'), ('15810000', 'KGM', 'bread'),
              ('15511000', 'LTR', 'milk'), ('03142500', 'H87', 'eggs'), ('15411000', 'LTR', 'oil'), ('09111000', 'TNE', 'coal')]
units = []
LQ = L[L.signed & L.qty3.notna() & (L.qty3 > 0)].copy()
for code, unit, key in UNIT_GOODS:
    s = LQ[(LQ.cpv.str.slice(0, 5) == code[:5]) & (LQ.unit == unit)].copy()
    if len(s) < 15:
        s = LQ[(LQ.cpv.str.slice(0, 4) == code[:4]) & (LQ.unit == unit)].copy()
    if len(s) < 15:
        continue
    s['p'] = s.con / s.qty3
    s = s[np.isfinite(s.p) & (s.p > 0)]
    lo, hi = s.p.quantile(0.01), s.p.quantile(0.99)
    s = s[(s.p >= lo) & (s.p <= hi)]
    units.append({'k': key, 'cpv': code, 'unit': unit, 'n': int(len(s)), 'buyers': int(s.buyer.nunique()),
                  'q': [r(s.p.quantile(q), 3) for q in (0.05, 0.25, 0.5, 0.75, 0.95)],
                  'byMg': [{'g': g, 'n': int(len(x)), 'med': r(x.p.median(), 3)} for g, x in s.groupby('mg') if len(x) >= 5],
                  'ratio': r(s.p.quantile(0.9) / s.p.quantile(0.1), 2)})

# ---------------------------------------------------------------- сигнали
signals = {}
# 1) один учасник у відкритих торгах від 1 млн
so = L[(L.mg == 'open') & (L.nbn == 1) & (L.exp >= 1_000_000) & L.signed]
signals['singleBig'] = {'n': int(len(so)), 'v': r(so.con.sum(), 0), 'share': r(len(so) / max(1, ((L.mg == 'open') & (L.nbn >= 1) & (L.exp >= 1_000_000) & L.signed).sum())),
                        'list': [{'row': int(x.row), 'b': int(x.buyer), 's': int(x.win), 'div': x.div, 'v': r(x.con, 0), 'm': int(x.m)}
                                 for x in so.sort_values('con', ascending=False).head(25).itertuples()]}
# 2) переможець не найдешевший (після відхилень)
nl = L[(L.comp == 1) & (L.lowr > 1.001) & (L.win != 0) & L.signed]
signals['notLowest'] = {'n': int(len(nl)), 'v': r(nl.con.sum(), 0), 'over': r((nl.lowr - 1).median(), 4),
                        'overSum': r(float((nl.con - nl.con / nl.lowr).sum()), 0),
                        'list': [{'row': int(x.row), 'b': int(x.buyer), 's': int(x.win), 'div': x.div, 'v': r(x.con, 0), 'lowr': r(x.lowr, 3), 'nd': int(x.ndisq)}
                                 for x in nl.sort_values('con', ascending=False).head(25).itertuples()]}
# 3) повторна перемога в одного замовника з одним учасником
rs = L[(L.comp == 1) & (L.nbn == 1) & (L.win > 0) & L.signed].groupby(['buyer', 'win']).agg(n=('row', 'size'), v=('con', 'sum')).reset_index()
rs = rs[rs.n >= 3].sort_values('v', ascending=False)
signals['repeatSingle'] = {'n': int(len(rs)), 'v': r(rs.v.sum(), 0), 'list': [{'b': int(x.buyer), 's': int(x.win), 'n': int(x.n), 'v': r(x.v, 0)} for x in rs.head(25).itertuples()]}
signals['split'] = {'n': len(split), 'v': r(sum(x['sum'] for x in split), 0), 'list': split[:25]}
signals['cover'] = {'n': sum(1 for f in flags if 'cover' in f['f']), 'list': [f for f in flags if 'cover' in f['f']][:25]}
signals['rotation'] = {'n': sum(1 for f in flags if 'rotation' in f['f']), 'list': [f for f in flags if 'rotation' in f['f']][:25]}
signals['close'] = {'n': sum(1 for f in flags if 'close' in f['f']), 'list': [f for f in flags if 'close' in f['f']][:25]}
dec = sig[sig.smonth.fillna('').str.endswith('-12')]
signals['december'] = {'share': ov['decShareV'], 'v': r(dec.con.sum(), 0), 'n': int(len(dec))}

# ---------------------------------------------------------------- масиви лотів для браузера
MGI = {g: i for i, g in enumerate(MG)}
DIVI = {d: i for i, d in enumerate(DIVS)}
CATI = {c: i for i, c in enumerate(CATS)}
BTI = {b: i for i, b in enumerate(BTYPES)}
n = len(L)
maxs = int(max(1, SU.supplier.max() if len(SU) else 1))
assert maxs < 65535, 'постачальників забагато для Uint16'
cols = {
    'm': L.m.clip(0, 12).astype(np.uint8).values,
    'sm': L.sm.clip(0, 13).astype(np.uint8).values,
    'g': L.mg.map(MGI).fillna(0).astype(np.uint8).values,
    'c': L.cat.map(CATI).fillna(3).astype(np.uint8).values,
    'd': L['div'].map(DIVI).fillna(255).astype(np.uint8).values,
    't': L.btype.map(BTI).fillna(9).astype(np.uint8).values,
    'b': L.buyer.astype(np.uint16).values,
    'w': np.where(L.win == -1, 65535, L.win.clip(0, 65534)).astype(np.uint16),
    'nb': np.where(L.nbn.notna(), L.nbn.fillna(0).clip(0, 254), 255).astype(np.uint8),
    'v': L.con.astype(np.float32).values,
    's': np.where(L.cmp_ok, (L.sav * 10).round(), -32768).astype(np.int16),
    'f': ((L.nbn == 1).astype(int) * 1 + (L.lowr > 1.001).astype(int) * 2 + (L.ndisq > 0).astype(int) * 4 + L.vat_mis * 8 +
          L.status.isin(['unsuccessful', 'cancelled']).astype(int) * 16 + (L.ncompl > 0).astype(int) * 32).astype(np.uint8).values,
}
order = ['m', 'sm', 'g', 'c', 'd', 't', 'b', 'w', 'nb', 'v', 's', 'f']
buf = io.BytesIO()
layout = []
for k in order:
    a = np.ascontiguousarray(cols[k])
    pad = (-buf.tell()) % a.dtype.itemsize
    buf.write(b'\0' * pad)
    layout.append([k, str(a.dtype), buf.tell()])
    buf.write(a.tobytes())
raw_bytes = buf.getvalue()
(PUB / 'lots.bin').write_bytes(raw_bytes)
with gzip.open(PUB / 'lots.gz', 'wb', compresslevel=9) as f:
    f.write(raw_bytes)
# атрибути вузлів для підказок: замовники (тип, місце), постачальники (форма, звідки, розмір)
attrs = {'b': [[int(x.buyer), BTI.get(x.btype, 9), PLACES.index(x.place) if x.place in PLACES else 4] for x in BU.itertuples()],
         's': [[int(x.supplier), FORMS.index(x.form) if x.form in FORMS else 9, HOMES.index(x.home) if x.home in HOMES else 4,
                ['micro', 'sme', 'mid', 'large', ''].index(x.scale) if x.scale in ('micro', 'sme', 'mid', 'large') else 4] for x in SU.fillna('').itertuples()]}
(PUB / 'attrs.json').write_text(json.dumps(attrs, separators=(',', ':')), encoding='utf8')

# ---------------------------------------------------------------- CSV для завантаження
def write_csv(name, header, rows):
    with open(PUB / name, 'w', encoding='utf8', newline='') as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)


write_csv('pairs.csv', ['buyer', 'supplier', 'contracts', 'value_uah', 'competitive_value_uah', 'community'],
          [[f'B{a}', f'S{b}', int(nn), round(v), round(vc), int(memb2[idx[('b', int(a))]]) if ('b', int(a)) in idx and ('s', int(b)) in idx else '']
           for a, b, v, nn, vc in zip(E.buyer, E.win, E.v, E.n, E.vc)])
write_csv('cobidding_pairs.csv', ['supplier_a', 'supplier_b', 'joint_lots', 'wins_a', 'wins_b', 'median_price_gap'],
          [[f'S{a}', f'S{b}', co, wa, wb, '' if gap is None else round(gap, 4)] for a, b, co, wa, wb, gap in P])
CL = L[L.comp == 1]
write_csv('competitive_lots.csv', ['lot', 'month', 'method', 'category', 'cpv', 'buyer', 'buyer_type', 'expected_uah_3sf', 'bidders', 'winner',
                                   'contract_uah_3sf', 'price_drop_pct', 'winner_to_lowest', 'rejected_awards', 'status'],
          [[int(x.row), x.month, x.method, x.cat, x.cpv, f'B{x.buyer}', x.btype, '' if pd.isna(x.exp) else int(x.exp),
            '' if pd.isna(x.nbn) else int(x.nbn), '' if x.win == 0 else ('FOP' if x.win == -1 else f'S{x.win}'),
            int(x.con) if x.con > 0 else '', '' if pd.isna(x.sav) else x.sav, '' if pd.isna(x.lowr) else x.lowr, int(x.ndisq), x.status]
           for x in CL.itertuples()])
write_csv('buyers.csv', ['buyer', 'type', 'place', 'kind', 'contracts_uah', 'suppliers', 'hhi'],
          [[f'B{x.buyer}', x.btype, x.place, x.kind, round(float(buy_sp.get(x.buyer, 0))), int(buy_ns.get(x.buyer, 0)),
            r(hhi(E[E.buyer == x.buyer].v.values), 0) or ''] for x in BU.itertuples()])
write_csv('signals.csv', ['signal', 'buyer', 'supplier', 'supplier_b', 'detail', 'value_uah'],
          [['single_bid_open_1m', f'B{x["b"]}', f'S{x["s"]}', '', f'cpv {x["div"]}, month {x["m"]}', x['v']] for x in signals['singleBig']['list']] +
          [['winner_not_lowest', f'B{x["b"]}', f'S{x["s"]}', '', f'ratio {x["lowr"]}, rejected {x["nd"]}', x['v']] for x in signals['notLowest']['list']] +
          [['repeat_single_bid', f'B{x["b"]}', f'S{x["s"]}', '', f'{x["n"]} lots', x['v']] for x in signals['repeatSingle']['list']] +
          [['possible_splitting', f'B{x["b"]}', f'S{x["s"]}', '', f'cpv {x["cls"]}, {x["mon"]}, {x["n"]} contracts under {x["t"]}', x['sum']] for x in split[:25]] +
          [['always_together', '', f'S{x["a"]}', f'S{x["b"]}', f'{x["co"]} joint lots, wins {x["wa"]}:{x["wb"]}', ''] for x in signals['cover']['list']] +
          [['rotation', '', f'S{x["a"]}', f'S{x["b"]}', f'{x["co"]} joint lots, wins {x["wa"]}:{x["wb"]}', ''] for x in signals['rotation']['list']])

# ---------------------------------------------------------------- data.js
D = {
    'meta': {'region': 'vinnytsia', 'year': YEAR, 'retrieved': SRC['retrieved'][:10], 'snapshot': SRC['retrieved'][:10],
             'source': SRC['source'], 'feedRecords': SRC.get('feed_records'), 'feedPages': SRC.get('feed_pages'),
             'tendersFound': SRC.get('tenders_found'), 'fetchFail': SRC.get('fetch_fail'), 'methodsFound': SRC.get('methods_found'),
             'lotsDroppedCur': SRC.get('lots_dropped_currency'), 'test': bool(PRE)},
    'lists': {'mg': MG, 'cats': CATS, 'divs': DIVS, 'btypes': BTYPES, 'places': PLACES, 'forms': FORMS, 'homes': HOMES},
    'layout': {'n': n, 'cols': layout, 'bytes': len(raw_bytes)},
    'ov': ov, 'graph': {k: graph[k] for k in ('communities', 'modularity', 'coreRule', 'nCore', 'nEdges', 'nComponents')},
    'cobid': {'n': len(cnodes), 'pairs': len(P), 'markets': c_rows[:12], 'flagCounts': dict(Counter(x for f in flags for x in f['f'])),
              'pmin': PMIN, 'pairs5': sum(1 for p in P if p[2] >= 5)},
    'models': models, 'bunch': bunch, 'conc': conc, 'units': units, 'signals': signals,
    'cpvNames': {d: str(CPV[CPV.cpv.str.startswith(d)].sort_values('n', ascending=False).name_uk.iloc[0]) if (CPV.cpv.str.startswith(d)).any() else '' for d in DIVS},
}
OUT_JS.write_text('// Згенеровано prozorro-demo/analysis/analyze.py. Не редагувати вручну.\nexport const D = ' +
                  json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf8')
print('data.js', round(OUT_JS.stat().st_size / 1024), 'КБ; lots.gz', round((PUB / 'lots.gz').stat().st_size / 1024), 'КБ; graph.json',
      round((PUB / 'graph.json').stat().st_size / 1024), 'КБ; cobid.json', round((PUB / 'cobid.json').stat().st_size / 1024), 'КБ')
print(json.dumps({k: v for k, v in ov.items() if k not in ('byDiv', 'months', 'byBt', 'byMg')}, ensure_ascii=False))
print('моделі', json.dumps(models, ensure_ascii=False)[:1500])
print('пороги', [(b['t'], b['ratio'], b['justBelow'], b['justAbove']) for b in bunch])
print('сигнали', {k: v.get('n') for k, v in signals.items()})
print('концентрація', {k: v for k, v in conc.items() if k not in ('lorenz', 'list', 'hist', 'byBt')})
print('ціни', [(u['k'], u['n'], u['q'][2], u['ratio']) for u in units])
