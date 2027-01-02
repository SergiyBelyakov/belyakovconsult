"""Незалежна перевірка за виміряним: щоденна витрата поста Krościenko на Стривігорі (IMGW-PIB), притоці верхнього
Дністра. Це єдиний відкритий щоденний ряд у басейні, який знайдено. Порівнюється час найбільшого піку кожного
гідрологічного року: пік у Заліщиках має прийти за кілька днів після піку в Карпатах."""
import numpy as np
import pandas as pd
import data_dn as dn

NEAR = 7


def run(FL, r):
    s = dn.strwiaz()
    if s is None:
        return None
    mon = lambda x: x.resample('ME').mean()
    out = {'name': 'Krościenko', 'river': 'Strwiąż', 'n': int(s.notna().sum()), 'start': str(s.index[0].date()), 'end': str(s.index[-1].date()), 'near': NEAR, 'years': []}
    for k in ['google26', 'geoglows']:
        out[k] = {'rMonth': r(mon(s).corr(mon(FL[k].reindex(s.index))), 2)}
    for y in range(2001, 2026):
        a, b = f'{y - 1}-11-01', f'{y}-10-31'
        w = s[a:b]
        if w.notna().sum() < 300:
            continue
        row = {'y': y, 'q': r(w.max(), 1), 'd': str(w.idxmax().date())}
        for k in ['google26', 'geoglows']:
            row[k] = int((FL[k][a:b].idxmax() - w.idxmax()).days)
        out['years'].append(row)
    for k in ['google26', 'geoglows']:
        out[k]['match'] = int(sum(1 for x in out['years'] if 0 <= x[k] <= NEAR))
    out['nYears'] = len(out['years'])
    # середня витрата 2013-2025 проти 2002-2013: виміряна притока і реконструкції Заліщиків
    chg = lambda x: r(x['2013-11-01':'2025-10-31'].mean() / x['2002-11-01':'2013-10-31'].mean() - 1, 3)
    out['change'] = {'strwiaz': chg(s), 'google26': chg(FL.google26), 'geoglows': chg(FL.geoglows)}
    return out
