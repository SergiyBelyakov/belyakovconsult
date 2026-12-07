"""Освітній моушн-ролик до статті «KPI: навіщо і як правильно сформувати» (07.12.2026), 9:16, 31.2 с, EN і UA.

Стиль креслення з make_data_arch.py, make_olap.py і make_semantic_build.py (сітка-блупринт, рамка з мітками, скляні картки), п'ять кроків.
  0.0   хук на кадрі 0: «47 KPI?», два показники «для краси» закреслені, один справжній KPI (якір болю)
  2.4 + 4.8*i  кроки: ціль і питання, паспорт KPI, перевірка SMART, база, ціль і пороги, власник і дія
  26.4  фінал з брендом (звуковий логотип)
Музика і звук як у make_olap.py.

Запуск: python scripts/make_kpi_article.py <en|uk> <out.mp4> [--stills]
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
GREEN = (110, 214, 160)
AMBER = (240, 190, 90)

TEXT = {
    "uk": dict(
        hook=("KPI", "47 KPI?", "Як залишити кілька показників, за якими ухвалюють рішення."),
        hm=[("Відвідування сайту", True), ("Кількість звітів", True), ("Днів до видачі довідки", False)],
        step="КРОК",
        chain=["Ціль: довідку видають швидше", "Питання: скільки чекають?", "KPI: медіана днів до видачі"],
        pass_rows=[("Формула", "медіана днів від заяви"), ("Джерело", "журнал ЦНАП"), ("Власник", "керівник ЦНАП"),
                   ("Частота", "щотижня"), ("Напрям", "менше краще")],
        smart=[("S", "Конкретний"), ("M", "Вимірний"), ("A", "Досяжний"), ("R", "Важливий"), ("T", "Із терміном")],
        base="база 9", target="ціль 5", bands=["≤ 5 днів", "6 до 8", "> 8"], weeks="тижні",
        cycle=["Огляд", "Причина", "Рішення", "Дія"], owner="Власник: керівник ЦНАП",
        scenes=[
            dict(t="Ціль, питання, показник", s="KPI відповідає на питання до цілі", p="Видно, навіщо він", m="Без цілі: показник «для краси»"),
            dict(t="Паспорт KPI", s="Одне визначення на всіх", p="Одна цифра на нараді", m="Дві формули: дві правди"),
            dict(t="Перевірка SMART", s="Конкретний, вимірний, із терміном", p="Ціль можна перевірити", m="«Покращити сервіс» не KPI"),
            dict(t="База, ціль і пороги", s="Зелений, жовтий, червоний", p="Видно, коли втручатися", m="Без бази ціль із повітря"),
            dict(t="Власник і дія", s="Огляд, причина, рішення, дія", p="Показник змінює роботу", m="KPI без дії лише прикраса"),
        ],
        note="Умовний приклад",
        end="Скільки ваших KPI мають власника і дію?"),
    "en": dict(
        hook=("KPI", "47 KPIs?", "How to keep the few indicators that decisions are actually made on."),
        hm=[("Website visits", True), ("Reports produced", True), ("Days to issue a certificate", False)],
        step="STEP",
        chain=["Goal: certificates issued faster", "Question: how long do people wait?", "KPI: median days to issue"],
        pass_rows=[("Formula", "median days from application"), ("Source", "service centre log"), ("Owner", "service centre head"),
                   ("Frequency", "weekly"), ("Direction", "lower is better")],
        smart=[("S", "Specific"), ("M", "Measurable"), ("A", "Achievable"), ("R", "Relevant"), ("T", "Time-bound")],
        base="baseline 9", target="target 5", bands=["≤ 5 days", "6 to 8", "> 8"], weeks="weeks",
        cycle=["Review", "Cause", "Decision", "Action"], owner="Owner: service centre head",
        scenes=[
            dict(t="Goal, question, indicator", s="A KPI answers a question about a goal", p="You see why it exists", m="No goal: a vanity metric"),
            dict(t="The KPI passport", s="One definition for everyone", p="One number at the meeting", m="Two formulas, two truths"),
            dict(t="The SMART check", s="Specific, measurable, time-bound", p="The target can be checked", m="“Improve service” is not a KPI"),
            dict(t="Baseline, target, thresholds", s="Green, amber, red", p="You see when to step in", m="No baseline: a target from thin air"),
            dict(t="Owner and action", s="Review, cause, decision, action", p="The indicator changes the work", m="A KPI with no action is decoration"),
        ],
        note="Made-up example",
        end="How many of your KPIs have an owner and an action?"),
}


class Film(mo.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    # ------------------------------------------------ сцени
    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 0:                                        # ціль → питання → KPI
            for j, txt in enumerate(T["chain"]):
                y0 = 600 + j * 230
                card(d, (130, y0, 950, y0 + 150), txt, "", seg(u, 0.2 + 0.7 * j), accent=(j == 2), tsize=40)
                if j < 2:
                    edge(d, [(540, y0 + 150), (540, y0 + 230)], seg(u, 0.55 + 0.7 * j, 0.4), t, n=1, dot=CHAMPAGNE)
        elif i == 1:                                      # паспорт
            k = seg(u, 0.0)
            d.rounded_rectangle([120, 600, 960, 1260], 18, fill=(*CHAMPAGNE, int(22 * k)), outline=(*CHAMPAGNE, int(200 * k)), width=3)
            d.text((160, 655), T["chain"][2].split(": ", 1)[1], font=fit("head", 44, T["chain"][2].split(": ", 1)[1], 760, 26),
                   fill=(*WHITE, int(255 * k)), anchor="lm")
            d.line([120, 705, 960, 705], fill=(*CHAMPAGNE, int(120 * k)), width=2)
            for r, (lab, val) in enumerate(T["pass_rows"]):
                kr = seg(u, 0.5 + 0.35 * r)
                y = 760 + r * 100
                d.text((160, y), lab, font=F("body", 30), fill=(*SILVER, int(230 * kr)), anchor="lm")
                d.text((430, y), val, font=fit("body-semi", 34, val, 500, 22), fill=(*WHITE, int(255 * kr)), anchor="lm")
                d.line([160, y + 46, 920, y + 46], fill=(*SILVER, int(40 * kr)), width=1)
        elif i == 2:                                      # SMART
            for j, (ltr, word) in enumerate(T["smart"]):
                kj = seg(u, 0.2 + 0.35 * j)
                y = 600 + j * 125
                d.rounded_rectangle([170, y, 280, y + 100], 14, fill=(*CHAMPAGNE, int(50 * kj)), outline=(*CHAMPAGNE, int(230 * kj)), width=3)
                d.text((225, y + 50), ltr, font=F("head", 60), fill=(*WHITE, int(255 * kj)), anchor="mm")
                d.text((320, y + 50), word, font=F("body-semi", 44), fill=(*WHITE, int(255 * kj)), anchor="lm")
                if kj > 0.9:
                    d.ellipse([840, y + 28, 884, y + 72], fill=(*CHAMPAGNE, 220))
                    d.line([(851, y + 50), (860, y + 60), (875, y + 40)], fill=(20, 22, 28, 255), width=5)
        elif i == 3:                                      # база, ціль, пороги
            x0, x1, y0, y1 = 150, 930, 640, 1240
            k = seg(u, 0.0)
            band = [(y0, y0 + 200, RUBY, 40, T["bands"][2]), (y0 + 200, y0 + 400, AMBER, 34, T["bands"][1]), (y0 + 400, y1, GREEN, 30, T["bands"][0])]
            for (a, b, col, al, lab) in band:
                d.rectangle([x0, a, x1, b], fill=(*col, int(al * k)))
                d.text((x1 - 16, a + 30), lab, font=F("body-semi", 28), fill=(*col, int(230 * k)), anchor="rm")
            d.rectangle([x0, y0, x1, y1], outline=(*SILVER, int(110 * k)), width=2)
            vals = [9.1, 9.4, 8.8, 8.6, 8.9, 7.9, 7.4, 7.6, 6.8, 6.3, 5.9, 5.4]
            ky = lambda v: y0 + (11 - v) / 8 * (y1 - y0)
            kx = lambda j: x0 + 40 + j * (x1 - x0 - 80) / 11
            ty = ky(5)
            d.line([x0, ty, x1, ty], fill=(*WHITE, int(200 * seg(u, 0.4))), width=3)
            d.text((x0 + 14, ty - 26), T["target"], font=F("body-semi", 28), fill=(*WHITE, int(230 * seg(u, 0.4))), anchor="lm")
            n = int(1 + 11 * seg(u, 0.6, 2.4))
            pts = [(kx(j), ky(v)) for j, v in enumerate(vals[:n + 1])]
            if len(pts) > 1:
                d.line(pts, fill=(*CHAMPAGNE, 255), width=6, joint="curve")
            for p in pts:
                d.ellipse([p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7], fill=(*CHAMPAGNE, 255))
            d.text((kx(0), ky(vals[0]) - 34), T["base"], font=F("body-semi", 28), fill=(*SILVER, int(230 * seg(u, 0.6))), anchor="mm")
            d.text((540, y1 + 40), T["weeks"], font=F("body", 26), fill=(*SILVER, int(180 * k)), anchor="mm")
        else:                                             # власник і дія
            cx, cy, r = 540, 930, 250
            k = seg(u, 0.0)
            d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(*CHAMPAGNE, int(120 * k)), width=3)
            spin = t * 0.9
            for j, lab in enumerate(T["cycle"]):
                kj = seg(u, 0.3 + 0.4 * j)
                a = -math.pi / 2 + j * math.pi / 2
                x, y = cx + r * math.cos(a), cy + r * math.sin(a)
                d.rounded_rectangle([x - 135, y - 50, x + 135, y + 50], 14, fill=(17, 20, 26, int(255 * kj)), outline=(*CHAMPAGNE, int(220 * kj)), width=3)
                d.text((x, y), lab, font=fit("head", 38, lab, 240, 22), fill=(*WHITE, int(255 * kj)), anchor="mm")
            ka = seg(u, 1.6)
            a = -math.pi / 2 + spin
            px, py = cx + r * math.cos(a), cy + r * math.sin(a)
            d.ellipse([px - 12, py - 12, px + 12, py + 12], fill=(*RUBY, int(255 * ka)))
            d.text((cx, cy), "KPI", font=F("head", 64), fill=(*WHITE, int(255 * k)), anchor="mm")
            d.text((540, 1275), T["owner"], font=fit("body-semi", 36, T["owner"], 860, 22), fill=(*CHAMPAGNE, int(255 * seg(u, 2.0))), anchor="mm")
            d.text((540, 1330), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * seg(u, 1.0))), anchor="mm")

    def hook_art(self, d, a, t):
        pulse = 0.6 + 0.4 * math.sin(t * 6)
        for j, (nm, bad) in enumerate(self.T["hm"]):
            y = 860 + j * 150
            col = RUBY if bad else CHAMPAGNE
            d.rounded_rectangle([170, y, 910, y + 110], 16, fill=(*col, int(36 * a)), outline=(*col, int(220 * a)), width=3)
            d.text((540, y + 55), nm, font=fit("head", 46, nm, 660, 26), fill=(*WHITE, int(255 * a)), anchor="mm")
            if bad:
                d.line([210, y + 58, 870, y + 52], fill=(*RUBY, int(255 * a * pulse)), width=6)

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
            fh = fit("head", 190, self.T["hook"][1], 960, 100)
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
