"""Клітинки сітки 1° → країна і частка суходолу (для регіонів і щільності на км² суходолу).

Natural Earth 10m з точки зору України (АР Крим і Севастополь у складі України), растр 0,02° як у fetch.py:
у кожній клітинці 1° (50 × 50 пікселів) країна з найбільшою площею, її частка і частка суходолу.
Запуск: python3 fires-demo/analysis/cells.py <тека geojson Natural Earth>   (раз; результат у raw/cells.csv)
"""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
import rasterio.features, rasterio.transform

HERE = Path(__file__).resolve().parent
NEV = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/nev/geojson')
SPECIAL = {'KOS': 'XKX', 'SOL': 'SOM', 'CYN': 'CYP', 'PSX': 'PSE', 'SDS': 'SSD'}


def fid(p):
    for k in ('ISO_A3_EH', 'ISO_A3'):
        if p.get(k) and p[k] != '-99':
            return p[k]
    return SPECIAL.get(p['ADM0_A3']) or p['ADM0_A3']


g = json.load(open(NEV / 'ne_10m_admin_0_countries_ukr.geojson', encoding='utf8'))
codes = ['']
shapes = []
for f in g['features']:
    p = f['properties']
    if p['ADM0_A3'] == 'ATA':
        continue
    iso = fid(p)
    if iso not in codes:
        codes.append(iso)
    shapes.append((f['geometry'], codes.index(iso)))
RES, TOP, BOTTOM = 0.02, 84.0, -60.0
H, W = int(round((TOP - BOTTOM) / RES)), int(round(360 / RES))
R = rasterio.features.rasterize(shapes, out_shape=(H, W), transform=rasterio.transform.from_origin(-180, TOP, RES, RES), fill=0, dtype='uint16')
K = int(round(1 / RES))
rows = []
for by in range(H // K):
    lat_top = TOP - by * 1.0
    iy = int(np.floor(lat_top - 1 + 90))          # рядок клітинки 1° (від −90)
    block_row = R[by * K:(by + 1) * K]
    for bx in range(W // K):
        b = block_row[:, bx * K:(bx + 1) * K].ravel()
        land = np.count_nonzero(b)
        if land == 0:
            continue
        cnt = np.bincount(b[b > 0])
        k = int(np.argmax(cnt))
        rows.append((iy * 360 + bx, codes[k], round(cnt[k] / b.size, 4), round(land / b.size, 4)))
df = pd.DataFrame(rows, columns=['cell', 'iso', 'iso_share', 'land_share'])
df.to_csv(HERE / 'raw' / 'cells.csv', index=False)
ua = df[df.iso == 'UKR']
print('клітинок із суходолом', len(df), '; України', len(ua))
# Крим (45° пн. ш., 34° сх. д.) має бути в Україні
c = int((45 + 90)) * 360 + int(34 + 180)
print('клітинка Криму', df[df.cell == c].to_dict('records'))
