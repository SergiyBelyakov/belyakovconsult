---
title: "Looker: що це і чим він відрізняється від Looker Studio (тепер Data Studio)"
description: "Що таке Looker: семантичний шар LookML, запити прямо в сховище, агенти Gemini. Чим відрізняється від Looker Studio, тепер Data Studio."
date: 2026-12-09
services: [business-intelligence, data-architecture, data-governance]
tags: [Looker, що таке Looker, Looker Studio, Data Studio, LookML, семантичний шар, Google Cloud, BigQuery, BI]
promo:
  hook: "Looker чи Data Studio?"
  tag: "Looker простими словами"
  cta: "У скількох ваших звітах маржа рахується власною формулою?"
---

Looker це BI-платформа Google Cloud, у якій показники описують кодом у семантичному шарі LookML, а кожен запит Looker перетворює на SQL і виконує прямо в хмарному сховищі даних. [Looker](/glossary/looker/) не тримає власної копії даних: він знає, як правильно порахувати маржу, і питає сховище.

Плутанина з назвами тут справжня. Був Google Data Studio, у 2022 році його перейменували на Looker Studio, а у квітні 2026 року Google [повернув назву Data Studio](https://cloud.google.com/blog/products/data-analytics/looker-studio-is-data-studio) і окремо розвиває його поруч із Looker. Це два різні продукти для різних задач. Нижче про те, що вміє кожен, як влаштований Looker і як з ним працювати правильно.

## Looker і Data Studio: два різні продукти

| | Looker | Data Studio (колишній Looker Studio) |
|---|---|---|
| Для чого | корпоративна BI і вбудована аналітика | швидкі звіти й самообслуговування |
| Де показники | один раз у LookML, код у Git | у кожному звіті та джерелі окремо |
| Дані | запити прямо в сховище | конектори до Google Sheets, BigQuery, Ads, GA4 і сотень інших |
| Керування | ролі, доступ до рядків і полів, версії | спільний доступ як у Google Docs |
| Хто будує | аналітик-розробник LookML, далі бізнес | будь-хто з обліковим записом Google |
| Ліцензія | платна, через Google Cloud | безкоштовний Data Studio і платний Data Studio Pro |

Коротко: Data Studio для того, щоб швидко зібрати звіт з маркетингових чи табличних даних. Looker для того, щоб уся компанія рахувала показники однаково і щоб цим визначенням довіряли дашборди, Excel, вбудовані звіти й ШІ-агенти.

<figure class="bc-tab"><svg viewBox="0 0 520 540" role="img" aria-label="Порівняння: у Data Studio кожен звіт може рахувати маржу по-своєму, у Looker маржа визначена один раз у LookML і однакова скрізь" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes bX{0%,100%{opacity:.45}50%{opacity:1}}.bx{animation:bX 1.4s ease-in-out infinite}.bx:nth-of-type(2n){animation-delay:.4s}@keyframes bK{0%,30%{opacity:0}45%,100%{opacity:1}}.bk{animation:bK 3.6s ease-out infinite}}</style><text x="20" y="32" fill="#FF8A9B" font-size="19" font-weight="700" text-anchor="start">Data Studio: кожен звіт рахує сам</text><rect x="20" y="50" width="150" height="112" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="2"/><text x="95" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Звіт 1</text><text x="95" y="106" fill="#C9CED6" font-size="13.5" font-weight="500" text-anchor="middle">Маржа = A − B</text><text class="bx" x="95" y="146" fill="#FF8A9B" font-size="22" font-weight="700" text-anchor="middle">24,1%</text><rect x="185" y="50" width="150" height="112" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="2"/><text x="260" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Звіт 2</text><text x="260" y="106" fill="#C9CED6" font-size="13.5" font-weight="500" text-anchor="middle">Маржа = A − B − C</text><text class="bx" x="260" y="146" fill="#FF8A9B" font-size="22" font-weight="700" text-anchor="middle">19,8%</text><rect x="350" y="50" width="150" height="112" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="2"/><text x="425" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Звіт 3</text><text x="425" y="106" fill="#C9CED6" font-size="13.5" font-weight="500" text-anchor="middle">Маржа = (A − B)/A</text><text class="bx" x="425" y="146" fill="#FF8A9B" font-size="22" font-weight="700" text-anchor="middle">31,0%</text><text x="260" y="196" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">Різні формули, різні цифри</text><line x1="20" y1="222" x2="500" y2="222" stroke="#3A4352"/><text x="20" y="258" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="start">Looker: одна міра в LookML</text><rect x="120" y="278" width="280" height="62" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="2.6"/><text x="260" y="316" fill="#F4F6F8" font-size="18" font-weight="700" font-family="ui-monospace,Menlo,monospace" text-anchor="middle">measure: margin</text><path class="ff" d="M260 340 L95 392" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="20" y="392" width="150" height="96" rx="6" fill="rgba(226,184,92,0.06)" stroke="#E2B85C" stroke-width="2"/><text x="95" y="422" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Дашборд 1</text><text class="bk" x="95" y="466" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">24,1%</text><path class="ff" d="M260 340 L260 392" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="185" y="392" width="150" height="96" rx="6" fill="rgba(226,184,92,0.06)" stroke="#E2B85C" stroke-width="2"/><text x="260" y="422" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Дашборд 2</text><text class="bk" x="260" y="466" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">24,1%</text><path class="ff" d="M260 340 L425 392" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="350" y="392" width="150" height="96" rx="6" fill="rgba(226,184,92,0.06)" stroke="#E2B85C" stroke-width="2"/><text x="425" y="422" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Агент</text><text class="bk" x="425" y="466" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">24,1%</text><text x="260" y="520" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">Одна формула, одна цифра</text></svg><figcaption>Умовний приклад. Data Studio зручний для швидких звітів, але визначення показника живе в кожному звіті окремо. Looker тримає його в одному місці.</figcaption></figure>

## Як влаштований Looker

Серце Looker це [семантичний шар](/glossary/semantic-layer/) мовою LookML. У ньому описують:

- **view:** таблиця чи запит зі сховища і її поля;
- **dimension:** поле для групування й фільтрів (регіон, дата, клієнт);
- **measure:** показник з агрегуванням (сума виручки, маржа, кількість унікальних клієнтів);
- **explore:** які view і як з'єднуються, щоб користувач міг вільно комбінувати поля.

Коли користувач клацає в Explore чи відкриває дашборд, Looker збирає SQL за цими правилами, надсилає його у сховище (BigQuery, Snowflake, Redshift, PostgreSQL та інші) і показує результат. Код LookML живе в Git: зміни проходять рев'ю, їх видно і їх можна відкотити.

<figure class="bc-tab"><svg viewBox="0 0 520 540" role="img" aria-label="Як Looker відповідає на питання: запит іде в семантичний шар LookML, Looker генерує SQL і виконує його в хмарному сховищі" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes lD{0%{transform:translateY(0);fill:#22D3EE;opacity:0}5%{opacity:1}45%{transform:translateY(396px);fill:#22D3EE}55%{transform:translateY(396px);fill:#E2B85C}95%{transform:translateY(0);fill:#E2B85C;opacity:1}100%{opacity:0}}.ld{animation:lD 5s ease-in-out infinite}@keyframes qS{0%,30%,70%,100%{fill-opacity:.08}45%,55%{fill-opacity:.3}}.qs{animation:qS 5s ease-in-out infinite}}</style><rect x="90" y="16" width="340" height="72" rx="6" fill="rgba(91,141,239,0.10)" stroke="#5B8DEF" stroke-width="2"/><text x="260" y="46" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Питання</text><text x="260" y="72" fill="#C9CED6" font-size="15.5" font-weight="400" text-anchor="middle">дашборд · Explore · агент Gemini</text><path class="ff" d="M260 88 L260 128" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="30" y="128" width="460" height="118" rx="6" fill="rgba(226,184,92,0.12)" stroke="#E2B85C" stroke-width="2.6"/><text x="260" y="162" fill="#F4F6F8" font-size="23" font-weight="700" text-anchor="middle">LookML</text><text x="260" y="190" fill="#E2B85C" font-size="16" font-weight="600" text-anchor="middle">view · dimension · measure · explore</text><rect x="50" y="204" width="420" height="30" rx="4" fill="rgba(0,0,0,0.35)"/><text x="260" y="225" fill="#F4F6F8" font-size="14.5" font-family="ui-monospace,Menlo,monospace" text-anchor="middle">measure: margin { sql: ${revenue} - ${cost} }</text><path class="ff" d="M260 246 L260 286" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect class="qs" x="30" y="286" width="460" height="84" rx="6" fill="rgba(34,211,238,0.08)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="316" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">Looker пише SQL</text><text x="260" y="350" fill="#22D3EE" font-size="15" font-family="ui-monospace,Menlo,monospace" text-anchor="middle">SELECT region, SUM(revenue - cost) …</text><path class="ff" d="M260 370 L260 410" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="50" y="410" width="420" height="78" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="260" y="442" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Хмарне сховище</text><text x="260" y="468" fill="#C9CED6" font-size="15" font-weight="400" text-anchor="middle">BigQuery · Snowflake · Redshift · Postgres</text><text x="260" y="518" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">результат іде назад тим самим шляхом</text><circle class="ld" cx="260" cy="52" r="7" fill="#22D3EE"/></svg><figcaption>Looker не зберігає копію даних. Він перекладає питання в SQL за правилами LookML і виконує запит прямо в сховищі.</figcaption></figure>

У 2026 році Google позиціює Looker як «агентну» BI: поверх того самого семантичного шару працюють Conversational Analytics на Gemini, агенти в дашбордах і сервер MCP, через який зовнішні ШІ-асистенти питають дані. Сенс для бізнесу простий: ШІ відповідає за перевіреними визначеннями показників, а не вигадує власний SQL.

## Для чого Looker підходить

- **Дані вже в хмарному сховищі,** особливо в BigQuery. Looker не копіює їх, а працює поверх.
- **Один показник для всіх інструментів:** дашборди, Google Sheets, BI-інструменти через конектори, ШІ-агенти.
- **Вбудована аналітика:** звіти всередині власного продукту чи порталу для клієнтів.
- **Команда з SQL і Git,** яка готова підтримувати модель як код.

Де Looker незручний: даних немає в сховищі (Excel на диску, облікова система без вивантаження), немає людини, яка писатиме LookML, або потрібні швидкі разові звіти. Тоді простіше Data Studio, Power BI чи Tableau. Як обрати платформу: [яку BI-платформу обрати](/insights/which-bi-platform-to-choose/); про Power BI окремо: [Power BI: як з ним правильно працювати](/insights/power-bi-practical-guide/).

## Як працювати з Looker правильно: 7 кроків

### 1. Словник показників до першого рядка LookML

Перелік показників з формулою, джерелом і власником. LookML лише закріплює домовленість, а не заміняє її.

### 2. Підготовлені таблиці в сховищі

Очищення й об'єднання робіть у сховищі (SQL, dbt), у схемі [«зірка»](/insights/star-schema/). Похідні таблиці в LookML лишайте для невеликих випадків, інакше вся трансформація ховається в BI.

### 3. Explore під питання, а не одне на всі таблиці

Кожен explore відповідає на групу питань: «продажі», «платежі», «клієнти». Задайте правильні зв'язки (relationship: many_to_one) і первинні ключі, тоді Looker не задвоїть суми.

### 4. Міри один раз, з описами

Маржа, середній чек, кількість активних клієнтів описані одним measure з полем description. Дашборди й агенти беруть тільки їх.

### 5. Безпека в моделі

Доступ до рядків через access_filter і атрибути користувачів, до полів через access_grant. Це той самий принцип, що й [безпека на рівні рядків](/insights/row-level-security/) в інших BI: один дашборд, кожен бачить своє.

### 6. Вартість і швидкість запитів

Кожен клік це запит у сховище, за який платять. Використовуйте кешування (datagroups), агрегатні таблиці (aggregate awareness) і фільтри за замовчуванням за датою.

### 7. Розробка в Git і перевірка

Зміни LookML у гілці, рев'ю, перевірка валідатором LookML і тестами даних, звірка ключових чисел зі сховищем перед публікацією.

## Типові помилки

- Data Studio обрали як корпоративну BI, і через рік маржа рахується в кожному звіті по-своєму.
- Looker купили, а показники досі визначають у кожному дашборді через власні поля.
- Один гігантський explore на всі таблиці і задвоєні суми через неправильні зв'язки.
- Уся трансформація даних у похідних таблицях LookML замість сховища.
- Немає кешу й агрегатів, і рахунок за сховище росте з кожним відкриттям дашборду.
- Зміни LookML одразу в продакшн без рев'ю.

## Чекліст

- Обрано продукт під задачу: Looker для спільних показників, Data Studio для швидких звітів.
- Словник показників з формулою, джерелом і власником.
- Дані підготовлені в сховищі, схема «зірка».
- Explore під групи питань, ключі й зв'язки задані.
- Показники лише в measure з описами.
- Доступ до рядків і полів налаштований у моделі.
- Кешування й агрегати для важких дашбордів.
- LookML у Git, рев'ю й валідація перед публікацією.

## З чого почати

Якщо ви вже користуєтесь Data Studio, порахуйте, у скількох звітах є власне обчислюване поле для того самого показника, наприклад маржі. Якщо таких звітів більше трьох, вам потрібен спільний семантичний шар: Looker, [семантична модель](/insights/semantic-model-guide/) Power BI чи інший.

Допоможу обрати BI-платформу і побудувати спільні показники: [бізнес-аналітика](/business-intelligence/), [архітектура даних](/data-architecture/).

У скількох ваших звітах маржа рахується власною формулою?
