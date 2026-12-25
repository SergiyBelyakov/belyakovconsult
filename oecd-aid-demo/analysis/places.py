"""Точки для карти й відстаней: центр підпису кожної країни (LABEL_X, LABEL_Y з ne_50m_admin_0_countries),
Київ і Брюссель (ne_10m_populated_places_simple). Джерело: Natural Earth, суспільне надбання.

Запуск: python3 oecd-aid-demo/analysis/places.py <тека geojson Natural Earth>
(файли беруться частковим клонуванням github.com/nvkelso/natural-earth-vector, як у wb-demo/analysis/worldmap.py).
Вихід: raw/places.csv (код, довгота, широта, що це).
"""
import csv, json, sys
from pathlib import Path

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/ne/nev/geojson')
OUT = Path(__file__).resolve().parent / 'raw' / 'places.csv'
SPECIAL = {'KOS': 'XKV', 'SOL': 'SOM', 'CYN': 'CYP', 'PSX': 'PSE', 'SDS': 'SSD'}

rows = []
for f in json.load(open(SRC / 'ne_50m_admin_0_countries.geojson', encoding='utf8'))['features']:
    p = f['properties']
    code = next((p[k] for k in ('ISO_A3_EH', 'ISO_A3') if p.get(k) and p[k] != '-99'), None) or SPECIAL.get(p['ADM0_A3'])
    if code and p.get('LABEL_X') is not None and code not in {r[0] for r in rows}:
        rows.append((code, round(p['LABEL_X'], 3), round(p['LABEL_Y'], 3), 'label'))
cities = {(p['adm0_a3'], p['name']): p for p in (f['properties'] for f in json.load(open(SRC / 'ne_10m_populated_places_simple.geojson', encoding='utf8'))['features'])}
for key, code in (((('UKR', 'Kyiv')), 'KYIV'), ((('BEL', 'Brussels')), 'BRUSSELS')):
    p = cities[key]
    rows.append((code, round(p['longitude'], 3), round(p['latitude'], 3), 'city'))
with open(OUT, 'w', newline='', encoding='utf8') as fh:
    w = csv.writer(fh); w.writerow(['code', 'lon', 'lat', 'kind']); w.writerows(sorted(rows))
print('записано', OUT, len(rows))
