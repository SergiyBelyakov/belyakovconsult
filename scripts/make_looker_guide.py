"""Освітній моушн-ролик «Looker: що це і чим відрізняється від Data Studio» (09.12.2026), 9:16, 31.2 с, EN і UA.

Стиль і таймінг як у make_tableau_guide.py і make_powerbi_guide.py, п'ять кроків:
  0.0   хук на кадрі 0: «Що таке Looker?», шлях від питання до сховища, LookML рубіновий
  2.4 + 4.8*i  кроки: два продукти, зірка в сховищі, одна міра в LookML, SQL у сховище і кеш, безпека і перевірка
  26.4  фінал з брендом

Запуск: python scripts/make_looker_guide.py <en|uk> <out.mp4> [--stills]
"""
from __future__ import annotations

import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_olap as mo  # noqa: E402
import make_tableau_guide as tg  # noqa: E402
from make_data_arch import F, edge, fit, seg  # noqa: E402
from make_nightdrive import CHAMPAGNE, RUBY, SILVER, WHITE  # noqa: E402

W, H, FPS, TOTAL = tg.W, tg.H, tg.FPS, tg.TOTAL
card = mo.card
CYAN = tg.CYAN

TEXT = {
    "uk": dict(
        hook=("LOOKER", "Що таке Looker?", "І чому це не Data Studio."),
        ops=["Питання", "Explore", "LookML", "SQL у сховище", "Результат"], hi=2,
        step="КРОК",
        prod=[("Looker", "показники один раз у LookML", True), ("Data Studio", "швидкі звіти, формула в кожному", False)],
        prodn="Колишній Looker Studio з квітня 2026 знову Data Studio",
        fact="Продажі", dims=["Дата", "Товар", "Клієнт", "Регіон"], rel="explore: many_to_one",
        db="LookML", pds="measure: margin", pdsub="один раз · з описом · у Git", cert="Git", wb="Дашборд",
        ctx="Кеш і агрегатні таблиці", ctxn="менше запитів, менший рахунок",
        role="access_filter: свій регіон", checks=["Валідатор LookML", "Рев'ю в Git", "Звірка зі сховищем"],
        scenes=[
            dict(t="Два продукти", s="Різні задачі, різні ліцензії", p="Обрали під задачу", m="Data Studio як корпоративна BI"),
            dict(t="Дані в сховищі", s="Схема «зірка» до Looker", p="Суми не подвоюються", m="Уся трансформація в LookML"),
            dict(t="Одна міра", s="Маржа описана один раз", p="Одна цифра скрізь", m="Формула в кожному дашборді"),
            dict(t="SQL у сховище", s="Кожен клік це запит", p="Швидко й недорого", m="Рахунок росте з кожним кліком"),
            dict(t="Безпека і перевірка", s="Доступ у моделі, рев'ю", p="Дашборду можна вірити", m="Зміни одразу в продакшн"),
        ],
        note="Умовний приклад",
        gain="Маржа описана один раз, і дашборди більше не сперечаються між собою.",
        end="У скількох звітах маржа рахується власною формулою?"),
    "en": dict(
        hook=("LOOKER", "What is Looker?", "And why it is not Data Studio."),
        ops=["Question", "Explore", "LookML", "SQL to warehouse", "Result"], hi=2,
        step="STEP",
        prod=[("Looker", "metrics defined once in LookML", True), ("Data Studio", "quick reports, a formula in each", False)],
        prodn="Looker Studio is called Data Studio again since April 2026",
        fact="Sales", dims=["Date", "Product", "Customer", "Region"], rel="explore: many_to_one",
        db="LookML", pds="measure: margin", pdsub="once · described · in Git", cert="Git", wb="Dashboard",
        ctx="Caching and aggregate tables", ctxn="fewer queries, a smaller bill",
        role="access_filter: own region", checks=["LookML validator", "Review in Git", "Reconciled with warehouse"],
        scenes=[
            dict(t="Two products", s="Different jobs, different licences", p="Picked for the job", m="Data Studio as enterprise BI"),
            dict(t="Data in the warehouse", s="A star schema before Looker", p="Totals do not double", m="All transformation in LookML"),
            dict(t="One measure", s="Margin defined once", p="One number everywhere", m="A formula in every dashboard"),
            dict(t="SQL to the warehouse", s="Every click is a query", p="Fast and affordable", m="The bill grows with every click"),
            dict(t="Security and checks", s="Access in the model, review", p="A dashboard you can trust", m="Changes straight to production"),
        ],
        note="Made-up example",
        gain="Margin is defined once, and dashboards stop arguing with each other.",
        end="In how many reports is margin its own formula?"),
}


class Film(tg.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    def hook_art(self, d, a, t):
        self.ladder(d, a, 760, self.T["hi"], t, step=78)

    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 3:                                                       # SQL у сховище
            self.ladder(d, seg(u, 0.0), 600, 3, t)
            k = seg(u, 1.6)
            d.rounded_rectangle([130, 1000, 950, 1140], 14, fill=(34, 211, 238, int(30 * k)), outline=(*CYAN, int(220 * k)), width=2)
            d.text((540, 1050), T["ctx"], font=fit("body-semi", 36, T["ctx"], 760, 22), fill=(*CYAN, int(255 * k)), anchor="mm")
            d.text((540, 1102), T["ctxn"], font=F("body", 30), fill=(*SILVER, int(255 * k)), anchor="mm")
            return
        if i != 0:
            return super().scene(fr, d, i, u, t)
        for j, (ttl, sub, ok) in enumerate(T["prod"]):                   # два продукти
            k = seg(u, 0.2 + 0.7 * j)
            y = 620 + j * 250
            col = CHAMPAGNE if ok else SILVER
            d.rounded_rectangle([110, y, 970, y + 200], 16, fill=(*col, int(30 * k)), outline=(*col, int(220 * k)), width=3)
            d.text((540, y + 62), ttl, font=fit("head", 54, ttl, 780, 26), fill=(*WHITE, int(255 * k)), anchor="mm")
            kk = seg(u, 0.6 + 0.7 * j)
            d.text((540, y + 140), sub, font=fit("body-semi", 38, sub, 800, 22), fill=(*(CHAMPAGNE if ok else SILVER), int(255 * kk)), anchor="mm")
        d.text((540, 1150), T["prodn"], font=fit("body", 30, T["prodn"], 900, 20), fill=(*SILVER, int(230 * seg(u, 1.8))), anchor="mm")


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
        for tt in (0.0, 5.0, 9.5, 14.0, 19.5, 24.5, 28.5):
            Image.fromarray(f.frame(tt)).save(Path(sys.argv[2]) / f"{sys.argv[1]}-{tt:05.1f}.jpg", quality=85)
    else:
        print(render(sys.argv[1], Path(sys.argv[2])))
