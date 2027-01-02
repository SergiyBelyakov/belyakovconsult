"""Спільні сталі демо повені на Дністрі. Скрипти збору спільні з демо Бебжі (flood-demo/analysis): їх запускають з
PYTHONSAFEPATH=1 і PYTHONPATH=dniester-demo/analysis:flood-demo/analysis, тож цей файл замінює common.py Бебжі."""
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAW = HERE / 'raw'
# Прямокутник пошуку (довгота, широта): басейн Дністра до Заліщиків і метеостанції навколо
BBOX = (22.4, 48.1, 27.1, 50.2)
# Закривний створ: Заліщики (вище Дністровського водосховища, стік не зарегульований великими греблями)
GAUGE = {'code': 'ZAL', 'name': 'Zalishchyky', 'lon': 25.731, 'lat': 48.640}
# Створи для перевірки площ водозборів: ref_km2 орієнтовні площі (км²), лише для контролю помилок
POINTS = [
    {'code': 'ZAL', 'name': 'Zalishchyky', 'river': 'Dniester', 'lon': 25.731, 'lat': 48.640, 'ref_km2': 24600},
    {'code': 'HAL', 'name': 'Halych', 'river': 'Dniester', 'lon': 24.727, 'lat': 49.127, 'ref_km2': 14700},
    {'code': 'ZHU', 'name': 'Zhuravno', 'river': 'Dniester', 'lon': 24.287, 'lat': 49.262, 'ref_km2': 9910},
    {'code': 'ROZ', 'name': 'Rozdil', 'river': 'Dniester', 'lon': 24.082, 'lat': 49.433, 'ref_km2': 5700},
    {'code': 'SAM', 'name': 'Sambir', 'river': 'Dniester', 'lon': 23.253, 'lat': 49.526, 'ref_km2': 850},
    {'code': 'STR', 'name': 'Zhydachiv', 'river': 'Stryi', 'lon': 24.140, 'lat': 49.380, 'ref_km2': None},
    {'code': 'KRO', 'name': 'Krościenko', 'river': 'Strwiąż', 'lon': 22.690, 'lat': 49.480, 'ref_km2': None},
]
CRS = 'EPSG:32635'                   # UTM 35N
MODIS_TILE = 'h19v04'
LAT = 49.0                           # широта для випаровування за Oudin
# Знімки Sentinel рахуються на долині верхнього Дністра від Самбора до Галича, а не на всьому басейні
ZONE = 'valley.geojson'
ZONE_LL = (23.15, 49.02, 24.85, 49.72)
AOI_LL = (23.25, 49.28, 24.20, 49.68)
YEARS = list(range(2001, 2026))      # гідрологічні роки (листопад попереднього року ... жовтень)


def log_to(path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)

    def log(*a):
        s = ' '.join(str(x) for x in a)
        print(s, flush=True)
        with open(path, 'a', encoding='utf8') as f:
            f.write(s + '\n')
    return log
