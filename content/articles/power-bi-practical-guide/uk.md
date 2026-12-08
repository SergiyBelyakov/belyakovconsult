---
title: "Power BI: що це, для чого він і як з ним правильно працювати"
description: "Що таке Power BI простими словами: з чого складається, ліцензії Pro, PPU і F64, для чого підходить і 8 кроків до звітів, яким довіряють."
date: 2026-12-08
services: [business-intelligence, data-architecture, data-governance]
tags: [Power BI, що таке Power BI, BI, семантична модель, DAX, Power Query, Microsoft Fabric, ліцензії Power BI]
promo:
  hook: "Що таке Power BI?"
  tag: "Power BI: як працювати правильно"
  cta: "Скільки у вас моделей Power BI з однією й тією самою таблицею продажів?"
---

Power BI це платформа Microsoft для бізнес-аналітики: вона підключається до даних, зводить їх у модель з показниками і показує звіти й дашборди в браузері, Teams і на телефоні. Зараз [Power BI](/glossary/power-bi/) входить до [Microsoft Fabric](/glossary/microsoft-fabric/), але працювати з ним можна і без решти Fabric.

Найчастіше Power BI сприймають як «інструмент для гарних графіків». Це його найменш важлива частина. Сила Power BI в моделі даних під графіками, і більшість проблем з ним теж там: дві різні цифри виручки, повільні звіти, копія звіту для кожного відділу. Нижче про те, з чого Power BI складається, для чого він підходить, як влаштовані ліцензії і як побудувати звіти, яким довіряють.

## З чого складається Power BI

| Частина | Для чого |
|---|---|
| Power BI Desktop | безкоштовна програма для Windows: підключення до даних, модель, звіти |
| Power Query | підготовка даних мовою M: підключення, очищення, об'єднання |
| Семантична модель | таблиці, зв'язки, міри DAX, безпека; одна на предметну область |
| DAX | мова формул для мір: виручка, маржа, план-факт, порівняння з минулим роком |
| Power BI Service | хмара: робочі простори, застосунки, оновлення за розкладом, спільний доступ |
| Power BI Mobile | перегляд звітів на телефоні |
| Power BI Report Server | звіти на власних серверах, без хмари |
| Copilot | ШІ-помічник для запитань до даних і чернеток звітів |

Найважливіший рядок у таблиці третій. [Семантична модель](/glossary/semantic-model/) (раніше «набір даних») це місце, де показник визначено один раз. Звіти лише малюють те, що в ній є.

<figure class="bc-tab"><svg viewBox="0 0 520 616" role="img" aria-label="Шлях даних у Power BI: джерела, Power Query, семантична модель, звіти і публікація в Power BI Service" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes pP{0%{transform:translateY(0);opacity:0}6%{opacity:1}90%{opacity:1}100%{transform:translateY(476px);opacity:0}}.pp{animation:pP 4.8s linear infinite}@keyframes pG{0%,100%{stroke-opacity:.6}50%{stroke-opacity:1}}.pg{animation:pG 2.4s ease-in-out infinite}}</style><rect x="110" y="16" width="300" height="70" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="260" y="46" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Джерела</text><text x="260" y="72" fill="#C9CED6" font-size="15.5" font-weight="400" text-anchor="middle">Excel · SQL · SharePoint · API</text><path class="ff" d="M260 86 L260 122" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="110" y="122" width="300" height="70" rx="6" fill="rgba(34,211,238,0.08)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="152" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Power Query</text><text x="260" y="178" fill="#C9CED6" font-size="15.5" font-weight="400" text-anchor="middle">підключення й очищення (M)</text><path class="ff" d="M260 192 L260 228" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect class="pg" x="40" y="228" width="440" height="96" rx="6" fill="rgba(226,184,92,0.12)" stroke="#E2B85C" stroke-width="2.6"/><text x="260" y="266" fill="#F4F6F8" font-size="23" font-weight="700" text-anchor="middle">Семантична модель</text><text x="260" y="296" fill="#E2B85C" font-size="16.5" font-weight="600" text-anchor="middle">таблиці · зв’язки · міри DAX · RLS</text><path class="ff" d="M260 324 L100 372" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="30" y="372" width="140" height="54" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="100" y="405" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Звіт</text><path class="ff" d="M100 426 L260 470" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 324 L260 372" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="190" y="372" width="140" height="54" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="260" y="405" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Звіт</text><path class="ff" d="M260 426 L260 470" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 324 L420 372" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="350" y="372" width="140" height="54" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="420" y="405" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Excel</text><path class="ff" d="M420 426 L260 470" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="70" y="470" width="380" height="72" rx="6" fill="rgba(91,141,239,0.10)" stroke="#5B8DEF" stroke-width="2"/><text x="260" y="500" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Power BI Service</text><text x="260" y="526" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">робочий простір → застосунок</text><path class="ff" d="M260 542 L260 576" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><text x="260" y="600" fill="#C9CED6" font-size="17" font-weight="600" text-anchor="middle">Користувачі: браузер, Teams, телефон</text><circle class="pp" cx="260" cy="96" r="7" fill="#22D3EE" style="animation-delay:0.0s"/><circle class="pp" cx="260" cy="96" r="7" fill="#22D3EE" style="animation-delay:1.6s"/><circle class="pp" cx="260" cy="96" r="7" fill="#22D3EE" style="animation-delay:3.2s"/></svg><figcaption>Як влаштований Power BI. Головна частина посередині: одна семантична модель, на якій стоять усі звіти.</figcaption></figure>

## Для чого Power BI підходить

- **Регулярна управлінська звітність.** План-факт, продажі, фінанси, кадри, показники програм: оновлюється сама, однакова для всіх.
- **Одна версія цифр.** Спільна модель з мірами DAX, на якій стоять десятки звітів.
- **Екосистема Microsoft.** Excel, Teams, SharePoint, SQL Server, Azure, Entra ID для входу і прав доступу.
- **Самообслуговування.** Аналітики бізнесу будують власні звіти на перевіреній моделі, не чекаючи розробника.

Де Power BI слабший: складна інтерактивна візуалізація для дослідження (тут сильніший Tableau), дуже великі обсяги в режимі реального часу без підготовленого сховища, і середовища без Windows для розробки. Як обрати між платформами, я розібрав у статті [яку BI-платформу обрати](/insights/which-bi-platform-to-choose/), про Tableau окремо: [Tableau: як з ним правильно працювати](/insights/tableau-practical-guide/).

## Ліцензії: хто може публікувати і хто бачить

Тут найчастіше плутаються при закупівлі. Спрощено:

- **Free.** Можна будувати звіти для себе. Ділитися з іншими не можна.
- **Pro.** Публікувати, ділитися і переглядати вміст, який опублікували інші.
- **Premium Per User (PPU).** Усе з Pro плюс більшість можливостей ємності: більші моделі, частіші оновлення, розширені функції.
- **Ємність Fabric (F SKU) або Power BI Premium (P SKU).** Обчислювальні ресурси для робочих просторів організації. Нові ємності P Microsoft більше не продає, їх замінюють [ємності F](/glossary/fabric-capacity/).

Ключове правило, від якого залежить рахунок: користувачі з безкоштовною ліцензією бачать звіти лише в робочих просторах на ємності F64 і вище (або Premium P). На меншій ємності чи в звичайному робочому просторі кожному глядачу потрібна Pro чи PPU.

<figure class="bc-tab"><svg viewBox="0 0 520 640" role="img" aria-label="Хто може переглядати звіти: у робочому просторі Pro глядачам потрібна ліцензія Pro, на ємності F64 і вище звіти бачать і користувачі з безкоштовною ліцензією" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes vK{0%,20%{opacity:0}35%,100%{opacity:1}}.vk{animation:vK 4s ease-out infinite}@keyframes vX{0%,30%{opacity:0}40%,60%{opacity:1}70%{opacity:.4}80%,100%{opacity:1}}.vx{animation:vX 4s ease-out infinite}}</style><rect x="10" y="10" width="500" height="300" rx="6" fill="rgba(255,255,255,0.025)" stroke="#C9CED6" stroke-width="1.6"/><text x="260" y="44" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Робочий простір Pro</text><rect x="160" y="70" width="200" height="48" rx="6" fill="rgba(34,211,238,0.10)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="101" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Автор: Pro</text><path class="ff" d="M260 118 L145 168" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 118 L375 168" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="40" y="168" width="210" height="92" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><circle cx="70" cy="200" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M54 230 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="165" y="206" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Глядач Pro</text><g class="vk"><circle cx="112" cy="234" r="10" fill="#E2B85C"/><path d="M106 234 l4 4 l7 -8" stroke="#14161c" stroke-width="2.4" fill="none"/><text x="180" y="240" fill="#E2B85C" font-size="17" font-weight="700" text-anchor="middle">бачить</text></g><rect x="270" y="168" width="210" height="92" rx="6" fill="rgba(217,4,41,0.10)" stroke="#D90429" stroke-width="2"/><circle cx="300" cy="200" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M284 230 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="395" y="206" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Глядач Free</text><g class="vx"><circle cx="342" cy="234" r="10" fill="#D90429"/><path d="M337 229 l10 10 M347 229 l-10 10" stroke="#fff" stroke-width="2.4"/><text x="410" y="240" fill="#FF8A9B" font-size="17" font-weight="700" text-anchor="middle">не бачить</text></g><rect x="10" y="330" width="500" height="300" rx="6" fill="rgba(255,255,255,0.025)" stroke="#5B8DEF" stroke-width="1.6"/><text x="260" y="364" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Робочий простір на ємності F64+ (або</text><text x="260" y="388" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Premium P)</text><rect x="160" y="414" width="200" height="48" rx="6" fill="rgba(34,211,238,0.10)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="445" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Автор: Pro</text><path class="ff" d="M260 462 L145 512" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 462 L375 512" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="40" y="512" width="210" height="92" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><circle cx="70" cy="544" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M54 574 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="165" y="550" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Глядач Pro</text><g class="vk"><circle cx="112" cy="578" r="10" fill="#E2B85C"/><path d="M106 578 l4 4 l7 -8" stroke="#14161c" stroke-width="2.4" fill="none"/><text x="180" y="584" fill="#E2B85C" font-size="17" font-weight="700" text-anchor="middle">бачить</text></g><rect x="270" y="512" width="210" height="92" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><circle cx="300" cy="544" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M284 574 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="395" y="550" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Глядач Free</text><g class="vk"><circle cx="342" cy="578" r="10" fill="#E2B85C"/><path d="M336 578 l4 4 l7 -8" stroke="#14161c" stroke-width="2.4" fill="none"/><text x="410" y="584" fill="#E2B85C" font-size="17" font-weight="700" text-anchor="middle">бачить</text></g></svg><figcaption>Ліцензування спрощено. Публікувати завжди потрібно з Pro або PPU. Безкоштовні користувачі бачать вміст лише в робочих просторах на ємності Fabric F64 і вище або Power BI Premium.</figcaption></figure>

Copilot у Power BI теж залежить від ємності: за документацією Microsoft, робочий простір має бути на платній ємності Fabric (від F2) або Premium (від P1), пробні ємності не підходять. Ціни й умови змінюються, тож перед закупівлею звіряйтеся з актуальною сторінкою Microsoft.

## Поняття, без яких звіти брешуть

**Режим зберігання.** У режимі [Import](/glossary/import-mode/) дані копіюються в стиснену модель у пам'яті ([VertiPaq](/glossary/vertipaq/)): найшвидший і найповніший варіант за замовчуванням. [DirectQuery](/glossary/directquery/) щоразу йде запитом у джерело. [Direct Lake](/glossary/direct-lake/) у Fabric читає таблиці Delta прямо з OneLake.

**Схема «зірка».** Таблиці фактів (продажі, платежі) і довідники (дата, товар, клієнт, регіон), пов'язані «один до багатьох» в один бік. Power BI розрахований саме на таку структуру: [схема «зірка»](/insights/star-schema/).

**Міра проти обчислюваного стовпця.** [Міра](/glossary/measure/) рахує показник у момент запиту з урахуванням фільтрів. Обчислюваний стовпець рахується при оновленні і збільшує модель. Показники пишуть мірами.

**Контекст фільтра.** Та сама міра «Виручка» дає різні числа в рядку регіону, в підсумку і на картці, бо кожна клітинка рахується зі своїм набором фільтрів. Більшість «неправильних підсумків» звідси.

**Таблиця дат.** Окремий календар без пропусків. Без нього порівняння з минулим роком і накопичувальні підсумки стають крихкими формулами.

## Як працювати з Power BI правильно: 8 кроків

### 1. Спершу питання і словник показників

Запишіть 3-5 питань, на які відповідає звіт, і хто ним користується. Для кожного показника одне визначення: формула, джерело, власник. Це половина успіху ще до відкриття Desktop.

### 2. Дані з підготовленого джерела

Важке очищення й об'єднання робіть до Power BI: у сховищі, вітрині чи lakehouse. [Power Query](/glossary/power-query/) лишайте для легких кроків, і стежте, щоб запит згортався в джерело.

### 3. Модель «зірка», зв'язки в один бік

Факти на одному зерні, довідники з унікальними ключами, зв'язки 1:* з фільтрацією в один бік. Двобічні зв'язки лише там, де без них не обійтись. Покроково я розписав це в статті [семантична модель крок за кроком](/insights/semantic-model-step-by-step/).

### 4. Показники мірами в одній спільній моделі

Одна модель на предметну область, міри з описами й форматами в окремій таблиці мір. Звіти підключаються до неї як [тонкі звіти](/glossary/thin-report/). Тоді маржа однакова в усіх звітах, а зміна формули робиться один раз.

### 5. Режим і оновлення під потребу

За замовчуванням Import. Для великих таблиць [інкрементне оновлення](/glossary/incremental-refresh/). DirectQuery лише коли потрібні дані «зараз» або обсяг не вміщується. Розклад оновлень під ритм бізнесу, а не «кожні 30 хвилин про всяк випадок».

### 6. Звіт, який читається

Головний показник угорі ліворуч, деталі нижче. Не більше 6-8 візуалізацій на сторінці. Однакові кольори для однакових речей. Підказки й деталізація замість десятка сторінок.

### 7. Безпека і порядок у Service

[Безпека на рівні рядків](/insights/row-level-security/) замість копії звіту на кожен регіон. Робочі простори розробки, тесту і продакшну, [конвеєр розгортання](/glossary/deployment-pipeline/), модель у Git у форматі [PBIP і TMDL](/glossary/pbip-tmdl/). Користувачам відкривайте застосунок, а не робочий простір.

### 8. Перевірка перед публікацією

Звірка ключових чисел з джерелом. Перегляд від імені ролі RLS. Перевірка швидкості в Performance Analyzer і DAX Studio. Best Practice Analyzer без критичних зауважень.

## Типові помилки

- Окрема модель з тією самою таблицею продажів у кожному звіті, і цифри розходяться.
- Важкі перетворення в Power Query, які не згортаються в джерело, і оновлення на годину.
- Двобічні зв'язки «щоб працювало» і подвоєні підсумки.
- Обчислювані стовпці замість мір і роздута модель.
- Немає таблиці дат, порівняння з минулим роком на крихких формулах.
- Копія звіту для кожного відділу замість RLS.
- Закупівля Pro для сотні глядачів, коли дешевше вийшла б ємність, або навпаки.
- Робота «одного аналітика» без Git, тесту й опису показників.

## Чекліст

- Записані питання й користувачі звіту.
- Словник показників з формулою, джерелом і власником.
- Дані з підготовленого джерела, Power Query лише легкий.
- Схема «зірка», зв'язки 1:* в один бік, таблиця дат.
- Показники мірами в одній спільній моделі, звіти тонкі.
- Режим зберігання і розклад оновлень обрані свідомо.
- RLS перевірена від імені ролей.
- Робочі простори розробки, тесту й продакшну, модель у Git.
- Ключові числа звірені з джерелом.
- Ліцензії пораховані під реальну кількість авторів і глядачів.

## З чого почати

Якщо Power BI вже працює, відкрийте список семантичних моделей у Service і порахуйте, у скількох із них є та сама таблиця продажів чи платежів. Кожна зайва копія це потенційна друга версія цифри.

Про те, що таке семантична модель і які вона буває, є окрема стаття: [семантична модель](/insights/semantic-model-guide/). Допоможу навести лад у моделях і ліцензіях Power BI або обрати платформу: [бізнес-аналітика](/business-intelligence/), [архітектура даних](/data-architecture/).

Скільки у вас моделей Power BI з однією й тією самою таблицею продажів?
