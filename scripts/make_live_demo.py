"""Живі демонстрації демо сайту для Reels і Shorts (з 02.12.2026), 9:16, 24 с, EN і UA.

Записується справжня сторінка демо в мобільному вигляді (432×768 CSS px, щільність 2.5 = рівно 1080×1920, без обрізання):
сценарій натискає кнопки, гортає й відтворює, після кожної дії знімаються стани сторінки. Ролик показує ці стани на весь
екран з дотиком у місці натискання, плавним наїздом і перетіканням між станами, підписом кроку на склі внизу.
  0.0   хук на кадрі 0 поверх живого демо (мітка, велике число чи слово, ставка) і якір болю
  2.4   кроки сценарію рівними частинами до 19.2 (крок result: якір полегшення)
  19.2  фінал: логотип, адреса демо, одна дія, фраза бренду (звуковий логотип)
Цифри в підписах беруться лише зі сторінки демо; що дані синтетичні чи модель спрощена, сказано в кадрі.

Запуск (сайт має бути доступний за адресою BASE, напр. `python -m http.server 8765 -d site`):
  python scripts/make_live_demo.py --record <сценарій> [en uk]    стани сторінки в .cache/live-demo/
  python scripts/make_live_demo.py <сценарій> <en|uk> <out.mp4>    рендер (сам запише стани, якщо їх ще немає)
  python scripts/make_live_demo.py --list                          сценарії
  python scripts/make_live_demo.py --cards <demo> <en|uk> <папка> "<гачок обкладинки>" <орієнтир> [<орієнтир> ...]
        карусель Instagram 1080×1350 (4:5, без обрізання): знімок сторінки /cases/<demo>/ на кожному орієнтирі
        (число px або початок тексту), перша картка з гачком і брендом, файли card-1.jpg .. card-N.jpg.
        Орієнтир «click:<текст кнопки>», «select:<значення>» чи «wait:<мс>» лише виконує дію без картки (05.12.2026);
        --start <N> перед аргументами нумерує картки з N (кілька демо в одній каруселі).
"""
from __future__ import annotations

import base64
import json
import math
import os
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import brand  # noqa: E402
import make_nightdrive as nd  # noqa: E402
import premium_anchors as pa  # noqa: E402
from make_nightdrive import CHAMPAGNE, GRAPHITE, RUBY, SILVER, WHITE, bwrap, clamp, comp, ease, tracked  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "live-demo"
BASE = os.environ.get("LIVE_DEMO_BASE", "http://localhost:8765")
W, H, FPS = 1080, 1920, 30
TOTAL, T_HOOK, T_END = 24.0, 2.4, 19.2
VW, VH, DPR = 432, 768, 2.5

# Сценарій: path (сторінка демо без /en), track (мелодія make_nightdrive), start (дії до першого кадру),
# steps: [{act: [дії], shots: кількість знімків через gap мс, cap: {en: (мітка, текст), uk: (...)}, result: bool}],
# gain за мовами (необов'язково, 10.12.2026): у фінальній картці над дією, що перестане боліти і скільки часу звільнить,
# лише з чесних чисел сторінки демо. hook і end за мовами. Дії: ("click", {"en": текст, "uk": текст}), ("scroll", текст-орієнтир або число px),
# ("wait", мс), ("mouse", (x, y)) перемістити курсор без натискання, ("hover", {"en": підпис, "uk": підпис, "in": ".css"}) навести на підпис у SVG, ("select", значення option) обрати пункт у списку
# <select>, де є такий option (05.12.2026), ("range", (aria-label повзунка, значення)) довести повзунок до значення
# справжніми подіями миші й клавіш (06.12.2026), ("slider", (aria-label, значення)) те саме для ARIA-повзунка
# [role=slider] без input, напр. година доби на мостах (10.12.2026). Текст кнопки шукається як початок видимого тексту кнопки; кортеж
# (текст, N) натискає N-ту (з нуля) з кількох однакових кнопок, напр. «Відкрити в диспетчерській» (07.12.2026).
SCEN = {
    # Тиждень 11-17.01.2027, перший за новим графіком (plans/cadence-2027.yml). Вт 12.01, «Місто в цифрах»: Південний міст, 08:00.
    # «Якщо перекрити» і «модель» стоять у гачку, щоб сценарій не прочитали як новину про справжнє перекриття.
    "bridges-south-closed": {
        "path": "/cases/kyiv-bridges/", "track": 4,
        "start": [("scroll", 900), ("wait", 500), ("click", {"en": "Osokorky → Teremky", "uk": "Осокорки → Теремки"}), ("wait", 1500), ("scroll", 400), ("wait", 1200)],
        "steps": [
            {"act": [("scroll", {"en": "left → right", "uk": "лівий → правий"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("OSOKORKY TO TEREMKY  ·  08:00", "All six bridges open: fastest via South Bridge, 39 min."),
                     "uk": ("ОСОКОРКИ, ТЕРЕМКИ  ·  08:00", "Усі шість мостів відкриті: найшвидше Південним, 39 хв.")}},
            {"act": [("click", {"en": "South: 39", "uk": "Південний: 39"}), ("wait", 2500), ("scroll", {"en": "left → right", "uk": "лівий → правий"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("CLOSE SOUTH BRIDGE", "The route moves to Darnytskyi Bridge: 50 min, +11."),
                     "uk": ("ПЕРЕКРИВАЄМО ПІВДЕННИЙ", "Маршрут іде Дарницьким мостом: 50 хв, +11.")}},
            {"act": [("scroll", {"en": "Bridge load", "uk": "Завантаження мостів"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("WHERE THE CARS GO", "Darnytskyi 69% → 111% of capacity. All five remaining bridges are over the limit."),
                     "uk": ("КУДИ ПОЇХАЛИ АВТО", "Дарницький 69% → 111% пропускної здатності. Усі п'ять мостів, що лишилися, понад межею.")}},
            {"act": [("scroll", {"en": "Average trip across the Dnipro\n", "uk": "Середня поїздка через Дніпро\n"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("THE WHOLE CITY", "Cars queuing 1,474 → 4,249. The average trip across the Dnipro is 7 min longer."),
                     "uk": ("УСЕ МІСТО", "Авто в чергах 1 474 → 4 249. Середня поїздка через Дніпро довша на 7 хв.")}},
        ],
        "hook": {"en": ("WHAT IF SOUTH BRIDGE CLOSES  ·  MODEL", "+11 MIN", "to one morning drive across Kyiv, 08:00. Check what it does to yours."),
                 "uk": ("ЯКЩО ПЕРЕКРИТИ ПІВДЕННИЙ МІСТ  ·  МОДЕЛЬ", "+11 ХВ", "до дороги з Осокорків на Теремки о 08:00. А скільки до вашої?")},
        "note": {"en": "Teaching model on open data, not a traffic report", "uk": "Навчальна модель на відкритих даних, не новина про рух"},
        "gain": {"en": "The detour is known before you leave home: pick a route, close a bridge, see the minutes.",
                 "uk": "Об'їзд відомий до виїзду з дому: оберіть маршрут, перекрийте міст і побачите хвилини."},
        "end": {"en": "Which bridge do you cross in the morning?", "uk": "Яким мостом ви їздите вранці?"},
    },
    # Чт 14.01, «Гроші без ілюзій»: січневі знижки. Повзунок ціни в демо має межу −5%, тож беремо саме її, а не 20%.
    "sales-price-cut": {
        "path": "/cases/sales-margin/#scenario", "track": 1,
        "start": [("wait", 800), ("click", {"en": "Reset", "uk": "Скинути"}), ("wait", 900),
                  ("range", ({"en": "Extra price change", "uk": "Додаткова зміна цін"}, -0.05)), ("wait", 1500), ("mouse", (420, 6)),
                  ("scroll", {"en": "From actual profit", "uk": "Від фактичного прибутку"}), ("wait", 1000)],
        "steps": [
            {"act": [("scroll", {"en": "Extra price change", "uk": "Додаткова зміна цін"}), ("wait", 800)], "shots": 1,
             "cap": {"en": ("ONE LEVER", "Prices down 5% for everyone. Each 1% of price moves volume by 1.2%."),
                     "uk": ("ОДИН ВАЖІЛЬ", "Ціна нижча на 5% для всіх. Кожен 1% ціни змінює обсяг на 1,2%.")}},
            {"act": [("scroll", {"en": "Revenue\n", "uk": "Виручка\n"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("REVENUE LOOKS FINE", "Revenue +UAH 7.6m. Gross profit 170m → 141m."),
                     "uk": ("ВИРУЧКА ВИГЛЯДАЄ ДОБРЕ", "Виручка +7,6 млн грн. Валовий прибуток 170 → 141 млн.")}},
            {"act": [("scroll", {"en": "From actual profit", "uk": "Від фактичного прибутку"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("WHY", "The lower price takes 37.1m. Extra sales bring back only 8.4m."),
                     "uk": ("ЧОМУ", "Нижча ціна забирає 37,1 млн. Додаткові продажі повертають лише 8,4 млн.")}},
            {"act": [("range", ({"en": "Price elasticity", "uk": "Еластичність попиту"}, 2)), ("wait", 1800), ("mouse", (420, 6)),
                     ("scroll", {"en": "Revenue\n", "uk": "Виручка\n"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("EVEN IF BUYERS REACT STRONGER", "Each 1% of price gives 2% of volume. Revenue +39m. Profit still −22.7m."),
                     "uk": ("НАВІТЬ ЯКЩО ПОПИТ СИЛЬНІШИЙ", "Кожен 1% ціни дає 2% обсягу. Виручка +39 млн. Прибуток усе одно −22,7 млн.")}},
        ],
        "hook": {"en": ("JANUARY SALE  ·  PRICES DOWN 5%", "−28.6M", "hryvnias of gross profit, while revenue grows by 7.6m."),
                 "uk": ("СІЧНЕВИЙ РОЗПРОДАЖ  ·  ЦІНА −5%", "−28,6 МЛН", "гривень валового прибутку, хоча виручка зросла на 7,6 млн.")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "gain": {"en": "The cost of a discount is visible before the sale starts, not in the quarterly report.",
                 "uk": "Ціну знижки видно до старту розпродажу, а не у квартальному звіті."},
        "end": {"en": "Who checks the profit before you announce a discount?", "uk": "Хто у вас рахує прибуток до того, як оголосити знижку?"},
    },
    # Сб 16.01, «Світ на одному графіку»: Q3 демо ОЕСР, години проти зарплати.
    "oecd-hours-pay": {
        "path": "/cases/oecd-research/#q3", "track": 2,
        "start": [("wait", 1500), ("scroll", {"en": "Hours worked and", "uk": "Години роботи і зарплата"}), ("wait", 1000), ("mouse", (420, 6))],
        "steps": [
            {"act": [("wait", 600)], "shots": 1,
             "cap": {"en": ("MORE HOURS, LESS PAY", "Each dot is an OECD country, 2024. The correlation of hours and pay is −0.71."),
                     "uk": ("БІЛЬШЕ ГОДИН, МЕНШЕ ГРОШЕЙ", "Кожна точка це країна ОЕСР, 2024 рік. Кореляція годин і зарплати −0,71.")}},
            {"act": [("scroll", {"en": "Multiple regression: what", "uk": "Множинна регресія: що"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("SO ARE HOURS THE CAUSE?", "With productivity in the model, hours have no significant link to pay (p = 0.403)."),
                     "uk": ("ТО ПРИЧИНА В ГОДИНАХ?", "Коли врахувати продуктивність, години вже не мають значущого зв'язку із зарплатою (p = 0,403).")}},
            {"act": [("scroll", {"en": "Hours per year: Poland", "uk": "Години на рік: Польща"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("RICHER MEANS SHORTER", "In 33 of 36 countries hours fall as pay rises."),
                     "uk": ("БАГАТШІ ПРАЦЮЮТЬ МЕНШЕ", "У 33 з 36 країн години скорочуються, коли зарплати ростуть.")}},
            {"act": [("scroll", {"en": "What it means", "uk": "Що це означає"}), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("WHAT MOVES WITH PAY", "Productivity 1% higher goes with pay 0.86% higher. 38 countries, 2000 to 2025."),
                     "uk": ("ЩО ЙДЕ РАЗОМ ІЗ ЗАРПЛАТОЮ", "Продуктивність на 1% вища: зарплата вища на 0,86%. 38 країн, роки з 2000 до 2025.")}},
        ],
        "hook": {"en": ("MEXICO AGAINST GERMANY  ·  OECD DATA", "+718 H", "of work a year, and 3.1 times less pay. So do longer hours earn more?"),
                 "uk": ("МЕКСИКА ПРОТИ НІМЕЧЧИНИ  ·  ДАНІ ОЕСР", "+718 ГОД", "роботи на рік, а зарплата в 3,1 раза менша. То чи окупаються довгі години?")},
        "note": {"en": "Real OECD data. A link between countries, not proof of cause", "uk": "Реальні дані ОЕСР. Це зв'язок, а не доказ причини"},
        "gain": {"en": "A talk about pay starts with the value of an hour, not with overtime.",
                 "uk": "Розмова про зарплату починається з вартості години, а не з понаднормових."},
        "end": {"en": "What takes the most hours in your team for the least value?", "uk": "На що у вашій команді йде найбільше годин із найменшою користю?"},
    },
    # Нд 17.01, лише UA (Instagram UA і Shorts UA): снігопад, готовий сценарій сторінки «Сценарії» демо мостів.
    "bridges-snowfall": {
        "path": "/cases/kyiv-bridges/#scen", "track": 3,
        "start": [("wait", 1000), ("click", {"uk": "Снігопад"}), ("wait", 2500), ("scroll", {"uk": "Як зростає навантаження"}), ("wait", 1000), ("mouse", (420, 6))],
        "steps": [
            {"act": [("scroll", {"uk": "Водії і попит"}), ("wait", 900)], "shots": 1,
             "cap": {"uk": ("ЩО ЗАКЛАДЕНО В МОДЕЛЬ", "Ожеледь: смуга пропускає 75% звичайного потоку. Поїздок на 10% менше, ніж завжди.")}},
            {"act": [("scroll", {"uk": "Середня поїздка через Дніпро, 08:00"}), ("wait", 900)], "shots": 1,
             "cap": {"uk": ("ПОНЕДІЛОК, 08:00", "Середня поїздка через Дніпро 46 хв, на 5 хв довша, ніж у звичайний день.")}},
            {"act": [("scroll", {"uk": "Як зростає навантаження"}), ("wait", 900)], "shots": 1,
             "cap": {"uk": ("ВІЛЬНОГО МОСТУ НЕМАЄ", "Дарницький 69% → 110% пропускної здатності. Понад межею всі шість.")}},
            {"act": [("scroll", {"uk": "Порівняння сценаріїв"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"uk": ("ЗА ДОБУ", "Затримки 8,4 → 17 тис. авто-годин. Найдовша черга 590 → 907 авто.")}},
        ],
        "hook": {"uk": ("ЯКЩО В ПОНЕДІЛОК СНІГОПАД  ·  МОДЕЛЬ", "×2", "затримки на мостах Києва: 17 тис. авто-годин за добу замість 8,4 тис.")},
        "note": {"uk": "Навчальна модель на відкритих даних, не прогноз погоди"},
        "gain": {"uk": "Запас часу видно звечора: рішення про метро чи ранній виїзд ухвалюєте до ранкової черги."},
        "end": {"uk": "У снігопад ви їдете раніше чи пересідаєте на метро?"},
    },
    # Ролик тижня 28.12.2026 (вихід вт 29.12): наприкінці року компанії переглядають зарплати на 2027; перше відео демо «Дані ОЕСР»
    # (тести YT10 новий демо, IG15 особистий біль «що доходить вам», IG16 глобальна тема для EN). Q1 податковий клин 2025:
    # ОЕСР 35,1% (найвищий з 2016), зі 100 витрат роботодавця на руки 64,9, Україна 63,1 (наш розрахунок), Польща 65,0.
    "oecd-tax-wedge": {
        "path": "/cases/oecd-research/#q1", "track": 0,
        "start": [("wait", 1500), ("scroll", {"en": "Where 100 units", "uk": "Куди йдуть 100 одиниць"}), ("wait", 1000), ("mouse", (420, 6))],
        "steps": [
            {"act": [("wait", 600)], "shots": 1,
             "cap": {"en": ("WHERE 100 GO", "Out of 100: Poland 65.0 take-home, OECD average 64.9, Ukraine 63.1 by our calculation."),
                     "uk": ("КУДИ ЙДУТЬ 100", "Зі 100 на руки: Польща 65,0, середнє ОЕСР 64,9, Україна 63,1 за нашим розрахунком.")}},
            {"act": [("scroll", {"en": "Ranking of 38 countries", "uk": "Рейтинг 38 країн"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("38 COUNTRIES", "Belgium 52.5%, Germany 49.3%, Switzerland 23.0%. Ukraine 36.9% would rank 20th."),
                     "uk": ("38 КРАЇН", "Бельгія 52,5%, Німеччина 49,3%, Швейцарія 23,0%. Україна з 36,9% була б 20-ю.")}},
            {"act": [("click", {"en": "Family, two children", "uk": "Сім’я, двоє дітей"}), ("wait", 1200), ("mouse", (420, 6)),
                     ("scroll", {"en": "How much lower the wedge", "uk": "Наскільки менший клин"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("SAME PAY, A FAMILY", "One earner, two children: in Poland the wedge falls by 20.8 points, the most of 38. Median 9.4."),
                     "uk": ("ТА САМА ЗАРПЛАТА, СІМ'Я", "Один працює, двоє дітей: у Польщі клин менший на 20,8 п.п., найбільше з 38. Медіана 9,4.")}},
            {"act": [("scroll", {"en": "How much is left in PPP", "uk": "Скільки лишається на руки"}), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("TAKE-HOME, NOT GROSS", "Average wage after taxes, PPP: Switzerland $87.3k, Poland $40.5k, Mexico $18.4k a year."),
                     "uk": ("НА РУКИ, А НЕ БРУТТО", "Середня зарплата після податків, ПКС: Швейцарія 87,3 тис. $, Польща 40,5 тис. $, Мексика 18,4 тис. $ на рік.")}},
        ],
        "hook": {"en": ("2027 PAY REVIEWS  ·  38 OECD COUNTRIES", "64.9", "of every 100 an employer spends on an average wage reaches the employee. OECD average, 2025."),
                 "uk": ("ПЕРЕГЛЯД ЗАРПЛАТ НА 2027  ·  ОЕСР", "63,1", "з кожних 100 гривень, які роботодавець витрачає на вашу зарплату, доходить вам.")},
        "note": {"en": "Real OECD data, Taxing Wages 2026. Ukraine: our calculation", "uk": "Реальні дані ОЕСР, Taxing Wages 2026. Україна: наш розрахунок"},
        "gain": {"en": "Full labour cost and take-home pay side by side: a pay review talks about what people actually receive. One page instead of 38 tax codes.",
                 "uk": "Повна вартість праці й сума на руки поруч: перегляд зарплат говорить про те, що люди справді отримують. Одна сторінка замість 38 податкових кодексів."},
        "end": {"en": "Do you plan raises in gross pay or in take-home pay?", "uk": "Ви плануєте підвищення в брутто чи в сумі на руки?"},
    },
    # Ролик тижня 21.12.2026 (вихід пн 28.12): річні звіти збирають цього тижня; перше відео демо «Тренажер SQL» (тест YT10, IG15:
    # особистий біль того, хто підписує звіт). Урок 12 «Пастка множення рядків»: після JOIN order_items count() дає 7 946, а
    # замовлень 3 123 (×2,5); урок 11 «LEFT JOIN і сиротські записи»: магазин без продажів (Нова Дарниця, 0) зникає зі звичайного JOIN.
    "sql-join-trap": {
        "path": "/cases/sql-trainer/", "track": 0,
        "start": [("click", {"en": "The row multiplication trap", "uk": "Пастка множення рядків"}), ("wait", 1800), ("mouse", (420, 6)),
                  ("scroll", {"en": "Wrong and right count", "uk": "Неправильний і правильний"}), ("wait", 1200)],   # кадр 0: запит з JOIN
        "steps": [
            {"act": [("wait", 600)], "shots": 1,
             "cap": {"en": ("ONE JOIN", "Orders joined to their lines. An order with three lines now stands in the result three times."),
                     "uk": ("ОДИН JOIN", "Замовлення з'єднали з їхніми рядками. Замовлення з трьома рядками тепер стоїть у результаті тричі.")}},
            {"act": [("click", {"en": "Run example", "uk": "Запустити приклад"}), ("wait", 2000), ("mouse", (420, 6))], "shots": 1,
             "cap": {"en": ("ROWS, NOT ORDERS", "count() gives 7,946. count(DISTINCT) gives 3,123: the real number of orders."),
                     "uk": ("РЯДКИ, А НЕ ЗАМОВЛЕННЯ", "count() дає 7 946. count(DISTINCT) дає 3 123: справжня кількість замовлень.")}},
            {"act": [("click", {"en": "LEFT JOIN and orphan records", "uk": "LEFT JOIN і сиротські записи"}), ("wait", 1800), ("mouse", (420, 6)),
                     ("scroll", {"en": "Orders per store", "uk": "Замовлення в кожному магазині"}), ("wait", 800),
                     ("click", {"en": "Run example", "uk": "Запустити приклад"}), ("wait", 2000), ("mouse", (420, 6))], "shots": 1,
             "cap": {"en": ("THE OPPOSITE TRAP", "A plain JOIN drops a store with no sales. LEFT JOIN keeps it: Nova Darnytsia, 0 orders."),
                     "uk": ("ЗВОРОТНА ПАСТКА", "Звичайний JOIN викидає магазин без продажів. LEFT JOIN його лишає: Нова Дарниця, 0 замовлень.")}},
            {"act": [("click", {"en": "The row multiplication trap", "uk": "Пастка множення рядків"}), ("wait", 1800), ("mouse", (420, 6)),
                     ("scroll", {"en": "That inflates", "uk": "Звідси завищені"}), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("THE FIX", "Count the key with DISTINCT, or total the lines first and join after. Two counts side by side."),
                     "uk": ("РІШЕННЯ", "Рахуйте ключ через DISTINCT або спершу підсумуйте рядки й лише потім з'єднуйте. Два підрахунки поруч.")}},
        ],
        "hook": {"en": ("YEAR-END REPORT  ·  ORDERS", "×2.5", "One JOIN in the query, and 3,123 orders become 7,946 in the report."),
                 "uk": ("РІЧНИЙ ЗВІТ  ·  ЗАМОВЛЕННЯ", "×2,5", "Один JOIN у запиті, і 3 123 замовлення стають 7 946 у звіті.")},
        "note": {"en": "Live demo on synthetic data, SQLite in your browser", "uk": "Живе демо на синтетичних даних, SQLite у браузері"},
        "gain": {"en": "Two counts side by side catch an inflated total before the board sees it, not after the annual report is signed.",
                 "uk": "Два підрахунки поруч ловлять завищену цифру до того, як її побачить рада, а не після підпису річного звіту."},
        "end": {"en": "Does your report count orders or order lines?", "uk": "Ваш звіт рахує замовлення чи рядки замовлень?"},
    },
    # Тиждень 21-25.12.2026: три ролики до демо «Дослідження на даних Світового банку» (пн, ср, пт), логіка цінності.
    # Пн 21.12: Україна серед 177 країн, профіль і «що, якби» (витрати на охорону здоров'я 8,2% → 10% ВВП: 74,7 → 75,2 за моделлю).
    "wb-ukraine-profile": {
        "path": "/cases/world-bank-research/#country", "track": 2,
        "start": [("wait", 1200), ("mouse", (420, 6))],
        "steps": [
            {"act": [("wait", 600)], "shots": 1,
             "cap": {"en": ("UKRAINE AMONG 177", "Life expectancy 74.7: rank 83 of 177. The model expects 76.1 for its resources."),
                     "uk": ("УКРАЇНА СЕРЕД 177", "Тривалість життя 74,7: 83-є місце з 177. Модель очікує 76,1 з її ресурсами.")}},
            {"act": [("scroll", {"en": "Fertility rate", "uk": "Сумарна народжуваність"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("WHERE IT STANDS", "Fertility 0.99: lower than in 97% of countries. Aged 65+: 19%, higher than in 81%."),
                     "uk": ("ДЕ МИ СТОЇМО", "Народжуваність 0,99: нижча, ніж у 97% країн. Населення 65+: 19%, більше, ніж у 81%.")}},
            {"act": [("scroll", {"en": "Most similar profiles", "uk": "Найближчі за профілем"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("COMPARE WITH PEERS", "Closest by 13 indicators: Armenia, Thailand, Georgia, North Macedonia, Bulgaria."),
                     "uk": ("ПОРІВНЯТИ З РІВНИМИ", "Найближчі за 13 показниками: Вірменія, Таїланд, Грузія, Північна Македонія, Болгарія.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Multiple regression", "uk": "Множинна регресія"}), ("wait", 2500),
                     ("scroll", {"en": "What if", "uk": "Що, якби"}), ("wait", 1000), ("mouse", (420, 6))], "shots": 1,
             "cap": {"en": ("WHAT IF", "Ukraine now: health spending 8.2% of GDP, sanitation 98%, immunisation 91%."),
                     "uk": ("ЩО, ЯКБИ", "Україна зараз: на охорону здоров'я 8,2% ВВП, санітарія 98%, щеплення 91%.")}},
            {"act": [("range", ({"en": "Health spending", "uk": "Витрати на охорону здоров’я"}, 10)), ("wait", 1800), ("mouse", (420, 6))], "shots": 1, "result": True,
             "cap": {"en": ("10% OF GDP ON HEALTH", "The model gives 75.2 instead of 74.7: +0.5 years. A comparison between countries, not a forecast."),
                     "uk": ("10% ВВП НА ЗДОРОВ'Я", "Модель дає 75,2 замість 74,7: +0,5 року. Це порівняння між країнами, а не прогноз.")}},
        ],
        "hook": {"en": ("UKRAINE  ·  177 COUNTRIES", "−1.4", "years: Ukraine lives shorter than its income, sanitation and immunisation suggest. 74.7 against 76.1."),
                 "uk": ("УКРАЇНА  ·  177 КРАЇН", "−1,4", "року: Україна живе менше, ніж очікується з її доходом, санітарією і щепленнями. 74,7 проти 76,1.")},
        "note": {"en": "Live demo on real World Bank data (WDI, CC BY 4.0)", "uk": "Живе демо на реальних даних Світового банку (WDI, CC BY 4.0)"},
        "gain": {"en": "Comparing with countries of the same resources shows where the gap is real before a programme is planned. Five minutes instead of a week of tables.",
                 "uk": "Порівняння з країнами того самого рівня ресурсів показує, де розрив справжній, ще до планування програми. П'ять хвилин замість тижня таблиць."},
        "end": {"en": "Who do you compare your region or programme with?", "uk": "З ким ви порівнюєте свою громаду чи програму?"},
    },
    # Ср 23.12: кореляція не означає причинності (CO₂ і тривалість життя r = 0,79; модель без CO₂ пояснює 81,5%).
    "wb-co2-causation": {
        "path": "/cases/world-bank-research/#corr&a=CO2&b=LE", "track": 4,
        "start": [("wait", 1200), ("scroll", {"en": "CO₂ per capita ×", "uk": "Викиди CO₂ на особу ×"}), ("wait", 900), ("mouse", (420, 6))],
        "steps": [
            {"act": [("wait", 600)], "shots": 1,
             "cap": {"en": ("r = 0.79", "The more CO₂ per person, the longer the life. 172 countries, the line explains 62%."),
                     "uk": ("r = 0,79", "Що більше CO₂ на особу, то довше живуть. 172 країни, лінія пояснює 62%.")}},
            {"act": [("scroll", {"en": "Network of strong links", "uk": "Мережа сильних зв’язків"}), ("wait", 1000),
                     ("hover", {"en": "GDP", "uk": "ВВП", "in": ".wb-net"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("NETWORK OF LINKS", "GDP per capita pulls almost everything: cyan rise together, coral move apart. CO₂ too."),
                     "uk": ("МЕРЕЖА ЗВ'ЯЗКІВ", "ВВП на особу тягне за собою майже все: ціанові ростуть разом, коралові навпаки. І CO₂ теж.")}},
            {"act": [("scroll", {"en": "Correlation is not causation", "uk": "Кореляція не означає причинності"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("A HIDDEN THIRD", "Smokestacks do not lengthen lives: CO₂ and life expectancy both rise with income."),
                     "uk": ("ПРИХОВАНИЙ ТРЕТІЙ", "Димарі не подовжують життя: і CO₂, і тривалість життя ростуть разом із доходом.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Multiple regression", "uk": "Множинна регресія"}), ("wait", 2500),
                     ("scroll", {"en": "From a simple model", "uk": "Від простої моделі"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("INCOME FIRST", "Income alone explains 74.9% of the gap in life expectancy between countries."),
                     "uk": ("СПЕРШУ ДОХІД", "Сам дохід пояснює 74,9% різниці в тривалості життя між країнами.")}},
            {"act": [("scroll", {"en": "Who explains how much", "uk": "Хто скільки пояснює"}), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("NO SMOKESTACKS NEEDED", "Income, sanitation, health spending and immunisation: 81.5%, without CO₂ in the model."),
                     "uk": ("БЕЗ ДИМАРІВ", "Дохід, санітарія, охорона здоров'я і щеплення: 81,5%, без CO₂ у моделі.")}},
        ],
        "hook": {"en": ("CORRELATION  ·  177 COUNTRIES", "r = 0.79", "between CO₂ per person and life expectancy. Do smokestacks lengthen lives?"),
                 "uk": ("КОРЕЛЯЦІЯ  ·  177 КРАЇН", "r = 0,79", "між викидами CO₂ на особу і тривалістю життя. Димарі подовжують життя?")},
        "note": {"en": "Live demo on real World Bank data (WDI, CC BY 4.0)", "uk": "Живе демо на реальних даних Світового банку (WDI, CC BY 4.0)"},
        "gain": {"en": "Before funding whatever correlates, one regression shows what remains once income is held constant. No budget spent on a false cause.",
                 "uk": "Перш ніж фінансувати те, що корелює, одна регресія показує, що лишається, коли дохід утримати сталим. Жодної гривні на хибну причину."},
        "end": {"en": "Which correlation in your reports has already been taken for a cause?", "uk": "Яку кореляцію у ваших звітах уже прийняли за причину?"},
    },
    # Пт 25.12 (Різдво): добра новина з довгих рядів: крива Престона 65,5 → 71,4 при 10 тис. $, розкид 28 → 19, Джині 0,61 → 0,46.
    "wb-world-closer": {
        "path": "/cases/world-bank-research/#trends", "track": 1,
        "start": [("wait", 1200), ("scroll", {"en": "Distribution of life expectancy", "uk": "Розподіл тривалості життя"}), ("wait", 900), ("mouse", (420, 6))],
        "steps": [
            {"act": [("wait", 600)], "shots": 1,
             "cap": {"en": ("1980 → 2024", "The gap between the 10% shortest and 10% longest lives shrank from 28 to 19 years."),
                     "uk": ("1980 → 2024", "Розрив між 10% найкоротших і 10% найдовших життів скоротився з 28 до 19 років.")}},
            {"act": [("scroll", {"en": "The Preston curve", "uk": "Крива Престона"}), ("wait", 600), ("click", {"en": "1990", "uk": "1990"}), ("wait", 1500), ("mouse", (420, 6))], "shots": 1,
             "cap": {"en": ("1990", "A country with GDP of $10k per person: life expectancy about 65.5 years."),
                     "uk": ("1990", "Країна з ВВП 10 тис. $ на особу: очікувана тривалість життя близько 65,5 року.")}},
            {"act": [("click", {"en": "2024", "uk": "2024"}), ("wait", 1500), ("mouse", (420, 6))], "shots": 1,
             "cap": {"en": ("2024", "The same income: 71.4 years. Medicine and knowledge spread faster than money."),
                     "uk": ("2024", "Той самий дохід: 71,4 року. Знання й медицина поширюються швидше за гроші.")}},
            {"act": [("scroll", {"en": "Income inequality between", "uk": "Нерівність доходу між"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("A MORE EQUAL WORLD", "Gini of income between countries: 0.61 in 1990, 0.46 in 2024."),
                     "uk": ("РІВНІШИЙ СВІТ", "Джині доходу між країнами: 0,61 у 1990 році, 0,46 у 2024.")}},
            {"act": [("scroll", {"en": "Biggest and smallest", "uk": "Хто додав найбільше"}), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("WHO GAINED MOST", "Since 1990: South Sudan +29.1 years, Liberia +24.7, Malawi +24.0."),
                     "uk": ("ХТО ДОДАВ НАЙБІЛЬШЕ", "З 1990 року: Південний Судан +29,1 року, Ліберія +24,7, Малаві +24,0.")}},
        ],
        "hook": {"en": ("GOOD NEWS FROM THE DATA  ·  1990 → 2024", "+5.9", "years of life at the same income of $10k per person. 177 countries, World Bank data."),
                 "uk": ("ДОБРА НОВИНА З ДАНИХ  ·  1990 → 2024", "+5,9", "року життя за того самого доходу 10 тис. $ на особу. 177 країн, дані Світового банку.")},
        "note": {"en": "Live demo on real World Bank data (WDI, CC BY 4.0)", "uk": "Живе демо на реальних даних Світового банку (WDI, CC BY 4.0)"},
        "gain": {"en": "Long open data series show the trend instead of one year's noise: you see what worked even when progress is slow.",
                 "uk": "Довгі ряди відкритих даних показують тренд, а не шум одного року: видно, що спрацювало, навіть коли прогрес повільний."},
        "end": {"en": "What good news is hiding in your long data series?", "uk": "Яку добру новину ховають ваші довгі ряди даних?"},
    },
    # Запуск демо «Дослідження на відкритих даних Світового банку» 19.12.2026: новина з розділу «Лабораторія».
    # Реальні дані WDI (177 країн): анімація 1990-2024, карта світу з кластерами, розклад R² і залишки моделі.
    "galaxy-home": {
        # Головна сторінка (3D-галактика) у режимі ?still: кадри рахуються кроками сцени, а не реальним часом.
        "path": "/?still=1&debug=1", "track": 3, "music_file": ("site/assets/audio/where-stars-sleep.mp3", 18),
        # film(): лише сцена й підписи над нею, кадр у центрі, щоб підпис ролика не перекривав візуал (21.12.2026)
        "start": [("wait", 1500), ("js", "__bc.film(true, -0.34); __bc.step(150)"), ("wait", 900)],      # під хуком галактика нижче
        "steps": [
            {"act": [("js", "__bc.film(true, 0.12); __bc.intro(); __bc.step(190)"), ("wait", 700)], "shots": 1,
             "cap": {"en": ("THE GALAXY ASSEMBLES", "The homepage is now a 3D galaxy: 11 data practice areas and 55 topics."),
                     "uk": ("ГАЛАКТИКА ЗБИРАЄТЬСЯ", "Головна сторінка тепер 3D-галактика: 11 напрямів роботи з даними і 55 тем.")}},
            {"act": [("js", "__bc.step(320); __bc.focus('strategy'); __bc.step(330)"), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("NEW AREA", "Data strategy: roadmap, maturity, initiative portfolio, operating model, data culture."),
                     "uk": ("НОВИЙ НАПРЯМ", "Стратегія даних: дорожня карта, зрілість, портфель ініціатив, операційна модель, культура даних.")}},
            {"act": [("js", "__bc.focus('financial'); __bc.step(330)"), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("GARGANTUA BLACK HOLE", "Financial analysis: reporting, cash flow, budget vs actual, forecasting, investments."),
                     "uk": ("ЧОРНА ДІРА ГАРГАНТЮА", "Фінансовий аналіз: звітність, грошовий потік, бюджет і факт, прогнозування, інвестиції.")}},
            {"act": [("js", "__bc.focus('management-1'); __bc.step(330)"), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("TOPIC AND DEMO", "Every topic shows what you get and leads to a live demo, here «One KPI, three figures»."),
                     "uk": ("ТЕМА І ДЕМО", "Кожна тема показує результат і веде на живе демо, тут «Один KPI, три цифри».")}},
            {"act": [("js", "__bc.step(60); document.getElementById('ctaTop').click()"), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("ONE TAP TO TALK", "Request form, email, phone, Telegram, WhatsApp and LinkedIn in one menu."),
                     "uk": ("ЗВ'ЯЗОК В ОДИН ДОТИК", "Форма заявки, пошта, телефон, Telegram, WhatsApp і LinkedIn в одному меню.")}},
        ],
        "hook": {"en": ("NEW HOMEPAGE  ·  BELYAKOVCONSULT.COM", "11", "data practice areas in one galaxy. Where do you fly first?"),
                 "uk": ("ОНОВЛЕНА ГОЛОВНА  ·  BELYAKOVCONSULT.COM", "11", "напрямів роботи з даними в одній галактиці. Куди полетите першим?")},
        "note": {"en": "Live website page, recorded in the browser", "uk": "Жива сторінка сайту, записана в браузері"},
        "gain": {"en": "From the big picture to a concrete task in three taps: area, topic, demo.",
                 "uk": "Від загальної картини до конкретної задачі за три дотики: напрям, тема, демо."},
        "end": {"en": "Which area will you open first?", "uk": "Який напрям відкриєте першим?"},
    },
    "wb-life-gap": {
        "path": "/cases/world-bank-research/", "track": 3,
        "start": [("wait", 900), ("scroll", {"en": "Income and life expectancy", "uk": "Дохід і тривалість життя"}), ("wait", 600),
                  ("click", {"en": "1990", "uk": "1990"}), ("wait", 900), ("mouse", (420, 6))],
        "steps": [
            {"act": [("click", {"en": "Play", "uk": "Відтворити"}), ("mouse", (420, 6)), ("wait", 1400)], "shots": 3, "gap": 1500,
             "cap": {"en": ("1990 → 2024", "Each bubble is a country, its size the population. Almost all moved up and to the right."),
                     "uk": ("1990 → 2024", "Кожна бульбашка це країна, розмір це населення. Майже всі зсунулися вгору й праворуч.")}},
            {"act": [("scroll", {"en": "World map", "uk": "Карта світу"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("WORLD MAP", "Life expectancy by country: cyan longer, coral shorter. Click any country."),
                     "uk": ("КАРТА СВІТУ", "Тривалість життя за країнами: ціановий довше, кораловий коротше. Натисніть будь-яку країну.")}},
            {"act": [("select", "cluster"), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("FIVE PROFILES", "K-means on 13 indicators: from agrarian economies to wealthy ageing societies."),
                     "uk": ("П'ЯТЬ ПРОФІЛІВ", "K-середніх на 13 показниках: від аграрних економік до заможних суспільств, що старіють.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Multiple regression", "uk": "Множинна регресія"}), ("wait", 2500),
                     ("scroll", {"en": "Who explains how much", "uk": "Хто скільки пояснює"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("WHAT EXPLAINS IT", "Income 35.5 points, sanitation 29.8, immunisation 10.6, health spending 5.6. Together 81.5%."),
                     "uk": ("ЩО ПОЯСНЮЄ МОДЕЛЬ", "Дохід 35,5 пункта, санітарія 29,8, щеплення 10,6, охорона здоров'я 5,6. Разом 81,5%.")}},
            {"act": [("scroll", {"en": "Largest deviations", "uk": "Найбільші відхилення"}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("SHORTER THAN RESOURCES ALLOW", "Nigeria −12.3 years below the model. Ukraine −1.4: 74.7 against 76.1."),
                     "uk": ("КОРОТШЕ, НІЖ ДОЗВОЛЯЮТЬ РЕСУРСИ", "Нігерія −12,3 року від прогнозу. Україна −1,4: 74,7 проти 76,1.")}},
        ],
        "hook": {"en": ("WORLD BANK OPEN DATA  ·  177 COUNTRIES", "30.8 yrs", "life expectancy gap between Hong Kong and Nigeria. What besides income explains it?"),
                 "uk": ("ВІДКРИТІ ДАНІ СВІТОВОГО БАНКУ  ·  177 КРАЇН", "30,8 року", "різниці в тривалості життя між Гонконгом і Нігерією. Що, крім доходу, її пояснює?")},
        "note": {"en": "Live demo on real World Bank data (WDI, CC BY 4.0)", "uk": "Живе демо на реальних даних Світового банку (WDI, CC BY 4.0)"},
        "gain": {"en": "One page separates what is really linked to the result from what only moves alongside it. Data and code download in one click.",
                 "uk": "Одна сторінка відділяє те, що справді пов'язане з результатом, від того, що лише рухається поруч. Дані й код завантажуються одним кліком."},
        "end": {"en": "What besides the obvious drives your results?", "uk": "Що, крім очевидного, впливає на ваші результати?"},
    },
    "hol-route-peak": {
        "path": "/cases/route-planning/", "track": 3,
        "start": [("scroll", 200), ("wait", 1500)],
        "steps": [
            {"act": [("click", {"en": "Play the day", "uk": "Відтворити день"})], "shots": 3, "gap": 900,
             "cap": {"en": ("THE DAY", "66 orders: shops, hospitals, schools. Two depots, 12 vehicles."),
                     "uk": ("ДЕНЬ", "66 замовлень: магазини, лікарні, школи. Два склади, 12 машин.")}},
            {"act": [("scroll", 1420), ("wait", 600), ("click", {"en": "Manual", "uk": "Ручний"}), ("wait", 700), ("scroll", {"en": "Cost of the day", "uk": "Вартість дня"}), ("wait", 600)], "shots": 1,
             "cap": {"en": ("MANUAL PLAN", "Zones by direction, as in a spreadsheet: UAH 77,039 a day, 2,072 km."),
                     "uk": ("РУЧНИЙ ПЛАН", "Зони за напрямками, як у таблиці: 77 039 грн за день, 2 072 км.")}},
            {"act": [("scroll", 1420), ("click", {"en": "Optimised", "uk": "Оптимізований"}), ("wait", 700), ("scroll", {"en": "Cost of the day", "uk": "Вартість дня"}), ("wait", 600)], "shots": 1,
             "cap": {"en": ("OPTIMISER", "Same orders, same fleet: UAH 51,246, 1,410 km."),
                     "uk": ("ОПТИМІЗАТОР", "Ті самі замовлення й машини: 51 246 грн, 1 410 км.")}},
            {"act": [("scroll", {"en": "Optimised vs manual plan", "uk": "Оптимізований план проти ручного"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("RESULT", "Cost of the day −33%. 100% on time. CO₂ −32%."),
                     "uk": ("РЕЗУЛЬТАТ", "Вартість дня −33%. Вчасно 100%. CO₂ −32%.")}},
        ],
        "hook": {"en": ("BEFORE NEW YEAR  ·  66 DELIVERIES", "−33%", "Cost of the peak delivery day. Same orders, same 12 vehicles."),
                 "uk": ("ПЕРЕД НОВИМ РОКОМ  ·  66 ДОСТАВОК", "−33%", "Вартість пікового дня доставок. Ті самі замовлення і 12 машин.")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "end": {"en": "Send this to whoever plans your deliveries.", "uk": "Перешліть тому, хто планує ваші доставки."},
    },
    "hol-sales-gifts": {
        "path": "/cases/sales-margin/", "track": 1,
        "start": [("scroll", {"en": 2551, "uk": 2665}), ("wait", 1500)],
        "steps": [
            {"act": [("scroll", {"en": "Revenue +15.0%", "uk": "Виручка +15,0%"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("THE YEAR", "Revenue UAH 741m, +15.0%. Gross profit UAH 170m, +1.0%."),
                     "uk": ("РІК", "Виручка 741 млн грн, +15,0%. Валовий прибуток 170 млн грн, +1,0%.")}},
            {"act": [("scroll", {"en": "Channels: revenue against", "uk": "Канали: виручка проти"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("CHANNELS", "Retail chains: revenue +28.7%, profit +1.3%, margin 17.0%."),
                     "uk": ("КАНАЛИ", "Мережі: виручка +28,7%, прибуток +1,3%, маржа 17,0%.")}},
            {"act": [("scroll", {"en": "What happened to profit", "uk": "Що сталося з прибутком"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("DISCOUNTS", "Discounts off list 14.5% → 18.1%: −UAH 17.3m of profit."),
                     "uk": ("ЗНИЖКИ", "Знижки від прайсу 14,5% → 18,1%: −17,3 млн грн прибутку.")}},
            {"act": [("scroll", {"en": 1702, "uk": 1815}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("PROFIT BRIDGE", "Prices +UAH 27.5m, cost −UAH 34.8m. Every factor adds up to the change."),
                     "uk": ("МІСТ ПРИБУТКУ", "Ціни +27,5 млн грн, собівартість −34,8 млн грн. Сума впливів дорівнює зміні.")}},
        ],
        "hook": {"en": ("HOLIDAY SALES  ·  REVENUE VS PROFIT", "+1%", "Gross profit for the year, while revenue grew 15%. Where the margin went."),
                 "uk": ("СВЯТКОВІ ПРОДАЖІ  ·  ВИРУЧКА ПРОТИ ПРИБУТКУ", "+1%", "Валовий прибуток за рік, хоча виручка зросла на 15%. Куди пішла маржа.")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "end": {"en": "Send this to your CFO before the year-end review.", "uk": "Перешліть фінансовому директору до підсумків року."},
    },
    "hol-bridges-eve": {
        "path": "/cases/kyiv-bridges/", "track": 4,
        "start": [("scroll", 400), ("wait", 1500)],
        "steps": [
            {"act": [("click", {"en": "To the left bank", "uk": "На лівий берег"}), ("wait", 1200), ("scroll", 540), ("wait", 900)], "shots": 2, "gap": 900,
             "cap": {"en": ("18:00  ·  TO THE LEFT BANK", "4 of 6 bridges over capacity, 1,320 cars queuing."),
                     "uk": ("18:00  ·  НА ЛІВИЙ БЕРЕГ", "4 з 6 мостів понад пропускну здатність, 1 320 авто в чергах.")}},
            {"act": [("scroll", 900), ("wait", 500), ("click", {"en": "Pozniaky → Pechersk", "uk": "Позняки → Печерськ"}), ("wait", 1500), ("scroll", {"en": "Fastest via", "uk": "Найшвидше через"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("THE ROUTE HOME", "Pechersk to Pozniaky at 18:00: fastest via Darnytskyi Bridge, 25 min."),
                     "uk": ("ДОРОГА ДОДОМУ", "З Печерська на Позняки о 18:00: найшвидше Дарницьким мостом, 25 хв.")}},
            {"act": [("click", {"en": "Darnytskyi", "uk": "Дарницький"}), ("wait", 2500), ("scroll", 540), ("wait", 1200)], "shots": 2, "gap": 900,
             "cap": {"en": ("CLOSE DARNYTSKYI", "The route moves to South Bridge: 37 min, +12 min."),
                     "uk": ("ПЕРЕКРИВАЄМО ДАРНИЦЬКИЙ", "Маршрут іде Південним мостом: 37 хв, +12 хв.")}},
            {"act": [("scroll", {"en": "Cars queuing", "uk": "Авто в чергах"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("THE WHOLE CITY", "Cars queuing 1,320 → 4,552. Average trip 41 → 47 min."),
                     "uk": ("УСЕ МІСТО", "Авто в чергах 1 320 → 4 552. Середня поїздка 41 → 47 хв.")}},
        ],
        "hook": {"en": ("NEW YEAR'S EVE RUSH  ·  18:00", "+12 MIN", "Your drive home if one bridge over the Dnipro closes in the evening peak."),
                 "uk": ("ПЕРЕДНОВОРІЧНИЙ ПІК  ·  18:00", "+12 ХВ", "До вашої дороги додому, якщо у вечірній пік перекрити один міст через Дніпро.")},
        "note": {"en": "Teaching model on open data, simplified", "uk": "Навчальна модель на відкритих даних, спрощена"},
        "end": {"en": "Send this to a colleague who crosses the Dnipro every evening.", "uk": "Перешліть колезі, який щовечора їде через Дніпро."},
    },
    # 23.12.2026, на прохання власника: актуальна ситуація з мостами в день атаки. calm: без «якоря болю» і ударних звуків.
    # Обмеження: Патрульна поліція Києва, станом на 14:25. Цифри зі сторінки демо: 18:00, на лівий берег, закрито три мости.
    "bridges-north-closed": {
        "path": "/cases/kyiv-bridges/#map&h=18&d=1", "track": 2, "calm": True,
        "start": [("scroll", 380), ("wait", 1500)],
        "steps": [
            {"act": [("scroll", 540), ("wait", 700)], "shots": 1,
             "cap": {"en": ("MODEL  ·  18:00, TO THE LEFT BANK", "With all six bridges open, an average trip across the Dnipro takes 41 min."),
                     "uk": ("МОДЕЛЬ  ·  18:00, НА ЛІВИЙ БЕРЕГ", "Коли відкриті всі шість мостів, середня поїздка через Дніпро триває 41 хв.")}},
            {"act": [("js", "setTimeout(() => { location.hash = '#map&c=north,podil,south&h=18&d=1'; location.reload(); }, 50)"), ("wait", 6000), ("scroll", 540), ("wait", 1200)], "shots": 2, "gap": 900,
             "cap": {"en": ("23 DEC, 14:25  ·  PATROL POLICE", "No way to the left bank via North, Podilskyi or South Bridge."),
                     "uk": ("23 ГРУДНЯ, 14:25  ·  ПАТРУЛЬНА ПОЛІЦІЯ", "На лівий берег не проїхати Північним, Подільським і Південним.")}},
            {"act": [("scroll", {"en": "Bridge load", "uk": "Завантаження мостів"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("THREE BRIDGES LEFT", "Metro, Paton (this way until midnight) and Darnytskyi. No trucks on Metro and Paton."),
                     "uk": ("ЛИШАЮТЬСЯ ТРИ МОСТИ", "Метро, Патона (до півночі в цей бік) і Дарницький. Вантажівкам не можна на Метро і Патона.")}},
            {"act": [("scroll", {"en": "Average trip across the Dnipro\n", "uk": "Середня поїздка через Дніпро\n"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("IN THE MODEL, NOT A FORECAST", "Average trip 41 min → 1 h 30 min. Take public transport if you can."),
                     "uk": ("У МОДЕЛІ, НЕ ПРОГНОЗ", "Середня поїздка 41 хв → 1 год 30 хв. За можливості їдьте громадським транспортом.")}},
        ],
        "hook": {"en": ("KYIV  ·  23 DECEMBER, 14:25", "3 OF 6", "bridges are open to the left bank after today's attack. This can change at any moment."),
                 "uk": ("КИЇВ  ·  23 ГРУДНЯ, 14:25", "3 З 6", "мостів відкрито на лівий берег після сьогоднішньої атаки. Це може змінитися будь-коли.")},
        "note": {"en": "Teaching model on open data, simplified", "uk": "Навчальна модель на відкритих даних, спрощена"},
        "end": {"en": "During an air alert, stay in a shelter. Check patrol police updates before you drive.", "uk": "Під час тривоги будьте в укритті. Перед виїздом перевірте повідомлення Патрульної поліції."},
    },
    "bridges-xmas-morning": {
        "path": "/cases/kyiv-bridges/", "track": 2,
        "start": [("scroll", 400), ("wait", 1500)],
        "steps": [
            {"act": [("click", {"en": "Darnytsia → Railway", "uk": "Дарниця → Вокзал"}), ("wait", 1500), ("scroll", 540), ("wait", 900)], "shots": 2, "gap": 900,
             "cap": {"en": ("YOUR ROUTE  ·  08:00", "Darnytsia to the railway station: fastest via Darnytskyi Bridge, 37 min."),
                     "uk": ("ВАШ МАРШРУТ  ·  08:00", "З Дарниці на Вокзал найшвидше Дарницьким мостом: 37 хв.")}},
            {"act": [("click", {"en": "Paton Bridge", "uk": "Міст Патона"}), ("wait", 2500), ("scroll", 540), ("wait", 1200)], "shots": 2, "gap": 900,
             "cap": {"en": ("CLOSE PATON BRIDGE", "Your route still goes via Darnytskyi. But now it takes 42 min, +5."),
                     "uk": ("ПЕРЕКРИВАЄМО МІСТ ПАТОНА", "Ваш маршрут той самий, Дарницьким. Але вже 42 хв, +5.")}},
            {"act": [("scroll", {"en": "Bridge load", "uk": "Завантаження мостів"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("WHY", "Paton traffic moves to your bridge: Darnytskyi 69% → 115% of capacity."),
                     "uk": ("ЧОМУ", "Потік з Патона йде на ваш міст: Дарницький 69% → 115% пропускної здатності.")}},
            {"act": [("scroll", {"en": "Average trip across", "uk": "Середня поїздка через Дніпро"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("THE WHOLE CITY", "Cars queuing 1,474 → 4,071. 5 of 6 bridges over capacity."),
                     "uk": ("УСЕ МІСТО", "Авто в чергах 1 474 → 4 071. 5 з 6 мостів понад пропускну здатність.")}},
        ],
        "hook": {"en": ("08:00  ·  TO THE RIGHT BANK", "+5 MIN", "Paton Bridge is closed. You do not even drive over it."),
                 "uk": ("08:00  ·  НА ПРАВИЙ БЕРЕГ", "+5 ХВ", "Перекрили міст Патона. А ви ним навіть не їдете.")},
        "note": {"en": "Teaching model on open data, simplified", "uk": "Навчальна модель на відкритих даних, спрощена"},
        "end": {"en": "Send this to a colleague who crosses the Dnipro every morning.", "uk": "Перешліть колезі, який щоранку їде через Дніпро."},
    },
    "hol-dq-close": {
        "path": "/cases/data-quality-dashboard/", "track": 2,
        "start": [("scroll", {"en": "Data composition", "uk": "Структура даних"}), ("wait", 1500)],
        "steps": [
            {"act": [("scroll", {"en": "Signals and insights", "uk": "Сигнали та висновки"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("SIGNALS", "Average quality 97.55%, above the 97.0% target. The signals disagree."),
                     "uk": ("СИГНАЛИ", "Середня якість 97,55%, вище цілі 97,0%. Сигнали кажуть інше.")}},
            {"act": [("click", {"en": "Quality drop", "uk": "Провал якості"}), ("wait", 1800), ("scroll", {"en": "Quality matrix", "uk": "Матриця якості"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("QUALITY MATRIX", "Region × domain: Volyn registries 96.68%, Odesa healthcare 96.87%."),
                     "uk": ("МАТРИЦЯ ЯКОСТІ", "Регіон × напрям: Волинська, реєстри 96,68%, Одеська, охорона здоров’я 96,87%.")}},
            {"act": [("scroll", {"en": "Exceptions to review", "uk": "Винятки, які варто"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("EXCEPTIONS", "Odesa, healthcare, Aug 2026: 93.80%, 25 incidents."),
                     "uk": ("ВИНЯТКИ", "Одеська, охорона здоров’я, серпень 2026: 93,80%, 25 інцидентів.")}},
            {"act": [("click", {"en": "PDF report", "uk": "Звіт PDF"}), ("wait", 1800)], "shots": 1, "result": True,
             "cap": {"en": ("REPORT", "A management PDF in a minute, built in the browser from the current filters."),
                     "uk": ("ЗВІТ", "PDF для керівника за хвилину, у браузері, за поточними фільтрами.")}},
        ],
        "hook": {"en": ("CLOSING THE YEAR  ·  DATA QUALITY", "97.55%", "Average quality looks fine. Check what it hides before the annual report."),
                 "uk": ("ЗАКРИТТЯ РОКУ  ·  ЯКІСТЬ ДАНИХ", "97,55%", "Середня якість виглядає добре. Перевірте, що вона ховає, до річного звіту.")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "end": {"en": "Send this to whoever signs off the annual report.", "uk": "Перешліть тому, хто підписує річний звіт."},
    },
    "hol-exec-year": {
        "path": "/cases/executive-dashboard/", "track": 0,
        "start": [("scroll", {"en": "EBITDA: actual", "uk": "EBITDA: факт"}), ("wait", 1500)],
        "steps": [
            {"act": [("scroll", {"en": "Executive attention", "uk": "Увага керівника"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("3 PROBLEMS", "Receivables −UAH 34.6m, raw materials −UAH 17.6m, South plant −UAH 14.0m."),
                     "uk": ("3 ПРОБЛЕМИ", "Дебіторка −34,6 млн грн, сировина −17,6 млн грн, завод «Південь» −14,0 млн грн.")}},
            {"act": [("click", {"en": "Simulate", "uk": "Змоделювати"}), ("wait", 2000),
                     ("click", {"en": "Cut purchasing costs by 5%", "uk": "Знизити закупівельні"}), ("wait", 1000),
                     ("click", {"en": "Stabilise the South plant team", "uk": "Стабілізувати команду"}), ("wait", 1200),
                     ("scroll", {"en": "Ready decisions", "uk": "Готові рішення"}), ("wait", 800)], "shots": 1,
             "cap": {"en": ("3 DECISIONS", "Collect client A receivables, cut purchasing 5%, stabilise the South team."),
                     "uk": ("3 РІШЕННЯ", "Повернути дебіторку клієнта А, закупівлі −5%, стабілізувати команду Півдня.")}},
            {"act": [("scroll", {"en": "Cash by month", "uk": "Гроші помісячно"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("CASH", "Still below the UAH 27.0m threshold from May 2027: plan financing too."),
                     "uk": ("ГРОШІ", "Нижче порогу 27,0 млн грн з травня 2027: потрібен ще план фінансування.")}},
            {"act": [("scroll", {"en": "Supplier payment terms", "uk": "Відстрочка постачальникам"}), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("EFFECT IN 12 MONTHS", "EBITDA +UAH 18.6m, lowest cash point +UAH 28.2m, workforce risk −13."),
                     "uk": ("ЕФЕКТ ЗА 12 МІС.", "EBITDA +18,6 млн грн, найнижча точка грошей +28,2 млн грн, кадровий ризик −13.")}},
        ],
        "hook": {"en": ("YEAR-END BOARD  ·  3 DECISIONS", "−9.8%", "EBITDA year to date, while revenue grows 8.5%. Three decisions for January."),
                 "uk": ("ПІДСУМКИ РОКУ ДЛЯ РАДИ  ·  3 РІШЕННЯ", "−9,8%", "EBITDA з початку року, хоча виручка росте на 8,5%. Три рішення на січень.")},
        "note": {"en": "Live demo on synthetic data, illustrative model", "uk": "Живе демо на синтетичних даних, модель ілюстративна"},
        "end": {"en": "Send this to your CEO before the board meeting.", "uk": "Перешліть генеральному директору до засідання ради."},
    },
    "hol-charts-2026": {
        "path": "/cases/chart-gallery/", "track": 1,
        "start": [("scroll", 150), ("wait", 1500)],
        "steps": [
            {"act": [("click", {"en": "Change over time", "uk": "Динаміка"}), ("wait", 1500), ("scroll", 900), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("CHANGE OVER TIME", "8 of the 42 types show change over time: from a line to a whole-year calendar."),
                     "uk": ("ДИНАМІКА", "8 із 42 типів показують зміну в часі: від лінії до календаря цілого року.")}},
            {"act": [("click", {"en": "Calendar heatmap", "uk": "Календарна теплова карта"}), ("wait", 2500)], "shots": 1,
             "cap": {"en": ("CALENDAR HEATMAP", "Daily values across a year: weekdays, seasons, spikes in one picture."),
                     "uk": ("КАЛЕНДАРНА ТЕПЛОВА КАРТА", "Щоденні значення за рік: дні тижня, сезони, сплески на одній картинці.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "How to choose", "uk": "Як обрати"}), ("wait", 2500),
                     ("scroll", {"en": "What should the chart show", "uk": "Що має показати графік"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("HOW TO CHOOSE", "Question first, then the form: compare, show change, structure, flows."),
                     "uk": ("ЯК ОБРАТИ", "Спершу питання, потім форма: порівняти, показати зміну, структуру, потоки.")}},
            {"act": [("scroll", {"en": "Mistakes that distort data", "uk": "Помилки, що спотворюють дані"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("BEFORE THE ANNUAL REPORT", "5 mistakes: two Y axes, 3D, a pie with ten slices, a truncated axis, a rainbow."),
                     "uk": ("ДО РІЧНОГО ЗВІТУ", "5 помилок: дві осі Y, об’ємні діаграми, кругова з десятьма секторами, обрізана вісь, веселка.")}},
        ],
        "hook": {"en": ("YEAR IN CHARTS  ·  ANNUAL REPORT", "42", "chart types for reports. Pick by the question, not by the software menu."),
                 "uk": ("РІК У ГРАФІКАХ  ·  РІЧНИЙ ЗВІТ", "42", "типи графіків для звітів. Обирайте за питанням, а не за меню програми.")},
        "note": {"en": "Interactive guide, sample data is illustrative", "uk": "Інтерактивний посібник, дані зразків умовні"},
        "end": {"en": "Send this to whoever builds your annual report.", "uk": "Перешліть тому, хто збирає ваш річний звіт."},
    },
    "hol-forecast-2027": {
        "path": "/cases/forecast-models/", "track": 4,
        "start": [("scroll", {"en": "Baselines", "uk": "Базові орієнтири"}), ("wait", 1500)],
        "steps": [
            {"act": [("click", {"en": "Fair comparison", "uk": "Чесне порівняння"}), ("wait", 2500),
                     ("mouse", (420, 6)), ("scroll", {"en": "Forecasts in the last test", "uk": "Прогнози останньої перевірки"}), ("wait", 3000)], "shots": 2, "gap": 900,
             "cap": {"en": ("4 TESTS × 12 MONTHS", "Each model forecasts months it has not seen. Coffee chain revenue, 2020 to 2025."),
                     "uk": ("4 ПЕРЕВІРКИ × 12 МІС.", "Кожна модель прогнозує місяці, яких не бачила. Виручка мережі кав’ярень з 2020 по 2025 рік.")}},
            {"act": [("scroll", {"en": "Accuracy of all models", "uk": "Точність усіх моделей"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("RANKING", "Most accurate here: Monte Carlo, MASE 0.38. Seasonal naive: 1.25, 18th of 20."),
                     "uk": ("РЕЙТИНГ", "Найточніша тут: Монте-Карло, MASE 0,38. Сезонний наївний: 1,25, 18-те місце з 20.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Scenarios", "uk": "Сценарії"}), ("wait", 3000),
                     ("scroll", {"en": "Online shop orders", "uk": "Замовлення інтернет-магазину"}), ("wait", 1200)], "shots": 2, "gap": 900,
             "cap": {"en": ("SCENARIOS", "Online shop orders: base forecast with an 80% band, optimistic and stress."),
                     "uk": ("СЦЕНАРІЇ", "Замовлення інтернет-магазину: базовий прогноз з коридором 80%, оптимістичний і стресовий.")}},
            {"act": [("scroll", {"en": "Three scenarios side by side", "uk": "Три сценарії поруч"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("THE RANGE", "Total for 2026: stress 133,175, base 165,188, optimistic 184,027 orders."),
                     "uk": ("ДІАПАЗОН", "Разом за 2026 рік: стрес 133 175, база 165 188, оптимізм 184 027 замовлень.")}},
        ],
        "hook": {"en": ("PLAN FOR 2027  ·  ONE NUMBER OR A RANGE", "−14% / +19%", "Orders against last year in the stress and optimistic scenarios. Same plan, two very different years."),
                 "uk": ("ПЛАН НА 2027  ·  ЧИСЛО ЧИ ДІАПАЗОН", "−14% / +19%", "Замовлення до минулого року в стресовому й оптимістичному сценарії. Один план, два дуже різні роки.")},
        "note": {"en": "Learning demo on synthetic data", "uk": "Навчальне демо на синтетичних даних"},
        "end": {"en": "Send this to whoever writes the 2027 plan.", "uk": "Перешліть тому, хто пише план на 2027 рік."},
    },
    # Редакція новин 31.12.2026 (слот C): Мінфін 30.12, офіційний курс НБУ на 31.12 і розрахунковий курс держбюджету-2026.
    # Цифри курсу лише в дописах з джерелом; у кадрі тільки цифри сторінки демо.
    "hol-forecast-2027-news": {
        "path": "/cases/forecast-models/", "track": 4,
        "start": None, "steps": None,
        "hook": {"en": ("YEAR-END HRYVNIA RATE  ·  PLAN FOR 2027", "−14% / +19%", "The budget rate was one number too. Your order plan: stress and optimistic scenarios against last year."),
                 "uk": ("КУРС НА КІНЕЦЬ РОКУ  ·  ПЛАН НА 2027", "−14% / +19%", "Курс у бюджеті теж був одним числом. Ваш план замовлень: стрес і оптимізм до минулого року.")},
        "note": {"en": "Learning demo on synthetic data", "uk": "Навчальне демо на синтетичних даних"},
        "gain": {"en": "Three scenarios instead of one number: the 2027 plan shows its room, from 133,175 to 184,027 orders, before the first January report.",
                 "uk": "Три сценарії замість одного числа: план на 2027 показує запас від 133 175 до 184 027 замовлень ще до першого січневого звіту."},
        "end": {"en": "Your 2027 plan: one number or three scenarios?", "uk": "Ваш план на 2027: одне число чи три сценарії?"},
    },
    "hol-terrain-flood": {
        "path": "/cases/community-terrain/", "track": 2,
        "start": [("scroll", 280), ("wait", 2500)],
        "steps": [
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Flooding", "uk": "Затоплення"}), ("wait", 3500),
                     ("scroll", 290), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("RIVER +3.0 M", "99.8 km² under water. 4 settlements, 1,440 residents, lose the road to a hospital."),
                     "uk": ("РІЧКА +3,0 М", "Під водою 99,8 км². 4 населені пункти, 1 440 мешканців, без дороги до лікарні.")}},
            {"act": [("click", {"en": "Raise the water", "uk": "Підняти воду"}), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("RAISE THE WATER", "Mala Ruta floods from +4.8 m, Zarichchia with 3,500 residents from +5.2 m."),
                     "uk": ("ПІДНІМАЄМО ВОДУ", "Мала Рута в зоні з +4,8 м, Заріччя з 3 500 мешканцями з +5,2 м.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Warning and coverage", "uk": "Оповіщення"}), ("wait", 3500),
                     ("scroll", 280), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("SIRENS", "5 existing sirens heard up to 3 km: 50% of residents, 30 settlements out of reach."),
                     "uk": ("СИРЕНИ", "5 наявних сирен, чутність до 3 км: 50% мешканців, 30 населених пунктів поза покриттям.")}},
            {"act": [("click", {"en": "Telecom towers", "uk": "Вежі зв’язку"}), ("wait", 3000)], "shots": 1, "result": True,
             "cap": {"en": ("TELECOM TOWERS", "3 towers on the best peaks: 92% of residents covered, 3,720 still without signal."),
                     "uk": ("ВЕЖІ ЗВ’ЯЗКУ", "3 вежі на найкращих вершинах: 92% мешканців, 3 720 ще без зв’язку.")}},
        ],
        "hook": {"en": ("NEW YEAR'S NIGHT  ·  SERVICES ON DUTY", "50%", "of residents hear a warning siren in this community. The terrain decides who is left out."),
                 "uk": ("НОВОРІЧНА НІЧ  ·  СЛУЖБИ НА ЧЕРГУВАННІ", "50%", "мешканців чують сирену оповіщення в цій громаді. Хто поза зоною, вирішує рельєф.")},
        "note": {"en": "Demo on synthetic data, fictional community", "uk": "Демо на синтетичних даних, громада умовна"},
        "end": {"en": "Send this to whoever runs civil protection in your community.", "uk": "Перешліть тому, хто відповідає за цивільний захист громади."},
    },
    "hol-maturity-2027": {
        "path": "/cases/data-maturity/", "track": 3,
        "start": [("scroll", {"en": "About your organisation", "uk": "Про вашу організацію"}), ("wait", 1500)],
        "steps": [
            {"act": [("click", {"en": "Start the assessment", "uk": "Почати оцінку"}), ("wait", 1500),
                     ("click", {"en": "Data comes up when a report is needed urgently.", "uk": "Про дані згадують, коли терміново потрібен звіт."}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("32 QUESTIONS", "8 dimensions, about 10 minutes. Answer how things are now, not how they should be."),
                     "uk": ("32 ПИТАННЯ", "8 вимірів, близько 10 хвилин. Відповідайте, як є зараз, а не як має бути.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Start", "uk": "Початок"}), ("wait", 1500),
                     ("click", {"en": "Company", "uk": "Компанія"}), ("wait", 2500)], "shots": 1,
             "cap": {"en": ("EXAMPLE: A COMPANY", "Nice dashboards: level 3 of 5, maturity index 42 of 100."),
                     "uk": ("ПРИКЛАД: КОМПАНІЯ", "Гарні дашборди: рівень 3 з 5, індекс зрілості 42 зі 100.")}},
            {"act": [("scroll", {"en": "Maturity profile", "uk": "Профіль зрілості"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("THE GAP", "Analytics 3.5, quality 2.3, reference data 1.8: analytics is ahead of the foundation."),
                     "uk": ("РОЗРИВ", "Аналітика 3,5, якість 2,3, довідники 1,8: аналітика випереджає основу.")}},
            {"act": [("scroll", {"en": "Three priorities", "uk": "Три пріоритети"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("3 PRIORITIES", "Data quality, reference data, architecture. Not a new BI platform first."),
                     "uk": ("3 ПРІОРИТЕТИ", "Якість даних, довідники, архітектура. Не нова BI-платформа першою.")}},
        ],
        "hook": {"en": ("NEW YEAR'S RESOLUTIONS  ·  DATA", "42/100", "Data maturity of a company with nice dashboards. Check yours in 10 minutes."),
                 "uk": ("НОВОРІЧНІ ОБІЦЯНКИ  ·  ДАНІ", "42/100", "Зрілість даних компанії з гарними дашбордами. Перевірте свою за 10 хвилин.")},
        "note": {"en": "Self assessment, example on illustrative answers", "uk": "Самооцінка, приклад на умовних відповідях"},
        "end": {"en": "Send this to whoever owns your data strategy for 2027.", "uk": "Перешліть тому, хто відповідає за стратегію даних на 2027 рік."},
    },
    "hol-kpi-2027": {
        "path": "/cases/kpi-practice/", "track": 0,
        "start": [("scroll", {"en": "Case 001", "uk": "Кейс 001"}), ("wait", 1500)],
        "steps": [
            {"act": [("scroll", {"en": "Which figure goes in the report", "uk": "Яку цифру поставити у звіт"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("THREE SOURCES", "April shipments: CRM UAH 1,240,000, ERP 1,108,000, accounting 987,000."),
                     "uk": ("ТРИ ДЖЕРЕЛА", "Відвантаження у квітні: CRM 1 240 000 ₴, ERP 1 108 000 ₴, бухгалтерія 987 000 ₴.")}},
            {"act": [("click", {"en": "ERP · Confirmed shipments", "uk": "ERP · Підтверджені відвантаження"}), ("wait", 600),
                     ("click", {"en": "Check", "uk": "Перевірити"}), ("wait", 1800)], "shots": 1,
             "cap": {"en": ("THE CHECK", "UAH 1,108,000: four April shipments. OR-063 was cancelled, OR-067 belongs to May."),
                     "uk": ("ПЕРЕВІРКА", "1 108 000 ₴: чотири квітневі відвантаження. ЗМ-063 скасовано, ЗМ-067 належить до травня.")}},
            {"act": [("scroll", {"en": "Why the three figures differ", "uk": "Чому три цифри різні"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("WHY THEY DIFFER", "CRM counts the signing, accounting counts the payment. Trap: period and date."),
                     "uk": ("ЧОМУ РІЗНІ", "CRM рахує підписання, бухгалтерія рахує оплату. Пастка: період і дата.")}},
            {"act": [("click", {"en": "KPI passport", "uk": "Паспорт KPI"}), ("wait", 1500), ("scroll", {"en": "Indicator", "uk": "Показник"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("KPI PASSPORT", "Question, selection rule, period, inputs, calculation, owner: head of sales."),
                     "uk": ("ПАСПОРТ KPI", "Питання, правило відбору, період, дані, розрахунок, власник: керівник продажів.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Nine traps", "uk": "Дев’ять пасток"}), ("wait", 2000),
                     ("scroll", {"en": "01 · 37 cases", "uk": "01 · 37"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("150 CASES, 9 TRAPS", "Wrong denominator 37 cases, sample scope 36, unit of count 23. Learn them before setting targets."),
                     "uk": ("150 КЕЙСІВ, 9 ПАСТОК", "Хибний знаменник 37 кейсів, межі вибірки 36, одиниця рахунку 23. Вивчіть їх до цілей на рік.")}},
        ],
        "hook": {"en": ("TARGETS FOR 2027  ·  ONE KPI", "3 FIGURES", "for April shipments from CRM, ERP and accounting. Which one goes in the report?"),
                 "uk": ("ЦІЛІ НА 2027  ·  ОДИН KPI", "3 ЦИФРИ", "відвантажень за квітень з CRM, ERP і бухгалтерії. Яку поставити у звіт?")},
        "note": {"en": "Training cases on synthetic data", "uk": "Навчальні кейси на синтетичних даних"},
        "end": {"en": "Send this to whoever sets your team's KPIs for 2027.", "uk": "Перешліть тому, хто ставить KPI вашій команді на 2027 рік."},
    },
    "hol-access-holiday": {
        "path": "/cases/transport-accessibility/", "track": 2,
        "start": [("select", "hospital"), ("wait", 1500), ("scroll", 860), ("wait", 2000)],
        "steps": [
            {"act": [("wait", 600)], "shots": 2, "gap": 1100,
             "cap": {"en": ("HOSPITAL  ·  BUS  ·  DAYTIME", "55% of residents within an hour. Median trip 54 min."),
                     "uk": ("ЛІКАРНЯ  ·  АВТОБУС  ·  ДЕНЬ", "55% мешканців у межах години. Медіанна дорога 54 хв.")}},
            {"act": [("click", {"en": "Car", "uk": "Авто"}), ("wait", 1500), ("scroll", 860), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("BY CAR", "100% within an hour, median 13 min. No settlement beyond the limit."),
                     "uk": ("АВТО", "100% у межах години, медіана 13 хв. Жодного населеного пункту поза межею.")}},
            {"act": [("click", {"en": "On foot", "uk": "Пішки"}), ("wait", 1500), ("scroll", 860), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("ON FOOT", "40% within an hour, median 100 min. 26,770 residents beyond the limit."),
                     "uk": ("ПІШКИ", "40% у межах години, медіана 100 хв. 26 770 мешканців поза межею.")}},
            {"act": [("click", {"en": "Bus", "uk": "Автобус"}), ("wait", 800), ("click", {"en": "Evening", "uk": "Вечір"}), ("wait", 1500),
                     ("scroll", 860), ("wait", 1200)], "shots": 2, "gap": 1100, "result": True,
             "cap": {"en": ("EVENING BUS", "48% within an hour, median 69 min. 8 settlements with no bus at all."),
                     "uk": ("ВЕЧІРНІЙ АВТОБУС", "48% у межах години, медіана 69 хв. 8 населених пунктів зовсім без автобуса.")}},
        ],
        "hook": {"en": ("HOLIDAYS  ·  FEWER BUSES", "48%", "of residents reach the hospital within an hour by evening bus. By car: 100%."),
                 "uk": ("СВЯТА  ·  МЕНШЕ АВТОБУСІВ", "48%", "мешканців доїдуть до лікарні за годину вечірнім автобусом. Авто: 100%.")},
        "note": {"en": "Demo on synthetic data, fictional community", "uk": "Демо на синтетичних даних, громада умовна"},
        "end": {"en": "Send this to whoever plans transport in your community.", "uk": "Перешліть тому, хто планує транспорт у вашій громаді."},
    },
    "hol-graph-ties": {
        "path": "/cases/graph-analytics/", "track": 4,
        "start": [("scroll", 800), ("wait", 2500)],
        "steps": [
            {"act": [("wait", 600)], "shots": 2, "gap": 1100,
             "cap": {"en": ("THE NETWORK", "242 people, 541 ties: 268 informal, 273 with services. Colour shows need."),
                     "uk": ("МЕРЕЖА", "242 людини, 541 зв’язок: 268 неформальних, 273 зі службами. Колір показує потребу.")}},
            {"act": [("click", {"en": "No support network", "uk": "Без мережі підтримки"}), ("wait", 1800), ("scroll", 800), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("NO SUPPORT NETWORK", "14 people with high or critical need. The rest of the network is dimmed."),
                     "uk": ("БЕЗ МЕРЕЖІ ПІДТРИМКИ", "14 людей з високою або критичною потребою. Решту мережі приглушено.")}},
            {"act": [("select", "signal:careGap"), ("wait", 1800), ("scroll", 800), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("SIGNAL", "Needs care, no caregiver: 9 people. A task for a social worker, not a guess."),
                     "uk": ("СИГНАЛ", "Догляд потрібен, доглядальника немає: 9 людей. Задача для соцпрацівника, а не здогадка.")}},
            {"act": [("click", "P-6722"), ("wait", 2500), ("scroll", {"en": "Profile", "uk": "Профіль"}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("NO. 1 OF 242", "Aged 82, lives alone: need index 67, critical. Signal: chronic conditions without follow-up."),
                     "uk": ("№ 1 З 242", "82 роки, живе сам: індекс потреби 67, критичний. Сигнал: хронічні стани без нагляду.")}},
        ],
        "hook": {"en": ("FAMILY HOLIDAYS  ·  WHO IS ALONE", "14", "people with high or critical need and no support network, in a graph of 242."),
                 "uk": ("СІМЕЙНІ СВЯТА  ·  ХТО САМ", "14", "людей з високою або критичною потребою без мережі підтримки, у графі з 242.")},
        "note": {"en": "Demo on synthetic data, no real personal data", "uk": "Демо на синтетичних даних, без реальних персональних даних"},
        "end": {"en": "Send this to whoever runs social services in your community.", "uk": "Перешліть тому, хто керує соціальними службами громади."},
    },
    "hol-anomaly-spike": {
        "path": "/cases/anomaly-detection/", "track": 1,
        "start": [("scroll", {"en": 640, "uk": 657}), ("wait", 900)],                 # дашборд сам перемикається на хмару за кілька секунд
        "steps": [
            {"act": [("click", {"en": "Records", "uk": "Записи"}), ("wait", 3500), ("scroll", {"en": "Features", "uk": "Ознаки"}), ("wait", 800)], "shots": 3, "gap": 900,
             "cap": {"en": ("5,897 PAYMENTS", "Each point is a payment, 6 expense groups. Feature deviation: 117 signals."),
                     "uk": ("5 897 ПЛАТЕЖІВ", "Кожна точка є платежем, 6 груп витрат. Відхилення ознак: 117 сигналів.")}},
            {"act": [("click", {"en": "Isolation forest", "uk": "Ліс ізоляції"}), ("wait", 3000), ("scroll", {"en": "Features", "uk": "Ознаки"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("ISOLATION FOREST", "Another method, 69 signals: none in travel, 28 in goods."),
                     "uk": ("ЛІС ІЗОЛЯЦІЇ", "Інший метод, 69 сигналів: у відрядженнях жодного, у товарах 28.")}},
            {"act": [("click", {"en": "Nearest neighbours", "uk": "Найближчі сусіди"}), ("wait", 3000), ("scroll", {"en": "Features", "uk": "Ознаки"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("NEAREST NEIGHBOURS", "73 signals. Each method sees its own part of the unusual."),
                     "uk": ("НАЙБЛИЖЧІ СУСІДИ", "73 сигнали. Кожен метод бачить свою частину незвичного.")}},
            {"act": [("click", {"en": "Feature deviation", "uk": "Відхилення ознак"}), ("wait", 3000),
                     ("click", {"en": "Start with the most unusual", "uk": "Почати з найнезвичнішого"}), ("wait", 3000),
                     ("scroll", {"en": 960, "uk": 975}), ("wait", 900)], "shots": 2, "gap": 1000, "result": True,
             "cap": {"en": ("#1 OF 5,897", "Internet, branch 3: UAH 30,200, 10 times the usual payment. Flagged by 3 of 3 methods."),
                     "uk": ("№ 1 З 5 897", "Інтернет, філія 3: 30 200 грн, у 10 разів більше за звичний платіж. Позначили 3 методи з 3.")}},
        ],
        "hook": {"en": ("AFTER THE HOLIDAYS  ·  PAYMENT SPIKE", "117", "unusual payments, while every month stays within ±5% of plan. Season or anomaly?"),
                 "uk": ("ПІСЛЯ СВЯТ  ·  СПЛЕСК ПЛАТЕЖІВ", "117", "нетипових платежів, хоча кожен місяць у межах ±5% від плану. Сезон чи аномалія?")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "end": {"en": "Send this to whoever approves payments in your organisation.", "uk": "Перешліть тому, хто погоджує платежі у вашій організації."},
    },
    "hol-twin-winter": {
        "path": "/cases/community-twin/", "track": 0,
        "start": [("scroll", 330), ("wait", 2500)],
        "steps": [
            {"act": [("wait", 600)], "shots": 3, "gap": 900,
             "cap": {"en": ("THE TWIN", "Velyka Ruta: 32 settlements, 44,670 residents. 6 layers, 139 objects, 17 sources."),
                     "uk": ("ДВІЙНИК", "Велика Рута: 32 населені пункти, 44 670 мешканців. 6 шарів, 139 об’єктів, 17 джерел.")}},
            {"act": [("click", {"en": "06", "uk": "06"}), ("wait", 2500), ("scroll", 330), ("wait", 1200)], "shots": 2, "gap": 900,
             "cap": {"en": ("SAFETY AND RISKS", "Shelters, resilience points, pumping stations, the 1% flood zone and siren range."),
                     "uk": ("БЕЗПЕКА Й РИЗИКИ", "Укриття, пункти незламності, насосні станції, зона паводку 1% і чутність сирен.")}},
            {"act": [("scroll", {"en": "Passport data status", "uk": "Стан даних паспорта"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("DATA STATUS", "84%: 43 of 50 indicators up to date. 5 stale, 1 where sources disagree, 1 with no data."),
                     "uk": ("СТАН ДАНИХ", "84%: 43 з 50 показників актуальні. 5 застарілі, 1 з розбіжністю джерел, 1 без даних.")}},
            {"act": [("click", {"en": "Stale", "uk": "Застаріло"}), ("wait", 1500), ("scroll", {"en": 2390, "uk": 2420}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("STALE BEFORE WINTER", "Roads in poor condition 42%, data from June 2024. Street lighting 70%, from March 2023."),
                     "uk": ("ЗАСТАРІЛО ДО ЗИМИ", "Дороги в поганому стані 42%, дані червня 2024. Вулиці з освітленням 70%, дані березня 2023.")}},
            {"act": [("scroll", {"en": "Community card", "uk": "Картка громади"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("SOURCES DISAGREE", "Register: 49,050 residents. Twin estimate from electricity meters: 44,670. Gap +9.8%."),
                     "uk": ("РОЗБІЖНІСТЬ ДЖЕРЕЛ", "У реєстрі 49 050 мешканців. Оцінка двійника за лічильниками: 44 670. Різниця +9,8%.")}},
        ],
        "hook": {"en": ("WINTER IN THE COMMUNITY  ·  DATA PASSPORT", "84%", "of 50 indicators are up to date. Shelters, roads and lighting are not."),
                 "uk": ("ЗИМА В ГРОМАДІ  ·  ПАСПОРТ ДАНИХ", "84%", "із 50 показників актуальні. Укриття, дороги й освітлення ні.")},
        "note": {"en": "Demo on synthetic data, fictional community", "uk": "Демо на синтетичних даних, громада умовна"},
        "end": {"en": "Send this to whoever gets your community ready for winter.", "uk": "Перешліть тому, хто готує вашу громаду до зими."},
    },
    "hol-bridges-lane": {
        "path": "/cases/kyiv-bridges/", "track": 3,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Reversible lanes", "uk": "Реверсний рух"}), ("wait", 2500),
                  ("scroll", {"en": "Roadway", "uk": "Проїзна частина"}), ("wait", 1200)],
        "steps": [
            {"act": [("click", {"en": "Morning window", "uk": "Ранкове вікно"}), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("07:00-10:00  ·  MORNING", "Paton Bridge, 2+2+1: the middle lane goes to the right bank. 3 lanes against 2."),
                     "uk": ("07:00-10:00  ·  РАНОК", "Міст Патона, 2+2+1: середня смуга йде на правий берег. 3 смуги проти 2.")}},
            {"act": [("click", {"en": "Evening window", "uk": "Вечірнє вікно"}), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("16:00-20:00  ·  EVENING", "The same lane turns to the left bank: 2 lanes against 3."),
                     "uk": ("16:00-20:00  ·  ВЕЧІР", "Та сама смуга повертає на лівий берег: 2 смуги проти 3.")}},
            {"act": [("scroll", {"en": "Daily delay on the bridge", "uk": "Затримки на мосту"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("ONE LANE, AS IN THE CITY", "Delay on all bridges 8.4k vehicle-hours a day: −2.1k against no reversible lanes."),
                     "uk": ("ОДНА СМУГА, ЯК У МІСТІ", "Затримки на всіх мостах 8,4 тис. авто-год за добу: −2,1 тис. проти схеми без реверсу.")}},
            {"act": [("scroll", {"en": "A day on the bridge", "uk": "Доба на мосту"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("A DAY ON THE BRIDGE", "Fill is the flow, the line is capacity, red is the queue: the morning and evening peaks."),
                     "uk": ("ДОБА НА МОСТУ", "Заливка: потік, лінія: пропускна здатність, червоне: черга. Ранковий і вечірній пік.")}},
            {"act": [("click", {"en": "Reversible lanes on all", "uk": "Реверс на всіх"}), ("wait", 2500),
                     ("scroll", {"en": "Daily delay on the bridge", "uk": "Затримки на мосту"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("ALL THREE-LANE BRIDGES", "Delay on all bridges 6.9k vehicle-hours, −3.7k. Longest queue on Paton 470 instead of 578."),
                     "uk": ("УСІ ТРИСМУГОВІ МОСТИ", "Затримки на всіх мостах 6,9 тис. авто-год, −3,7 тис. Найдовша черга на Патона 470 замість 578.")}},
        ],
        "hook": {"en": ("FIRST WORKING MONDAY AHEAD  ·  PATON BRIDGE", "−2.1K", "vehicle-hours of delay a day on all Kyiv bridges. One reversible lane does it."),
                 "uk": ("ПЕРШИЙ РОБОЧИЙ ПОНЕДІЛОК  ·  МІСТ ПАТОНА", "−2,1 ТИС.", "авто-годин затримок за добу на всіх мостах Києва. Це робить одна реверсна смуга.")},
        "note": {"en": "Teaching model on open data, simplified", "uk": "Навчальна модель на відкритих даних, спрощена"},
        "end": {"en": "Send this to whoever manages traffic in your city.", "uk": "Перешліть тому, хто керує організацією руху у вашому місті."},
    },
    "hol-terrain-thaw": {
        "path": "/cases/community-terrain/", "track": 1,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Flooding", "uk": "Затоплення"}), ("wait", 3500),
                  ("scroll", 450), ("wait", 1500)],
        "steps": [
            {"act": [("range", ({"en": "Water rise", "uk": "Підйом води"}, 1.8)), ("wait", 2500), ("scroll", 450), ("wait", 1500)], "shots": 2, "gap": 1000,
             "cap": {"en": ("+1.8 M  ·  ONCE IN 3 YEARS", "52.8 km² under water. Ostriv, 260 residents, is in the flood zone."),
                     "uk": ("+1,8 М  ·  РАЗ НА 3 РОКИ", "Під водою 52,8 км². Острів, 260 мешканців, у зоні затоплення.")}},
            {"act": [("range", ({"en": "Water rise", "uk": "Підйом води"}, 2.6)), ("wait", 2500), ("scroll", 450), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("+2.6 M  ·  ONCE IN 5 YEARS", "Zaplavne floods too. Ostriv loses the road to a hospital."),
                     "uk": ("+2,6 М  ·  РАЗ НА 5 РОКІВ", "Заплавне теж під водою. Острів втрачає дорогу до лікарні.")}},
            {"act": [("range", ({"en": "Water rise", "uk": "Підйом води"}, 3.0)), ("wait", 2500), ("scroll", 450), ("wait", 1500)], "shots": 2, "gap": 1000,
             "cap": {"en": ("+3.0 M  ·  ONCE IN 7 YEARS", "4 settlements, 1,440 residents, have no road to a hospital. Only 2 are under water."),
                     "uk": ("+3,0 М  ·  РАЗ НА 7 РОКІВ", "4 населені пункти, 1 440 мешканців, без дороги до лікарні. Під водою лише 2.")}},
            {"act": [("scroll", {"en": "Who is at risk", "uk": "Хто під загрозою"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("CUT OFF, NOT FLOODED", "Luhove floods only from +3.8 m, Stepove at 165 m from above 10 m. Both lose the road first."),
                     "uk": ("ВІДРІЗАНІ, НЕ ЗАТОПЛЕНІ", "Лугове топить лише з +3,8 м, Степове на 165 м понад 10 м. Обидва першими втрачають дорогу.")}},
        ],
        "hook": {"en": ("THAW  ·  MELTWATER", "165 M", "Stepove sits high above the river. When it rises 3 m, the village still loses the road to a hospital."),
                 "uk": ("ВІДЛИГА  ·  ТАЛІ ВОДИ", "165 М", "Степове стоїть високо над річкою. Коли вона підніметься на 3 м, село все одно втратить дорогу до лікарні.")},
        "note": {"en": "Demo on synthetic data, fictional community", "uk": "Демо на синтетичних даних, громада умовна"},
        "end": {"en": "Send this to whoever plans the spring flood response in your community.", "uk": "Перешліть тому, хто готує громаду до весняної повені."},
    },
    "hol-fraud-audit": {
        "path": "/cases/fraud-analytics/", "track": 2,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Schemes and networks", "uk": "Схеми й мережі"}), ("wait", 3000),
                  ("scroll", 680), ("wait", 1500)],                      # кадр 0: граф мережі під хуком, а не текст сторінки
        "steps": [
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Overview", "uk": "Огляд"}), ("wait", 2500),
                     ("scroll", 280), ("wait", 500), ("click", {"en": "Rules", "uk": "Правила"}), ("wait", 1800), ("scroll", {"en": "Sent to review", "uk": "На перевірку"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("RULES", "8 transparent rules: 470 cases to review, 39% real fraud, net benefit UAH 3.7m a year."),
                     "uk": ("ПРАВИЛА", "8 прозорих правил: 470 справ на перевірку, 39% справжні, чиста вигода 3,7 млн грн на рік.")}},
            {"act": [("scroll", 280), ("wait", 500), ("click", {"en": "Logistic regression", "uk": "Логістична регресія"}), ("wait", 1800),
                     ("scroll", {"en": "Sent to review", "uk": "На перевірку"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("RISK MODEL", "360 reviews, 3.0% of recipients: UAH 13.1m under suspicion, net benefit UAH 5.6m a year."),
                     "uk": ("МОДЕЛЬ РИЗИКУ", "360 перевірок, 3,0% отримувачів: 13,1 млн грн під підозрою, чиста вигода 5,6 млн грн на рік.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Model and threshold", "uk": "Модель і поріг"}), ("wait", 2500),
                     ("scroll", {"en": "ROC curve", "uk": "ROC-крива"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("ROC CURVE", "Rules AUC 0.90, regression 0.98: the model separates fraud from honest cases better."),
                     "uk": ("ROC-КРИВА", "Правила AUC 0,90, регресія 0,98: модель краще відділяє шахрайство від чесних випадків.")}},
            {"act": [("scroll", {"en": "Confusion matrix", "uk": "Матриця помилок"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("THE 360 REVIEWS", "Test sample: 72 frauds caught, 27 honest people bothered. The top 5% of scores hold 80% of fraud."),
                     "uk": ("360 ПЕРЕВІРОК", "72 випадки шахрайства спіймано, 27 чесних потурбовано. У верхніх 5% оцінок 80% шахрайства.")}},
        ],
        "hook": {"en": ("AUDIT PLAN FOR 2027  ·  360 REVIEWS", "39% → 71%", "of flagged cases are real fraud: rules against a risk model, same review capacity."),
                 "uk": ("ПЛАН ПЕРЕВІРОК НА 2027  ·  360 СПРАВ", "39% → 71%", "позначених справ справді шахрайські: правила проти моделі ризику, той самий обсяг перевірок.")},
        "note": {"en": "Demo on synthetic data, fictional region", "uk": "Демо на синтетичних даних, область умовна"},
        "end": {"en": "Send this to whoever plans payment audits for 2027.", "uk": "Перешліть тому, хто планує перевірки виплат на 2027 рік."},
    },
    "hol-me-reports": {
        "path": "/cases/monitoring-evaluation/", "track": 3,
        "start": [("scroll", {"en": "Reach against need", "uk": "Охоплення проти потреби"}), ("wait", 1500)],     # кадр 0: карта охоплення
        "steps": [
            {"act": [("scroll", {"en": "People reached", "uk": "Охоплено людей"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("THE PROGRAMME", "32,870 people reached, 104% of plan. 16 of 22 indicators on track, 4 off track."),
                     "uk": ("ПРОГРАМА", "Охоплено 32 870 людей, 104% плану. 16 з 22 показників за планом, 4 відстають.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Data quality", "uk": "Якість даних"}), ("wait", 2500),
                     ("scroll", {"en": "Scores on the DQA standards", "uk": "Оцінка за стандартами DQA"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("DATA QUALITY", "Index 88 of 100. Partner D: 70, source checks confirm 85.9% against a 90% threshold."),
                     "uk": ("ЯКІСТЬ ДАНИХ", "Індекс 88 зі 100. Партнер D: 70, звірка з документами 85,9% при порозі 90%.")}},
            {"act": [("scroll", {"en": "Double counting", "uk": "Подвійний облік"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("DOUBLE COUNTING", "Partner reports add up to 35,760. The same people in A and D: −1,840. Twice in D: −620."),
                     "uk": ("ПОДВІЙНИЙ ОБЛІК", "Сума звітів партнерів 35 760. Ті самі люди в базах A і D: −1 840. Двічі в базі D: −620.")}},
            {"act": [("scroll", {"en": "Unique people", "uk": "Унікальних людей"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("FOR THE DONOR REPORT", "32,870 unique people by pseudonymous ID. Confirmed by source checks: 30,568."),
                     "uk": ("У ЗВІТ ДОНОРУ", "32 870 унікальних людей за знеособленим ID. Підтверджено звіркою: 30 568.")}},
        ],
        "hook": {"en": ("ANNUAL DONOR REPORTS  ·  REACH", "35,760 → 32,870", "Sum of partner reports against unique people. 2,890 were counted twice."),
                 "uk": ("РІЧНІ ЗВІТИ ДОНОРАМ  ·  ОХОПЛЕННЯ", "35 760 → 32 870", "Сума звітів партнерів проти унікальних людей. 2 890 пораховано двічі.")},
        "note": {"en": "Live demo on synthetic data, fictional programme", "uk": "Живе демо на синтетичних даних, програма умовна"},
        "end": {"en": "Send this to whoever signs your programme's annual report.", "uk": "Перешліть тому, хто підписує річний звіт програми."},
    },
    "hol-route-snow": {
        "path": "/cases/route-planning/", "track": 1,
        "start": [("scroll", 200), ("wait", 1500)],
        "steps": [
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Scenarios", "uk": "Сценарії"}), ("wait", 2500),
                     ("scroll", {"en": "A normal day", "uk": "Звичайний день"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("WHAT HAPPENS IF", "A normal day: UAH 51.2k, 1,410 km. City bridge under repair: +185 km, +0.6%."),
                     "uk": ("ЩО БУДЕ, ЯКЩО", "Звичайний день: 51,2 тис. грн, 1 410 км. Міст на ремонті: +185 км, +0,6%.")}},
            {"act": [("click", {"en": ("Open in dispatch", 1), "uk": ("Відкрити в диспетчерській", 1)}), ("wait", 2500), ("scroll", 200), ("wait", 600),
                     ("click", {"en": "Play the day", "uk": "Відтворити день"}), ("wait", 1500)], "shots": 3, "gap": 900,
             "cap": {"en": ("BRIDGE CLOSED", "The optimiser rebuilt every route: 1,594 km instead of 1,410, all delivered."),
                     "uk": ("МІСТ ЗАКРИТО", "Оптимізатор перебудував маршрути: 1 594 км замість 1 410, усе доставлено.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Scenarios", "uk": "Сценарії"}), ("wait", 2500),
                     ("click", {"en": ("Open in dispatch", 3), "uk": ("Відкрити в диспетчерській", 3)}), ("wait", 3000), ("scroll", 200), ("wait", 1200)], "shots": 2, "gap": 900,
             "cap": {"en": ("PLUS BLACK ICE", "Speeds drop by a quarter, on dirt roads by 40%. The routes are rebuilt again."),
                     "uk": ("ЩЕ Й ОЖЕЛЕДЬ", "Швидкість нижча на чверть, на ґрунтових дорогах на 40%. Маршрути перебудовано ще раз.")}},
            {"act": [("scroll", {"en": "Change log", "uk": "Журнал змін"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("BRIDGE AND ICE", "UAH 52,126 for the day, +UAH 880 in total. 98% on time, all delivered."),
                     "uk": ("МІСТ І ОЖЕЛЕДЬ", "52 126 грн за день, разом +880 грн. Вчасно 98%, усе доставлено.")}},
        ],
        "hook": {"en": ("ROAD CLOSED  ·  SNOW AND REPAIRS", "+185 KM", "A bridge under repair, yet the day costs only 0.6% more: the optimiser rebuilt the routes."),
                 "uk": ("ДОРОГУ ЗАКРИТО  ·  СНІГ І РЕМОНТ", "+185 КМ", "Міст на ремонті, а день дорожчий лише на 0,6%: оптимізатор перебудував маршрути.")},
        "note": {"en": "Synthetic region, real optimiser", "uk": "Регіон синтетичний, оптимізатор справжній"},
        "end": {"en": "Send this to whoever plans your winter deliveries.", "uk": "Перешліть тому, хто планує доставки взимку."},
    },
    "hol-twin-passport": {
        "path": "/cases/community-twin/", "track": 4,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Twin map", "uk": "Карта двійника"}), ("wait", 3000),
                  ("scroll", 250), ("wait", 1500)],                       # кадр 0: карта громади з об'єктами
        "steps": [
            {"act": [("click", {"en": "1% flood", "uk": "Паводок 1%"}), ("wait", 2000)], "shots": 2, "gap": 900,
             "cap": {"en": ("ONE MAP", "Schools, clinics, shelters, pumping stations and the 1-in-100-year flood zone on one terrain."),
                     "uk": ("ОДНА КАРТА", "Школи, амбулаторії, укриття, насосні й зона паводку раз на 100 років на одному рельєфі.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Settlements", "uk": "Населені пункти"}), ("wait", 2500),
                     ("scroll", 250), ("wait", 900)], "shots": 1,
             "cap": {"en": ("LUHOVE", "610 residents by the twin estimate, 731 in the register: +19.8%. Aged 65+: 35%."),
                     "uk": ("ЛУГОВЕ", "610 мешканців за оцінкою двійника, у реєстрі 731: +19,8%. Віком 65+: 35%.")}},
            {"act": [("scroll", {"en": "Travel time", "uk": "Час у дорозі"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("TRAVEL TIME", "Clinic and hospital: 40 min by car, 121 min by bus."),
                     "uk": ("ЧАС У ДОРОЗІ", "Амбулаторія й лікарня: 40 хв авто, 121 хв автобусом.")}},
            {"act": [("scroll", {"en": "Risks", "uk": "Ризики"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("8 SIGNALS", "The siren cannot be heard. Public facilities in the 1-in-100-year flood zone. Too few shelter places for pupils."),
                     "uk": ("8 СИГНАЛІВ", "Сирену не чути. Соціальні об’єкти в зоні паводку раз на 100 років. Учням бракує місць в укритті.")}},
            {"act": [("click", {"en": "On the map", "uk": "На карті"}), ("wait", 2500), ("scroll", 330), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("35 PASSPORTS", "Every settlement opens in one tap, on the map and as an XLSX passport."),
                     "uk": ("35 ПАСПОРТІВ", "Кожен населений пункт відкривається одним дотиком: на карті й паспортом XLSX.")}},
        ],
        "hook": {"en": ("START OF THE YEAR  ·  VILLAGE PASSPORT", "8 SIGNALS", "in one village of 610 residents. No siren heard, a hospital 121 min away by bus."),
                 "uk": ("ГРОМАДА НА ПОЧАТКУ РОКУ  ·  ПАСПОРТ СЕЛА", "8 СИГНАЛІВ", "в одному селі з 610 мешканців. Сирени не чути, до лікарні 121 хв автобусом.")},
        "note": {"en": "Demo on synthetic data, fictional community", "uk": "Демо на синтетичних даних, громада умовна"},
        "end": {"en": "Send this to the head of your community.", "uk": "Перешліть голові вашої громади."},
    },
    "hol-exec-cash": {
        "path": "/cases/executive-dashboard/", "track": 0,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Cash", "uk": "Гроші"}), ("wait", 3000),
                  ("scroll", {"en": 610, "uk": 628}), ("wait", 1500)],     # кадр 0: потік грошей
        "steps": [
            {"act": [("scroll", {"en": "Cash now", "uk": "Гроші зараз"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("CASH NOW", "UAH 37.1m against a UAH 27.0m threshold. DSO 63 days, a year ago 45."),
                     "uk": ("ГРОШІ ЗАРАЗ", "37,1 млн грн при порозі 27,0 млн грн. DSO 63 дні, рік тому 45.")}},
            {"act": [("scroll", {"en": "Receivables by client", "uk": "Дебіторка за клієнтами"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("KEY CLIENT A", "24% of revenue, DSO 98 days, +39 in 6 months. UAH 19.3m overdue beyond 60 days."),
                     "uk": ("КЛЮЧОВИЙ КЛІЄНТ А", "24% виручки, DSO 98 днів, +39 за 6 місяців. 19,3 млн грн прострочено понад 60 днів.")}},
            {"act": [("mouse", (420, 6)), ("scroll", {"en": "12-month cash forecast", "uk": "Прогноз грошей на 12 місяців"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("IF NOTHING CHANGES", "Lowest cash point −UAH 13.1m. Below the threshold from March 2027, for 8 months."),
                     "uk": ("ЯКЩО НІЧОГО НЕ МІНЯТИ", "Найнижча точка грошей −13,1 млн грн. Нижче порогу з березня 2027, 8 місяців.")}},
            {"act": [("range", ({"en": "Key client A", "uk": "Ключовий клієнт А"}, -45)), ("wait", 1500),
                     ("mouse", (420, 6)), ("scroll", {"en": "Other clients pay", "uk": "Інші клієнти платять"}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("CLIENT A PAYS 45 DAYS EARLIER", "Lowest cash point UAH 8.6m instead of −13.1m. Below the threshold from June 2027, not March."),
                     "uk": ("КЛІЄНТ А ПЛАТИТЬ НА 45 ДН. РАНІШЕ", "Найнижча точка грошей 8,6 млн грн замість −13,1 млн. Нижче порогу з червня 2027, а не з березня.")}},
        ],
        "hook": {"en": ("FIRST WORKING MONDAY  ·  RECEIVABLES", "UAH 34.6M", "stuck in receivables above last year's level. DSO 63 days against 45."),
                 "uk": ("ПЕРШИЙ РОБОЧИЙ ПОНЕДІЛОК  ·  ДЕБІТОРКА", "34,6 МЛН ГРН", "осіли в дебіторці понад рівень року тому. DSO 63 дні проти 45.")},
        "note": {"en": "Live demo on synthetic data, illustrative model", "uk": "Живе демо на синтетичних даних, модель ілюстративна"},
        "end": {"en": "Send this to your CFO on the first working day.", "uk": "Перешліть фінансовому директору в перший робочий день."},
    },
    "hol-sales-discounts": {
        "path": "/cases/sales-margin/", "track": 2,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Sales managers", "uk": "Менеджери"}), ("wait", 2500),
                  ("scroll", {"en": "Ranking by revenue against", "uk": "Рейтинг за виручкою проти"}), ("wait", 1500)],   # кадр 0: два рейтинги з лініями
        "steps": [
            {"act": [("wait", 600)], "shots": 1,
             "cap": {"en": ("REVENUE OR PROFIT", "Andrii M.: #3 by revenue growth (+29%), #7 by profit growth (−3%)."),
                     "uk": ("ВИРУЧКА ЧИ ПРИБУТОК", "Андрій М.: 3-й за зростанням виручки (+29%), 7-й за прибутком (−3%).")}},
            {"act": [("scroll", {"en": "Discounts off list: 2025", "uk": "Знижки від прайсу: 2025"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("DISCOUNTS BY MANAGER", "Andrii M. 24.9% off list, +5.6 pp. Dmytro L. +5.4 pp, Tetiana H. +4.7 pp."),
                     "uk": ("ЗНИЖКИ ЗА МЕНЕДЖЕРАМИ", "Андрій М.: 24,9% від прайсу, +5,6 п.п. Дмитро Л. +5,4 п.п., Тетяна Г. +4,7 п.п.")}},
            {"act": [("range", ({"en": "Bonus base", "uk": "База"}, 0)), ("wait", 1500),
                     ("scroll", {"en": "Bonus simulator", "uk": "Симулятор бонусу"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("BONUS ON PROFIT", "Same UAH 3.4m fund, shared by profit: Andrii M. −UAH 236.5k, Yuliia B. +UAH 129.3k."),
                     "uk": ("БОНУС ЗА ПРИБУТОК", "Той самий фонд 3,4 млн грн за прибутком: Андрій М. −236,5 тис. грн, Юлія Б. +129,3 тис. грн.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Scenarios", "uk": "Сценарії"}), ("wait", 2500),
                     ("click", {"en": "Reset", "uk": "Скинути"}), ("wait", 1000), ("click", {"en": "Discount discipline", "uk": "Дисципліна знижок"}), ("wait", 2000),
                     ("scroll", {"en": "Restore the 2025 margin", "uk": "Повернути маржу"}), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("DISCOUNT DISCIPLINE", "Roll back the extra discounts, cut promotions 40%: gross profit +UAH 18.0m, margin 25.5%."),
                     "uk": ("ДИСЦИПЛІНА ЗНИЖОК", "Повернути надбавки до знижок, промо −40%: валовий прибуток +18,0 млн грн, маржа 25,5%.")}},
        ],
        "hook": {"en": ("JANUARY SALES  ·  DISCOUNTS", "14.5% → 18.1%", "Discounts off list, Jan to Oct against 2025. The cost: −UAH 17.3m of gross profit."),
                 "uk": ("СІЧНЕВІ РОЗПРОДАЖІ  ·  ЗНИЖКИ", "14,5% → 18,1%", "Знижки від прайсу, січень-жовтень проти 2025. Ціна: −17,3 млн грн валового прибутку.")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "end": {"en": "Send this to your sales director before the January sales.", "uk": "Перешліть комерційному директору до січневих розпродажів."},
    },
    "hol-anomaly-explain": {
        "path": "/cases/anomaly-detection/", "track": 4,
        "start": [("scroll", {"en": 640, "uk": 657}), ("wait", 900), ("click", {"en": "Records", "uk": "Записи"}), ("wait", 3500)],   # кадр 0: хмара платежів
        "steps": [
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Signals", "uk": "Сигнали"}), ("wait", 2500),
                     ("scroll", {"en": "Signals: 117", "uk": "Сигнали: 117"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("117 SIGNALS", "The most unusual first. Each row: group, amount, deviation level and the reasons."),
                     "uk": ("117 СИГНАЛІВ", "Від найнезвичнішого. У кожному рядку: група, сума, рівень відхилення і причини.")}},
            {"act": [("click", "P-03453"), ("wait", 1800), ("scroll", "P-03453 ·"), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("WHY IT WAS FLAGGED", "Cleaning, UAH 1,539,539: 98 times the usual payment of UAH 15,700. Flagged by 3 of 3 methods."),
                     "uk": ("ЧОМУ ПОЗНАЧЕНО", "Прибирання, 1 539 539 грн: у 98 разів більше за звичний платіж 15 700 грн. Позначили 3 методи з 3.")}},
            {"act": [("scroll", {"en": "May be normal if", "uk": "Може бути нормою"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("NORMAL OR A PROBLEM", "May be normal: an annual payment, an advance. May be a problem: an extra zero, an inflated invoice."),
                     "uk": ("НОРМА ЧИ ПРОБЛЕМА", "Може бути нормою: річний платіж, аванс. Може бути проблемою: зайвий нуль, завищений рахунок.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Threshold and review", "uk": "Поріг і перевірка"}), ("wait", 2500),
                     ("scroll", {"en": "Deviation threshold", "uk": "Поріг відхилення"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("THE COST OF A THRESHOLD", "At 3.5σ: 117 signals, 62% useful, 78% of problems found. 15.6 h of review."),
                     "uk": ("ЦІНА ПОРОГУ", "При 3,5σ: 117 сигналів, 62% корисні, знайдено 78% проблем. 15,6 год на перевірку.")}},
        ],
        "hook": {"en": ("AFTER THE HOLIDAYS  ·  PAYMENT REVIEW", "98×", "the usual payment to one counterparty. The demo says why it is flagged and what to check."),
                 "uk": ("ПІСЛЯ СВЯТ  ·  ПЕРЕВІРКА ПЛАТЕЖІВ", "98×", "звичного платежу одному контрагенту. Демо пояснює, чому платіж позначено і що перевірити.")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "end": {"en": "Send this to whoever reviews payments in your finance team.", "uk": "Перешліть тому, хто перевіряє платежі у фінансовій службі."},
    },
    "hol-graph-clean": {
        "path": "/cases/graph-analytics/", "track": 3,
        "start": [("scroll", 800), ("wait", 2500)],                          # кадр 0: мережа зв'язків
        "steps": [
            {"act": [("select", "signal:duplicates"), ("wait", 1800), ("scroll", 800), ("wait", 1200)], "shots": 2, "gap": 1000,
             "cap": {"en": ("POSSIBLE DUPLICATES", "4 pairs of records: same age, sex and community, similar data. 8 people highlighted."),
                     "uk": ("МОЖЛИВІ ДУБЛІ", "4 пари записів: збіг віку, статі, громади і схожі дані. Виділено 8 людей.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Signals", "uk": "Сигнали"}), ("wait", 2500),
                     ("scroll", {"en": "Limited mobility or a serious", "uk": "Обмежена мобільність"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("NEEDS CARE, NO CAREGIVER", "9 people on the list. P-7103 and P-5909: both women aged 86, community B."),
                     "uk": ("ПОТРІБЕН ДОГЛЯД", "9 людей у списку. P-7103 і P-5909: обидві жінки 86 років, громада Б.")}},
            {"act": [("click", {"en": "Possible duplicate records", "uk": "Можливі дублікати"}), ("wait", 1800),
                     ("scroll", {"en": "Same age, sex", "uk": "Збіг віку"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("THE SAME PERSON?", "P-5909 ↔ P-7103: record similarity 87%. A duplicate looks like an isolated person and distorts the analysis."),
                     "uk": ("ТА САМА ЛЮДИНА?", "P-5909 ↔ P-7103: схожість записів 87%. Дубль виглядає як ізольована людина і спотворює аналіз.")}},
            {"act": [("click", {"en": "Show in the network", "uk": "Показати в мережі"}), ("wait", 2500), ("scroll", 800), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("WHAT TO DO", "Check the 4 pairs and merge the records if it is the same person."),
                     "uk": ("ЩО ЗРОБИТИ", "Перевірити 4 пари й об’єднати записи, якщо це та сама людина.")}},
        ],
        "hook": {"en": ("NEW YEAR DATA CLEAN-UP  ·  DUPLICATES", "4 PAIRS", "of possible duplicate records. A duplicate looks like an isolated person and distorts the analysis."),
                 "uk": ("ПРИБИРАННЯ ДАНИХ НА НОВИЙ РІК  ·  ДУБЛІ", "4 ПАРИ", "можливих дублікатів записів. Дубль виглядає як ізольована людина і спотворює аналіз.")},
        "note": {"en": "Demo on synthetic data, no real personal data", "uk": "Демо на синтетичних даних, без реальних персональних даних"},
        "end": {"en": "Send this to whoever keeps your register of service users.", "uk": "Перешліть тому, хто веде реєстр отримувачів послуг."},
    },
    "hol-access-hospital": {
        "path": "/cases/transport-accessibility/", "track": 0,
        "start": [("select", "hospital"), ("wait", 1500), ("scroll", 860), ("wait", 2000)],   # кадр 0: карта ізохрон до лікарні
        "steps": [
            {"act": [("wait", 600)], "shots": 2, "gap": 1100,
             "cap": {"en": ("HOSPITAL  ·  BUS  ·  DAYTIME", "27 settlements, 19,890 residents, are more than 60 min away. Median trip 54 min."),
                     "uk": ("ЛІКАРНЯ  ·  АВТОБУС  ·  ДЕНЬ", "27 населених пунктів, 19 890 мешканців, далі ніж 60 хв. Медіанна дорога 54 хв.")}},
            {"act": [("scroll", {"en": "Residents by travel time", "uk": "Мешканці за часом"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("BEYOND THE HOUR", "60 to 90 min: 12,260 residents. Over 90 min or no connection: 7,630."),
                     "uk": ("ПОЗА ГОДИНОЮ", "Від 60 до 90 хв: 12 260 мешканців. Понад 90 хв або без сполучення: 7 630.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Population coverage", "uk": "Покриття населення"}), ("wait", 2500),
                     ("select", "hospital"), ("wait", 2000), ("scroll", {"en": "Car: within", "uk": "Авто: у межах"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("CAR, BUS, ON FOOT", "Within an hour: car 100%, bus 55%, on foot 40%. Aged 65+ by bus: 48%."),
                     "uk": ("АВТО, АВТОБУС, ПІШКИ", "У межах години: авто 100%, автобус 55%, пішки 40%. Люди 65+ автобусом: 48%.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Scenarios", "uk": "Сценарії"}), ("wait", 2500),
                     ("select", "hospital"), ("wait", 2000), ("click", {"en": "Reopen the Luhove crossing", "uk": "Відновити переправу"}), ("wait", 2500),
                     ("scroll", {"en": "Within 60 min", "uk": "У межах 60 хв"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("CROSSING AND MORE BUSES", "Reopened crossing, twice as many rural trips: 60% within an hour, +2,090 people."),
                     "uk": ("ПЕРЕПРАВА І ЧАСТІШІ РЕЙСИ", "Відкрита переправа, удвічі більше сільських рейсів: 60% у межах години, +2 090 осіб.")}},
            {"act": [("scroll", {"en": "Where the trip became shorter", "uk": "Де дорога стала коротшою"}), ("wait", 1500)], "shots": 2, "gap": 1100, "result": True,
             "cap": {"en": ("WHERE TRIPS GOT SHORTER", "6,910 residents in 12 settlements gain 10+ min. 24 settlements beyond the hour instead of 27."),
                     "uk": ("ДЕ ДОРОГА КОРОТША", "6 910 мешканців у 12 населених пунктах швидше на 10+ хв. Поза годиною 24 пункти замість 27.")}},
        ],
        "hook": {"en": ("WINTER ROADS  ·  HOSPITAL BY BUS", "19,890", "residents are more than an hour from a hospital by bus. By car, everyone is within an hour."),
                 "uk": ("ЗИМОВІ ДОРОГИ  ·  ЛІКАРНЯ АВТОБУСОМ", "19 890", "мешканців далі ніж за годину від лікарні автобусом. Авто: усі в межах години.")},
        "note": {"en": "Demo on synthetic data, fictional community", "uk": "Демо на синтетичних даних, громада умовна"},
        "end": {"en": "Send this to whoever plans access to healthcare in your community.", "uk": "Перешліть тому, хто відповідає за доступ до лікарні у вашій громаді."},
    },
    "hol-forecast-season": {
        "path": "/cases/forecast-models/", "track": 1,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Comparison", "uk": "Порівняння"}), ("wait", 2500),
                  ("select", "power"), ("wait", 3500), ("mouse", (420, 6)),
                  ("scroll", {"en": "Forecasts in the last test", "uk": "Прогнози останньої перевірки"}), ("wait", 3000)],   # кадр 0: графік прогнозів
        "steps": [
            {"act": [("wait", 600)], "shots": 2, "gap": 900,
             "cap": {"en": ("WINTER PEAKS", "Community electricity use, 2019 to 2025. Each model forecasts 12 months it has not seen, 4 times."),
                     "uk": ("ЗИМОВІ ПІКИ", "Енергоспоживання громади з 2019 по 2025 рік. Кожна модель 4 рази прогнозує 12 місяців, яких не бачила.")}},
            {"act": [("scroll", {"en": "Accuracy of all models", "uk": "Точність усіх моделей"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("WITH SEASONALITY", "Time series decomposition: error 2.2%, most accurate in 3 of 4 tests. Holt-Winters: 2.8%."),
                     "uk": ("З СЕЗОННІСТЮ", "Декомпозиція ряду: похибка 2,2%, найточніша в 3 з 4 перевірок. Холт-Вінтерс: 2,8%.")}},
            {"act": [("scroll", {"en": "Moving average", "uk": "Ковзне середнє"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("WITHOUT SEASONALITY", "Naive forecast, “same as last month”: error 28.4%. Holt’s trend with no season: 54.5%."),
                     "uk": ("БЕЗ СЕЗОННОСТІ", "Наївний прогноз «як минулого місяця»: похибка 28,4%. Тренд Холта без сезону: 54,5%.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "How a model works", "uk": "Як працює модель"}), ("wait", 2500),
                     ("select", "power"), ("wait", 3500), ("mouse", (420, 6)),
                     ("scroll", {"en": "What the model sees in this data", "uk": "Що модель бачить у цих даних"}), ("wait", 1500)], "shots": 1, "result": True,
             "cap": {"en": ("HOLT-WINTERS", "A seasonal coefficient for every month of the year. Error on 12 months the model did not see: 2.5%."),
                     "uk": ("ХОЛТ-ВІНТЕРС", "Сезонний коефіцієнт для кожного місяця року. Похибка на 12 місяцях, яких модель не бачила: 2,5%.")}},
        ],
        "hook": {"en": ("JANUARY DIP  ·  SEASONALITY", "28.4%", "Error of a “same as last month” forecast on a seasonal series. A model with seasonality: 2.2%."),
                 "uk": ("СІЧНЕВИЙ СПАД  ·  СЕЗОННІСТЬ", "28,4%", "похибка прогнозу «як минулого місяця» на сезонному ряду. Модель із сезонністю: 2,2%.")},
        "note": {"en": "Learning demo on synthetic data", "uk": "Навчальне демо на синтетичних даних"},
        "end": {"en": "Send this to whoever builds your monthly forecast.", "uk": "Перешліть тому, хто робить щомісячний прогноз."},
    },
    "hol-twin-registers": {
        "path": "/cases/community-twin/", "track": 3,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Population", "uk": "Населення"}), ("wait", 3000),
                  ("scroll", {"en": "From the register to the real number", "uk": "Від реєстру до реальної кількості"}), ("wait", 1500)],
        "steps": [
            {"act": [("wait", 600)], "shots": 2, "gap": 900,
             "cap": {"en": ("FROM REGISTER TO REALITY", "49,050 in the register. −7,633 do not live here, +3,253 IDPs do. Estimate: 44,670."),
                     "uk": ("ВІД РЕЄСТРУ ДО РЕАЛЬНОСТІ", "У реєстрі 49 050. −7 633 тут не живуть, +3 253 ВПО живуть. Оцінка: 44 670.")}},
            {"act": [("scroll", {"en": "Three independent estimates", "uk": "Три незалежні оцінки"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("3 ESTIMATES", "Meters × household 44,865. GP registrations ÷ 0.9: 44,350. Cleaned register: 44,797."),
                     "uk": ("3 ОЦІНКИ", "Лічильники × домогосподарство 44 865. Декларації ÷ 0,9: 44 350. Очищений реєстр: 44 797.")}},
            {"act": [("scroll", {"en": "Where the register departs", "uk": "Де реєстр розходиться"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("BY VILLAGE", "Hlyboke +39%, Stepove +34%, Zalissia +33%: the register runs a third above the estimate."),
                     "uk": ("ЗА СЕЛАМИ", "Глибоке +39%, Степове +34%, Залісся +33%: реєстр на третину більший за оцінку.")}},
            {"act": [("scroll", {"en": "The gap on the map", "uk": "Розбіжність на карті"}), ("wait", 1500)], "shots": 2, "gap": 900,
             "cap": {"en": ("ON THE MAP", "The gap between register and estimate for every settlement, from under 5% to 30% and more."),
                     "uk": ("НА КАРТІ", "Розбіжність реєстру й оцінки для кожного населеного пункту: від менше 5% до 30% і більше.")}},
            {"act": [("scroll", {"en": "Projection to 2035", "uk": "Прогноз до 2035 року"}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("BY 2035", "38,996 residents (−12.7%). 1,116 fewer school-age children: 45 classes of 25."),
                     "uk": ("ДО 2035 РОКУ", "38 996 мешканців (−12,7%). Дітей шкільного віку менше на 1 116: це 45 класів по 25.")}},
        ],
        "hook": {"en": ("NEW YEAR  ·  REGISTER VS REALITY", "7,633", "register records for people who do not live in the community. How many residents are there really?"),
                 "uk": ("НОВИЙ РІК  ·  РЕЄСТР ПРОТИ РЕАЛЬНОСТІ", "7 633", "записи реєстру про людей, які не живуть у громаді. Скільки мешканців насправді?")},
        "note": {"en": "Demo on synthetic data, fictional community", "uk": "Демо на синтетичних даних, громада умовна"},
        "end": {"en": "Send this to whoever plans your community budget per resident.", "uk": "Перешліть тому, хто планує бюджет громади на кількість мешканців."},
    },
    "hol-maturity-levels": {
        "path": "/cases/data-maturity/", "track": 0,
        "start": [("click", {"en": "Community", "uk": "Громада"}), ("wait", 2500), ("mouse", (420, 6))],
        "steps": [
            {"act": [("wait", 600)], "shots": 2, "gap": 900,
             "cap": {"en": ("LEVEL 2 OF 5", "Repeatable: regular reports, mostly manual. Index 21 of 100, target for a community 3.3."),
                     "uk": ("РІВЕНЬ 2 З 5", "Повторюваний: регулярні звіти, здебільшого вручну. Індекс 21 зі 100, ціль для громади 3,3.")}},
            {"act": [("scroll", {"en": "Maturity profile", "uk": "Профіль зрілості"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("THE PROFILE", "Reference data 1.3 and security 1.7 against a target of 4. Culture 2.5 against 3."),
                     "uk": ("ПРОФІЛЬ", "Довідники 1,3 і безпека 1,7 при цілі 4. Культура 2,5 при цілі 3.")}},
            {"act": [("scroll", {"en": "Three priorities", "uk": "Три пріоритети"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("NEXT LEVEL", "Each priority from level 1 to 2. First step: bring the 2 or 3 most used reference lists into one place."),
                     "uk": ("НАСТУПНИЙ РІВЕНЬ", "Кожен пріоритет з рівня 1 на 2. Перший крок: зібрати 2 або 3 головні довідники в одному місці з кодами.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Roadmap", "uk": "Дорожня карта"}), ("wait", 2500),
                     ("scroll", {"en": "30 days", "uk": "30 днів"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("30, 90, 180 DAYS", "Remove shared passwords. Appoint data owners. Test a restore from backup once."),
                     "uk": ("30, 90, 180 ДНІВ", "Прибрати спільні паролі. Призначити власників даних. Один раз перевірити відновлення з копії.")}},
            {"act": [("scroll", {"en": "What not to do now", "uk": "Чого не робити зараз"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("WHAT NOT TO DO", "No new BI platform while key metrics are counted in different ways. Definitions and quality first."),
                     "uk": ("ЧОГО НЕ РОБИТИ", "Не купувати нову BI-платформу, поки показники рахуються по-різному. Спершу визначення і якість.")}},
        ],
        "hook": {"en": ("DATA STRATEGY FOR THE YEAR", "LEVEL 2/5", "Regular reports, mostly manual, and figures differ between them. What to do at this level?"),
                 "uk": ("СТРАТЕГІЯ ДАНИХ НА РІК", "РІВЕНЬ 2/5", "Звіти регулярні, але здебільшого вручну, і цифри між ними різняться. Що робити на цьому рівні?")},
        "note": {"en": "Self assessment, example on illustrative answers", "uk": "Самооцінка, приклад на умовних відповідях"},
        "end": {"en": "Send this to whoever writes your data strategy for the year.", "uk": "Перешліть тому, хто пише стратегію даних на рік."},
    },
    "hol-fraud-schemes": {
        "path": "/cases/fraud-analytics/", "track": 4,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Schemes and networks", "uk": "Схеми й мережі"}), ("wait", 3000),
                  ("scroll", 740), ("wait", 1500)],                      # кадр 0: граф мережі C3, цифри мережі над підписом
        "steps": [
            {"act": [("wait", 600)], "shots": 2, "gap": 900,
             "cap": {"en": ("NETWORK C3", "Stepove: 7 people, 1 account, 2 phones. UAH 442k paid, 86% applied online, 43% at night."),
                     "uk": ("МЕРЕЖА C3", "Степовий: 7 людей, 1 рахунок, 2 телефони. Виплачено 442 тис. грн, онлайн 86%, уночі 43%.")}},
            {"act": [("click", {"en": "Show investigation result", "uk": "Показати результат розслідування"}), ("wait", 1500), ("scroll", 250), ("wait", 900)], "shots": 1,
             "cap": {"en": ("INVESTIGATION", "Top networks by model score: 100% fraud. Only in the demo: a real queue has no result yet."),
                     "uk": ("РОЗСЛІДУВАННЯ", "Мережі з найвищою оцінкою: 100% шахрайства. Є лише в демо: у реальній черзі результату ще немає.")}},
            {"act": [("click", {"en": "0.88", "uk": "0,88"}), ("wait", 2500), ("scroll", 740), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("NETWORK C11", "Luhove: 10 people, 1 account, 3 phones, UAH 491k. Same operator as in C3: OP-17."),
                     "uk": ("МЕРЕЖА C11", "Луговий: 10 людей, 1 рахунок, 3 телефони, 491 тис. грн. Той самий оператор, що в C3: OP-17.")}},
            {"act": [("scroll", {"en": "Operators with unusual", "uk": "Оператори з нетиповою"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("OPERATOR OP-17", "363 applications, +4.0 σ above the average approval share, 66 in the review queue."),
                     "uk": ("ОПЕРАТОР OP-17", "363 заяви, +4,0 σ до середньої частки схвалень, 66 у черзі на перевірку.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Overview", "uk": "Огляд"}), ("wait", 2500),
                     ("scroll", {"en": "Schemes: how much", "uk": "Схеми: скільки"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("90 OF 107", "Network cases in the review queue: 84%, UAH 5.6m. Payments after death: 45 of 45."),
                     "uk": ("90 ЗІ 107", "Справи мереж у черзі на перевірку: 84%, 5,6 млн грн. Виплати після смерті: 45 з 45.")}},
        ],
        "hook": {"en": ("2027 AUDITS  ·  SHARED ACCOUNTS", "90 / 107", "network fraud cases reach the review queue. A scheme shows up in the network, not in a single application."),
                 "uk": ("ПЕРЕВІРКИ 2027  ·  СПІЛЬНІ РАХУНКИ", "90 / 107", "справ мережевих схем потрапляють у чергу перевірки. Схему видно в мережі, а не в окремій заяві.")},
        "note": {"en": "Demo on synthetic data, fictional region", "uk": "Демо на синтетичних даних, область умовна"},
        "end": {"en": "Send this to whoever runs payment controls.", "uk": "Перешліть тому, хто відповідає за контроль виплат."},
    },
    "hol-dq-regions": {
        "path": "/cases/data-quality-dashboard/", "track": 1,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Data quality", "uk": "Якість даних"}), ("wait", 2500),
                  ("mouse", (420, 6)), ("scroll", {"en": "Quality target", "uk": "Цільовий рівень якості"}), ("wait", 1500)],   # кадр 0: KPI якості
        "steps": [
            {"act": [("scroll", {"en": "Quality matrix", "uk": "Матриця якості"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("REGION × DOMAIN", "Below the 97% target: registries in Volyn 96.68%, Kharkiv 96.70%, Odesa 96.87%."),
                     "uk": ("РЕГІОН × НАПРЯМ", "Нижче цілі 97%: реєстри Волинської 96,68%, Харківської 96,70%, Одеської 96,87%.")}},
            {"act": [("select", "odesa"), ("wait", 2500), ("scroll", {"en": "Quality target", "uk": "Цільовий рівень якості"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("ODESA OBLAST", "Quality 97.43%, 106.2K invalid records, 17 segments below target (28.3%)."),
                     "uk": ("ОДЕСЬКА ОБЛАСТЬ", "Якість 97,43%, невалідних 106,2 тис. записів, 17 сегментів нижче цілі (28,3%).")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Data sources", "uk": "Джерела даних"}), ("wait", 2500),
                     ("mouse", (420, 6)), ("scroll", {"en": "Source catalogue", "uk": "Каталог джерел"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("SOURCES IN ODESA", "Service recipients register: availability 99.51%, latency 156 ms, quality 96.87%."),
                     "uk": ("ДЖЕРЕЛА ОДЕСЬКОЇ", "Реєстр отримувачів послуг: доступність 99,51%, затримка 156 мс, якість 96,87%.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Reports", "uk": "Звіти"}), ("wait", 2500),
                     ("mouse", (420, 6)), ("scroll", {"en": "Report contents", "uk": "Склад звіту"}), ("wait", 900),
                     ("click", {"en": "Download PDF", "uk": "Завантажити PDF"}), ("wait", 2500)], "shots": 1, "result": True,
             "cap": {"en": ("REPORT FOR THE OBLAST", "A 7-section PDF for Odesa from the current filters, built in the browser in a minute."),
                     "uk": ("ЗВІТ ПО ОБЛАСТІ", "PDF із 7 розділів для Одеської за поточними фільтрами, у браузері, за хвилину.")}},
        ],
        "hook": {"en": ("REGIONAL REPORTING  ·  DATA QUALITY", "94 / 360", "segments of region, domain and month fall below the 97% target. The 97.55% average does not show them."),
                 "uk": ("ЗВІТНІСТЬ РЕГІОНІВ  ·  ЯКІСТЬ ДАНИХ", "94 / 360", "сегменти «регіон, напрям, місяць» нижче цілі 97%. Середня якість 97,55% їх не показує.")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "end": {"en": "Send this to whoever collects reports from your regions.", "uk": "Перешліть тому, хто збирає звітність регіонів."},
    },
    "hol-bridges-all": {
        "path": "/cases/kyiv-bridges/", "track": 2,
        "start": [("scroll", 400), ("wait", 1500)],                          # кадр 0: карта мостів о 08:00 на правий берег
        "steps": [
            {"act": [("click", {"en": "Play the day", "uk": "Відтворити добу"}), ("wait", 900)], "shots": 4, "gap": 850,
             "cap": {"en": ("PLAY THE DAY", "Hour by hour the model spreads 600,000 daily trips across 6 bridges. Colour shows the load."),
                     "uk": ("ВІДТВОРЕННЯ ДОБИ", "Година за годиною модель розподіляє 600 000 поїздок на добу між 6 мостами. Колір показує завантаження.")}},
            {"act": [("slider", ({"en": "Hour", "uk": "Година"}, 8)), ("wait", 1800), ("scroll", {"en": "Bridge load", "uk": "Завантаження мостів"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("08:00  ·  TO THE RIGHT BANK", "4 of 6 bridges over capacity: Metro 105%, Podilskyi 104%, South 104%, Paton 103%."),
                     "uk": ("08:00  ·  НА ПРАВИЙ БЕРЕГ", "4 з 6 мостів понад пропускну здатність: Метро 105%, Подільський 104%, Південний 104%, Патона 103%.")}},
            {"act": [("scroll", 400), ("wait", 500), ("slider", ({"en": "Hour", "uk": "Година"}, 13)), ("wait", 1800),
                     ("scroll", {"en": "Average trip across the Dnipro\n", "uk": "Середня поїздка через Дніпро\n"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("13:00", "Average trip 31 min instead of 40. 134 cars queuing instead of 1,474. No bridge over capacity."),
                     "uk": ("13:00", "Середня поїздка 31 хв замість 40. У чергах 134 авто замість 1 474. Жоден міст не понад пропускну.")}},
            {"act": [("scroll", 400), ("wait", 500), ("click", {"en": "To the left bank", "uk": "На лівий берег"}), ("wait", 1200),
                     ("slider", ({"en": "Hour", "uk": "Година"}, 18)), ("wait", 2000), ("scroll", 540), ("wait", 1000)], "shots": 2, "gap": 900,
             "cap": {"en": ("18:00  ·  TO THE LEFT BANK", "The evening peak runs the other way: 4 of 6 bridges over capacity, 1,320 cars queuing."),
                     "uk": ("18:00  ·  НА ЛІВИЙ БЕРЕГ", "Вечірній пік іде у зворотний бік: 4 з 6 мостів понад пропускну, 1 320 авто в чергах.")}},
            {"act": [("slider", ({"en": "Hour", "uk": "Година"}, 22)), ("wait", 2000), ("scroll", 540), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("22:00", "25 min across the Dnipro, no queues. The same city, a different hour: plan trips around the peak."),
                     "uk": ("22:00", "25 хв через Дніпро, черг немає. Те саме місто, інша година: плануйте поїздки в обхід піку.")}},
        ],
        "hook": {"en": ("A DAY ON 6 BRIDGES  ·  08:00", "1,474", "cars queuing at the bridges in the morning peak. At 13:00 there are 134. Play the day and see when to cross."),
                 "uk": ("ДОБА НА 6 МОСТАХ  ·  08:00", "1 474", "авто в чергах на мостах у ранковий пік. О 13:00 їх 134. Відтворіть добу і побачите, коли їхати.")},
        "note": {"en": "Teaching model on open data, simplified", "uk": "Навчальна модель на відкритих даних, спрощена"},
        "end": {"en": "Send this to whoever plans your team's office hours.", "uk": "Перешліть тому, хто планує графік роботи вашої команди."},
    },
    "hol-forecast-range": {
        "path": "/cases/forecast-models/", "track": 3,
        "start": [("click", {"en": "Monte Carlo simulation: How it works", "uk": "Імітація Монте-Карло: Як працює"}), ("wait", 3000),
                  ("select", "cafe"), ("wait", 3500), ("mouse", (420, 6)),
                  ("scroll", {"en": "What the model sees in this data", "uk": "Що модель бачить у цих даних"}), ("wait", 1500)],   # кадр 0: віяло траєкторій
        "steps": [
            {"act": [("scroll", {"en": "Coffee shop chain revenue", "uk": "Виручка мережі кав’ярень"}), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("COFFEE CHAIN REVENUE", "Forecast for 12 months with 80% and 95% bands instead of one number."),
                     "uk": ("ВИРУЧКА МЕРЕЖІ КАВ’ЯРЕНЬ", "Прогноз на 12 місяців з коридорами 80% і 95% замість одного числа.")}},
            {"act": [("scroll", {"en": "the model did not see the last", "uk": "модель не бачила останні"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("THE CHECK", "On 12 months the model did not see: error 3.1%, actual inside the 80% band 75% of the time."),
                     "uk": ("ПЕРЕВІРКА", "На 12 місяцях, яких модель не бачила: похибка 3,1%, факт у коридорі 80% у 75% випадків.")}},
            {"act": [("scroll", {"en": "What the model sees in this data", "uk": "Що модель бачить у цих даних"}), ("wait", 1200)], "shots": 2, "gap": 900,
             "cap": {"en": ("1,000 POSSIBLE YEARS", "Revenue over 12 months: probability of exceeding 19,876 thousand UAH is 20%."),
                     "uk": ("1 000 МОЖЛИВИХ РОКІВ", "Виручка за 12 місяців: імовірність перевищити 19 876 тис. грн становить 20%.")}},
            {"act": [("range", ("", 0)), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("A MODEST PLAN", "Over 19,125 thousand UAH: probability 98%."),
                     "uk": ("СКРОМНИЙ ПЛАН", "Понад 19 125 тис. грн: імовірність 98%.")}},
            {"act": [("range", ("", 99999)), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("AN AMBITIOUS PLAN", "Over 20,221 thousand UAH: only 2%. A plan becomes a risk with a probability, not a promise."),
                     "uk": ("АМБІТНИЙ ПЛАН", "Понад 20 221 тис. грн: лише 2%. План стає ризиком з імовірністю, а не обіцянкою.")}},
        ],
        "hook": {"en": ("“THIS YEAR WILL BE BETTER”  ·  A RANGE", "98% → 2%", "Chance of beating an annual revenue plan of 19.1m vs 20.2m UAH. One forecast, 1,000 possible years."),
                 "uk": ("«ЦЕЙ РІК БУДЕ КРАЩИМ»  ·  ДІАПАЗОН", "98% → 2%", "Шанс виконати річний план виручки 19,1 млн грн проти 20,2 млн грн. Один прогноз, 1 000 можливих років.")},
        "note": {"en": "Learning demo on synthetic data", "uk": "Навчальне демо на синтетичних даних"},
        "end": {"en": "Send this to whoever sets next year's revenue target.", "uk": "Перешліть тому, хто ставить план виручки на рік."},
    },
    "hol-me-earned": {
        "path": "/cases/monitoring-evaluation/", "track": 0,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Budget and cost", "uk": "Бюджет і вартість"}), ("wait", 3000),
                  ("mouse", (420, 6)), ("scroll", {"en": "Budget (BAC)", "uk": "Бюджет (BAC)"}), ("wait", 1500)],   # кадр 0: KPI партнера B
        "steps": [
            {"act": [("scroll", {"en": "Spent against work done", "uk": "Витрачено проти зробленого"}), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("SPENT VS DONE", "Each dot is a partner. Partner B, facility repairs: 74% of budget spent, 54% of work done."),
                     "uk": ("ВИТРАЧЕНО ПРОТИ ЗРОБЛЕНОГО", "Кожна точка партнер. Партнер B, ремонт закладів: витрачено 74% бюджету, зроблено 54% робіт.")}},
            {"act": [("scroll", {"en": "Cumulative spending", "uk": "Витрати наростаючим підсумком"}), ("wait", 600),
                     ("click", {"en": "Whole programme", "uk": "Уся програма"}), ("wait", 2500), ("scroll", {"en": "Cumulative spending", "uk": "Витрати наростаючим підсумком"}), ("wait", 1200)], "shots": 2, "gap": 900,
             "cap": {"en": ("WHOLE PROGRAMME", "CPI 0.96: €0.96 of work per €1 spent. Forecast €12.85m against a €12.00m budget."),
                     "uk": ("УСЯ ПРОГРАМА", "CPI 0,96: €0,96 роботи на кожен витрачений €1. Прогноз €12,85 млн при бюджеті €12,00 млн.")}},
            {"act": [("scroll", {"en": "Cost per result", "uk": "Вартість результату"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("COST PER RESULT", "Repaired facility: €49k by estimate, €66k in fact (+35%). Micro-grant: +42%."),
                     "uk": ("ВАРТІСТЬ РЕЗУЛЬТАТУ", "Відремонтований заклад: €49 тис. за кошторисом, €66 тис. фактично (+35%). Мікрогрант: +42%.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Indicators (IPTT)", "uk": "Показники (IPTT)"}), ("wait", 3000),
                     ("select", "critical"), ("wait", 2000), ("mouse", (420, 6)), ("scroll", {"en": "4 indicators", "uk": "4 показники"}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("FORECAST TO THE END", "4 of 22 off track, each with a forecast to the end: jobs, micro-grants, barrier-free access."),
                     "uk": ("ПРОГНОЗ ДО КІНЦЯ", "4 з 22 відстають, у кожного прогноз до кінця: робочі місця, мікрогранти, безбар’єрність.")}},
        ],
        "hook": {"en": ("2027 PROGRAMME PLANNING  ·  EARNED VALUE", "−€1.42M", "forecast overrun for the repairs partner: 74% of budget spent, 54% of work done."),
                 "uk": ("ПЛАН ПРОГРАМИ НА 2027  ·  ОСВОЄНИЙ ОБСЯГ", "−€1,42 МЛН", "прогноз перевитрати партнера з ремонтів: витрачено 74% бюджету, зроблено 54% робіт.")},
        "note": {"en": "Live demo on synthetic data, fictional programme", "uk": "Живе демо на синтетичних даних, програма умовна"},
        "end": {"en": "Send this to whoever plans your programme budget for 2027.", "uk": "Перешліть тому, хто планує бюджет програми на 2027 рік."},
    },
    # Ролик тижня 07.12.2026 (IG13: кейс з інфоприводом): у грудні громади й області ухвалюють бюджети на 2027 рік,
    # рейтинги закладів впливають на розподіл коштів; той самий рейтинг лікарень з іншими вагами дає інший порядок.
    "hospital-weights": {
        "path": "/cases/hospital-index/", "track": 2,
        "start": [("scroll", {"en": "With the whole network", "uk": "З усією мережею"}), ("wait", 1500)],
        "steps": [
            {"act": [("scroll", {"en": "Range of places", "uk": "Діапазон місць"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("BASELINE WEIGHTS", "22 hospitals, 28 indicators, one scale. Regional clinical is #1, City hospital No. 2 is #8."),
                     "uk": ("БАЗОВІ ВАГИ", "22 лікарні, 28 індикаторів, одна шкала. Обласна клінічна перша, Міська лікарня №2 восьма.")}},
            {"act": [("scroll", {"en": "Block weights", "uk": "Ваги блоків"}), ("wait", 700),
                     ("click", {"en": "Patient first", "uk": "Пацієнт у центрі"}), ("wait", 2500)], "shots": 1,
             "cap": {"en": ("PATIENT FIRST", "Same data, another weight set: the patient block counts for more."),
                     "uk": ("ПАЦІЄНТ У ЦЕНТРІ", "Ті самі дані, інший набір ваг: блок «Пацієнти» важить більше.")}},
            {"act": [("scroll", {"en": "Range of places", "uk": "Діапазон місць"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("NEW ORDER", "Yasenove is now #1, Vyshneve #5, Regional clinical #8."),
                     "uk": ("НОВИЙ ПОРЯДОК", "Ясенове тепер перше, Вишневе п'яте, Обласна клінічна восьма.")}},
            {"act": [("scroll", {"en": "Biggest moves", "uk": "Найбільше змінили місце"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("WHO MOVED", "City hospital No. 2: 8 → 17. Regional clinical: 1 → 8. Vyshneve: 12 → 5."),
                     "uk": ("ХТО ЗСУНУВСЯ", "Міська лікарня №2: 8 → 17. Обласна клінічна: 1 → 8. Вишневе: 12 → 5.")}},
            {"act": [("scroll", {"en": "Block weights", "uk": "Ваги блоків"}), ("wait", 500),
                     ("click", {"en": "Conditional expert", "uk": "Умовні експертні"}), ("wait", 2500),
                     ("scroll", {"en": "Gap between", "uk": "Розрив між"}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("CHECK ROBUSTNESS", "Only 15 of 22 places hold within 2 positions across 300 runs. Fund the gaps that hold."),
                     "uk": ("ПЕРЕВІРТЕ СТІЙКІСТЬ", "Лише 15 з 22 місць тримаються в межах 2 позицій у 300 прогонах. Фінансуйте стійкі відмінності.")}},
        ],
        "hook": {"en": ("2027 BUDGETS  ·  HOSPITAL RANKING", "1 → 8", "The top hospital drops to 8th when only the weights change. Same 22 hospitals, same data."),
                 "uk": ("БЮДЖЕТИ 2027  ·  РЕЙТИНГ ЛІКАРЕНЬ", "1 → 8", "Перша лікарня стає восьмою, якщо змінити лише ваги. Ті самі 22 лікарні, ті самі дані.")},
        "note": {"en": "Live demo on synthetic data, fictional region", "uk": "Живе демо на синтетичних даних, область умовна"},
        "end": {"en": "Send this to whoever splits the hospital budget for 2027.", "uk": "Перешліть тому, хто ділить бюджет лікарень на 2027 рік."},
    },
    # Ролик тижня 14.12.2026 (IG13 і IG15): річні бонуси продажам, база бонусу виручка чи прибуток. Демо «Продажі та маржа»,
    # вкладка «Менеджери з продажу»: рейтинг за виручкою проти прибутку, симулятор бонусу (фонд 2% валового прибутку), знижки.
    "sales-bonus-base": {
        "path": "/cases/sales-margin/", "track": 4,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Sales managers", "uk": "Менеджери"}), ("wait", 2500),
                  ("mouse", (420, 6)), ("scroll", {"en": "Ranking by revenue against", "uk": "Рейтинг за виручкою проти"}), ("wait", 1500)],   # кадр 0: лінії двох рейтингів
        "steps": [
            {"act": [("mouse", (420, 6)), ("scroll", {"en": "By revenue growth", "uk": "За зростанням виручки"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("TWO RANKINGS", "Andrii M.: #3 by revenue growth (+29%), #7 by profit growth (−3%). January to October."),
                     "uk": ("ДВА РЕЙТИНГИ", "Андрій М.: 3-й за зростанням виручки (+29%), 7-й за зростанням прибутку (−3%). Січень-жовтень.")}},
            {"act": [("scroll", {"en": "Bonus simulator", "uk": "Симулятор бонусу"}), ("wait", 1200), ("mouse", (420, 6))], "shots": 1,
             "cap": {"en": ("BONUS ON REVENUE", "Fund UAH 3.4m, 2% of gross profit. Andrii M. UAH 822.9k, Yuliia B. UAH 300.5k."),
                     "uk": ("БОНУС ЗА ВИРУЧКУ", "Фонд 3,4 млн грн, 2% валового прибутку. Андрій М. 822,9 тис. грн, Юлія Б. 300,5 тис. грн.")}},
            {"act": [("scroll", {"en": "Discounts off list: 2025", "uk": "Знижки від прайсу: 2025"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("WHERE THE REVENUE CAME FROM", "Andrii M. gives 24.9% off list, +5.6 pp in a year: the biggest rise on the team."),
                     "uk": ("ЗВІДКИ ВИРУЧКА", "Знижки Андрія М. 24,9% від прайсу, +5,6 п.п. за рік: найбільший ріст у команді.")}},
            {"act": [("scroll", {"en": "Bonus simulator", "uk": "Симулятор бонусу"}), ("wait", 900),
                     ("range", ({"en": "Bonus base", "uk": "База бонусу"}, 0)), ("wait", 2200), ("mouse", (420, 6)),
                     ("scroll", {"en": "Bonus simulator", "uk": "Симулятор бонусу"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("BONUS ON PROFIT", "Same UAH 3.4m: Andrii M. UAH 586.4k (−236.5k), Yuliia B. UAH 429.8k (+129.3k)."),
                     "uk": ("БОНУС ЗА ПРИБУТОК", "Ті самі 3,4 млн: Андрій М. 586,4 тис. грн (−236,5 тис.), Юлія Б. 429,8 тис. грн (+129,3 тис.).")}},
        ],
        "hook": {"en": ("YEAR-END BONUSES  ·  SALES TEAM", "−3%", "profit growth of the manager with the biggest bonus: UAH 822.9k for revenue +29%."),
                 "uk": ("РІЧНІ БОНУСИ  ·  ВІДДІЛ ПРОДАЖІВ", "−3%", "прибутку в менеджера з найбільшим бонусом: 822,9 тис. грн за виручку +29%.")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "gain": {"en": "The same fund pays for profit, not for discounts. One slider shows who gains and who loses before the bonus order is signed.",
                 "uk": "Той самий фонд платить за прибуток, а не за знижки. Один повзунок показує, хто виграє і хто втрачає, до підпису наказу про бонуси."},
        "end": {"en": "What does your sales bonus pay for: revenue or profit?", "uk": "За що у вас платять бонус продажам: за виручку чи за прибуток?"},
    },
    # Святковий період 08.01.2027, слот A (логіка цінності 10.12.2026: біль, полегшення, gain, легке питання).
    "hol-exec-board": {
        "path": "/cases/executive-dashboard/", "track": 2,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Decision simulator", "uk": "Симулятор рішень"}), ("wait", 3000),
                  ("mouse", (420, 6)), ("scroll", {"en": "Decision matrix", "uk": "Матриця рішень"}), ("wait", 1500)],   # кадр 0: матриця ефект × ризик
        "steps": [
            {"act": [("scroll", {"en": "Ready decisions", "uk": "Готові рішення"}), ("wait", 500),
                     ("click", {"en": "Cut headcount by 10%", "uk": "Скоротити персонал на 10%"}), ("wait", 2000),
                     ("mouse", (420, 6)), ("scroll", {"en": "EBITDA, 12 months", "uk": "EBITDA за 12 міс."}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("CUT HEADCOUNT BY 10%", "EBITDA +UAH 5.9m in 12 months. Workforce risk 37 → 57, execution risk 51 of 100."),
                     "uk": ("СКОРОТИТИ 10% ПЕРСОНАЛУ", "EBITDA +5,9 млн грн за 12 міс. Кадровий ризик 37 → 57, ризик виконання 51 зі 100.")}},
            {"act": [("scroll", {"en": "Decision matrix", "uk": "Матриця рішень"}), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("EFFECT × RISK", "The cut lands among the traps: people are already leaving the South plant."),
                     "uk": ("ЕФЕКТ × РИЗИК", "Скорочення потрапляє в пастки: на Півдні люди вже йдуть.")}},
            {"act": [("scroll", {"en": "Ready decisions", "uk": "Готові рішення"}), ("wait", 500),
                     ("click", {"en": "Cut headcount by 10%", "uk": "Скоротити персонал на 10%"}), ("wait", 900),
                     ("click", {"en": "Cut purchasing costs by 5%", "uk": "Знизити закупівельні витрати на 5%"}), ("wait", 900),
                     ("click", {"en": "Collect client A receivables", "uk": "Повернути дебіторку клієнта А"}), ("wait", 2000),
                     ("mouse", (420, 6)), ("scroll", {"en": "Cash by month", "uk": "Гроші помісячно"}), ("wait", 1000)], "shots": 2, "gap": 900,
             "cap": {"en": ("TWO OTHER DECISIONS", "Purchasing −5% and client A receivables: 4 months below the cash threshold instead of 8."),
                     "uk": ("ДВА ІНШІ РІШЕННЯ", "Закупівлі −5% і дебіторка клієнта А: 4 місяці нижче порогу грошей замість 8.")}},
            {"act": [("scroll", {"en": "EBITDA, 12 months", "uk": "EBITDA за 12 міс."}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("THE DECISION", "EBITDA +UAH 17.0m, lowest cash point +UAH 34.6m, workforce risk unchanged."),
                     "uk": ("РІШЕННЯ", "EBITDA +17,0 млн грн, найнижча точка грошей +34,6 млн грн, кадровий ризик без змін.")}},
        ],
        "hook": {"en": ("FIRST BOARD OF THE YEAR  ·  6 DECISIONS", "−10% STAFF", "The first idea on the table. On the effect × risk matrix it sits among the traps."),
                 "uk": ("ПЕРША РАДА РОКУ  ·  6 РІШЕНЬ", "−10% ШТАТУ", "Перша ідея на столі. На матриці ефект × ризик вона серед пасток.")},
        "note": {"en": "Live demo on synthetic data, illustrative model", "uk": "Живе демо на синтетичних даних, модель ілюстративна"},
        "gain": {"en": "The board picks by effect and risk, not by gut feel: EBITDA +UAH 17.0m with no rise in workforce risk.",
                 "uk": "Рада обирає за ефектом і ризиком, а не за відчуттям: EBITDA +17,0 млн грн без росту кадрового ризику."},
        "end": {"en": "Which decision lands first on your board's table?", "uk": "Яке рішення першим ляже на стіл вашої ради?"},
    },
    # Святковий період 07.01.2027, слот C (запасний ролик новинного слоту): інший день, інші замовлення.
    "hol-route-day": {
        "path": "/cases/route-planning/", "track": 4,
        "start": [("scroll", 200), ("wait", 1500)],                       # кадр 0: карта маршрутів звичайного дня
        "steps": [
            {"act": [("click", {"en": "Another day", "uk": "Інший день"}), ("wait", 2500), ("scroll", 200), ("wait", 600),
                     ("click", {"en": "Play the day", "uk": "Відтворити день"}), ("wait", 1200)], "shots": 3, "gap": 900,
             "cap": {"en": ("DAY 2  ·  NEW ORDERS", "The routes are rebuilt by themselves: UAH 49,213, 1,363 km, all delivered."),
                     "uk": ("ДЕНЬ 2  ·  НОВІ ЗАМОВЛЕННЯ", "Маршрути перебудовано самі: 49 213 грн, 1 363 км, усе доставлено.")}},
            {"act": [("scroll", {"en": "Pallets today", "uk": "Палет на сьогодні"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("A HINT ON THE FLEET", "The cheapest set of vehicles for this day: 0 semi-trailers, 8 trucks, 6 vans."),
                     "uk": ("ПІДКАЗКА ЩОДО ПАРКУ", "Найдешевший набір машин на цей день: 0 напівпричепів, 8 вантажівок, 6 фургонів.")}},
            {"act": [("click", {"en": "Set the knobs", "uk": "Поставити ручки"}), ("wait", 2500), ("mouse", (420, 6)),
                     ("scroll", {"en": "Pallets today", "uk": "Палет на сьогодні"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("ONE TAP", "Fleet as suggested: −3.4% on top of day 2's −4.0%."),
                     "uk": ("ОДИН ДОТИК", "Парк як запропоновано: −3,4% до −4,0% другого дня.")}},
            {"act": [("scroll", {"en": "Change log", "uk": "Журнал змін"}), ("wait", 1500)], "shots": 1, "result": True,
             "cap": {"en": ("THE DAY IS PLANNED", "UAH 47,555, 100% on time, all delivered. −UAH 3,691 since the start."),
                     "uk": ("ДЕНЬ СПЛАНОВАНО", "47 555 грн, вчасно 100%, усе доставлено. −3 691 грн від старту.")}},
        ],
        "hook": {"en": ("ANOTHER DAY  ·  OTHER ORDERS", "MILLISECONDS", "to rebuild the routes for new orders, not a morning in a spreadsheet. And the fleet gets cheaper."),
                 "uk": ("ІНШИЙ ДЕНЬ  ·  ІНШІ ЗАМОВЛЕННЯ", "МІЛІСЕКУНДИ", "щоб перебудувати маршрути під нові замовлення, а не ранок у таблиці. І парк машин дешевшає.")},
        "note": {"en": "Synthetic region, real optimiser", "uk": "Регіон синтетичний, оптимізатор справжній"},
        "gain": {"en": "No morning spent redrawing routes by hand: the day plan and the fleet are recalculated in milliseconds.",
                 "uk": "Ранок без ручного перекроювання маршрутів: план дня і парк машин перераховано за мілісекунди."},
        "end": {"en": "How long does your morning route plan take?", "uk": "Скільки часу у вас іде на ранковий план маршрутів?"},
    },
    # Святковий період 07.01.2027, слот D: де будувати укриття, амбулаторію чи депо (вибір ділянки на 3D рельєфі).
    "hol-terrain-sites": {
        "path": "/cases/community-terrain/", "track": 3,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Where to build", "uk": "Де будувати"}), ("wait", 3500),
                  ("mouse", (420, 6)), ("scroll", 620), ("wait", 2500)],   # кадр 0: 3D карта придатності
        "steps": [
            {"act": [("scroll", {"en": "Where to place a new facility", "uk": "Де розмістити новий об’єкт"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("THE RULES", "Slope up to 4.0°, 5.0 m above the water, no more than 1.0 km to a road."),
                     "uk": ("ПРАВИЛА", "Схил до 4,0°, 5,0 м над водою, до дороги не далі 1,0 км.")}},
            {"act": [("scroll", {"en": "Best sites", "uk": "Найкращі ділянки"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("FAR FROM A CLINIC", "Site 1 near Klenove: score 100, 160 m, slope 0.4°, on the road."),
                     "uk": ("ДАЛЕКО ВІД АМБУЛАТОРІЇ", "Ділянка 1 біля Кленового: оцінка 100, 160 м, схил 0,4°, біля дороги.")}},
            {"act": [("scroll", {"en": "For whom", "uk": "Для кого"}), ("wait", 500),
                     ("click", {"en": "All residents", "uk": "Усі мешканці"}), ("wait", 2500), ("mouse", (420, 6)),
                     ("scroll", 620), ("wait", 1200)], "shots": 2, "gap": 1000,
             "cap": {"en": ("FOR ALL RESIDENTS", "Another goal, another site: the map recalculates for the whole community."),
                     "uk": ("ДЛЯ ВСІХ МЕШКАНЦІВ", "Інша мета, інша ділянка: карта перераховується для всієї громади.")}},
            {"act": [("scroll", {"en": "Best sites", "uk": "Найкращі ділянки"}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("A SHORTLIST", "Site 1 now near Velyka Ruta Centre, score 100. Five sites at least 4 km apart."),
                     "uk": ("КОРОТКИЙ СПИСОК", "Ділянка 1 тепер біля центру Великої Рути, оцінка 100. П'ять ділянок щонайменше за 4 км одна від одної.")}},
        ],
        "hook": {"en": ("WHERE TO BUILD  ·  SHELTER OR CLINIC", "487 KM²", "of a ≈1,541 km² community suit a new facility. Slopes, water and roads rule out the rest."),
                 "uk": ("ДЕ БУДУВАТИ  ·  УКРИТТЯ ЧИ АМБУЛАТОРІЮ", "487 КМ²", "з ≈1 541 км² громади придатні для нового об’єкта. Решту відсіюють схили, вода й дороги.")},
        "note": {"en": "Demo on synthetic data, fictional community", "uk": "Демо на синтетичних даних, громада умовна"},
        "gain": {"en": "A shortlist of 5 sites with a score and a reason, instead of arguing over the whole map.",
                 "uk": "Короткий список з 5 ділянок з оцінкою й причиною замість суперечки над усією картою."},
        "end": {"en": "What would your community build first?", "uk": "Що ваша громада збудувала б першим?"},
    },
    # Святковий період 07.01.2027, слот B: KPI для команд на рік, паспорт KPI (кейс 052, плинність персоналу).
    "hol-kpi-passport": {
        "path": "/cases/kpi-practice/", "track": 1,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "All cases", "uk": "Усі кейси"}), ("wait", 1500),
                  ("click", {"en": "People and teams", "uk": "Люди й команди"}), ("wait", 1200), ("click", "052"), ("wait", 1800),
                  ("mouse", (420, 6)), ("scroll", {"en": "Which figure goes in the report", "uk": "Яку цифру поставити у звіт"}), ("wait", 1200)],   # кадр 0: три цифри
        "steps": [
            {"act": [("scroll", {"en": "Calculation inputs", "uk": "Дані для розрахунку"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("APRIL DATA", "Headcount 82 on 1 April, 96 on 30 April. 7 resigned, 4 exits initiated by the employer."),
                     "uk": ("ДАНІ КВІТНЯ", "Чисельність 82 на 1 квітня, 96 на 30 квітня. 7 звільнилися самі, 4 з ініціативи компанії.")}},
            {"act": [("scroll", {"en": "Which figure goes in the report", "uk": "Яку цифру поставити у звіт"}), ("wait", 500),
                     ("click", {"en": "Voluntary exits over mean headcount", "uk": "Добровільні звільнення до середньої чисельності"}), ("wait", 600),
                     ("click", {"en": "Check", "uk": "Перевірити"}), ("wait", 1800), ("mouse", (420, 6))], "shots": 1,
             "cap": {"en": ("THE CHECK", "7.87%: 7 voluntary exits over a mean headcount of 89, as the report rule says."),
                     "uk": ("ПЕРЕВІРКА", "7,87%: 7 добровільних звільнень до середньої чисельності 89, як вимагає правило звіту.")}},
            {"act": [("scroll", {"en": "WHY THE THREE FIGURES DIFFER", "uk": "ЧОМУ ТРИ ЦИФРИ РІЗНІ"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("WHY THREE FIGURES", "12.36% counts all 11 exits. 7.29% divides by closing headcount, and the team grew."),
                     "uk": ("ЧОМУ ТРИ ЦИФРИ", "12,36% рахує всі 11 звільнень. 7,29% ділить на кінцеву чисельність, а команда зросла.")}},
            {"act": [("click", {"en": "KPI passport", "uk": "Паспорт KPI"}), ("wait", 1500), ("mouse", (420, 6)),
                     ("scroll", {"en": "Indicator", "uk": "Показник"}), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("KPI PASSPORT", "Question, selection rule, period, inputs, calculation, owner: people analytics lead."),
                     "uk": ("ПАСПОРТ KPI", "Питання, правило відбору, період, дані, розрахунок, відповідальний: керівник HR-аналітики.")}},
        ],
        "hook": {"en": ("TEAM KPIs FOR THE YEAR  ·  TURNOVER", "12.36%", "or 7.87%, or 7.29%: April turnover from the same 11 exits. Which one goes in the report?"),
                 "uk": ("KPI КОМАНД НА РІК  ·  ПЛИННІСТЬ", "12,36%", "чи 7,87%, чи 7,29%: плинність за квітень з тих самих 11 звільнень. Яку поставити у звіт?")},
        "note": {"en": "Training case on synthetic data", "uk": "Навчальний кейс на синтетичних даних"},
        "gain": {"en": "One rule written down once: HR and the CEO see the same turnover, and nobody reconciles it before the meeting.",
                 "uk": "Правило записане один раз: HR і директор бачать ту саму плинність, і ніхто не звіряє її перед нарадою."},
        "end": {"en": "Which KPI does your team argue about most?", "uk": "Про який KPI у вашій команді сперечаються найчастіше?"},
    },
    # Святковий період 08.01.2027, слот B: план продажів на рік, структура асортименту (нові й втрачені позиції).
    "hol-sales-mix": {
        "path": "/cases/sales-margin/", "track": 0,
        "start": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Products", "uk": "Товари"}), ("wait", 2500),
                  ("mouse", (420, 6)), ("scroll", {"en": "Revenue growth against margin change", "uk": "Зростання виручки проти зміни маржі"}), ("wait", 1500)],   # кадр 0: бульбашки товарів
        "steps": [
            {"act": [("click", {"en": "Coffee", "uk": "Кава"}), ("wait", 1800), ("mouse", (420, 6)),
                     ("scroll", {"en": "Revenue growth against margin change", "uk": "Зростання виручки проти зміни маржі"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("COFFEE", "Lost items took −UAH 3.9m of coffee profit, new ones brought +UAH 2.6m."),
                     "uk": ("КАВА", "Втрачені позиції забрали −3,9 млн грн прибутку кави, нові дали +2,6 млн.")}},
            {"act": [("click", {"en": "Delisted: Ground coffee", "uk": "Виведено з асортименту: Кава мелена"}), ("wait", 2000), ("mouse", (420, 6)),
                     ("scroll", {"en": "Gross profit bridge", "uk": "Міст валового прибутку"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("DELISTED", "Ground coffee 500 g: −UAH 2.9m of profit. Biggest loss at Chain A, Dnipro: −UAH 111.1k."),
                     "uk": ("ВИВЕДЕНО З АСОРТИМЕНТУ", "Кава мелена 500 г: −2,9 млн грн прибутку. Найбільше в Мережі A, Дніпро: −111,1 тис. грн.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Customers", "uk": "Клієнти"}), ("wait", 2500), ("mouse", (420, 6)),
                     ("scroll", {"en": "Customers by status", "uk": "Клієнти за статусом"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("NEW AND LOST CUSTOMERS", "31 new: UAH 35.1m, margin 19.6%. 7 lost: UAH 6.0m, margin 33.9%."),
                     "uk": ("НОВІ І ВТРАЧЕНІ КЛІЄНТИ", "31 новий: 35,1 млн грн, маржа 19,6%. 7 втрачених: 6,0 млн грн, маржа 33,9%.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Scenarios", "uk": "Сценарії"}), ("wait", 2500),
                     ("click", {"en": "Reset", "uk": "Скинути"}), ("wait", 1000),
                     ("range", ({"en": "Drop items", "uk": "Відмовитися від позицій"}, 0.15)), ("wait", 2000), ("mouse", (420, 6)),
                     ("scroll", {"en": "Drop items with a margin below", "uk": "Відмовитися від позицій з маржею нижче"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("DROP ALL BELOW 15%", "Margin 26.5%, above 2025. But gross profit −UAH 13.3m and 855 items fewer."),
                     "uk": ("ПРИБРАТИ ВСЕ НИЖЧЕ 15%", "Маржа 26,5%, вища, ніж у 2025. Але прибуток −13,3 млн грн і на 855 позицій менше.")}},
            {"act": [("range", ({"en": "Drop items", "uk": "Відмовитися від позицій"}, 0)), ("wait", 2000), ("mouse", (420, 6)),
                     ("scroll", {"en": "Drop items with a margin below", "uk": "Відмовитися від позицій з маржею нижче"}), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("ONLY THE LOSS MAKERS", "48 items with a margin below 0%: revenue −UAH 3.4m, and profit does not fall."),
                     "uk": ("ЛИШЕ ЗБИТКОВІ", "48 позицій з маржею нижче 0%: виручка −3,4 млн грн, а прибуток не падає.")}},
        ],
        "hook": {"en": ("SALES PLAN FOR THE YEAR  ·  PRODUCT RANGE", "17.7%", "margin on new customers and items. The lost ones had 29.2%: revenue grows, profit does not."),
                 "uk": ("ПЛАН ПРОДАЖІВ НА РІК  ·  АСОРТИМЕНТ", "17,7%", "маржа нових клієнтів і позицій. Втрачені мали 29,2%: виручка росте, прибуток ні.")},
        "note": {"en": "Live demo on synthetic data", "uk": "Живе демо на синтетичних даних"},
        "gain": {"en": "The range is cleaned by profit in hryvnias, not by margin percentage: the trap shows before 855 items go.",
                 "uk": "Асортимент чистять за прибутком у гривнях, а не за відсотком маржі: пастку видно до того, як прибрати 855 позицій."},
        "end": {"en": "Which items do you plan to drop this year?", "uk": "Які позиції ви плануєте прибрати цього року?"},
    },
    # Святковий період 08.01.2027, слот C (запасний ролик новинного слоту): ЦНАП за 30 хвилин, хто поза зоною.
    "hol-access-centre": {
        "path": "/cases/transport-accessibility/", "track": 4,
        "start": [("select", "cnap"), ("wait", 1500), ("range", ({"en": "Limit", "uk": "Межа"}, 30)), ("wait", 1500),
                  ("mouse", (420, 6)), ("scroll", 860), ("wait", 2000)],   # кадр 0: карта часу до ЦНАП, штрих поза 30 хв
        "steps": [
            {"act": [("wait", 600)], "shots": 2, "gap": 1100,
             "cap": {"en": ("SERVICE CENTRE  ·  BUS  ·  DAYTIME", "Within 30 min: 45% of residents, 20,200 of 44,670. 31 settlements beyond."),
                     "uk": ("ЦНАП  ·  АВТОБУС  ·  ДЕНЬ", "У межах 30 хв 45% мешканців: 20 200 з 44 670. Поза зоною 31 населений пункт.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Population coverage", "uk": "Покриття населення"}), ("wait", 2500),
                     ("select", "cnap"), ("wait", 1500), ("range", ({"en": "Limit", "uk": "Межа"}, 30)), ("wait", 1500), ("mouse", (420, 6)),
                     ("scroll", {"en": "Car: within", "uk": "Авто: у межах"}), ("wait", 900)], "shots": 1,
             "cap": {"en": ("CAR, BUS, ON FOOT", "Within 30 min: car 97%, bus 45%, on foot 35%. Aged 65+ by bus: 40%."),
                     "uk": ("АВТО, АВТОБУС, ПІШКИ", "У межах 30 хв: авто 97%, автобус 45%, пішки 35%. Люди 65+ автобусом: 40%.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Catchment areas", "uk": "Зони обслуговування"}), ("wait", 2500),
                     ("select", "cnap"), ("wait", 2000), ("mouse", (420, 6)), ("scroll", 860), ("wait", 1500)], "shots": 2, "gap": 1000,
             "cap": {"en": ("CATCHMENT AREAS", "Velyka Ruta centre is the nearest for 32,040 residents, 47 min on average."),
                     "uk": ("ЗОНИ ОБСЛУГОВУВАННЯ", "ЦНАП у Великій Руті найближчий для 32 040 мешканців, у середньому 47 хв.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Accessibility map", "uk": "Карта доступності"}), ("wait", 2500),
                     ("select", "cnap"), ("wait", 1500), ("range", ({"en": "Limit", "uk": "Межа"}, 30)), ("wait", 1500), ("mouse", (420, 6)),
                     ("scroll", {"en": "Longest trips", "uk": "Найдовша дорога"}), ("wait", 1000)], "shots": 1, "result": True,
             "cap": {"en": ("WHO IS BEYOND", "By name: Lisne 198 min, Pidhiria 180, Stepove 173 by bus. By car: 37, 30, 48 min."),
                     "uk": ("ХТО ПОЗА ЗОНОЮ", "Поіменно: Лісне 198 хв, Підгір’я 180, Степове 173 автобусом. Авто: 37, 30, 48 хв.")}},
        ],
        "hook": {"en": ("SERVICE CENTRE IN 30 MINUTES  ·  BUS", "24,470", "residents are more than 30 min from a service centre by bus. By car, 97% are within 30 min."),
                 "uk": ("ЦНАП ЗА 30 ХВИЛИН  ·  АВТОБУС", "24 470", "мешканців далі ніж за 30 хв від ЦНАП автобусом. Авто: 97% у межах 30 хв.")},
        "note": {"en": "Demo on synthetic data, fictional community", "uk": "Демо на синтетичних даних, громада умовна"},
        "gain": {"en": "A list of villages beyond 30 minutes with resident counts, not a community average: you see who to solve for first.",
                 "uk": "Список сіл поза 30 хвилинами з кількістю мешканців замість середнього по громаді: видно, для кого шукати рішення першим."},
        "end": {"en": "How long is the bus trip to your service centre from the farthest village?", "uk": "Скільки їде автобус до вашого ЦНАП із найдальшого села?"},
    },
    # Святковий період 08.01.2027, слот D: соціальні служби після свят, інтегральний індекс потреби (кому допомогти першим).
    "hol-graph-need": {
        "path": "/cases/graph-analytics/", "track": 1,
        "start": [("select", "level:high"), ("wait", 1800), ("scroll", 800), ("wait", 2500)],   # кадр 0: мережа, виділено високу й критичну потребу
        "steps": [
            {"act": [("wait", 600)], "shots": 2, "gap": 1100,
             "cap": {"en": ("HIGH AND CRITICAL NEED", "56 people, 23%. 14 of them have no support network. Node colour: need level."),
                     "uk": ("ВИСОКА І КРИТИЧНА ПОТРЕБА", "56 людей, 23%. З них 14 без мережі підтримки. Колір вузла: рівень потреби.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Composite index", "uk": "Інтегральний індекс"}), ("wait", 2500),
                     ("mouse", (420, 6)), ("scroll", {"en": "Need and support", "uk": "Потреба і підтримка"}), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("NEED AND SUPPORT", "Each dot is a person. Bottom right: high need and a weak network, 24 people."),
                     "uk": ("ПОТРЕБА І ПІДТРИМКА", "Кожна точка людина. Праворуч унизу висока потреба і слабка мережа: 24 людини.")}},
            {"act": [("scroll", {"en": "Component weights", "uk": "Ваги складових"}), ("wait", 500),
                     ("click", {"en": "Network and isolation", "uk": "Мережа і ізоляція"}), ("wait", 2000), ("mouse", (420, 6)),
                     ("scroll", {"en": "Average index", "uk": "Середній індекс"}), ("wait", 1000)], "shots": 1,
             "cap": {"en": ("ANOTHER POLICY", "Network weight 45% instead of 25%: 71 people with high or critical need, 37 changed level."),
                     "uk": ("ІНША ПОЛІТИКА", "Вага мережі 45% замість 25%: висока і критична потреба в 71 людини, рівень змінили 37.")}},
            {"act": [("click", {"en": "Base", "uk": "Базові"}), ("wait", 2000), ("mouse", (420, 6)),
                     ("scroll", {"en": "Priority list", "uk": "Пріоритетний список"}), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("PRIORITY LIST", "Top 20 by index, each with the component mix and signals. A social worker decides after talking to the person."),
                     "uk": ("ПРІОРИТЕТНИЙ СПИСОК", "Перші 20 за індексом, у кожного видно внесок складових і сигнали. Рішення за фахівцем після розмови.")}},
        ],
        "hook": {"en": ("AFTER THE HOLIDAYS  ·  SOCIAL SERVICES", "56 OF 242", "people have high or critical need. Who do you help first?"),
                 "uk": ("ПІСЛЯ СВЯТ  ·  СОЦІАЛЬНІ СЛУЖБИ", "56 З 242", "людей мають високу або критичну потребу. Кому допомогти першим?")},
        "note": {"en": "Demo on synthetic data, no real personal data", "uk": "Демо на синтетичних даних, без реальних персональних даних"},
        "gain": {"en": "A queue you can explain: everyone on the list has a reason and the weights are visible, so nobody argues about who goes first.",
                 "uk": "Черга, яку можна пояснити: у кожного в списку є причина, ваги видно всім, і ніхто не сперечається, кого відвідати першим."},
        "end": {"en": "How does your service decide today who to visit first?", "uk": "Як ваша служба зараз вирішує, кого відвідати першим?"},
    },
    # ---- Святковий період з 29.12.2026 (запит власника 29.12): нові ГІС-демо (Пожежі світу, Острів тепла Києва) і Цифрова Земля в найкращий час.
    "hol-heat-kyiv": {
        "path": "/cases/geo-regression/", "track": 4,
        "start": [("scroll", 740), ("wait", 2500)],                       # кадр 0: карта температури поверхні 25 м
        "steps": [
            {"act": [("click", {"en": "Hottest cell", "uk": "Найгарячіша клітинка"}), ("wait", 1800), ("scroll", 1060), ("wait", 900)], "shots": 1,
             "cap": {"en": ("HOTTEST CELL", "A 500 m cell in Sviatoshynskyi district: 47.6 °C, 99% sealed surface, 2% trees."),
                     "uk": ("НАЙГАРЯЧІША КЛІТИНКА", "Клітинка 500 м у Святошинському районі: 47,6 °C, 99% непроникної поверхні, 2% дерев.")}},
            {"act": [("click", {"en": "NDVI", "uk": "NDVI"}), ("wait", 2000), ("scroll", 740), ("wait", 900)], "shots": 1,
             "cap": {"en": ("GREENERY", "Cells with NDVI above 0.8 average 28.6 °C, below 0.3 they average 41.5 °C."),
                     "uk": ("ЗЕЛЕНЬ", "Клітинки з NDVI понад 0,8 у середньому 28,6 °C, до 0,3 41,5 °C.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Local model", "uk": "Локальна модель"}), ("wait", 3000),
                     ("scroll", 660), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("LOCAL MODEL GWR", "+0.1 NDVI cools the surface by 1.6 to 2.6 °C. Darnytskyi −2.5 °C, Pecherskyi only −1.3 °C."),
                     "uk": ("ЛОКАЛЬНА МОДЕЛЬ GWR", "+0,1 NDVI охолоджує поверхню на 1,6-2,6 °C. Дарницький −2,5 °C, Печерський лише −1,3 °C.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "What if", "uk": "Що, якби"}), ("wait", 3000),
                     ("click", {"en": "District", "uk": "Район"}), ("wait", 800), ("select", "8"), ("wait", 1200),
                     ("click", {"en": "Trees in yards", "uk": "Дерева у дворах"}), ("wait", 2500), ("scroll", 470), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("WHAT IF: TREES IN YARDS", "Solomianskyi, the hottest district: −0.84 °C, from 36.9 to 36.1 °C across 161 cells."),
                     "uk": ("ЩО, ЯКБИ: ДЕРЕВА У ДВОРАХ", "Солом’янський, найгарячіший район: −0,84 °C, з 36,9 до 36,1 °C на 161 клітинці.")}},
        ],
        "hook": {"en": ("BUDGET 2027  ·  KYIV HEAT ISLAND", "+12.9 °C", "hottest 10% of Kyiv against the coolest 10%. There aren't trees for everyone: where do you plant?"),
                 "uk": ("БЮДЖЕТ 2027  ·  ОСТРІВ ТЕПЛА КИЄВА", "+12,9 °C", "найгарячіші 10% Києва проти найпрохолодніших. Дерев на всіх не вистачить: де садити?")},
        "note": {"en": "Real Landsat data; surface temperature, not air", "uk": "Реальні дані Landsat; температура поверхні, а не повітря"},
        "gain": {"en": "Planting where it cools the most: the same +0.1 NDVI gives −2.5 °C in Darnytskyi and −1.3 °C in Pecherskyi.",
                 "uk": "Посадки там, де вони охолоджують найбільше: та сама +0,1 NDVI дає −2,5 °C у Дарницькому і −1,3 °C у Печерському."},
        "end": {"en": "Where is it hottest in your city in summer?", "uk": "Де у вашому місті найгарячіше влітку?"},
    },
    "hol-fires-sentinel": {
        "path": "/cases/world-fires/#satellite", "track": 0,
        "start": [("click", {"en": "No layer", "uk": "Без шару"}), ("wait", 1500), ("scroll", 560), ("wait", 2500)],   # кадр 0: знімок Sentinel-2 до і після, Еврос, без шару
        "steps": [
            {"act": [("range", ({"en": "Before and after slider", "uk": "Положення повзунка"}, 8)), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("AFTER THE FIRE", "Evros, Greece, August 2023. Sentinel-2, true colour: drag left for before, right for after."),
                     "uk": ("ПІСЛЯ ПОЖЕЖІ", "Еврос, Греція, серпень 2023. Sentinel-2, справжні кольори: ліворуч до, праворуч після.")}},
            {"act": [("click", {"en": "SWIR", "uk": "SWIR"}), ("wait", 2000), ("range", ({"en": "Before and after slider", "uk": "Положення повзунка"}, 50)), ("wait", 1200)], "shots": 1,
             "cap": {"en": ("SWIR", "In shortwave infrared the burn scars turn dark red."),
                     "uk": ("SWIR", "В інфрачервоному діапазоні опіки темно-червоні.")}},
            {"act": [("click", {"en": "dNBR", "uk": "dNBR"}), ("wait", 2200)], "shots": 1,
             "cap": {"en": ("BURN SEVERITY dNBR", "Moderate and high severity: 77.3 thousand ha in the image window."),
                     "uk": ("СИЛА ОПІКУ dNBR", "Помірна й висока сила опіку: 77,3 тис. га у вікні знімка.")}},
            {"act": [("click", {"en": "Spread", "uk": "Поширення"}), ("wait", 1500), ("click", {"en": "Play", "uk": "Запустити"}), ("wait", 900)],
             "shots": 3, "gap": 1000, "result": True,
             "cap": {"en": ("DAY BY DAY", "90.9 thousand ha burned, linked to FIRMS detections. 90% of VIIRS detections lie on the scar."),
                     "uk": ("ДЕНЬ ЗА ДНЕМ", "90,9 тис. га опіку, пов’язаного з виявленнями FIRMS. 90% виявлень VIIRS лежать на опіку.")}},
        ],
        "hook": {"en": ("YEAR IN REVIEW  ·  BEFORE AND AFTER FROM ORBIT", "90.9K HA", "burned in one fire in Greece. Everyone asks how much burned: the satellite shows it."),
                 "uk": ("ПІДСУМКИ РОКУ  ·  ДО І ПІСЛЯ З ОРБІТИ", "90,9 ТИС. ГА", "опіку після однієї пожежі в Греції. Усі питають, скільки згоріло: супутник показує.")},
        "note": {"en": "Real data: Copernicus Sentinel-2 and NASA FIRMS", "uk": "Реальні дані: Copernicus Sentinel-2 і NASA FIRMS"},
        "gain": {"en": "Burned area with a source and a method: before and after images, dNBR and FIRMS detections on one map.",
                 "uk": "Площа опіку з джерелом і методикою: знімки до і після, dNBR і виявлення FIRMS на одній карті."},
        "end": {"en": "What do you still count on the ground that a satellite image would show?", "uk": "Що у вас досі рахують на місцевості, хоча це видно на знімку?"},
    },
    "hol-digital-earth": {
        # Галактика на головній у режимі ?still: Цифрова Земля (вузли lab-solar, lab-earth). Кадри рахуються кроками сцени.
        "path": "/?still=1&debug=1", "track": 3, "music_file": ("site/assets/audio/where-stars-sleep.mp3", 40),
        "start": [("wait", 1500), ("js", "__bc.film(true, -0.30); __bc.step(150); __bc.focus('lab-earth'); __bc.step(420)"), ("wait", 900)],   # під хуком Земля
        "steps": [
            {"act": [("js", "__bc.film(true, 0.10); __bc.focus(null); __bc.step(360)"), ("wait", 900)], "shots": 1,
             "cap": {"en": ("DATA GALAXY", "The homepage: 11 data practice areas. We fly to the Data Lab."),
                     "uk": ("ГАЛАКТИКА ДАНИХ", "Головна сторінка: 11 напрямів роботи з даними. Летимо до Лабораторії даних.")}},
            {"act": [("js", "__bc.focus('lab'); __bc.step(360)"), ("wait", 900)], "shots": 1,
             "cap": {"en": ("DATA LAB", "Demos on live data and a new node: Digital Earth."),
                     "uk": ("ЛАБОРАТОРІЯ ДАНИХ", "Демо на живих даних і новий вузол: Цифрова Земля.")}},
            {"act": [("js", "__bc.focus('lab-solar'); __bc.step(360)"), ("wait", 900)], "shots": 1,
             "cap": {"en": ("DIGITAL EARTH", "A mini Solar System with 8 planets. Earth sits in a ruby ring."),
                     "uk": ("ЦИФРОВА ЗЕМЛЯ", "Міні Сонячна система, 8 планет. Земля в рубіновому кільці.")}},
            {"act": [("js", "__bc.focus('lab-earth'); __bc.step(360); __bc.step(900)"), ("wait", 900)], "shots": 1,
             "cap": {"en": ("EARTH", "Study markers on real data: Canada, Africa, Europe and Kyiv."),
                     "uk": ("ЗЕМЛЯ", "Мітки досліджень на фактичних даних: Канада, Африка, Європа і Київ.")}},
            {"act": [("js", "__bc.film(false); __bc.step(120)"), ("wait", 1200)], "shots": 1, "result": True,
             "cap": {"en": ("4 STUDIES", "Fires of the world, life expectancy in 177 countries, OECD data, Kyiv bridges."),
                     "uk": ("4 ДОСЛІДЖЕННЯ", "Пожежі світу, тривалість життя 177 країн, дані ОЕСР, мости Києва.")}},
        ],
        "hook": {"en": ("NEW IN THE DATA LAB  ·  DIGITAL EARTH", "392 M", "satellite fire detections and 3 more studies on open data. One globe."),
                 "uk": ("НОВЕ В ЛАБОРАТОРІЇ ДАНИХ  ·  ЦИФРОВА ЗЕМЛЯ", "392 МЛН", "супутникових виявлень вогню і ще 3 дослідження на відкритих даних. Один глобус.")},
        "note": {"en": "Live website page, recorded in the browser", "uk": "Жива сторінка сайту, записана в браузері"},
        "gain": {"en": "Every study is reproducible from open sources: method, code and CSV inside.",
                 "uk": "Кожне дослідження відтворюється з відкритих джерел: методика, код і CSV усередині."},
        "end": {"en": "Which study about the planet should we add next?", "uk": "Яке дослідження про планету додати наступним?"},
    },
    "hol-fires-pulse": {
        "path": "/cases/world-fires/", "track": 2,
        "start": [("scroll", 760), ("wait", 3000)],                       # кадр 0: карта щільності вогню за 23 роки
        "steps": [
            {"act": [("click", {"en": "By year", "uk": "За роками"}), ("wait", 1500), ("click", {"en": "Play", "uk": "Запустити"}), ("wait", 600)],
             "shots": 3, "gap": 900,
             "cap": {"en": ("23 YEARS OF FIRE", "4.2 million detections a year on average, MODIS Terra and Aqua. Africa gives 53%."),
                     "uk": ("23 РОКИ ВОГНЮ", "4,2 млн виявлень на рік у середньому, MODIS Terra і Aqua. Африка дає 53%.")}},
            {"act": [("click", {"en": ("Before and after", 1), "uk": ("До і після", 1)}), ("wait", 2500), ("scroll", 760), ("wait", 900)], "shots": 1,
             "cap": {"en": ("BEFORE AND AFTER", "2023-2025 against 2003-2005: 16% fewer detections on the planet."),
                     "uk": ("ДО І ПІСЛЯ", "2023-2025 проти 2003-2005: на 16% менше виявлень на планеті.")}},
            {"act": [("click", {"en": "Menu", "uk": "Меню"}), ("wait", 800), ("click", {"en": "Trends", "uk": "Тренди"}), ("wait", 3000),
                     ("scroll", 560), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("TREND OF EVERY CELL", "1,946 cells with a significant decline against 651 with growth, after FDR correction."),
                     "uk": ("ТРЕНД КОЖНОЇ КЛІТИНКИ", "1 946 клітинок зі значущим спадом проти 651 зі зростанням, після поправки FDR.")}},
            {"act": [("scroll", {"en": "Data check", "uk": "Перевірка даних"}), ("wait", 1500)], "shots": 1, "result": True,
             "cap": {"en": ("CHECK THE INSTRUMENT", "2013-2025: no significant trend, MODIS −0.2%, VIIRS +0.1% a year. Terra's orbit drifts."),
                     "uk": ("ПЕРЕВІРТЕ ПРИЛАД", "2013-2025: значущого тренду немає, MODIS −0,2%, VIIRS +0,1% на рік. Орбіта Terra дрейфує.")}},
        ],
        "hook": {"en": ("YEAR IN REVIEW  ·  23 YEARS FROM ORBIT", "−16%", "fire on the planet in 20 years. Before you report it, check the instrument."),
                 "uk": ("ПІДСУМКИ РОКУ  ·  23 РОКИ З ОРБІТИ", "−16%", "вогню на планеті за 20 років. Перш ніж звітувати, перевірте прилад.")},
        "note": {"en": "Real NASA FIRMS data, 392 million detections", "uk": "Реальні дані NASA FIRMS, 392 млн виявлень"},
        "gain": {"en": "A conclusion that survives the meeting: the decline is checked against a second sensor, and orbit drift is visible.",
                 "uk": "Висновок, який витримає нараду: спад перевірено другим датчиком, і видно, де втрутився дрейф орбіти."},
        "end": {"en": "What second source do you check your main metric against?", "uk": "Яким другим джерелом ви перевіряєте свій головний показник?"},
    },
    "hol-heat-whatif": {
        "path": "/cases/geo-regression/#scenario", "track": 1,
        "start": [("scroll", 860), ("wait", 3000)],                       # кадр 0: сценарій за замовчуванням (Солом'янський, дерева) і карта
        "steps": [
            {"act": [("click", {"en": "Whole city", "uk": "Усе місто"}), ("wait", 800), ("click", {"en": "Trees in yards", "uk": "Дерева у дворах"}), ("wait", 2500), ("scroll", 820), ("wait", 900)], "shots": 1,
             "cap": {"en": ("WHOLE CITY", "Trees in yards and streets, +0.05 NDVI: −1.03 °C, from 33.3 to 32.3 °C."),
                     "uk": ("УСЕ МІСТО", "Дерева у дворах і на вулицях, +0,05 NDVI: −1,03 °C, з 33,3 до 32,3 °C.")}},
            {"act": [("click", {"en": "New dense", "uk": "Нова щільна"}), ("wait", 2500), ("scroll", 820), ("wait", 900)], "shots": 1,
             "cap": {"en": ("NEW DENSE BUILDINGS", "−0.10 NDVI and +30 pp sealed surface: +5.57 °C across the city."),
                     "uk": ("НОВА ЩІЛЬНА ЗАБУДОВА", "−0,10 NDVI і +30 в.п. непроникної поверхні: +5,57 °C по місту.")}},
            {"act": [("click", {"en": "District", "uk": "Район"}), ("wait", 800), ("select", "1"), ("wait", 1000),
                     ("click", {"en": "Trees in yards", "uk": "Дерева у дворах"}), ("wait", 2500), ("scroll", 820), ("wait", 900)], "shots": 1,
             "cap": {"en": ("DARNYTSKYI DISTRICT", "The same trees: −1.21 °C, from 33.1 to 31.9 °C."),
                     "uk": ("ДАРНИЦЬКИЙ РАЙОН", "Ті самі дерева: −1,21 °C, з 33,1 до 31,9 °C.")}},
            {"act": [("select", "5"), ("wait", 2500), ("scroll", 820), ("wait", 900)], "shots": 1, "result": True,
             "cap": {"en": ("PECHERSKYI DISTRICT", "The same trees: −0.68 °C. One model for the city would promise −1.03 °C everywhere."),
                     "uk": ("ПЕЧЕРСЬКИЙ РАЙОН", "Ті самі дерева: −0,68 °C. Одна модель на місто обіцяла б −1,03 °C усюди.")}},
        ],
        "hook": {"en": ("WEEKEND  ·  CITY PLANS FOR 2027", "×1.8", "the same trees cool Darnytskyi almost twice as much as Pecherskyi. Why?"),
                 "uk": ("ВИХІДНІ  ·  ПЛАНИ МІСТА НА 2027", "×1,8", "ті самі дерева охолоджують Дарницький майже вдвічі сильніше за Печерський. Чому?")},
        "note": {"en": "Real Landsat data; an estimate from relationships, not a physical forecast", "uk": "Реальні дані Landsat; оцінка за зв’язками, а не фізичний прогноз"},
        "gain": {"en": "Compare districts before the budget: one scenario, the effect in °C and how many cells it covers.",
                 "uk": "Порівняння районів до бюджету: один сценарій, ефект у °C і скільки клітинок він охоплює."},
        "end": {"en": "Which district would you green first?", "uk": "Який район ви б озеленили першим?"},
    },
    "hol-fires-calendar": {
        "path": "/cases/world-fires/#calendar", "track": 4,
        "start": [("scroll", 380), ("wait", 3000)],                       # кадр 0: карта січня
        "steps": [
            {"act": [("click", {"en": "Play", "uk": "Запустити"}), ("wait", 500)], "shots": 4, "gap": 800,
             "cap": {"en": ("MONTH BY MONTH", "The fire belt crosses the equator every year, like a harvest season."),
                     "uk": ("МІСЯЦЬ ЗА МІСЯЦЕМ", "Пояс вогню щороку переходить через екватор, як сезон урожаю.")}},
            {"act": [("click", {"en": "Peak month", "uk": "Місяць піку"}), ("wait", 2500), ("scroll", 380), ("wait", 900)], "shots": 1,
             "cap": {"en": ("PEAK MONTH", "Each cell coloured by its peak month, MODIS 2003-2025."),
                     "uk": ("МІСЯЦЬ ПІКУ", "Кожна клітинка забарвлена місяцем піку, MODIS 2003-2025.")}},
            {"act": [("scroll", {"en": "Two hemispheres", "uk": "Дві півкулі"}), ("wait", 1500)], "shots": 1,
             "cap": {"en": ("TWO HEMISPHERES", "North of the equator the peak is January, south of it August."),
                     "uk": ("ДВІ ПІВКУЛІ", "На північ від екватора пік у січні, на південь у серпні.")}},
            {"act": [("scroll", 1180), ("wait", 1500)], "shots": 1, "result": True,
             "cap": {"en": ("YOUR COUNTRY'S SEASON", "Ukraine: August peak with 24% of the year's detections; 5 months give 80%."),
                     "uk": ("СЕЗОН КРАЇНИ", "Україна: пік у серпні, 24% річних виявлень; 5 місяців дають 80%.")}},
        ],
        "hook": {"en": ("JANUARY  ·  FIRE CALENDAR", "JANUARY", "is the fire peak north of the equator. While we have snow, the savannas burn."),
                 "uk": ("СІЧЕНЬ  ·  КАЛЕНДАР ВОГНЮ", "СІЧЕНЬ", "пік пожеж на північ від екватора. Поки в нас сніг, горять савани.")},
        "note": {"en": "Real NASA FIRMS data, MODIS 2003-2025", "uk": "Реальні дані NASA FIRMS, MODIS 2003-2025"},
        "gain": {"en": "A season you can plan for: the month of peak and its share of the year, for every country.",
                 "uk": "Сезон, який можна планувати: місяць піку і його частка року для кожної країни."},
        "end": {"en": "When is the fire peak in your region?", "uk": "Коли пік пожеж у вашому регіоні?"},
    },
}
# Новинні сценарії, що повторюють кроки запасного ролика слоту C (міняються лише хук, gain і фінал).
for _news, _base in (("hol-forecast-2027-news", "hol-forecast-2027"),):
    SCEN[_news]["start"], SCEN[_news]["steps"] = SCEN[_base]["start"], SCEN[_base]["steps"]


_GLUE = "\ue000"                                         # тимчасовий нерозривний знак: split() його не ріже


def nwrap(text, f, maxw):
    """Перенос підпису без розриву чисел (08.12.2026): «19 890», «15 700 грн», «UAH 236.5k» лишаються в одному рядку."""
    import re
    t = re.sub(r"(?<=\d) (?=\d{3}(?!\d))", _GLUE, text)
    t = re.sub(r"(?<=\d) (?=(грн|хв|км|тис\.|млн|min|km|h)(?![\w]))", _GLUE, t)
    t = re.sub(r"(?<=UAH) (?=[\d−+])", _GLUE, t)
    return [ln.replace(_GLUE, " ") for ln in bwrap(t, f, maxw)]


def url_of(sc, lang):
    return ("/en" if lang == "en" else "") + SCEN[sc]["path"]


def F(kind, size):
    return brand.font(kind, size)


def fit(kind, size, text, maxw, minsize=24):
    while size > minsize and F(kind, size).getlength(text) > maxw:
        size -= 2
    return F(kind, size)


# ---------------------------------------------------------------- запис станів сторінки
JS_BTN = """(t) => {
  let nth = 0;                                          // [текст, N]: N-та з однакових кнопок (07.12.2026)
  if (Array.isArray(t)) { nth = t[1]; t = t[0]; }
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const all = [...document.querySelectorAll('button, [role=button], a')].filter(vis);
  let hits = all.filter(e => [e.innerText, e.getAttribute('aria-label'), e.title].some(x => (x || '').trim().toLowerCase().startsWith(t.toLowerCase())));
  // запасний варіант (04.12.2026): картка-посилання, де текст стоїть не першим рядком (над назвою мітка розділу)
  // і варіант відповіді-радіокнопка (label); рядок таблиці з tabindex, напр. сигнал аномалії (08.12.2026)
  if (!hits.length) hits = [...document.querySelectorAll('button, [role=button], a, label, tr[tabindex]')].filter(vis).filter(e => (e.innerText || '').split('\\n').some(x => x.trim().toLowerCase() === t.toLowerCase()));
  if (hits.length <= nth) return null;
  const e = hits[nth]; e.scrollIntoView({block: 'nearest'});
  const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];
}"""
JS_SELECT = """(v) => {
  const s = [...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === v));
  if (!s) return null;
  s.scrollIntoView({block: 'nearest'}); s.value = v;
  s.dispatchEvent(new Event('input', {bubbles: true})); s.dispatchEvent(new Event('change', {bubbles: true}));
  const r = s.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];
}"""
JS_RANGE = """(l) => {
  const all = [...document.querySelectorAll('input[type=range]')].filter(x => x.offsetParent);
  const s = all.find(x => (x.getAttribute('aria-label') || '').toLowerCase().startsWith(l.toLowerCase()))
         || all.find(x => !x.getAttribute('aria-label') && x.closest('label')
                          && x.closest('label').innerText.trim().toLowerCase().startsWith(l.toLowerCase()));   // повзунок без aria-label: текст його <label> (12.12.2026)
  if (!s) return null;
  s.scrollIntoView({block: 'nearest'}); s.focus();
  const r = s.getBoundingClientRect();
  return [r.left, r.top, r.width, r.height, +s.min, +s.max, +s.value, +(s.step || 1)];
}"""
JS_ARIA_SLIDER = """(l) => {
  const s = [...document.querySelectorAll('[role=slider]')].find(x => (x.getAttribute('aria-label') || '').toLowerCase().startsWith(l.toLowerCase()));
  if (!s) return null;
  s.scrollIntoView({block: 'nearest'}); s.focus();
  const r = s.getBoundingClientRect();
  return [r.left, r.top, r.width, r.height, +s.getAttribute('aria-valuemin'), +s.getAttribute('aria-valuemax'), +s.getAttribute('aria-valuenow')];
}"""
JS_SCROLL = """(t) => {
  if (typeof t === 'number') { scrollTo(0, t); return true; }
  const e = [...document.querySelectorAll('h1,h2,h3,h4,p,span,div,button')].find(x => (x.innerText || '').trim().toLowerCase().startsWith(t.toLowerCase()));
  if (!e) return false; scrollTo(0, e.getBoundingClientRect().top + scrollY - 110); return true;
}"""


def record(sc, langs=("en", "uk")):
    from playwright.sync_api import sync_playwright
    S = SCEN[sc]
    CACHE.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        for lang in langs:
            pg = b.new_page(viewport={"width": VW, "height": VH}, device_scale_factor=DPR)
            pg.goto(BASE + url_of(sc, lang), wait_until="networkidle")
            pg.wait_for_timeout(2500)
            cdp = pg.context.new_cdp_session(pg)

            def shot(name):
                sx, sy = pg.evaluate("[scrollX, scrollY]")          # clip у координатах документа
                r = cdp.send("Page.captureScreenshot", {"format": "jpeg", "quality": 92,
                                                        "clip": {"x": sx, "y": sy, "width": VW, "height": VH, "scale": DPR}})
                (CACHE / name).write_bytes(base64.b64decode(r["data"]))

            def run(acts):
                tap = None
                for kind, arg in acts:
                    if kind == "wait":
                        pg.wait_for_timeout(arg)
                    elif kind == "js":                            # виконати код сторінки, напр. крок 3D-сцени в режимі ?still (21.12.2026)
                        pg.evaluate(arg[lang] if isinstance(arg, dict) else arg)
                    elif kind == "mouse":                         # прибрати курсор, щоб не лишалось підсвічування під ним
                        pg.mouse.move(*arg)
                    elif kind == "scroll":
                        arg = arg[lang] if isinstance(arg, dict) else arg
                        tap = None                                    # після прокрутки місце дотику вже не те
                        if not pg.evaluate(JS_SCROLL, arg):
                            raise RuntimeError(f"{sc}/{lang}: не знайдено орієнтир «{arg}»")
                        pg.wait_for_timeout(500)
                    elif kind == "click":
                        t = arg[lang] if isinstance(arg, dict) else arg
                        t = list(t) if isinstance(t, tuple) else t        # (текст, N): N-та однакова кнопка
                        pg.wait_for_timeout(200)
                        xy = pg.evaluate(JS_BTN, t)
                        if not xy:
                            raise RuntimeError(f"{sc}/{lang}: не знайдено кнопку «{t}»")
                        pg.wait_for_timeout(250)
                        xy = pg.evaluate(JS_BTN, t)
                        pg.mouse.click(*xy)
                        tap = [xy[0] * DPR, xy[1] * DPR]
                    elif kind == "hover":                         # навести курсор на підпис у SVG (вузол мережі тощо), без натискання (19.12.2026)
                        t = arg[lang]
                        xy = pg.evaluate("""([t, sel]) => { for (const e of document.querySelectorAll(sel + ' text')) {
                            if (e.textContent.trim() !== t) continue; const b = e.getBoundingClientRect();
                            if (b.width && b.top >= 0 && b.bottom <= innerHeight) return [b.left + b.width / 2, b.top + b.height / 2]; } return null; }""", [t, arg.get("in", "svg")])
                        if not xy:
                            raise RuntimeError(f"{sc}/{lang}: не знайдено підпис «{t}»")
                        pg.mouse.move(*xy)
                    elif kind == "select":
                        v = arg[lang] if isinstance(arg, dict) else arg
                        xy = pg.evaluate(JS_SELECT, v)
                        if not xy:
                            raise RuntimeError(f"{sc}/{lang}: не знайдено список з пунктом «{v}»")
                        tap = [xy[0] * DPR, xy[1] * DPR]
                    elif kind == "range":                         # повзунок: натиснути на доріжку, довести стрілками до значення
                        lab, v = arg
                        lab = lab[lang] if isinstance(lab, dict) else lab
                        r = pg.evaluate(JS_RANGE, lab)
                        if not r:
                            raise RuntimeError(f"{sc}/{lang}: не знайдено повзунок «{lab}»")
                        x0, y0, w, h, lo, hi, cur, step = r
                        x = x0 + 8 + (w - 16) * (v - lo) / (hi - lo)
                        pg.mouse.click(x, y0 + h / 2)
                        for _ in range(200):
                            cur = pg.evaluate(JS_RANGE, lab)[6]
                            if abs(cur - v) < step / 2:
                                break
                            pg.keyboard.press("ArrowRight" if cur < v else "ArrowLeft")
                        tap = [x * DPR, (y0 + h / 2) * DPR]
                    elif kind == "slider":                        # ARIA-повзунок [role=slider], напр. година на мостах (10.12.2026)
                        lab, v = arg
                        lab = lab[lang] if isinstance(lab, dict) else lab
                        r = pg.evaluate(JS_ARIA_SLIDER, lab)
                        if not r:
                            raise RuntimeError(f"{sc}/{lang}: не знайдено повзунок «{lab}»")
                        x0, y0, w, h, lo, hi, cur = r
                        x = x0 + w * (v - lo + 0.5) / (hi - lo + 1)
                        pg.mouse.click(x, y0 + h / 2)
                        for _ in range(60):
                            cur = pg.evaluate(JS_ARIA_SLIDER, lab)[6]
                            if cur == v:
                                break
                            pg.keyboard.press("ArrowRight" if cur < v else "ArrowLeft")
                            pg.wait_for_timeout(60)
                        tap = [x * DPR, (y0 + h / 2) * DPR]
                return tap

            run(S.get("start", []))
            shot(f"{sc}-{lang}-0-0.jpg")
            meta = []
            for i, st in enumerate(S["steps"], 1):
                tap = run(st["act"])
                pg.wait_for_timeout(st.get("settle", 700))
                n = st.get("shots", 1)
                for k in range(n):
                    shot(f"{sc}-{lang}-{i}-{k}.jpg")
                    if k < n - 1:
                        pg.wait_for_timeout(st.get("gap", 800))
                meta.append({"tap": tap, "n": n})
            (CACHE / f"{sc}-{lang}.json").write_text(json.dumps(meta))
            pg.close()
        b.close()


# ---------------------------------------------------------------- кадр
class Film:
    def __init__(self, sc, lang):
        self.S, self.lang = SCEN[sc], lang
        self.meta = json.loads((CACHE / f"{sc}-{lang}.json").read_text())
        ld = lambda n: Image.open(CACHE / n).convert("RGB").resize((W, H), Image.LANCZOS)
        self.shots = [[ld(f"{sc}-{lang}-0-0.jpg")]]
        for i, m in enumerate(self.meta, 1):
            self.shots.append([ld(f"{sc}-{lang}-{i}-{k}.jpg") for k in range(m["n"])])
        n = len(self.meta)
        self.t0 = [T_HOOK + (T_END - T_HOOK) * i / n for i in range(n)] + [T_END]
        self.logo = brand.logo(200)
        self.lock = brand.lockup(46)
        g = np.clip(np.linspace(1.6, 0, 1250, dtype=np.float32), 0, 1) ** 1.2   # темна підкладка під хуком
        self.top = Image.fromarray(np.dstack([np.full((1250, W), c, np.uint8) for c in GRAPHITE] +
                                             [(np.repeat(g[:, None], W, 1) * 240).astype(np.uint8)]), "RGBA")
        gb = np.linspace(0, 1, 520, dtype=np.float32) ** 1.3
        self.bot = Image.fromarray(np.dstack([np.full((520, W), c, np.uint8) for c in GRAPHITE] +
                                             [(np.repeat(gb[:, None], W, 1) * 225).astype(np.uint8)]), "RGBA")

    def base(self, t):
        """Стан сторінки в момент t: знімок кроку з наїздом до місця дотику і перетіканням між знімками."""
        i = 0 if t < T_HOOK else min(len(self.meta), 1 + sum(1 for x in self.t0[1:-1] if t >= x))
        a, b = (0.0, T_HOOK) if i == 0 else (self.t0[i - 1], self.t0[i])
        u = (t - a) / (b - a)
        imgs = self.shots[i]
        k = min(len(imgs) - 1, int(u * len(imgs)))
        img = imgs[k]
        if k > 0 and (u * len(imgs) - k) < 0.18:                                 # перетікання між знімками кроку
            img = Image.blend(imgs[k - 1], img, (u * len(imgs) - k) / 0.18)
        if i > 0 and t - a < 0.45:                                             # перетікання від попереднього кроку
            prev = self.shots[i - 1][-1]
            img = Image.blend(prev, img, ease((t - a - 0.12) / 0.33))
        tap = self.meta[i - 1]["tap"] if i > 0 else None
        cx, cy = tap if tap else (W / 2, H * 0.55)
        z = 1.0 + 0.07 * ease(u)                                               # повільний наїзд
        w, h = W / z, H / z
        x0 = clamp((cx - w / 2) / (W - w), 0, 1) * (W - w) if z > 1.0001 else 0
        y0 = clamp((cy - h / 2) / (H - h), 0, 1) * (H - h) if z > 1.0001 else 0
        img = img.resize((W, H), Image.BICUBIC, box=(x0, y0, x0 + w, y0 + h))
        return img.convert("RGBA"), i, t - a, (tap and ((tap[0] - x0) * z, (tap[1] - y0) * z))

    def ripple(self, fr, xy, u):
        if not xy or u > 0.9:
            return
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        x, y = xy
        r0 = 26 + 70 * ease(u / 0.9)
        d.ellipse([x - r0, y - r0, x + r0, y + r0], outline=(*WHITE, int(220 * (1 - u / 0.9))), width=5)
        r1 = 24 * (1 - 0.3 * ease(u / 0.3))
        d.ellipse([x - r1, y - r1, x + r1, y + r1], fill=(*WHITE, int(150 * (1 - clamp(u / 0.6)))))
        fr.alpha_composite(lay)

    def caption(self, fr, i, u):
        st = self.S["steps"][i - 1]
        lab, txt = st["cap"][self.lang]
        k = ease(u / 0.35)
        fr.alpha_composite(self.bot, (0, H - 520))
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        y0 = 1540 + (1 - k) * 30
        d.rounded_rectangle([56, y0, W - 56, y0 + 300], 30, fill=(18, 20, 26, int(238 * k)),
                            outline=(*(CHAMPAGNE if st.get("result") else SILVER), int(120 * k)), width=2)
        d.text((100, y0 + 38), f"{i} / {len(self.meta)}  ·  {lab}", font=F("body-semi", 30),
               fill=(*(CHAMPAGNE if st.get("result") else RUBY), int(255 * k)))
        y = y0 + 92
        for ln in nwrap(txt, F("body-semi", 46), W - 200)[:3]:
            d.text((100, y), ln, font=F("body-semi", 46), fill=(*WHITE, int(255 * k)))
            y += 60
        fr.alpha_composite(lay)
        if st.get("result") and u < 1.0:
            pa.relief_sweep(fr, (56, int(y0), W - 56, int(y0) + 300), u)

    def hook(self, fr, t):
        lab, big, sub = self.S["hook"][self.lang]
        a = 1 - ease((t - (T_HOOK - 0.35)) / 0.35)
        if a <= 0:
            return
        fr.alpha_composite(self.top if a >= 1 else Image.fromarray(
            (np.asarray(self.top) * np.array([1, 1, 1, a], np.float32)).astype(np.uint8), "RGBA"), (0, 0))
        if t < 0.8 and not self.S.get("calm"):
            pa.pain_rings(fr, 540, 470, t / 0.8, 1.0)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        tracked(d, lab, fit("body-semi", 30, lab, 960, 20), 540, 250, (*RUBY, int(255 * a)), 6)
        fb = fit("head", 260, big, 980, 120)
        d.text((540, 300), big, font=fb, fill=(*WHITE, int(255 * a)), anchor="ma")
        y = 300 + fb.size + 30
        for ln in nwrap(sub, F("body-semi", 46), 920)[:3]:
            d.text((540, y), ln, font=F("body-semi", 46), fill=(*SILVER, int(255 * a)), anchor="ma")
            y += 60
        note = self.S["note"][self.lang]
        d.rounded_rectangle([540 - F("body-semi", 26).getlength(note) / 2 - 22, y + 18,
                             540 + F("body-semi", 26).getlength(note) / 2 + 22, y + 66], 22,
                            outline=(*CHAMPAGNE, int(200 * a)), width=2)
        d.text((540, y + 42), note, font=F("body-semi", 26), fill=(*CHAMPAGNE, int(255 * a)), anchor="mm")
        fr.alpha_composite(lay)

    def end(self, fr, t):
        u = t - T_END
        fr.alpha_composite(Image.new("RGBA", (W, H), (*GRAPHITE, int(222 * ease(u / 0.5)))))
        k = ease((u - 0.2) / 0.5)
        comp(fr, self.logo, W / 2 - self.logo.width / 2, 600 + (1 - k) * 30, k)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(lay)
        k2 = ease((u - 0.45) / 0.5)
        y = 900 + (1 - k2) * 20
        gain = (self.S.get("gain") or {}).get(self.lang)      # логіка цінності (10.12.2026): що зміниться і скільки часу звільнить
        if gain:
            y -= 70
            for ln in bwrap(gain, F("body-semi", 44), 920):
                d.text((540, y), ln, font=F("body-semi", 44), fill=(*CHAMPAGNE, int(255 * k2)), anchor="ma")
                y += 58
            y += 28
        for ln in bwrap(self.S["end"][self.lang], F("body", 46), 900):
            d.text((540, y), ln, font=F("body", 46), fill=(*WHITE, int(255 * k2)), anchor="ma")
            y += 62
        k3 = ease((u - 0.75) / 0.5)
        d.line([540 - 60 * k3, y + 22, 540 + 60 * k3, y + 22], fill=(*RUBY, int(255 * k3)), width=3)
        site = "belyakovconsult.com" + url_of(self._sc, self.lang).split("#")[0].split("?")[0].rstrip("/")
        d.text((540, y + 44), site, font=fit("body-semi", 32, site, 960, 22), fill=(*SILVER, int(255 * k3)), anchor="ma")
        k4 = ease((u - 1.0) / 0.5)
        tracked(d, pa.TAGLINE[self.lang], F("body-semi", 26), 540, y + 110, (*pa.CHAMPAGNE, int(235 * k4)), 5)
        fr.alpha_composite(lay)

    def frame(self, t):
        fr, i, u, tap = self.base(t)
        if i > 0 and t < T_END:
            self.ripple(fr, tap, u)
            self.caption(fr, i, u)
        if t < T_HOOK:
            self.hook(fr, t)
        if t >= T_END:
            self.end(fr, t)
        elif t >= T_HOOK:
            fr.alpha_composite(Image.new("RGBA", (W, 230), (*GRAPHITE, 235)), (0, 0))     # бренд замість шапки сайту
            fr.alpha_composite(self.lock, (64, 92))
        return np.asarray(fr.convert("RGB"))


def sfx_for(film):
    def sfx(dry, send):
        if film.S.get("calm"):                            # спокійний ролик: лише музика і звуковий логотип
            send.put(pa.logo(), T_END + 0.45, 0.38)
            return
        dry.put(pa.pain(), 0.0, 0.5)
        for i, t0 in enumerate(film.t0[:-1]):
            dry.put(nd.scan_sfx(), t0 - 0.3, 0.1, pan=0.2)
            dry.put(nd.tick_sfx(1900), t0 + 0.05, 0.08)
            if film.S["steps"][i].get("result"):
                dry.put(pa.relief(), t0, 0.32, pan=0.1)
        send.put(pa.logo(), T_END + 0.45, 0.38)
    return sfx


_F = None


def _init(sc, lang):
    global _F
    _F = Film(sc, lang)
    _F._sc = sc


def _frame(k):
    return _F.frame(k / FPS).tobytes()


def render(sc, lang, out: Path):
    out.parent.mkdir(parents=True, exist_ok=True)
    if not (CACHE / f"{sc}-{lang}.json").exists():
        record(sc, (lang,))
    film = Film(sc, lang)
    film._sc = sc
    wav = out.with_suffix(".wav")
    mf = SCEN[sc].get("music_file")                       # власний трек сторінки замість мелодії (21.12.2026): (файл, початок, с)
    if mf:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(mf[1]), "-t", str(TOTAL + 0.5), "-i", str(ROOT / mf[0]),
                        "-af", f"afade=t=in:d=0.6,afade=t=out:st={TOTAL - 2.0}:d=2.0", "-ar", "48000", "-ac", "2", str(wav)], check=True)
    else:
        nd.soundtrack(wav, sfx_for(film), 0, SCEN[sc]["track"])
    Image.fromarray(film.frame(0.0)).save(out.with_name(out.stem + "-cover.jpg"), "JPEG", quality=92)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "21",
           "-maxrate", "5000k", "-bufsize", "10M", "-pix_fmt", "yuv420p", "-profile:v", "high",
           "-af", "loudnorm=I=-14:TP=-1.0:LRA=9", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", f"{TOTAL}",
           "-movflags", "+faststart", str(out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        with Pool(2, initializer=_init, initargs=(sc, lang)) as pool:
            for buf in pool.imap(_frame, range(int(TOTAL * FPS)), chunksize=8):
                proc.stdin.write(buf)
    finally:
        proc.stdin.close()
        proc.wait()
    wav.unlink(missing_ok=True)
    if proc.returncode:
        raise RuntimeError(f"ffmpeg завершився з кодом {proc.returncode}")
    return out


def cards(demo, lang, out: Path, title: str, marks, start=1):
    """Карусель знімків демо 1080×1350: viewport 432×540 при щільності 2.5, обкладинка з гачком і брендом."""
    from playwright.sync_api import sync_playwright
    out.mkdir(parents=True, exist_ok=True)
    cw, ch = 432, 540
    files = []
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = b.new_page(viewport={"width": cw, "height": ch}, device_scale_factor=DPR)
        pg.goto(BASE + ("/en" if lang == "en" else "") + f"/cases/{demo}/", wait_until="networkidle")
        pg.wait_for_timeout(2500)
        cdp = pg.context.new_cdp_session(pg)
        i = start - 1
        for m in marks:
            if isinstance(m, str) and m.split(":", 1)[0] in ("click", "select", "wait") and ":" in m:
                kind, arg = m.split(":", 1)
                if kind == "wait":
                    pg.wait_for_timeout(int(arg))
                    continue
                xy = pg.evaluate(JS_BTN if kind == "click" else JS_SELECT, arg)
                if not xy:
                    raise RuntimeError(f"{demo}/{lang}: не знайдено «{m}»")
                if kind == "click":
                    pg.mouse.click(*xy)
                pg.wait_for_timeout(1200)
                continue
            i += 1
            m = int(m) if str(m).isdigit() else m
            if not pg.evaluate(JS_SCROLL, m):
                raise RuntimeError(f"{demo}/{lang}: не знайдено орієнтир «{m}»")
            pg.wait_for_timeout(1200)
            sx, sy = pg.evaluate("[scrollX, scrollY]")
            r = cdp.send("Page.captureScreenshot", {"format": "png", "clip": {"x": sx, "y": sy, "width": cw, "height": ch, "scale": DPR}})
            img = Image.open(__import__("io").BytesIO(base64.b64decode(r["data"]))).convert("RGBA")
            bar = Image.new("RGBA", (img.width, 150), (*GRAPHITE, 240))                # бренд замість шапки сайту
            img.alpha_composite(bar, (0, 0))
            img.alpha_composite(brand.lockup(40), (48, 56))
            if i == start and title:
                g = np.clip(np.linspace(1.5, 0, 900, dtype=np.float32), 0, 1)
                ov = Image.fromarray(np.dstack([np.full((900, img.width), c, np.uint8) for c in GRAPHITE] +
                                               [(np.repeat(g[:, None], img.width, 1) * 238).astype(np.uint8)]), "RGBA")
                img.alpha_composite(ov, (0, 150))
                d = ImageDraw.Draw(img)
                y = 250
                for ln in bwrap(title, F("head", 84), img.width - 140)[:4]:
                    d.text((70, y), ln, font=F("head", 84), fill=WHITE)
                    y += 98
                d.line([70, y + 20, 250, y + 20], fill=RUBY, width=6)
            f = out / f"card-{i}.jpg"
            img.convert("RGB").save(f, "JPEG", quality=92)
            files.append(f)
        b.close()
    return files


if __name__ == "__main__":
    if sys.argv[1] == "--cards":
        a, st = sys.argv[2:], 1
        if a[0] == "--start":
            st, a = int(a[1]), a[2:]
        print("\n".join(map(str, cards(a[0], a[1], Path(a[2]), a[3], a[4:], st))))
        sys.exit(0)
    if sys.argv[1] == "--list":
        print("\n".join(SCEN))
    elif sys.argv[1] == "--record":
        record(sys.argv[2], tuple(sys.argv[3:]) or ("en", "uk"))
    else:
        print(render(sys.argv[1], sys.argv[2], Path(sys.argv[3])))
