"""Сітка 20 м (UTM 34N) за межею басейну Бебжі і статичні шари на ній: маска басейну, JRC GSW (частота води),
ESA WorldCover 2021, HAND (з сітки 60 м). Спільне для задач Sentinel-1 і Sentinel-2."""
import json
import numpy as np
import rasterio
from rasterio import features
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from shapely.geometry import shape
from shapely.ops import transform as stransform
import pyproj
from common import RAW, CRS

RES = 20.0


def basin_poly_utm():
    f = json.loads((RAW / 'static' / 'basin.geojson').read_text())
    tr = pyproj.Transformer.from_crs('EPSG:4326', CRS, always_xy=True)
    return stransform(lambda x, y, z=None: tr.transform(x, y), shape(f['geometry']))


def grid(res=RES, margin=1000.0):
    p = basin_poly_utm()
    x0, y0, x1, y1 = p.bounds
    x0 = np.floor((x0 - margin) / 60) * 60; y0 = np.floor((y0 - margin) / 60) * 60
    x1 = np.ceil((x1 + margin) / 60) * 60; y1 = np.ceil((y1 + margin) / 60) * 60
    W, H = int((x1 - x0) / res), int((y1 - y0) / res)
    T = from_origin(x0, y1, res, res)
    mask = features.rasterize([(p, 1)], out_shape=(H, W), transform=T, dtype='uint8').astype(bool)
    return T, W, H, mask


def bbox_ll(T, W, H):
    tr = pyproj.Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True)
    xs = [T.c, T.c + W * T.a]; ys = [T.f, T.f + H * T.e]
    lo, la = tr.transform([xs[0], xs[1], xs[0], xs[1]], [ys[0], ys[0], ys[1], ys[1]])
    return (min(lo), min(la), max(lo), max(la))


def warp(href, T, W, H, resampling=Resampling.nearest, dtype=None, nodata=0, ovr=None):
    """Перепроєктувати растр на сітку. ovr: рівень огляду COG (0 = удвічі грубіше, 1 = вчетверо), щоб не читати повну
    роздільність, коли сітка грубша за знімок."""
    kw = {'OVERVIEW_LEVEL': ovr} if ovr is not None else {}
    if 'blob.core.windows.net' in href:
        # підпис із пошуку спливає приблизно за 45 хв: підписуємо заново з кешу токенів, який сам оновлюється
        import planetary_computer as pcs
        href = pcs.sign_url(href.split('?')[0])
    try:
        src0 = rasterio.open(href, **kw)
    except Exception:
        src0 = rasterio.open(href)
    with src0 as src:
        with WarpedVRT(src, crs=CRS, transform=T, width=W, height=H, resampling=resampling,
                       src_nodata=src.nodata if src.nodata is not None else nodata, nodata=nodata) as vrt:
            a = vrt.read(1)
    return a.astype(dtype) if dtype else a


def statics(cat, T, W, H):
    """JRC occurrence (0-100), WorldCover (клас), HAND (м) на сітці."""
    bb = bbox_ll(T, W, H)
    occ = np.zeros((H, W), np.uint8)
    for it in cat.search(collections=['jrc-gsw'], bbox=bb).items():
        a = warp(it.assets['occurrence'].href, T, W, H, Resampling.nearest, 'uint8', 255)
        m = (a <= 100) & (occ == 0); occ[m] = a[m]
    wc = np.zeros((H, W), np.uint8)
    for it in cat.search(collections=['esa-worldcover'], bbox=bb).items():
        if '2021' not in it.id:
            continue
        a = warp(it.assets['map'].href, T, W, H, Resampling.mode, 'uint8', 0)
        m = (a > 0) & (wc == 0); wc[m] = a[m]
    g = np.load(RAW / 'static' / 'grid60.npz')
    T60 = g['transform']; hand60 = g['hand'] / 10.0
    rows = ((T.f + (np.arange(H) + 0.5) * T.e) - T60[5]) / T60[4]
    cols = ((T.c + (np.arange(W) + 0.5) * T.a) - T60[2]) / T60[0]
    ri = np.clip(rows.astype(int), 0, hand60.shape[0] - 1); ci = np.clip(cols.astype(int), 0, hand60.shape[1] - 1)
    hand = hand60[ri[:, None], ci[None, :]].astype(np.float32)
    return occ, wc, hand


def otsu(values, lo, hi, bins=200):
    h, e = np.histogram(values, bins=bins, range=(lo, hi))
    c = (e[:-1] + e[1:]) / 2
    w0 = np.cumsum(h); w1 = w0[-1] - w0
    m0 = np.cumsum(h * c) / np.maximum(w0, 1)
    m1 = (np.sum(h * c) - np.cumsum(h * c)) / np.maximum(w1, 1)
    var = w0 * w1 * (m0 - m1) ** 2
    return float(c[np.argmax(var)]), h.tolist(), [float(lo), float(hi)]


# Долина Бебжі від Штабіна до Бурзина (довгота, широта) для збільшених карт
AOI_LL = (22.33, 53.20, 23.22, 53.73)


def aoi_window(T, W, H):
    tr = pyproj.Transformer.from_crs('EPSG:4326', CRS, always_xy=True)
    xs, ys = tr.transform([AOI_LL[0], AOI_LL[2], AOI_LL[0], AOI_LL[2]], [AOI_LL[1], AOI_LL[1], AOI_LL[3], AOI_LL[3]])
    c0 = max(0, int((min(xs) - T.c) / T.a)); c1 = min(W, int((max(xs) - T.c) / T.a))
    r0 = max(0, int((max(ys) - T.f) / T.e)); r1 = min(H, int((min(ys) - T.f) / T.e))
    c1 = c0 + (c1 - c0) // 4 * 4; r1 = r0 + (r1 - r0) // 4 * 4
    return r0, r1, c0, c1
