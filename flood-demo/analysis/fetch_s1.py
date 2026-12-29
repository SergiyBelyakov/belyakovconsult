"""Copernicus Sentinel-1 RTC (радіометрично й рельєфно скоригований гамма-нуль, Microsoft Planetary Computer): вода в
басейні Бебжі навесні (лютий ... травень) за чотирма радарними моделями.

Задачі (GitHub Actions, flood-data.yml):
  s1-2021              усі проходи весни 2021 року на сітці 20 м, з моделлю змін  → raw/s1/2021.json
  s1y-2018             легкий режим 40 м без моделі змін (для багаторічного ряду)   → raw/s1/2018_y.json
  s1maps-2021-0314     карти для вибраних дат (ММДД)                               → raw/s1maps/
Моделі: VV < −18 дБ; VV < порогу Оцу; VH < −24 дБ; зміна VV щодо сухого еталона тієї самої орбіти (серпень ... жовтень
попереднього року) < −3 дБ і VV < −15 дБ. Якщо є raw/modis/YYYY_cube.npz, вода рахується окремо там, де MODIS бачить сніг."""
import sys, json, time, datetime as dt, traceback
from collections import defaultdict
import numpy as np
import pyproj
import planetary_computer as pcs
import pystac_client
from rasterio.enums import Resampling
from scipy.ndimage import uniform_filter
from common import RAW, CRS, log_to
from grid20 import grid, bbox_ll, warp, statics, otsu, aoi_window

TASK = sys.argv[1] if len(sys.argv) > 1 else 's1-2021'
P = TASK.split('-')
MODE = P[0]; YEAR = int(P[1])
TEST = MODE == 's1t'                        # перевірка: два проходи березня з картами
if TEST:
    MODE = 's1maps'
MAP_DATES = [f'{YEAR}{d}' for d in P[2:]] if MODE == 's1maps' else []
# s1p-2021-0301-0315: проходи лише в проміжку дат, як s1 (20 м, модель змін), файл raw/s1/2021_0301-0315.json;
# analyze_flood.py зливає частини з повним файлом року
PART = (f'{YEAR}{P[2]}', f'{YEAR}{P[3]}') if MODE == 's1p' else None
if PART:
    MODE = 's1'
RES = 40.0 if MODE == 's1y' else 20.0
PX_KM2 = RES * RES / 1e6
log = log_to(RAW / f'log_{TASK}.txt')
OUT = RAW / ('s1maps' if MODE == 's1maps' else 's1'); OUT.mkdir(parents=True, exist_ok=True)
MODELS = ['vv_fixed', 'vv_otsu', 'vh_fixed', 'change']


def mosaic(items, T, W, H):
    vv = np.zeros((H, W), np.float32); vh = np.zeros((H, W), np.float32)
    lvl = 1 if RES >= 40 else 0                         # огляд COG: 20 м (рівень 0) або 40 м (рівень 1) замість 10 м
    for it in items:
        a = warp(it.assets['vv'].href, T, W, H, Resampling.average, 'float32', -32768, ovr=lvl)
        b = warp(it.assets['vh'].href, T, W, H, Resampling.average, 'float32', -32768, ovr=lvl)
        m = (a > 0) & (vv <= 0)
        vv[m] = a[m]; vh[m] = b[m]
    valid = vv > 0
    # 3 × 3 ковзне середнє в лінійних одиницях (зменшує спекл)
    k = 3
    w = uniform_filter(valid.astype(np.float32), k)
    with np.errstate(divide='ignore', invalid='ignore'):
        vvs = uniform_filter(np.where(valid, vv, 0), k) / w
        vhs = uniform_filter(np.where(valid, vh, 0), k) / w
        vvd = 10 * np.log10(np.where(valid & (vvs > 0), vvs, np.nan)); vhd = 10 * np.log10(np.where(valid & (vhs > 0), vhs, np.nan))
    return vvd.astype(np.float32), vhd.astype(np.float32), valid


def group(items):
    by = defaultdict(list)
    for it in items:
        k = (it.datetime.strftime('%Y%m%d'), it.properties.get('platform'), it.properties.get('sat:relative_orbit'),
             it.properties.get('sat:orbit_state'))
        by[k].append(it)
    return by


def modis_lookup(T, W, H):
    p = RAW / 'modis' / f'{YEAR}_cube.npz'
    if not p.exists():
        return None
    z = np.load(p)
    c0, r0, Wm, Hm = z['win']; tm = z['tm']
    tr = pyproj.Transformer.from_crs(CRS, '+proj=sinu +lon_0=0 +x_0=0 +y_0=0 +R=6371007.181 +units=m +no_defs', always_xy=True)
    ys = T.f + (np.arange(H) + 0.5) * T.e
    idx = np.full((H, W), -1, np.int64)
    for r in range(0, H, 256):
        yy = np.repeat(ys[r:r + 256], W); xx = np.tile(T.c + (np.arange(W) + 0.5) * T.a, len(ys[r:r + 256]))
        sx, sy = tr.transform(xx, yy)
        col = ((sx - tm[2]) / tm[0] - c0).astype(int); row = ((sy - tm[5]) / tm[4] - r0).astype(int)
        ok = (col >= 0) & (col < Wm) & (row >= 0) & (row < Hm)
        idx[r:r + 256] = np.where(ok, row * Wm + col, -1).reshape(-1, W)
    days = {dt.date.fromordinal(int(o)).strftime('%Y%m%d'): k for k, o in enumerate(z['days'])}
    return idx, z['cube'], days


def main():
    t0 = time.time()
    T, W, H, basin = grid(RES)
    cat = pystac_client.Client.open('https://planetarycomputer.microsoft.com/api/stac/v1', modifier=pcs.sign_inplace)
    occ, wc, hand = statics(cat, T, W, H)
    bb = bbox_ll(T, W, H)
    items = list(cat.search(collections=['sentinel-1-rtc'], bbox=bb, datetime=f'{YEAR}-02-01/{YEAR}-05-31').items())
    by = group(items)
    log('grid', W, H, 'items', len(items), 'passes', len(by), f'{time.time() - t0:.0f} s')
    keys = sorted(by)
    if TEST:
        keys = [k for k in keys if k[0][4:6] == '03'][:2]
        log('test passes', keys)
    if PART:
        keys = [k for k in keys if PART[0] <= k[0] <= PART[1]]
        log('part', PART, 'passes', len(keys))
    if MAP_DATES:
        keys = [max([k for k in keys if k[0] == d], key=lambda k: len(by[k])) for d in MAP_DATES if any(k[0] == d for k in keys)]
    refs = {}
    if MODE in ('s1', 's1maps'):
        ritems = list(cat.search(collections=['sentinel-1-rtc'], bbox=bb, datetime=f'{YEAR - 1}-08-01/{YEAR - 1}-10-31').items())
        rby = group(ritems)
        orbits = sorted({k[2] for k in keys})
        for orb in orbits:
            ks = sorted([k for k in rby if k[2] == orb])
            ks = [ks[i] for i in np.linspace(0, len(ks) - 1, min(5, len(ks))).round().astype(int)] if ks else []
            stack = []
            for k in ks:
                vvd, _, _ = mosaic(rby[k], T, W, H)
                stack.append(vvd)
            if stack:
                refs[orb] = np.nanmedian(np.stack(stack), 0).astype(np.float32)
            log('reference orbit', orb, len(stack), f'{time.time() - t0:.0f} s')
    ml = modis_lookup(T, W, H)
    rows, cols = np.indices((H, W))
    blocks = int(1000 / RES)
    ev = ((rows // blocks + cols // blocks) % 2) == 1
    zones = {'basin': basin, 'low': basin & (hand < 2), 'perm': basin & (occ >= 90), 'seas': basin & (occ >= 1) & (occ < 90),
             'never': basin & (occ == 0)}
    water_ref = (occ >= 90) & (wc == 80) & ev
    land_ref = (occ == 0) & (hand >= 5) & np.isin(wc, (10, 50)) & ev
    res = []
    for k in keys:
        try:
            t1 = time.time()
            vvd, vhd, valid = mosaic(by[k], T, W, H)
            valid &= basin
            frac = valid.sum() / basin.sum()
            if frac < 0.3:
                log(k, 'skip coverage', round(float(frac), 3)); continue
            # Оцу по всьому басейну ділить ліс і поля, а не воду й сушу (води мало); модель бере Оцу на заплаві
            # (HAND < 5 м, де вода бувала за JRC) в діапазоні −26 ... −14 дБ
            t_glob, hist, hr = otsu(vvd[valid], -30, 0, 120)
            fp = valid & (hand < 5) & (occ > 0) & np.isfinite(vvd)
            t_otsu = otsu(vvd[fp], -26, -14, 60)[0] if fp.sum() > 2000 else -18.0
            vh_hist = otsu(vhd[valid & np.isfinite(vhd)], -35, -5, 120)[1]
            M = {'vv_fixed': vvd < -18, 'vv_otsu': vvd < t_otsu, 'vh_fixed': vhd < -24}
            if k[2] in refs:
                M['change'] = ((vvd - refs[k[2]]) < -3) & (vvd < -15)
            for m in M:
                M[m] = M[m] & valid
            r = {'date': k[0], 'platform': k[1], 'orbit': k[2], 'pass': k[3], 'frames': [i.id for i in by[k]],
                 'cover': round(float(frac), 4), 'valid_km2': round(float(valid.sum()) * PX_KM2, 2), 'otsu': round(t_otsu, 2),
                 'otsu_global': round(t_glob, 2), 'otsu_global_km2': round(float(((vvd < t_glob) & valid).sum()) * PX_KM2, 2),
                 'vv_hist': hist, 'vh_hist': vh_hist, 'water': {}, 'ref': {}, 'pair': {}, 'res': RES,
                 'vh_med': {z: round(float(np.nanmedian(vhd[zm & valid])), 2) for z, zm in zones.items() if (zm & valid).any()},
                 'vv_med': {z: round(float(np.nanmedian(vvd[zm & valid])), 2) for z, zm in zones.items() if (zm & valid).any()}}
            snowm = None
            if ml is not None and k[0] in ml[2]:
                idx, cube, days = ml
                st = cube[days[k[0]]].ravel()
                s = np.where(idx >= 0, st[np.clip(idx, 0, len(st) - 1)], 4)
                snowm = (s <= 1); landm = (s == 2)
                r['modis_snow_km2'] = round(float((snowm & valid).sum()) * PX_KM2, 2)
                r['modis_land_km2'] = round(float((landm & valid).sum()) * PX_KM2, 2)
            for m, mk in M.items():
                r['water'][m] = {z: round(float((mk & zm).sum()) * PX_KM2, 3) for z, zm in zones.items()}
                if snowm is not None:
                    r['water'][m]['on_snow'] = round(float((mk & snowm).sum()) * PX_KM2, 3)
                    r['water'][m]['on_land'] = round(float((mk & landm).sum()) * PX_KM2, 3)
                r['ref'][m] = {'recall': round(float((mk & water_ref & valid).sum()) / max(1, (water_ref & valid).sum()), 4),
                               'false_alarm': round(float((mk & land_ref & valid).sum()) / max(1, (land_ref & valid).sum()), 5)}
            ks = list(M)
            for i, a in enumerate(ks):
                for b in ks[i + 1:]:
                    r['pair'][f'{a}|{b}'] = round(float((M[a] & M[b] & ev).sum()) * PX_KM2, 3)
            r['eval_water'] = {m: round(float((M[m] & ev).sum()) * PX_KM2, 3) for m in ks}
            r['eval_km2'] = round(float((valid & ev).sum()) * PX_KM2, 2)
            res.append(r)
            log(k, 'cover', round(float(frac), 3), 'otsu', r['otsu'], {m: r['water'][m]['basin'] for m in ks}, f'{time.time() - t1:.0f} s')
            if MODE == 's1maps':
                save_maps(k[0], vvd, valid, M, basin, T, snowm)
        except Exception:
            log(k, 'FAIL', traceback.format_exc()[-1500:])
    name = f'{YEAR}_y.json' if MODE == 's1y' else (f'{YEAR}_maps.json' if MODE == 's1maps' else (f'{YEAR}_{P[2]}-{P[3]}.json' if PART else f'{YEAR}.json'))
    (OUT / name).write_text(json.dumps({'year': YEAR, 'res': RES, 'grid': [list(T)[:6], W, H], 'basin_km2': round(float(basin.sum()) * PX_KM2, 2),
                                       'zones_km2': {z: round(float(m.sum()) * PX_KM2, 2) for z, m in zones.items()},
                                       'ref_orbits': sorted(refs), 'scenes': res}, ensure_ascii=False), encoding='utf8')
    log('done', len(res), f'{time.time() - t0:.0f} s')


def save_maps(d, vvd, valid, M, basin, T, snowm):
    from PIL import Image
    r0, r1, c0, c1 = aoi_window(T, *valid.shape[::-1])
    g = (np.clip((np.nan_to_num(vvd, nan=-30) + 25) / 25, 0, 1) * 255).astype(np.uint8)
    for tag, (sl, kk, width) in {'aoi': ((slice(r0, r1), slice(c0, c1)), 2, 1600), 'basin': ((slice(None), slice(None)), 4, 1000)}.items():
        img = Image.fromarray(g[sl]).resize((width, round(g[sl].shape[0] * width / g[sl].shape[1])), Image.LANCZOS)
        img.save(OUT / f'{d}_{tag}_vv.webp', quality=84)
        bits = np.zeros(valid[sl].shape, np.uint16)
        for i, m in enumerate(MODELS):
            if m in M:
                bits |= (M[m][sl].astype(np.uint16) << i)
        if snowm is not None:
            bits |= (snowm[sl].astype(np.uint16) << 8)
        bits |= (valid[sl].astype(np.uint16) << 9) | (basin[sl].astype(np.uint16) << 10)
        h, w = bits.shape[0] // kk * kk, bits.shape[1] // kk * kk
        out = np.zeros((h // kk, w // kk), np.uint16)
        for i in range(11):
            plane = ((bits[:h, :w] >> i) & 1).reshape(h // kk, kk, w // kk, kk).mean((1, 3)) >= 0.5
            out |= plane.astype(np.uint16) << i
        np.savez_compressed(OUT / f'{d}_{tag}_bits.npz', bits=out, res=RES * kk)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        log(traceback.format_exc()[-3000:])
        raise
