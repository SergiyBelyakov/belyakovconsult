"""Copernicus Sentinel-2 L2A (Microsoft Planetary Computer): вода й сніг у басейні Бебжі навесні (лютий ... травень)
за сімома моделями води і двома моделями снігу на сітці 20 м.

Задачі (GitHub Actions, flood-data.yml):
  s2-2021                статистика для всіх дат весни 2021 року  → raw/s2/2021.json
  s2maps-2021-0325-0412  карти для вибраних дат (ММДД)            → raw/s2maps/2021MMDD_*.png, *.webp
Моделі води: NDWI > 0 (McFeeters), MNDWI > 0 (Xu), MNDWI > поріг Оцу, AWEIsh > 0 (Feyisa), клас води SCL (Sen2Cor),
MNDWI > 0 і NIR < 0,15 (з відсіюванням снігу), випадковий ліс, навчений на кожній даті на постійній воді JRC і стабільній
суші. Сніг: NDSI > 0,4, NIR > 0,11, зелений > 0,1 (NDSI Sentinel-2 = MNDWI) і клас снігу SCL.
Оцінка: половина блоків 1 × 1 км для навчання лісу, друга половина для перевірки всіх моделей. Еталон води: постійна
вода JRC без снігу на цю дату; еталон суші: стабільна суша будь-якого покриву (WorldCover 10-60), HAND від 5 м."""
import sys, json, time, datetime as dt, traceback
from collections import defaultdict
import numpy as np
import planetary_computer as pcs
import pystac_client
from rasterio.enums import Resampling
from common import RAW, log_to
from grid20 import grid, bbox_ll, warp, statics, otsu

TASK = sys.argv[1] if len(sys.argv) > 1 else 's2-2021'
P = TASK.split('-')
MAPS = P[0] in ('s2maps', 's2t')
TEST = P[0] == 's2t'                        # перевірка: дві ясні дати березня з картами
YEAR = int(P[1])
MAP_DATES = [f'{YEAR}{d}' for d in P[2:]] if P[0] == 's2maps' else []
# s2p-2021-0301-0315: статистика лише для дат у проміжку (паралельні задачі), файл raw/s2/2021_0301-0315.json;
# analyze_flood.py зливає частини з повним файлом року
PART = (f'{YEAR}{P[2]}', f'{YEAR}{P[3]}') if P[0] == 's2p' else None
log = log_to(RAW / f'log_{TASK}.txt')
OUT = RAW / ('s2maps' if MAPS else 's2'); OUT.mkdir(parents=True, exist_ok=True)
BANDS = ['B02', 'B03', 'B04', 'B08', 'B11', 'B12']
MODELS = ['ndwi', 'mndwi', 'mndwi_otsu', 'awei', 'scl', 'mndwi_nir', 'rf']
CLEAR = (2, 4, 5, 6, 7, 11)
LAND = (10, 20, 30, 40, 50, 60)              # WorldCover: дерева, чагарники, трави, рілля, забудова, голий ґрунт


def load_date(items, T, W, H):
    bands = {b: np.zeros((H, W), np.float32) for b in BANDS}
    scl = np.zeros((H, W), np.uint8)
    for it in sorted(items, key=lambda i: i.properties.get('eo:cloud_cover', 100)):
        pb = str(it.properties.get('s2:processing_baseline', '00.00'))
        off = 1000 if pb >= '04.00' else 0
        s = warp(it.assets['SCL'].href, T, W, H, Resampling.nearest, 'uint8', 0)
        need = ~np.isin(scl, CLEAR) & (s > 0) & (np.isin(s, CLEAR) | (scl == 0))
        if not need.any():
            continue
        scl[need] = s[need]
        for b in BANDS:
            # смуги 10 м читаються з огляду 20 м (рівень 0), смуги 20 м повністю
            a = warp(it.assets[b].href, T, W, H, Resampling.average, 'float32', 0, ovr=0 if b in ('B02', 'B03', 'B04', 'B08') else None)
            bands[b][need] = (a[need] - off) / 10000.0
    return bands, scl


def models(bands, scl, valid, occ, wc, hand, train_blocks, rng):
    b, g, r, n, s1, s2 = (bands[k] for k in BANDS)
    with np.errstate(divide='ignore', invalid='ignore'):
        ndwi = (g - n) / (g + n); mndwi = (g - s1) / (g + s1); ndvi = (n - r) / (n + r)
    awei = b + 2.5 * g - 1.5 * (n + s1) - 0.25 * s2
    # Оцу по всьому басейну (вода займає частку відсотка, тож поріг ділить інші класи) і Оцу на заплаві (HAND < 5 м,
    # де вода бувала за JRC), обмежений діапазоном −0,3 ... 0,6: друге йде в моделі
    fin = valid & np.isfinite(mndwi)
    t_glob, hist, rng_h = otsu(mndwi[fin], -1, 1)
    fp = fin & (hand < 5) & (occ > 0)
    t_otsu = otsu(mndwi[fp], -0.3, 0.6, 90)[0] if fp.sum() > 5000 else 0.0
    out = {'ndwi': ndwi > 0, 'mndwi': mndwi > 0, 'mndwi_otsu': mndwi > t_otsu, 'awei': awei > 0, 'scl': scl == 6,
           'mndwi_nir': (mndwi > 0) & (n < 0.15)}
    snow = {'ndsi': (mndwi > 0.4) & (n > 0.11) & (g > 0.1), 'scl': scl == 11}
    # випадковий ліс: навчання на блоках train_blocks. Вода: постійна вода JRC без снігу й льоду на цю дату (узимку
    # озера замерзлі й під снігом: з такими мітками ліс вчиться, що сніг це вода). Суша: стабільна суша будь-якого
    # покриву, зокрема поля під снігом
    water_ref = valid & (occ >= 90) & (wc == 80) & ~snow['ndsi']
    land_ref = valid & (occ == 0) & (hand >= 5) & np.isin(wc, LAND)
    feats = [b, g, r, n, s1, s2, ndwi, mndwi, ndvi]
    rf_mask = np.zeros_like(valid)
    iw = np.flatnonzero(water_ref & train_blocks); il = np.flatnonzero(land_ref & train_blocks)
    info = {'otsu': t_otsu, 'otsu_global': t_glob, 'otsu_global_km2': round(float(((mndwi > t_glob) & valid).sum()) * 4e-4, 2),
            'mndwi_hist': hist, 'hist_range': rng_h, 'rf_train': [int(len(iw)), int(len(il))]}
    if len(iw) >= 300 and len(il) >= 300:
        from sklearn.ensemble import RandomForestClassifier
        iw = rng.choice(iw, min(4000, len(iw)), replace=False); il = rng.choice(il, min(8000, len(il)), replace=False)
        X = np.stack([np.nan_to_num(f.ravel()[np.r_[iw, il]]) for f in feats], 1)
        y = np.r_[np.ones(len(iw)), np.zeros(len(il))]
        clf = RandomForestClassifier(n_estimators=60, max_depth=12, min_samples_leaf=3, n_jobs=-1, random_state=7).fit(X, y)
        cand = np.flatnonzero(valid & ((mndwi > -0.3) | (ndwi > -0.3)))
        for k in range(0, len(cand), 2_000_000):
            ix = cand[k:k + 2_000_000]
            Xc = np.stack([np.nan_to_num(f.ravel()[ix]) for f in feats], 1)
            rf_mask.ravel()[ix] = clf.predict(Xc) > 0.5
        info['rf_importance'] = [round(float(v), 4) for v in clf.feature_importances_]
        out['rf'] = rf_mask
    for k in out:
        out[k] = out[k] & valid
    for k in snow:
        snow[k] = snow[k] & valid
    return out, snow, info, {'ndwi': ndwi, 'mndwi': mndwi, 'nir': n}


def main():
    t0 = time.time()
    T, W, H, basin = grid()
    cat = pystac_client.Client.open('https://planetarycomputer.microsoft.com/api/stac/v1', modifier=pcs.sign_inplace)
    occ, wc, hand = statics(cat, T, W, H)
    log('grid', W, H, 'basin km2', round(basin.sum() * 4e-4, 1), f'{time.time() - t0:.0f} s')
    bb = bbox_ll(T, W, H)
    items = list(cat.search(collections=['sentinel-2-l2a'], bbox=bb, datetime=f'{YEAR}-02-01/{YEAR}-05-31',
                            query={'eo:cloud_cover': {'lt': 85}}).items())
    by = defaultdict(list)
    for it in items:
        by[it.datetime.strftime('%Y%m%d')].append(it)
    log('items', len(items), 'dates', len(by))
    rows, cols = np.indices((H, W))
    train_blocks = ((rows // 50 + cols // 50) % 2) == 0
    zones = {'basin': basin, 'low': basin & (hand < 2), 'perm': basin & (occ >= 90), 'seas': basin & (occ >= 1) & (occ < 90),
             'never': basin & (occ == 0)}
    rng = np.random.default_rng(11)
    res = []
    dates = MAP_DATES if MAPS else sorted(by)
    if PART:
        dates = [d for d in dates if PART[0] <= d <= PART[1]]
        log('part', PART, 'dates', len(dates))
    if TEST:
        dates = [d for d in sorted(by) if d[4:6] == '03' and min(i.properties.get('eo:cloud_cover', 100) for i in by[d]) < 20][:2]
        log('test dates', dates)
    for d in dates:
        try:
            t1 = time.time()
            bands, scl = load_date(by[d], T, W, H)
            valid = basin & np.isin(scl, CLEAR) & (bands['B03'] > 0)
            frac = valid.sum() / basin.sum()
            if frac < 0.05 and not MAPS:
                log(d, 'skip clear', round(float(frac), 3)); continue
            M, SN, info, idx = models(bands, scl, valid, occ, wc, hand, train_blocks, rng)
            ev = ~train_blocks
            water_ref = valid & (occ >= 90) & (wc == 80) & ~SN['ndsi'] & ev
            land_ref = valid & (occ == 0) & (hand >= 5) & np.isin(wc, LAND) & ev
            r = {'date': d, 'tiles': [i.id for i in by[d]], 'clear_frac': round(float(frac), 4), 'clear_km2': round(float(valid.sum()) * 4e-4, 2),
                 'otsu': round(info['otsu'], 3), 'otsu_global': round(info['otsu_global'], 3), 'otsu_global_km2': info['otsu_global_km2'],
                 'rf_train': info['rf_train'], 'rf_importance': info.get('rf_importance'),
                 'mndwi_hist': info['mndwi_hist'], 'snow': {}, 'water': {}, 'ref': {}, 'pair': {}}
            for k, m in SN.items():
                r['snow'][k] = {z: round(float((m & zm).sum()) * 4e-4, 3) for z, zm in zones.items()}
            for k, m in M.items():
                r['water'][k] = {z: round(float((m & zm).sum()) * 4e-4, 3) for z, zm in zones.items()}
                r['water'][k]['on_snow'] = round(float((m & SN['ndsi']).sum()) * 4e-4, 3)
                r['ref'][k] = {'recall': round(float((m & water_ref).sum()) / max(1, water_ref.sum()), 4),
                               'false_alarm': round(float((m & land_ref).sum()) / max(1, land_ref.sum()), 5)}
            r['ref_n'] = [int(water_ref.sum()), int(land_ref.sum())]
            ks = list(M)
            for i, a in enumerate(ks):
                for b in ks[i + 1:]:
                    r['pair'][f'{a}|{b}'] = round(float((M[a] & M[b] & ev).sum()) * 4e-4, 3)
            r['eval_water'] = {k: round(float((M[k] & ev).sum()) * 4e-4, 3) for k in ks}
            r['eval_km2'] = round(float((valid & ev).sum()) * 4e-4, 2)
            res.append(r)
            log(d, 'clear', round(float(frac), 3), 'otsu', r['otsu'], {k: r['water'][k]['basin'] for k in ks}, 'snow', r['snow']['ndsi']['basin'],
                f'{time.time() - t1:.0f} s')
            if MAPS:
                save_maps(d, bands, scl, valid, M, SN, basin, T)
        except Exception:
            log(d, 'FAIL', traceback.format_exc()[-1500:])
    if not MAPS:
        (OUT / (f'{YEAR}_{P[2]}-{P[3]}.json' if PART else f'{YEAR}.json')).write_text(json.dumps({'year': YEAR, 'grid': [list(T)[:6], W, H], 'basin_km2': round(float(basin.sum()) * 4e-4, 2),
                                                     'zones_km2': {z: round(float(m.sum()) * 4e-4, 2) for z, m in zones.items()},
                                                     'dates': res}, ensure_ascii=False), encoding='utf8')
    else:
        (OUT / f'{YEAR}_maps.json').write_text(json.dumps({'grid': [list(T)[:6], W, H], 'dates': res}, ensure_ascii=False), encoding='utf8')
    log('done', len(res), f'{time.time() - t0:.0f} s')


def save_maps(d, bands, scl, valid, M, SN, basin, T):
    """Зображення для демо: долина (AOI) у справжніх і хибних кольорах шириною 1600 px, басейн 1000 px; маски моделей
    бітами: долина 40 м, басейн 80 м (більшість субпікселів)."""
    from PIL import Image
    from grid20 import aoi_window
    def stretch(a, lo, hi):
        return (np.clip((a - lo) / (hi - lo), 0, 1) ** 0.85 * 255).astype(np.uint8)
    def down(a, k):
        h, w = a.shape[0] // k * k, a.shape[1] // k * k
        return a[:h, :w].reshape(h // k, k, w // k, k).mean((1, 3))
    r0, r1, c0, c1 = aoi_window(T, *valid.shape[::-1])
    for tag, (sl, k, width) in {'aoi': ((slice(r0, r1), slice(c0, c1)), 1, 1600), 'basin': ((slice(None), slice(None)), 4, 1000)}.items():
        tc = np.dstack([stretch(down(bands[b][sl], k), 0.0, 0.22) for b in ('B04', 'B03', 'B02')])
        fc = np.dstack([stretch(down(bands['B11'][sl], k), 0.0, 0.40), stretch(down(bands['B08'][sl], k), 0.0, 0.50), stretch(down(bands['B04'][sl], k), 0.0, 0.22)])
        for nm, im in (('tc', tc), ('fc', fc)):
            img = Image.fromarray(im)
            img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
            img.save(OUT / f'{d}_{tag}_{nm}.webp', quality=84)
        bits = np.zeros(valid[sl].shape, np.uint16)
        for i, m in enumerate(MODELS):
            if m in M:
                bits |= (M[m][sl].astype(np.uint16) << i)
        bits |= (SN['ndsi'][sl].astype(np.uint16) << 8) | (valid[sl].astype(np.uint16) << 9) | (basin[sl].astype(np.uint16) << 10)
        kk = 2 if tag == 'aoi' else 4
        h, w = bits.shape[0] // kk * kk, bits.shape[1] // kk * kk
        out = np.zeros((h // kk, w // kk), np.uint16)
        for i in range(11):
            plane = ((bits[:h, :w] >> i) & 1).reshape(h // kk, kk, w // kk, kk).mean((1, 3)) >= 0.5
            out |= plane.astype(np.uint16) << i
        np.savez_compressed(OUT / f'{d}_{tag}_bits.npz', bits=out, res=20.0 * kk)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        log(traceback.format_exc()[-3000:])
        raise
