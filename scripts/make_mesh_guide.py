"""Освітній моушн-ролик «Data mesh: коли він справді потрібен» (11.12.2026), 9:16, 31.2 с, EN і UA.

Стиль і хронометраж як у make_tableau_guide.py (той самий клас кадру, інші сцени):
  0.0   хук на кадрі 0: «Черга до команди даних?», черга запитів, один рубіновий
  2.4 + 4.8*i  кроки: черга до однієї команди, домени володіють даними, дані як продукт,
               платформа і спільні правила, коли data mesh не потрібен
  26.4  фінал з брендом

Запуск: python scripts/make_mesh_guide.py <en|uk> <out.mp4> [--stills]
"""
from __future__ import annotations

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
        hook=("DATA MESH", "Черга?", "Усі запити до однієї команди даних. Data mesh змінює, хто відповідає за дані."),
        step="КРОК",
        doms=["Продажі", "Склад", "Фінанси", "Кадри"], central="Команда даних",
        owner="власник", prods=["Замовлення", "Залишки", "Платежі", "Штат"],
        fields=["Власник і контакт", "Опис і правила", "Якість і свіжість", "Спільний ідентифікатор", "Доступ за ролями"],
        plat="Спільна платформа", gov="Спільні правила", checks=["ідентифікатори", "якість", "доступ"],
        nots=["1-2 людини працюють з даними", "Немає спільних довідників", "Проблема в якості джерела", "Мета: модна архітектура"],
        scenes=[
            dict(t="Черга до однієї команди", s="Коли доменів десятки", p="Центральна модель для малих", m="Звіт чекає тижнями"),
            dict(t="Домени володіють даними", s="Хто створює, той відповідає", p="Бізнес-правила знає домен", m="Відповідальність розмита"),
            dict(t="Дані як продукт", s="Не вивантаження, а продукт", p="З ним можна працювати без питань", m="Таблиця без власника"),
            dict(t="Платформа і правила", s="Самообслуговування і перевірки", p="Продукти з'єднуються", m="20 несумісних сховищ"),
            dict(t="Коли не потрібен", s="Чесна відповідь", p="Спершу власники і довідники", m="Data mesh заради моди"),
        ],
        note="Умовний приклад",
        end="Скільки запитів зараз чекає на вашу команду даних?"),
    "en": dict(
        hook=("DATA MESH", "A queue?", "Every request goes to one data team. Data mesh changes who is accountable for data."),
        step="STEP",
        doms=["Sales", "Warehouse", "Finance", "HR"], central="Data team",
        owner="owner", prods=["Orders", "Stock", "Payments", "Headcount"],
        fields=["Owner and contact", "Description and rules", "Quality and freshness", "Shared identifier", "Role-based access"],
        plat="Shared platform", gov="Shared rules", checks=["identifiers", "quality", "access"],
        nots=["1 or 2 people work with data", "No shared reference data", "Quality problem at the source", "Goal: a trendy architecture"],
        scenes=[
            dict(t="A queue to one team", s="When there are dozens of domains", p="Central model works when small", m="A report waits for weeks"),
            dict(t="Domains own the data", s="Who creates it is accountable", p="The domain knows the rules", m="Blurred accountability"),
            dict(t="Data as a product", s="Not an export but a product", p="Usable without asking", m="A table with no owner"),
            dict(t="Platform and rules", s="Self-serve and automated checks", p="Products join up", m="20 incompatible stores"),
            dict(t="When you do not need it", s="An honest answer", p="Owners and reference data first", m="Data mesh for fashion"),
        ],
        note="Made-up example",
        end="How many requests are waiting for your data team right now?"),
}


class Film(tg.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    def queue(self, d, a, y, n, t):
        for q in range(n):
            x = 160 + q * 100
            ruby = q == n - 1
            col = RUBY if ruby else SILVER
            d.rounded_rectangle([x, y, x + 76, y + 64], 8, fill=(*col, int((120 if ruby else 40) * a)), outline=(*col, int(220 * a)), width=3)

    def scene(self, fr, d, i, u, t):
        T = self.T
        xs = [180, 420, 660, 900]
        if i == 0:                                        # черга
            for j, nm in enumerate(T["doms"]):
                kj = seg(u, 0.1 + 0.15 * j)
                card(d, (xs[j] - 110, 600, xs[j] + 110, 690), nm, "", kj, tsize=32)
                edge(d, [(xs[j], 690), (540, 860)], seg(u, 0.5 + 0.15 * j, 0.4), t, n=1)
            k = seg(u, 0.9)
            d.rounded_rectangle([300, 860, 780, 980], 16, fill=(*RUBY, int(50 * k)), outline=(*RUBY, int(230 * k)), width=3)
            d.text((540, 920), T["central"], font=F("head", 44), fill=(*WHITE, int(255 * k)), anchor="mm")
            n = min(8, int(seg(u, 1.2, 2.4) * 8) + (1 if u > 1.2 else 0))
            self.queue(d, 1.0, 1040, n, t)
        elif i == 1:                                      # домени-власники
            for j, nm in enumerate(T["doms"]):
                kj = seg(u, 0.1 + 0.3 * j)
                card(d, (xs[j] - 110, 640, xs[j] + 110, 730), nm, "", kj, tsize=32)
                ko = seg(u, 0.5 + 0.3 * j)
                d.ellipse([xs[j] - 36, 770, xs[j] + 36, 842], outline=(*CHAMPAGNE, int(230 * ko)), width=3)
                d.ellipse([xs[j] - 12, 784, xs[j] + 12, 808], fill=(*CHAMPAGNE, int(230 * ko)))
                d.pieslice([xs[j] - 26, 808, xs[j] + 26, 860], 180, 360, fill=(*CHAMPAGNE, int(230 * ko)))
                d.text((xs[j], 890), T["owner"], font=F("body-semi", 28), fill=(*CHAMPAGNE, int(255 * ko)), anchor="mm")
                edge(d, [(xs[j], 930), (xs[j], 1040)], seg(u, 1.4 + 0.2 * j, 0.4), t, n=1, dot=(226, 184, 92))
                card(d, (xs[j] - 110, 1040, xs[j] + 110, 1130), T["prods"][j], "", seg(u, 1.6 + 0.2 * j), accent=True, tsize=28)
        elif i == 2:                                      # продукт даних
            k = seg(u, 0.0)
            d.rounded_rectangle([170, 590, 910, 690], 16, fill=(*CHAMPAGNE, int(40 * k)), outline=(*CHAMPAGNE, int(230 * k)), width=3)
            d.text((540, 640), T["prods"][0], font=F("head", 46), fill=(*WHITE, int(255 * k)), anchor="mm")
            for j, fl in enumerate(T["fields"]):
                kj = seg(u, 0.4 + 0.35 * j)
                y = 720 + j * 100
                d.rounded_rectangle([170, y, 910, y + 80], 12, fill=(255, 255, 255, int(16 * kj)), outline=(*SILVER, int(110 * kj)), width=2)
                d.ellipse([192, y + 20, 232, y + 60], fill=(*CHAMPAGNE, int(220 * kj)))
                d.line([(202, y + 40), (210, y + 49), (223, y + 31)], fill=(20, 22, 28, int(255 * kj)), width=5)
                d.text((256, y + 40), fl, font=fit("body-semi", 36, fl, 620, 22), fill=(*WHITE, int(255 * kj)), anchor="lm")
        elif i == 3:                                      # платформа і правила
            for j, nm in enumerate(T["prods"]):
                kj = seg(u, 0.1 + 0.15 * j)
                card(d, (xs[j] - 110, 620, xs[j] + 110, 710), nm, "", kj, accent=True, tsize=28)
                edge(d, [(xs[j], 710), (xs[j], 820)], seg(u, 0.5 + 0.15 * j, 0.4), t, n=1, dot=(226, 184, 92))
            k = seg(u, 0.9)
            d.rounded_rectangle([110, 820, 970, 930], 16, fill=(*CHAMPAGNE, int(40 * k)), outline=(*CHAMPAGNE, int(230 * k)), width=3)
            d.text((540, 875), T["plat"], font=F("head", 44), fill=(*WHITE, int(255 * k)), anchor="mm")
            kg = seg(u, 1.4)
            d.rounded_rectangle([110, 960, 970, 1070], 16, fill=(34, 211, 238, int(30 * kg)), outline=(*CYAN, int(220 * kg)), width=2)
            d.text((540, 1015), T["gov"], font=F("head", 40), fill=(*CYAN, int(255 * kg)), anchor="mm")
            for j, ch in enumerate(T["checks"]):
                kc = seg(u, 1.8 + 0.3 * j)
                x = 170 + j * 260
                d.ellipse([x, 1110, x + 40, 1150], fill=(*CYAN, int(220 * kc)))
                d.line([(x + 10, 1130), (x + 18, 1139), (x + 31, 1121)], fill=(20, 22, 28, int(255 * kc)), width=5)
                d.text((x + 52, 1130), ch, font=F("body-semi", 30), fill=(*WHITE, int(255 * kc)), anchor="lm")
        else:                                             # коли не потрібен
            for j, nm in enumerate(T["nots"]):
                kj = seg(u, 0.2 + 0.4 * j)
                y = 620 + j * 140
                d.rounded_rectangle([140, y, 940, y + 110], 14, fill=(*RUBY, int(26 * kj)), outline=(*RUBY, int(200 * kj)), width=2)
                d.ellipse([170, y + 31, 218, y + 79], fill=(*RUBY, int(230 * kj)))
                d.line([(184, y + 45), (204, y + 65)], fill=(255, 255, 255, int(255 * kj)), width=5)
                d.line([(204, y + 45), (184, y + 65)], fill=(255, 255, 255, int(255 * kj)), width=5)
                d.text((250, y + 55), nm, font=fit("body-semi", 38, nm, 660, 22), fill=(*WHITE, int(255 * kj)), anchor="lm")

    def hook_art(self, d, a, t):
        k = a
        d.rounded_rectangle([300, 800, 780, 920], 16, fill=(*RUBY, int(50 * k)), outline=(*RUBY, int(230 * k)), width=3)
        d.text((540, 860), self.T["central"], font=F("head", 44), fill=(*WHITE, int(255 * k)), anchor="mm")
        self.queue(d, a, 980, 8, t)
        for j in range(3):
            self.queue(d, a * (0.6 - 0.15 * j), 1070 + j * 90, 8 - 2 * j, t)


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
