"""Освітній моушн-ролик «Apache Spark в аналітиці» (05.12.2026), 9:16, 31.2 с, EN і UA.

Той самий стиль креслення, що в make_rls.py (сітка-блупринт, рамка, скляні картки), п'ять кроків.
  0.0   хук на кадрі 0: «Spark?», драбина від Excel до Spark, світло піднімається сходинками (якір болю)
  2.4 + 4.8*i  кроки: спершу модель, як працює Spark (driver, виконавці, shuffle), lakehouse (Bronze, Silver, Gold),
               керована платформа замість свого кластера, драбина рішення
  26.4  фінал з брендом (звуковий логотип)
Музика: як у make_rls.py.

Запуск: python scripts/make_spark.py <en|uk> <out.mp4>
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
import make_rls as rls  # noqa: E402
import premium_anchors as pa  # noqa: E402
from make_data_arch import F, edge, fit, seg  # noqa: E402
from make_nightdrive import CHAMPAGNE, RUBY, SILVER, WHITE, bwrap, ease, tracked  # noqa: E402

W, H, FPS = 1080, 1920, 30
TOTAL = 31.2
T0, SCENE = 2.4, 4.8
T_FIN = 26.4
TRACK = 3
GREY = (70, 78, 92)

TEXT = {
    "uk": dict(
        hook=("APACHE SPARK", "Spark?", "Коли він потрібен, а коли це зайвий кластер"),
        step="КРОК",
        rungs=[("Excel, Power BI", "файли й імпорт у модель"), ("PostgreSQL, SQL Server", "SQL на одному сервері"),
               ("DuckDB, сховище", "сотні мільйонів рядків"), ("Apache Spark", "терабайти, потоки")],
        scenes=[
            dict(t="Спершу перевірте модель", s="Повільний звіт рідко повільний через обсяг", p="Оптимізація моделі: дешево", m="Spark тут не допоможе"),
            dict(t="Як працює Spark", s="Driver ділить роботу, виконавці рахують паралельно", p="Паралельно на кількох машинах", m="Shuffle іде мережею і коштує дорого"),
            dict(t="Lakehouse: шари даних", s="Spark переносить дані Bronze → Silver → Gold", p="Звіти читають готовий Gold", m="Без перевірок помилки доходять до Gold"),
            dict(t="Платформа, а не свій кластер", s="Databricks, Fabric, EMR, Dataproc", p="Кластер запускається під завдання", m="Цілодобовий кластер: рахунок за 24 год"),
            dict(t="Коли Spark виправданий", s="Лише коли нижня сходинка вже не справляється", p="Терабайти, потоки, багато джерел", m="Мала таблиця: кластер повільніший"),
        ],
        slow="Звіт оновлюється", slow_v="60 хв",
        causes=[("Зайві стовпці", "модель удвічі більша"), ("Вся історія", "замість останнього місяця"), ("Двонапрямні зв’язки", "і складні міри")],
        driver="Driver", driver_sub="план (DAG) і задачі", ex="Виконавець", shuffle="SHUFFLE",
        layers=[("Джерела", "ERP, CRM, файли, Kafka"), ("Bronze", "як прийшло"), ("Silver", "очищено"), ("Gold", "вітрини для звітів"), ("Power BI, Tableau", "читають Gold")],
        plats=["Databricks", "Microsoft Fabric", "AWS EMR, Glue", "Google Dataproc"], spark="Spark",
        note="Умовні орієнтири",
        end="Перешліть тому, хто вже хоче Spark для звіту на мільйон рядків."),
    "en": dict(
        hook=("APACHE SPARK", "Spark?", "When you need it, and when it is just an extra cluster"),
        step="STEP",
        rungs=[("Excel, Power BI", "files and model import"), ("PostgreSQL, SQL Server", "SQL on one server"),
               ("DuckDB, a warehouse", "hundreds of millions of rows"), ("Apache Spark", "terabytes, streams")],
        scenes=[
            dict(t="Check the model first", s="A slow report is rarely slow because of volume", p="Fixing the model: cheap", m="Spark will not help here"),
            dict(t="How Spark works", s="The driver splits work, executors run in parallel", p="Parallel on many machines", m="A shuffle crosses the network: costly"),
            dict(t="Lakehouse layers", s="Spark moves data Bronze → Silver → Gold", p="Reports read the finished Gold", m="No checks: errors reach Gold"),
            dict(t="A platform, not your own cluster", s="Databricks, Fabric, EMR, Dataproc", p="The cluster starts for the job", m="Always-on cluster: billed 24 hours"),
            dict(t="When Spark pays off", s="Only when the rung below can no longer cope", p="Terabytes, streams, many sources", m="Small table: a cluster is slower"),
        ],
        slow="Report refresh", slow_v="60 min",
        causes=[("Unused columns", "a model twice the size"), ("All of history", "instead of last month"), ("Bidirectional links", "and complex measures")],
        driver="Driver", driver_sub="plan (DAG) and tasks", ex="Executor", shuffle="SHUFFLE",
        layers=[("Sources", "ERP, CRM, files, Kafka"), ("Bronze", "as it arrived"), ("Silver", "cleaned"), ("Gold", "marts for reports"), ("Power BI, Tableau", "read Gold")],
        plats=["Databricks", "Microsoft Fabric", "AWS EMR, Glue", "Google Dataproc"], spark="Spark",
        note="Rough guides",
        end="Send this to whoever already wants Spark for a million-row report."),
}
KEYS = ["A", "B", "C"]
ST1 = [["A", "B", "C"], ["B", "A", "C"], ["C", "A", "B"]]


def card(d, box, title, sub, k, accent=False, hot=0.0, tsize=40, ssize=30, sub_col=None):
    if k <= 0.01:
        return
    x0, y0, x1, y1 = box
    dy = (1 - k) * 14
    fill = (*RUBY, int((26 + 40 * hot) * k)) if accent or hot > 0 else (255, 255, 255, int(16 * k))
    out = (*(RUBY if accent or hot > 0.3 else SILVER), int((230 if accent or hot > 0.3 else 160) * k))
    d.rounded_rectangle([x0, y0 + dy, x1, y1 + dy], 16, fill=fill, outline=out, width=3 if accent or hot > 0.3 else 2)
    cy = (y0 + y1) / 2 + dy
    ft = fit("head", tsize, title, x1 - x0 - 40, 22)
    d.text(((x0 + x1) / 2, cy - (18 if sub else 0)), title, font=ft, fill=(*WHITE, int(255 * k)), anchor="mm")
    if sub:
        fs = fit("body", ssize, sub, x1 - x0 - 40, 18)
        d.text(((x0 + x1) / 2, cy + 26), sub, font=fs, fill=(*(sub_col or ((255, 150, 165) if accent else SILVER)), int(255 * k)), anchor="mm")


def bez(p0, p1, p2, p3, f):
    m = 1 - f
    return (m ** 3 * p0[0] + 3 * m * m * f * p1[0] + 3 * m * f * f * p2[0] + f ** 3 * p3[0],
            m ** 3 * p0[1] + 3 * m * m * f * p1[1] + 3 * m * f * f * p2[1] + f ** 3 * p3[1])


class Film(da.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    # ------------------------------------------------ спільні елементи
    def rungs(self, d, y_top, k, level, t, h=118, gap=26):
        """Драбина рішень: 4 сходинки знизу вгору, level світиться; верхня рубінова."""
        n = 4
        for j in range(n):
            y = y_top + (n - 1 - j) * (h + gap)
            box = (150, y, 970, y + h)
            on = level is not None and j == level
            top = j == n - 1
            kk = k
            if kk <= 0:
                continue
            if top:
                fill, out, w = (*RUBY, int((40 + (50 if on else 0)) * kk)), (*RUBY, int(240 * kk)), 3
            elif on:
                fill, out, w = (255, 255, 255, int(46 * kk)), (*WHITE, int(230 * kk)), 3
            else:
                fill, out, w = (255, 255, 255, int(12 * kk)), (*SILVER, int(130 * kk)), 2
            d.rounded_rectangle(box, 14, fill=fill, outline=out, width=w)
            title, sub = self.T["rungs"][j]
            d.text((186, y + 44), title, font=fit("head", 40, title, 740, 24), fill=(*WHITE, int(255 * kk)), anchor="lm")
            d.text((186, y + 88), sub, font=fit("body", 30, sub, 740, 20), fill=(*((255, 150, 165) if top else SILVER), int(255 * kk)), anchor="lm")
        # вісь зліва з маркером
        ax = 100
        yb, yt = y_top + (n - 1) * (h + gap) + h, y_top
        d.line([ax, yb, ax, yt + 10], fill=(*SILVER, int(150 * k)), width=3)
        d.polygon([(ax - 10, yt + 18), (ax, yt), (ax + 10, yt + 18)], fill=(*SILVER, int(150 * k)))
        if level is not None:
            ly = y_top + (n - 1 - level) * (h + gap) + h / 2
            pulse = 0.75 + 0.25 * math.sin(t * 6)
            d.ellipse([ax - 20, ly - 20, ax + 20, ly + 20], fill=(*RUBY, int(90 * pulse * k)))
            d.ellipse([ax - 9, ly - 9, ax + 9, ly + 9], fill=(*RUBY, int(255 * k)))

    def cluster(self, d, u, t, k):
        """Driver, три виконавці з частинами, shuffle перегруповує частини за ключем."""
        card(d, (300, 590, 780, 700), self.T["driver"], self.T["driver_sub"], k, tsize=40, ssize=28)
        xs = [110, 403, 696]
        bw, cw, ch = 274, 66, 56
        y1, y2 = 800, 1130
        sh = seg(u, 1.1, 0.9)             # хід shuffle 0..1
        k1 = seg(u, 0.3)
        for j, x in enumerate(xs):
            edge(d, [(540, 700), (540, 750), (x + bw / 2, 750), (x + bw / 2, y1)], seg(u, 0.15 + 0.1 * j, 0.35), t, n=1)
            if k1 <= 0:
                continue
            for (yy, kk) in ((y1, k1), (y2, seg(u, 1.6))):
                if kk <= 0:
                    continue
                d.rounded_rectangle([x, yy, x + bw, yy + 140], 14, fill=(255, 255, 255, int(12 * kk)), outline=(*SILVER, int(140 * kk)), width=2)
                d.text((x + 20, yy + 30), f"{self.T['ex']} {j + 1}", font=fit("body-semi", 26, f"{self.T['ex']} {j + 1}", bw - 30), fill=(*SILVER, int(230 * kk)), anchor="lm")
        # частини: летять з етапу 1 у етап 2
        slot = {key: 0 for key in KEYS}
        for j, x in enumerate(xs):
            for c, key in enumerate(ST1[j]):
                sx, sy = x + 20 + c * (cw + 18), y1 + 64
                tj = KEYS.index(key)
                tk = slot[key]
                slot[key] += 1
                tx, ty = xs[tj] + 20 + tk * (cw + 18), y2 + 64
                if k1 <= 0:
                    continue
                if 0 < sh < 1:
                    pts = [bez((sx + cw / 2, sy + ch), (sx + cw / 2, sy + 200), (tx + cw / 2, ty - 140), (tx + cw / 2, ty), q / 20) for q in range(21)]
                    d.line(pts, fill=(*RUBY, int(150 * min(1, sh * 3) * (1 - max(0, sh - 0.8) * 5))), width=3, joint="curve")
                f = ease(sh)
                px = sx + (tx - sx) * f
                py = sy + (ty - sy) * f - math.sin(math.pi * f) * 30
                moving = 0 < sh < 1
                d.rounded_rectangle([px, py, px + cw, py + ch], 8, fill=(*(RUBY if moving else (255, 255, 255)), int((90 if moving else 34) * k1)),
                                    outline=(*(RUBY if moving else SILVER), int(220 * k1)), width=2)
                d.text((px + cw / 2, py + ch / 2), key, font=F("head", 32), fill=(*WHITE, int(255 * k1)), anchor="mm")
        ks = seg(u, 1.0) * (1 - seg(u, 2.2))
        if ks > 0:
            tracked(d, self.T["shuffle"], F("body-semi", 30), 540, 1010, (255, 120, 140, int(255 * ks)), 8)

    # ------------------------------------------------ сцени
    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 0:                                        # спершу модель
            card(d, (240, 590, 840, 720), T["slow"], T["slow_v"], seg(u, 0.0), accent=True, tsize=36, ssize=44, sub_col=(255, 150, 165))
            for j, (tt, ss) in enumerate(T["causes"]):
                y = 800 + j * 150
                edge(d, [(540, 720), (540, 760), (150, 760), (150, y + 60), (190, y + 60)], seg(u, 0.3 + 0.15 * j, 0.4), t, n=1)
                card(d, (190, y, 890, y + 120), tt, ss, seg(u, 0.45 + 0.2 * j), tsize=36, ssize=28)
        elif i == 1:                                      # як працює Spark
            self.cluster(d, u, t, seg(u, 0.0))
        elif i == 2:                                      # lakehouse
            ys = [580 + j * 148 for j in range(5)]
            ph = (u - 0.9) % 2.5 / 2.5 * 4 if u > 0.9 else -1
            for j, (tt, ss) in enumerate(T["layers"]):
                hot = 1.0 if 0 <= ph and int(ph) == j else 0.0
                card(d, (210, ys[j], 870, ys[j] + 108), tt, ss, seg(u, 0.1 * j), accent=(j == 4), hot=hot if j < 4 else 0, tsize=36, ssize=26)
                if j < 4:
                    edge(d, [(540, ys[j] + 108), (540, ys[j + 1])], seg(u, 0.2 + 0.1 * j, 0.3), t, n=1, speed=0.9, dot=(255, 120, 140))
                    kk = seg(u, 0.5 + 0.1 * j)
                    lab = "Spark" if j < 3 else "SQL"
                    d.text((566, ys[j] + 108 + 20), lab, font=F("body-semi", 24), fill=(*CHAMPAGNE, int(220 * kk)), anchor="lm")
        elif i == 3:                                      # платформи
            k0 = seg(u, 0.0)
            cx, cy = 540, 930
            for j, name in enumerate(T["plats"]):
                bx, by = (300, 780) if j == 0 else (780, 780) if j == 1 else (300, 1090) if j == 2 else (780, 1090)
                kk = seg(u, 0.25 + 0.15 * j)
                edge(d, [(cx, cy), (bx, by)], kk, t, n=1)
                card(d, (bx - 200, by - 62, bx + 200, by + 62), name, "", kk, tsize=36)
            pulse = 0.8 + 0.2 * math.sin(t * 4)
            if k0 > 0:
                d.ellipse([cx - 92, cy - 92, cx + 92, cy + 92], fill=(*RUBY, int(70 * pulse * k0)), outline=(*RUBY, int(240 * k0)), width=3)
                d.text((cx, cy), T["spark"], font=F("head", 46), fill=(*WHITE, int(255 * k0)), anchor="mm")
        else:                                             # драбина рішення
            level = min(3, int(max(0, u - 0.4) / 0.45)) if u > 0.4 else None
            self.rungs(d, 600, seg(u, 0.0), level, t)
            d.text((540, 1280), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * seg(u, 0.3))), anchor="mm")
            if 2.0 <= u < 2.9:
                pa.relief_sweep(fr, (130, 590, 990, 730), (u - 2.0) / 0.9)

    def end(self, fr, t):
        u = t - T_FIN
        fr.alpha_composite(Image.new("RGBA", (W, H), (*nd.GRAPHITE, int(215 * ease(u / 0.5)))))
        k = ease((u - 0.2) / 0.5)
        nd.comp(fr, self.logo, W / 2 - self.logo.width / 2, 620 + (1 - k) * 30, k)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        k2 = ease((u - 0.45) / 0.5)
        y = 920 + (1 - k2) * 20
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
            level = min(3, int(t / 0.5))
            self.rungs(d, 760, a, level, t, h=108, gap=22)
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


Film.steps = rls.Film.steps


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
    sfx.put(pa.relief(), T0 + 4 * SCENE + 2.0, 0.3, 0.1)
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
        for tt in (0.0, 1.2, 4.6, 8.0, 10.2, 13.0, 15.0, 17.6, 19.9, 22.0, 24.6, 25.6, 28.5):
            Image.fromarray(f.frame(tt)).save(Path(sys.argv[2]) / f"{sys.argv[1]}-{tt:05.1f}.jpg", quality=85)
    else:
        print(render(sys.argv[1], Path(sys.argv[2])))
