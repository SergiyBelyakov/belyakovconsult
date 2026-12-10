"""Освітній моушн-ролик «OLAP-куб: як його будують» (05.12.2026), 9:16, 31.2 с, EN і UA.

Стиль креслення з make_data_arch.py і make_rls.py (сітка-блупринт, рамка з мітками, скляні картки), п'ять кроків.
  0.0   хук на кадрі 0: «1 клітинка», куб, що повільно повертається, і клітинка-відповідь (якір болю)
  2.4 + 4.8*i  кроки: питання і зерно, схема «зірка», виміри стають осями, агрегати наперед, запит (зріз і деталізація)
  26.4  фінал з брендом (звуковий логотип)
Музика: фірмовий трек make_nightdrive, подовжений вставкою тактів 12.0..19.2 (як у make_rls.py).

Запуск: python scripts/make_olap.py <en|uk> <out.mp4> [--stills]
"""
from __future__ import annotations

import math
import subprocess
import sys
import wave
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_data_arch as da  # noqa: E402
import make_nightdrive as nd  # noqa: E402
import premium_anchors as pa  # noqa: E402
from make_data_arch import F, edge, fit, seg  # noqa: E402
from make_nightdrive import CHAMPAGNE, RUBY, SILVER, WHITE, bwrap, ease, tracked  # noqa: E402

W, H, FPS = 1080, 1920, 30
TOTAL = 31.2
T0, SCENE = 2.4, 4.8
T_FIN = 26.4
TRACK = 3
N = 4

TEXT = {
    "uk": dict(
        hook=("OLAP-КУБ", "1 клітинка", "Відповідь на питання керівника, порахована наперед."),
        step="КРОК",
        q="Продажі за Q4 по областях?", grain="1 рядок = день × товар × точка", grain_l="Зерно таблиці фактів",
        fact="Продажі", fact_s="сума, кількість", dims=[("Дата", "рік → квартал → місяць"), ("Товар", "категорія → товар"), ("Регіон", "область → місто")],
        axes=["Дата", "Товар", "Регіон"],
        lv=["Дні", "Місяці", "Квартали", "Рік"], agg_note="Підсумки рахуються під час обробки",
        cell="Q4 · Ноутбуки · Київ", cell_v="1 240 тис.", months=["Жовт.", "Лист.", "Груд."], mv=["390", "410", "440"],
        scenes=[
            dict(t="Питання і зерно", s="Спершу питання, потім модель", p="Видно, до якого рівня деталізувати", m="Нижче за зерно не спуститися"),
            dict(t="Схема «зірка»", s="Факти в центрі, виміри навколо", p="Кожен вимір це довідник", m="Без зірки куб дає дублікати"),
            dict(t="Виміри стають осями", s="Дата, товар і регіон це осі куба", p="Питання стає координатами", m="Більшість клітинок порожні"),
            dict(t="Агрегати наперед", s="Дні → місяці → квартали → рік", p="Підсумок уже готовий", m="Усі комбінації не порахувати"),
            dict(t="Запит: зріз і деталізація", s="Одна клітинка, потім місяці", p="Відповідь за мить", m="Дані на час останньої обробки"),
        ],
        note="Умовний приклад",
        end="Ваші звіти рахують відповідь щоразу чи беруть готову?"),
    "en": dict(
        hook=("OLAP CUBE", "1 cell", "The answer to a manager’s question, computed in advance."),
        step="STEP",
        q="Q4 sales by region?", grain="1 row = day × product × outlet", grain_l="Fact table grain",
        fact="Sales", fact_s="amount, quantity", dims=[("Date", "year → quarter → month"), ("Product", "category → product"), ("Region", "region → city")],
        axes=["Date", "Product", "Region"],
        lv=["Days", "Months", "Quarters", "Year"], agg_note="Totals are computed at processing time",
        cell="Q4 · Laptops · Kyiv", cell_v="1,240k", months=["Oct", "Nov", "Dec"], mv=["390", "410", "440"],
        scenes=[
            dict(t="Questions and grain", s="Questions first, then the model", p="You know how deep to drill", m="You cannot go below the grain"),
            dict(t="Star schema", s="Facts in the centre, dimensions around", p="Each dimension is a lookup", m="No star: duplicates in the cube"),
            dict(t="Dimensions become axes", s="Date, product and region are the axes", p="A question becomes coordinates", m="Most cells are empty"),
            dict(t="Aggregates in advance", s="Days → months → quarters → year", p="The total is already there", m="You cannot precompute everything"),
            dict(t="Query: slice and drill down", s="One cell, then the months", p="An answer in an instant", m="Data as of the last processing"),
        ],
        note="Made-up example",
        end="Do your reports compute the answer every time, or pick up a ready one?"),
}


# ------------------------------------------------------------------ ізометричний куб
def cube(d, cx, cy, u, ang, fill, k, n=N, grow=1.0):
    """Видимі грані куба n×n×n при куті повороту ang (25°..65°). fill(face, a, b) -> (rgb, alpha) або None."""
    h = n / 2
    ca, sa = math.cos(ang), math.sin(ang)

    def P(i, j, z):
        x, y = (i - h) * ca - (j - h) * sa, (i - h) * sa + (j - h) * ca
        return (cx + x * u * 1.22, cy + y * u * 0.7 - z * u * grow)
    polys = []
    for a in range(n):
        for b in range(n):
            polys.append(("left", a, b, [P(a, n, b), P(a + 1, n, b), P(a + 1, n, b + 1), P(a, n, b + 1)]))
            polys.append(("right", a, b, [P(n, a, b), P(n, a + 1, b), P(n, a + 1, b + 1), P(n, a, b + 1)]))
    for a in range(n):
        for b in range(n):
            polys.append(("top", a, b, [P(a, b, n), P(a + 1, b, n), P(a + 1, b + 1, n), P(a, b + 1, n)]))
    base = {"top": 34, "left": 18, "right": 8}
    for face, a, b, pts in polys:
        f = fill(face, a, b) if fill else None
        if f:
            col, al = f
        else:
            col, al = (255, 255, 255), base[face]
        d.polygon(pts, fill=(*col, int(al * k)), outline=(*SILVER, int(120 * k)))
    return P


def card(d, box, title, sub, k, accent=False, tsize=40, ssize=30):
    if k <= 0.01:
        return
    x0, y0, x1, y1 = box
    dy = (1 - k) * 14
    fill = (*RUBY, int(40 * k)) if accent else (255, 255, 255, int(16 * k))
    out = (*(RUBY if accent else SILVER), int((230 if accent else 160) * k))
    d.rounded_rectangle([x0, y0 + dy, x1, y1 + dy], 16, fill=fill, outline=out, width=3 if accent else 2)
    cy = (y0 + y1) / 2 + dy
    d.text(((x0 + x1) / 2, cy - (20 if sub else 0)), title, font=fit("head", tsize, title, x1 - x0 - 40, 22), fill=(*WHITE, int(255 * k)), anchor="mm")
    if sub:
        d.text(((x0 + x1) / 2, cy + 26), sub, font=fit("body", ssize, sub, x1 - x0 - 40, 18),
               fill=(*((255, 150, 165) if accent else SILVER), int(255 * k)), anchor="mm")


class Film(da.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    def steps(self, d, cur, k, t):
        n = 5
        x0, x1, y = 200, 880, 1790
        tracked(d, self.T["step"], F("body-semi", 22), 540, y - 74, (*SILVER, int(170 * k)), 6)
        d.line([x0, y, x1, y], fill=(*SILVER, int(70 * k)), width=2)
        for j in range(n):
            x = x0 + j * (x1 - x0) / (n - 1)
            if cur is not None and j == cur:
                pulse = 0.75 + 0.25 * math.sin(t * 5)
                d.ellipse([x - 30, y - 30, x + 30, y + 30], fill=(*CHAMPAGNE, int(190 * pulse * k)), outline=(*CHAMPAGNE, int(255 * k)), width=2)
                col = (20, 22, 28)
            elif cur is not None and j < cur:
                d.ellipse([x - 24, y - 24, x + 24, y + 24], fill=(*CHAMPAGNE, int(60 * k)), outline=(*CHAMPAGNE, int(170 * k)), width=2)
                col = WHITE
            else:
                d.ellipse([x - 24, y - 24, x + 24, y + 24], fill=(17, 20, 26, int(255 * k)), outline=(*SILVER, int(110 * k)), width=2)
                col = SILVER
            d.text((x, y), str(j + 1), font=F("head", 28), fill=(*col, int(240 * k)), anchor="mm")

    def axes(self, d, P, k):
        T = self.T
        x0, y0 = P(0, N, 0)
        x1, y1 = P(N, N, 0)
        d.text(((x0 + x1) / 2 - 40, (y0 + y1) / 2 + 52), T["axes"][0] + " →", font=F("head", 34), fill=(*WHITE, int(255 * k)), anchor="mm")
        x0, y0 = P(N, 0, 0)
        d.text(((x0 + x1) / 2 + 50, (y0 + y1) / 2 + 52), "← " + T["axes"][1], font=F("head", 34), fill=(*WHITE, int(255 * k)), anchor="mm")
        x0, y0 = P(0, N, 0)
        x2, y2 = P(0, N, N)
        d.text((x0 - 24, (y0 + y2) / 2), T["axes"][2] + " ↑", font=F("head", 34), fill=(*WHITE, int(255 * k)), anchor="rm")

    # ------------------------------------------------ сцени
    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 0:                                        # питання і зерно
            card(d, (140, 600, 940, 740), T["q"], "", seg(u, 0.0), tsize=46)
            k = seg(u, 0.5)
            edge(d, [(540, 740), (540, 840)], seg(u, 0.35, 0.4), t, n=1)
            tracked(d, T["grain_l"].upper(), F("body-semi", 24), 540, 860, (*SILVER, int(200 * k)), 5)
            parts = T["grain"].split(" = ")
            card(d, (140, 900, 940, 1040), parts[0] + " =", parts[1], k, accent=True, tsize=42, ssize=36)
            for r in range(5):                         # рядки таблиці фактів
                kr = seg(u, 0.9 + 0.12 * r)
                y = 1090 + r * 46
                d.rounded_rectangle([200, y, 880, y + 34], 6, fill=(255, 255, 255, int(16 * kr)), outline=(*SILVER, int(70 * kr)), width=1)
                for c, xx in enumerate((230, 420, 610, 800)):
                    d.rounded_rectangle([xx, y + 11, xx + (120 if c < 3 else 60), y + 23], 4, fill=(*(SILVER if c < 3 else CHAMPAGNE), int(110 * kr)))
        elif i == 1:                                      # зірка
            fx, fy = 540, 920
            pos = [(250, 680), (830, 680), (540, 1200)]
            for j, ((x, y), (nm, sub)) in enumerate(zip(pos, T["dims"])):
                edge(d, [(fx, fy), (x, y)], seg(u, 0.3 + 0.15 * j, 0.4), t, n=1, dot=(255, 120, 140))
            for j, ((x, y), (nm, sub)) in enumerate(zip(pos, T["dims"])):
                card(d, (x - 200, y - 62, x + 200, y + 62), nm, sub, seg(u, 0.4 + 0.15 * j), tsize=40, ssize=27)
            card(d, (fx - 190, fy - 70, fx + 190, fy + 70), T["fact"], T["fact_s"], seg(u, 0.0), accent=True, tsize=44, ssize=30)
        elif i == 2:                                      # осі куба
            g = ease(min(1, u / 1.6))
            P = cube(d, 540, 1030, 78, math.radians(45 + 6 * math.sin(t * 0.8)), None, seg(u, 0.0), grow=g)
            self.axes(d, P, seg(u, 0.9))
            if u > 1.8:                                   # кілька клітинок порожні: розрідженість
                k = seg(u, 1.8, 0.5)
                for (a, b) in ((0, 1), (2, 3), (3, 0)):
                    pts = [P(a + 0.3, b + 0.3, N), P(a + 0.7, b + 0.3, N), P(a + 0.7, b + 0.7, N), P(a + 0.3, b + 0.7, N)]
                    d.polygon(pts, outline=(*SILVER, int(200 * k)))
        elif i == 3:                                      # агрегати: дні → місяці → квартали → рік
            counts = [24, 12, 4, 1]
            for r, (lab, n) in enumerate(zip(T["lv"], counts)):
                k = seg(u, 0.15 + 0.45 * r)
                y = 620 + r * 170
                d.text((140, y + 36), lab, font=F("body-semi", 36), fill=(*WHITE, int(255 * k)), anchor="lm")
                x0, x1 = 400, 940
                w = (x1 - x0) / n
                for c in range(n):
                    kk = seg(u, 0.15 + 0.45 * r + 0.012 * c, 0.25)
                    hot = r == 3
                    d.rounded_rectangle([x0 + c * w + 3, y + 6, x0 + (c + 1) * w - 3, y + 66], 6,
                                        fill=(*(RUBY if hot else (255, 255, 255)), int((120 if hot else 26 + 8 * r) * kk)),
                                        outline=(*(RUBY if hot else SILVER), int(150 * kk)), width=2)
                if r < 3:
                    edge(d, [(670, y + 70), (670, y + 166)], seg(u, 0.4 + 0.45 * r, 0.3), t, n=1)
            d.text((540, 1320), T["agg_note"], font=F("body", 30), fill=(*SILVER, int(220 * seg(u, 1.8))), anchor="mm")
        else:                                             # запит: клітинка, потім місяці
            hot = (3, 1)
            lit = seg(u, 0.4)

            def fill(face, a, b):
                if face == "top" and (a, b) == hot:
                    return RUBY, int(60 + 170 * lit)
                if face in ("top", "left") and a == 3:
                    return RUBY, int(50 * lit)
                return None
            P = cube(d, 400, 1060, 64, math.radians(45), fill, 1.0)
            hx, hy = P(3.5, 1.5, N)
            kc = seg(u, 0.8)
            d.line([hx, hy, 640, 700], fill=(*RUBY, int(255 * kc)), width=3)
            card(d, (600, 600, 980, 740), T["cell"], T["cell_v"], kc, accent=True, tsize=32, ssize=34)
            for m in range(3):
                km = seg(u, 1.6 + 0.25 * m)
                y = 800 + m * 110
                d.line([620, 740, 620, y + 45], fill=(*SILVER, int(90 * km)), width=2)
                d.line([620, y + 45, 640, y + 45], fill=(*SILVER, int(90 * km)), width=2)
                card(d, (640, y, 940, y + 90), T["months"][m], T["mv"][m], km, tsize=30, ssize=28)
            d.text((540, 1330), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * seg(u, 1.0))), anchor="mm")
            if 2.6 <= u < 3.5:
                pa.relief_sweep(fr, (620, 790, 960, 1140), (u - 2.6) / 0.9)

    def end(self, fr, t):
        u = t - T_FIN
        fr.alpha_composite(Image.new("RGBA", (W, H), (*nd.GRAPHITE, int(215 * ease(u / 0.5)))))
        k = ease((u - 0.2) / 0.5)
        nd.comp(fr, self.logo, W / 2 - self.logo.width / 2, 620 + (1 - k) * 30, k)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        k2 = ease((u - 0.45) / 0.5)
        y = 920 + (1 - k2) * 20
        if self.T.get("gain"):                                # логіка цінності (10.12.2026): що зміниться і скільки часу звільнить
            y -= 70
            for ln in bwrap(self.T["gain"], F("body-semi", 44), 920):
                d.text((540, y), ln, font=F("body-semi", 44), fill=(*nd.CHAMPAGNE, int(255 * k2)), anchor="ma")
                y += 58
            y += 28
        for ln in bwrap(self.T["end"], F("body", 46), 900):
            d.text((540, y), ln, font=F("body", 46), fill=(*WHITE, int(255 * k2)), anchor="ma")
            y += 62
        k3 = ease((u - 0.75) / 0.5)
        d.line([540 - 60 * k3, y + 22, 540 + 60 * k3, y + 22], fill=(*RUBY, int(255 * k3)), width=3)
        tracked(d, "BELYAKOVCONSULT.COM", F("body-semi", 34), 540, y + 40, (*SILVER, int(255 * k3)), 6)
        k4 = ease((u - 1.0) / 0.5)
        tracked(d, pa.TAGLINE[self.lang], F("body-semi", 26), 540, y + 104, (*pa.CHAMPAGNE, int(235 * k4)), 5)
        fr.alpha_composite(lay)

    # ------------------------------------------------ кадр
    def frame(self, t):
        ox, oy = int(150 - (t * 7) % 150), int(150 - (t * 4) % 150)
        fr = self.bg.crop((ox, oy, ox + W, oy + H))
        da.frame_marks(fr)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        if t < T0:                                        # хук: видно з кадру 0
            a = 1 - seg(t, T0 - 0.3, 0.3)
            tracked(d, self.T["hook"][0], F("body-semi", 30), 540, 262, (*RUBY, int(255 * a)), 7)
            fh = fit("head", 200, self.T["hook"][1], 940, 120)
            d.text((540, 310), self.T["hook"][1], font=fh, fill=(*WHITE, int(255 * a)), anchor="ma")
            for q, ln in enumerate(bwrap(self.T["hook"][2], F("body", 44), 920)[:2]):
                d.text((540, 560 + q * 58), ln, font=F("body", 44), fill=(*SILVER, int(255 * a)), anchor="ma")
            pulse = 0.6 + 0.4 * math.sin(t * 6)

            def fill(face, aa, b):
                if face == "top" and (aa, b) == (2, 1):
                    return RUBY, int(120 + 110 * pulse)
                return None
            P = cube(d, 540, 1230, 82, math.radians(45 + 12 * math.sin(t * 1.3)), fill, a)
            self.axes(d, P, a)
            self.steps(d, None, a, t)
        elif t < T_FIN:
            i = int((t - T0) // SCENE)
            u = t - T0 - i * SCENE
            sc = self.T["scenes"][i]
            out = seg(u, SCENE - 0.35, 0.35)
            k_in = seg(u, 0, 0.35)
            sub = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            sd = ImageDraw.Draw(sub)
            self.header(sd, f"{self.T['step']} {i + 1} / 5", sc["t"], sc["s"], k_in, (1 - k_in) * 24)
            self.scene(fr, sd, i, u, t)
            self.proscons(sd, sc, u)
            if out > 0 and i < 4:
                sub = sub.transform(sub.size, Image.AFFINE, (1, 0, 0, 0, 1, out * 60), resample=Image.BILINEAR)
                sub.putalpha(sub.getchannel("A").point(lambda v: int(v * (1 - out))))
            lay.alpha_composite(sub)
            self.steps(d, i, 1.0, t)
        else:
            self.steps(d, 4, 1.0, t)
        if t < 0.8:                                       # якір болю
            pa.pain_rings(fr, 540, 420, t / 0.8, 1.0)
        fr.alpha_composite(lay)
        if t >= T_FIN:
            self.end(fr, t)
        else:
            fr.alpha_composite(self.lock, (72, 116))
        arr = np.asarray(fr.convert("RGB"), np.float32) * self.vig
        arr += self.grain
        return np.clip(arr, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- звук
def music(path: Path):
    tmp = path.with_name(path.stem + "-base.wav")
    nd.soundtrack(tmp, None, 0, TRACK)
    with wave.open(str(tmp)) as w:
        sr, ch = w.getframerate(), w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, ch).astype(np.float32) / 32767
    tmp.unlink()

    def cut(a, b):
        return x[int(a * sr):int(b * sr)]
    parts = [cut(0, 19.2), cut(12.0, 19.2), cut(19.2, 24.0)]   # 19.2 + 7.2 + 4.8 = 31.2
    xf = int(0.03 * sr)
    out = parts[0]
    for p in parts[1:]:
        fade = np.linspace(0, 1, xf)[:, None]
        out = np.concatenate([out[:-xf], out[-xf:] * (1 - fade) + p[:xf] * fade, p[xf:]])
    sfx = nd.Bus(TOTAL + 1.5)
    sfx.put(pa.pain(), 0.0, 0.5)
    for i in range(5):
        sfx.put(nd.scan_sfx(), T0 + i * SCENE - 0.3, 0.12, 0.2)
        sfx.put(nd.tick_sfx(1800), T0 + i * SCENE + 2.0, 0.07)
        sfx.put(nd.tick_sfx(1200), T0 + i * SCENE + 2.7, 0.07)
    sfx.put(pa.relief(), T0 + 4 * SCENE + 2.6, 0.3, 0.1)
    sfx.put(pa.logo(), T_FIN + 0.4, 0.42)
    s = np.stack([sfx.L, sfx.R], 1)
    if nd.SR != sr:
        idx = np.linspace(0, len(s) - 1, int(len(s) * sr / nd.SR))
        s = np.stack([np.interp(idx, np.arange(len(s)), s[:, c]) for c in range(2)], 1)
    n = min(len(out), len(s))
    mix = out[:n] * 0.85 + s[:n] * 0.6
    mix = mix[: int((TOTAL + 0.2) * sr)]
    fo = int(1.0 * sr)
    mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())


_F = None


def _init(lang):
    global _F
    _F = Film(lang)


def _frame(k):
    return _F.frame(k / FPS).tobytes()


def render(lang, out: Path, frames: int | None = None):
    out.parent.mkdir(parents=True, exist_ok=True)
    wav = out.with_suffix(".wav")
    music(wav)
    Image.fromarray(Film(lang).frame(0.0)).save(out.with_name(out.stem + "-cover.jpg"), "JPEG", quality=92)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
           "-tune", "animation", "-maxrate", "3500k", "-bufsize", "7M", "-pix_fmt", "yuv420p", "-profile:v", "high",
           "-af", "loudnorm=I=-14:TP=-1.0:LRA=9", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", f"{TOTAL}",
           "-movflags", "+faststart", str(out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        with Pool(2, initializer=_init, initargs=(lang,)) as pool:
            for buf in pool.imap(_frame, range(frames or int(TOTAL * FPS)), chunksize=8):
                proc.stdin.write(buf)
    finally:
        proc.stdin.close()
        proc.wait()
    wav.unlink(missing_ok=True)
    if proc.returncode:
        raise RuntimeError(f"ffmpeg завершився з кодом {proc.returncode}")
    return out


if __name__ == "__main__":
    if len(sys.argv) > 3 and sys.argv[3] == "--stills":     # ключові кадри для перегляду
        f = Film(sys.argv[1])
        for tt in (0.0, 1.2, 4.8, 8.0, 10.0, 13.0, 15.5, 17.6, 19.9, 22.0, 24.0, 25.6, 28.5):
            Image.fromarray(f.frame(tt)).save(Path(sys.argv[2]) / f"{sys.argv[1]}-{tt:05.1f}.jpg", quality=85)
    else:
        print(render(sys.argv[1], Path(sys.argv[2])))
