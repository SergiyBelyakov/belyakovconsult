"""Ролик «Один міст на ремонті» до демо «Мости Києва»: вертикаль 9:16 (1080×1920, 25 с), UA і EN.

Карта Києва з даних демо (bridges-demo/src/model/net.js: вода, дороги, мости, щільність населення), маршрут
Троєщина → Хрещатик о 8:00, перекриття Північного мосту, перерахунок маршруту 35 → 50 хв, куди переходить потік
перекритого мосту, реверсна смуга на мосту Патона і заклик спробувати модель. Усі числа з моделі демо
(scripts/bridges_scene.json; модель спрощена, на відкритих даних). Весь зміст текстом на екрані (перегляд без звуку).

Запуск: python scripts/make_bridges_video.py <папка> <uk|en>
"""
from __future__ import annotations

import json
import math
import re
import subprocess
import sys
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brand  # noqa: E402
import music  # noqa: E402
from make_fun import FPS, SR, Mix, ease, sfx_ding, sfx_whoosh  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NET = json.loads((ROOT / "bridges-demo/src/model/net.js").read_text(encoding="utf-8").split("export const NET = ", 1)[1].rstrip().rstrip(";"))
SC = json.loads((Path(__file__).resolve().parent / "bridges_scene.json").read_text(encoding="utf-8"))

W, H, TOTAL = 1080, 1920, 25.0
MAP_Y, MAP = 430, 1080                       # квадрат карти між заголовком і підписом
X0, Y0, VS = -750.0, -1720.0, 3100.0         # видима область карти в одиницях 5 м
B2 = 2160                                    # статична карта малюється вдвічі більшою (згладжування)
CUTS = [0.0, 3.2, 7.6, 12.4, 17.4, 21.4]
BG, INK = (6, 10, 17), (14, 17, 23)
WATER, WATER_EDGE = (12, 35, 66), (78, 150, 255)
CYAN, AMBER, CORAL, SLATE, MAGENTA = (34, 211, 238), (255, 176, 32), (255, 107, 107), (96, 106, 124), (236, 72, 153)
RUBY, WHITE, SILVER = brand.RUBY, (244, 246, 248), (168, 176, 188)
IDS = ["north", "podil", "metro", "paton", "darn", "south"]
NAMES = {"uk": ["Північний", "Подільський", "Метро", "Патона", "Дарницький", "Південний"],
         "en": ["North", "Podilskyi", "Metro", "Paton", "Darnytskyi", "South"]}
LABELS = {"Троєщина", "Оболонь", "Поділ", "Печерськ", "Дарниця", "Позняки", "Лівобережний", "Березняки", "Воскресенка"}

T = {
    "uk": {
        "kick": "МОДЕЛЬ РУХУ · КИЇВ",
        "h": ["ОДИН МІСТ\nНА РЕМОНТІ", "ТРОЄЩИНА\n→ ХРЕЩАТИК", "ПІВНІЧНИЙ МІСТ\nПЕРЕКРИТО", "КУДИ ПОЇХАЛО\nМІСТО", "А ЯКЩО ДАТИ\nПІКУ СМУГУ?", "ПЕРЕКРИЙТЕ\nМІСТ САМІ"],
        "s1": "Скільки це коштує саме вам?", "s2": "8:00, через Північний міст", "min": "хв",
        "s3": "той самий маршрут через Подільський міст",
        "s4a": "{} авто за годину шукають інший міст", "s4b": "{} пересідають на метро чи не їдуть",
        "s5a": "менше затримок\nна мостах за добу", "s5b": "одна реверсна смуга на мосту Патона:\n7:00-10:00 на правий берег, 16:00-20:00 на лівий",
        "s6a": "belyakovconsult.com", "s6b": "Лабораторія даних · Мости Києва",
        "note": "Модель на відкритих даних OpenStreetMap, припущення спрощені",
        "cover": ["ОДИН МІСТ", "НА РЕМОНТІ"], "coverB": "+15 хв саме вам",
    },
    "en": {
        "kick": "TRAFFIC MODEL · KYIV",
        "h": ["ONE BRIDGE\nUNDER REPAIR", "TROIESHCHYNA\n→ KHRESHCHATYK", "NORTH BRIDGE\nCLOSED", "WHERE THE CITY\nGOES", "WHAT IF THE PEAK\nGETS A LANE?", "CLOSE A BRIDGE\nYOURSELF"],
        "s1": "What does it cost you?", "s2": "8:00, via the North Bridge", "min": "min",
        "s3": "the same trip via the Podilskyi Bridge",
        "s4a": "{} cars an hour look for another bridge", "s4b": "{} switch to the metro or skip the trip",
        "s5a": "less delay at\nbridges per day", "s5b": "one reversible lane on the Paton Bridge:\n7-10 am to the right bank, 4-8 pm to the left",
        "s6a": "belyakovconsult.com", "s6b": "Data Lab · Kyiv bridges",
        "note": "Model on open OpenStreetMap data, simplified assumptions",
        "cover": ["ONE BRIDGE", "UNDER REPAIR"], "coverB": "+15 min for you",
    },
}


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def seg(t, a, b):
    return clamp((t - a) / max(1e-6, b - a))


def num(v, lang):
    s = f"{int(round(v)):,}"
    return s.replace(",", " " if lang == "uk" else ",")


# ---------- статична карта ----------
def to_base(x, y):
    return ((x - X0) / VS * B2, (y - Y0) / VS * B2)


def water_rings():
    rings, cur, px, py = [], None, 0, 0
    for cmd, args in re.findall(r"([Mlz])([^Mlz]*)", NET["water"]):
        v = [float(a) for a in re.findall(r"-?\d+(?:\.\d+)?", args)]
        if cmd == "M":
            px, py = v[0], v[1]; cur = [(px, py)]
        elif cmd == "l":
            for i in range(0, len(v), 2):
                px += v[i]; py += v[i + 1]; cur.append((px, py))
        else:
            if cur and len(cur) > 2:
                rings.append(cur)
            cur = None
    return rings


def edge_points():
    N, E, G, O = NET["nodes"], NET["edges"], NET["geo"], NET["off"]
    out = []
    for i in range(len(E) // 4):
        a, b, _, c = E[4 * i:4 * i + 4]
        pts = [(N[2 * a], N[2 * a + 1])]; x, y = pts[0]
        for k in range(O[i], O[i + 1]):
            x += G[2 * k]; y += G[2 * k + 1]; pts.append((x, y))
        pts.append((N[2 * b], N[2 * b + 1]))
        out.append((c, pts))
    return out


@lru_cache(maxsize=2)
def base_map(lang):
    img = Image.new("RGB", (B2, B2), BG)
    # щільність населення: м'які кобальтові плями
    dens = Image.new("L", (B2, B2), 0)
    dd = ImageDraw.Draw(dens)
    D = NET["dens"]; pmax = max(D[i + 2] for i in range(0, len(D), 4))
    for i in range(0, len(D), 4):
        p = D[i + 2]
        if p < 1:
            continue
        x, y = to_base((D[i] + 0.5) * 100, (D[i + 1] + 0.5) * 100)
        r = max(3, 40 * math.sqrt(p / pmax)) / VS * B2
        dd.ellipse([x - r, y - r, x + r, y + r], fill=int(70 + 120 * math.sqrt(p / pmax)))
    dens = dens.filter(ImageFilter.GaussianBlur(6))
    img = Image.composite(Image.new("RGB", (B2, B2), (40, 74, 150)), img, dens.point(lambda v: int(v * 0.42)))
    # вода з островами (парність перетинів)
    mask = Image.new("1", (B2, B2), 0)
    for r in water_rings():
        m = Image.new("1", (B2, B2), 0)
        ImageDraw.Draw(m).polygon([to_base(x, y) for x, y in r], fill=1)
        mask = ImageChops.logical_xor(mask, m)
    img.paste(WATER, mask=mask)
    edge = mask.convert("L").filter(ImageFilter.FIND_EDGES).point(lambda v: 120 if v > 0 else 0)
    img = Image.composite(Image.new("RGB", (B2, B2), WATER_EDGE), img, edge.filter(ImageFilter.GaussianBlur(1.2)))
    # дороги за класами
    lay = Image.new("RGBA", (B2, B2), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lay)
    style = {3: (1.6, 46), 2: (2.2, 74), 1: (3.2, 110), 0: (4.6, 150)}
    for cls in (3, 2, 1, 0):
        w, a = style[cls]
        for c, pts in edge_points():
            if c == cls:
                ld.line([to_base(x, y) for x, y in pts], fill=(205, 214, 228, a), width=int(round(w)), joint="curve")
    img = Image.alpha_composite(img.convert("RGBA"), lay)
    # назви місцевостей
    f = brand.font("body-semi", 30)
    td = ImageDraw.Draw(img)
    for uk, en, x, y, side in NET["labels"]:
        if uk not in LABELS:
            continue
        s = (en if lang == "en" else uk).upper()
        px, py = to_base(x, y)
        tw = td.textlength(s, font=f)
        td.text((px - tw / 2, py - 16), s, font=f, fill=(222, 230, 242, 120), stroke_width=4, stroke_fill=(6, 10, 17, 255))
    return img.convert("RGB")


# ---------- допоміжне для кадру ----------
@lru_cache(maxsize=256)
def text_img(s, kind, size, color, stroke=0):
    f = brand.font(kind, size)
    lines = s.split("\n")
    asc, desc = f.getmetrics()
    lh = int((asc + desc) * 1.02)
    wmax = max(int(f.getlength(l)) for l in lines) + 2 * stroke + 4
    im = Image.new("RGBA", (wmax, lh * len(lines) + 2 * stroke + 6), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i, l in enumerate(lines):
        d.text((stroke + 2, stroke + i * lh), l, font=f, fill=color, stroke_width=stroke, stroke_fill=(6, 10, 17, 255) if stroke else None)
    return im


def paste(frame, im, x, y, a=1.0, anchor="lt"):
    if a <= 0:
        return
    if a < 1:
        im = im.copy(); im.putalpha(im.getchannel("A").point(lambda v: int(v * a)))
    w, h = im.size
    if anchor[0] == "m":
        x -= w // 2
    if anchor[1] == "m":
        y -= h // 2
    frame.alpha_composite(im, (int(x), int(y)))


def plen(pts):
    return [0.0] + list(np.cumsum([math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]))


def partial(pts, f):
    if f >= 1:
        return pts
    L = plen(pts); target = L[-1] * f
    out = [pts[0]]
    for i in range(1, len(pts)):
        if L[i] >= target:
            t = (target - L[i - 1]) / max(1e-9, L[i] - L[i - 1])
            out.append((pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t))
            return out
        out.append(pts[i])
    return out


def load_col(x):
    return SLATE if x is None else CYAN if x < 0.75 else AMBER if x <= 1.0 else CORAL


class Video:
    def __init__(self, lang):
        self.lang, self.t = lang, T[lang]
        self.base = base_map(lang)
        self.br = [NET["bridges"][i] for i in IDS]
        self.rN, self.rP = [tuple(p) for p in SC["routes"]["north"]], [tuple(p) for p in SC["routes"]["podil"]]

    # камера: центр і масштаб у часі
    def view(self, t):
        north, paton = self.br[0]["mid"], self.br[3]["mid"]
        cx0, cy0, z = X0 + VS / 2, Y0 + VS / 2, 1.0
        keys = [(0, (cx0, cy0, 1.0)), (3.2, (cx0, cy0, 1.04)), (7.6, (cx0, cy0, 1.04)), (9.0, (north[0] + 120, north[1] - 80, 1.5)),
                (12.4, (north[0] + 120, north[1] - 80, 1.5)), (13.4, (cx0, cy0, 1.0)), (17.4, (cx0, cy0, 1.02)),
                (18.6, (paton[0], paton[1], 1.9)), (21.4, (paton[0], paton[1], 1.95)), (22.4, (cx0, cy0, 1.0)), (TOTAL, (cx0, cy0, 1.0))]
        for (ta, a), (tb, b) in zip(keys, keys[1:]):
            if ta <= t <= tb:
                k = 0.5 - 0.5 * math.cos(math.pi * seg(t, ta, tb))
                cx, cy, z = (a[i] + (b[i] - a[i]) * k for i in range(3))
                break
        vs = VS / z
        vx0 = clamp(cx - vs / 2, X0, X0 + VS - vs); vy0 = clamp(cy - vs / 2, Y0, Y0 + VS - vs)
        return vx0, vy0, vs

    def map_layer(self, t, v):
        vx0, vy0, vs = v
        box = [int((vx0 - X0) / VS * B2), int((vy0 - Y0) / VS * B2)]
        side = int(vs / VS * B2)
        img = self.base.crop((box[0], box[1], box[0] + side, box[1] + side)).resize((MAP, MAP), Image.BILINEAR).convert("RGBA")
        S = MAP / vs
        P = lambda p: ((p[0] - vx0) * S, (p[1] - vy0) * S)
        glow = Image.new("RGBA", (MAP, MAP), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
        core = Image.new("RGBA", (MAP * 2, MAP * 2), (0, 0, 0, 0)); c = ImageDraw.Draw(core)
        P2 = lambda p: ((p[0] - vx0) * S * 2, (p[1] - vy0) * S * 2)
        closed = t >= 8.2
        load = SC["load"]["north"] if t >= 12.4 else SC["load"]["base"]
        # мости
        for i, b in enumerate(self.br):
            x = load[i]
            col = load_col(x)
            if i == 0 and closed:
                flash = 1 - seg(t, 8.2, 9.0)
                col = tuple(int(RUBY[k] * flash + SLATE[k] * (1 - flash)) for k in range(3))
            for poly in b["geo"]:
                pts = [P(p) for p in poly]; pts2 = [P2(p) for p in poly]
                if len(pts) < 2:
                    continue
                if not (i == 0 and closed and t > 9.0):
                    g.line(pts, fill=col + (150,), width=14, joint="curve")
                if i == 0 and closed and t > 9.0:       # перекритий: пунктир
                    L = plen(pts2); n = int(L[-1] // 22)
                    for k in range(n):
                        if k % 2 == 0:
                            a, bb = partial(pts2, k / max(1, n)), partial(pts2, (k + 1) / max(1, n))
                            c.line([a[-1], bb[-1]], fill=SLATE + (255,), width=9)
                else:
                    c.line(pts2, fill=col + (255,), width=11, joint="curve")
        # маршрут: через Північний (3.2-8.6), через Подільський з 8.9
        def route(pts, f, a=1.0):
            pp = partial([P(p) for p in pts], f); pp2 = partial([P2(p) for p in pts], f)
            if len(pp) < 2:
                return
            g.line(pp, fill=RUBY + (int(220 * a),), width=22, joint="curve")
            c.line(pp2, fill=(255, 255, 255, int(255 * a)), width=8, joint="curve")
            hx, hy = pp2[-1]
            if f < 1:
                c.ellipse([hx - 14, hy - 14, hx + 14, hy + 14], fill=(255, 255, 255, int(255 * a)))
        if 3.6 <= t < 9.0:
            route(self.rN, ease(seg(t, 3.6, 6.0)), 1 - seg(t, 8.3, 8.9))
        if t >= 8.9 and t < 12.6:
            route(self.rP, ease(seg(t, 8.9, 10.7)))
        if 12.6 <= t < 13.4:
            route(self.rP, 1, 1 - seg(t, 12.6, 13.2))
        # потоки з перекритого мосту (12.9-17.6): дуги до мостів, що приймають
        if 12.9 <= t < 17.8:
            a0 = seg(t, 12.9, 13.6) * (1 - seg(t, 17.2, 17.8))
            src = self.br[0]["mid"]
            for j in range(1, 6):
                v = SC["T"][j]
                if v <= 0:
                    continue
                dst = self.br[j]["mid"]
                mx, my = (src[0] + dst[0]) / 2 + 700, (src[1] + dst[1]) / 2
                curve = [((1 - s) ** 2 * src[0] + 2 * (1 - s) * s * mx + s * s * dst[0], (1 - s) ** 2 * src[1] + 2 * (1 - s) * s * my + s * s * dst[1]) for s in np.linspace(0, 1, 40)]
                grow = ease(seg(t, 13.0 + 0.25 * j, 14.2 + 0.25 * j))
                w = 3 + 14 * math.sqrt(v / SC["T"][1])
                pts = partial([P(p) for p in curve], grow)
                if len(pts) > 1:
                    g.line(pts, fill=CYAN + (int(150 * a0),), width=int(w * 2), joint="curve")
                    c.line(partial([P2(p) for p in curve], grow), fill=CYAN + (int(255 * a0),), width=int(w), joint="curve")
                if grow >= 1:                            # частинки вздовж дуги
                    for k in range(4):
                        s = ((t * 0.55 + k / 4 + j * 0.13) % 1.0)
                        px, py = P2(curve[min(39, int(s * 39))])
                        c.ellipse([px - 7, py - 7, px + 7, py + 7], fill=(255, 255, 255, int(230 * a0)))
        # точки A і B
        if t >= 3.3:
            pop = ease(seg(t, 3.3, 3.8)) * (1 - seg(t, 21.6, 22.2))
            for (x, y), col, lab in ((SC["A"], CYAN, "A"), (SC["B"], MAGENTA, "B")):
                px, py = P2((x, y)); r = 30 * pop
                if r > 1:
                    c.ellipse([px - r - 8, py - r - 8, px + r + 8, py + r + 8], fill=(6, 10, 17, 230), outline=col + (255,), width=6)
                    c.ellipse([px - r * 0.62, py - r * 0.62, px + r * 0.62, py + r * 0.62], fill=col + (255,))
        glow = glow.filter(ImageFilter.GaussianBlur(9))
        img = Image.alpha_composite(img, glow)
        img = Image.alpha_composite(img, core.resize((MAP, MAP), Image.LANCZOS))
        d = ImageDraw.Draw(img)
        # хрестик на перекритому мосту
        if closed and t < 21.6:
            mx, my = P(self.br[0]["mid"]); s = 1 + 0.6 * (1 - ease(seg(t, 8.2, 8.7)))
            r = 26 * s
            d.ellipse([mx - r, my - r, mx + r, my + r], fill=RUBY + (255,))
            d.line([mx - r * 0.42, my - r * 0.42, mx + r * 0.42, my + r * 0.42], fill=WHITE, width=6)
            d.line([mx - r * 0.42, my + r * 0.42, mx + r * 0.42, my - r * 0.42], fill=WHITE, width=6)
        # підписи мостів у сцені потоків: «+2 306»
        if 13.6 <= t < 17.6:
            a1 = seg(t, 13.6, 14.4) * (1 - seg(t, 17.2, 17.6))
            for j in range(1, 6):
                mx, my = P(self.br[j]["mid"])
                lab = text_img(f"{NAMES[self.lang][j]}  +{num(SC['T'][j], self.lang)}", "body-semi", 30, WHITE, 0)
                box = Image.new("RGBA", (lab.width + 26, lab.height + 14), (6, 10, 17, 215))
                ImageDraw.Draw(box).rounded_rectangle([0, 0, box.width - 1, box.height - 1], radius=12, outline=CORAL + (255,), width=2)
                box.alpha_composite(lab, (13, 5))
                paste(img, box, mx + 26, my - box.height / 2, a1)
        return img

    def lanes(self, t):
        """Переріз мосту Патона: дві смуги на лівий, реверсна посередині, дві на правий."""
        w, h = 520, 250
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle([0, 0, w - 1, h - 1], radius=24, fill=(14, 19, 29, 235), outline=(255, 255, 255, 40), width=2)
        lw = (w - 60) / 5
        flip = ease(seg(t, 18.6, 19.4))
        for i in range(5):
            x = 30 + i * lw
            up = i >= 3 or (i == 2 and flip > 0.5)
            col = CYAN if up else AMBER
            if i == 2:
                col = tuple(int(AMBER[k] * (1 - flip) + CYAN[k] * flip) for k in range(3)) if flip > 0 else SLATE
            d.rounded_rectangle([x + 6, 26, x + lw - 6, h - 26], radius=10, fill=col + (40 if i != 2 else int(40 + 60 * flip),), outline=col + (200,), width=3)
            cx = x + lw / 2
            for k in range(3):
                y = 60 + k * 50
                ph = (t * 2.2 + (k if up else 2 - k) * 0.33) % 1
                a = int(110 + 145 * (0.5 + 0.5 * math.sin(ph * 2 * math.pi)))
                if i == 2 and flip <= 0.02:
                    continue
                if up:
                    d.line([cx - 16, y + 14, cx, y - 2, cx + 16, y + 14], fill=col + (a,), width=6, joint="curve")
                else:
                    d.line([cx - 16, y - 2, cx, y + 14, cx + 16, y - 2], fill=col + (a,), width=6, joint="curve")
            if i == 2:
                tag = text_img("R", "head", 30, col + (255,))
                im.alpha_composite(tag, (int(cx - tag.width / 2), h - 26 - tag.height - 2))
        return im

    def frame(self, t):
        L, tx = self.lang, self.t
        f = Image.new("RGBA", (W, H), INK + (255,))
        v = self.view(t)
        m = self.map_layer(t, v)
        fade = (1 - 0.65 * ease(seg(t, 21.4, 22.4))) * (1 - seg(t, TOTAL - 0.45, TOTAL))      # хук видно з першого кадру
        paste(f, m, 0, MAP_Y, fade)
        # м'які переходи карти в тло зверху й знизу
        grad = Image.linear_gradient("L").resize((W, 60))
        top = Image.new("RGBA", (W, 60), INK + (255,)); top.putalpha(grad.transpose(Image.FLIP_TOP_BOTTOM))
        f.alpha_composite(top, (0, MAP_Y)); bot = Image.new("RGBA", (W, 60), INK + (255,)); bot.putalpha(grad)
        f.alpha_composite(bot, (0, MAP_Y + MAP - 60))
        # надзаголовок
        paste(f, text_img(tx["kick"], "body-semi", 30, (200, 208, 220, 255)), 72, 96, 1 - seg(t, TOTAL - 0.45, TOTAL))
        ImageDraw.Draw(f).rectangle([72, 82, 136, 86], fill=RUBY)
        # заголовок сцени
        sc = max(i for i, c in enumerate(CUTS) if t >= c)
        t0, t1 = CUTS[sc], CUTS[sc + 1] if sc + 1 < len(CUTS) else TOTAL
        a = (1.0 if sc == 0 else ease(seg(t, t0, t0 + 0.45))) * (1 - (seg(t, t1 - 0.3, t1) if sc < len(CUTS) - 1 else seg(t, TOTAL - 0.45, TOTAL)))
        hd = text_img(tx["h"][sc], "head", 88 if sc != 1 else 80, WHITE + (255,))
        paste(f, hd, 72 - (0 if sc == 0 else 30 * (1 - ease(seg(t, t0, t0 + 0.5)))), 150, a)
        ImageDraw.Draw(f).rectangle([72, 150 + hd.height + 8, 72 + int(150 * a), 150 + hd.height + 13], fill=RUBY)
        # підпис унизу
        Yb = MAP_Y + MAP + 30
        if sc == 0:
            paste(f, text_img(tx["s1"], "head-semi", 52, WHITE + (255,)), W / 2, Yb + 70, (1 - seg(t, 2.9, 3.2)), "mt")
        elif sc in (1, 2):
            n = 35 * ease(seg(t, 3.6, 6.0)) if sc == 1 else 35 + 15 * ease(seg(t, 8.9, 10.7))
            big = text_img(f"{int(round(n))} {tx['min']}", "head", 150, WHITE + (255,))
            bd = text_img(f"+15 {tx['min']}", "head", 64, WHITE + (255,))
            box = Image.new("RGBA", (bd.width + 44, bd.height + 20), (0, 0, 0, 0))
            ImageDraw.Draw(box).rounded_rectangle([0, 0, box.width - 1, box.height - 1], radius=box.height // 2, fill=RUBY + (255,))
            box.alpha_composite(bd, (22, 6))
            pop = ease(seg(t, 10.7, 11.1)) if sc == 2 else 0.0
            gap = 28
            x_num = W / 2 - big.width / 2 - (box.width + gap) / 2 * pop     # число з'їжджає ліворуч, звільняючи місце значку
            paste(f, big, x_num, Yb + 10, a)
            sub = tx["s2"] if sc == 1 or t < 8.9 else tx["s3"]
            ka = 1.0 if sc == 1 else (1 - seg(t, 8.3, 8.6)) if t < 8.9 else seg(t, 8.9, 9.3)
            paste(f, text_img(sub, "body-semi", 36, SILVER + (255,)), W / 2, Yb + 200, a * ka, "mt")
            if pop > 0:
                k = 0.7 + 0.3 * pop
                bx = box.resize((max(1, int(box.width * k)), max(1, int(box.height * k))), Image.LANCZOS)
                cx = x_num + big.width + gap + box.width / 2
                paste(f, bx, cx - bx.width / 2, Yb + 10 + (big.height - bx.height) / 2, a * pop)
        elif sc == 3:
            moved = SC["D"]; gone = SC["D"] - sum(SC["T"])
            paste(f, text_img(tx["s4a"].format(num(moved, L)), "head-semi", 46, WHITE + (255,)), W / 2, Yb + 40, a, "mt")
            paste(f, text_img(tx["s4b"].format(num(gone, L)), "body-semi", 36, SILVER + (255,)), W / 2, Yb + 130, a * ease(seg(t, 14.6, 15.2)), "mt")
        elif sc == 4:
            red = (SC["delay"]["none"] - SC["delay"]["city"]) / SC["delay"]["none"]
            big = text_img(f"−{int(round(red * 100))}%", "head", 150, CYAN + (255,))
            paste(f, big, 72, Yb + 10, a * ease(seg(t, 19.2, 19.7)))
            paste(f, text_img(tx["s5a"], "head-semi", 42, WHITE + (255,)), 72 + big.width + 28, Yb + 46, a * ease(seg(t, 19.3, 19.8)))
            paste(f, text_img(tx["s5b"], "body-semi", 32, SILVER + (255,)), 72, Yb + 196, a * ease(seg(t, 19.5, 20.0)))
            paste(f, self.lanes(t), W - 72 - 520, MAP_Y + MAP - 300, a * ease(seg(t, 17.8, 18.3)))
        else:
            lock = brand.lockup(84)
            paste(f, lock, W / 2, MAP_Y + 330, a, "mt")
            paste(f, text_img(tx["s6a"], "head", 64, WHITE + (255,)), W / 2, MAP_Y + 520, a, "mt")
            paste(f, text_img(tx["s6b"], "body-semi", 40, SILVER + (255,)), W / 2, MAP_Y + 620, a, "mt")
            pill = text_img("→", "head", 60, WHITE + (255,))
            box = Image.new("RGBA", (150, 96), (0, 0, 0, 0))
            ImageDraw.Draw(box).rounded_rectangle([0, 0, 149, 95], radius=48, fill=RUBY + (255,))
            box.alpha_composite(pill, ((150 - pill.width) // 2, (96 - pill.height) // 2 - 4))
            paste(f, box, W / 2, MAP_Y + 720, a * ease(seg(t, 22.2, 22.8)), "mt")
        # примітка про модель (весь ролик)
        paste(f, text_img(tx["note"], "body", 26, (150, 158, 172, 255)), W / 2, H - 70, 1 - seg(t, TOTAL - 0.45, TOTAL), "mt")
        return f.convert("RGB")

    def poster(self):
        """Обкладинка: карта з перекритим мостом, у центральній зоні 3:4 великі слова."""
        f = Image.new("RGBA", (W, H), INK + (255,))
        m = self.map_layer(11.2, self.view(11.2))
        paste(f, m, 0, (H - MAP) // 2 + 60, 0.9)
        shade = Image.new("RGBA", (W, H), (6, 10, 17, 0)); sd = ImageDraw.Draw(shade)
        for y in range(H):
            k = abs(y - H * 0.42) / (H * 0.5)
            sd.line([(0, y), (W, y)], fill=(6, 10, 17, int(200 * clamp(1.15 - k))))
        f.alpha_composite(shade)
        y, size = 520, 132
        while size > 70 and max(brand.font("head", size).getlength(l) for l in self.t["cover"]) > 940:
            size -= 4
        for i, line in enumerate(self.t["cover"]):
            im = text_img(line, "head", size, (RUBY + (255,)) if i == 1 else (WHITE + (255,)), 6)
            paste(f, im, W / 2, y, 1, "mt"); y += im.height - 10
        bd = text_img(self.t["coverB"], "head", 70, WHITE + (255,))
        box = Image.new("RGBA", (bd.width + 56, bd.height + 26), (0, 0, 0, 0))
        ImageDraw.Draw(box).rounded_rectangle([0, 0, box.width - 1, box.height - 1], radius=box.height // 2, fill=RUBY + (255,))
        box.alpha_composite(bd, (28, 8))
        paste(f, box, W / 2, y + 40, 1, "mt")
        paste(f, brand.lockup(64), W / 2, 1600, 1, "mt")
        return f.convert("RGB")


def soundtrack(path: Path):
    tmp = path.with_suffix(".music.wav")
    music.generate(TOTAL, CUTS[1:], "kyiv-bridges-one-bridge", tmp, "analytic")
    with wave.open(str(tmp), "rb") as w:
        ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        x = np.frombuffer(w.readframes(n), dtype="<i2").astype(np.float64) / 32768
    tmp.unlink(missing_ok=True)
    x = x.reshape(-1, ch).mean(axis=1) if ch > 1 else x
    if sr != SR:
        x = np.interp(np.linspace(0, len(x) - 1, int(len(x) * SR / sr)), np.arange(len(x)), x)
    fx = Mix(TOTAL)
    for i, c in enumerate(CUTS[1:]):
        fx.put(sfx_whoosh(0.4, 300 + i), c - 0.15, 0.3)
    fx.put(sfx_ding(392, 1.0), 8.2, 0.55)             # перекриття мосту
    fx.put(sfx_ding(1568, 0.6), 10.75, 0.3)           # +15 хв
    fx.put(sfx_ding(1175, 0.7), 19.2, 0.3)            # −20%
    n = int(TOTAL * SR)
    music_x = np.zeros(n); music_x[:min(n, len(x))] = x[:n]
    sfx = fx.x[:n] / max(1e-9, np.abs(fx.x).max()) * 0.7
    mix = music_x * 0.9 + sfx * 0.5
    mix[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))
    mix /= max(1.0, np.abs(mix).max() / 0.95)
    st = np.stack([mix, mix], axis=1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(st, -1, 1) * 32767).astype("<i2").tobytes())


def render(out_dir: Path, lang: str) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    wav = out_dir / "bridges.wav"
    soundtrack(wav)
    v = Video(lang)
    v.poster().save(out_dir / "bridges-9x16-cover.jpg", "JPEG", quality=92)
    mp4 = out_dir / "bridges-9x16.mp4"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-shortest", "-c:v", "libx264", "-preset", "veryfast",
           "-crf", "20", "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p", "-profile:v", "high",
           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-movflags", "+faststart", str(mp4)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        for i in range(int(TOTAL * FPS)):
            proc.stdin.write(v.frame(i / FPS).tobytes())
    finally:
        proc.stdin.close()
        proc.wait()
    wav.unlink(missing_ok=True)
    if proc.returncode:
        raise RuntimeError(f"ffmpeg завершився з кодом {proc.returncode}")
    return mp4


if __name__ == "__main__":
    if len(sys.argv) > 3 and sys.argv[3] == "frames":     # перевірка: кілька кадрів у PNG
        v = Video(sys.argv[2]); out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
        for s in (1.5, 5.5, 8.4, 11.5, 15.5, 19.8, 23.5):
            v.frame(s).save(out / f"f{s:05.1f}.png")
        v.poster().save(out / "cover.png")
    else:
        print(render(Path(sys.argv[1]), sys.argv[2]))
