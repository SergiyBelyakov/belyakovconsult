"""Напрямки стоку D8 заповненням западин за пріоритетом (Barnes et al., 2014): кожна комірка має шлях до краю сітки.
Замінює pysheds: там на цьому рельєфі (5832 × 4061) русло Дністра обривалося всередині сітки нижче Галича."""
import heapq
import numpy as np
from numba import njit

DI = np.array([-1, -1, 0, 1, 1, 1, 0, -1]); DJ = np.array([0, 1, 1, 1, 0, -1, -1, -1])


@njit(cache=False)
def receivers(z):
    """Приймач кожної комірки (індекс, -1 на краю) і порядок обходу від краю всередину."""
    H, W = z.shape; n = H * W
    f = z.astype(np.float64).copy(); par = np.full(n, -1, np.int32); seen = np.zeros(n, np.uint8); order = np.empty(n, np.int32)
    q = [(0.0, 0, 0)]; q.pop(); c = 0
    for i in range(H):
        for j in range(W):
            if i == 0 or j == 0 or i == H - 1 or j == W - 1:
                heapq.heappush(q, (f[i, j], c, i * W + j)); c += 1; seen[i * W + j] = 1
    m = 0
    while q:
        v, _, k = heapq.heappop(q); order[m] = k; m += 1; i, j = k // W, k % W
        for d in range(8):
            a, b = i + DI[d], j + DJ[d]
            if 0 <= a < H and 0 <= b < W and not seen[a * W + b]:
                l = a * W + b; seen[l] = 1; par[l] = k
                if f[a, b] < v:
                    f[a, b] = v
                heapq.heappush(q, (f[a, b], c, l)); c += 1
    # на схилах стік іде найкрутішим спуском, на рівних і заповнених ділянках за порядком заповнення
    for i in range(1, H - 1):
        for j in range(1, W - 1):
            best = 0.0; r = -1
            for d in range(8):
                s = (f[i, j] - f[i + DI[d], j + DJ[d]]) / (1.0 if d % 2 == 0 else 1.4142135623730951)
                if s > best:
                    best = s; r = (i + DI[d]) * W + j + DJ[d]
            if r >= 0:
                par[i * W + j] = r
    return par, order


@njit(cache=False)
def topo(par):
    """Порядок «від гирла до витоку» за кількістю приток (у разі рівних висот порядок заповнення не годиться)."""
    n = len(par); deg = np.zeros(n, np.int32)
    for k in range(n):
        if par[k] >= 0:
            deg[par[k]] += 1
    st = np.empty(n, np.int32); t = 0
    for k in range(n):
        if deg[k] == 0:
            st[t] = k; t += 1
    i = 0
    while i < t:
        p = par[st[i]]; i += 1
        if p >= 0:
            deg[p] -= 1
            if deg[p] == 0:
                st[t] = p; t += 1
    return st[:t][::-1].copy()


@njit(cache=False)
def accumulate(par, up):
    a = np.ones(len(par), np.int32)
    for k in up[::-1]:
        if par[k] >= 0:
            a[par[k]] += a[k]
    return a


@njit(cache=False)
def catchment(par, up, outlet):
    m = np.zeros(len(par), np.uint8); m[outlet] = 1
    for k in up:
        if par[k] >= 0 and m[par[k]]:
            m[k] = 1
    return m


@njit(cache=False)
def hand(par, up, z, chan):
    """Висота над найближчим руслом за напрямком стоку."""
    b = np.full(len(par), np.nan, np.float32); z = z.ravel(); h = np.full(len(par), np.nan, np.float32)
    for k in up:
        b[k] = z[k] if chan[k] else (b[par[k]] if par[k] >= 0 else np.nan)
        h[k] = z[k] - b[k]
    return h
