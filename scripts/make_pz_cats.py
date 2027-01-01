"""Фан-ролик «Коти-дослідники беруться за Prozorro» (01.01.2027, на прохання власника): 18 с, 9:16, UA і EN.

До демо «Закупівлі області: графи і дашборд» (/cases/procurement-graph/). Усі числа з prozorro-demo/analysis
(знімок 30.12.2026, закупівлі 2025 року замовників Вінницької області), див. claude/prozorro-demo.md.

  0.0   хук на кадрі 0: «46%» конкурентних торгів з одним учасником, кіт-детектив з лупою (якір болю)
  2.6   «Справою займаються коти-дослідники»: троє котів у кепці детектива, окулярах і з лупою
  4.8   доказ №1: медіана зниження ціни за кількістю учасників (0,9 / 7,6 / 12,6 / 17,4 / 20,4 / 22,4%),
        штамп «+1 учасник ≈ −4 в.п. ціни» (OLS з фіксованими ефектами, +4,0 в.п. на учасника)
  9.2   доказ №2: скупчення договорів просто під порогом 100 тис. грн (×3,2 від очікуваного), гістограма
        позначена як схема
  13.2  капібара-аналітик: «Сигнал не доказ. Але питання варте перевірки» (якір полегшення)
  15.6  фінал: логотип, адреса демо, фраза бренду, звуковий логотип

Персонажі намальовані кодом (оригінальний мультяшний стиль, з make_fun.py), не піксель-арт.
Запуск: python scripts/make_pz_cats.py <папка> [uk en]  → pz-research-cats-<мова>.mp4 і -cover.jpg
"""
from __future__ import annotations

import math
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brand  # noqa: E402
import make_fun  # noqa: E402
import premium_anchors as anchors  # noqa: E402
from make_fun import (  # noqa: E402
    CATS, FPS, INK, RUBY, SILVER, SR, WHITE, Mix, _t, back, clamp, crash, draw_capybara, draw_cat, ease, env, epiano,
    fit_size, groove, hat, kick, melody, midi, put, sfx_boing, sfx_ding, sfx_pop, sfx_whoosh, sprite, sq, text_block,
    tri, xform)

W, H = 1080, 1920
TOTAL = 18.0
T_TEAM, T_C1, T_STAMP1, T_C2, T_CAPY, T_FIN = 2.6, 4.8, 7.7, 9.2, 13.2, 15.6
GOLD = (255, 206, 150)
TWEED, TWEED_D, TWEED_L = (150, 112, 74), (112, 80, 50), (186, 150, 108)
BG_TOP, BG_BOT = (12, 14, 22), (26, 18, 30)
GROUND = 1700
CS = 0.86                                          # масштаб котів
DISC = [0.9, 7.6, 12.6, 17.4, 20.4, 22.4]          # медіана зниження ціни, %, за кількістю учасників 1..6+

TEXT = {
    "uk": {
        "chip": "PROZORRO · ВІННИЧЧИНА · 2025",
        "hook": ["КОНКУРЕНТНИХ ТОРГІВ", "З ОДНИМ УЧАСНИКОМ"],
        "team": ["СПРАВОЮ ЗАЙМАЮТЬСЯ", "КОТИ-ДОСЛІДНИКИ"],
        "c1chip": "ДОКАЗ №1",
        "c1": ["БІЛЬШЕ УЧАСНИКІВ:", "ДЕШЕВШЕ"],
        "c1axis": "учасників на торгах",
        "c1note": "зниження ціни, медіана",
        "stamp1": "+1 УЧАСНИК ≈ −4 В.П. ЦІНИ",
        "c2chip": "ДОКАЗ №2",
        "c2": ["ПРОСТО ПІД ПОРОГОМ", "×3,2 ДОГОВОРІВ"],
        "c2line": "ПОРІГ 100 ТИС. ГРН",
        "c2note": "схема; ×3,2 від очікуваної кількості",
        "bubble": ["СИГНАЛ НЕ ДОКАЗ.", "АЛЕ ПИТАННЯ", "ВАРТЕ ПЕРЕВІРКИ."],
        "fin": ["ПЕРЕВІРТЕ", "СВОЮ ОБЛАСТЬ"],
        "url": "belyakovconsult.com/cases/procurement-graph",
        "data": "Знеособлені відкриті дані Prozorro",
        "dec": ",",
    },
    "en": {
        "chip": "PROZORRO · VINNYTSIA REGION · 2025",
        "hook": ["OF COMPETITIVE TENDERS", "HAD ONE BIDDER"],
        "team": ["ON THE CASE:", "RESEARCH CATS"],
        "c1chip": "CLUE #1",
        "c1": ["MORE BIDDERS:", "LOWER PRICES"],
        "c1axis": "bidders per tender",
        "c1note": "price reduction, median",
        "stamp1": "+1 BIDDER ≈ −4 PP PRICE",
        "c2chip": "CLUE #2",
        "c2": ["JUST BELOW THE LIMIT", "×3.2 CONTRACTS"],
        "c2line": "LIMIT UAH 100K",
        "c2note": "schematic; ×3.2 the expected count",
        "bubble": ["A SIGNAL IS NOT PROOF.", "BUT IT IS WORTH", "A QUESTION."],
        "fin": ["CHECK", "YOUR REGION"],
        "url": "belyakovconsult.com/en/cases/procurement-graph",
        "data": "Anonymised open Prozorro data",
        "dec": ".",
    },
}


# ---------------------------------------------------------------- реквізит
def draw_deerstalker():
    """Кепка детектива в клітинку з двома козирками й вушками, зав'язаними зверху. 300×200, основа внизу."""
    def fn(d, S, k):
        d.chord(S(40, 30, 260, 250), 180, 360, fill=TWEED)
        d.polygon(S(20, 140, 70, 118, 60, 160), fill=TWEED_D)            # задній козирок
        d.polygon(S(280, 140, 230, 118, 240, 160), fill=TWEED_D)         # передній козирок
        for x in range(60, 250, 26):
            d.line(S(x, 40 + abs(x - 150) * 0.6, x, 140), fill=TWEED_L, width=3 * k)
        for y in (70, 100, 125):
            d.line(S(54, y, 246, y), fill=TWEED_D, width=3 * k)
        d.rounded_rectangle(S(40, 128, 260, 150), radius=8 * k, fill=TWEED_D)
        d.line(S(150, 32, 132, 12), fill=TWEED_D, width=5 * k)            # бантик
        d.line(S(150, 32, 168, 12), fill=TWEED_D, width=5 * k)
        d.ellipse(S(142, 24, 158, 40), fill=TWEED_D)
    return sprite(300, 170, fn)


def draw_goggles():
    """Лабораторні окуляри на лоб: ремінець і дві круглі лінзи з відблиском. 340×120."""
    def fn(d, S, k):
        d.rounded_rectangle(S(0, 44, 340, 72), radius=12 * k, fill=(60, 64, 76))
        for cx in (110, 230):
            d.ellipse(S(cx - 56, 6, cx + 56, 114), fill=(70, 74, 86))
            d.ellipse(S(cx - 44, 18, cx + 44, 102), fill=(150, 210, 240))
            d.chord(S(cx - 40, 22, cx + 30, 80), 200, 320, fill=(225, 245, 255))
        d.rounded_rectangle(S(150, 46, 190, 70), radius=8 * k, fill=(60, 64, 76))
    return sprite(340, 120, fn)


def draw_beret():
    def fn(d, S, k):
        d.ellipse(S(10, 30, 250, 130), fill=RUBY)
        d.ellipse(S(40, 40, 160, 90), fill=(255, 60, 90))
        d.line(S(130, 34, 136, 8), fill=(168, 0, 30), width=8 * k)
    return sprite(260, 140, fn)


LENS_R = 120


def draw_magnifier():
    """Лупа: лінза радіуса LENS_R з центром (150, 150), ручка вниз праворуч. 420×420."""
    def fn(d, S, k):
        d.line(S(240, 240, 380, 380), fill=(110, 70, 40), width=40 * k)
        d.line(S(236, 236, 270, 270), fill=GOLD, width=44 * k)
        d.ellipse(S(150 - LENS_R - 16, 150 - LENS_R - 16, 150 + LENS_R + 16, 150 + LENS_R + 16), outline=SILVER, width=20 * k)
        d.ellipse(S(150 - LENS_R, 150 - LENS_R, 150 + LENS_R, 150 + LENS_R), fill=(190, 220, 255, 40))
        d.arc(S(70, 70, 210, 210), 190, 250, fill=(255, 255, 255, 200), width=12 * k)
    return sprite(420, 420, fn)


def chip(text, size, fill=(40, 44, 56), fg=WHITE):
    f = brand.font("head-semi", size)
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    w = int(probe.textlength(text, font=f)) + size * 2
    h = int(size * 2.0)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=h // 2, fill=fill, outline=RUBY, width=3)
    d.text((size, (h - size * 1.25) / 2), text, font=f, fill=fg)
    return img


def small(text, size, color=(190, 196, 208), kind="body"):
    f = brand.font(kind, size)
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    w = int(probe.textlength(text, font=f)) + 8
    img = Image.new("RGBA", (w, int(size * 1.4)), (0, 0, 0, 0))
    ImageDraw.Draw(img).text((4, 0), text, font=f, fill=color)
    return img


def bubble(lines, size):
    tb = text_block(lines, size, [INK, INK, RUBY], stroke=0)
    pad = 44
    w, h = tb.width + pad * 2, tb.height + pad * 2
    img = Image.new("RGBA", (w, h + 60), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([4, 4, w - 4, h - 4], radius=46, fill=WHITE, outline=INK, width=6)
    d.polygon([(w * 0.70, h - 8), (w * 0.82, h + 54), (w * 0.86, h - 8)], fill=WHITE, outline=INK)
    d.line([(w * 0.70 + 4, h - 6), (w * 0.86 - 4, h - 6)], fill=WHITE, width=8)
    img.alpha_composite(tb, (pad, pad))
    return img


# ---------------------------------------------------------------- ролик
class PzCats:
    def __init__(self, lang):
        self.L = TEXT[lang]
        self.lang = lang
        rng = np.random.default_rng(30)
        bg = Image.new("RGB", (W, H))
        g = np.linspace(0, 1, H)[:, None, None]
        arr = (np.array(BG_TOP) * (1 - g) + np.array(BG_BOT) * g) * np.ones((1, W, 1))
        bg = Image.fromarray(arr.astype(np.uint8), "RGB")
        # зоряний граф закупівель на тлі: скупчення вузлів і тонкі нитки
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        centers = [(220, 520), (840, 420), (560, 900), (180, 1250), (900, 1180), (520, 1500)]
        nodes = []
        for ci, (cx, cy) in enumerate(centers):
            for _ in range(26):
                r = abs(rng.normal(0, 95))
                a = rng.uniform(0, 2 * math.pi)
                nodes.append((cx + r * math.cos(a), cy + r * math.sin(a), ci))
        for i, (x, y, c) in enumerate(nodes):
            for j in rng.choice(len(nodes), 2, replace=False):
                x2, y2, c2 = nodes[j]
                if c2 == c or rng.uniform() < 0.08:
                    d.line([x, y, x2, y2], fill=(*((RUBY if c % 2 else GOLD)), 38), width=2)
        for x, y, c in nodes:
            s = rng.uniform(2, 6)
            col = RUBY if c % 2 else GOLD
            d.ellipse([x - s, y - s, x + s, y + s], fill=(*col, 150))
        for _ in range(260):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            s = rng.uniform(0.6, 1.8)
            d.ellipse([x - s, y - s, x + s, y + s], fill=(230, 232, 240, int(rng.uniform(60, 170))))
        glow = lay.filter(ImageFilter.GaussianBlur(5))
        bg = bg.convert("RGBA")
        bg.alpha_composite(glow)
        bg.alpha_composite(lay)
        dd = ImageDraw.Draw(bg)
        dd.rectangle([0, GROUND, W, H], fill=(20, 22, 30))
        dd.line([0, GROUND, W, GROUND], fill=RUBY, width=4)
        self.bg = bg

        self.cats = [xform(draw_cat(CATS[i][0], CATS[i][1], "calm"), CS) for i in range(3)]
        self.cat_sus = xform(draw_cat(CATS[2][0], CATS[2][1], "charge"), CS)
        self.hat = xform(draw_deerstalker(), CS)
        self.gog = xform(draw_goggles(), CS)
        self.beret = xform(draw_beret(), CS)
        self.mag = draw_magnifier()
        self.capy = xform(draw_capybara(), 0.74)

        L = self.L
        self.chip = chip(L["chip"], 34)
        self.big = text_block(["46%"], 330, [RUBY], stroke=12)
        self.hook = text_block(L["hook"], fit_size(L["hook"], W - 120, 74), [WHITE, WHITE], stroke=7)
        self.team = text_block(L["team"], fit_size(L["team"], W - 120, 96), [WHITE, RUBY], stroke=8)
        self.c1chip, self.c2chip = chip(L["c1chip"], 38, fill=RUBY), chip(L["c2chip"], 38, fill=RUBY)
        self.c1 = text_block(L["c1"], fit_size(L["c1"], W - 120, 96), [WHITE, RUBY], stroke=8)
        self.c2 = text_block(L["c2"], fit_size(L["c2"], W - 120, 90), [WHITE, RUBY], stroke=8)
        self.c1axis, self.c1note = small(L["c1axis"], 34), small(L["c1note"], 34)
        self.c2note = small(L["c2note"], 32)
        self.c2line = small(L["c2line"], 36, GOLD, "head-semi")
        self.stamp1 = make_fun.stamp(L["stamp1"], fit_size([L["stamp1"]], W - 200, 56))
        self.bub = bubble(L["bubble"], fit_size(L["bubble"], 700, 66))
        self.fin = text_block(L["fin"], fit_size(L["fin"], W - 120, 120), [WHITE, RUBY], stroke=9)
        self.url = small(L["url"], fit_size([L["url"]], W - 140, 40, "body-semi"), WHITE, "body-semi")
        self.data = small(L["data"], 30)
        self.tag = small(anchors.TAGLINE[self.lang], fit_size([anchors.TAGLINE[self.lang]], W - 160, 40, "head-semi"),
                         GOLD, "head-semi")
        self.lock = brand.lockup(84)
        vals = [(f"{v:.1f}".replace(".", L["dec"])) for v in DISC]
        self.barlab = [small(f"−{v}%", 38, WHITE, "head-semi") for v in vals]
        self.xlab = [small(s, 40, (210, 214, 224), "head-semi") for s in ("1", "2", "3", "4", "5", "6+")]
        # схема гістограми біля порогу: плавний спад і сплеск у кошику просто під порогом
        xs = np.arange(20)
        self.hist = [0.34 * math.exp(-i / 14) + 0.05 for i in xs]
        self.hist[9] = self.hist[9] * 3.2
        self.hist[10] = self.hist[10] * 0.45
        self.qm = text_block(["?"], 110, [GOLD], stroke=7)

    # ---- персонажі
    def cat_with_props(self, f, i, cx, base, t, sus=False, mag=False, mag_rot=-20):
        cat = self.cat_sus if sus else self.cats[i]
        bob = 8 * math.sin(t * 2 * math.pi * 1.0 + i * 1.7)
        top = base - cat.height + bob
        put(f, cat, cx, top + cat.height / 2)
        k = cat.width / 380
        if i == 0:
            put(f, xform(self.hat, 1.0, 6), cx, top + 40 * k)
        elif i == 1:
            put(f, self.gog, cx, top + 112 * k)
        else:
            put(f, xform(self.beret, 1.0, -14), cx + 20 * k, top + 64 * k)
        if mag:
            m = xform(self.mag, CS * 1.05, mag_rot)
            put(f, m, cx + 235 * k, top + 360 * k)

    def lens(self, f, cx, cy, r, zoom=1.45):
        """Справжнє збільшення під лінзою (для хука): вирізати коло, збільшити і вклеїти."""
        box = (int(cx - r / zoom), int(cy - r / zoom), int(cx + r / zoom), int(cy + r / zoom))
        crop = f.crop(box).resize((int(2 * r), int(2 * r)), Image.BICUBIC)
        mask = Image.new("L", crop.size, 0)
        ImageDraw.Draw(mask).ellipse([0, 0, crop.width - 1, crop.height - 1], fill=255)
        f.paste(crop, (int(cx - r), int(cy - r)), mask)
        d = ImageDraw.Draw(f)
        d.ellipse([cx - r - 14, cy - r - 14, cx + r + 14, cy + r + 14], outline=SILVER, width=18)
        d.arc([cx - r * 0.7, cy - r * 0.7, cx + r * 0.3, cy + r * 0.3], 190, 250, fill=(255, 255, 255), width=10)
        d.line([cx + r * 0.78, cy + r * 0.78, cx + r * 1.75, cy + r * 1.75], fill=(110, 70, 40), width=40)
        d.line([cx + r * 0.75, cy + r * 0.75, cx + r * 0.98, cy + r * 0.98], fill=GOLD, width=44)

    # ---- сцени
    def scene_hook(self, f, t):
        put(f, self.chip, W / 2, 250)
        pop = 1 + 0.03 * math.sin(t * 7)
        put(f, xform(self.big, pop), W / 2, 620)
        put(f, self.hook, W / 2, 900)
        # кіт-детектив з лупою придивляється до числа (лупа не закриває число: хук видно весь)
        self.cat_with_props(f, 0, W * 0.40, GROUND + 30, t, mag=True, mag_rot=-10 + 6 * math.sin(t * 3))

    def scene_team(self, f, t):
        u = t - T_TEAM
        put(f, xform(self.team, 0.6 + 0.4 * back(clamp(u / 0.35))), W / 2, 420)
        for i, (x0, x1, dl) in enumerate(((-300, W * 0.2, 0.0), (W + 300, W * 0.8, 0.25), (W * 0.5, W * 0.5, 0.5))):
            p = ease(clamp((u - dl) / 0.5))
            if i < 2:
                x, base = x0 + (x1 - x0) * p, GROUND + 30
            else:
                x, base = x1, GROUND + 30 + (1 - p) * 500
            self.cat_with_props(f, i, x, base - (40 if i == 2 else 0), t, mag=(i == 0))

    def scene_clue1(self, f, t):
        u = t - T_C1
        put(f, self.c1chip, W / 2, 230)
        put(f, xform(self.c1, 0.7 + 0.3 * back(clamp(u / 0.3))), W / 2, 380)
        x0, x1, yb, ytop = 110, W - 90, 1170, 620
        bw = (x1 - x0) / 6
        d = ImageDraw.Draw(f)
        d.line([x0 - 10, yb, x1, yb], fill=(120, 126, 140), width=4)
        mx = max(DISC)
        walker = x0
        for i, v in enumerate(DISC):
            p = back(clamp((u - 0.35 - i * 0.32) / 0.4), 1.2)
            if p <= 0:
                continue
            h = (yb - ytop) * v / mx * p
            bx = x0 + i * bw + bw * 0.14
            col = RUBY if i == 0 else (200 - i * 12, 206 - i * 10, 220)
            d.rounded_rectangle([bx, yb - max(h, 8), bx + bw * 0.72, yb], radius=14, fill=col)
            if p > 0.6:
                put(f, self.barlab[i], bx + bw * 0.36, yb - max(h, 8) - 34, clamp((p - 0.6) / 0.3))
            walker = bx + bw * 0.36
        for i, lab in enumerate(self.xlab):
            put(f, lab, x0 + i * bw + bw * 0.5, yb + 40)
        put(f, self.c1axis, W / 2, yb + 92)
        put(f, self.c1note, W / 2, yb + 138)
        # рудий кіт в окулярах іде вздовж стовпчиків
        self.cat_with_props(f, 1, clamp(walker, 200, W - 200), GROUND + 30, t)
        if t >= T_STAMP1:
            s = back(clamp((t - T_STAMP1) / 0.25), 2.4)
            put(f, xform(self.stamp1, max(0.05, 1.6 - 0.6 * s), -6), W / 2, 1000, clamp((t - T_STAMP1) / 0.1))

    def scene_clue2(self, f, t):
        u = t - T_C2
        put(f, self.c2chip, W / 2, 230)
        put(f, xform(self.c2, 0.7 + 0.3 * back(clamp(u / 0.3))), W / 2, 380)
        x0, x1, yb, ytop = 90, W - 90, 1190, 620
        n = len(self.hist)
        bw = (x1 - x0) / n
        d = ImageDraw.Draw(f)
        mx = max(self.hist)
        grow = ease(clamp((u - 0.3) / 0.9))
        for i, v in enumerate(self.hist):
            h = (yb - ytop) * v / mx * (grow if i != 9 else ease(clamp((u - 1.1) / 0.5)))
            col = RUBY if i == 9 else (110, 118, 136)
            d.rectangle([x0 + i * bw + 3, yb - h, x0 + (i + 1) * bw - 3, yb], fill=col)
        lx = x0 + 10 * bw
        for yy in range(ytop - 40, yb, 28):
            d.line([lx, yy, lx, yy + 16], fill=GOLD, width=5)
        put(f, self.c2line, lx + 10 + self.c2line.width / 2, ytop - 70)
        d.line([x0, yb, x1, yb], fill=(120, 126, 140), width=4)
        put(f, self.c2note, W / 2, yb + 60)
        # сірий кіт підозріло придивляється до сплеску, над ним знаки питання
        sus = u > 1.6
        self.cat_with_props(f, 2, lx - 40, GROUND + 30, t, sus=sus, mag=True, mag_rot=-50)
        for k, dl in enumerate((1.7, 2.0, 2.3)):
            a = clamp((u - dl) / 0.2)
            if a > 0:
                put(f, xform(self.qm, 0.6 + 0.4 * back(clamp((u - dl) / 0.3))), lx - 340 + k * 70,
                    GROUND - 330 + k * 60 - 20 * math.sin(t * 5 + k), a)

    def scene_capy(self, f, t):
        u = t - T_CAPY
        p = ease(clamp(u / 0.5))
        cs = self.capy
        put(f, cs, W * 0.66 + (1 - p) * 700, GROUND + 60 - cs.height / 2 + 6 * math.sin(t * 2))
        self.cat_with_props(f, 0, W * 0.16, GROUND + 30, t)
        a = clamp((u - 0.45) / 0.2)
        if a > 0:
            put(f, xform(self.bub, 0.7 + 0.3 * back(clamp((u - 0.45) / 0.3))), W / 2 - 40, 560, a)

    def scene_fin(self, f, t):
        u = t - T_FIN
        put(f, xform(self.fin, 0.7 + 0.3 * back(clamp(u / 0.3))), W / 2, 420)
        a = clamp((u - 0.3) / 0.3)
        put(f, self.lock, W / 2, 690, a)
        put(f, self.url, W / 2, 830, a)
        put(f, self.data, W / 2, 890, a)
        put(f, self.tag, W / 2, 1000, clamp((u - 0.6) / 0.3))
        for i, x in enumerate((W * 0.2, W * 0.5, W * 0.8)):
            j = -abs(math.sin(u * 4.4 + i * 1.1)) * 90
            self.cat_with_props(f, i, x, GROUND + 30 + j, t)

    def frame(self, t):
        f = self.bg.copy()
        if t < T_TEAM:
            anchors.pain_rings(f, W / 2, 620, 0.35 + 0.65 * clamp(t / 1.2) if t < 1.2 else 1.0, 1.0)   # кільця позаду числа
            self.scene_hook(f, t)
        elif t < T_C1:
            self.scene_team(f, t)
        elif t < T_C2:
            self.scene_clue1(f, t)
        elif t < T_CAPY:
            self.scene_clue2(f, t)
        elif t < T_FIN:
            self.scene_capy(f, t)
            u = (t - T_CAPY - 0.6) / 1.0
            anchors.relief_sweep(f, (W / 2 - 40 - self.bub.width / 2, 560 - self.bub.height / 2,
                                     W / 2 - 40 + self.bub.width / 2, 560 + self.bub.height / 2 - 60), u)
        else:
            self.scene_fin(f, t)
        # короткий спалах на зміні сцен (крім кадру 0)
        for tc in (T_TEAM, T_C1, T_C2, T_CAPY, T_FIN):
            if tc <= t < tc + 0.12:
                f = Image.blend(f, Image.new("RGBA", (W, H), (255, 255, 255, 255)), 0.35 * (1 - (t - tc) / 0.12))
        if t > TOTAL - 0.4:
            f = Image.blend(f, Image.new("RGBA", (W, H), (0, 0, 0, 255)), clamp((t - (TOTAL - 0.4)) / 0.4) * 0.6)
        return f.convert("RGB")


# ---------------------------------------------------------------- звук
make_fun.CH.setdefault("Dm", (38, [62, 65, 69, 74]))
make_fun.CH.setdefault("E", (40, [59, 64, 68, 71]))


def pizz(f0, dur=0.22):
    t = _t(int(SR * dur))
    return (np.sin(2 * np.pi * f0 * t) + 0.4 * np.sin(4 * np.pi * f0 * t)) * np.exp(-t * 16) * env(len(t), 0.002, 0.03)


def soundtrack(path: Path):
    beat = 0.5
    m = Mix(TOTAL)
    # хук: крадькома, піцикато баса в ля мінорі
    walk = [45, 48, 52, 53, 52, 48, 45, 44]
    for i in range(int(T_TEAM / (beat / 2))):
        m.put(pizz(midi(walk[i % len(walk)])), i * beat / 2, 0.55)
        m.put(hat(300 + i), i * beat / 2, 0.08)
    # команда і докази: детективний груві
    m.put(crash(1), T_TEAM, 0.22)
    groove(m, T_TEAM, T_CAPY, ["Am", "F", "Dm", "E"], beat, arp=True, seed=40)
    theme = [(69, 1), (72, 1), (76, 2), (75, 1), (76, 1), (72, 2), (69, 2), (0, 2), (71, 1), (72, 1), (74, 2), (71, 2), (68, 2), (0, 2)]
    melody(m, T_C1, T_C2 - 0.05, beat, theme, gain=0.11)
    melody(m, T_C2, T_CAPY - 0.05, beat, [(76, 1), (0, 1), (76, 1), (77, 1), (76, 2), (72, 2), (74, 2), (71, 2), (68, 4), (69, 4)], gain=0.11)
    # капібара: лаунж
    for k, ch in enumerate((["A3", 57, 60, 64, 67], ["D3", 50, 57, 60, 65])):
        for note in ch[1:]:
            m.put(epiano(midi(note), 1.4), T_CAPY + k * 1.2, 0.16)
    m.put(tri(midi(45), 1.2), T_CAPY, 0.4)
    m.put(tri(midi(38), 1.2), T_CAPY + 1.2, 0.4)
    # фінал: мажор
    m.put(kick(), T_FIN, 1.0)
    groove(m, T_FIN, TOTAL - 0.8, ["C", "G", "Am", "F"], beat, arp=True, seed=70)
    melody(m, T_FIN, TOTAL - 0.8, beat, [(72, 1), (74, 1), (76, 2), (79, 2), (84, 2), (81, 1), (79, 1), (76, 2)], gain=0.1)
    music = m.x / max(1e-9, np.abs(m.x).max()) * 0.6

    fx = Mix(TOTAL)
    fx.put(anchors.pain(), 0.0, 0.9)
    for k, dl in enumerate((0.0, 0.25, 0.5)):
        fx.put(sfx_pop(0.24, 10 + k), T_TEAM + dl + 0.2, 0.4)
    fx.put(sfx_whoosh(0.5, 2), T_TEAM - 0.15, 0.3)
    for i in range(6):
        fx.put(sfx_pop(0.2, 30 + i), T_C1 + 0.45 + i * 0.32, 0.3)
    fx.put(kick(), T_STAMP1, 0.8)
    fx.put(sfx_ding(1568, 0.8), T_STAMP1 + 0.05, 0.3)
    fx.put(sfx_whoosh(0.5, 3), T_C2 - 0.15, 0.3)
    fx.put(anchors.pain(), T_C2 + 1.1, 0.6)
    for k, dl in enumerate((1.7, 2.0, 2.3)):
        fx.put(sfx_boing(0.3), T_C2 + dl, 0.25)
    fx.put(sfx_whoosh(0.6, 4), T_CAPY - 0.1, 0.3)
    fx.put(anchors.relief(), T_CAPY + 0.6, 0.6)
    fx.put(crash(3), T_FIN, 0.25)
    fx.put(anchors.logo(), T_FIN + 0.3, 0.7)
    sfx = fx.x / max(1e-9, np.abs(fx.x).max()) * 0.8

    total = int(TOTAL * SR)
    mix = (music * 0.85 + sfx * 0.6)[:total]
    mix[-int(0.4 * SR):] *= np.linspace(1, 0, int(0.4 * SR))
    mix /= max(1.0, np.abs(mix).max() / 0.95)
    st = np.stack([mix, mix], axis=1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(st, -1, 1) * 32767).astype("<i2").tobytes())


# ---------------------------------------------------------------- збирання
def render(out_dir: Path, lang: str) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    v = PzCats(lang)
    wav = out_dir / "pz-research-cats.wav"
    if not wav.exists():
        soundtrack(wav)
    v.frame(0.0).save(out_dir / f"pz-research-cats-{lang}-cover.jpg", "JPEG", quality=92)
    mp4 = out_dir / f"pz-research-cats-{lang}.mp4"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-shortest", "-c:v", "libx264", "-preset", "veryfast",
           "-crf", "20", "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p", "-profile:v", "high",
           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "160k", "-ar", "44100",
           "-movflags", "+faststart", str(mp4)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        for i in range(int(TOTAL * FPS)):
            proc.stdin.write(v.frame(i / FPS).tobytes())
    finally:
        proc.stdin.close()
        proc.wait()
    if proc.returncode:
        raise RuntimeError(f"ffmpeg завершився з кодом {proc.returncode}")
    return mp4


if __name__ == "__main__":
    out = Path(sys.argv[1])
    for lang in (sys.argv[2:] or ["uk", "en"]):
        print(render(out, lang))
    (out / "pz-research-cats.wav").unlink(missing_ok=True)
