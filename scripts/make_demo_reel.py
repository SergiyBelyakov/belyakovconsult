"""Освітні моушн-ролики серії «Демо Лабораторії» (з 30.11.2026, тест IG12), 9:16, 24 с, EN і UA.

Стиль креслення (як make_data_arch.py): сітка-блупринт, рамка з мітками; у центрі вікно браузера зі справжньою сторінкою
демо сайту (знімок Playwright), камера наїжджає на потрібні ділянки, рубінова рамка на проблемі, кольору шампань на рішенні.
  0.0   хук на кадрі 0: мітка, велике число з болем керівника, ставка; у вікні вже видно демо; якір болю
  2.4   питання до керівника
  4.8   крок 1: наїзд на ділянку з проблемою (якір болю)
  11.0  крок 2: наїзд на ділянку з рішенням (якір полегшення)
  15.6  результат (якір полегшення), 16.8 висновок
  19.2  фінал: логотип, адреса демо, одна дія, фраза бренду (звуковий логотип)
Музика: фірмові треки make_nightdrive (поле track, сусідні ролики не повторюють мелодію).

Цифри в роликах беруться зі сторінки демо (синтетичні дані, це сказано в кадрі).

Запуск:
  python scripts/make_demo_reel.py --record <demo> [en uk]     знімки сторінки й ділянок у .cache/demo-reel/
  python scripts/make_demo_reel.py <demo> <en|uk> <out.mp4>    рендер
"""
from __future__ import annotations

import json
import math
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brand  # noqa: E402
import make_nightdrive as nd  # noqa: E402
import premium_anchors as pa  # noqa: E402
from make_data_arch import blueprint, frame_marks  # noqa: E402
from make_nightdrive import CHAMPAGNE, GRAPHITE, RUBY, SILVER, WHITE, bwrap, clamp, comp, ease, tracked  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "demo-reel"
W, H, FPS = 1080, 1920, 30
TOTAL = 24.0
T_Q, T_S1, T_S2, T_RES, T_TAKE, T_END = 2.4, 4.8, 11.0, 15.6, 16.8, 19.2
PAGE_W, DPR = 1280, 2
SX0, SY0, SW, SH, BAR_H = 40, 760, 1000, 860, 44           # вікно браузера в кадрі
VX0, VY0, VW, VH = SX0, SY0 + BAR_H, SW, SH - BAR_H        # область сторінки
RATIO = VW / VH

# focus: текст англійської сторінки, від якого шукається картка (предок не вужчий за minw і не нижчий за minh);
# sub: частка картки (x0, y0, x1, y1), якщо треба показати лише її частину. Українська сторінка має ту саму будову,
# тож ділянка в UA знаходиться за тим самим шляхом у DOM.
DEMOS = {
    "sales-margin": {
        "path": "/cases/sales-margin/", "track": 4,
        "focus": {"kpi": {"text": "Gross margin", "minw": 900, "minh": 120},
                  "s1": {"text": "Profit bridge", "minw": 380, "minh": 300},
                  "s2": {"text": "What happened to profit", "minw": 500, "minh": 300}},
        "shots": {"q": "kpi", "s1": "s1", "s2": "s2", "result": "s1"},
        "en": dict(
            hook=("REVENUE +15%  ·  GROSS PROFIT", "+1%", "Revenue grew 15%. Gross profit barely moved."),
            q=("Where did the growth go?", "A live demo on synthetic data."),
            s1=("STEP 1 OF 2", "Split the change", "Volume, mix, price, cost, new and lost items. Cost took more than price added."),
            s2=("STEP 2 OF 2", "Name the causes", "Discounts grew from 14.5% to 18.1%. Purchasing outran list prices."),
            result=("RESULT", "Every factor", "The effects add up exactly to the change in profit."),
            take=("Revenue growth", "is not profit growth."),
            end="Send this to whoever signs off the sales plan."),
        "uk": dict(
            hook=("ВИРУЧКА +15%  ·  ВАЛОВИЙ ПРИБУТОК", "+1%", "Виручка зросла на 15%. Валовий прибуток майже не змінився."),
            q=("Куди поділося зростання?", "Живе демо на синтетичних даних."),
            s1=("КРОК 1 / 2", "Розкладіть зміну", "Обсяг, структура, ціна, собівартість, нові й втрачені позиції. Собівартість забрала більше, ніж дала ціна."),
            s2=("КРОК 2 / 2", "Назвіть причини", "Знижки зросли з 14,5% до 18,1%. Закупівля дорожчала швидше за прайс."),
            result=("РЕЗУЛЬТАТ", "Кожен чинник", "Ефекти точно складаються у зміну прибутку."),
            take=("Зростання виручки", "ще не зростання прибутку."),
            end="Перешліть тому, хто затверджує план продажів."),
    },
    "fraud-analytics": {
        "path": "/cases/fraud-analytics/", "track": 1,
        "focus": {"kpi": {"text": "Sent to review", "minw": 900, "minh": 100},
                  "models": {"text": "Three models at the same review capacity", "minw": 300, "minh": 200},
                  "schemes": {"text": "Schemes: how much reaches the queue", "minw": 500, "minh": 200}},
        "shots": {"q": "kpi", "s1": "models", "s2": "schemes", "result": "kpi"},
        "en": dict(
            hook=("SOCIAL PAYMENTS  ·  12,000 RECIPIENTS", "3%", "That is all your team can review in a year. 360 cases."),
            q=("Which 360 cases go to review?", "Rules, a model, or both."),
            s1=("STEP 1 OF 2", "Test the rules", "At the same capacity rules reach 40% of fraud. A model reaches 60%."),
            s2=("STEP 2 OF 2", "See the schemes", "Networks on shared accounts: 90 of 107 cases reach the queue."),
            result=("RESULT", "UAH 5.6m", "Net benefit a year in the demo: recovered minus review cost."),
            take=("Review capacity is fixed.", "Aim it with a model."),
            end="Send this to whoever plans payment audits."),
        "uk": dict(
            hook=("СОЦІАЛЬНІ ВИПЛАТИ  ·  12 000 ОТРИМУВАЧІВ", "3%", "Стільки команда встигає перевірити за рік. 360 випадків."),
            q=("Які 360 випадків іти на перевірку?", "Правила, модель чи обидва."),
            s1=("КРОК 1 / 2", "Перевірте правила", "При тому самому обсязі правила знаходять 40% шахрайства. Модель 60%."),
            s2=("КРОК 2 / 2", "Подивіться на схеми", "Мережі на спільних рахунках: 90 зі 107 випадків потрапляють у чергу."),
            result=("РЕЗУЛЬТАТ", "5,6 млн грн", "Чиста вигода за рік у демо: повернуто мінус вартість перевірок."),
            take=("Обсяг перевірок не росте.", "Націлюйте його моделлю."),
            end="Перешліть тому, хто планує перевірки виплат."),
    },
    "forecast-models": {
        "path": "/cases/forecast-models/", "track": 2,
        "focus": {"top": {"text": "22 forecasting models", "minw": 900, "minh": 80},
                  "base": {"text": "Seasonal naive", "minw": 900, "minh": 200},
                  "fair": {"text": "MASE on the cards is not a ranking", "minw": 600, "minh": 60}},
        "shots": {"q": "top", "s1": "base", "s2": "fair", "result": "base"},
        "en": dict(
            hook=("FORECAST FOR THE BUDGET", "1 number", "No range, no baseline. Would you sign a budget on it?"),
            q=("Is your forecast better than doing nothing?", "22 models, one honest test."),
            s1=("STEP 1 OF 2", "Beat the baseline", "Every model is first compared with the naive forecast: tomorrow equals today."),
            s2=("STEP 2 OF 2", "Compare fairly", "Same series, same horizon, repeated tests over several time windows."),
            result=("RESULT", "A range", "A forecast with an interval and an error you have measured."),
            take=("Test the forecast", "before you budget on it."),
            end="Send this to whoever builds your sales forecast."),
        "uk": dict(
            hook=("ПРОГНОЗ ДЛЯ БЮДЖЕТУ", "1 число", "Без діапазону і без орієнтира. Ви б підписали під ним бюджет?"),
            q=("Ваш прогноз кращий, ніж нічого не робити?", "22 моделі, одна чесна перевірка."),
            s1=("КРОК 1 / 2", "Обіграйте орієнтир", "Кожну модель спершу порівнюють із наївним прогнозом: завтра як сьогодні."),
            s2=("КРОК 2 / 2", "Порівнюйте чесно", "Спільний ряд, однаковий горизонт і повторні перевірки на кількох відрізках часу."),
            result=("РЕЗУЛЬТАТ", "Діапазон", "Прогноз з інтервалом і виміряною похибкою."),
            take=("Перевірте прогноз,", "перш ніж будувати бюджет."),
            end="Перешліть тому, хто робить прогноз продажів."),
    },
    "executive-dashboard": {
        "path": "/cases/executive-dashboard/", "track": 0,
        "focus": {"kpi": {"text": "Cash runway", "minw": 900, "minh": 150},
                  "p1": {"text": "Cash gets stuck in receivables", "minw": 500, "minh": 150, "sub": (0, 0, 1, 0.62)},
                  "try": {"text": "Cash gets stuck in receivables", "minw": 500, "minh": 150, "sub": (0, 0.45, 1, 1)}},
        "shots": {"q": "kpi", "s1": "p1", "s2": "try", "result": "kpi"},
        "en": dict(
            hook=("OCTOBER  ·  A FICTIONAL MANUFACTURER", "−9.8%", "EBITDA year to date. Revenue is up 8.5%."),
            q=("What needs your attention first?", "Five measures, three problems."),
            s1=("STEP 1 OF 2", "Find the cause", "Cash is stuck in receivables: DSO 63 days against 45 a year ago."),
            s2=("STEP 2 OF 2", "Test the decision", "Collect client A receivables: the lowest cash point rises by UAH 19.3m."),
            result=("RESULT", "3 decisions", "Each problem has a cause, a confidence level and a calculated effect."),
            take=("A dashboard should end", "with a decision."),
            end="Send this to whoever prepares your board pack."),
        "uk": dict(
            hook=("ЖОВТЕНЬ  ·  УМОВНА ВИРОБНИЧА КОМПАНІЯ", "−9,8%", "EBITDA з початку року. Виручка при цьому +8,5%."),
            q=("Що потребує вашої уваги першим?", "П'ять показників, три проблеми."),
            s1=("КРОК 1 / 2", "Знайдіть причину", "Гроші осідають у дебіторці: DSO 63 дні проти 45 рік тому."),
            s2=("КРОК 2 / 2", "Перевірте рішення", "Повернути дебіторку клієнта А: найнижча точка грошей +19,3 млн грн."),
            result=("РЕЗУЛЬТАТ", "3 рішення", "Кожна проблема має причину, рівень упевненості й розрахований ефект."),
            take=("Дашборд має закінчуватися", "рішенням."),
            end="Перешліть тому, хто готує матеріали для ради."),
    },
    "anomaly-detection": {
        "path": "/cases/anomaly-detection/", "track": 3,
        "focus": {"dash": {"text": "Drag to rotate", "minw": 900, "minh": 400},
                  "method": {"text": "Deviation threshold", "minw": 900, "minh": 100},
                  "groups": {"text": "All groups", "minw": 600, "minh": 30}},
        "shots": {"q": "dash", "s1": "dash", "s2": "method", "result": "dash"},
        "en": dict(
            hook=("PAYMENTS FOR THE YEAR  ·  REPORT IS GREEN", "+0.3%", "Spend against plan. 5,897 payments inside it."),
            q=("What can a green report hide?", "No month is more than 5% off plan."),
            s1=("STEP 1 OF 2", "Break it into records", "Every bar is made of payments. Look at them, not at the total."),
            s2=("STEP 2 OF 2", "Explain each signal", "Off-hours, new counterparty, round amount: each flag shows which feature is rare."),
            result=("RESULT", "117 signals", "Out of 5,897 payments, each with a reason to check."),
            take=("Green totals can hide", "red records."),
            gain="Check 117 payments instead of 5,897, each with its reason.",
            end="Tell me how many payments your team checks by hand."),
        "uk": dict(
            hook=("ПЛАТЕЖІ ЗА РІК  ·  ЗВІТ ЗЕЛЕНИЙ", "+0,3%", "Витрати проти плану. Всередині 5 897 платежів."),
            q=("Що може ховати зелений звіт?", "Жоден місяць не відхиляється від плану більше ніж на 5%."),
            s1=("КРОК 1 / 2", "Розкладіть на записи", "Кожен стовпчик складається з платежів. Дивіться на них, а не на підсумок."),
            s2=("КРОК 2 / 2", "Поясніть кожен сигнал", "Неробочий час, новий контрагент, кругла сума: кожна позначка показує рідкісну ознаку."),
            result=("РЕЗУЛЬТАТ", "117 сигналів", "З 5 897 платежів, кожен з причиною для перевірки."),
            take=("Зелений підсумок може ховати", "червоні записи."),
            gain="Перевіряєте 117 платежів замість 5 897, і кожен з причиною.",
            end="Напишіть, скільки платежів ваша команда перевіряє вручну."),
    },
}
LABELS = {"en": {"demo": "LIVE DEMO  ·  SYNTHETIC DATA", "try": "TRY THE DEMO YOURSELF"},
          "uk": {"demo": "ЖИВЕ ДЕМО  ·  СИНТЕТИЧНІ ДАНІ", "try": "СПРОБУЙТЕ ДЕМО САМІ"}}


def url_of(demo, lang):
    return "belyakovconsult.com" + ("/en" if lang == "en" else "") + DEMOS[demo]["path"].rstrip("/")


# ---------------------------------------------------------------- запис сторінки демо
JS_FIND = """([text, minw, minh]) => {
  const own = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
  const hits = [...document.querySelectorAll('body *')].filter(e => own(e).toLowerCase().startsWith(text.toLowerCase()) && !e.closest('nav, aside'));
  const pageArea = document.body.scrollWidth * document.body.scrollHeight;
  let best = null, bestArea = Infinity;
  for (const h of hits) {
    let e = h;
    while (e.parentElement && e !== document.body) {
      const r = e.getBoundingClientRect();
      if (r.width >= minw && r.height >= minh) break;
      e = e.parentElement;
    }
    const r = e.getBoundingClientRect(), area = r.width * r.height;
    if (e !== document.body && area < 0.5 * pageArea && area < bestArea) { best = e; bestArea = area; }
  }
  if (!best) return null;
  const path = [];
  for (let x = best; x && x !== document.body; x = x.parentElement) path.unshift([...x.parentElement.children].indexOf(x));
  return path;
}"""
JS_BOX = """(path) => {
  let e = document.body;
  for (const i of path) { e = e && e.children[i]; }
  if (!e) return null;
  const r = e.getBoundingClientRect();
  return [r.left + scrollX, r.top + scrollY, r.width, r.height];
}"""


def record(demo, langs=("en", "uk")):
    from playwright.sync_api import sync_playwright
    import socket
    CACHE.mkdir(parents=True, exist_ok=True)
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1"], cwd=ROOT / "site",
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    spec = DEMOS[demo]
    paths = {}
    try:
        import time
        time.sleep(0.8)
        with sync_playwright() as p:
            b = p.chromium.launch()
            for lang in ["en"] + [x for x in langs if x != "en"]:
                pg = b.new_page(viewport={"width": PAGE_W, "height": 900}, device_scale_factor=DPR)
                pg.goto(f"http://127.0.0.1:{port}" + ("/en" if lang == "en" else "") + spec["path"], wait_until="networkidle")
                pg.wait_for_timeout(3500)
                if lang == "en":
                    for name, f in spec["focus"].items():
                        paths[name] = pg.evaluate(JS_FIND, [f["text"], f["minw"], f["minh"]])
                        if not paths[name]:
                            raise SystemExit(f"{demo}: не знайдено «{f['text']}»")
                boxes = {name: pg.evaluate(JS_BOX, path) for name, path in paths.items()}
                pg.evaluate("window.scrollTo(0, 0)")
                pg.wait_for_timeout(500)
                pg.screenshot(path=str(CACHE / f"{demo}-{lang}.jpg"), full_page=True, type="jpeg", quality=90)
                (CACHE / f"{demo}-{lang}.json").write_text(json.dumps(boxes, indent=1))
                print(demo, lang, boxes)
                pg.close()
            b.close()
    finally:
        srv.terminate()


# ---------------------------------------------------------------- камера
def F(kind, size):
    return brand.font(kind, size)


def fit(kind, size, text, maxw, minsize=24):
    while size > minsize and F(kind, size).getlength(text) > maxw:
        size -= 2
    return F(kind, size)


def seg(u, a, d=0.35):
    return ease((u - a) / d)


def cam_for(box, page_h, pad=1.12, minw=560):
    if box is None:
        w = PAGE_W
        return (PAGE_W / 2, w / RATIO / 2, w)
    x, y, bw, bh = box
    w = max(bw * pad, bh * pad * RATIO, minw)
    w = min(w, PAGE_W)
    h = w / RATIO
    cx = min(max(x + bw / 2, w / 2), PAGE_W - w / 2)
    cy = min(max(y + bh / 2, h / 2), page_h - h / 2)
    return (cx, cy, w)


class Film:
    def __init__(self, demo, lang):
        self.demo, self.lang = demo, lang
        spec = DEMOS[demo]
        self.T = spec[lang]
        self.L = LABELS[lang]
        self.page = Image.open(CACHE / f"{demo}-{lang}.jpg").convert("RGB")
        self.half = self.page.resize((self.page.width // 2, self.page.height // 2), Image.LANCZOS)
        self.page_h = self.page.height / DPR
        boxes = json.loads((CACHE / f"{demo}-{lang}.json").read_text())
        self.box = {}
        for name, f in spec["focus"].items():
            x, y, bw, bh = boxes[name]
            if f.get("sub"):
                a, b, c, d = f["sub"]
                x, y, bw, bh = x + bw * a, y + bh * b, bw * (c - a), bh * (d - b)
            self.box[name] = (x, y, bw, bh)
        sh = spec["shots"]
        hero = cam_for(None, self.page_h)
        self.keys = [(0.0, hero), (T_Q, cam_for(self.box[sh["q"]], self.page_h, 1.06, 900)),
                     (T_S1, cam_for(self.box[sh["s1"]], self.page_h)), (T_S2, cam_for(self.box[sh["s2"]], self.page_h)),
                     (T_RES, cam_for(self.box[sh["result"]], self.page_h, 1.2, 800)),
                     (T_TAKE, (hero[0], hero[1], hero[2]))]
        self.hl = [(T_S1 + 0.55, T_S2 - 0.1, self.box[sh["s1"]], RUBY), (T_S2 + 0.55, T_RES - 0.05, self.box[sh["s2"]], CHAMPAGNE)]
        self.bg = blueprint()
        self.lock = brand.lockup(52)
        self.logo = brand.logo(200)
        yy, xx = np.mgrid[0:H, 0:W]
        v = 1 - 0.45 * np.clip((np.hypot((xx - 540) / 760, (yy - 1000) / 1250) - 0.55) / 0.6, 0, 1) ** 1.6
        self.vig = v[..., None].astype(np.float32)
        rng = np.random.default_rng(11)
        self.grain = np.repeat(np.repeat(rng.normal(0, 2.4, (H // 2, W // 2, 1)).astype(np.float32), 2, 0), 2, 1)
        self.chrome = self.make_chrome()

    def cam(self, t):
        """Камера: перехід 0.8 с від попереднього кадру до поточного і повільний наїзд у межах сегмента."""
        i = max(j for j, (tk, _) in enumerate(self.keys) if tk <= t)
        t0, cur = self.keys[i]
        t1 = self.keys[i + 1][0] if i + 1 < len(self.keys) else TOTAL
        prev = self.keys[i - 1][1] if i else cur
        prev = (prev[0], prev[1], prev[2] * (0.965 if i else 1.0))   # попередній сегмент закінчився з наїздом
        u = ease((t - t0) / 0.8) if i else 1.0
        c = [prev[q] + (cur[q] - prev[q]) * u for q in range(3)]
        drift = 1 - 0.035 * clamp((t - t0) / (t1 - t0))
        return c[0], c[1], c[2] * drift

    def make_chrome(self):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        d.rounded_rectangle([SX0 - 2, SY0 - 2, SX0 + SW + 2, SY0 + SH + 2], 22, outline=(*SILVER, 110), width=2)
        d.rounded_rectangle([SX0, SY0, SX0 + SW, SY0 + BAR_H + 10], 20, fill=(24, 28, 38, 255))
        for i, col in enumerate(((255, 95, 87), (254, 188, 46), (40, 200, 64))):
            d.ellipse([SX0 + 22 + i * 24, SY0 + 16, SX0 + 34 + i * 24, SY0 + 28], fill=(*col, 200))
        u = url_of(self.demo, self.lang)
        f = fit("body", 24, u, 640)
        d.rounded_rectangle([SX0 + 120, SY0 + 8, SX0 + SW - 30, SY0 + 36], 14, fill=(255, 255, 255, 18))
        d.text((SX0 + 140, SY0 + 22), u, font=f, fill=(*SILVER, 230), anchor="lm")
        return lay

    def screen(self, fr, t):
        cx, cy, w = self.cam(t)
        h = w / RATIO
        x0, y0 = cx - w / 2, cy - h / 2
        scale = w * DPR / VW
        src, k = (self.half, 1) if scale > 1.6 else (self.page, DPR)
        view = src.transform((VW, VH), Image.EXTENT, (x0 * k, y0 * k, (x0 + w) * k, (y0 + h) * k), Image.BILINEAR)
        mask = Image.new("L", (VW, VH), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, -30, VW - 1, VH - 1], 20, fill=255)
        fr.paste(view, (VX0, VY0), mask)
        fr.alpha_composite(self.chrome)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        for a, b, box, col in self.hl:
            if not (a <= t < b):
                continue
            k = seg(t, a, 0.35) * (1 - seg(t, b - 0.3, 0.3))
            bx, by, bw, bh = box
            px = lambda X: VX0 + (X - x0) / w * VW                     # noqa: E731
            py = lambda Y: VY0 + (Y - y0) / h * VH                     # noqa: E731
            r = [max(VX0 + 6, px(bx - 6)), max(VY0 + 6, py(by - 6)), min(VX0 + VW - 6, px(bx + bw + 6)), min(VY0 + VH - 6, py(by + bh + 6))]
            pulse = 0.8 + 0.2 * math.sin((t - a) * 6)
            d.rounded_rectangle(r, 14, outline=(*col, int(255 * k * pulse)), width=5)
            L = 34
            for (xx, yy, sx, sy) in ((r[0], r[1], 1, 1), (r[2], r[1], -1, 1), (r[0], r[3], 1, -1), (r[2], r[3], -1, -1)):
                d.line([xx, yy + sy * L, xx, yy, xx + sx * L, yy], fill=(*col, int(255 * k)), width=8)
        fr.alpha_composite(lay)
        return (VX0, VY0, VX0 + VW, VY0 + VH)

    def header(self, d, label, title, sub, a, dy=0.0, size=84):
        tracked(d, label, F("body-semi", 28), 540, 262 + dy, (*RUBY, int(255 * a)), 7)
        ft = fit("head", size, title, 960, 50)
        lines = bwrap(title, ft, 960) if ft.getlength(title) > 960 else [title]
        y = 302 + dy
        for ln in lines[:2]:
            d.text((540, y), ln, font=ft, fill=(*WHITE, int(255 * a)), anchor="ma")
            y += ft.size + 10
        y += 16
        fs = F("body", 38)
        for ln in bwrap(sub, fs, 940)[:3]:
            d.text((540, y), ln, font=fs, fill=(*SILVER, int(255 * a)), anchor="ma")
            y += 48

    def hook(self, d, a):
        T = self.T["hook"]
        tracked(d, T[0], fit("body-semi", 30, T[0], 960, 20), 540, 262, (*RUBY, int(255 * a)), 7)
        fh = fit("head", 200, T[1], 960, 110)
        d.text((540, 300), T[1], font=fh, fill=(*WHITE, int(255 * a)), anchor="ma")
        fs = F("body", 42)
        y = 300 + fh.size + 40
        for ln in bwrap(T[2], fs, 960)[:2]:
            d.text((540, y), ln, font=fs, fill=(*SILVER, int(255 * a)), anchor="ma")
            y += 54

    def end(self, fr, t):
        u = t - T_END
        fr.alpha_composite(Image.new("RGBA", (W, H), (*GRAPHITE, int(225 * ease(u / 0.5)))))
        k = ease((u - 0.2) / 0.5)
        comp(fr, self.logo, W / 2 - self.logo.width / 2, 560 + (1 - k) * 30, k)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        k2 = ease((u - 0.45) / 0.5)
        y = 860 + (1 - k2) * 20
        if self.T.get("gain"):                                # логіка цінності (10.12.2026): що зміниться і скільки часу звільнить
            y -= 70
            for ln in bwrap(self.T["gain"], F("body-semi", 44), 920):
                d.text((540, y), ln, font=F("body-semi", 44), fill=(*CHAMPAGNE, int(255 * k2)), anchor="ma")
                y += 58
            y += 28
        for ln in bwrap(self.T["end"], F("body", 46), 900):
            d.text((540, y), ln, font=F("body", 46), fill=(*WHITE, int(255 * k2)), anchor="ma")
            y += 62
        k3 = ease((u - 0.75) / 0.5)
        d.line([540 - 60 * k3, y + 26, 540 + 60 * k3, y + 26], fill=(*RUBY, int(255 * k3)), width=3)
        tracked(d, self.L["try"], F("body-semi", 26), 540, y + 52, (*SILVER, int(230 * k3)), 5)
        u_txt = url_of(self.demo, self.lang)
        d.text((540, y + 96), u_txt, font=fit("body-semi", 36, u_txt, 940), fill=(*WHITE, int(255 * k3)), anchor="ma")
        k4 = ease((u - 1.0) / 0.5)
        tracked(d, pa.TAGLINE[self.lang], F("body-semi", 26), 540, y + 176, (*pa.CHAMPAGNE, int(235 * k4)), 5)
        fr.alpha_composite(lay)

    def frame(self, t):
        ox, oy = int(150 - (t * 7) % 150), int(150 - (t * 4) % 150)
        fr = self.bg.crop((ox, oy, ox + W, oy + H))
        frame_marks(fr)
        sbox = self.screen(fr, min(t, T_END + 0.4))
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        fade = 0.3
        if t < T_Q:                                     # хук: повністю видно з кадру 0
            self.hook(d, 1 - seg(t, T_Q - fade, fade))
        elif t < T_S1:
            a = seg(t, T_Q, fade) * (1 - seg(t, T_S1 - fade, fade))
            self.header(d, self.T["hook"][0], self.T["q"][0], self.T["q"][1], a, (1 - seg(t, T_Q, 0.4)) * 20, 76)
        elif t < T_S2:
            a = seg(t, T_S1, fade) * (1 - seg(t, T_S2 - fade, fade))
            self.header(d, *self.T["s1"], a, (1 - seg(t, T_S1, 0.4)) * 20)
        elif t < T_RES:
            a = seg(t, T_S2, fade) * (1 - seg(t, T_RES - fade, fade))
            self.header(d, *self.T["s2"], a, (1 - seg(t, T_S2, 0.4)) * 20)
        elif t < T_TAKE:
            a = seg(t, T_RES, fade) * (1 - seg(t, T_TAKE - fade, fade))
            r = self.T["result"]
            tracked(d, r[0], F("body-semi", 28), 540, 262, (*CHAMPAGNE, int(255 * a)), 7)
            fb = fit("head", 130, r[1], 960, 70)
            d.text((540, 300), r[1], font=fb, fill=(*WHITE, int(255 * a)), anchor="ma")
            y = 300 + fb.size + 30
            for ln in bwrap(r[2], F("body", 38), 940)[:2]:
                d.text((540, y), ln, font=F("body", 38), fill=(*SILVER, int(255 * a)), anchor="ma")
                y += 48
        elif t < T_END:
            a = seg(t, T_TAKE, fade)
            l1, l2 = self.T["take"]
            f1 = fit("head", 80, l1, 960, 48)
            f2 = fit("head", 80, l2, 960, 48)
            fs = min(f1.size, f2.size)
            d.text((540, 330), l1, font=F("head", fs), fill=(*WHITE, int(255 * a)), anchor="ma")
            d.text((540, 330 + fs + 14), l2, font=F("head", fs), fill=(*RUBY, int(255 * a)), anchor="ma")
        # підпис під вікном
        tracked(d, self.L["demo"], F("body-semi", 24), 540, 1662, (*CHAMPAGNE, 210), 6)
        n = 4
        cur = 0 if t < T_S1 else 1 if t < T_S2 else 2 if t < T_RES else 3
        for i in range(n):
            x = 540 + (i - (n - 1) / 2) * 44
            d.rounded_rectangle([x - 14, 1712, x + 14, 1718], 3, fill=(*(RUBY if i == cur else SILVER), 255 if i == cur else 90))
        if t < 0.8:                                     # якір болю на хуку, під числом (кільця за текстом)
            pa.pain_rings(fr, 540, 400, t / 0.8, 1.0)
        fr.alpha_composite(lay)
        p1 = T_S1 + 0.6                                 # якір болю на проблемі кроку 1
        if p1 <= t < p1 + 0.8:
            pa.pain_rings(fr, (sbox[0] + sbox[2]) / 2, (sbox[1] + sbox[3]) / 2, (t - p1) / 0.8, 0.8)
        for r0 in (T_S2 + 0.6, T_RES):                  # якір полегшення на рішенні й результаті
            if r0 <= t < r0 + 0.9:
                pa.relief_sweep(fr, sbox, (t - r0) / 0.9)
        if t >= T_END:
            self.end(fr, t)
        else:
            fr.alpha_composite(self.lock, (72, 116))
        a = np.asarray(fr.convert("RGB"), np.float32) * self.vig
        a += self.grain
        return np.clip(a, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- звук
def sfx(dry, send):
    dry.put(pa.pain(), 0.0, 0.5)
    for t0 in (T_Q, T_S1, T_S2, T_RES):
        dry.put(nd.scan_sfx(), t0 - 0.35, 0.1, pan=0.2)
    for t0 in (T_S1 + 0.55, T_S2 + 0.55):
        for k in range(2):
            dry.put(nd.tick_sfx(1700 + 300 * k), t0 + k * 0.08, 0.07)
    dry.put(pa.pain(), T_S1 + 0.6, 0.32)
    dry.put(pa.relief(), T_S2 + 0.6, 0.22, pan=0.1)
    dry.put(pa.relief(), T_RES, 0.32, pan=0.1)
    send.put(pa.logo(), T_END + 0.45, 0.38)


_F = None


def _init(demo, lang):
    global _F
    _F = Film(demo, lang)


def _frame(k):
    return _F.frame(k / FPS).tobytes()


def render(demo, lang, out: Path):
    out.parent.mkdir(parents=True, exist_ok=True)
    if not (CACHE / f"{demo}-{lang}.jpg").exists():
        record(demo, (lang,))
    wav = out.with_suffix(".wav")
    nd.soundtrack(wav, sfx, 0, DEMOS[demo]["track"])
    Image.fromarray(Film(demo, lang).frame(0.0)).save(out.with_name(out.stem + "-cover.jpg"), "JPEG", quality=92)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "21",
           "-maxrate", "4500k", "-bufsize", "9M", "-pix_fmt", "yuv420p", "-profile:v", "high",
           "-af", "loudnorm=I=-14:TP=-1.0:LRA=9", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", f"{TOTAL}",
           "-movflags", "+faststart", str(out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        with Pool(2, initializer=_init, initargs=(demo, lang)) as pool:
            for buf in pool.imap(_frame, range(int(TOTAL * FPS)), chunksize=8):
                proc.stdin.write(buf)
    finally:
        proc.stdin.close()
        proc.wait()
    wav.unlink(missing_ok=True)
    if proc.returncode:
        raise RuntimeError(f"ffmpeg завершився з кодом {proc.returncode}")
    return out


if __name__ == "__main__":
    if sys.argv[1] == "--record":
        record(sys.argv[2], tuple(sys.argv[3:]) or ("en", "uk"))
    else:
        print(render(sys.argv[1], sys.argv[2], Path(sys.argv[3])))
