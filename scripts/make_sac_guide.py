"""Освітній моушн-ролик «SAP Analytics Cloud простими словами» (10.12.2026), 9:16, 31.2 с, EN і UA.

Стиль і хронометраж як у make_tableau_guide.py (той самий клас кадру, інші сцени):
  0.0   хук на кадрі 0: «40 файлів?», стос файлів Excel, один рубіновий
  2.4 + 4.8*i  кроки: три задачі в одній моделі, живе чи імпорт, цикл планування, коли доречний, ліцензії за ролями
  26.4  фінал з брендом

Запуск: python scripts/make_sac_guide.py <en|uk> <out.mp4> [--stills]
"""
from __future__ import annotations

import math
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_olap as mo  # noqa: E402
import make_tableau_guide as tg  # noqa: E402
from make_data_arch import F, edge, fit, seg  # noqa: E402
from make_nightdrive import CHAMPAGNE, RUBY, SILVER, WHITE  # noqa: E402

W, H, FPS = tg.W, tg.H, tg.FPS
TOTAL = tg.TOTAL
card = mo.card
CYAN = tg.CYAN

TEXT = {
    "uk": dict(
        hook=("SAP ANALYTICS CLOUD", "40 файлів?", "Бюджет в Excel. А план, факт і звіт можна тримати в одній моделі."),
        step="КРОК",
        tasks=["BI", "План", "Прогноз"], model="Модель SAC",
        srcs=["S/4HANA", "BW/4HANA", "Datasphere", "Excel"], live="живе", imp="імпорт",
        cyc=["Факт", "Прогноз", "Сценарії", "Погодження", "План"], cyc_c="Бюджет",
        fit=[("S/4HANA або BW", True), ("Бюджет в Excel", True), ("Дані в Datasphere", True), ("Майже немає SAP", False)],
        roles=[("Переглядають", 0.92), ("Вводять план", 0.22), ("Будують моделі", 0.06)],
        scenes=[
            dict(t="Три задачі, одна модель", s="BI, планування і прогноз", p="Звіт і бюджет не розходяться", m="Окремий інструмент на кожне"),
            dict(t="Живе чи імпорт", s="Дані в джерелі або копія в SAC", p="Права з джерела, без копій", m="Ті самі дані в п'яти моделях"),
            dict(t="Планування", s="Найсильніша сторона SAC", p="Версії й погодження в одному місці", m="Бюджет поштою в Excel"),
            dict(t="Коли SAC доречний", s="Чесна відповідь", p="SAP-ландшафт і планування", m="Мало SAP: краще Power BI"),
            dict(t="Ліцензії за ролями", s="Хто дивиться, хто вводить план", p="Платите за реальні задачі", m="Планування «всім»"),
        ],
        note="Умовний приклад",
        end="Де у вас живе бюджет: у SAP чи в Excel?"),
    "en": dict(
        hook=("SAP ANALYTICS CLOUD", "40 files?", "A budget in Excel. Plan, actuals and reports can live in one model."),
        step="STEP",
        tasks=["BI", "Plan", "Predict"], model="SAC model",
        srcs=["S/4HANA", "BW/4HANA", "Datasphere", "Excel"], live="live", imp="import",
        cyc=["Actuals", "Forecast", "Scenarios", "Approval", "Plan"], cyc_c="Budget",
        fit=[("S/4HANA or BW", True), ("Budget in Excel", True), ("Data in Datasphere", True), ("Barely any SAP", False)],
        roles=[("View", 0.92), ("Enter the plan", 0.22), ("Build models", 0.06)],
        scenes=[
            dict(t="Three jobs, one model", s="BI, planning and predictive", p="Report and budget never drift", m="A separate tool for each"),
            dict(t="Live or import", s="Data in the source or a copy in SAC", p="Source rights, no copies", m="Same data in five models"),
            dict(t="Planning", s="SAC's strongest side", p="Versions and approval in one place", m="Budget by email in Excel"),
            dict(t="When SAC fits", s="An honest answer", p="SAP landscape plus planning", m="Little SAP: Power BI fits better"),
            dict(t="Licences by role", s="Who views, who plans", p="Pay for real tasks", m="Planning for everyone"),
        ],
        note="Made-up example",
        end="Where does your budget live: in SAP or in Excel?"),
}


class Film(tg.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 0:                                        # три задачі → модель
            xs = [200, 540, 880]
            for j, nm in enumerate(T["tasks"]):
                k = seg(u, 0.1 + 0.3 * j)
                card(d, (xs[j] - 140, 620, xs[j] + 140, 740), nm, "", k, accent=(j == 1), tsize=44)
                edge(d, [(xs[j], 740), (540, 960)], seg(u, 0.9 + 0.2 * j, 0.4), t, n=1, dot=(226, 184, 92))
            k = seg(u, 1.4)
            d.rounded_rectangle([240, 960, 840, 1100], 16, fill=(*CHAMPAGNE, int(40 * k)), outline=(*CHAMPAGNE, int(230 * k)), width=3)
            d.text((540, 1030), T["model"], font=F("head", 48), fill=(*WHITE, int(255 * k)), anchor="mm")
        elif i == 1:                                      # живе чи імпорт
            k = seg(u, 0.0)
            d.rounded_rectangle([240, 600, 840, 720], 16, fill=(*CHAMPAGNE, int(40 * k)), outline=(*CHAMPAGNE, int(230 * k)), width=3)
            d.text((540, 660), T["model"], font=F("head", 44), fill=(*WHITE, int(255 * k)), anchor="mm")
            for j, nm in enumerate(T["srcs"]):
                x = 150 + j * 260
                kj = seg(u, 0.4 + 0.25 * j)
                live = j < 3
                edge(d, [(x, 1000), (380 + j * 110, 720)], kj, t, n=2 if live else 1, dot=(127, 227, 242) if live else (226, 184, 92))
                card(d, (x - 120, 1000, x + 120, 1100), nm, "", kj, tsize=32)
            kl = seg(u, 1.6)
            d.line([(180, 1200), (260, 1200)], fill=(*CYAN, int(255 * kl)), width=6)
            d.text((290, 1200), T["live"], font=F("body-semi", 38), fill=(*WHITE, int(255 * kl)), anchor="lm")
            d.line([(560, 1200), (640, 1200)], fill=(*CHAMPAGNE, int(255 * kl)), width=6)
            d.text((670, 1200), T["imp"], font=F("body-semi", 38), fill=(*WHITE, int(255 * kl)), anchor="lm")
        elif i == 2:                                      # цикл планування
            cx, cy, r = 540, 930, 290
            k = seg(u, 0.0)
            d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(*CHAMPAGNE, int(140 * k)), width=3)
            n = len(T["cyc"])
            for j, nm in enumerate(T["cyc"]):
                a = -math.pi / 2 + j * 2 * math.pi / n
                x, y = cx + r * math.cos(a), cy + r * math.sin(a)
                kj = seg(u, 0.2 + 0.25 * j)
                card(d, (x - 150, y - 46, x + 150, y + 46), nm, "", kj, accent=(j == n - 1), tsize=36)
            a = -math.pi / 2 + (u / 4.4) * 2 * math.pi
            px, py = cx + r * math.cos(a), cy + r * math.sin(a)
            d.ellipse([px - 14, py - 14, px + 14, py + 14], fill=(*RUBY, int(255 * k)))
            d.text((cx, cy), T["cyc_c"], font=F("head", 52), fill=(*WHITE, int(255 * k)), anchor="mm")
        elif i == 3:                                      # коли доречний
            for j, (nm, ok) in enumerate(T["fit"]):
                kj = seg(u, 0.2 + 0.4 * j)
                y = 620 + j * 140
                col = CHAMPAGNE if ok else RUBY
                d.rounded_rectangle([140, y, 940, y + 110], 14, fill=(*col, int(26 * kj)), outline=(*col, int(200 * kj)), width=2)
                d.ellipse([170, y + 31, 218, y + 79], fill=(*col, int(230 * kj)))
                if ok:
                    d.line([(182, y + 55), (192, y + 66), (208, y + 44)], fill=(20, 22, 28, int(255 * kj)), width=5)
                else:
                    d.line([(184, y + 45), (204, y + 65)], fill=(255, 255, 255, int(255 * kj)), width=5)
                    d.line([(204, y + 45), (184, y + 65)], fill=(255, 255, 255, int(255 * kj)), width=5)
                d.text((250, y + 55), nm, font=fit("body-semi", 40, nm, 660, 24), fill=(*WHITE, int(255 * kj)), anchor="lm")
        else:                                             # ліцензії за ролями
            for j, (nm, share) in enumerate(T["roles"]):
                kj = seg(u, 0.2 + 0.4 * j)
                y = 640 + j * 170
                d.text((150, y), nm, font=F("body-semi", 38), fill=(*WHITE, int(255 * kj)), anchor="lm")
                w = 780 * share * min(1.0, seg(u, 0.4 + 0.4 * j, 0.8))
                col = RUBY if j == 1 else (CHAMPAGNE if j == 0 else CYAN)
                d.rounded_rectangle([150, y + 40, 930, y + 90], 10, outline=(*SILVER, int(90 * kj)), width=2)
                if w > 4:
                    d.rounded_rectangle([150, y + 40, 150 + w, y + 90], 10, fill=(*col, int(200 * kj)))
            d.text((540, 1180), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * seg(u, 1.0))), anchor="mm")

    def hook_art(self, d, a, t):
        for r in range(4):
            for c in range(6):
                x, y = 150 + c * 135, 780 + r * 125
                ruby = (r, c) == (2, 3)
                col = RUBY if ruby else (90, 160, 110)
                d.rounded_rectangle([x, y, x + 100, y + 100], 10, fill=(*col, int((110 if ruby else 50) * a)), outline=(*col, int(230 * a)), width=3)
                d.text((x + 50, y + 50), "XLS", font=F("body-semi", 24), fill=(*WHITE, int(220 * a)), anchor="mm")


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
    if len(sys.argv) > 3 and sys.argv[3] == "--stills":
        f = Film(sys.argv[1])
        for tt in (0.0, 1.2, 5.0, 9.5, 14.0, 18.5, 22.0, 24.5, 28.5):
            Image.fromarray(f.frame(tt)).save(Path(sys.argv[2]) / f"{sys.argv[1]}-{tt:05.1f}.jpg", quality=85)
    else:
        print(render(sys.argv[1], Path(sys.argv[2])))
