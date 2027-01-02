"""Сніговий покрив MODIS (MOD10A1 і MYD10A1, колекція 6.1, 500 м) з Microsoft Planetary Computer за одну зиму
(1 листопада попереднього року ... 31 травня). Для кожного дня: шар NDSI_Snow_Cover обох супутників у вікні басейну.

Запуск лише в GitHub Actions (flood-data.yml): python fetch_modis.py modis-2021 [modis-2021-cube зберігає ще й щоденний куб].
Потрібні raw/static/grid60.npz і gauges.json (задача basin) та raw/imgw/stations_api_meteo.json (задача imgw).
Вихід raw/modis/YYYY.npz:
  days      дати (ordinal)
  stats     [день, датчик (Terra, Aqua, разом), зона (басейн, ліс, відкрите), стан] кількість пікселів
  stats_gf  [день, зона, стан] разом після заповнення хмарних днів сусідніми ясними (до 3 днів)
  станy: 0 сніг NDSI ≥ 0,4; 1 сніг 0,1 ≤ NDSI < 0,4; 2 без снігу; 3 хмара; 4 інше (ніч, вода, немає даних)
  snowdays40, snowdays10, meltout40, meltout10, clear  [рядок, стовпець] у вікні MODIS
  st_codes, st_state  стани пікселя станції (Terra, Aqua) щодня
  cube (лише з -cube): [день, рядок, стовпець] стан разом після заповнення"""
import sys, json, time, datetime as dt, traceback
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from rasterio.windows import Window
import pyproj
import planetary_computer as pcs
import pystac_client
from common import RAW, BBOX, GAUGE, CRS, MODIS_TILE, log_to

TASK = sys.argv[1] if len(sys.argv) > 1 else 'modis-2021'
P = TASK.split('-')
YEAR = int(P[1]); CUBE = 'cube' in P
OUT = RAW / 'modis'; OUT.mkdir(parents=True, exist_ok=True)
log = log_to(RAW / f'log_{TASK}.txt')
SINU = '+proj=sinu +lon_0=0 +x_0=0 +y_0=0 +R=6371007.181 +units=m +no_defs'
D0, D1 = dt.date(YEAR - 1, 11, 1), dt.date(YEAR, 5, 31)
DAYS = [D0 + dt.timedelta(k) for k in range((D1 - D0).days + 1)]


def classify(v):
    s = np.full(v.shape, 4, np.uint8)
    s[(v >= 40) & (v <= 100)] = 0
    s[(v >= 10) & (v < 40)] = 1
    s[v < 10] = 2
    s[v == 250] = 3
    return s


def main():
    t0 = time.time()
    g = np.load(RAW / 'static' / 'grid60.npz')
    T60 = g['transform']; W60, H60 = int(g['W']), int(g['H'])
    gauges = json.loads((RAW / 'static' / 'gauges.json').read_text())
    lab = [x['label'] for x in gauges if x['code'] == GAUGE['code']][0]
    basin60 = g['basin'] if 'basin' in g.files else g['labels'] > 0
    # мітки: найближчий пост вище за течією; басейн Бурзина = усі мітки, чий басейн вкладений (тут усі пости басейну)
    forest60 = g['wc'] == 10

    cat = pystac_client.Client.open('https://planetarycomputer.microsoft.com/api/stac/v1', modifier=pcs.sign_inplace)
    items = list(cat.search(collections=['modis-10A1-061'], bbox=BBOX, datetime=f'{D0}/{D1}').items())
    items = [i for i in items if f'.{MODIS_TILE}.' in i.id]
    log('items', len(items))
    # вікно у синусоїдальній проєкції
    tr = pyproj.Transformer.from_crs('EPSG:4326', SINU, always_xy=True)
    xs, ys = tr.transform([BBOX[0], BBOX[2], BBOX[0], BBOX[2]], [BBOX[1], BBOX[1], BBOX[3], BBOX[3]])
    with rasterio.open(items[0].assets['NDSI_Snow_Cover'].href) as ds:
        Tm = ds.transform
        c0, r0 = ~Tm * (min(xs), max(ys)); c1, r1 = ~Tm * (max(xs), min(ys))
        c0, r0 = int(np.floor(c0)), int(np.floor(r0)); c1, r1 = int(np.ceil(c1)), int(np.ceil(r1))
        c0, r0, c1, r1 = max(c0, 0), max(r0, 0), min(c1, ds.width), min(r1, ds.height)      # вікно не виходить за плитку
        win = Window(c0, r0, c1 - c0, r1 - r0)
        Hm, Wm = r1 - r0, c1 - c0
    log('window', win, Hm, Wm)
    # частки басейну й лісу в кожному пікселі MODIS (7 × 7 точок на піксель)
    inv = pyproj.Transformer.from_crs(SINU, CRS, always_xy=True)
    sub = (np.arange(7) + 0.5) / 7
    rr, cc = np.meshgrid(np.arange(Hm), np.arange(Wm), indexing='ij')
    fb = np.zeros((Hm, Wm)); ff = np.zeros((Hm, Wm))
    for a in sub:
        for b in sub:
            x = Tm.c + (c0 + cc + b) * Tm.a; y = Tm.f + (r0 + rr + a) * Tm.e
            ux, uy = inv.transform(x, y)
            col = ((ux - T60[2]) / T60[0]).astype(int); row = ((uy - T60[5]) / T60[4]).astype(int)
            ok = (col >= 0) & (col < W60) & (row >= 0) & (row < H60)
            colc, rowc = np.clip(col, 0, W60 - 1), np.clip(row, 0, H60 - 1)
            fb += ok & basin60[rowc, colc]; ff += ok & forest60[rowc, colc]
    fb /= 49; ff /= 49
    inb = fb >= 0.5
    zones = [inb, inb & (ff >= 0.5), inb & (ff < 0.5)]
    log('basin px', int(inb.sum()), 'forest px', int(zones[1].sum()))

    # станції (координати з API IMGW)
    st = []
    for fn in ['stations_api_meteo.json']:
        p = RAW / 'imgw' / fn
        if p.exists():
            for s in json.loads(p.read_text()):
                if s.get('lon') and s.get('lat'):
                    st.append((s.get('kod_stacji') or s.get('id_stacji'), float(s['lon']), float(s['lat'])))
    sx, sy = tr.transform([s[1] for s in st], [s[2] for s in st])
    scol = ((np.array(sx) - Tm.c) / Tm.a - c0).astype(int); srow = ((np.array(sy) - Tm.f) / Tm.e - r0).astype(int)
    keep = [(k, s) for k, s in enumerate(st) if 1 <= scol[k] < Wm - 1 and 1 <= srow[k] < Hm - 1]
    log('stations in window', len(keep))

    by = {}
    for it in items:
        d = dt.datetime.strptime(it.id.split('.')[1][1:], '%Y%j').date()
        sat = 0 if it.id.startswith('MOD') else 1
        by[(d, sat)] = it

    def read(key):
        it = by[key]
        for i in range(4):
            try:
                with rasterio.open(it.assets['NDSI_Snow_Cover'].href) as ds:
                    return key, ds.read(1, window=win)
            except Exception as e:
                if i == 3:
                    log('FAIL', it.id, e)
                    return key, None
                time.sleep(3 + 4 * i)

    raw = {}
    with ThreadPoolExecutor(12) as ex:
        for key, arr in ex.map(read, list(by)):
            if arr is not None:
                raw[key] = arr
    log('read', len(raw), f'{time.time() - t0:.0f} s')
    N = len(DAYS)
    S = np.full((N, 2, Hm, Wm), 4, np.uint8)
    for (d, sat), arr in raw.items():
        S[(d - D0).days, sat] = classify(arr)
    # разом: сніг ≥ 0,4 від будь-якого, далі сніг 0,1, далі без снігу, далі хмара
    C = np.minimum(S[:, 0], S[:, 1])
    # заповнення хмар: стан попереднього ясного дня (до 3 днів), якщо наступний ясний день у межах 3 днів має той самий стан;
    # інакше найближчий ясний день у межах 1 дня
    clear = C <= 2
    F = C.copy()
    prev = np.full((Hm, Wm), 255, np.uint8); prev_age = np.full((Hm, Wm), 99, np.int16)
    prevs = np.zeros((N, Hm, Wm), np.uint8); ages = np.zeros((N, Hm, Wm), np.int16)
    for k in range(N):
        prevs[k] = prev; ages[k] = prev_age
        prev = np.where(clear[k], C[k], prev); prev_age = np.where(clear[k], 0, prev_age + 1)
    nxt = np.full((Hm, Wm), 255, np.uint8); nxt_age = np.full((Hm, Wm), 99, np.int16)
    for k in range(N - 1, -1, -1):
        cl = ~clear[k]
        same = cl & (prevs[k] == nxt) & (ages[k] + 1 <= 3) & (nxt_age + 1 <= 3)
        near_p = cl & ~same & (ages[k] + 1 <= 1)
        near_n = cl & ~same & ~near_p & (nxt_age + 1 <= 1)
        F[k] = np.where(same, prevs[k], np.where(near_p, prevs[k], np.where(near_n, nxt, C[k])))
        nxt = np.where(clear[k], C[k], nxt); nxt_age = np.where(clear[k], 0, nxt_age + 1)
    stats = np.zeros((N, 3, 3, 5), np.int32)
    stats_gf = np.zeros((N, 3, 5), np.int32)
    for k in range(N):
        for zi, z in enumerate(zones):
            for si, arr in enumerate([S[k, 0], S[k, 1], C[k]]):
                stats[k, si, zi] = np.bincount(arr[z], minlength=5)[:5]
            stats_gf[k, zi] = np.bincount(F[k][z], minlength=5)[:5]
    snow40 = F == 0; snow10 = F <= 1
    snowdays40 = snow40.sum(0).astype(np.int16); snowdays10 = snow10.sum(0).astype(np.int16)
    def last_day(m):
        idx = np.where(m.any(0), N - 1 - np.argmax(m[::-1], axis=0), -1)
        return idx.astype(np.int16)
    meltout40 = last_day(snow40); meltout10 = last_day(snow10)
    clear_n = (F <= 2).sum(0).astype(np.int16)
    st_codes = np.array([s[0] for k, s in keep])
    st_state = np.zeros((N, len(keep), 2, 9), np.uint8)
    for j, (k, s) in enumerate(keep):
        r, c = srow[k], scol[k]
        st_state[:, j] = S[:, :, r - 1:r + 2, c - 1:c + 2].reshape(N, 2, 9)
    out = dict(days=np.array([d.toordinal() for d in DAYS]), stats=stats, stats_gf=stats_gf, snowdays40=snowdays40,
               snowdays10=snowdays10, meltout40=meltout40, meltout10=meltout10, clear=clear_n, inb=inb, forest=ff.astype(np.float32),
               st_codes=st_codes, st_state=st_state, win=np.array([c0, r0, Wm, Hm]), tm=np.array(Tm)[:6],
               nimg=np.array([len(raw)]))
    if CUBE:
        out['cube'] = F
    np.savez_compressed(OUT / f'{YEAR}{"_cube" if CUBE else ""}.npz', **out)
    b = stats_gf[:, 0]
    scf = (b[:, 0] + b[:, 1]) / np.maximum(1, b[:, :3].sum(1))
    log('done', YEAR, 'images', len(raw), 'max scf', round(float(scf.max()), 3), 'mean cloud after fill', round(float((b[:, 3] / b.sum(1)).mean()), 3),
        f'{time.time() - t0:.0f} s')


if __name__ == '__main__':
    try:
        main()
    except Exception:
        log(traceback.format_exc()[-3000:])
        raise
