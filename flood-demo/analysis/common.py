"""Спільні сталі демо весняної повені Бебжі."""
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAW = HERE / 'raw'
# Прямокутник пошуку (довгота, широта): басейн Бебжі з запасом
BBOX = (21.6, 52.95, 24.0, 54.45)
# Закривний гідропост: Бурзин (IMGW 153220100), координати з API IMGW
GAUGE = {'code': '153220100', 'name': 'BURZYN', 'lon': 22.4592, 'lat': 53.2742}
# Сітка аналізу: UTM 34N
CRS = 'EPSG:32634'
# Тайл MODIS, зона аналізу знімків Sentinel і долина для збільшених карт (довгота, широта)
MODIS_TILE = 'h19v03'
LAT = 53.55                          # широта для випаровування за Oudin
ZONE = 'basin.geojson'
AOI_LL = (22.33, 53.20, 23.22, 53.73)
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
