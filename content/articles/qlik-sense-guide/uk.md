---
title: "Qlik Sense: що це, асоціативна модель і коли його обирати"
description: "Що таке Qlik Sense і Qlik Cloud: асоціативна модель (зелене, біле, сіре), скрипт завантаження і QVD, модель даних і коли обирати Qlik."
date: 2026-12-12
services: [business-intelligence, data-architecture]
tags: [Qlik, Qlik Sense, Qlik Cloud, асоціативна модель, QVD, скрипт завантаження, BI, вибір BI-платформи]
promo:
  hook: "Що показує сірий колір?"
  tag: "Qlik Sense: що це і коли обирати"
  cta: "Чи бачите ви в дашборді те, чого в даних немає?"
---

Qlik Sense це BI-платформа, у якій вибір будь-якого значення одразу показує, що з ним пов'язано в даних, а що ні. Інші інструменти фільтрують і ховають зайве. Qlik фільтрує і показує зайве сірим, і часто саме сіре відповідає на питання.

Типова ситуація: керівник обирає регіон і бачить продажі. А питання було інше: які товари цей регіон не продавав зовсім. У звичайному дашборді такі товари просто зникають. У [Qlik](/glossary/qlik/) вони лишаються в списку темно-сірими. Нижче про те, як це працює, з чого складається Qlik у 2026 році, як зібрати застосунок без сюрпризів і коли Qlik кращий вибір, ніж [Power BI](/glossary/power-bi/) чи [Tableau](/glossary/tableau/).

## Що таке Qlik сьогодні

Qlik це компанія і сімейство продуктів. Найчастіше під «Qlik» мають на увазі аналітику:

| Продукт | Для чого |
|---|---|
| Qlik Cloud Analytics | хмарна аналітика: застосунки, дашборди, звіти, ШІ-помічник |
| Qlik Sense Enterprise on Windows | той самий Qlik Sense на власних серверах |
| QlikView | старший продукт: ще має підтримувані версії, але новий розвиток іде в Qlik Sense і Qlik Cloud |
| Qlik Talend Cloud | інтеграція і якість даних: Qlik купив Talend у 2023 році |

Якщо у вас QlikView, це не аварія, але план переходу варто мати: дати завершення підтримки для кожної версії Qlik публікує заздалегідь.

## Асоціативна модель: зелене, біле, сіре

Серце Qlik це асоціативний рушій. Він тримає дані в пам'яті і знає всі зв'язки між значеннями. Коли ви обираєте значення, кожен список на аркуші показує один з чотирьох станів:

- **зелене**: обране значення;
- **біле**: можливе, тобто пов'язане з вибором;
- **світло-сіре**: альтернативне, в цьому ж полі, його можна обрати замість поточного;
- **темно-сіре**: виключене, у поточному виборі для нього немає жодного запису.

<figure class="bc-qlik"><svg viewBox="0 0 520 456" role="img" aria-label="Асоціативна модель Qlik: користувач обирає регіон Південь, і всі списки одразу показують зелене обране, біле можливе, світло-сіре альтернативне і темно-сіре виключене" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes qa{0%,22%{opacity:0}30%,92%{opacity:1}100%{opacity:0}}.qa{animation:qa 7s ease-in-out infinite}@keyframes qc{0%,12%{opacity:0;transform:scale(.4)}20%{opacity:1;transform:scale(1)}30%,100%{opacity:0;transform:scale(1.8)}}.qc{transform-box:fill-box;transform-origin:center;animation:qc 7s ease-out infinite}}</style><text x="14" y="30" fill="#8A93A1" font-size="19" font-weight="600" text-anchor="start">Регіон</text><rect x="10" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Північ</text><g class="qa"><rect x="10" y="46" width="160" height="44" rx="5" fill="#B9BFC8"/><text x="24" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Північ</text></g><rect x="10" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Центр</text><g class="qa"><rect x="10" y="98" width="160" height="44" rx="5" fill="#B9BFC8"/><text x="24" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Центр</text></g><rect x="10" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Південь</text><g class="qa"><rect x="10" y="150" width="160" height="44" rx="5" fill="#3FB950"/><text x="24" y="178" fill="#06130A" font-size="18" font-weight="600" text-anchor="start">Південь</text><path d="M140 172 l6 6 l12 -12" stroke="#06130A" stroke-width="3" fill="none"/></g><rect x="10" y="202" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="230" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Захід</text><g class="qa"><rect x="10" y="202" width="160" height="44" rx="5" fill="#B9BFC8"/><text x="24" y="230" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Захід</text></g><text x="184" y="30" fill="#8A93A1" font-size="19" font-weight="600" text-anchor="start">Товар</text><rect x="180" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Ноутбуки</text><g class="qa"><rect x="180" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Ноутбуки</text></g><rect x="180" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Телефони</text><g class="qa"><rect x="180" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Телефони</text></g><rect x="180" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Планшети</text><g class="qa"><rect x="180" y="150" width="160" height="44" rx="5" fill="#5A6270"/><text x="194" y="178" fill="#C9CED6" font-size="18" font-weight="500" text-anchor="start">Планшети</text></g><rect x="180" y="202" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="230" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Аксесуари</text><g class="qa"><rect x="180" y="202" width="160" height="44" rx="5" fill="#5A6270"/><text x="194" y="230" fill="#C9CED6" font-size="18" font-weight="500" text-anchor="start">Аксесуари</text></g><text x="354" y="30" fill="#8A93A1" font-size="19" font-weight="600" text-anchor="start">Рік</text><rect x="350" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2024</text><g class="qa"><rect x="350" y="46" width="160" height="44" rx="5" fill="#5A6270"/><text x="364" y="74" fill="#C9CED6" font-size="18" font-weight="500" text-anchor="start">2024</text></g><rect x="350" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2025</text><g class="qa"><rect x="350" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2025</text></g><rect x="350" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2026</text><g class="qa"><rect x="350" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2026</text></g><circle class="qc" cx="106" cy="172.0" r="15" fill="none" stroke="#D90429" stroke-width="3"/><rect x="10" y="270" width="22" height="22" rx="4" fill="#3FB950" stroke="#2A3038"/><text x="42" y="287" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Обрано</text><rect x="265" y="270" width="22" height="22" rx="4" fill="#F4F6F8" stroke="#2A3038"/><text x="297" y="287" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Можливо</text><rect x="10" y="304" width="22" height="22" rx="4" fill="#B9BFC8" stroke="#2A3038"/><text x="42" y="321" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Альтернатива</text><rect x="265" y="304" width="22" height="22" rx="4" fill="#5A6270" stroke="#2A3038"/><text x="297" y="321" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Виключено</text><rect x="10" y="350" width="500" height="96" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-opacity=".55"/><text x="26" y="380" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="start">Темно-сірі значення теж відповідь:</text><text x="26" y="408" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">Південь не продавав планшети й аксесуари</text><text x="26" y="432" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">і не мав продажів у 2024 році.</text></svg><figcaption>Умовний приклад. Один клік по регіону, і кожен список показує чотири стани: що обрано, що з ним пов'язано, що можна обрати замість і чого в цьому виборі немає зовсім.</figcaption></figure>

Для аналітика це спосіб знаходити прогалини: клієнти без замовлень, товари без продажів у регіоні, рахунки без договору. У звичайному фільтрі цього не видно, бо порожнє просто зникає.

## Скрипт завантаження і QVD

У Qlik дані потрапляють у застосунок через **скрипт завантаження**. Це послідовність команд: підключитися, вибрати, перейменувати, з'єднати, зберегти. Скрипт може бути простим, а може виконувати роботу цілого ETL.

Важливу роль грає формат **QVD**: власний файл Qlik, з якого таблиці читаються дуже швидко. Добра практика тримати кілька шарів:

1. скрипт вивантажує сирі дані з джерел у QVD як є;
2. другий скрипт очищає їх: ключі, типи, довідники, історія змін;
3. застосунок бере вже готові таблиці і будує модель.

<figure class="bc-qlik"><svg viewBox="0 0 520 636" role="img" aria-label="Шлях даних у Qlik: джерела, скрипт завантаження, шар QVD із сирими даними, шар QVD з очищеними даними, модель застосунку у вигляді зірки і аркуші" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes qf{to{stroke-dashoffset:-22}}.qf{animation:qf 1s linear infinite}@keyframes qp{0%,100%{opacity:.35}50%{opacity:1}}.qp{animation:qp 2.4s ease-in-out infinite}}</style><rect x="96" y="20" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="53" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">Джерела</text><text x="116" y="80" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">ERP, CRM, Excel, сховище</text><path class="qf" d="M303 100 V130" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="115.0" r="5" fill="#E2B85C" style="animation-delay:0.0s"/><rect x="96" y="132" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="165" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">QVD: сирі дані</text><text x="116" y="192" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">скрипт 1 вивантажує як є</text><path class="qf" d="M303 212 V242" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="227.0" r="5" fill="#E2B85C" style="animation-delay:0.4s"/><rect x="96" y="244" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="277" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">QVD: очищені</text><text x="116" y="304" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">скрипт 2: ключі, типи, довідники</text><path class="qf" d="M303 324 V354" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="339.0" r="5" fill="#E2B85C" style="animation-delay:0.8s"/><rect x="96" y="356" width="414" height="78" rx="6" fill="rgba(217,4,41,0.10)" stroke="#D90429" stroke-opacity="1" stroke-width="2"/><text x="116" y="389" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">Модель застосунку</text><text x="116" y="416" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">зірка, один ключ на зв'язок</text><path class="qf" d="M303 436 V466" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="451.0" r="5" fill="#E2B85C" style="animation-delay:1.2s"/><rect x="96" y="468" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="501" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">Аркуші</text><text x="116" y="528" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">графіки й асоціативний вибір</text><path d="M78 132 H66 V434 H78" stroke="#8A93A1" stroke-width="2" fill="none"/><text x="50" y="283.0" fill="#8A93A1" font-size="16" font-weight="600" text-anchor="middle" transform="rotate(-90 50 283.0)">скрипт завантаження</text><rect x="10" y="570" width="242" height="56" rx="6" fill="rgba(217,4,41,0.10)" stroke="#D90429" stroke-opacity=".7"/><path d="M24 588 l20 20 M44 588 l-20 20" stroke="#D90429" stroke-width="3"/><text x="54" y="604" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="start">Синтетичні ключі $Syn</text><rect x="268" y="570" width="242" height="56" rx="6" fill="rgba(63,185,80,0.10)" stroke="#3FB950" stroke-opacity=".7"/><path d="M282 598 l8 8 l16 -16" stroke="#3FB950" stroke-width="3" fill="none"/><text x="314" y="595" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="start">Перевірка в</text><text x="314" y="615" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="start">переглядачі моделі</text></svg><figcaption>Схема типового застосунку Qlik. Скрипт завантаження збирає дані в шари QVD, а застосунок бере вже очищені таблиці. Синтетичні ключі в переглядачі моделі даних означають, що зв'язки варто перебудувати.</figcaption></figure>

Так кожен застосунок не ходить в облікову систему окремо, а оновлення можна робити інкрементно: дочитувати лише нові записи.

## Модель даних: зірка і жодних синтетичних ключів

Qlik сам зв'язує таблиці за полями з **однаковою назвою**. Це зручно і небезпечно водночас. Якщо дві таблиці мають два спільні поля, Qlik створює синтетичний ключ ($Syn). Якщо зв'язки утворюють коло, з'являється циклічне посилання, і Qlik розриває його сам, не завжди там, де вам потрібно.

Правила, які рятують:

- модель у вигляді [зірки](/glossary/star-schema/): таблиця фактів і довідники навколо, як і в інших BI-платформах;
- одне спільне поле на зв'язок, решту полів перейменувати;
- кілька таблиць фактів об'єднати в одну або зв'язати через таблицю зв'язків (link table);
- після кожного завантаження дивитися в переглядач моделі даних: синтетичних ключів і кіл бути не повинно.

Детальніше про схему і чому вона працює: [схема «зірка»](/insights/star-schema/).

## Обчислення: основні елементи і аналіз множин

**Основні елементи (master items).** Виміри й міри, які зберігаються в бібліотеці застосунку з назвою, описом і форматом. Автори аркушів беруть їх звідти, а не пишуть формулу маржі щоразу наново. Це той самий принцип, що й у [семантичній моделі](/insights/semantic-model-step-by-step/): одне визначення показника.

**Аналіз множин (set analysis).** Спосіб порахувати показник для іншого набору даних, ніж поточний вибір. Наприклад, продажі минулого року поруч із поточним:

`Sum({<Рік = {2025}>} Сума)`

Формула ігнорує вибраний рік і бере 2025. Множини потужні, але їх легко зробити нечитабельними. Зберігайте їх в основних елементах з поясненням.

## Як зібрати застосунок, якому довіряють

1. **Питання й користувачі.** Запишіть 3-5 питань, на які відповідає застосунок, і хто ним користуватиметься.
2. **Шари QVD.** Сирі дані, очищені дані, застосунок. Жодного прямого запиту з аркушів до облікової системи.
3. **Модель у вигляді зірки.** Один ключ на зв'язок, без синтетичних ключів і кіл.
4. **Основні елементи.** Усі показники в бібліотеці з описом. Формули на аркушах лише як виняток.
5. **Безпека в скрипті.** Section Access обмежує доступ до рядків і полів для кожного користувача. Логіка та сама, що й у статті про [безпеку на рівні рядків](/insights/row-level-security/). Перевіряйте її під обліковим записом з обмеженим доступом: помилка в Section Access може закрити застосунок навіть для автора.
6. **Оновлення.** Розклад оновлення під потребу бізнесу, інкрементне завантаження великих таблиць.
7. **Звірка.** 3-5 ключових чисел з підписаною звітністю чи джерелом перед публікацією.

## Коли обирати Qlik

Qlik варто розглядати, якщо:

- користувачам важливо досліджувати дані вільно, а не лише дивитися готові звіти;
- потрібно бачити не лише «що є», а й «чого немає»;
- багато підготовки даних і так робиться скриптами, і команда їх знає;
- у компанії вже є Qlik і люди з досвідом.

Power BI зазвичай простіший вибір, якщо компанія живе в Microsoft 365, потрібна одна семантична модель для багатьох звітів і важлива ціна ліцензій на велику кількість користувачів. Tableau сильніший у тонкій візуалізації. Порівняння за десятьма критеріями в статті [яку BI-платформу обрати](/insights/which-bi-platform-to-choose/).

## Типові помилки

- Модель з синтетичними ключами, яку «і так видно, що працює».
- Кожен застосунок напряму читає облікову систему замість шару QVD.
- Формули маржі на кожному аркуші замість основних елементів.
- Довгі вирази з аналізом множин без пояснень, які розуміє лише автор.
- Section Access без перевірки від імені користувача.
- Дашборд як у будь-якому іншому інструменті, без списків і вибору: асоціативна модель лишається невикористаною.

## Чекліст

- Записані питання і користувачі застосунку.
- Дані йдуть через шари QVD, великі таблиці оновлюються інкрементно.
- Модель у вигляді зірки, без синтетичних ключів і циклічних посилань.
- Показники в основних елементах з назвою, описом і форматом.
- Аналіз множин пояснений і збережений в основних елементах.
- Section Access перевірений під користувачем з обмеженим доступом.
- Ключові числа звірені з джерелом.

## З чого почати

Якщо Qlik у вас уже є, відкрийте переглядач моделі даних головного застосунку. Синтетичні ключі чи циклічні посилання там найшвидше пояснюють, звідки беруться «дивні» суми.

Допоможу навести лад у застосунках Qlik або обрати платформу: [бізнес-аналітика](/business-intelligence/), [архітектура даних](/data-architecture/).

Чи бачите ви у своєму дашборді те, чого в даних немає?
