"""Перевірка власної GWR (gwr.py) проти mgwr на синтетичних даних з просторово змінними коефіцієнтами.
Запуск: python3 gwr-demo/analysis/test_gwr.py   (потрібні mgwr і libpysal)"""
import sys, time
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
from gwr import GWR, ols

rng = np.random.default_rng(42)
side = 36
u, v = np.meshgrid(np.arange(side), np.arange(side))
coords = np.column_stack([u.ravel() * 250.0, v.ravel() * 250.0])
n = len(coords)
x1 = rng.normal(size=n); x2 = 0.6 * x1 + rng.normal(size=n) * 0.8
b0 = 3 + (u.ravel() + v.ravel()) / 12
b1 = 1 + u.ravel() / 12
b2 = -1 + np.sin(v.ravel() / 6)
y = b0 + b1 * x1 + b2 * x2 + rng.normal(scale=0.5, size=n)
X = np.column_stack([x1, x2])

t0 = time.time()
g = GWR(coords, y, X)
bw, cache = g.select_bw()
r = g.fit(bw)
t1 = time.time()
print('власна GWR: bw', bw, 'AICc', round(r['aicc'], 3), 'trS', round(r['trS'], 3), 'R2', round(r['R2'], 4), 'час', round(t1 - t0, 2), 'с')

from mgwr.gwr import GWR as MGWR
from mgwr.sel_bw import Sel_BW
t0 = time.time()
sel = Sel_BW(coords, y.reshape(-1, 1), X, kernel='bisquare', fixed=False)
mbw = sel.search(criterion='AICc')
m = MGWR(coords, y.reshape(-1, 1), X, mbw, kernel='bisquare', fixed=False).fit()
t1 = time.time()
print('mgwr: bw', mbw, 'AICc', round(m.aicc, 3), 'trS', round(m.tr_S, 3), 'R2', round(m.R2, 4), 'час', round(t1 - t0, 2), 'с')
r2 = g.fit(int(mbw))
print('на однаковому bw', int(mbw), ': AICc власна', round(r2['aicc'], 4), 'mgwr', round(m.aicc, 4))
print('  max |Δβ|', float(np.abs(r2['beta'] - m.params).max()), 'max |Δse|', float(np.abs(r2['se'] - m.bse).max()),
      'max |ΔlocalR2|', float(np.abs(r2['localR2'] - m.localR2.ravel()).max()))
print('  tcrit власна', round(r2['tcrit'], 4), 'mgwr', round(float(m.critical_tval()), 4))
o = ols(y, X)
print('OLS R2', round(o['R2'], 4), 'AICc', round(o['aicc'], 3))
