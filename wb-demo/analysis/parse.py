"""Сирі вибірки World Development Indicators (raw/) у словник для analyze.py.

raw/meta.psv: iso3|назва|регіон|група доходу|тип кредитування|широта|довгота (217 економік).
raw/panel_*.txt: рядок на індикатор і рік, «КОД РІК ISO:значення ...» (тривалість життя, ВВП за ПКС, населення в тис.).
raw/cross.txt: рядок на індикатор, «КОД ISO:рік:значення ...» (останнє непорожнє значення, mrnev=1).
Вибірки зроблено через API Світового банку (api.worldbank.org/v2 і Data360) у грудні 2026 року.
"""
import collections
from pathlib import Path

R = Path(__file__).resolve().parent / 'raw'


def _panel(fn):
    out = {}
    for line in open(R / fn, encoding='utf8'):
        parts = line.split()
        if not parts:
            continue
        code, year, d = parts[0], int(parts[1]), {}
        for it in parts[2:]:
            k, v = it.split(':')
            d[k] = None if v == 'NA' else float(v)
        out[f'{code}|{year}'] = d
    return out


def load(verbose=False):
    meta = {}
    for line in open(R / 'meta.psv', encoding='utf8'):
        p = line.rstrip('\n').split('|')
        if len(p) < 7:
            continue
        meta[p[0]] = dict(name=p[1], region=p[2], income=p[3], lending=p[4], lat=float(p[5]) if p[5] else None, lon=float(p[6]) if p[6] else None)
    panel = {}
    for fn in ['panel_le.txt', 'panel_gdp.txt', 'panel_pop.txt']:
        panel.update(_panel(fn))
    cross = {}
    for line in open(R / 'cross.txt', encoding='utf8'):
        parts = line.split()
        if not parts:
            continue
        d = {}
        for it in parts[1:]:
            k, y, v = it.split(':')
            d[k] = (int(y), float(v))
        cross[parts[0]] = d
    if verbose:
        for key, d in sorted(panel.items()):
            print(key, 'n =', sum(1 for k in meta if d.get(k) is not None))
        for c, d in cross.items():
            print(c, 'n =', len(d), 'роки', collections.Counter(y for y, v in d.values()).most_common(4))
    return {'meta': meta, 'panel': panel, 'cross': cross}


if __name__ == '__main__':
    load(verbose=True)
