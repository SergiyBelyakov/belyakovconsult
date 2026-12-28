"""Кордони й міста Natural Earth (суспільне надбання) для демо якості повітря: вирізка під регіон демо.

Кордони з ne_10m_admin_0_countries_ukr (точка зору України: Автономна Республіка Крим і Севастополь у складі України),
міста з ne_10m_populated_places (назви українською й англійською). Скрипт перевіряє, що Сімферополь і Севастополь
лежать у контурі України, і зупиняється, якщо ні.
Запуск: python3 air-demo/analysis/prep_ne.py <тека geojson Natural Earth>   Вихід: raw/ne/countries.geojson, raw/ne/places.json
"""
import json, sys
from pathlib import Path
from shapely.geometry import shape, box, mapping, Point
from common_grid import BBOX

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/ne/nev/geojson')
OUT = Path(__file__).resolve().parent / 'raw' / 'ne'
M = 1.5
clip = box(BBOX[0] - M, BBOX[1] - M, BBOX[2] + M, BBOX[3] + M)
g = json.load(open(SRC / 'ne_10m_admin_0_countries_ukr.geojson', encoding='utf8'))
feats = []
for f in g['features']:
    p = f['properties']; geom = shape(f['geometry'])
    if not geom.intersects(clip):
        continue
    part = geom.intersection(clip)
    a3 = p['ADM0_A3']
    feats.append({'type': 'Feature', 'properties': {'a3': a3, 'uk': p.get('NAME_UK') or p['NAME'], 'en': p.get('NAME_EN') or p['NAME']}, 'geometry': mapping(part)})
    if a3 == 'UKR':
        for nm, lon, lat in (('Сімферополь', 34.10, 44.95), ('Севастополь', 33.52, 44.60)):
            assert geom.contains(Point(lon, lat)), f'{nm} поза контуром України'
    if a3 == 'RUS':
        assert not geom.contains(Point(34.10, 44.95)), 'Крим у контурі Росії'
(OUT / 'countries.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': feats}, ensure_ascii=False), encoding='utf8')
pp = json.load(open(SRC / 'ne_10m_populated_places.geojson', encoding='utf8'))
places = []
for f in pp['features']:
    p = f['properties']
    if BBOX[0] - 0.5 <= p['LONGITUDE'] < BBOX[2] + 0.5 and BBOX[1] - 0.5 <= p['LATITUDE'] < BBOX[3] + 0.5 and (p['POP_MAX'] or 0) >= 40000:
        places.append({'uk': p.get('NAME_UK') or p['NAME'], 'en': p.get('NAME_EN') or p['NAME'], 'a3': p['ADM0_A3'], 'pop': p['POP_MAX'],
                       'lon': round(p['LONGITUDE'], 4), 'lat': round(p['LATITUDE'], 4)})
(OUT / 'places.json').write_text(json.dumps(sorted(places, key=lambda x: -x['pop']), ensure_ascii=False, indent=0), encoding='utf8')
print('країн', len(feats), [f['properties']['a3'] for f in feats], 'міст', len(places))
