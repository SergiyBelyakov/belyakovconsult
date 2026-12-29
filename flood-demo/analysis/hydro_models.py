"""Гідрологічні моделі для демо весняної повені: GR4J (Perrin et al., 2003) і сніговий модуль CemaNeige (Valéry et al.,
2014) за схемою airGR, евапотранспірація за Oudin et al. (2005), метрики NSE і KGE (Gupta et al., 2009).
Усі потоки в мм/добу на площу басейну."""
import math
import numpy as np

try:
    from numba import njit
except Exception:  # без numba працює повільніше
    def njit(*a, **k):
        def w(f):
            return f
        return w if not a or not callable(a[0]) else a[0]

NH = 40


def oudin_pet(tmean, doy, lat_deg):
    """Потенційна евапотранспірація (мм/добу) за Oudin: Re/(λρ) · (T + 5)/100, якщо T + 5 > 0."""
    lat = math.radians(lat_deg)
    dr = 1 + 0.033 * np.cos(2 * np.pi * doy / 365)
    dec = 0.409 * np.sin(2 * np.pi * doy / 365 - 1.39)
    ws = np.arccos(np.clip(-np.tan(lat) * np.tan(dec), -1, 1))
    re = 24 * 60 / np.pi * 0.0820 * dr * (ws * np.sin(lat) * np.sin(dec) + np.cos(lat) * np.cos(dec) * np.sin(ws))  # МДж/м²/добу
    return np.where(tmean + 5 > 0, re / 2.45 * (tmean + 5) / 100, 0.0)


def solid_fraction(tmin, tmax):
    """Частка твердих опадів (функція Hydrotel, як у airGR для низин): 1 при Tmax ≤ 0, 0 при Tmin ≥ 0."""
    f = np.where(tmax <= 0, 1.0, np.where(tmin >= 0, 0.0, 1 - tmax / np.maximum(tmax - tmin, 1e-6)))
    return np.clip(f, 0, 1)


@njit(cache=True)
def _ss1(t, x4):
    if t <= 0:
        return 0.0
    if t < x4:
        return (t / x4) ** 2.5
    return 1.0


@njit(cache=True)
def _ss2(t, x4):
    if t <= 0:
        return 0.0
    if t < x4:
        return 0.5 * (t / x4) ** 2.5
    if t < 2 * x4:
        return 1 - 0.5 * (2 - t / x4) ** 2.5
    return 1.0


@njit(cache=True)
def run(P, T, E, fsol, x1, x2, x3, x4, ctg, kf, gthr, snow):
    """Повертає (Q, G, Gratio): стік мм/добу, сніговий запас мм, частка снігового покриву моделі (0..1)."""
    n = P.shape[0]
    Q = np.zeros(n); G = np.zeros(n); GR = np.zeros(n)
    uh1 = np.zeros(NH); uh2 = np.zeros(2 * NH)
    for i in range(NH):
        uh1[i] = _ss1(i + 1, x4) - _ss1(i, x4)
    for i in range(2 * NH):
        uh2[i] = _ss2(i + 1, x4) - _ss2(i, x4)
    st1 = np.zeros(NH); st2 = np.zeros(2 * NH)
    S = 0.3 * x1; R = 0.5 * x3
    g = 0.0; etg = 0.0
    for t in range(n):
        p = P[t]
        if snow:
            psol = fsol[t] * p; pliq = p - psol
            g += psol
            etg = ctg * etg + (1 - ctg) * T[t]
            if etg > 0:
                etg = 0.0
            pot = 0.0
            if etg == 0.0 and T[t] > 0:
                pot = min(g, kf * T[t])
            gr = min(g / gthr, 1.0) if gthr > 0 else 0.0
            melt = (0.9 * gr + 0.1) * pot
            g -= melt
            p = pliq + melt
            G[t] = g; GR[t] = min(g / gthr, 1.0) if gthr > 0 else 0.0
        e = E[t]
        if p >= e:
            pn = p - e; en = 0.0
            ws = min(pn / x1, 13.0)
            tws = math.tanh(ws)
            ps = x1 * (1 - (S / x1) ** 2) * tws / (1 + S / x1 * tws)
            S += ps
            es = 0.0
        else:
            en = e - p; pn = 0.0; ps = 0.0
            ws = min(en / x1, 13.0)
            tws = math.tanh(ws)
            es = S * (2 - S / x1) * tws / (1 + (1 - S / x1) * tws)
            S -= es
        sr = S / x1
        perc = S * (1 - (1 + (4.0 / 9.0 * sr) ** 4) ** -0.25)
        S -= perc
        pr = perc + (pn - ps)
        p1 = pr * 0.9; p2 = pr * 0.1
        for k in range(NH - 1):
            st1[k] = st1[k + 1] + uh1[k] * p1
        st1[NH - 1] = uh1[NH - 1] * p1
        for k in range(2 * NH - 1):
            st2[k] = st2[k + 1] + uh2[k] * p2
        st2[2 * NH - 1] = uh2[2 * NH - 1] * p2
        exch = x2 * (R / x3) ** 3.5
        R = R + st1[0] + exch
        if R < 0:
            R = 0.0
        rr = R / x3
        qr = R * (1 - (1 + rr ** 4) ** -0.25)
        R -= qr
        qd = max(0.0, st2[0] + exch)
        Q[t] = qr + qd
    return Q, G, GR


def nse(o, s):
    m = np.isfinite(o) & np.isfinite(s)
    o, s = o[m], s[m]
    return float(1 - np.sum((s - o) ** 2) / np.sum((o - o.mean()) ** 2))


def kge(o, s):
    m = np.isfinite(o) & np.isfinite(s)
    o, s = o[m], s[m]
    r = np.corrcoef(o, s)[0, 1]
    a = s.std() / o.std(); b = s.mean() / o.mean()
    return float(1 - math.sqrt((r - 1) ** 2 + (a - 1) ** 2 + (b - 1) ** 2)), float(r), float(a), float(b)


def calibrate(P, T, E, fsol, Qobs, mask, gthr, snow=True, scf_obs=None, scf_mask=None, w_scf=0.25, seed=1, maxiter=120):
    """Калібрування differential evolution на KGE стоку (і, якщо задано, на KGE частки снігового покриву MODIS)."""
    from scipy.optimize import differential_evolution
    bounds = [(10, 1500), (-6, 4), (10, 1000), (0.5, 20)]
    if snow:
        bounds += [(0.0, 1.0), (0.5, 12.0)]

    def f(x):
        if snow:
            q, g, gr = run(P, T, E, fsol, x[0], x[1], x[2], x[3], x[4], x[5], gthr, True)
        else:
            q, g, gr = run(P, T, E, fsol, x[0], x[1], x[2], x[3], 0.0, 0.0, 1.0, False)
        k = kge(Qobs[mask], q[mask])[0]
        if scf_obs is not None:
            ks = kge(scf_obs[scf_mask], gr[scf_mask])[0]
            return -((1 - w_scf) * k + w_scf * ks)
        return -k

    r = differential_evolution(f, bounds, seed=seed, maxiter=maxiter, popsize=15, tol=1e-6, polish=False, updating='deferred', workers=1)
    return r.x, -r.fun
