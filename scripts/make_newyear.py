"""Новорічне вітання «З Новим 2027 роком!» (31.12.2026, на прохання власника): 16 с, 9:16, UA і EN.

Персонажі в святкових ковпачках, намальовані кодом (оригінальний мультяшний стиль, не піксель-арт):
аналітик-бос (окуляри, чорна водолазка, бенгальський вогник), капібара-аналітик у костюмі, три коти
(один їде верхи на пилососі), рубіновий робот-пилосос. Фон: нічне небо з феєрверками, силует міста, конфеті.

Сюжет (умовний жарт без цифр):
  0.0   «З НОВИМ 2027 РОКОМ!» (хук повністю на кадрі 0), феєрверки, мелодія дзвоників на мотив «Щедрика»
        (Леонтович, 1916, суспільне надбання)
  3.0   «ПИЛОСОС ЗНАЙШОВ ВИКИДИ»: пилосос їде до купки конфеті з табличкою «ВИКИДИ?» і всмоктує їх
  6.4   «БОС ПЕРЕВІРИВ»: бульбашка «Це не викиди. Це свято!», пилосос випльовує конфеті назад
  9.4   «КАПІБАРА ПІДТВЕРДИЛА»: «Сезонність: раз на рік.», коти підкидають конфеті
  12.6  фінал «ЧИСТИХ ДАНИХ І ТЕПЛИХ СВЯТ!», логотип, усі стрибають, великий салют

Запуск: python scripts/make_newyear.py <папка> [uk en]  → newyear-2027-<мова>.mp4 і -cover.jpg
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
from make_fun import (  # noqa: E402
    CATS, FPS, INK, PINK, RUBY, SILVER, SR, WHITE, Mix, _t, back, clamp, crash, draw_capybara, draw_cat, ease, env,
    epiano, fit_size, groove, hat, hp, kick, lp, melody, midi, noise, put, sfx_ding, sfx_pop, sfx_whoosh, snare,
    sprite, sq, stamp, text_block, tri, xform)

W, H = 1080, 1920
TOTAL = 16.0
T_SPOT, T_SUCK, T_BOSS, T_SPIT, T_CAPY, T_TOSS, T_FIN = 3.0, 4.2, 6.4, 7.0, 9.4, 10.0, 12.6
GOLD = (255, 206, 150)
GOLD_D = (214, 160, 92)
SKIN, SKIN_D = (240, 200, 170), (214, 166, 136)
HAIR = (44, 34, 30)
SKY_TOP, SKY_BOT = (10, 12, 28), (34, 16, 36)
FW_COLORS = [RUBY, GOLD, WHITE, (255, 120, 150), (190, 200, 220), (255, 170, 90)]
CONF_COLORS = [RUBY, GOLD, WHITE, (255, 120, 150), (120, 180, 255), (140, 210, 140)]

TEXT = {
    "uk": {"c1": ["З НОВИМ", "2027 РОКОМ!"], "c2": ["ПИЛОСОС ЗНАЙШОВ", "ВИКИДИ"], "c3": ["БОС", "ПЕРЕВІРИВ"],
           "c4": ["КАПІБАРА", "ПІДТВЕРДИЛА"], "c5": ["ЧИСТИХ ДАНИХ", "І ТЕПЛИХ СВЯТ!"],
           "sign": "ВИКИДИ?", "stamp": "СВЯТО!", "boss": ["Це не викиди.", "Це свято!"],
           "capy": ["Сезонність:", "раз на рік."]},
    "en": {"c1": ["HAPPY", "NEW YEAR 2027!"], "c2": ["THE VACUUM", "FOUND OUTLIERS"], "c3": ["THE BOSS", "CHECKED"],
           "c4": ["THE CAPYBARA", "AGREES"], "c5": ["CLEAN DATA,", "WARM HOLIDAYS!"],
           "sign": "OUTLIERS?", "stamp": "PARTY!", "boss": ["Not outliers.", "It's a party!"],
           "capy": ["Seasonality:", "once a year."]},
}
CAPS = [("c1", -1.0, T_SPOT), ("c2", T_SPOT, T_BOSS), ("c3", T_BOSS, T_CAPY), ("c4", T_CAPY, T_FIN), ("c5", T_FIN, TOTAL + 1)]

GROUND = 1600
SC = 1.25                                # масштаб персонажів
BOSS_X, CAPY_X, CAT_XS = 0.25 * W, 0.75 * W, (0.10 * W, 0.90 * W)
PILE_X = 0.64 * W


# ---------------------------------------------------------------- персонажі й реквізит
def draw_party_hat(c1, c2):
    """Святковий ковпачок: конус зі смугами, помпон і золота стрічка. 200×280, основа внизу по центру."""
    def fn(d, S, k):
        d.polygon(S(14, 262, 186, 262, 100, 34), fill=c1)
        for i in range(4):                                     # діагональні смуги
            y0 = 230 - i * 54
            w0 = 86 * (y0 - 34) / 228
            w1 = 86 * (y0 - 24 - 34) / 228
            d.polygon(S(100 - w0, y0, 100 + w0 * 0.2, y0, 100 + w1 * 0.9, y0 - 24, 100 - w1 * 0.1, y0 - 24), fill=c2)
        for i in range(9):
            x = 100 - 80 + i * 20
            d.ellipse(S(x - 7, 248 - 7 - abs(i - 4) * 0.5, x + 7, 248 + 7), fill=GOLD)
        d.rounded_rectangle(S(8, 250, 192, 276), radius=12 * k, fill=GOLD)
        for a in range(10):                                    # помпон-китичка
            ang = a / 10 * 2 * math.pi
            d.line(S(100, 32, 100 + 26 * math.cos(ang), 32 + 26 * math.sin(ang)), fill=GOLD, width=7 * k)
        d.ellipse(S(82, 14, 118, 50), fill=WHITE)
    return sprite(200, 280, fn)


BOSS_W, BOSS_H = 560, 900
BOSS_TIP = (500, 96)                     # кінчик бенгальського вогника в координатах спрайта
BOSS_HEAD = (250, 92, 200)               # центр верху голови і ширина ковпачка


def draw_boss():
    """Аналітик-бос: охайна зачіска, круглі окуляри, чорна водолазка, у піднятій руці бенгальський вогник."""
    def body(d, S, k):
        d.rounded_rectangle(S(90, 430, 410, 980), radius=130 * k, fill=(20, 22, 28), outline=(56, 60, 72), width=6 * k)
        d.rounded_rectangle(S(190, 372, 310, 460), radius=36 * k, fill=(28, 30, 38))
        for y in (392, 414, 436):
            d.line(S(198, y, 302, y), fill=(52, 56, 66), width=4 * k)
        d.line(S(150, 560, 150, 760), fill=(36, 38, 46), width=6 * k)
        d.line(S(370, 520, 472, 330), fill=(20, 22, 28), width=78 * k)   # піднята рука
        d.ellipse(S(332, 470, 412, 550), fill=(20, 22, 28))
        d.line(S(468, 300, 504, 96), fill=(170, 176, 186), width=8 * k)  # вогник
        d.ellipse(S(438, 290, 506, 358), fill=SKIN)
        d.ellipse(S(60, 700, 130, 770), fill=SKIN)                       # друга рука на поясі
        d.line(S(98, 520, 92, 720), fill=(20, 22, 28), width=70 * k)

    def head(d, S, k):
        d.ellipse(S(140, 80, 360, 300), fill=HAIR)
        d.ellipse(S(146, 120, 354, 392), fill=SKIN)
        d.ellipse(S(128, 230, 166, 290), fill=SKIN_D)
        d.ellipse(S(334, 230, 372, 290), fill=SKIN_D)
        d.chord(S(140, 84, 360, 250), 180, 360, fill=HAIR)
        d.polygon(S(150, 168, 260, 120, 330, 150, 352, 190, 250, 156, 170, 196), fill=HAIR)
        for ex in (204, 296):
            d.ellipse(S(ex - 12, 244, ex + 12, 268), fill=INK)
            d.ellipse(S(ex - 6, 248, ex, 254), fill=WHITE)
            d.ellipse(S(ex - 42, 214, ex + 42, 298), outline=INK, width=10 * k)
        d.arc(S(238, 236, 262, 260), 200, 340, fill=INK, width=8 * k)
        d.line(S(162, 248, 146, 240), fill=INK, width=8 * k)
        d.line(S(338, 248, 354, 240), fill=INK, width=8 * k)
        d.line(S(176, 200, 226, 194), fill=HAIR, width=10 * k)            # брови
        d.line(S(274, 194, 324, 200), fill=HAIR, width=10 * k)
        d.arc(S(208, 300, 292, 356), 15, 165, fill=(150, 60, 60), width=8 * k)
        d.ellipse(S(166, 300, 202, 320), fill=(244, 160, 150))
        d.ellipse(S(298, 300, 334, 320), fill=(244, 160, 150))
    return sprite(BOSS_W, BOSS_H, body, head)


VAC_W, VAC_H = 440, 240


def draw_vacuum(phase):
    """Рубіновий робот-пилосос збоку: диск з бампером, LED-очі спереду (праворуч), антена, бічна щітка."""
    def fn(d, S, k):
        d.rounded_rectangle(S(20, 96, 420, 214), radius=58 * k, fill=(168, 0, 30))
        d.ellipse(S(20, 62, 420, 140), fill=RUBY)
        d.ellipse(S(90, 74, 350, 120), fill=(255, 60, 90))
        d.rounded_rectangle(S(20, 170, 420, 196), radius=10 * k, fill=(40, 42, 50))
        d.rounded_rectangle(S(300, 122, 350, 162), radius=14 * k, fill=WHITE)
        d.rounded_rectangle(S(360, 122, 404, 162), radius=14 * k, fill=WHITE)
        for ex in (330, 386):
            d.ellipse(S(ex - 10, 132, ex + 10, 152), fill=INK)
        d.arc(S(326, 160, 396, 190), 20, 160, fill=WHITE, width=6 * k)
        d.line(S(210, 70, 230, 22), fill=SILVER, width=6 * k)
        d.ellipse(S(220, 10, 244, 34), fill=GOLD)
        for wx in (100, 320):
            d.ellipse(S(wx - 26, 190, wx + 26, 236), fill=INK)
            d.ellipse(S(wx - 10, 204, wx + 10, 224), fill=(90, 94, 104))
        for a in range(3):                                     # бічна щітка, що крутиться
            ang = phase + a * 2 * math.pi / 3
            d.line(S(396, 212, 396 + 44 * math.cos(ang), 214 + 12 * math.sin(ang)), fill=GOLD_D, width=5 * k)
    return sprite(VAC_W, VAC_H, fn)


def bubble(lines, size, tail="left"):
    fb = brand.font("head", size)
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    bw = int(max(probe.textlength(l, font=fb) for l in lines)) + 70
    lh = int(size * 1.25)
    bh = lh * len(lines) + 48
    im = Image.new("RGBA", (bw, bh + 56), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, bw - 1, bh], 28, fill=WHITE, outline=GOLD, width=5)
    if tail == "left":
        d.polygon([70, bh - 5, 130, bh - 5, 40, bh + 52], fill=WHITE)
    else:
        d.polygon([bw - 70, bh - 5, bw - 130, bh - 5, bw - 40, bh + 52], fill=WHITE)
    colors = [INK, RUBY]
    for i, l in enumerate(lines):
        d.text(((bw - probe.textlength(l, font=fb)) / 2, 22 + i * lh), l, font=fb, fill=colors[i % 2])
    return im


def sign(text):
    f = brand.font("head", 46)
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    w = int(probe.textlength(text, font=f)) + 52
    img = Image.new("RGBA", (w, 150), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.line([w // 2, 80, w // 2, 150], fill=SILVER, width=6)
    d.rounded_rectangle([0, 0, w - 1, 84], 14, fill=WHITE, outline=INK, width=5)
    d.text((26, 12), text, font=f, fill=INK)
    return img


# ---------------------------------------------------------------- феєрверки
def fireworks_plan():
    rng = np.random.default_rng(2027)
    out, t = [], -1.4
    while t < TOTAL:
        fin = t > T_FIN - 0.3
        out.append(dict(t0=t, x=rng.uniform(0.12, 0.88) * W, y=rng.uniform(480, 960), col=FW_COLORS[int(rng.integers(len(FW_COLORS)))],
                        col2=FW_COLORS[int(rng.integers(len(FW_COLORS)))], n=int(rng.integers(46, 70)), v=rng.uniform(420, 620) * (1.15 if fin else 1),
                        jit=rng.uniform(0.7, 1.0, 80), ang=rng.uniform(0, 0.3), ring=bool(rng.uniform() < 0.3)))
        t += rng.uniform(0.18, 0.32) if fin else rng.uniform(0.38, 0.62)
    # два гарантовані спалахи на кадрі 0 (хук), один посередині біля напису
    out += [dict(t0=-0.35, x=0.3 * W, y=640, col=GOLD, col2=WHITE, n=64, v=560, jit=rng.uniform(0.7, 1, 80), ang=0.1, ring=False),
            dict(t0=-0.15, x=0.72 * W, y=760, col=RUBY, col2=(255, 120, 150), n=60, v=520, jit=rng.uniform(0.7, 1, 80), ang=0.2, ring=True)]
    return out


DRAG, GRAV, LIFE, RISE = 2.4, 160.0, 1.7, 0.55


def fw_pos(b, i, dt):
    a = b["ang"] + i / b["n"] * 2 * math.pi
    v = b["v"] * (1.0 if b["ring"] else b["jit"][i % 80])
    r = v * (1 - math.exp(-DRAG * dt)) / DRAG
    return b["x"] + r * math.cos(a), b["y"] + r * math.sin(a) + 0.5 * GRAV * dt * dt


def draw_fireworks(sharp, glow, t, plan, gscale):
    ds, dg = ImageDraw.Draw(sharp), ImageDraw.Draw(glow)
    for b in plan:
        dt = t - b["t0"]
        if dt < -RISE or dt > LIFE:
            continue
        if dt < 0:                                             # ракета злітає
            p = 1 + dt / RISE
            x, y = b["x"] + 30 * (1 - p), GROUND - 120 - (GROUND - 120 - b["y"]) * ease(p)
            ds.line([x, y, x + 6 * (1 - p), y + 70], fill=(255, 230, 200), width=3)
            dg.ellipse([(x - 10) * gscale, (y - 10) * gscale, (x + 10) * gscale, (y + 10) * gscale], fill=(255, 210, 160))
            continue
        fade = (1 - dt / LIFE) ** 1.4
        if dt < 0.12:                                          # спалах у центрі
            r = 90 * (1 - dt / 0.12) + 30
            dg.ellipse([(b["x"] - r) * gscale, (b["y"] - r) * gscale, (b["x"] + r) * gscale, (b["y"] + r) * gscale], fill=WHITE)
        twinkle = dt > 0.9
        for i in range(b["n"]):
            if twinkle and (i * 7 + int(t * 30)) % 3 == 0:
                continue
            x1, y1 = fw_pos(b, i, dt)
            x0, y0 = fw_pos(b, i, max(0.0, dt - 0.11))
            col = b["col"] if i % 2 == 0 else b["col2"]
            c = tuple(int(v * fade + 255 * (1 - fade) * 0.0) for v in col)
            ds.line([x0, y0, x1, y1], fill=c, width=4)
            ds.ellipse([x1 - 3.5, y1 - 3.5, x1 + 3.5, y1 + 3.5], fill=tuple(min(255, int(v * fade + 80 * fade)) for v in col))
            g = tuple(int(v * fade * 0.9) for v in col)
            dg.line([x0 * gscale, y0 * gscale, x1 * gscale, y1 * gscale], fill=g, width=6)


# ---------------------------------------------------------------- кадр
class NewYear:
    def __init__(self, lang):
        self.lang = lang
        self.T = TEXT[lang]
        rng = np.random.default_rng(31)
        t = np.linspace(0, 1, H)[:, None]
        grad = np.array(SKY_TOP)[None, :] * (1 - t) + np.array(SKY_BOT)[None, :] * t
        bg = Image.fromarray(np.repeat(grad[:, None, :], W, axis=1).astype(np.uint8), "RGB")
        d = ImageDraw.Draw(bg)
        for _ in range(170):
            x, y = rng.uniform(0, W), rng.uniform(0, H * 0.62)
            r = rng.choice([1, 1, 1.5, 2])
            c = int(rng.uniform(110, 220))
            d.ellipse([x - r, y - r, x + r, y + r], fill=(c, c, min(255, c + 25)))
        glow = Image.new("L", (W, H), 0)
        gd = ImageDraw.Draw(glow)
        for i in range(30, 0, -1):
            r = int(W * 0.9 * i / 30)
            gd.ellipse([W // 2 - r, GROUND - 200 - r // 2, W // 2 + r, GROUND - 200 + r // 2], fill=int(70 * (1 - i / 30) ** 2))
        bg = Image.composite(Image.new("RGB", (W, H), RUBY), bg, glow)
        d = ImageDraw.Draw(bg)
        x = -10                                                # силует міста з вогниками у вікнах
        while x < W + 10:
            bw = rng.uniform(60, 130)
            bh = rng.uniform(140, 380)
            top = GROUND - 60 - bh
            d.rectangle([x, top, x + bw, GROUND], fill=(16, 14, 26))
            if rng.uniform() < 0.25:
                d.polygon([x + bw * 0.2, top, x + bw * 0.5, top - 70, x + bw * 0.8, top], fill=(16, 14, 26))
            for wy in np.arange(top + 22, GROUND - 70, 34):
                for wx in np.arange(x + 14, x + bw - 14, 26):
                    if rng.uniform() < 0.32:
                        d.rectangle([wx, wy, wx + 10, wy + 14], fill=(255, 214, 150) if rng.uniform() < 0.8 else (255, 140, 160))
            x += bw + rng.uniform(4, 18)
        d.rectangle([0, GROUND - 60, W, H], fill=(22, 20, 32))
        d.polygon([(0, GROUND - 40)] + [(xx, GROUND - 50 - 10 * math.sin(xx / 90)) for xx in range(0, W + 30, 30)] + [(W, GROUND - 40), (W, H), (0, H)],
                  fill=(226, 230, 240))                        # сніг
        d.rectangle([0, GROUND + 40, W, H], fill=(206, 212, 226))
        self.bg = bg
        self.plan = fireworks_plan()
        self.hats = [draw_party_hat(RUBY, WHITE), draw_party_hat(GOLD_D, RUBY), draw_party_hat((60, 120, 220), WHITE),
                     draw_party_hat(RUBY, GOLD), draw_party_hat(WHITE, RUBY), draw_party_hat((140, 60, 200), GOLD)]
        self.boss = xform(draw_boss(), 0.66 * SC)
        self.capy = xform(draw_capybara(), 0.46 * SC)
        self.cats = [xform(draw_cat(CATS[i][0], CATS[i][1], "calm"), s * SC) for i, s in ((0, 0.46), (1, 0.46), (2, 0.4))]
        self.vacs = [xform(draw_vacuum(p), 0.78 * SC) for p in np.linspace(0, 2 * math.pi / 3, 6, endpoint=False)]
        self.sign = sign(self.T["sign"])
        self.stamp = stamp(self.T["stamp"], 52)
        self.bub_boss = bubble(self.T["boss"], 58, "left")
        self.bub_capy = bubble(self.T["capy"], 58, "right")
        self.caps = {}
        for key, _, _ in CAPS:
            lines = self.T[key]
            size = fit_size(lines, W - 140, 128 if key != "c5" else 132)
            self.caps[key] = text_block(lines, size, [WHITE, RUBY] if key != "c1" else [WHITE, GOLD], stroke=9)
        self.lock = brand.lockup(76)
        self.conf = rng.uniform(0, 1, (260, 6))               # x, швидкість, фаза, колір, розмір, затримка
        self.pile = rng.uniform(-1, 1, (90, 3))

    # ---- допоміжне
    def hat_on(self, f, idx, cx, top, width, rot=0.0, a=1.0):
        im = xform(self.hats[idx], width / 200, rot)
        put(f, im, cx, top - width * 1.4 / 2 + width * 0.12, a)

    def jump(self, t, phase):
        if t < T_FIN:
            return 6 * math.sin(t * 2 * math.pi * 128 / 60 / 2 + phase)
        return -abs(math.sin((t - T_FIN) * 4.2 + phase)) * 70

    def vac_x(self, t):
        x0, x1 = 0.46 * W, PILE_X - 170
        if t < T_SPOT + 0.4:
            return x0 + 14 * math.sin(t * 3)
        if t < T_SUCK:
            return x0 + (x1 - x0) * ease((t - T_SPOT - 0.4) / (T_SUCK - T_SPOT - 0.4))
        if t < T_SPIT:
            return x1 + 6 * math.sin(t * 40) * (t < T_BOSS)
        if t < T_SPIT + 0.5:
            return x1 - 90 * ease((t - T_SPIT) / 0.5)
        if t < T_FIN:
            return x1 - 90 + 30 * math.sin((t - T_SPIT) * 2.2)
        return x1 - 90 + 120 * math.sin((t - T_FIN) * 1.8)

    # ---- шари
    def confetti(self, f, t):
        d = ImageDraw.Draw(f)
        for j, (cx, sp, ph, ci, sz, dl) in enumerate(self.conf):
            if j < 150:
                t0 = T_TOSS + dl * 1.2
            elif j % 2:
                t0 = T_FIN + dl * 1.5
            else:
                continue
            dt = t - t0
            if dt < 0:
                continue
            y = -40 + dt * (180 + sp * 220)
            if y > GROUND + 30:
                continue
            x = cx * W + 40 * math.sin(dt * (2 + sp * 3) + ph * 6)
            s = 8 + sz * 10
            ang = dt * (4 + sp * 6) + ph * 6
            cw = abs(math.cos(ang)) * s + 2
            col = CONF_COLORS[int(ci * len(CONF_COLORS)) % len(CONF_COLORS)]
            d.polygon([(x - cw, y - s * 0.4), (x + cw, y - s * 0.3), (x + cw, y + s * 0.4), (x - cw, y + s * 0.3)], fill=col)

    def pile_and_suck(self, f, t, vx):
        """Купка конфеті на снігу; пилосос всмоктує частину, потім випльовує назад угору."""
        d = ImageDraw.Draw(f)
        mouth = (vx + 150 * SC, GROUND + 20)
        for j, (a, b, c) in enumerate(self.pile):
            px, py = PILE_X + a * 120, GROUND + 26 - abs(b) * 34 * (1 - abs(a))
            col = CONF_COLORS[j % len(CONF_COLORS)]
            sucked = j % 2 == 0
            x, y = px, py
            if sucked and t > T_SUCK:
                p = clamp((t - T_SUCK - (j / 90) * 1.6) / 0.5)
                if t < T_SPIT and p >= 1:
                    continue
                x, y = px + (mouth[0] - px) * ease(p), py + (mouth[1] - py) * ease(p)
                if t >= T_SPIT:                                # фонтан конфеті назад
                    dt = t - T_SPIT
                    if dt > 2.2:
                        x, y = px, py
                    else:
                        vx0, vy0 = 160 * a + 40 * c, -620 - 200 * abs(b)
                        x = mouth[0] - 90 * ease(clamp(dt / 0.5)) + vx0 * dt
                        y = mouth[1] + vy0 * dt + 0.5 * 900 * dt * dt
                        if y > py and dt > 0.6:
                            x, y = px, py
            s = 7
            d.polygon([(x - s, y - 3), (x + s, y - 5), (x + s, y + 3), (x - s, y + 5)], fill=col)

    def sparkler(self, f, t, tip):
        d = ImageDraw.Draw(f)
        rng = np.random.default_rng(int(t * FPS) + 7)
        for _ in range(26):
            a = rng.uniform(0, 2 * math.pi)
            r = rng.uniform(10, 70)
            x, y = tip[0] + r * math.cos(a), tip[1] + r * math.sin(a)
            d.line([tip[0] + r * 0.3 * math.cos(a), tip[1] + r * 0.3 * math.sin(a), x, y],
                   fill=GOLD if rng.uniform() < 0.6 else WHITE, width=3)
        d.ellipse([tip[0] - 10, tip[1] - 10, tip[0] + 10, tip[1] + 10], fill=WHITE)

    def frame(self, t):
        f = self.bg.copy()
        # феєрверки: різкий шар і розмите світіння
        gs = 0.5
        glow = Image.new("RGB", (int(W * gs), int(H * gs)), (0, 0, 0))
        sharp = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        draw_fireworks(sharp, glow, t, self.plan, gs)
        glow = glow.filter(ImageFilter.GaussianBlur(9)).resize((W, H), Image.BILINEAR)
        arr = np.asarray(f, np.int16) + (np.asarray(glow, np.int16) * 1.3).astype(np.int16)
        f = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
        f.paste(sharp, (0, 0), sharp)

        # бос
        bj = self.jump(t, 0.0)
        bs = self.boss
        btop = GROUND + 40 - bs.height + bj
        put(f, bs, BOSS_X, btop + bs.height / 2)
        sc = bs.width / BOSS_W
        self.hat_on(f, 0, BOSS_X + (BOSS_HEAD[0] - BOSS_W / 2) * sc, btop + BOSS_HEAD[1] * sc, BOSS_HEAD[2] * sc, rot=8)
        self.sparkler(f, t, (BOSS_X + (BOSS_TIP[0] - BOSS_W / 2) * sc, btop + BOSS_TIP[1] * sc))
        # капібара
        cj = self.jump(t, 1.3)
        cs = self.capy
        ctop = GROUND + 60 - cs.height + cj
        put(f, cs, CAPY_X, ctop + cs.height / 2)
        csc = cs.width / 760
        self.hat_on(f, 1, CAPY_X + 8 * csc, ctop + 182 * csc, 250 * csc, rot=-6)

        # пилосос з котом верхи і купка конфеті
        vx = self.vac_x(t)
        self.pile_and_suck(f, t, vx)
        vj = self.jump(t, 2.1) * 0.6 if t >= T_FIN else 0
        vim = self.vacs[int(t * FPS) % len(self.vacs)]
        vtop = GROUND + 70 - vim.height + vj
        put(f, vim, vx, vtop + vim.height / 2)
        vsc = vim.width / VAC_W
        rider = self.cats[2]
        rj = self.jump(t, 2.6) * (1.0 if t >= T_FIN else 0.5)
        rtop = vtop + 64 * vsc - rider.height + 16 + rj
        put(f, rider, vx - 20 * vsc, rtop + rider.height / 2)
        self.hat_on(f, 2, vx - 20 * vsc, rtop + 70 * rider.width / 380, 130 * rider.width / 380, rot=-10)
        self.hat_on(f, 4, vx + 120 * vsc, vtop + 70 * vsc, 70 * vsc, rot=12)       # ковпачок на пилососі (біля антени)

        # коти по краях
        for i, cx in enumerate(CAT_XS):
            cat = self.cats[i]
            jj = self.jump(t, 0.7 + i * 1.9)
            if T_TOSS - 0.2 < t < T_TOSS + 0.5:
                jj -= 60 * math.sin(math.pi * clamp((t - T_TOSS + 0.2) / 0.7))
            top = GROUND + 150 - cat.height + jj
            put(f, cat, cx, top + cat.height / 2)
            self.hat_on(f, (3, 5)[i], cx, top + 70 * cat.width / 380, 136 * cat.width / 380, rot=(-12 if i == 0 else 12))

        # табличка «ВИКИДИ?» і штамп «СВЯТО!»
        if T_SPOT <= t < T_BOSS + 0.4:
            p = back(clamp((t - T_SPOT) / 0.35))
            a = 1 - clamp((t - T_BOSS) / 0.4)
            put(f, xform(self.sign, max(0.05, p), 4 * math.sin(t * 6)), vx + 10, vtop - 120, a)
        if T_BOSS + 0.2 <= t < T_FIN:
            p = back(clamp((t - T_BOSS - 0.2) / 0.3))
            put(f, xform(self.stamp, max(0.05, p * 1.1), -8), vx + 20, vtop - 110, 1 - clamp((t - T_FIN + 0.3) / 0.3))

        self.confetti(f, t)

        # бульбашки
        if T_BOSS + 0.15 <= t < T_CAPY:
            p = back(clamp((t - T_BOSS - 0.15) / 0.35))
            b = xform(self.bub_boss, max(0.05, p))
            put(f, b, max(b.width / 2 + 30, BOSS_X + 160), btop - 170, 1 - clamp((t - T_CAPY + 0.25) / 0.25))
        if T_CAPY + 0.15 <= t < T_FIN:
            p = back(clamp((t - T_CAPY - 0.15) / 0.35))
            b = xform(self.bub_capy, max(0.05, p))
            put(f, b, min(W - b.width / 2 - 30, CAPY_X - 150), ctop - 40, 1 - clamp((t - T_FIN + 0.25) / 0.25))

        # підписи
        for key, t0, t1 in CAPS:
            if t0 <= t < t1 + 0.2:
                im = self.caps[key]
                if t0 > 0:
                    p = back(clamp((t - t0) / 0.3))
                    im = xform(im, max(0.05, 0.6 + 0.4 * p))
                a = 1 - clamp((t - t1) / 0.2)
                put(f, im, W / 2, 300 if key != "c5" else 330, a)
        if t >= T_FIN + 0.3:
            a = clamp((t - T_FIN - 0.3) / 0.4)
            put(f, self.lock, W / 2, 560, a)
        if t > TOTAL - 0.5:
            fa = clamp((t - (TOTAL - 0.5)) / 0.5) * 0.6
            f = Image.blend(f, Image.new("RGB", (W, H), (0, 0, 0)), fa)
        return f


# ---------------------------------------------------------------- звук
def bell(f0, dur=1.6):
    t = _t(int(SR * dur))
    x = (np.sin(2 * np.pi * f0 * t) + 0.5 * np.sin(2 * np.pi * f0 * 2.76 * t) * np.exp(-t * 3) + 0.25 * np.sin(2 * np.pi * f0 * 5.4 * t) * np.exp(-t * 6))
    return x * np.exp(-t * 2.6) * env(len(t), 0.002, 0.08)


def crackle(seed, dur=0.6):
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    x = np.zeros(n)
    for _ in range(40):
        a = int(rng.uniform(0, n - 200))
        x[a:a + 120] += hp(rng.standard_normal(120)) * rng.uniform(0.2, 1)
    return x * np.linspace(1, 0.2, n)


def soundtrack(path: Path, plan):
    m = Mix(TOTAL)
    # «Щедрик» (Леонтович, суспільне надбання): остинато дзвониками в соль мінорі, 3/4
    qb = 0.34
    pat = [(70, 1), (69, 0.5), (70, 0.5), (67, 1)]
    at = 0.0
    while at < T_SPOT - 0.1:
        for note, beats in pat:
            if at < T_SPOT - 0.1:
                m.put(bell(midi(note + 12)), at, 0.22)
                m.put(epiano(midi(note), qb * beats * 1.6), at, 0.10)
            at += qb * beats
    for i in range(int(T_SPOT / (qb / 2))):
        m.put(hat(500 + i), i * qb / 2, 0.06)
    m.put(tri(midi(43), T_SPOT, decay=0.3), 0.0, 0.35)
    # святковий груві до фіналу
    beat = 60 / 128
    m.put(crash(1), T_SPOT, 0.25)
    groove(m, T_SPOT, T_FIN, ["C", "G", "Am", "F"], beat, arp=True, seed=20)
    melody(m, T_SPOT, T_BOSS - 0.05, beat, [(72, 2), (76, 2), (79, 2), (76, 2), (77, 2), (74, 2), (71, 4), (72, 2), (76, 2), (81, 2), (79, 1), (77, 1)], gain=0.11)
    melody(m, T_BOSS, T_FIN - 0.05, beat, [(79, 1), (79, 1), (81, 2), (79, 2), (76, 2), (77, 2), (79, 2), (74, 4), (76, 1), (77, 1), (79, 2), (84, 2),
                                           (83, 2), (81, 2), (79, 2), (77, 2), (76, 2), (74, 2), (72, 4)], gain=0.11)
    for i, tt in enumerate((T_BOSS, T_CAPY)):
        m.put(bell(midi(84)), tt, 0.2)
    # фінал
    m.put(crash(3), T_FIN, 0.3)
    m.put(kick(), T_FIN, 1.0)
    groove(m, T_FIN, TOTAL - 1.0, ["C", "F", "G", "C"], beat, arp=True, seed=60)
    melody(m, T_FIN, TOTAL - 1.0, beat, [(72, 1), (74, 1), (76, 2), (79, 2), (84, 4), (81, 2), (79, 2), (77, 2), (76, 2), (74, 2), (72, 4)], gain=0.12)
    for note in (48, 60, 64, 67, 72, 76):
        m.put(sq(midi(note), 1.2, decay=2.0), TOTAL - 1.0, 0.05)
    m.put(bell(midi(84), 1.2), TOTAL - 1.0, 0.25)
    music = m.x / max(1e-9, np.abs(m.x).max()) * 0.62

    fx = Mix(TOTAL)
    for j, b in enumerate(plan):
        if -0.5 < b["t0"] < TOTAL:
            if b["t0"] >= 0:
                fx.put(sfx_pop(0.3, j), b["t0"], 0.32)
            fx.put(crackle(j), max(0.0, b["t0"] + 0.35), 0.10)
    fx.put(sfx_whoosh(0.6, 2), T_SPOT, 0.3)
    n = int(1.6 * SR)
    tt = _t(n)
    fx.put(lp(noise(n, 9), 4) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * tt)) * env(n, 0.05, 0.1), T_SUCK, 0.35)   # гудіння пилососа
    fx.put(sfx_ding(1568, 0.6), T_SPOT + 0.1, 0.3)
    fx.put(sfx_pop(0.3, 77), T_SPIT, 0.8)
    fx.put(sfx_whoosh(0.5, 4), T_SPIT, 0.5)
    fx.put(sfx_ding(2093, 0.8), T_BOSS + 0.2, 0.35)
    fx.put(sfx_ding(2637, 0.8), T_CAPY + 0.2, 0.3)
    for i in range(3):
        fx.put(sfx_pop(0.2, 90 + i), T_TOSS + i * 0.12, 0.4)
    sfx = fx.x / max(1e-9, np.abs(fx.x).max()) * 0.8

    total = int(TOTAL * SR)
    mix = (music * 0.85 + sfx * 0.55)[:total]
    mix[-int(0.5 * SR):] *= np.linspace(1, 0, int(0.5 * SR))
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
    v = NewYear(lang)
    wav = out_dir / "newyear-2027.wav"
    if not wav.exists():
        soundtrack(wav, v.plan)
    v.frame(1.2).convert("RGB").save(out_dir / f"newyear-2027-{lang}-cover.jpg", "JPEG", quality=92)
    mp4 = out_dir / f"newyear-2027-{lang}.mp4"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-shortest", "-c:v", "libx264", "-preset", "veryfast",
           "-crf", "20", "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p", "-profile:v", "high",
           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "160k", "-ar", "44100",
           "-movflags", "+faststart", str(mp4)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        for i in range(int(TOTAL * FPS)):
            proc.stdin.write(v.frame(i / FPS).convert("RGB").tobytes())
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
    (out / "newyear-2027.wav").unlink(missing_ok=True)
