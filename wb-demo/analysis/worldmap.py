"""Карта світу для демо: контури країн у проєкції Equal Earth як шляхи SVG.

Джерело: Natural Earth (суспільне надбання). Усі країни з ne_50m_admin_0_countries, а Україна й Росія з файлу
ne_10m_admin_0_countries_ukr (точка зору України: Автономна Республіка Крим і Севастополь у складі України).
Скрипт перевіряє, що Крим і Севастополь лежать у контурі України, а не Росії, і зупиняється, якщо ні.

Запуск: python3 wb-demo/analysis/worldmap.py <тека з geojson Natural Earth>
(файли беруться частковим клонуванням github.com/nvkelso/natural-earth-vector, тека geojson).
Вихід: wb-demo/src/model/world.js.
"""
import json, sys
from pathlib import Path
import numpy as np

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/ne/nev/geojson')
OUT = Path(__file__).resolve().parents[1] / 'src' / 'model' / 'world.js'
W = 1000.0
EPS = 0.32          # допуск спрощення Дугласа-Пекера, одиниць viewBox
MIN_RING = 0.6      # кільця меншої площі (крім найбільшого в країні) відкидаються
SPECIAL = {'KOS': 'XKX', 'SOL': 'SOM', 'CYN': 'CYP', 'PSX': 'PSE', 'SDS': 'SSD'}


def equal_earth(lon, lat):
    A1, A2, A3, A4 = 1.340264, -0.081106, 0.000893, 0.003796
    lam, phi = np.radians(lon), np.radians(lat)
    th = np.arcsin(np.sqrt(3) / 2 * np.sin(phi))
    x = 2 * np.sqrt(3) * lam * np.cos(th) / (3 * (9 * A4 * th**8 + 7 * A3 * th**6 + 3 * A2 * th**2 + A1))
    y = th * (A4 * th**8 + A3 * th**6 + A2 * th**2 + A1)
    return x, y


XMAX = equal_earth(np.array([180.0]), np.array([0.0]))[0][0]
SCALE = W / (2 * XMAX)
TOP = equal_earth(np.array([0.0]), np.array([84.0]))[1][0]
BOTTOM = equal_earth(np.array([0.0]), np.array([-57.0]))[1][0]
H = round((TOP - BOTTOM) * SCALE, 1)


def proj(ring):
    a = np.asarray(ring, float)
    x, y = equal_earth(a[:, 0], a[:, 1])
    return np.column_stack([(x + XMAX) * SCALE, (TOP - y) * SCALE])


def dp(P, eps):
    n = len(P)
    if n < 4:
        return P
    keep = np.zeros(n, bool); keep[0] = keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        a, b = P[i], P[j]; seg = P[i + 1:j]
        ab = b - a; L = np.hypot(*ab)
        q = seg - a
        d = np.abs(ab[0] * q[:, 1] - ab[1] * q[:, 0]) / L if L > 0 else np.hypot(q[:, 0], q[:, 1])
        k = int(np.argmax(d))
        if d[k] > eps:
            m = i + 1 + k; keep[m] = True; stack += [(i, m), (m, j)]
    return P[keep]


def area(P):
    x, y = P[:, 0], P[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


def inside(pt, ring):
    x, y = pt; r = np.asarray(ring); c = False
    for (x1, y1), (x2, y2) in zip(r, np.roll(r, -1, 0)):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def polys(geom):
    return [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']


def contains(geom, pt):
    return any(inside(pt, poly[0]) and not any(inside(pt, h) for h in poly[1:]) for poly in polys(geom))


def fid(p):
    for k in ('ISO_A3_EH', 'ISO_A3'):
        if p.get(k) and p[k] != '-99':
            return p[k]
    return SPECIAL.get(p['ADM0_A3'])


base = json.load(open(SRC / 'ne_50m_admin_0_countries.geojson', encoding='utf8'))['features']
ukr = {f['properties']['ADM0_A3']: f for f in json.load(open(SRC / 'ne_10m_admin_0_countries_ukr.geojson', encoding='utf8'))['features']}

# Крим і Севастополь: перевірка у файлі з точкою зору України
CRIMEA = [(34.10, 45.00), (33.52, 44.60), (36.40, 45.35), (33.40, 45.20)]
INLAND = [(34.10, 44.95), (34.40, 45.70), (36.20, 45.30), (33.75, 44.55)]   # Сімферополь, Джанкой, Керченський півострів, Севастополь
for pt in CRIMEA:
    assert contains(ukr['UKR']['geometry'], pt), f'{pt} поза Україною'
    assert not contains(ukr['RUS']['geometry'], pt), f'{pt} у контурі Росії'

shapes = {}
for f in base:
    p = f['properties']
    if p['ADM0_A3'] == 'ATA':
        continue
    key = fid(p) or p['ADM0_A3']
    geom = ukr[p['ADM0_A3']]['geometry'] if p['ADM0_A3'] in ('UKR', 'RUS') else f['geometry']
    s = shapes.setdefault(key, {'id': key, 'known': bool(fid(p)), 'name': p['NAME'], 'rings': []})
    for poly in polys(geom):
        for k, ring in enumerate(poly):
            P = proj(ring)
            s['rings'].append((P, k > 0))

# після спрощення Крим має лишитися в Україні: перевірка на проєктованих контурах
out, dots = [], []
for s in shapes.values():
    eps = 0.12 if s['id'] == 'UKR' else EPS   # Україну, головну країну демо, спрощуємо делікатніше
    rings = [(dp(P, eps), hole) for P, hole in s['rings']]
    outer = [(P, area(P)) for P, h in rings if not h]
    if not outer:
        continue
    total = sum(a for _, a in outer)
    big = max(a for _, a in outer)
    parts = []
    for P, h in rings:
        a = area(P)
        if len(P) < 4 or (a < MIN_RING and a < big):
            continue
        parts.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in P[:-1]) + 'Z')
    if not parts and not s['known']:
        continue
    rec = {'id': s['id'], 'd': ''.join(parts)}   # у найменших країн контур може зникнути: лишається точка
    if not s['known']:
        rec['other'] = s['name']
    if total < 6 or not parts:   # дрібні країни отримують клікабельну точку
        P0 = max(outer, key=lambda t: t[1])[0]
        rec['dot'] = [round(float(P0[:, 0].mean()), 1), round(float(P0[:, 1].mean()), 1)]
    out.append(rec)

ua = next(r for r in out if r['id'] == 'UKR'); ru = next(r for r in out if r['id'] == 'RUS')
for lon, lat in INLAND:
    x, y = proj([[lon, lat]])[0]
    def hit(rec):
        for part in rec['d'].split('Z')[:-1]:
            pts = np.array([[float(v) for v in q.split()] for q in part[1:].split('L')])
            if inside((x, y), pts):
                return True
        return False
    assert hit(ua) and not hit(ru), f'після спрощення {lon},{lat} не в Україні'

js = ('// Згенеровано wb-demo/analysis/worldmap.py з Natural Earth (суспільне надбання), проєкція Equal Earth.\n'
      '// Україна й Росія з ne_10m_admin_0_countries_ukr: АР Крим і Севастополь у складі України.\n'
      f'export const WORLD = {{w:{W:.0f},h:{H},shapes:' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '};\n')
OUT.write_text(js, encoding='utf8')
print('записано', OUT, len(js) // 1024, 'КБ,', len(out), 'контурів,', sum(1 for r in out if 'dot' in r), 'точок, H =', H)
