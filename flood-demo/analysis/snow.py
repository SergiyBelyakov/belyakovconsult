"""Сніг у басейні Бебжі: частка снігового покриву MODIS (Terra, Aqua, разом, після заповнення хмар), перевірка MODIS
за висотою снігу на станціях IMGW, дата сходу снігу, зв'язок снігу зими з весняним піком стоку."""
import datetime as dt
import numpy as np
import pandas as pd
from common import RAW

STATES = ['snow40', 'snow10', 'land', 'cloud', 'other']


def winters():
    out = {}
    for p in sorted((RAW / 'modis').glob('*.npz')):
        y = int(p.stem.split('_')[0])
        if y in out and '_cube' not in p.stem:
            continue
        out[y] = p
    return out


def load_modis():
    """Щоденна частка снігу в басейні: сира (для кожного датчика й разом) і після заповнення хмар; ліс і відкрите."""
    rows = []
    for y, p in winters().items():
        z = np.load(p)
        days = [dt.date.fromordinal(int(o)) for o in z['days']]
        st = z['stats'].astype(float); gf = z['stats_gf'].astype(float)
        for k, d in enumerate(days):
            r = {'date': pd.Timestamp(d), 'winter': y}
            for si, sn in enumerate(['terra', 'aqua', 'comb']):
                s = st[k, si, 0]; tot = s.sum(); clear = s[:3].sum()
                r[f'{sn}_clear'] = clear / tot if tot else np.nan
                r[f'{sn}_scf10'] = (s[0] + s[1]) / clear if clear else np.nan
                r[f'{sn}_scf40'] = s[0] / clear if clear else np.nan
            for zi, zn in enumerate(['basin', 'forest', 'open']):
                s = gf[k, zi]; tot = s.sum(); clear = s[:3].sum()
                r[f'gf_{zn}_clear'] = clear / tot if tot else np.nan
                r[f'gf_{zn}_scf10'] = (s[0] + s[1]) / clear if clear else np.nan
                r[f'gf_{zn}_scf40'] = s[0] / clear if clear else np.nan
            r['n_img'] = int(z['nimg'][0])
            rows.append(r)
    return pd.DataFrame(rows).set_index('date').sort_index()


def scf_daily(m, col='gf_basin_scf10', clear_col='gf_basin_clear', min_clear=0.5, max_gap=10):
    """Ряд частки снігу на кожен день: дні, де ясно щонайменше 50% басейну, і лінійна інтерполяція між ними
    у межах зими (до 10 днів); з червня по жовтень снігу немає (0)."""
    s = m[col].where(m[clear_col] >= min_clear)
    out = []
    for y, g in s.groupby(m.winter):
        out.append(g.interpolate(limit=max_gap, limit_area='inside'))
    s = pd.concat(out)
    full = pd.Series(0.0, index=pd.date_range(m.index.min(), m.index.max()))
    inwin = full.index.month.isin([11, 12, 1, 2, 3, 4, 5])
    full[inwin] = np.nan
    full.loc[s.index] = s
    return full


def station_validation(met, coords):
    """MODIS проти висоти снігу на станціях: сніг, якщо висота ≥ 1 см; лише ясні пікселі (центральний піксель 3 × 3)."""
    snow = met.dropna(subset=['snow']).groupby(['code', 'date']).snow.max()
    rows = []
    for y, p in winters().items():
        z = np.load(p)
        days = [pd.Timestamp(dt.date.fromordinal(int(o))) for o in z['days']]
        codes = [str(c) for c in z['st_codes']]
        S = z['st_state'][:, :, :, 4]                  # день, станція, датчик
        for j, c in enumerate(codes):
            for k, d in enumerate(days):
                v = snow.get((c, d))
                if v is None or not np.isfinite(v):
                    continue
                t, a = int(S[k, j, 0]), int(S[k, j, 1])
                rows.append((y, c, d, float(v), t, a))
    v = pd.DataFrame(rows, columns=['winter', 'code', 'date', 'depth', 'terra', 'aqua'])
    v['comb'] = np.minimum(v.terra, v.aqua)
    return v


def confusion(v, sensor, thr):
    """thr 10: сніг = стан 0 або 1 (NDSI ≥ 0,1); thr 40: сніг = стан 0 (NDSI ≥ 0,4)."""
    s = v[sensor]
    clear = s <= 2
    msnow = (s == 0) | ((s == 1) & (thr == 10))
    truth = v.depth >= 1
    c = clear
    tp = int((c & msnow & truth).sum()); fn = int((c & ~msnow & truth).sum())
    fp = int((c & msnow & ~truth).sum()); tn = int((c & ~msnow & ~truth).sum())
    n = tp + fn + fp + tn
    thin = c & truth & (v.depth < 5)
    return {'n': n, 'clear_share': round(float(c.mean()), 4), 'acc': round((tp + tn) / n, 4) if n else None,
            'omission': round(fn / (tp + fn), 4) if tp + fn else None, 'commission': round(fp / (fp + tn), 4) if fp + tn else None,
            'omission_thin': round(float((thin & ~msnow).sum() / max(1, thin.sum())), 4),
            'omission_thick': round(float((c & truth & (v.depth >= 5) & ~msnow).sum() / max(1, (c & truth & (v.depth >= 5)).sum())), 4),
            'tp': tp, 'fn': fn, 'fp': fp, 'tn': tn}


def melt_date(s, year, thr=0.5):
    """Останній день весни (1 січня ... 31 травня) з часткою снігу ≥ thr."""
    w = s[(s.index >= f'{year}-01-01') & (s.index <= f'{year}-05-31')]
    w = w[w >= thr]
    return w.index.max() if len(w) else None
