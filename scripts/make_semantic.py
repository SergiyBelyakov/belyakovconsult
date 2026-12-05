"""Освітній моушн-ролик «Семантична модель» (04.12.2026), 9:16, 31.2 с, EN і UA.

Стиль креслення з make_data_arch.py і make_rls.py (сітка-блупринт, рамка з мітками, скляні картки), п'ять кроків.
  0.0   хук на кадрі 0: «3 звіти», три різні маржі зі знаками ≠ (якір болю)
  2.4 + 4.8*i  кроки: логіка в кожному звіті, таблиці і зв'язки, міра визначена один раз, режими зберігання, одна модель
               для всіх споживачів (якір полегшення)
  26.4  фінал з брендом (звуковий логотип)
Музика: фірмовий трек make_nightdrive (Midnight Ledger), подовжений як у make_rls.py.

Запуск: python scripts/make_semantic.py <en|uk> <out.mp4> [--stills <папка>]
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_data_arch as da  # noqa: E402
import make_nightdrive as nd  # noqa: E402
import make_rls as rls  # noqa: E402
import premium_anchors as pa  # noqa: E402
from make_data_arch import F, edge, fit, seg  # noqa: E402
from make_nightdrive import CHAMPAGNE, RUBY, SILVER, WHITE, bwrap, tracked  # noqa: E402
from make_rls import card  # noqa: E402

W, H, FPS = 1080, 1920, 30
T0, SCENE, T_FIN, TOTAL = rls.T0, rls.SCENE, rls.T_FIN, rls.TOTAL
TRACK = 4

TEXT = {
    "uk": dict(
        hook=("СЕМАНТИЧНА МОДЕЛЬ", "3 звіти", "Три різні маржі за той самий місяць. Хто правий?"),
        step="КРОК",
        reports=["Звіт фінансів", "Звіт продажів", "Звіт складу"], margins=["31,4%", "29,8%", "33,1%"], same="31,4%",
        scenes=[
            dict(t="Логіка в кожному звіті", s="Кожен рахує маржу по-своєму", p="Швидко зробити звіт", m="Цифри розходяться"),
            dict(t="Таблиці і зв'язки", s="Факти в центрі, виміри навколо", p="Зрозуміло бізнесу", m="Потрібне правильне зерно"),
            dict(t="Міра визначена один раз", s="Формула живе в моделі, не у звіті", p="Усі звіти: 31,4%", m="Зміна формули: одне місце"),
            dict(t="Режим зберігання", s="Де живуть дані, коли ви відкриваєте звіт", p="Обирайте під свіжість", m="Кожен режим має ціну"),
            dict(t="Одна модель, багато споживачів", s="Звіти, Excel, запитання до ШІ", p="Одна версія правди", m="Потрібен власник моделі"),
        ],
        fact="Продажі", fact_sub="таблиця фактів", dims=["Дата", "Товар", "Клієнт", "Магазин"], dim_sub="вимір",
        measure="Маржа %", formula="(Виручка − Собівартість) / Виручка",
        modes=[("Import", "копія в пам'яті", "швидко"), ("DirectQuery", "запит до джерела", "свіжо"), ("Direct Lake", "файли Delta в OneLake", "швидко і свіжо")],
        model="Семантична модель", model_sub="міри · зв'язки · безпека",
        uses=["Звіти", "Excel", "ШІ-асистент", "Інші моделі"],
        note="Умовний приклад",
        end="Перешліть тому, хто щомісяця звіряє цифри між звітами."),
    "en": dict(
        hook=("SEMANTIC MODEL", "3 reports", "Three different margins for the same month. Who is right?"),
        step="STEP",
        reports=["Finance report", "Sales report", "Stock report"], margins=["31.4%", "29.8%", "33.1%"], same="31.4%",
        scenes=[
            dict(t="Logic in every report", s="Each one calculates margin its own way", p="A report is quick to make", m="Numbers drift apart"),
            dict(t="Tables and relationships", s="Facts in the middle, dimensions around", p="Business can read it", m="The grain must be right"),
            dict(t="A measure defined once", s="The formula lives in the model, not the report", p="Every report: 31.4%", m="Change it in one place"),
            dict(t="Storage mode", s="Where the data sits when you open a report", p="Pick it for freshness", m="Every mode has a cost"),
            dict(t="One model, many consumers", s="Reports, Excel, questions to AI", p="One version of the truth", m="The model needs an owner"),
        ],
        fact="Sales", fact_sub="fact table", dims=["Date", "Product", "Customer", "Store"], dim_sub="dimension",
        measure="Margin %", formula="(Revenue − Cost) / Revenue",
        modes=[("Import", "copy in memory", "fast"), ("DirectQuery", "query to the source", "fresh"), ("Direct Lake", "Delta files in OneLake", "fast and fresh")],
        model="Semantic model", model_sub="measures · relationships · security",
        uses=["Reports", "Excel", "AI assistant", "Other models"],
        note="Made-up example",
        end="Send this to whoever reconciles numbers between reports every month."),
}


class Film(rls.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    def three(self, d, y, k, same=0.0, t=0.0):
        """Три звіти з маржею; same: 0 різні цифри, 1 однакові."""
        for j in range(3):
            x0 = 110 + j * 293
            box = (x0, y, x0 + 273, y + 330)
            kj = k if isinstance(k, float) else k[j]
            if kj <= 0:
                continue
            d.rounded_rectangle(box, 16, fill=(255, 255, 255, int(14 * kj)), outline=(*SILVER, int(160 * kj)), width=2)
            d.text((x0 + 136, y + 44), self.T["reports"][j], font=fit("body-semi", 28, self.T["reports"][j], 240), fill=(*SILVER, int(255 * kj)), anchor="mm")
            da.icon(d, "chart", x0 + 136, y + 140, 34, SILVER, kj)
            val = self.T["same"] if same > 0.5 else self.T["margins"][j]
            col = CHAMPAGNE if same > 0.5 else WHITE
            d.text((x0 + 136, y + 262), val, font=F("head", 58), fill=(*col, int(255 * kj)), anchor="mm")
        ka = (1 - same) * (k if isinstance(k, float) else min(k))
        for xa in (110 + 273 + 10, 110 + 293 + 273 + 10):
            if ka > 0.02:
                d.ellipse([xa - 26, y + 262 - 26, xa + 26, y + 262 + 26], fill=(*RUBY, int(230 * ka)))
                d.text((xa, y + 261), "≠", font=F("head", 38), fill=(*WHITE, int(255 * ka)), anchor="mm")
        ks = same * (k if isinstance(k, float) else min(k))
        for xa in (110 + 273 + 10, 110 + 293 + 273 + 10):
            if ks > 0.02:
                d.ellipse([xa - 26, y + 262 - 26, xa + 26, y + 262 + 26], fill=(*CHAMPAGNE, int(220 * ks)))
                d.text((xa, y + 261), "=", font=F("head", 38), fill=(20, 22, 28, int(255 * ks)), anchor="mm")

    def scene(self, fr, d, i, u, t):
        T = self.T
        if i == 0:                                        # логіка в кожному звіті
            srcs = ["ERP", "CRM", "Excel"]
            for j, s in enumerate(srcs):
                x0 = 150 + j * 290
                card(d, (x0, 590, x0 + 220, 680), s, "", seg(u, 0.08 * j), tsize=34)
            self.three(d, 880, [seg(u, 0.4 + 0.15 * j) for j in range(3)], 0.0)
            pairs = [(0, 0), (0, 1), (1, 1), (1, 2), (2, 0), (2, 2), (0, 2)]
            for q, (a, b) in enumerate(pairs):
                p1 = (150 + a * 290 + 110, 680)
                p2 = (110 + b * 293 + 136, 880)
                edge(d, [p1, ((p1[0] + p2[0]) / 2 + (q % 3 - 1) * 30, 780), p2], seg(u, 0.5 + 0.06 * q, 0.4), t,
                     col=(170, 120, 140), n=1, speed=0.8, dot=(255, 160, 170))
            kf = seg(u, 1.4)
            if kf > 0:
                for j in range(3):
                    x0 = 110 + j * 293
                    d.text((x0 + 136, 1240), "ƒ" + str(j + 1), font=F("head", 40), fill=(*RUBY, int(230 * kf)), anchor="mm")
        elif i == 1:                                      # таблиці і зв'язки
            fact = (350, 830, 730, 1060)
            dims = [(110, 600, 410, 720), (670, 600, 970, 720), (110, 1170, 410, 1290), (670, 1170, 970, 1290)]
            for j, b in enumerate(dims):
                card(d, b, T["dims"][j], T["dim_sub"], seg(u, 0.1 * j), tsize=36, ssize=26)
                cx = (b[0] + b[2]) / 2
                p1 = (cx, b[3]) if b[1] < 800 else (cx, b[1])
                p2 = ((fact[0] + 60) if cx < 540 else (fact[2] - 60), fact[1] if b[1] < 800 else fact[3])
                edge(d, [p1, (p1[0], (p1[1] + p2[1]) / 2), (p2[0], (p1[1] + p2[1]) / 2), p2], seg(u, 0.6 + 0.1 * j, 0.4), t, n=1, speed=0.7)
                k1 = seg(u, 1.2 + 0.08 * j)
                if k1 > 0:
                    d.text((p1[0] + 22, p1[1] + (22 if b[1] < 800 else -22)), "1", font=F("head", 28), fill=(*SILVER, int(230 * k1)), anchor="mm")
                    d.text((p2[0] + 26, p2[1] + (-24 if b[1] < 800 else 24)), "∞", font=F("head", 32), fill=(*CHAMPAGNE, int(230 * k1)), anchor="mm")
            card(d, fact, T["fact"], T["fact_sub"], seg(u, 0.35), accent=True, tsize=46, ssize=28)
        elif i == 2:                                      # міра визначена один раз
            k = seg(u, 0.0)
            d.rounded_rectangle([110, 580, 970, 760], 18, fill=(*CHAMPAGNE, int(34 * k)), outline=(*CHAMPAGNE, int(230 * k)), width=3)
            d.text((150, 625), T["measure"], font=F("head", 46), fill=(*WHITE, int(255 * k)), anchor="lm")
            d.text((150, 705), T["formula"], font=fit("body-semi", 34, T["formula"], 780), fill=(*CHAMPAGNE, int(255 * seg(u, 0.3))), anchor="lm")
            for j in range(3):
                x = 110 + j * 293 + 136
                edge(d, [(540, 760), (540, 820), (x, 820), (x, 880)], seg(u, 0.5 + 0.1 * j, 0.4), t, n=2, speed=0.9, dot=CHAMPAGNE)
            same = seg(u, 1.3, 0.3)
            self.three(d, 880, seg(u, 0.4), same)
            if 1.6 <= u < 2.5:
                pa.relief_sweep(fr, (100, 870, 980, 1220), (u - 1.6) / 0.9)
        elif i == 3:                                      # режими зберігання
            for j, (name, how, good) in enumerate(T["modes"]):
                y = 590 + j * 230
                k = seg(u, 0.15 * j)
                if k <= 0:
                    continue
                d.rounded_rectangle([110, y, 970, y + 200], 18, fill=(255, 255, 255, int(12 * k)),
                                    outline=(*(CHAMPAGNE if j == 2 else SILVER), int((220 if j == 2 else 140) * k)), width=3 if j == 2 else 2)
                d.text((150, y + 52), name, font=F("head", 44), fill=(*WHITE, int(255 * k)), anchor="lm")
                d.text((150, y + 108), how, font=fit("body", 32, how, 520), fill=(*SILVER, int(255 * k)), anchor="lm")
                d.text((930, y + 52), good, font=fit("body-semi", 30, good, 300), fill=(*CHAMPAGNE, int(255 * seg(u, 0.6 + 0.15 * j))), anchor="rm")
                pts = [(170, y + 160), (910, y + 160)]
                speed = (0.35, 0.9, 0.7)[j]
                edge(d, pts, seg(u, 0.3 + 0.15 * j, 0.4), t, n=(1, 3, 2)[j], speed=speed, col=(110, 130, 160))
                da.icon(d, "db", 170, y + 160, 14, SILVER, k)
                da.icon(d, "chart", 910, y + 160, 14, CHAMPAGNE if j == 2 else SILVER, k)
        else:                                             # одна модель, багато споживачів
            k = seg(u, 0.0)
            card(d, (240, 620, 840, 790), T["model"], T["model_sub"], k, accent=True, tsize=50, ssize=28)
            for j, name in enumerate(T["uses"]):
                x0 = 110 + j * 220
                b = (x0, 1010, x0 + 200, 1130)
                kind = ("chart", "file", "cube", "db")[j]
                kj = seg(u, 0.5 + 0.12 * j)
                if kj > 0:
                    d.rounded_rectangle(b, 16, fill=(255, 255, 255, int(14 * kj)), outline=(*SILVER, int(160 * kj)), width=2)
                    da.icon(d, kind, x0 + 100, 1048, 18, CHAMPAGNE, kj)
                    d.text((x0 + 100, 1100), name, font=fit("body-semi", 28, name, 180, 18), fill=(*WHITE, int(255 * kj)), anchor="mm")
                edge(d, [(540, 790), (540, 900), (x0 + 100, 900), (x0 + 100, 1010)], seg(u, 0.4 + 0.1 * j, 0.4), t, n=2, speed=0.8, dot=CHAMPAGNE)
            ks = seg(u, 1.6)
            d.text((540, 1215), T["same"], font=F("head", 64), fill=(*CHAMPAGNE, int(255 * ks)), anchor="mm")
            d.text((540, 1272), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * ks)), anchor="mm")
            if 2.0 <= u < 2.9:
                pa.relief_sweep(fr, (100, 600, 980, 1300), (u - 2.0) / 0.9)

    def frame(self, t):
        import numpy as np
        ox, oy = int(150 - (t * 7) % 150), int(150 - (t * 4) % 150)
        fr = self.bg.crop((ox, oy, ox + W, oy + H))
        da.frame_marks(fr)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        if t < 0.8:                                       # якір болю під текстом
            pa.pain_rings(fr, 540, 420, t / 0.8, 1.0)
        if t < T0:                                        # хук: видно з кадру 0
            a = 1 - seg(t, T0 - 0.3, 0.3)
            tracked(d, self.T["hook"][0], F("body-semi", 30), 540, 262, (*RUBY, int(255 * a)), 7)
            fh = fit("head", 200, self.T["hook"][1], 940, 120)
            d.text((540, 310), self.T["hook"][1], font=fh, fill=(*WHITE, int(255 * a)), anchor="ma")
            for q, ln in enumerate(bwrap(self.T["hook"][2], F("body", 44), 920)[:2]):
                d.text((540, 560 + q * 58), ln, font=F("body", 44), fill=(*SILVER, int(255 * a)), anchor="ma")
            self.three(d, 760, a, 0.0)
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
        fr.alpha_composite(lay)
        if t >= T_FIN:
            self.end(fr, t)
        else:
            fr.alpha_composite(self.lock, (72, 116))
        arr = np.asarray(fr.convert("RGB"), np.float32) * self.vig
        arr += self.grain
        return np.clip(arr, 0, 255).astype(np.uint8)


def _init(lang):
    rls._F = Film(lang)


def render(lang, out: Path):
    """Рендер через конвеєр make_rls (той самий звук і кодування), з власним Film і треком."""
    rls.TRACK = TRACK
    rls.Film = Film
    rls._init = _init
    return rls.render(lang, out)


if __name__ == "__main__":
    if len(sys.argv) > 3 and sys.argv[3] == "--stills":
        f = Film(sys.argv[1])
        for tt in (0.0, 1.2, 4.6, 8.0, 10.2, 13.0, 15.0, 17.6, 19.9, 22.0, 24.6, 25.6, 28.5):
            Image.fromarray(f.frame(tt)).save(Path(sys.argv[2]) / f"{sys.argv[1]}-{tt:05.1f}.jpg", quality=85)
    else:
        print(render(sys.argv[1], Path(sys.argv[2])))
