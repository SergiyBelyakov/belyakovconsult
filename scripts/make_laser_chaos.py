"""Піксель-фан «Laser chaos» (07.12.2026, на прохання власника): коти катаються графіками, лазери, вакханалія. 22 с, EN, 9:16.

Тест піксель-фану (IG10/YT7, рішення власника 16.11 і запит 07.12): Instagram EN і Shorts EN, стриманий гумор навколо
однієї справжньої перевірки даних, лише власні персонажі (капібара-аналітик із мандаринкою, три коти з make_pixel.py).
Сюжет (умовні цифри): виручка грудня «+320% за ніч» → коти катаються лінією графіка, лазерний кіт стріляє по стовпчиках →
«WAIT.» → аналітик з лупою знаходить, що грудень завантажено 4 рази (DUP ×3) → прибирає копії: +320% → +215% → +110% → +5%
→ «REAL GROWTH +5%» → фінал з логотипом і фразою бренду. Арифметика чесна: 4 × 1,05 = 4,2, тобто +320%.
Хук повністю видно на кадрі 0 (число, графік, коти, рубінові кільця); якорі premium_anchors: біль на хуку і на «WAIT.»,
полегшення на +5%, бренд у фіналі.

Запуск: python scripts/make_laser_chaos.py <папка>   → laser-chaos-9x16.mp4 і обкладинка -cover.jpg
"""
from __future__ import annotations

import math
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brand  # noqa: E402
import premium_anchors as pa  # noqa: E402
from make_fun import SR, Mix, crash, groove, melody, midi, sfx_pew, sq, tri  # noqa: E402
from make_pixel import (BG, BG2, CAP_D, CAT1, CAT1_D, CAT2, CAT2_D, DARK, FONT, GLASS, GREY, GREY_D, RUBY,  # noqa: E402
                        RUBY_D, RUBY_L, SILVER, STEEL, WHITE, big, capybara, cat, clamp, ease, pop, text_w)

W, H = 1080, 1920
LW, LH, PX = 180, 320, 6
FPS = 30
TOTAL = 22.0
BEAT = 60 / 150
S = [0.0, 2.6, 9.0, 11.0, 16.2, 19.2]      # хук, вакханалія, WAIT, перевірка, висновок, фінал
CAT3, CAT3_D = (150, 156, 168), (108, 114, 126)
GOLD = (255, 214, 160)

F2 = dict(FONT)
F2["%"] = ["11001", "11010", "00010", "00100", "01000", "01011", "10011"]
F2["X"] = FONT["X"]


def ptext(img, s, x, y, col, k=1, shadow=True):
    d = ImageDraw.Draw(img)
    for off, c in (((1, 1), DARK), ((0, 0), col)) if shadow else (((0, 0), col),):
        cx = x
        for ch in s.upper():
            for r, row in enumerate(F2.get(ch, F2[" "])):
                for cc, v in enumerate(row):
                    if v == "1":
                        px, py = cx + cc * k + off[0] * k, y + r * k + off[1] * k
                        d.rectangle([px, py, px + k - 1, py + k - 1], fill=c)
            cx += 6 * k


def ptext_c(img, s, y, col, k=1, cx=LW // 2):
    ptext(img, s, int(cx - text_w(s, k) / 2), y, col, k)


# ---------------------------------------------------------------- графік: 6 місяців, грудень завантажено 4 рази
BASE_Y = 276
MONTHS = ["JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
REAL = [28, 29, 28, 30, 29, 30.45]          # умовні; грудень = листопад × 1,05
BX = [14 + k * 27 for k in range(6)]
BW = 19


def dec_copies(t):
    """Скільки копій грудня в даних у момент t (4 до перевірки, далі по одній знімається)."""
    if t < S[3] + 1.6:
        return 4
    if t < S[3] + 2.5:
        return 3
    if t < S[3] + 3.4:
        return 2
    return 1


def bar_h(k, t):
    return REAL[k] * (dec_copies(t) if k == 5 else 1)


def line_pts(t):
    return [(BX[k] + BW // 2, BASE_Y - bar_h(k, t)) for k in range(6)]


def on_line(pts, u):
    seg = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    s = clamp(u) * sum(seg)
    for i, L in enumerate(seg):
        if s <= L or i == len(seg) - 1:
            k = 0 if L == 0 else min(1.0, s / L)
            return pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k
        s -= L
    return pts[-1]


PCT = {4: "+320%", 3: "+215%", 2: "+110%", 1: "+5%"}
ZAPS = [S[1] + 0.4 + k * 0.36 for k in range(17)]     # лазерні постріли у вакханалії
POPS = [S[3] + 1.6, S[3] + 2.5, S[3] + 3.4]            # аналітик знімає копії грудня


class Chaos:
    def __init__(self):
        bg = Image.new("RGB", (LW, LH), BG)
        d = ImageDraw.Draw(bg)
        rng = np.random.default_rng(12)
        for y in range(LH):
            for x in range(0, LW, 2):
                if rng.random() < 0.09 * (1 - abs(y - LH * 0.55) / (LH * 0.6)):
                    d.point((x + (y % 2), y), fill=BG2)
        for gy in range(BASE_Y - 120, BASE_Y, 30):          # сітка графіка
            for x in range(8, LW - 8, 4):
                d.point((x, gy), fill=GREY_D)
        self.bg = bg
        self.lock = brand.lockup(46)
        self.logo = brand.logo(150)
        self.rng = np.random.default_rng(7)

    # ---- шари
    def chart(self, img, t, shake=(0, 0)):
        d = ImageDraw.Draw(img)
        ox, oy = shake
        d.line([6 + ox, BASE_Y + oy, LW - 6 + ox, BASE_Y + oy], fill=STEEL)
        n = dec_copies(t)
        for k in range(6):
            x0, x1 = BX[k] + ox, BX[k] + BW - 1 + ox
            if k < 5:
                top = int(BASE_Y - REAL[k]) + oy
                d.rectangle([x0, top, x1, BASE_Y - 1 + oy], fill=RUBY)
                d.rectangle([x0, top, x0 + 1, BASE_Y - 1 + oy], fill=RUBY_L)
            else:
                seg = REAL[5]
                for c in range(n):
                    y1 = BASE_Y - 1 - int(round(c * seg)) + oy
                    y0 = BASE_Y - int(round((c + 1) * seg)) + oy
                    col = RUBY if c == 0 else (RUBY_D if t < S[3] else (200, 60, 80))
                    d.rectangle([x0, y0, x1, y1], fill=col)
                    d.rectangle([x0, y0, x1, y0], fill=WHITE if c else RUBY_L)
                    if c and S[3] <= t < S[4]:
                        ptext(img, "DUP", x0 + 1, y0 + 10, WHITE, 1, shadow=False)
            ptext(img, MONTHS[k], BX[k] + 1 + ox, BASE_Y + 4 + oy, SILVER, 1, shadow=False)
        pts = [(x + ox, y + oy) for x, y in line_pts(t)]
        for a, b in zip(pts, pts[1:]):
            d.line([a, b], fill=WHITE, width=1)
        for x, y in pts:
            d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=WHITE)

    def laser(self, img, t):
        """Лазерний кіт на вершині грудня стріляє по графіку; промінь відбивається від країв."""
        d = ImageDraw.Draw(img)
        sx, sy = line_pts(t)[5][0] + 2, line_pts(t)[5][1] - 22
        for k, z in enumerate(ZAPS + [z + 0.15 for z in ZAPS[::2]] + [0.0, 1.3]):
            u = t - z
            if not 0 <= u < 0.32:
                continue
            ang = math.pi * (0.62 + 0.55 * math.sin(k * 2.1 + 0.7))
            dx, dy = math.cos(ang), math.sin(ang)
            x, y, pts = sx, sy, [(sx, sy)]
            for _ in range(3):                               # до двох відбиттів
                ts = [v for v in (((6 - x) / dx) if dx < 0 else ((LW - 6 - x) / dx) if dx > 0 else 1e9,
                                  ((30 - y) / dy) if dy < 0 else ((BASE_Y - y) / dy) if dy > 0 else 1e9) if v > 0]
                s = min(ts)
                x, y = x + dx * s, y + dy * s
                pts.append((x, y))
                if abs(x - 6) < 0.5 or abs(x - (LW - 6)) < 0.5:
                    dx = -dx
                else:
                    dy = -dy
            fade = 1 - u / 0.32
            d.line(pts, fill=RUBY_L, width=3 if fade > 0.5 else 2)
            d.line(pts, fill=WHITE, width=1)
            for (hx, hy) in pts[1:]:                         # іскри в точках удару
                for j in range(5):
                    a = j * 1.26 + k
                    r = 2 + u * 20
                    d.point((hx + math.cos(a) * r, hy + math.sin(a) * r), fill=GOLD if j % 2 else RUBY_L)

    def riders(self, img, t, frozen=None):
        """Три коти катаються лінією графіка, як на американських гірках, і злітають з піку грудня."""
        tt = t if frozen is None else frozen
        pts = line_pts(tt)
        for k, (fur, fur_d, ph) in enumerate(((CAT1, CAT1_D, 0.0), (CAT2, CAT2_D, 0.33), (CAT3, CAT3_D, 0.66))):
            u = (tt * 0.42 + ph) % 1.25
            if u <= 1.0:
                x, y = on_line(pts, u)
                face = 1
            else:                                            # зліт з піку і падіння назад на початок
                v = (u - 1.0) / 0.25
                x0, y0 = pts[-1]
                x = x0 + 10 * v - (x0 + 10 - pts[0][0]) * ease(max(0.0, v - 0.5) * 2)
                y = y0 - 40 * math.sin(math.pi * min(1.0, v * 1.4)) + max(0.0, v - 0.5) * 2 * (pts[0][1] - y0)
                face = -1 if v > 0.5 else 1
            big(img, cat, x, y + 4, tt * 1.5 + k, fur, fur_d, walk=frozen is None, face=face, glass=False)
            if frozen is None and u <= 1.0:                  # лінії швидкості
                d = ImageDraw.Draw(img)
                for j in range(3):
                    d.line([x - 22 - j * 3, y - 6 - j * 4, x - 30 - j * 3, y - 6 - j * 4], fill=SILVER)

    def laser_cat(self, img, t, on=True):
        x, y = line_pts(t)[5]
        cat(img, x + 2, y - 2, t, CAT2, CAT2_D, walk=False, face=-1, glass=False)
        if on:
            d = ImageDraw.Draw(img)
            ex = x + 2 - 8 - 3
            d.point((ex, y - 15), fill=RUBY_L)
            d.point((ex + 3, y - 15), fill=RUBY_L)

    # ---- кадр
    def frame(self, t):
        img = self.bg.copy()
        i = max(k for k, s0 in enumerate(S) if t >= s0)
        u = t - S[i]
        shake = (0, 0)
        if i == 1 and any(0 <= t - z < 0.12 for z in ZAPS):
            shake = (int(self.rng.integers(-1, 2)), int(self.rng.integers(-1, 2)))
        if i < 5:
            self.chart(img, t, shake)
        if i == 0:
            ptext_c(img, "DECEMBER REVENUE", 34, SILVER, 1)
            ptext_c(img, "+320%", 48, RUBY_L, 5)
            ptext_c(img, "OVERNIGHT?", 90, WHITE, 2)
            self.laser(img, t)
            self.riders(img, t)
            self.laser_cat(img, t)
        elif i == 1:
            lines = ("MEANWHILE:", "CATS. LASERS.", "ONE REFRESH.")
            for k, s in enumerate(lines):
                if u > k * 0.7:
                    ptext_c(img, s, 36 + k * 16, RUBY_L if k == 2 else WHITE, 2 if k else 1)
            ptext_c(img, "+320%", 98, RUBY_L, 2)
            self.laser(img, t)
            self.riders(img, t)
            self.laser_cat(img, t)
            d = ImageDraw.Draw(img)                          # конфеті-пікселі вакханалії
            rng = np.random.default_rng(int(t * 10))
            for _ in range(26):
                cx, cy = int(rng.integers(4, LW - 4)), int(rng.integers(110, BASE_Y - 6))
                col = (GOLD, RUBY_L, WHITE, GLASS)[int(rng.integers(0, 4))]
                d.rectangle([cx, cy, cx + 1, cy + 1], fill=col)
            # аналітик бігає внизу й панікує
            px = 30 + 120 * (0.5 + 0.5 * math.sin(u * 2.2))
            capybara(img, px, LH - 6, t, walk=True, face=1 if math.cos(u * 2.2) > 0 else -1, glass=False)
            if int(t * 6) % 2:
                ptext(img, "!", int(px) - 2, LH - 44, RUBY_L, 1)
        elif i == 2:
            ptext_c(img, "WAIT.", 40, WHITE, 4)
            self.riders(img, t, frozen=S[2])
            self.laser_cat(img, t, on=False)
            jump = pop(u / 0.35)
            cy = LH - 6 + (1 - min(1.0, jump)) * 50
            capybara(img, 118, cy, t, walk=False, face=-1, glass=False, sign="CHECK FIRST!")
        elif i == 3:
            ptext_c(img, "THE CHECK", 34, WHITE, 2)
            n = dec_copies(t)
            ptext_c(img, "DEC ROWS LOADED", 54, SILVER, 1)
            ptext_c(img, f"{n}X", 64, RUBY_L if n > 1 else GOLD, 3)
            ptext_c(img, PCT[n], 92, RUBY_L if n > 1 else GOLD, 2)
            for z in POPS:                                   # копія лопається
                v = t - z
                if 0 <= v < 0.5:
                    d = ImageDraw.Draw(img)
                    x = BX[5] + BW // 2
                    y = BASE_Y - REAL[5] * (dec_copies(t) + 0.5)
                    for j in range(8):
                        a = j * 0.8
                        r = 3 + v * 26
                        d.point((x + math.cos(a) * r, y + math.sin(a) * r), fill=SILVER if j % 2 else WHITE)
                    ptext(img, "-1 DUP", int(x - 26), int(y - 14 - v * 12), WHITE, 1)
            walk = clamp(u / 1.4)
            capybara(img, 20 + 110 * ease(walk), LH - 6, t, walk=walk < 1, face=1, glass=True)
            for k, (fur, fur_d) in enumerate(((CAT1, CAT1_D), (CAT3, CAT3_D))):
                cat(img, BX[1 + k * 2] + 9, BASE_Y - REAL[1 + k * 2], t + k, fur, fur_d, walk=False, face=1, glass=False)
            self.laser_cat(img, t, on=False)
        elif i == 4:
            ptext_c(img, "REAL GROWTH", 36, SILVER, 2)
            ptext_c(img, "+5%", 54, GOLD, 5)
            if u > 0.8:
                ptext_c(img, "NOT +320%.", 96, WHITE, 2)
            for k, (fur, fur_d) in enumerate(((CAT1, CAT1_D), (CAT2, CAT2_D), (CAT3, CAT3_D))):
                cat(img, BX[1 + k * 2] + 9, BASE_Y - REAL[1 + k * 2], t + k, fur, fur_d, walk=False, face=1, glass=False)
            capybara(img, 128, LH - 6, t, walk=False, face=-1, glass=True)
        else:
            for k, (fur, fur_d) in enumerate(((CAT1, CAT1_D), (CAT2, CAT2_D), (CAT3, CAT3_D))):
                cat(img, 50 + k * 30, 262, t + k, fur, fur_d, walk=False, face=1, glass=False)
            capybara(img, 148, 262, t, walk=False, face=-1, glass=True)
        full = img.resize((W, H), Image.NEAREST).convert("RGBA")
        if i == 0:
            x, y = line_pts(t)[5]
            pa.pain_rings(full, x * PX, y * PX, clamp(t / 1.4), 0.8)   # біль на піку грудня, не на числі хука
        if i == 2:
            pa.pain_rings(full, W // 2, 300, clamp(u / 1.4))
        if i == 4:
            pa.relief_sweep(full, (150, 300, 930, 560), clamp(u / 1.2))
        if i < 5:
            full.paste(self.lock, (56, 92), self.lock) if i else full.alpha_composite(self.lock, (56, 92))
        else:
            k = ease(u / 0.5)
            lg = self.logo
            full.alpha_composite(lg, (W // 2 - lg.width // 2, int(420 - (1 - k) * 40)))
            lay = Image.new("RGBA", (LW, 40), (0, 0, 0, 0))
            ptext(lay, "BELYAKOVCONSULT.COM", int(LW / 2 - text_w("BELYAKOVCONSULT.COM") / 2), 2, SILVER)
            ptext(lay, "CHECK THE DATA", int(LW / 2 - text_w("CHECK THE DATA") / 2), 18, GOLD)
            ptext(lay, "BEFORE THE DECISION", int(LW / 2 - text_w("BEFORE THE DECISION") / 2), 28, GOLD)
            full.alpha_composite(lay.resize((W, 240), Image.NEAREST), (0, 900))
        full = full.convert("RGB")
        if any(0 <= t - s0 < 0.05 for s0 in S[1:]):
            full = Image.blend(full, Image.new("RGB", full.size, WHITE), 0.12)
        return full


# ---------------------------------------------------------------- звук
def soundtrack(path: Path):
    m = Mix(TOTAL)
    hook = [(76, 1), (79, 1), (84, 1), (79, 1), (81, 2), (79, 1), (76, 1), (74, 2), (72, 2), (76, 2), (79, 4),
            (77, 1), (76, 1), (74, 2), (72, 2), (74, 2), (76, 4)]
    groove(m, 0.0, S[2], ["Am", "F", "C", "G"], BEAT, arp=True, seed=11)
    melody(m, 0.0, S[2], BEAT, hook * 3, gain=0.12)
    for k in range(int((S[3] - S[2]) / BEAT)):
        m.put(tri(midi(33), 0.12), S[2] + 0.3 + k * BEAT, 0.6)
    groove(m, S[3], S[5], ["F", "G", "C", "Am"], BEAT, arp=True, seed=5)
    melody(m, S[4], S[5], BEAT, hook, gain=0.1)
    m.put(crash(3), S[4], 0.3)
    music = m.x / max(1e-9, np.abs(m.x).max()) * 0.6
    fx = Mix(TOTAL)
    for z in ZAPS + [0.0, 1.3]:
        fx.put(sfx_pew(0.3), z, 0.55)
    for z in POPS:
        fx.put(sq(midi(84), 0.08, decay=8), z, 0.4)
        fx.put(sq(midi(79), 0.08, decay=8), z + 0.07, 0.35)
    fx.put(pa.pain(), 0.0, 1.0)
    fx.put(pa.pain(), S[2], 1.0)
    fx.put(pa.relief(), S[4] + 0.05, 1.0)
    fx.put(pa.logo(), S[5] + 0.3, 1.0)
    sfx = fx.x / max(1e-9, np.abs(fx.x).max()) * 0.85
    n = int(TOTAL * SR)
    mix = (music * 0.8 + sfx * 0.6)[:n]
    mix[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))
    mix /= max(1.0, np.abs(mix).max() / 0.95)
    st = np.stack([mix, mix], axis=1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(st, -1, 1) * 32767).astype("<i2").tobytes())


def render(out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    v = Chaos()
    wav = out_dir / "laser-chaos.wav"
    soundtrack(wav)
    v.frame(0.0).save(out_dir / "laser-chaos-9x16-cover.jpg", "JPEG", quality=92)
    mp4 = out_dir / "laser-chaos-9x16.mp4"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-shortest", "-c:v", "libx264", "-preset", "veryfast",
           "-crf", "20", "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p", "-profile:v", "high",
           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-movflags", "+faststart", str(mp4)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        for k in range(int(TOTAL * FPS)):
            proc.stdin.write(v.frame(k / FPS).tobytes())
    finally:
        proc.stdin.close()
        proc.wait()
    wav.unlink(missing_ok=True)
    if proc.returncode:
        raise RuntimeError(f"ffmpeg завершився з кодом {proc.returncode}")
    return mp4


if __name__ == "__main__":
    print(render(Path(sys.argv[1])))
