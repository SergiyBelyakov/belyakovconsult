---
title: "SAP Analytics Cloud: що це, для чого і коли він доречний"
description: "SAP Analytics Cloud простими словами: BI, планування і прогноз в одному сервісі SAP. Живе підключення чи імпорт, ліцензії і коли SAC доречний."
date: 2026-12-10
services: [business-intelligence, financial-analytics, data-architecture]
tags: [SAP Analytics Cloud, SAP, BI, планування, бюджетування, Datasphere, Joule, вибір BI-платформи]
promo:
  hook: "План і факт в одній моделі?"
  tag: "SAP Analytics Cloud простими словами"
  cta: "Де у вас живе бюджет: у SAP чи в Excel?"
---

[SAP Analytics Cloud](/glossary/sap-analytics-cloud/) (SAC) це хмарний сервіс SAP, у якому звітність, планування і прогнозна аналітика працюють на одній моделі даних. Його головна сила не в графіках, а в тому, що бюджет, факт і звіт не розходяться між десятком файлів.

Найчастіше про SAC питають так: «У нас SAP, нам пропонують SAC. Чим він кращий за Power BI і чи потрібен взагалі?» Нижче відповідь по суті: що входить у SAC, як він підключається до даних, де він сильний і коли краще обрати інше. Загальне порівняння платформ я робив окремо: [яку BI-платформу обрати](/insights/which-bi-platform-to-choose/).

## Що таке SAP Analytics Cloud

SAC поєднує три задачі, які в інших компаніях закривають різні інструменти:

- **BI і дашборди.** Історії (stories), аналітичні застосунки, звіти для керівників і мобільний перегляд.
- **Планування.** Бюджети, прогнози, версії й сценарії, розподіл, погодження, коментарі до чисел. Саме тут SAC найсильніший.
- **Прогнозна аналітика і ШІ.** Автоматичні прогнози часових рядів, пошук чинників, а також помічник Joule, який відповідає на питання природною мовою і допомагає будувати звіти.

Зараз SAP позиціонує SAC як шар аналітики й планування в [SAP Business Data Cloud](https://www.sap.com/products/data-cloud/cloud-analytics.html). Тобто це вже не окремий продукт «для гарних дашбордів», а фронт до даних SAP: S/4HANA, BW/4HANA і SAP Datasphere.

<figure class="bc-sac"><svg viewBox="0 0 520 560" role="img" aria-label="SAP Analytics Cloud: BI, планування і прогноз на одній моделі; живе підключення лишає дані в джерелі, імпорт копіює їх у SAC" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes saF{to{stroke-dashoffset:-24}}.saf{animation:saF 1.1s linear infinite}@keyframes saP{0%{offset-distance:0%;opacity:0}10%{opacity:1}90%{opacity:1}100%{offset-distance:100%;opacity:0}}@keyframes saH{0%,100%{opacity:.25}33%{opacity:1}66%{opacity:.25}}.sah{animation:saH 6s ease-in-out infinite}}@media (prefers-reduced-motion:no-preference){.sap{opacity:1}}</style><rect x="10" y="20" width="156" height="70" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sah" x="10" y="20" width="156" height="70" rx="6" fill="none" stroke="#22D3EE" stroke-width="2.2" style="animation-delay:0s;opacity:0"/><text x="88" y="56" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">BI і дашборди</text><path class="saf" d="M88 90 L88 170" stroke="#E2B85C" stroke-width="2" stroke-dasharray="6 6"/><rect x="182" y="20" width="156" height="70" rx="6" fill="rgba(226,184,92,0.08)" stroke="#E2B85C" stroke-width="1.6"/><rect class="sah" x="182" y="20" width="156" height="70" rx="6" fill="none" stroke="#22D3EE" stroke-width="2.2" style="animation-delay:2s;opacity:0"/><text x="260" y="56" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">Планування</text><path class="saf" d="M260 90 L260 170" stroke="#E2B85C" stroke-width="2" stroke-dasharray="6 6"/><rect x="354" y="20" width="156" height="70" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sah" x="354" y="20" width="156" height="70" rx="6" fill="none" stroke="#22D3EE" stroke-width="2.2" style="animation-delay:4s;opacity:0"/><text x="432" y="42" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">Прогноз</text><text x="432" y="64" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">і Joule</text><path class="saf" d="M432 90 L432 170" stroke="#E2B85C" stroke-width="2" stroke-dasharray="6 6"/><rect x="60" y="170" width="400" height="70" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="2.2"/><text x="260" y="213" fill="#F4F6F8" font-size="22" font-weight="700" text-anchor="middle">Модель SAC</text><rect x="10" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="65" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">S/4HANA</text><path class="saf" d="M65 400 L170 240" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5" fill="none"/><circle r="5" fill="#22D3EE" style="offset-path:path('M65 400 L170 240');animation:saP 2.2s linear infinite;animation-delay:0.0s;opacity:0" class="sap"/><rect x="140" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="195" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">BW/4HANA</text><path class="saf" d="M195 400 L230 240" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5" fill="none"/><circle r="5" fill="#22D3EE" style="offset-path:path('M195 400 L230 240');animation:saP 2.5s linear infinite;animation-delay:0.4s;opacity:0" class="sap"/><rect x="270" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="325" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Datasphere</text><path class="saf" d="M325 400 L290 240" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5" fill="none"/><circle r="5" fill="#22D3EE" style="offset-path:path('M325 400 L290 240');animation:saP 2.8000000000000003s linear infinite;animation-delay:0.8s;opacity:0" class="sap"/><rect x="400" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="455" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Excel, SQL</text><path class="saf" d="M455 400 L350 240" stroke="#E2B85C" stroke-width="2" stroke-dasharray="3 7" fill="none"/><circle r="5" fill="#E2B85C" style="offset-path:path('M455 400 L350 240');animation:saP 3.1s linear infinite;animation-delay:1.2000000000000002s;opacity:0" class="sap"/><line x1="30" y1="500" x2="80" y2="500" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5"/><text x="92" y="506" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">живе: дані лишаються в джерелі</text><line x1="30" y1="534" x2="80" y2="534" stroke="#E2B85C" stroke-width="2" stroke-dasharray="3 7"/><text x="92" y="540" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">імпорт: копія в SAC</text><circle cx="65" cy="392" r="6" fill="#D90429"/></svg><figcaption>Схема спрощена. Набір підключень залежить від джерела: для частини систем доступне і живе підключення, і імпорт.</figcaption></figure>

## Живе підключення чи імпорт

Від цього вибору залежить майже все: швидкість, безпека, можливості моделі.

**Живе підключення (live).** SAC надсилає запит у джерело, а дані лишаються там: у S/4HANA, BW/4HANA, HANA чи Datasphere. Права доступу джерела діють і в SAC. Це зручно, коли дані не можна копіювати в хмару, і коли модель уже побудована в BW чи Datasphere.

**Імпорт (import).** Дані копіюються в модель SAC за розкладом. Так можна підтягнути Excel, SQL-бази, хмарні сервіси. Імпортована модель дає більше можливостей для перетворень і планування, але це ще одна копія даних, за свіжістю якої треба стежити.

Практичне правило: SAP-дані з готовою моделлю в BW чи Datasphere читайте наживо, а для планування й не-SAP джерел використовуйте імпорт або планування на Datasphere (Seamless Planning, де дані плану зберігаються в Datasphere, а SAC лишається інтерфейсом). Що саме підтримує ваш тип з'єднання, перевіряйте в документації SAP: можливості відрізняються залежно від джерела.

## Планування: головна причина обрати SAC

Більшість BI-платформ показують дані. SAC дає їх змінювати: вводити план, розподіляти бюджет вниз по структурі, порівнювати версії, запускати погодження.

<figure class="bc-sac"><svg viewBox="0 0 520 470" role="img" aria-label="Цикл планування в SAP Analytics Cloud: факт, прогноз, версії й сценарії, погодження, затверджений план і знову факт" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes scO{from{offset-distance:0%}to{offset-distance:100%}}.sco{animation:scO 10s linear infinite}@keyframes scF{to{stroke-dashoffset:-30}}.scf{animation:scF 1.4s linear infinite}@keyframes scH0{0%,0%{opacity:0}3%,17%{opacity:1}20%,100%{opacity:0}}.sch0{animation:scH0 10s linear infinite}@keyframes scH1{0%,20%{opacity:0}23%,37%{opacity:1}40%,100%{opacity:0}}.sch1{animation:scH1 10s linear infinite}@keyframes scH2{0%,40%{opacity:0}43%,57%{opacity:1}60%,100%{opacity:0}}.sch2{animation:scH2 10s linear infinite}@keyframes scH3{0%,60%{opacity:0}63%,77%{opacity:1}80%,100%{opacity:0}}.sch3{animation:scH3 10s linear infinite}@keyframes scH4{0%,80%{opacity:0}83%,97%{opacity:1}100%,100%{opacity:0}}.sch4{animation:scH4 10s linear infinite}}.sco{display:none}@media (prefers-reduced-motion:no-preference){.sco{display:inline}}</style><path class="scf" d="M260 52 A184 184 0 1 1 259.99 52" fill="none" stroke="#E2B85C" stroke-opacity=".7" stroke-width="2" stroke-dasharray="10 6"/><rect x="162" y="28" width="196" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch0" x="162" y="28" width="196" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="260" y="58" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Факт з ERP</text><rect x="318" y="155" width="196" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch1" x="318" y="155" width="196" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="416" y="185" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Прогноз</text><rect x="280" y="361" width="176" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch2" x="280" y="361" width="176" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="368" y="391" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Версії, сценарії</text><rect x="64" y="361" width="176" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch3" x="64" y="361" width="176" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="152" y="391" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Погодження</text><rect x="6" y="155" width="196" height="48" rx="6" fill="rgba(226,184,92,0.12)" stroke="#E2B85C" stroke-width="1.6"/><rect class="sch4" x="6" y="155" width="196" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="104" y="185" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">План затверджено</text><circle class="sco" r="8" fill="#D90429" style="offset-path:path('M260 52 A184 184 0 1 1 259.99 52')"/><text x="260" y="258" fill="#F4F6F8" font-size="24" font-weight="700" text-anchor="middle">Бюджет 2027</text><text x="260" y="286" fill="#8A93A1" font-size="16" font-weight="400" text-anchor="middle">умовний приклад</text></svg><figcaption>Умовний приклад. Сила SAC у тому, що план, факт і звіт живуть на одній моделі і не розходяться між файлами.</figcaption></figure>

Як це виглядає на практиці (умовний приклад):

1. Факт попереднього року приходить з ERP у модель планування.
2. Автоматичний прогноз дає стартову версію на наступний рік.
3. Підрозділи вводять свої числа, фінанси збирають сценарії: базовий, оптимістичний, стресовий.
4. Погодження йде в самому SAC, з коментарями до конкретних клітинок.
5. Затверджена версія стає планом, і план-факт у звітах рахується на тій самій моделі.

Якщо зараз бюджет живе в 40 файлах Excel, які збирають поштою, саме тут SAC дає найбільший ефект. Детальніше про те, як фінансові показники зводити в одну логіку, я пишу на сторінці [фінансова аналітика](/financial-analytics/).

## Коли SAC доречний, а коли ні

| Ситуація | SAC | Що краще розглянути |
|---|---|---|
| Компанія на S/4HANA або BW, потрібні звіти й планування | добрий вибір | |
| Головна біль бюджетування в Excel | сильний вибір | |
| Дані вже в Datasphere чи Business Data Cloud | природний вибір | |
| Майже немає SAP, багато різних джерел | слабкий вибір | [Power BI](/glossary/power-bi/), Tableau, Qlik |
| Потрібна глибока самостійна аналітика для багатьох аналітиків | частково | Power BI, Tableau |
| Мала команда і обмежений бюджет | часто задорого | Power BI |

## Ліцензії: що варто знати заздалегідь

Точні ціни SAP публікує на своєму сайті й погоджує в договорі, тому тут лише логіка. Ліцензії SAC розрізняються за ролями: окремо для звітності (BI) і окремо для планування, причому планування ділиться на рівні (від участі у плануванні до повного налаштування моделей). Можливості прогнозів і ШІ залежать від редакції. Перед закупівлею порахуйте ролі: хто лише дивиться, хто вводить план, хто будує моделі. Найчастіша помилка: купити планування «всім», хоча, умовно, вводять дані 20 людей із 300.

## Як впроваджувати SAC: 6 кроків

1. **Почніть з процесу, а не з дашбордів.** Опишіть цикл звітності або бюджетування: хто, що, коли вводить і погоджує.
2. **Вирішіть, де живуть дані.** Живе підключення до BW чи Datasphere, імпорт, або Seamless Planning. Одна модель на предметну область.
3. **Узгодьте показники.** Визначення виручки, маржі, витрат мають бути одні для плану і факту. Інакше план-факт не зійдеться ніколи.
4. **Безпека.** Права з джерела при живому підключенні, ролі й обмеження даних у моделях SAC при імпорті. Принцип той самий, що в статті про [безпеку на рівні рядків](/insights/row-level-security/).
5. **Пілот на одному циклі.** Наприклад, бюджет одного напрямку або місячний звіт керівника.
6. **Звірка і навчання.** Звірте ключові числа з ERP, навчіть тих, хто вводить план, і лише потім розширюйте.

## Типові помилки

- Купити SAC «як Power BI» і не використовувати планування, за яке, по суті, і платять.
- Імпортувати ті самі SAP-дані в кілька моделей замість однієї спільної.
- Різні визначення показників у плані й у факті.
- Живе підключення до транзакційної системи без готової аналітичної моделі, і повільні звіти.
- Ліцензії планування для всіх користувачів.

## Чекліст

- Описаний процес звітності чи бюджетування, який переносимо в SAC.
- Відомо, які джерела SAP і не-SAP, і обрано тип підключення для кожного.
- Одна модель на предметну область, без дублювання.
- Показники плану й факту мають одне визначення.
- Ролі ліцензій пораховані за реальними задачами.
- Безпека перевірена від імені користувача.
- Ключові числа звірені з ERP.

Допоможу оцінити, чи потрібен вам SAC, і спланувати впровадження без зайвих ліцензій: [бізнес-аналітика](/business-intelligence/), [архітектура даних](/data-architecture/).
