"""Освітній моушн-ролик «Tableau: як працювати правильно» (07.12.2026), 9:16, 31.2 с, EN і UA.

Стиль креслення з make_data_arch.py, make_olap.py і make_semantic_build.py, п'ять кроків.
  0.0   хук на кадрі 0: «FIXED бреше?», порядок операцій, FIXED рубіновий (якір болю)
  2.4 + 4.8*i  кроки: питання, зірка і зв'язки, опубліковане джерело, порядок операцій, безпека і звірка
  26.4  фінал з брендом
Музика і звук як у make_olap.py.

Запуск: python scripts/make_tableau_guide.py <en|uk> <out.mp4> [--stills]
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
        hook=("TABLEAU", "FIXED бреше?", "Ні. Він рахує раніше за ваш фільтр."),
        ops=["Фільтри екстракту", "Фільтри джерела", "Фільтри контексту", "LOD FIXED", "Фільтри вимірів", "Табличні обчислення"],
        step="КРОК",
        qs=["Які магазини не виконують план?", "Як змінюється частка повернень?", "Хто користуватиметься?"],
        fact="Продажі", dims=["Дата", "Товар", "Клієнт", "Магазин"], rel="зв'язки, а не join",
        db="Сховище", pds="Опубліковане джерело", pdsub="формули · безпека · оновлення", cert="Сертифіковано", wb="Книга",
        ctx="Фільтр «Рік» → контекстний", ctxn="тепер FIXED його бачить",
        role="USERNAME() = регіон", checks=["Звірено з джерелом", "Перегляд від імені користувача", "Workbook Optimizer"],
        scenes=[
            dict(t="Спершу питання", s="3-5 питань і хто дивиться", p="Дашборд відповідає, а не прикрашає", m="Без питань: 40 графіків"),
            dict(t="Зірка і зв'язки", s="Факти й довідники до Tableau", p="Суми не подвоюються", m="Join на хибному ключі"),
            dict(t="Одне опубліковане джерело", s="Формули й безпека в одному місці", p="Одна маржа на всі книги", m="Екстракт у кожній книзі"),
            dict(t="Порядок операцій", s="Кожен крок бачить лише залишок", p="Числа не дивують", m="FIXED ігнорує фільтр"),
            dict(t="Безпека і звірка", s="Фільтр користувача, перевірка", p="Дашборду можна вірити", m="Копія звіту на кожен регіон"),
        ],
        note="Умовний приклад",
        end="Скільки екстрактів однієї таблиці у вашому Tableau?"),
    "en": dict(
        hook=("TABLEAU", "Does FIXED lie?", "No. It runs before your filter."),
        ops=["Extract filters", "Data source filters", "Context filters", "FIXED LOD", "Dimension filters", "Table calculations"],
        step="STEP",
        qs=["Which stores miss the plan?", "How is the return share changing?", "Who will use it?"],
        fact="Sales", dims=["Date", "Product", "Customer", "Store"], rel="relationships, not joins",
        db="Warehouse", pds="Published data source", pdsub="formulas · security · refresh", cert="Certified", wb="Workbook",
        ctx="Filter “Year” → context", ctxn="now FIXED sees it",
        role="USERNAME() = region", checks=["Reconciled with source", "Viewed as a user", "Workbook Optimizer"],
        scenes=[
            dict(t="The question first", s="3 to 5 questions and the audience", p="The dashboard answers, not decorates", m="No questions: 40 charts"),
            dict(t="Star schema and relationships", s="Facts and lookups before Tableau", p="Sums do not double", m="A join on the wrong key"),
            dict(t="One published data source", s="Formulas and security in one place", p="One margin for every workbook", m="An extract in every workbook"),
            dict(t="Order of operations", s="Each step sees only what is left", p="Numbers stop surprising", m="FIXED ignores the filter"),
            dict(t="Security and checks", s="User filter, verification", p="A dashboard you can trust", m="A report copy per region"),
        ],
        note="Made-up example",
        end="How many extracts of the same table live in your Tableau?"),
}


class Film(mo.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    def ladder(self, d, a, y0, hi, t, step=70):
        for j, nm in enumerate(self.T["ops"]):
            y = y0 + j * step
            w = 760 - j * 40
            x = 540 - w / 2
            col = RUBY if j == hi else CHAMPAGNE
            k = a
            d.rounded_rectangle([x, y, x + w, y + step - 12], 10, fill=(*col, int((60 if j == hi else 26) * k)), outline=(*col, int(220 * k)), width=3 if j == hi else 2)
            d.text((540, y + (step - 12) / 2), nm, font=fit("body-semi", 34, nm, w - 60, 22), fill=(*WHITE, int(255 * k)), anchor="mm")

    # ------------------------------------------------ сцени
    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 0:                                        # питання
            for j, q in enumerate(T["qs"]):
                k = seg(u, 0.2 + 0.4 * j)
                y = 640 + j * 150
                d.rounded_rectangle([130, y, 950, y + 112], 16, fill=(255, 255, 255, int(16 * k)), outline=(*(CHAMPAGNE if j < 2 else SILVER), int(200 * k)), width=2)
                d.text((180, y + 56), "?", font=F("head", 56), fill=(*CHAMPAGNE, int(255 * k)), anchor="mm")
                d.text((230, y + 56), q, font=fit("body-semi", 36, q, 690, 22), fill=(*WHITE, int(255 * k)), anchor="lm")
        elif i == 1:                                      # зірка
            fx, fy = 540, 960
            pos = [(250, 700), (830, 700), (250, 1220), (830, 1220)]
            for j, (x, y) in enumerate(pos):
                edge(d, [(x, y), (fx, fy)], seg(u, 0.4 + 0.18 * j, 0.4), t, n=1, dot=(226, 184, 92))
            for j, ((x, y), nm) in enumerate(zip(pos, T["dims"])):
                card(d, (x - 170, y - 56, x + 170, y + 56), nm, "", seg(u, 0.3 + 0.18 * j), tsize=40)
            card(d, (fx - 160, fy - 66, fx + 160, fy + 66), T["fact"], "", seg(u, 0.0), accent=True, tsize=44)
            d.text((540, 1340), T["rel"], font=F("body-semi", 34), fill=(*CHAMPAGNE, int(255 * seg(u, 1.8))), anchor="mm")
        elif i == 2:                                      # опубліковане джерело
            card(d, (380, 600, 700, 700), T["db"], "", seg(u, 0.0), tsize=40)
            edge(d, [(540, 700), (540, 780)], seg(u, 0.3, 0.4), t, n=1)
            k = seg(u, 0.5)
            d.rounded_rectangle([150, 780, 930, 930], 16, fill=(*CHAMPAGNE, int(36 * k)), outline=(*CHAMPAGNE, int(230 * k)), width=3)
            d.text((540, 830), T["pds"], font=fit("head", 44, T["pds"], 740, 26), fill=(*WHITE, int(255 * k)), anchor="mm")
            d.text((540, 890), T["pdsub"], font=F("body", 30), fill=(*CHAMPAGNE, int(255 * k)), anchor="mm")
            kb = seg(u, 1.0)
            d.rounded_rectangle([640, 740, 900, 800], 30, fill=(*CHAMPAGNE, int(70 * kb)), outline=(*CHAMPAGNE, int(255 * kb)), width=2)
            d.text((770, 770), T["cert"], font=fit("body-semi", 28, T["cert"], 230, 18), fill=(*WHITE, int(255 * kb)), anchor="mm")
            for j in range(3):
                kj = seg(u, 1.4 + 0.25 * j)
                x = 140 + j * 290
                edge(d, [(540, 930), (x + 110, 1040)], kj, t, n=1, dot=(226, 184, 92))
                card(d, (x, 1040, x + 220, 1130), f"{T['wb']} {j + 1}", "", kj, tsize=34)
        elif i == 3:                                      # порядок операцій
            self.ladder(d, seg(u, 0.0), 600, 3, t)
            k = seg(u, 1.6)
            d.rounded_rectangle([130, 1050, 950, 1190], 14, fill=(34, 211, 238, int(30 * k)), outline=(*CYAN, int(220 * k)), width=2)
            d.text((540, 1100), T["ctx"], font=fit("body-semi", 36, T["ctx"], 760, 22), fill=(*CYAN, int(255 * k)), anchor="mm")
            d.text((540, 1152), T["ctxn"], font=F("body", 30), fill=(*SILVER, int(255 * k)), anchor="mm")
        else:                                             # безпека і звірка
            k = seg(u, 0.0)
            d.rounded_rectangle([170, 600, 910, 700], 14, fill=(*RUBY, int(50 * k)), outline=(*RUBY, int(230 * k)), width=3)
            d.rounded_rectangle([210, 640, 240, 668], 4, fill=(*RUBY, int(255 * k)))
            d.arc([212, 620, 238, 650], 180, 360, fill=(*RUBY, int(255 * k)), width=4)
            d.text((570, 650), T["role"], font=fit("head", 40, T["role"], 600, 24), fill=(*WHITE, int(255 * k)), anchor="mm")
            for j, ch in enumerate(T["checks"]):
                kj = seg(u, 0.7 + 0.45 * j)
                y = 760 + j * 110
                d.rounded_rectangle([160, y, 920, y + 86], 12, fill=(255, 255, 255, int(16 * kj)), outline=(*SILVER, int(110 * kj)), width=2)
                d.ellipse([186, y + 21, 230, y + 65], fill=(*CHAMPAGNE, int(220 * kj)))
                d.line([(197, y + 43), (206, y + 53), (221, y + 33)], fill=(20, 22, 28, int(255 * kj)), width=5)
                d.text((256, y + 43), ch, font=fit("body-semi", 36, ch, 640, 22), fill=(*WHITE, int(255 * kj)), anchor="lm")
            d.text((540, 1140), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * seg(u, 1.0))), anchor="mm")

    def hook_art(self, d, a, t):
        self.ladder(d, a, 760, 3, t, step=78)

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
