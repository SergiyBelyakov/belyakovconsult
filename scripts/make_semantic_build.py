"""Освітній моушн-ролик «Семантична модель покроково» (07.12.2026), 9:16, 31.2 с, EN і UA.

Стиль креслення з make_data_arch.py, make_rls.py і make_olap.py (сітка-блупринт, рамка з мітками, скляні картки), п'ять кроків.
  0.0   хук на кадрі 0: «Маржа 2?», три версії маржі, дві закреслені (якір болю)
  2.4 + 4.8*i  кроки: план і словник мір, факти на зерні, виміри і зв'язки 1:*, шар мір, безпека, звірка і публікація
  26.4  фінал з брендом (звуковий логотип)
Музика і звук як у make_olap.py.

Запуск: python scripts/make_semantic_build.py <en|uk> <out.mp4> [--stills]
"""
from __future__ import annotations

import math
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_data_arch as da  # noqa: E402
import make_olap as mo  # noqa: E402
import premium_anchors as pa  # noqa: E402
from make_data_arch import F, edge, fit, seg  # noqa: E402
from make_nightdrive import CHAMPAGNE, RUBY, SILVER, WHITE, bwrap, tracked  # noqa: E402

W, H, FPS = 1080, 1920, 30
TOTAL, T0, SCENE, T_FIN = mo.TOTAL, mo.T0, mo.SCENE, mo.T_FIN
card = mo.card
CYAN = (127, 227, 242)

TEXT = {
    "uk": dict(
        hook=("СЕМАНТИЧНА МОДЕЛЬ", "«Маржа 2»?", "Як побудувати модель, де одна маржа на всі звіти."),
        hm=["Маржа", "Маржа 2", "Маржа нова"],
        step="КРОК",
        q="Яка маржа за категоріями?", dict_h=["Міра", "Формула словами", "Власник"],
        dict_r=[("Виручка", "чек без ПДВ", "фін. дир."), ("Маржа %", "маржа / виручка", "фін. дир."), ("Сер. чек", "виручка / чеки", "комерц. дир.")],
        fact="Продажі", grain="1 рядок = рядок чека", ff=["ключі вимірів", "кількість, сума"],
        dims=["Дата", "Товар", "Клієнт", "Магазин"], dnote="Фільтр іде від виміру до фактів",
        meas="_Міри", folders=[("Продажі", ["Виручка", "Кількість"]), ("Маржа", ["Маржа", "Маржа %"]), ("Час", ["Виручка МР", "Δ до МР"])],
        cg="Група обчислень: YTD · МР · Δ",
        role="Роль «Регіон»", checks=["Звірено з джерелом", "Best Practice Analyzer", "Git і конвеєр розгортання"], badge="Сертифіковано",
        scenes=[
            dict(t="План: питання і словник мір", s="Спершу домовленість, потім таблиці", p="Видно, хто як рахує маржу", m="Без плану: «Маржа 2»"),
            dict(t="Факти на одному зерні", s="У факті лише ключі й числа", p="Цифри не задвоюються", m="Зерно найдорожче виправляти"),
            dict(t="Виміри і зв'язки 1:*", s="Схема «зірка», фільтр в один бік", p="Один шлях для кожного фільтра", m="Двобічні зв'язки плутають цифри"),
            dict(t="Шар мір", s="Окрема таблиця, папки, опис", p="Одна формула на всі звіти", m="Без опису міри ніхто не знайде"),
            dict(t="Безпека, звірка, публікація", s="RLS, тести, Git, сертифікат", p="Моделі можна вірити", m="Без звірки це ще одна версія"),
        ],
        note="Умовний приклад",
        end="Скільки мір у вашій моделі мають опис?"),
    "en": dict(
        hook=("SEMANTIC MODEL", "“Margin 2”?", "How to build a model with one margin for every report."),
        hm=["Margin", "Margin 2", "Margin new"],
        step="STEP",
        q="What is the margin by category?", dict_h=["Measure", "Formula in words", "Owner"],
        dict_r=[("Revenue", "receipts excl. VAT", "CFO"), ("Margin %", "margin / revenue", "CFO"), ("Avg basket", "revenue / receipts", "Sales dir.")],
        fact="Sales", grain="1 row = receipt line", ff=["dimension keys", "quantity, amount"],
        dims=["Date", "Product", "Customer", "Store"], dnote="Filters flow from dimension to facts",
        meas="_Measures", folders=[("Sales", ["Revenue", "Quantity"]), ("Margin", ["Margin", "Margin %"]), ("Time", ["Revenue PY", "Δ vs PY"])],
        cg="Calculation group: YTD · PY · Δ",
        role="Role “Region”", checks=["Reconciled with source", "Best Practice Analyzer", "Git and deployment pipeline"], badge="Certified",
        scenes=[
            dict(t="Plan: questions and measure dictionary", s="Agreement first, tables second", p="You see who counts margin how", m="No plan: “Margin 2”"),
            dict(t="Facts at one grain", s="Only keys and numbers in the fact", p="Numbers do not double", m="Grain is the costliest fix"),
            dict(t="Dimensions and 1:* relationships", s="Star schema, filtering one way", p="One path for every filter", m="Bidirectional links blur numbers"),
            dict(t="The measures layer", s="A separate table, folders, descriptions", p="One formula for every report", m="Undescribed measures get lost"),
            dict(t="Security, checks, publishing", s="RLS, tests, Git, certification", p="A model you can trust", m="Unchecked, it is one more version"),
        ],
        note="Made-up example",
        end="How many measures in your model have a description?"),
}


class Film(mo.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    # ------------------------------------------------ сцени
    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 0:                                        # план і словник мір
            card(d, (140, 600, 940, 730), T["q"], "", seg(u, 0.0), tsize=44)
            edge(d, [(540, 730), (540, 810)], seg(u, 0.35, 0.4), t, n=1)
            k = seg(u, 0.5)
            xs = (150, 420, 760)
            d.rounded_rectangle([130, 830, 950, 900], 10, fill=(*CHAMPAGNE, int(40 * k)), outline=(*CHAMPAGNE, int(170 * k)), width=2)
            for x, h in zip(xs, T["dict_h"]):
                d.text((x, 865), h, font=F("body-semi", 30), fill=(*WHITE, int(255 * k)), anchor="lm")
            for r, row in enumerate(T["dict_r"]):
                kr = seg(u, 0.9 + 0.35 * r)
                y = 915 + r * 88
                d.rounded_rectangle([130, y, 950, y + 74], 10, fill=(255, 255, 255, int(16 * kr)), outline=(*SILVER, int(90 * kr)), width=1)
                for c, (x, v) in enumerate(zip(xs, row)):
                    d.text((x, y + 37), v, font=fit("body" if c else "body-semi", 30, v, 250 if c < 2 else 180, 20),
                           fill=(*(WHITE if c == 0 else SILVER), int(255 * kr)), anchor="lm")
        elif i == 1:                                      # факт на зерні
            card(d, (240, 620, 840, 800), T["fact"], T["ff"][0] + " · " + T["ff"][1], seg(u, 0.0), accent=True, tsize=52, ssize=30)
            k = seg(u, 0.6)
            d.text((540, 850), T["grain"], font=F("body-semi", 38), fill=(*CHAMPAGNE, int(255 * k)), anchor="mm")
            for r in range(6):
                kr = seg(u, 1.0 + 0.12 * r)
                y = 910 + r * 56
                d.rounded_rectangle([200, y, 880, y + 42], 6, fill=(255, 255, 255, int(16 * kr)), outline=(*SILVER, int(70 * kr)), width=1)
                for c, xx in enumerate((230, 380, 530, 680, 800)):
                    d.rounded_rectangle([xx, y + 15, xx + (110 if c < 4 else 56), y + 27], 4,
                                        fill=(*(SILVER if c < 4 else CHAMPAGNE), int((70 if c < 4 else 140) * kr)))
        elif i == 2:                                      # зірка
            fx, fy = 540, 960
            pos = [(250, 700), (830, 700), (250, 1220), (830, 1220)]
            for j, (x, y) in enumerate(pos):
                ka = seg(u, 0.4 + 0.18 * j, 0.4)
                edge(d, [(x, y), (fx, fy)], ka, t, n=1, dot=(226, 184, 92))
                if ka > 0.5:
                    mx, my = x + (fx - x) * 0.3, y + (fy - y) * 0.3
                    nx, ny = x + (fx - x) * 0.66, y + (fy - y) * 0.66
                    for (bx, by, lab) in ((mx, my, "1"), (nx, ny, "*")):
                        d.ellipse([bx - 24, by - 24, bx + 24, by + 24], fill=(17, 20, 26, int(255 * ka)), outline=(*CHAMPAGNE, int(255 * ka)), width=3)
                        d.text((bx, by + (6 if lab == "*" else 0)), lab, font=F("head", 34), fill=(*CHAMPAGNE, int(255 * ka)), anchor="mm")
            for j, ((x, y), nm) in enumerate(zip(pos, T["dims"])):
                card(d, (x - 170, y - 56, x + 170, y + 56), nm, "", seg(u, 0.3 + 0.18 * j), tsize=40)
            card(d, (fx - 160, fy - 66, fx + 160, fy + 66), T["fact"], "", seg(u, 0.0), accent=True, tsize=44)
            d.text((540, 1340), T["dnote"], font=F("body", 30), fill=(*SILVER, int(220 * seg(u, 1.8))), anchor="mm")
        elif i == 3:                                      # шар мір
            k = seg(u, 0.0)
            d.rounded_rectangle([110, 600, 970, 1180], 18, fill=(*CHAMPAGNE, int(24 * k)), outline=(*CHAMPAGNE, int(200 * k)), width=3)
            d.text((150, 650), T["meas"], font=F("head", 46), fill=(*WHITE, int(255 * k)), anchor="lm")
            d.line([110, 700, 970, 700], fill=(*CHAMPAGNE, int(120 * k)), width=2)
            for c, (fold, items) in enumerate(T["folders"]):
                kc = seg(u, 0.5 + 0.35 * c)
                x = 150 + c * 280
                d.polygon([(x, 740), (x + 30, 740), (x + 38, 750), (x + 70, 750), (x + 70, 784), (x, 784)], outline=(*CHAMPAGNE, int(230 * kc)))
                d.text((x + 86, 764), fold, font=fit("body-semi", 34, fold, 170, 22), fill=(*WHITE, int(255 * kc)), anchor="lm")
                for j, it in enumerate(items):
                    kj = seg(u, 0.8 + 0.35 * c + 0.15 * j)
                    d.text((x + 6, 840 + j * 62), "∑ " + it, font=fit("body", 32, "∑ " + it, 250, 20), fill=(*SILVER, int(255 * kj)), anchor="lm")
            kg = seg(u, 2.2)
            d.rounded_rectangle([150, 1040, 930, 1130], 12, fill=(34, 211, 238, int(30 * kg)), outline=(*CYAN, int(220 * kg)), width=2)
            d.text((540, 1085), T["cg"], font=fit("body-semi", 34, T["cg"], 740, 22), fill=(*CYAN, int(255 * kg)), anchor="mm")
        else:                                             # безпека, звірка, публікація
            k = seg(u, 0.0)
            d.rounded_rectangle([200, 600, 880, 700], 14, fill=(*RUBY, int(50 * k)), outline=(*RUBY, int(230 * k)), width=3)
            d.rounded_rectangle([250, 640, 280, 668], 4, fill=(*RUBY, int(255 * k)))
            d.arc([252, 620, 278, 650], 180, 360, fill=(*RUBY, int(255 * k)), width=4)
            d.text((560, 650), T["role"], font=F("head", 40), fill=(*WHITE, int(255 * k)), anchor="mm")
            for j, ch in enumerate(T["checks"]):
                kj = seg(u, 0.7 + 0.45 * j)
                y = 760 + j * 110
                d.rounded_rectangle([160, y, 920, y + 86], 12, fill=(255, 255, 255, int(16 * kj)), outline=(*SILVER, int(110 * kj)), width=2)
                d.ellipse([186, y + 21, 230, y + 65], fill=(*CHAMPAGNE, int(220 * kj)))
                d.line([(197, y + 43), (206, y + 53), (221, y + 33)], fill=(20, 22, 28, int(255 * kj)), width=5)
                d.text((256, y + 43), ch, font=fit("body-semi", 36, ch, 640, 22), fill=(*WHITE, int(255 * kj)), anchor="lm")
            kb = seg(u, 2.3)
            d.rounded_rectangle([290, 1120, 790, 1220], 50, fill=(*CHAMPAGNE, int(60 * kb)), outline=(*CHAMPAGNE, int(255 * kb)), width=3)
            d.text((540, 1170), T["badge"], font=F("head", 46), fill=(*WHITE, int(255 * kb)), anchor="mm")
            d.text((540, 1300), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * seg(u, 1.0))), anchor="mm")
            if 2.6 <= u < 3.5:
                pa.relief_sweep(fr, (290, 1110, 790, 1230), (u - 2.6) / 0.9)

    def hook_art(self, d, a, t):
        T = self.T
        pulse = 0.6 + 0.4 * math.sin(t * 6)
        for j, nm in enumerate(T["hm"]):
            y = 860 + j * 150
            bad = j > 0
            d.rounded_rectangle([230, y, 850, y + 110], 16, fill=(*(RUBY if bad else CHAMPAGNE), int((34 if bad else 40) * a)),
                                outline=(*(RUBY if bad else CHAMPAGNE), int(220 * a)), width=3)
            d.text((300, y + 55), "∑", font=F("head", 50), fill=(*(RUBY if bad else CHAMPAGNE), int(255 * a)), anchor="mm")
            d.text((560, y + 55), nm, font=F("head", 50), fill=(*WHITE, int(255 * a)), anchor="mm")
            if bad:
                d.line([270, y + 58, 810, y + 52], fill=(*RUBY, int(255 * a * pulse)), width=6)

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
            fh = fit("head", 170, self.T["hook"][1], 960, 100)
            d.text((540, 310), self.T["hook"][1], font=fh, fill=(*WHITE, int(255 * a)), anchor="ma")
            for q, ln in enumerate(bwrap(self.T["hook"][2], F("body", 44), 920)[:2]):
                d.text((540, 560 + q * 58), ln, font=F("body", 44), fill=(*SILVER, int(255 * a)), anchor="ma")
            self.hook_art(d, a, t)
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


_F = None


def _init(lang):
    global _F
    _F = Film(lang)


def _frame(k):
    return _F.frame(k / FPS).tobytes()


def render(lang, out: Path, frames: int | None = None):
    out.parent.mkdir(parents=True, exist_ok=True)
    wav = out.with_suffix(".wav")
    mo.music(wav)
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
        for tt in (0.0, 1.2, 5.0, 9.5, 14.0, 18.5, 22.0, 24.5, 28.5):
            Image.fromarray(f.frame(tt)).save(Path(sys.argv[2]) / f"{sys.argv[1]}-{tt:05.1f}.jpg", quality=85)
    else:
        print(render(sys.argv[1], Path(sys.argv[2])))
