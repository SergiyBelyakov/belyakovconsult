"""Освітній моушн-ролик «FTE: що це і як рахувати» (13.12.2026), 9:16, 31.2 с, EN і UA.

Стиль креслення з make_data_arch.py, make_olap.py і make_semantic_build.py, п'ять кроків.
  0.0   хук на кадрі 0 з ілюстрацією (якір болю)
  2.4 + 4.8*i  п'ять кроків
  26.4  фінал з брендом
Музика і звук як у make_olap.py.

Запуск: python scripts/make_fte_guide.py <en|uk> <out.mp4> [--stills]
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

CYAN2 = (127, 227, 242)

TEXT = {
    "uk": dict(
        hook=("FTE", "5 людей = 3,2 FTE?", "Так. І обидва числа правильні."),
        step="КРОК",
        formula="FTE = години / повна зайнятість", ex=[("20 год / 40", "0,5"), ("16 год / 40", "0,4"), ("40 год / 40", "1,0")],
        people=[("Аналітик", 1.0), ("Інженер", 1.0), ("BI", 0.5), ("Адмін.", 0.4), ("Консульт.", 0.3)],
        heads=("Людей: 5", "FTE: 3,2"),
        rows=[("Працює", "3,2 FTE", "c"), ("Вакансія", "+1,0 за штатом", "v"), ("Підрядник", "0,3 окремо", "p")],
        work="297 год роботи на місяць", div="÷ 130 продуктивних годин", res="≈ 2,3 FTE", hint="не ÷ 168",
        months="С Л Б К Т Ч Л С В Ж Л Г", hire="прийнятий у жовтні", year="0,25 FTE за рік",
        scenes=[
            dict(t="Формула", s="Години, а не люди", p="Сумісник = частка ставки", m="Сумісник = 1 людина"),
            dict(t="Люди ≠ FTE", s="Три числа, три питання", p="Видно реальну спроможність", m="Штат замість роботи"),
            dict(t="Вакансії окремо", s="У бюджеті, але не в роботі", p="План, який виконають", m="Робота за порожню ставку"),
            dict(t="Продуктивні години", s="FTE від обсягу роботи", p="Команда без перевантаження", m="Ділимо на норму часу"),
            dict(t="Середній за рік", s="Дати прийому і звільнення", p="Правильна ціна ставки", m="Повна ставка за 3 місяці"),
        ],
        note="Умовний приклад",
        gain="План рахується від годин, а не від людей, і команда не тоне в перевантаженні.",
        end="Скільки FTE у вашій команді насправді, а не за штатом?"),
    "en": dict(
        hook=("FTE", "5 people = 3.2 FTE?", "Yes. And both numbers are right."),
        step="STEP",
        formula="FTE = hours / full time", ex=[("20 h / 40", "0.5"), ("16 h / 40", "0.4"), ("40 h / 40", "1.0")],
        people=[("Analyst", 1.0), ("Engineer", 1.0), ("BI", 0.5), ("Admin", 0.4), ("Consult.", 0.3)],
        heads=("People: 5", "FTE: 3.2"),
        rows=[("Working", "3.2 FTE", "c"), ("Vacancy", "+1.0 establishment", "v"), ("Contractor", "0.3 separately", "p")],
        work="297 h of work a month", div="÷ 130 productive hours", res="≈ 2.3 FTE", hint="not ÷ 168",
        months="J F M A M J J A S O N D", hire="hired in October", year="0.25 FTE for the year",
        scenes=[
            dict(t="The formula", s="Hours, not people", p="Part-timer = share of a post", m="Part-timer = 1 person"),
            dict(t="People ≠ FTE", s="Three numbers, three questions", p="Real capacity is visible", m="Posts instead of work"),
            dict(t="Vacancies apart", s="In the budget, not in the work", p="A plan that gets done", m="Work for an empty post"),
            dict(t="Productive hours", s="FTE from the workload", p="A team that is not overloaded", m="Dividing by standard hours"),
            dict(t="Average for the year", s="Hire and leaving dates", p="The right cost per post", m="A full post for 3 months"),
        ],
        note="Made-up example",
        gain="Plans are built on hours, not heads, and the team stops drowning in overload.",
        end="How many FTE does your team really have, not on paper?"),
}


class Film(mo.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    def bars(self, d, a, y0, fill_k, gap=108):
        for j, (nm, f) in enumerate(self.T["people"]):
            y = y0 + j * gap
            d.text((140, y + 30), nm, font=fit("body-semi", 34, nm, 220, 22), fill=(*WHITE, int(255 * a)), anchor="lm")
            d.rounded_rectangle([380, y + 6, 940, y + 56], 10, fill=(255, 255, 255, int(14 * a)), outline=(*SILVER, int(90 * a)), width=2)
            kk = max(0.0, min(1.0, fill_k * 1.6 - j * 0.12))
            w = 560 * f * kk
            if w > 4:
                d.rounded_rectangle([380, y + 6, 380 + w, y + 56], 10, fill=(*CHAMPAGNE, int(220 * a)))
            if kk > 0.95:
                lab = f"{f:.1f}".replace(".", "," if self.lang != "en" else ".")
                d.text((380 + w - 14, y + 31), lab, font=F("head", 30), fill=(20, 22, 28, int(255 * a)), anchor="rm")

    # ------------------------------------------------ сцени
    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 0:                                        # формула
            k = seg(u, 0.0)
            d.rounded_rectangle([110, 610, 970, 730], 16, fill=(*CHAMPAGNE, int(30 * k)), outline=(*CHAMPAGNE, int(230 * k)), width=3)
            d.text((540, 670), T["formula"], font=fit("head", 46, T["formula"], 800, 26), fill=(*WHITE, int(255 * k)), anchor="mm")
            for j, (a_, b_) in enumerate(T["ex"]):
                kj = seg(u, 0.6 + 0.4 * j)
                y = 800 + j * 140
                d.rounded_rectangle([160, y, 920, y + 110], 14, fill=(255, 255, 255, int(14 * kj)), outline=(*SILVER, int(110 * kj)), width=2)
                d.text((200, y + 55), a_, font=F("body-semi", 40), fill=(*SILVER, int(255 * kj)), anchor="lm")
                d.text((880, y + 55), b_, font=F("head", 52), fill=(*(RUBY if j == 1 else WHITE), int(255 * kj)), anchor="rm")
        elif i == 1:                                      # люди проти FTE
            k = seg(u, 0.0)
            d.text((140, 640), T["heads"][0], font=F("head", 46), fill=(*WHITE, int(255 * k)), anchor="lm")
            d.text((940, 640), T["heads"][1], font=F("head", 46), fill=(*RUBY, int(255 * seg(u, 2.0))), anchor="rm")
            self.bars(d, k, 700, seg(u, 0.3, 1.6))
        elif i == 2:                                      # вакансії і підрядники
            for j, (a_, b_, kind) in enumerate(T["rows"]):
                kj = seg(u, 0.2 + 0.45 * j)
                y = 640 + j * 170
                col = RUBY if kind == "c" else CHAMPAGNE if kind == "v" else CYAN2
                d.rounded_rectangle([130, y, 950, y + 130], 16, fill=(*col, int(30 * kj)), outline=(*col, int(230 * kj)), width=3)
                d.text((170, y + 65), a_, font=fit("head", 44, a_, 340, 26), fill=(*WHITE, int(255 * kj)), anchor="lm")
                d.text((910, y + 65), b_, font=fit("body-semi", 38, b_, 440, 24), fill=(*col, int(255 * kj)), anchor="rm")
            d.text((540, 1170), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * seg(u, 1.0))), anchor="mm")
        elif i == 3:                                      # продуктивні години
            k = seg(u, 0.0)
            w = 820 * seg(u, 0.0, 0.9)
            d.rounded_rectangle([130, 640, 130 + max(w, 20), 740], 14, fill=(*CHAMPAGNE, int(200 * k)))
            d.text((540, 690), T["work"], font=fit("head", 40, T["work"], 760, 24), fill=(20, 22, 28, int(255 * seg(u, 0.8))), anchor="mm")
            d.text((540, 810), T["div"], font=fit("body-semi", 40, T["div"], 800, 24), fill=(*SILVER, int(255 * seg(u, 1.0))), anchor="mm")
            bw = 820 / (297 / 130)
            for j in range(3):
                kj = seg(u, 1.3 + 0.3 * j)
                wj = bw if j < 2 else 820 - 2 * bw
                x = 130 + j * bw
                d.rounded_rectangle([x, 880, x + wj - 10, 990], 12, fill=(255, 255, 255, int(16 * kj)), outline=(*(RUBY if j == 2 else CHAMPAGNE), int(230 * kj)), width=3)
                lab = "1" if j < 2 else ("0,3" if self.lang != "en" else "0.3")
                d.text((x + (wj - 10) / 2, 935), lab, font=F("head", 44), fill=(*WHITE, int(255 * kj)), anchor="mm")
            kr = seg(u, 2.4)
            d.rounded_rectangle([300, 1050, 780, 1160], 16, fill=(*RUBY, int(50 * kr)), outline=(*RUBY, int(230 * kr)), width=3)
            d.text((540, 1105), T["res"], font=F("head", 56), fill=(*WHITE, int(255 * kr)), anchor="mm")
            d.text((540, 1210), T["hint"], font=F("body", 32), fill=(*SILVER, int(220 * kr)), anchor="mm")
        else:                                             # середній за рік
            k = seg(u, 0.0)
            ms = T["months"].split()
            for j, m in enumerate(ms):
                x = 130 + j * 70
                on = j >= 9
                kk = seg(u, 0.6 + 0.08 * j) if on else k
                d.rounded_rectangle([x, 700, x + 60, 820], 8, fill=(*(CHAMPAGNE if on else (60, 66, 76)), int((220 if on else 120) * kk)))
                d.text((x + 30, 850), m, font=F("body-semi", 30), fill=(*SILVER, int(220 * k)), anchor="mm")
            d.text((960, 670), T["hire"], font=F("body-semi", 32), fill=(*CHAMPAGNE, int(255 * seg(u, 0.5))), anchor="rm")
            kr = seg(u, 1.8)
            d.rounded_rectangle([230, 930, 850, 1050], 16, fill=(*RUBY, int(50 * kr)), outline=(*RUBY, int(230 * kr)), width=3)
            d.text((540, 990), T["year"], font=fit("head", 52, T["year"], 560, 30), fill=(*WHITE, int(255 * kr)), anchor="mm")
            d.text((540, 1110), "3 / 12 = 0" + ("," if self.lang != "en" else ".") + "25", font=F("body-semi", 36), fill=(*SILVER, int(220 * kr)), anchor="mm")

    def hook_art(self, d, a, t):
        self.bars(d, a, 760, 1.0, gap=96)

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
