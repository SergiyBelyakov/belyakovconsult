"""Геозважена регресія (GWR) з адаптивним біквадратним ядром: швидка реалізація на k найближчих сусідах (cKDTree).

Формули ті самі, що в mgwr (Fotheringham, Brunsdon, Charlton 2002; Oshan, Li, Kang, Wolf, Fotheringham 2019):
  ваги w_ij = (1 - (d_ij / b_i)^2)^2 для d_ij < b_i, де b_i відстань до bw-го найближчого сусіда (сама точка перша);
  β_i = (Xᵀ W_i X)⁻¹ Xᵀ W_i y;  S_ii = x_iᵀ (Xᵀ W_i X)⁻¹ x_i;  tr(S) = Σ S_ii;
  σ² = RSS / (n - tr(S));  se(β_i) = sqrt(σ² · diag(C_i C_iᵀ)), C_i = (Xᵀ W_i X)⁻¹ Xᵀ W_i;
  AICc = -2·llf + 2n(tr(S) + 1) / (n - tr(S) - 2), llf = -n/2 · (ln(2π·RSS/n) + 1);
  поправка на множинні перевірки (da Silva, Fotheringham 2016): α_adj = α · p / tr(S), t_crit з n - 1 ступенями свободи.
Перевірка: test_gwr.py порівнює з mgwr на синтетичних даних.
"""
import numpy as np
from scipy.spatial import cKDTree
from scipy import stats

EPS = 1.0000001          # як у mgwr: bw-й сусід отримує малу додатну вагу


class GWR:
    def __init__(self, coords, y, X, chunk=400, rcond=1e-8, degen_var=0.0025):
        self.coords = np.asarray(coords, float)
        self.y = np.asarray(y, float).reshape(-1)
        X = np.asarray(X, float)
        self.X = np.column_stack([np.ones(len(self.y)), X])      # з вільним членом
        self.n, self.p = self.X.shape
        self.gvar = self.X[:, 1:].var(0)
        self.tree = cKDTree(self.coords)
        self.chunk = chunk
        self.rcond = rcond
        self.degen_var = degen_var       # локальна зважена дисперсія ознаки (у частках загальної), нижче якої коефіцієнт не оцінюється

    def _neighbors(self, idx, bw):
        d, j = self.tree.query(self.coords[idx], k=int(bw))
        b = d[:, -1:] * EPS
        w = (1.0 - (d / np.maximum(b, 1e-12)) ** 2) ** 2
        w[d >= b] = 0.0
        return j, w

    def _local(self, idx, bw, full=False):
        """Локальні регресії для точок idx: бети, вплив S_ii і (за потреби) дисперсійні множники та локальні R²."""
        j, w = self._neighbors(idx, bw)
        Xn = self.X[j]                                   # m × k × p
        yn = self.y[j]                                   # m × k
        XtW = Xn * w[:, :, None]
        A = np.einsum('mkp,mkq->mpq', XtW, Xn)           # Xᵀ W X
        bvec = np.einsum('mkp,mk->mp', XtW, yn)          # Xᵀ W y
        # псевдообернена з порогом сингулярних чисел: для добре обумовлених околів збігається з (XᵀWX)⁻¹ (як у mgwr),
        # а там, де ознака майже стала (у лісі немає забудови), не дає вибухових коефіцієнтів; такі коефіцієнти
        # позначаються як неоцінювані (degen)
        Ainv = np.linalg.pinv(A, rcond=self.rcond, hermitian=True)
        beta = np.einsum('mpq,mq->mp', Ainv, bvec)
        xi = self.X[idx]
        infl = np.einsum('mp,mpq,mq->m', xi, Ainv, xi)   # w_ii = 1: сама точка в центрі ядра
        out = {'beta': beta, 'infl': infl}
        if full:
            sw = w.sum(1, keepdims=True)
            mu = (w[:, :, None] * Xn).sum(1) / sw
            var = (w[:, :, None] * (Xn - mu[:, None, :]) ** 2).sum(1) / sw
            out['degen'] = var[:, 1:] < self.degen_var * self.gvar   # ознака майже без розкиду в околі
            B = np.einsum('mkp,mk,mkq->mpq', Xn, w ** 2, Xn)          # Xᵀ W² X
            CCT = np.einsum('mpq,mqr,mrs->mps', Ainv, B, Ainv)
            out['cct'] = np.einsum('mpp->mp', CCT)
            out['cctm'] = CCT                                # повна матриця: похибки лінійних комбінацій коефіцієнтів
            out['nb'] = (j, w)
            # локальне число обумовленості (Wheeler 2007): стовпці √W·X нормовано до одиничної довжини
            Z = Xn * np.sqrt(w)[:, :, None]
            Z = Z / np.maximum(np.linalg.norm(Z, axis=1, keepdims=True), 1e-12)
            s = np.linalg.svd(Z, compute_uv=False)
            out['cn'] = s[:, 0] / np.maximum(s[:, -1], 1e-12)
        return out

    def _run(self, bw, full=False):
        n = self.n
        beta = np.zeros((n, self.p)); infl = np.zeros(n)
        extra = {k: [] for k in ('cct', 'cctm', 'cn', 'degen')} if full else None
        nbs = []
        for s in range(0, n, self.chunk):
            idx = np.arange(s, min(n, s + self.chunk))
            o = self._local(idx, bw, full)
            beta[idx] = o['beta']; infl[idx] = o['infl']
            if full:
                for k in extra:
                    extra[k].append(o[k])
                nbs.append((idx, o['nb']))
        yhat = (self.X * beta).sum(1)
        resid = self.y - yhat
        rss = float(resid @ resid)
        trS = float(infl.sum())
        llf = -0.5 * n * (np.log(2 * np.pi * rss / n) + 1)
        aicc = -2 * llf + 2 * n * (trS + 1) / (n - trS - 2)
        res = {'bw': int(bw), 'beta': beta, 'yhat': yhat, 'resid': resid, 'rss': rss, 'trS': trS, 'aicc': float(aicc), 'llf': float(llf)}
        if full:
            for k in extra:
                res[k] = np.concatenate(extra[k])
            sigma2 = rss / (n - trS)
            res['sigma2'] = sigma2
            res['se'] = np.sqrt(res['cct'] * sigma2)
            res['t'] = beta / res['se']
            tss = float(((self.y - self.y.mean()) ** 2).sum())
            res['R2'] = 1 - rss / tss
            res['adjR2'] = 1 - (1 - res['R2']) * (n - 1) / (n - trS - 1)
            res['adj_alpha'] = 0.05 * self.p / trS
            res['tcrit'] = float(stats.t.ppf(1 - res['adj_alpha'] / 2, n - 1))
            # локальне R² як у mgwr (FBC 2002, (9.8)-(9.10)): зважена сума квадратів відхилень від локального зваженого
            # середнього і зважена сума квадратів залишків GWR у тому самому околі
            lr2 = np.zeros(n)
            for idx, (j, w) in nbs:
                ybar = (w * self.y[j]).sum(1) / np.maximum(w.sum(1), 1e-12)
                tss_i = (w * (self.y[j] - ybar[:, None]) ** 2).sum(1)
                rss_i = (w * resid[j] ** 2).sum(1)
                lr2[idx] = (tss_i - rss_i) / np.maximum(tss_i, 1e-12)
            res['localR2'] = lr2
        return res

    def aicc(self, bw):
        return self._run(bw)['aicc']

    def select_bw(self, bw_min=None, bw_max=None, tol=1.0, max_iter=60, log=None):
        """Золотий перетин за AICc на цілих кількостях сусідів (як Sel_BW у mgwr: межі 40 + 2p ... n)."""
        a = bw_min or (40 + 2 * (self.p - 1))
        c = bw_max or self.n
        cache = {}

        def f(b):
            b = int(round(b))
            if b not in cache:
                cache[b] = self.aicc(b)
                if log:
                    log(f'    bw {b}: AICc {cache[b]:.2f}')
            return cache[b]
        delta = 0.38197
        b = a + delta * abs(c - a)
        d = c - delta * abs(c - a)
        it = 0
        while abs(c - a) > tol and it < max_iter:
            it += 1
            if f(b) <= f(d):
                c, d = d, b
                b = a + delta * abs(c - a)
            else:
                a, b = b, d
                d = c - delta * abs(c - a)
        best = min(cache, key=cache.get)
        return best, cache

    def fit(self, bw):
        return self._run(bw, full=True)


def ols(y, X):
    """Звичайна регресія з вільним членом: коефіцієнти, стандартні похибки, t, p, R², AICc як у mgwr для OLS."""
    y = np.asarray(y, float); X1 = np.column_stack([np.ones(len(y)), np.asarray(X, float)])
    n, p = X1.shape
    XtX_inv = np.linalg.inv(X1.T @ X1)
    beta = XtX_inv @ X1.T @ y
    resid = y - X1 @ beta
    rss = float(resid @ resid)
    sigma2 = rss / (n - p)
    se = np.sqrt(np.diag(XtX_inv) * sigma2)
    t = beta / se
    pv = 2 * stats.t.sf(np.abs(t), n - p)
    tss = float(((y - y.mean()) ** 2).sum())
    llf = -0.5 * n * (np.log(2 * np.pi * rss / n) + 1)
    aicc = -2 * llf + 2 * n * (p + 1) / (n - p - 2)
    return {'beta': beta, 'se': se, 't': t, 'p': pv, 'resid': resid, 'yhat': X1 @ beta, 'R2': 1 - rss / tss,
            'adjR2': 1 - (rss / tss) * (n - 1) / (n - p), 'aicc': float(aicc), 'rss': rss, 'sigma2': sigma2}


def combo(res, a):
    """Лінійна комбінація локальних коефіцієнтів a·β_i: значення, похибка і t (для сумарних ефектів)."""
    a = np.asarray(a, float)
    val = res['beta'] @ a
    se = np.sqrt(np.maximum(np.einsum('p,mpq,q->m', a, res['cctm'], a) * res['sigma2'], 0))
    return val, se, val / np.maximum(se, 1e-12)


def vif(X):
    X = np.asarray(X, float)
    out = []
    for j in range(X.shape[1]):
        others = np.delete(X, j, axis=1)
        r = ols(X[:, j], others)
        out.append(1.0 / max(1e-12, 1 - r['R2']))
    return out


def morans_i(z, coords, k=8, perms=199, seed=0):
    """Глобальний I Морана з вагами k найближчих сусідів (рядкова стандартизація) і перестановочним p."""
    z = np.asarray(z, float) - np.mean(z)
    tree = cKDTree(coords)
    _, j = tree.query(coords, k=k + 1)
    j = j[:, 1:]
    num = (z[:, None] * z[j]).mean(1).sum()
    den = (z ** 2).sum()
    I = len(z) / len(z) * num / den          # рядкова стандартизація: S0 = n
    rng = np.random.default_rng(seed)
    sims = np.empty(perms)
    for s in range(perms):
        zp = rng.permutation(z)
        sims[s] = (zp[:, None] * zp[j]).mean(1).sum() / den
    p = (1 + (sims >= I).sum()) / (perms + 1) if I >= 0 else (1 + (sims <= I).sum()) / (perms + 1)
    zscore = (I - sims.mean()) / sims.std(ddof=1)
    return {'I': float(I), 'p': float(p), 'z': float(zscore), 'EI': -1.0 / (len(z) - 1)}
