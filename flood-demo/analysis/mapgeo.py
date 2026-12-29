"""Геометрія карти басейну для демо: рамка в UTM 34N, переведення в одиниці карти (ширина 1000), контур басейну,
річки, пости, станції, тло (відтінений рельєф і постійна вода JRC)."""
import json
import numpy as np
import pyproj
from shapely.geometry import shape, mapping
from shapely.ops import transform as stransform
from common import RAW, CRS

TO_UTM = pyproj.Transformer.from_crs('EPSG:4326', CRS, always_xy=True)
TO_LL = pyproj.Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True)


class Frame:
    """Рамка карти в UTM з полем 3 км навколо басейну; одиниці карти: ширина 1000."""

    def __init__(self, margin=3000.0, width=1000.0):
        b = json.loads((RAW / 'static' / 'basin.geojson').read_text())
        self.basin_ll = shape(b['geometry'])
        self.basin = stransform(lambda x, y, z=None: TO_UTM.transform(x, y), self.basin_ll)
        x0, y0, x1, y1 = self.basin.bounds
        self.x0, self.y0, self.x1, self.y1 = x0 - margin, y0 - margin, x1 + margin, y1 + margin
        self.k = width / (self.x1 - self.x0)
        self.W = width; self.H = round((self.y1 - self.y0) * self.k, 1)

    def xy(self, x, y):
        return round((x - self.x0) * self.k, 1), round((self.y1 - y) * self.k, 1)

    def ll(self, lon, lat):
        return self.xy(*TO_UTM.transform(lon, lat))

    def path(self, geom, ll=True, tol=0.0):
        g = stransform(lambda x, y, z=None: TO_UTM.transform(x, y), geom) if ll else geom
        if tol:
            g = g.simplify(tol)
        parts = []

        def ring(coords, close):
            pts = [self.xy(x, y) for x, y in coords]
            s = 'M' + 'L'.join(f'{a:g} {b:g}' for a, b in pts)
            return s + ('Z' if close else '')
        if g.geom_type in ('Polygon', 'MultiPolygon'):
            polys = [g] if g.geom_type == 'Polygon' else list(g.geoms)
            for p in polys:
                parts.append(ring(p.exterior.coords, True))
                for i in p.interiors:
                    parts.append(ring(i.coords, True))
        elif g.geom_type in ('LineString', 'MultiLineString'):
            lines = [g] if g.geom_type == 'LineString' else list(g.geoms)
            for l in lines:
                if len(l.coords) > 1:
                    parts.append(ring(l.coords, False))
        return ''.join(parts)


def background(fr, px_w=1000):
    """Тло карти: відтінений рельєф Copernicus (60 м), постійна вода JRC, поза басейном притемнено. RGBA, ширина px_w."""
    from PIL import Image
    g = np.load(RAW / 'static' / 'grid60.npz')
    T = g['transform']; dem = g['dem'] / 10.0; occ = g['occ']; basin = g['basin']
    # вирізати рамку
    c0 = int((fr.x0 - T[2]) / T[0]); c1 = int(np.ceil((fr.x1 - T[2]) / T[0]))
    r0 = int((fr.y1 - T[5]) / T[4]); r1 = int(np.ceil((fr.y0 - T[5]) / T[4]))
    c0, r0 = max(c0, 0), max(r0, 0)
    d = dem[r0:r1, c0:c1].astype(float); o = occ[r0:r1, c0:c1]; b = basin[r0:r1, c0:c1]
    gy, gx = np.gradient(d, 60.0)
    az, alt = np.radians(315), np.radians(40)
    slope = np.arctan(np.hypot(gx, gy) * 3.0); aspect = np.arctan2(-gx, gy)
    hs = np.clip(np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect), 0, 1)
    lo, hi = np.nanpercentile(d[b], [2, 98])
    el = np.clip((d - lo) / (hi - lo), 0, 1)
    base = np.array([20, 27, 38]); top = np.array([58, 70, 86])
    rgb = (base[None, None] * (1 - el[..., None]) + top[None, None] * el[..., None]) * (0.55 + 0.6 * hs[..., None])
    water = o >= 50
    rgb[water] = [24, 74, 120]
    alpha = np.where(b, 255, 120).astype(np.uint8)
    rgb = np.where(b[..., None], rgb, rgb * 0.55)
    img = np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), alpha])
    im = Image.fromarray(img, 'RGBA')
    h = round(im.height * px_w / im.width)
    return im.resize((px_w, h), Image.LANCZOS)
