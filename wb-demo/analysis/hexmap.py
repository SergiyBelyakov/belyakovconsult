# Гекс-карта: кожна економіка — один шестикутник у своїй частині світу.
# 1) проекція Equal Earth координат столиць; 2) розштовхування кіл (Дорлінг) з притяганням до місця;
# 3) прив'язка до гексагональної сітки задачею призначення (scipy linear_sum_assignment).
import numpy as np
from scipy.optimize import linear_sum_assignment
def equal_earth(lon, lat):
    A1, A2, A3, A4 = 1.340264, -0.081106, 0.000893, 0.003796
    lam, phi = np.radians(lon), np.radians(lat)
    th = np.arcsin(np.sqrt(3) / 2 * np.sin(phi))
    x = 2 * np.sqrt(3) * lam * np.cos(th) / (3 * (9 * A4 * th**8 + 7 * A3 * th**6 + 3 * A2 * th**2 + A1))
    y = th * (A4 * th**8 + A3 * th**6 + A2 * th**2 + A1)
    return x, y
def layout(lons, lats, r=0.052, iters=600, seed=1):
    x, y = equal_earth(np.array(lons), np.array(lats))
    P0 = np.column_stack([x, -y])  # y вниз
    P = P0.copy(); n = len(P)
    rng = np.random.default_rng(seed); P += rng.normal(0, 1e-4, P.shape)
    for it in range(iters):
        d = P[:, None, :] - P[None, :, :]
        dist = np.sqrt((d**2).sum(-1)) + np.eye(n)
        ov = np.clip(2 * r - dist, 0, None); np.fill_diagonal(ov, 0)
        push = (d / dist[..., None] * ov[..., None]).sum(1) * 0.5
        P += push + (P0 - P) * 0.02
    # гекс-сітка з кроком 2r (pointy-top): x = 2r*(c + 0.5*(row%2)), y = sqrt(3)*r*row
    s = 2 * r; h = np.sqrt(3) * r
    rows = np.arange(np.floor(P[:, 1].min() / h) - 3, np.ceil(P[:, 1].max() / h) + 4)
    cols = np.arange(np.floor(P[:, 0].min() / s) - 3, np.ceil(P[:, 0].max() / s) + 4)
    cells = np.array([(c, rr) for rr in rows for c in cols])
    cx = s * (cells[:, 0] + 0.5 * (cells[:, 1] % 2)); cy = h * cells[:, 1]
    cost = (P[:, 0, None] - cx[None, :])**2 + (P[:, 1, None] - cy[None, :])**2
    ri, ci = linear_sum_assignment(cost)
    out = np.zeros((n, 2), int); out[ri] = cells[ci].astype(int)
    # нормування до 0
    out[:, 0] -= out[:, 0].min(); 
    row0 = out[:, 1].min(); out[:, 1] -= row0
    if row0 % 2: out[:, 0] += 0  # парність рядка зберігається для зсуву: передамо row0
    return out, int(row0 % 2)
