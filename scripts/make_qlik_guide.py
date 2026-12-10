"""Освітній моушн-ролик «Qlik Sense: що це і коли обирати» (12.12.2026), 9:16, 31.2 с, EN і UA.

Стиль креслення з make_data_arch.py, make_olap.py і make_semantic_build.py, п'ять кроків.
  0.0   хук на кадрі 0 з ілюстрацією (якір болю)
  2.4 + 4.8*i  п'ять кроків
  26.4  фінал з брендом
Музика і звук як у make_olap.py.

Запуск: python scripts/make_qlik_guide.py <en|uk> <out.mp4> [--stills]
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

GREEN = (63, 185, 80)
LGREY = (185, 191, 200)
DGREY = (90, 98, 112)
PALE = (244, 246, 248)

TEXT = {
    "uk": dict(
        hook=("QLIK SENSE", "Що каже сірий?", "Те, чого у вашому виборі немає зовсім."),
        cols=[("Регіон", ["Північ", "Центр", "Південь"]), ("Товар", ["Ноутбуки", "Планшети", "Аксесуари"])],
        step="КРОК",
        srcs=["ERP", "CRM", "Excel"], qvd1="QVD: сирі дані", qvd2="QVD: очищені", app="Застосунок",
        fact="Продажі", dims=["Дата", "Товар", "Клієнт", "Магазин"], syn="$Syn: синтетичний ключ",
        lib="Основні елементи", items=[("Виручка", "Sum(Сума)"), ("Маржа, %", "одна формула для всіх"), ("Минулий рік", "Sum({<Рік={2025}>} Сума)")],
        role="Section Access: регіон", checks=["Без синтетичних ключів", "Перевірено як користувач", "Звірено з джерелом"],
        scenes=[
            dict(t="Асоціативна модель", s="Клік показує і пов'язане, і відсутнє", p="Видно прогалини в даних", m="Порожнє просто зникає"),
            dict(t="Шари QVD", s="Скрипт збирає дані до застосунку", p="Швидко й інкрементно", m="Кожен застосунок у ERP"),
            dict(t="Зірка, один ключ", s="Qlik зв'язує поля за назвою", p="Правильні суми", m="Синтетичні ключі й кола"),
            dict(t="Основні елементи", s="Показники в бібліотеці", p="Одна маржа на всі аркуші", m="Формула на кожному аркуші"),
            dict(t="Безпека і звірка", s="Section Access, перевірка", p="Застосунку можна вірити", m="Ніхто не тестував доступ"),
        ],
        note="Умовний приклад",
        gain="Прогалини в даних видно одразу, а не після рішення.",
        end="Чи бачите ви у своєму дашборді те, чого в даних немає?"),
    "en": dict(
        hook=("QLIK SENSE", "What does grey tell you?", "What is not in your selection at all."),
        cols=[("Region", ["North", "Centre", "South"]), ("Product", ["Laptops", "Tablets", "Accessories"])],
        step="STEP",
        srcs=["ERP", "CRM", "Excel"], qvd1="QVD: raw", qvd2="QVD: cleaned", app="App",
        fact="Sales", dims=["Date", "Product", "Customer", "Store"], syn="$Syn: synthetic key",
        lib="Master items", items=[("Revenue", "Sum(Amount)"), ("Margin, %", "one formula for all"), ("Last year", "Sum({<Year={2025}>} Amount)")],
        role="Section Access: region", checks=["No synthetic keys", "Tested as a user", "Reconciled with source"],
        scenes=[
            dict(t="Associative model", s="A click shows related and missing", p="Gaps in data become visible", m="Empty simply disappears"),
            dict(t="QVD layers", s="The script prepares data for the app", p="Fast and incremental", m="Every app hits the ERP"),
            dict(t="A star, one key", s="Qlik links fields by name", p="Correct totals", m="Synthetic keys and loops"),
            dict(t="Master items", s="Measures in the library", p="One margin on every sheet", m="A formula on every sheet"),
            dict(t="Security and checks", s="Section Access, verification", p="An app you can trust", m="Nobody tested access"),
        ],
        note="Made-up example",
        gain="Gaps in the data show up at once, not after the decision.",
        end="Does your dashboard show what is missing from the data?"),
}
# стани: s обрано, p можливо, a альтернатива, x виключено
STATES = [["a", "a", "s"], ["p", "x", "x"]]
SC = {"s": GREEN, "p": PALE, "a": LGREY, "x": DGREY}
ST = {"s": (6, 19, 10), "p": (20, 23, 28), "a": (20, 23, 28), "x": (201, 206, 214)}


class Film(mo.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    def lists(self, d, a, y0, sel_k, rh=96):
        for c, (head, vals) in enumerate(self.T["cols"]):
            x = 140 + c * 420
            d.text((x + 4, y0 - 20), head, font=F("body-semi", 30), fill=(*SILVER, int(220 * a)), anchor="ls")
            for r, v in enumerate(vals):
                y = y0 + r * (rh + 16)
                st = STATES[c][r]
                base = PALE
                col = tuple(int(base[q] + (SC[st][q] - base[q]) * sel_k) for q in range(3))
                tc = tuple(int((20, 23, 28)[q] + (ST[st][q] - (20, 23, 28)[q]) * sel_k) for q in range(3))
                d.rounded_rectangle([x, y, x + 380, y + rh], 12, fill=(*col, int(255 * a)))
                d.text((x + 30, y + rh / 2), v, font=fit("body-semi", 40, v, 320, 24), fill=(*tc, int(255 * a)), anchor="lm")
                if st == "s" and sel_k > 0.5:
                    d.line([(x + 320, y + rh / 2), (x + 334, y + rh / 2 + 14), (x + 360, y + rh / 2 - 14)], fill=(6, 19, 10, int(255 * a)), width=7)

    # ------------------------------------------------ сцени
    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 0:                                        # асоціативна модель
            self.lists(d, seg(u, 0.0), 680, seg(u, 0.9, 0.6))
            k = seg(u, 0.6)
            if 0 < k and u < 1.4:
                r = 40 + 50 * seg(u, 0.6, 0.8)
                d.ellipse([540 - 280 - r / 2, 680 + 2 * 112 + 48 - r / 2, 540 - 280 + r / 2, 680 + 2 * 112 + 48 + r / 2], outline=(*RUBY, int(255 * (1 - seg(u, 1.0, 0.4)))), width=5)
        elif i == 1:                                      # шари QVD
            for j, s in enumerate(T["srcs"]):
                card(d, (130 + j * 280, 600, 370 + j * 280, 690), s, "", seg(u, 0.1 * j), tsize=36)
                edge(d, [(250 + j * 280, 690), (540, 770)], seg(u, 0.4, 0.4), t, n=1)
            card(d, (240, 770, 840, 870), T["qvd1"], "", seg(u, 0.6), tsize=40)
            edge(d, [(540, 870), (540, 930)], seg(u, 0.9, 0.3), t, n=1)
            card(d, (240, 930, 840, 1030), T["qvd2"], "", seg(u, 1.0), tsize=40)
            edge(d, [(540, 1030), (540, 1090)], seg(u, 1.3, 0.3), t, n=1)
            card(d, (240, 1090, 840, 1190), T["app"], "", seg(u, 1.4), accent=True, tsize=42)
        elif i == 2:                                      # зірка
            fx, fy = 540, 930
            pos = [(250, 690), (830, 690), (250, 1170), (830, 1170)]
            for j, (x, y) in enumerate(pos):
                edge(d, [(x, y), (fx, fy)], seg(u, 0.4 + 0.18 * j, 0.4), t, n=1, dot=(226, 184, 92))
            for j, ((x, y), nm) in enumerate(zip(pos, T["dims"])):
                card(d, (x - 170, y - 56, x + 170, y + 56), nm, "", seg(u, 0.3 + 0.18 * j), tsize=40)
            card(d, (fx - 160, fy - 66, fx + 160, fy + 66), T["fact"], "", seg(u, 0.0), accent=True, tsize=44)
            k = seg(u, 1.6)
            d.rounded_rectangle([200, 1270, 880, 1350], 12, fill=(*RUBY, int(40 * k)), outline=(*RUBY, int(220 * k)), width=2)
            d.line([(230, 1290), (270, 1330)], fill=(*RUBY, int(255 * k)), width=6)
            d.line([(270, 1290), (230, 1330)], fill=(*RUBY, int(255 * k)), width=6)
            d.text((570, 1310), T["syn"], font=fit("body-semi", 34, T["syn"], 560, 22), fill=(*WHITE, int(255 * k)), anchor="mm")
        elif i == 3:                                      # основні елементи
            k = seg(u, 0.0)
            tracked(d, T["lib"].upper(), F("body-semi", 28), 540, 640, (*CHAMPAGNE, int(255 * k)), 5)
            for j, (nm, f) in enumerate(T["items"]):
                kj = seg(u, 0.4 + 0.35 * j)
                y = 700 + j * 150
                d.rounded_rectangle([140, y, 940, y + 124], 14, fill=(*CHAMPAGNE, int(26 * kj)), outline=(*CHAMPAGNE, int(200 * kj)), width=2)
                d.text((180, y + 44), nm, font=fit("head", 40, nm, 720, 24), fill=(*WHITE, int(255 * kj)), anchor="lm")
                d.text((180, y + 92), f, font=fit("body", 30, f, 720, 18), fill=(*SILVER, int(255 * kj)), anchor="lm")
            d.text((540, 1200), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * seg(u, 1.0))), anchor="mm")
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
        self.lists(d, a, 820, 1.0, rh=92)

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
