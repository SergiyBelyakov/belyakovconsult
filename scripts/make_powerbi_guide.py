"""Освітній моушн-ролик «Power BI: що це і як працювати правильно» (08.12.2026), 9:16, 31.2 с, EN і UA.

Стиль і таймінг як у make_tableau_guide.py (на основі make_olap.py), п'ять кроків:
  0.0   хук на кадрі 0: «Що таке Power BI?», шари від джерел до Service, семантична модель рубінова
  2.4 + 4.8*i  кроки: питання і словник, зірка, одна спільна модель, хто бачить звіти (ліцензії), безпека і звірка
  26.4  фінал з брендом

Запуск: python scripts/make_powerbi_guide.py <en|uk> <out.mp4> [--stills]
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
        hook=("POWER BI", "Що таке Power BI?", "Не графіки. Модель під ними."),
        ops=["Джерела", "Power Query", "Семантична модель", "Звіти", "Power BI Service"], hi=2,
        step="КРОК",
        qs=["Який регіон не виконує план?", "Як змінюється маржа?", "Хто дивитиметься звіт?"],
        fact="Продажі", dims=["Дата", "Товар", "Клієнт", "Регіон"], rel="зв'язки 1:* в один бік",
        db="Сховище", pds="Семантична модель", pdsub="міри DAX · RLS · описи", cert="Сертифіковано", wb="Звіт",
        lic=[("Робочий простір Pro", "кожному глядачу потрібна Pro", False), ("Ємність F64 і вище", "звіти бачать і Free", True)],
        licn="Публікувати завжди з Pro або PPU",
        role="RLS: кожен бачить свій регіон", checks=["Звірено з джерелом", "Перегляд від імені ролі", "Best Practice Analyzer"],
        scenes=[
            dict(t="Питання і словник", s="3-5 питань, одна формула на показник", p="Звіт відповідає, а не прикрашає", m="40 графіків без питань"),
            dict(t="Зірка і зв'язки", s="Факти й довідники до Power BI", p="Підсумки не подвоюються", m="Двобічні зв'язки «щоб працювало»"),
            dict(t="Одна спільна модель", s="Міри DAX в одному місці", p="Одна маржа в усіх звітах", m="Модель у кожному звіті"),
            dict(t="Хто бачить звіти", s="Ліцензії рахують заздалегідь", p="Рахунок без сюрпризів", m="Pro на сотню глядачів"),
            dict(t="Безпека і перевірка", s="RLS, звірка, аналізатор", p="Звіту можна вірити", m="Копія звіту на кожен відділ"),
        ],
        note="Умовний приклад",
        end="Скільки у вас моделей з однією таблицею продажів?"),
    "en": dict(
        hook=("POWER BI", "What is Power BI?", "Not charts. The model under them."),
        ops=["Sources", "Power Query", "Semantic model", "Reports", "Power BI Service"], hi=2,
        step="STEP",
        qs=["Which region misses the plan?", "How is margin changing?", "Who will read the report?"],
        fact="Sales", dims=["Date", "Product", "Customer", "Region"], rel="1:* relationships, one direction",
        db="Warehouse", pds="Semantic model", pdsub="DAX measures · RLS · descriptions", cert="Certified", wb="Report",
        lic=[("Pro workspace", "every viewer needs Pro", False), ("F64 capacity or larger", "Free users can view", True)],
        licn="Publishing always needs Pro or PPU",
        role="RLS: everyone sees their region", checks=["Reconciled with source", "Viewed as each role", "Best Practice Analyzer"],
        scenes=[
            dict(t="Questions and a glossary", s="3 to 5 questions, one formula per metric", p="The report answers, not decorates", m="40 charts, no questions"),
            dict(t="Star schema", s="Facts and dimensions before Power BI", p="Totals do not double", m="Bidirectional “to make it work”"),
            dict(t="One shared model", s="DAX measures in one place", p="One margin in every report", m="A model in every report"),
            dict(t="Who can view", s="Count licences up front", p="No surprises on the bill", m="Pro for a hundred viewers"),
            dict(t="Security and checks", s="RLS, reconciliation, analyzer", p="A report you can trust", m="A report copy per department"),
        ],
        note="Made-up example",
        end="How many of your models hold the same sales table?"),
}


class Film(tg.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    def hook_art(self, d, a, t):
        self.ladder(d, a, 760, self.T["hi"], t, step=78)

    def scene(self, fr, d, i, u, t):
        T = self.T
        if i != 3:
            return super().scene(fr, d, i, u, t)
        for j, (ttl, sub, ok) in enumerate(T["lic"]):                    # ліцензії
            k = seg(u, 0.2 + 0.7 * j)
            y = 620 + j * 250
            col = CHAMPAGNE if ok else RUBY
            d.rounded_rectangle([110, y, 970, y + 200], 16, fill=(*col, int(30 * k)), outline=(*col, int(220 * k)), width=3)
            d.text((540, y + 56), ttl, font=fit("head", 46, ttl, 780, 26), fill=(*WHITE, int(255 * k)), anchor="mm")
            kk = seg(u, 0.6 + 0.7 * j)
            cx, cy = 230, y + 136
            d.ellipse([cx - 28, cy - 28, cx + 28, cy + 28], fill=(*col, int(235 * kk)))
            if ok:
                d.line([(cx - 13, cy + 1), (cx - 3, cy + 11), (cx + 15, cy - 11)], fill=(20, 22, 28, int(255 * kk)), width=6)
            else:
                d.line([(cx - 11, cy - 11), (cx + 11, cy + 11)], fill=(255, 255, 255, int(255 * kk)), width=6)
                d.line([(cx + 11, cy - 11), (cx - 11, cy + 11)], fill=(255, 255, 255, int(255 * kk)), width=6)
            d.text((285, cy), sub, font=fit("body-semi", 38, sub, 640, 22), fill=(*WHITE, int(255 * kk)), anchor="lm")
        d.text((540, 1150), T["licn"], font=F("body", 32), fill=(*SILVER, int(230 * seg(u, 1.8))), anchor="mm")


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
