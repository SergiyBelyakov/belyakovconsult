"""Освітній моушн-ролик «Безпека на рівні рядків (RLS)» (04.12.2026), 9:16, 31.2 с, EN і UA.

Стиль креслення з make_data_arch.py (сітка-блупринт, рамка з мітками, скляні картки), п'ять кроків замість драбини.
  0.0   хук на кадрі 0: «1 звіт», троє керівників і таблиця, рядки світяться по черзі (якір болю)
  2.4 + 4.8*i  кроки: копії звіту, одна модель і правило, таблиця доступу, права робочої області, звірка сум
  26.4  фінал з брендом (звуковий логотип)
Музика: фірмовий трек make_nightdrive, подовжений вставкою тактів 12.0..19.2 (межі тактів, 100 уд/хв).

Запуск: python scripts/make_rls.py <en|uk> <out.mp4>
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
        hook=("БЕЗПЕКА НА РІВНІ РЯДКІВ", "1 звіт", "Кожен керівник бачить лише своє. Без копій."),
        step="КРОК",
        users=[("Олена", "Київська"), ("Тарас", "Львівська"), ("Ірина", "Одеська")],
        head=("Регіон", "Сума"),
        rows=[("Київська", 420), ("Львівська", 310), ("Одеська", 270), ("Київська", 150), ("Львівська", 190), ("Одеська", 80)],
        scenes=[
            dict(t="Копія звіту на кожного", s="Найчастіше рішення, яке я бачу", p="Швидко зробити", m="За пів року різні цифри"),
            dict(t="Одна модель і правило", s="Рядки фільтрує модель, а не сторінка", p="Звіт один, рядки свої", m="Правило треба перевіряти"),
            dict(t="Таблиця доступу", s="Динамічний RLS: email → регіон", p="Новий працівник: новий рядок", m="У таблиці має бути власник"),
            dict(t="Права робочої області", s="У Power BI RLS діє лише для глядачів", p="Глядач бачить лише своє", m="Учасник бачить усе"),
            dict(t="Звірте суми", s="Сума ролей = загальний підсумок", p="1 420 = 1 420: ніхто не загубився", m="Новий регіон: 60 не бачить ніхто"),
        ],
        report="Звіт про мережу", copy="Копія", total="Разом",
        who="Хто відкрив звіт", upn="USERPRINCIPALNAME()", access="Таблиця доступу", acc_sub="olena@… → Київська",
        dim="Регіони (вимір)", dim_sub="лишається Київська", fact="Продажі (факти)", fact_sub="лише рядки Київської",
        viewer="Глядач", viewer_sub="Viewer", viewer_end="бачить свої рядки", editors="Редактори", editors_sub="адмін, учасник, співавтор", editors_end="бачать усе",
        roles=["Роль: Київська", "Роль: Львівська", "Роль: Одеська"], sumr="Сума ролей", grand="Загальний підсумок",
        note="Умовний приклад",
        end="Перешліть тому, хто робить копії звітів для кожного керівника."),
    "en": dict(
        hook=("ROW-LEVEL SECURITY", "1 report", "Every manager sees only their own. No copies."),
        step="STEP",
        users=[("Olena", "Kyiv"), ("Taras", "Lviv"), ("Iryna", "Odesa")],
        head=("Region", "Amount"),
        rows=[("Kyiv", 420), ("Lviv", 310), ("Odesa", 270), ("Kyiv", 150), ("Lviv", 190), ("Odesa", 80)],
        scenes=[
            dict(t="A copy for every manager", s="The most common fix I see", p="Quick to make", m="Different numbers in six months"),
            dict(t="One model and a rule", s="The model filters rows, not the page", p="One report, own rows", m="The rule needs testing"),
            dict(t="An access table", s="Dynamic RLS: email → region", p="New hire: one new row", m="The table needs an owner"),
            dict(t="Workspace permissions", s="In Power BI RLS applies to Viewers only", p="A Viewer sees only theirs", m="A Member sees everything"),
            dict(t="Reconcile the totals", s="Sum of roles = grand total", p="1,420 = 1,420: nobody lost", m="New region: 60 seen by nobody"),
        ],
        report="Network report", copy="Copy", total="Total",
        who="Who opened the report", upn="USERPRINCIPALNAME()", access="Access table", acc_sub="olena@… → Kyiv",
        dim="Regions (dimension)", dim_sub="only Kyiv remains", fact="Sales (facts)", fact_sub="only Kyiv rows",
        viewer="Viewer", viewer_sub="read only", viewer_end="sees own rows", editors="Editors", editors_sub="Admin, Member, Contributor", editors_end="see everything",
        roles=["Role: Kyiv", "Role: Lviv", "Role: Odesa"], sumr="Sum of roles", grand="Grand total",
        note="Made-up example",
        end="Send this to whoever makes a copy of the report for every manager."),
}
REG = [0, 1, 2, 0, 1, 2]
VALS = [570, 500, 350]


def num(lang, n):
    s = f"{n:,}"
    return s if lang == "en" else s.replace(",", " ")


def card(d, box, title, sub, k, accent=False, hot=0.0, tsize=40, ssize=30):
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
        d.text(((x0 + x1) / 2, cy + 26), sub, font=fs, fill=(*((255, 150, 165) if accent else SILVER), int(255 * k)), anchor="mm")


def person(d, x, y, s, col, a):
    c = (*col, int(255 * a))
    d.ellipse([x - s, y - s, x + s, y + s], outline=c, width=3)
    d.ellipse([x - s * 0.32, y - s * 0.6, x + s * 0.32, y - s * 0.02], fill=c)
    d.arc([x - s * 0.62, y + s * 0.05, x + s * 0.62, y + s * 1.1], 200, 340, fill=c, width=3)


class Film(da.Film):
    def __init__(self, lang):
        super().__init__(lang)
        self.T = TEXT[lang]

    # ------------------------------------------------ спільні елементи
    def users(self, d, y, active, k):
        for j, (name, reg) in enumerate(self.T["users"]):
            x0 = 110 + j * 293
            box = [x0, y, x0 + 273, y + 100]
            on = active == j
            d.rounded_rectangle(box, 14, fill=(*(RUBY if on else (255, 255, 255)), int((60 if on else 14) * k)),
                                outline=(*(RUBY if on else SILVER), int((255 if on else 150) * k)), width=3 if on else 2)
            person(d, x0 + 46, y + 50, 24, WHITE if on else SILVER, k)
            d.text((x0 + 86, y + 34), name, font=F("head", 34), fill=(*WHITE, int(255 * k)), anchor="lm")
            d.text((x0 + 86, y + 70), reg, font=fit("body", 26, reg, 175), fill=(*SILVER, int(255 * k)), anchor="lm")

    def table(self, d, box, active, k, rowh=74, fsize=36, show=None):
        x0, y0, x1, y1 = box
        d.rounded_rectangle(box, 14, fill=(255, 255, 255, int(10 * k)), outline=(*SILVER, int(90 * k)), width=2)
        d.text((x0 + 34, y0 + 36), self.T["head"][0], font=F("body-semi", 28), fill=(*SILVER, int(230 * k)), anchor="lm")
        d.text((x1 - 34, y0 + 36), self.T["head"][1], font=F("body-semi", 28), fill=(*SILVER, int(230 * k)), anchor="rm")
        for i, (reg, v) in enumerate(self.T["rows"]):
            y = y0 + 72 + i * rowh
            lit = 1.0 if active is None else (1.0 if REG[i] == active else 0.16)
            if show is not None:
                lit = show(i)
            if lit > 0.5 and active is not None:
                d.rounded_rectangle([x0 + 10, y + 4, x1 - 10, y + rowh - 4], 10, fill=(*RUBY, int(40 * k)))
            d.line([x0 + 20, y, x1 - 20, y], fill=(255, 255, 255, int(24 * k)), width=1)
            a = int(255 * k * lit)
            d.text((x0 + 34, y + rowh / 2), reg, font=F("body-semi", fsize), fill=(*WHITE, a), anchor="lm")
            d.text((x1 - 34, y + rowh / 2), str(v), font=F("head", fsize), fill=(*WHITE, a), anchor="rm")

    def steps(self, d, cur, k, t):
        n = 5
        x0, x1, y = 200, 880, 1790
        tracked(d, self.T["step"], F("body-semi", 22), 540, y - 74, (*SILVER, int(170 * k)), 6)
        d.line([x0, y, x1, y], fill=(*SILVER, int(70 * k)), width=2)
        for j in range(n):
            x = x0 + j * (x1 - x0) / (n - 1)
            if cur is not None and j == cur:
                pulse = 0.75 + 0.25 * math.sin(t * 5)
                d.ellipse([x - 30, y - 30, x + 30, y + 30], fill=(*CHAMPAGNE, int(190 * pulse * k)), outline=(*CHAMPAGNE, int(255 * k)), width=2)
                col = (20, 22, 28)
            elif cur is not None and j < cur:
                d.ellipse([x - 24, y - 24, x + 24, y + 24], fill=(*CHAMPAGNE, int(60 * k)), outline=(*CHAMPAGNE, int(170 * k)), width=2)
                col = WHITE
            else:
                d.ellipse([x - 24, y - 24, x + 24, y + 24], fill=(17, 20, 26, int(255 * k)), outline=(*SILVER, int(110 * k)), width=2)
                col = SILVER
            d.text((x, y), str(j + 1), font=F("head", 28), fill=(*col, int(240 * k)), anchor="mm")

    # ------------------------------------------------ сцени
    def scene(self, fr, d, i, u, t):
        T = self.T
        lang = self.lang
        if i == 0:                                        # копії звіту
            card(d, (300, 590, 780, 700), T["report"], "", seg(u, 0.0), accent=False, tsize=42)
            tots = [1420, 1395, 1431]
            for j in range(3):
                x0 = 110 + j * 293
                box = (x0, 880, x0 + 273, 1240)
                k = seg(u, 0.35 + 0.15 * j)
                edge(d, [(540, 700), (540, 790), (x0 + 136, 790), (x0 + 136, 880)], seg(u, 0.25 + 0.1 * j, 0.4), t, n=1)
                if k <= 0:
                    continue
                dy = (1 - k) * 14
                d.rounded_rectangle([box[0], box[1] + dy, box[2], box[3] + dy], 16, fill=(255, 255, 255, int(14 * k)),
                                    outline=(*SILVER, int(160 * k)), width=2)
                d.text((x0 + 136, 930 + dy), f"{T['copy']} {j + 1}", font=F("head", 34), fill=(*WHITE, int(255 * k)), anchor="mm")
                da.icon(d, "chart", x0 + 136, 1030 + dy, 34, SILVER, k)
                kt = seg(u, 1.4 + 0.15 * j)
                d.text((x0 + 136, 1135 + dy), T["total"], font=F("body", 26), fill=(*SILVER, int(230 * kt)), anchor="mm")
                d.text((x0 + 136, 1185 + dy), num(lang, tots[j]), font=F("head", 40), fill=(*WHITE, int(255 * kt)), anchor="mm")
            kk = seg(u, 1.9)
            for xa in (110 + 273 + 10, 110 + 293 + 273 + 10):
                if kk > 0:
                    d.ellipse([xa - 24, 1185 - 24, xa + 24, 1185 + 24], fill=(*RUBY, int(230 * kk)))
                    d.text((xa, 1184), "≠", font=F("head", 36), fill=(*WHITE, int(255 * kk)), anchor="mm")
        elif i == 1:                                      # одна модель і правило
            active = None if u < 0.9 else int((u - 0.9) / 1.2) % 3
            k = seg(u, 0.0)
            self.users(d, 590, active, k)
            self.table(d, (110, 730, 970, 730 + 72 + 6 * 74 + 10), active, seg(u, 0.25))
        elif i == 2:                                      # таблиця доступу
            boxes = [(190, 580, 890, 700), (190, 760, 890, 880), (190, 940, 890, 1060), (190, 1120, 890, 1240)]
            labels = [(T["who"], T["upn"]), (T["access"], T["acc_sub"]), (T["dim"], T["dim_sub"]), (T["fact"], T["fact_sub"])]
            for j, (b, (tt, ss)) in enumerate(zip(boxes, labels)):
                hot = 0.0
                ph = (u - 0.9) % 2.4 / 2.4 * 4 if u > 0.9 else -1
                if 0 <= ph and int(ph) == j:
                    hot = 1.0
                card(d, b, tt, ss, seg(u, 0.12 * j), accent=(j == 3), hot=hot if j < 3 else 0, tsize=38, ssize=28)
                if j < 3:
                    edge(d, [(540, b[3]), (540, boxes[j + 1][1])], seg(u, 0.25 + 0.12 * j, 0.3), t, n=1, speed=0.9, dot=(255, 120, 140))
        elif i == 3:                                      # права робочої області
            for j, (tt, ss, ee, act) in enumerate(((T["viewer"], T["viewer_sub"], T["viewer_end"], 0), (T["editors"], T["editors_sub"], T["editors_end"], None))):
                x0 = 110 + j * 440
                k = seg(u, 0.15 * j)
                if k <= 0:
                    continue
                d.rounded_rectangle([x0, 580, x0 + 420, 1290], 18, fill=(255, 255, 255, int(12 * k)),
                                    outline=(*(RUBY if j == 1 else SILVER), int((230 if j == 1 else 140) * k)), width=3 if j == 1 else 2)
                person(d, x0 + 60, 650, 28, WHITE, k)
                d.text((x0 + 104, 632), tt, font=fit("head", 34, tt, 300, 22), fill=(*WHITE, int(255 * k)), anchor="lm")
                d.text((x0 + 104, 674), ss, font=fit("body", 28, ss, 296, 18), fill=(*((255, 150, 165) if j == 1 else SILVER), int(255 * k)), anchor="lm")
                kt = seg(u, 0.5 + 0.2 * j)
                for r, (reg, v) in enumerate(T["rows"]):
                    y = 730 + r * 80
                    lit = 1.0 if act is None else (1.0 if REG[r] == act else 0.14)
                    if lit > 0.5:
                        d.rounded_rectangle([x0 + 20, y, x0 + 400, y + 66], 10, fill=(*(RUBY if j == 1 else (255, 255, 255)), int((40 if j == 1 else 22) * kt)))
                    d.text((x0 + 44, y + 33), reg, font=F("body-semi", 32), fill=(*WHITE, int(255 * kt * lit)), anchor="lm")
                    d.text((x0 + 376, y + 33), str(v), font=F("head", 32), fill=(*WHITE, int(255 * kt * lit)), anchor="rm")
                ke = seg(u, 1.0 + 0.2 * j)
                d.text((x0 + 210, 1250), ee, font=F("head", 32), fill=(*((255, 120, 140) if j == 1 else CHAMPAGNE), int(255 * ke)), anchor="mm")
        else:                                             # звірка сум
            sc = 0.30
            bx = 470
            for j in range(3):
                y = 600 + j * 110
                k = seg(u, 0.1 + 0.2 * j)
                d.text((110, y + 30), T["roles"][j], font=fit("body-semi", 32, T["roles"][j], 340), fill=(*SILVER, int(255 * seg(u, 0.05 * j))), anchor="lm")
                w = VALS[j] * sc * k
                if w > 2:
                    d.rounded_rectangle([bx, y + 4, bx + w, y + 56], 8, fill=(255, 255, 255, 46), outline=(*SILVER, 160), width=2)
                    d.text((bx + w + 16, y + 30), num(lang, VALS[j]), font=F("head", 32), fill=(*WHITE, int(255 * k)), anchor="lm")
            ks = seg(u, 1.0, 0.5)
            y = 960
            d.line([110, y - 22, 970, y - 22], fill=(255, 255, 255, int(40 * ks)), width=1)
            d.text((110, y + 30), T["sumr"], font=F("body-semi", 34), fill=(*WHITE, int(255 * ks)), anchor="lm")
            xs = bx
            sw = sum(VALS) * sc
            for j in range(3):
                w = VALS[j] * sc * ks
                d.rounded_rectangle([xs, y + 4, xs + max(w - 4, 1), y + 56], 6, fill=(255, 255, 255, int((90 - 20 * j) * ks)))
                xs += w
            d.text((bx + sw + 16, y + 30), num(lang, sum(VALS)), font=F("head", 34), fill=(*WHITE, int(255 * ks)), anchor="lm")
            kg = seg(u, 1.4)
            y2 = 1080
            leak = seg(u, 2.7, 0.4)
            d.text((110, y2 + 30), T["grand"], font=fit("body-semi", 34, T["grand"], 340), fill=(*WHITE, int(255 * kg)), anchor="lm")
            d.rounded_rectangle([bx, y2 + 4, bx + sw * kg, y2 + 56], 6, fill=(255, 255, 255, int(30 * kg)), outline=(*WHITE, int(200 * kg)), width=2)
            nw = max(60 * sc, 28) * leak
            if nw > 1:
                d.rounded_rectangle([bx + sw + 4, y2 + 4, bx + sw + 4 + nw, y2 + 56], 6, fill=(*RUBY, 150), outline=(*RUBY, 255), width=2)
            val = sum(VALS) + (60 if leak > 0.5 else 0)
            d.text((bx + sw + nw + 20, y2 + 30), num(lang, val), font=F("head", 34),
                   fill=(*((255, 150, 165) if leak > 0.5 else WHITE), int(255 * kg)), anchor="lm")
            d.text((540, 1250), T["note"], font=F("body", 26), fill=(*SILVER, int(180 * kg)), anchor="mm")
            if 2.0 <= u < 2.9:
                pa.relief_sweep(fr, (100, 940, 980, 1150), (u - 2.0) / 0.9)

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
            tracked(d, self.T["hook"][0] + " (RLS)", F("body-semi", 30), 540, 262, (*RUBY, int(255 * a)), 7)
            fh = fit("head", 200, self.T["hook"][1], 940, 120)
            d.text((540, 310), self.T["hook"][1], font=fh, fill=(*WHITE, int(255 * a)), anchor="ma")
            for q, ln in enumerate(bwrap(self.T["hook"][2], F("body", 44), 920)[:2]):
                d.text((540, 560 + q * 58), ln, font=F("body", 44), fill=(*SILVER, int(255 * a)), anchor="ma")
            active = int(t / 0.8) % 3
            self.users(d, 720, active, a)
            self.table(d, (110, 860, 970, 860 + 72 + 6 * 74 + 10), active, a)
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
