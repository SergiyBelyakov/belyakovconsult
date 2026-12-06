---
title: "Як спланувати і побудувати семантичну модель: покроково, зі зразком"
description: "План семантичної моделі до першої таблиці, 10 кроків побудови на прикладі моделі продажів, шар мір, DAX, RLS, режим зберігання, Git і перевірка якості."
date: 2026-12-07
services: [business-intelligence, data-architecture, data-governance]
tags: [семантична модель, Power BI, схема зірка, DAX, таблиця дат, RLS, TMDL, Best Practice Analyzer]
promo:
  hook: "Модель за 7 кроків"
  tag: "Семантична модель покроково"
  cta: "Скільки мір у вашій моделі мають опис?"
---

Найчастіше семантичну модель будують так: підключили таблиці, які були під рукою, накидали зв'язки, написали міри для першого звіту. Через рік у моделі 300 мір, серед них «Маржа», «Маржа 2» і «Маржа нова», а звіт відкривається хвилину.

Проблема не в DAX і не в Power BI. Модель почали будувати без плану. Нижче про те, що спланувати до першої таблиці, як зібрати модель крок за кроком і як перевірити, що вона якісна. Що таке семантична модель і які вони бувають, я розібрав в окремій статті: [семантична модель: які бувають, навіщо і як побудувати](/insights/semantic-model-guide/).

Ось зразок, до якого рухаємося: умовна модель «Продажі», зібрана в тому порядку, в якому її варто будувати.

<figure class="bc-sem"><svg viewBox="0 0 520 1010" role="img" aria-label="Зразкова семантична модель продажів збирається крок за кроком: факти, таблиця дат, виміри зі зв'язками, міри, ієрархії, роль RLS і позначка якості" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sbIn{0%{opacity:0}100%{opacity:1}}@media (prefers-reduced-motion:no-preference){@keyframes sbS0{0%,0.0%{opacity:0;transform:translateY(8px)}2.5%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS0{animation:sbS0 24s ease-out infinite}@keyframes sbC0{0%,0.0%{opacity:0}1.5%,13.3%{opacity:1}14.3%,100%{opacity:0}}.sbC0{animation:sbC0 24s linear infinite}@keyframes sbS1{0%,14.3%{opacity:0;transform:translateY(8px)}16.8%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS1{animation:sbS1 24s ease-out infinite}@keyframes sbC1{0%,14.3%{opacity:0}15.8%,27.6%{opacity:1}28.6%,100%{opacity:0}}.sbC1{animation:sbC1 24s linear infinite}@keyframes sbS2{0%,28.6%{opacity:0;transform:translateY(8px)}31.1%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS2{animation:sbS2 24s ease-out infinite}@keyframes sbC2{0%,28.6%{opacity:0}30.1%,41.9%{opacity:1}42.9%,100%{opacity:0}}.sbC2{animation:sbC2 24s linear infinite}@keyframes sbS3{0%,42.9%{opacity:0;transform:translateY(8px)}45.4%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS3{animation:sbS3 24s ease-out infinite}@keyframes sbC3{0%,42.9%{opacity:0}44.4%,56.1%{opacity:1}57.1%,100%{opacity:0}}.sbC3{animation:sbC3 24s linear infinite}@keyframes sbS4{0%,57.1%{opacity:0;transform:translateY(8px)}59.6%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS4{animation:sbS4 24s ease-out infinite}@keyframes sbC4{0%,57.1%{opacity:0}58.6%,70.4%{opacity:1}71.4%,100%{opacity:0}}.sbC4{animation:sbC4 24s linear infinite}@keyframes sbS5{0%,71.4%{opacity:0;transform:translateY(8px)}73.9%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS5{animation:sbS5 24s ease-out infinite}@keyframes sbC5{0%,71.4%{opacity:0}72.9%,84.7%{opacity:1}85.7%,100%{opacity:0}}.sbC5{animation:sbC5 24s linear infinite}@keyframes sbS6{0%,85.7%{opacity:0;transform:translateY(8px)}88.2%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS6{animation:sbS6 24s ease-out infinite}@keyframes sbC6{0%,85.7%{opacity:0}87.2%,99.0%{opacity:1}100.0%,100%{opacity:0}}.sbC6{animation:sbC6 24s linear infinite}@keyframes sbF{to{stroke-dashoffset:-24}}.sbf{animation:sbF 1.1s linear infinite}.sbFinal{display:none}@keyframes sbG{0%,100%{opacity:.35}50%{opacity:1}}.sbg{animation:sbG 1.6s ease-in-out infinite}}@media (prefers-reduced-motion:reduce){.sbCap{display:none}}.sbC0{opacity:0}.sbC1{opacity:0}.sbC2{opacity:0}.sbC3{opacity:0}.sbC4{opacity:0}.sbC5{opacity:0}.sbC6{opacity:0}@media (prefers-reduced-motion:reduce){.sbC0{opacity:0}.sbC1{opacity:0}.sbC2{opacity:0}.sbC3{opacity:0}.sbC4{opacity:0}.sbC5{opacity:0}.sbC6{opacity:0}}</style><g class="sbS0"><rect x="150" y="290" width="220" height="254" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><text x="164" y="320" fill="#F4F6F8" font-size="22" font-weight="700">Продажі</text><line x1="150" y1="332" x2="370" y2="332" stroke="#E2B85C" stroke-opacity=".5"/><text x="164" y="358" fill="#8A93A1" font-size="18">Дата (ключ)</text><text x="164" y="384" fill="#8A93A1" font-size="18">Товар (ключ)</text><text x="164" y="410" fill="#8A93A1" font-size="18">Клієнт (ключ)</text><text x="164" y="436" fill="#8A93A1" font-size="18">Магазин (ключ)</text><text x="164" y="462" fill="#C9CED6" font-size="18">Кількість</text><text x="164" y="488" fill="#C9CED6" font-size="18">Сума без ПДВ</text><text x="260.0" y="530" fill="#E2B85C" font-size="16" font-weight="600" text-anchor="middle">1 рядок = рядок чека</text></g><g class="sbS1"><rect x="10" y="64" width="205" height="182" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="24" y="94" fill="#F4F6F8" font-size="22" font-weight="700">Дата</text><line x1="10" y1="106" x2="215" y2="106" stroke="#C9CED6" stroke-opacity=".5"/><text x="24" y="132" fill="#C9CED6" font-size="18">Дата</text><text x="24" y="158" fill="#C9CED6" font-size="18">Місяць</text><text x="24" y="184" fill="#C9CED6" font-size="18">Рік</text><rect x="116" y="76" width="91" height="24" rx="4" fill="rgba(226,184,92,0.18)"/><text x="161.5" y="93" fill="#E2B85C" font-size="13" font-weight="600" text-anchor="middle">таблиця дат</text><g><path class="sbf" d="M112 246 L180 290" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="180" cy="290" r="5" fill="#E2B85C"/><text x="100" y="270" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="190" y="284" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g></g><g class="sbS2"><rect x="305" y="64" width="205" height="182" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="319" y="94" fill="#F4F6F8" font-size="22" font-weight="700">Товар</text><line x1="305" y1="106" x2="510" y2="106" stroke="#C9CED6" stroke-opacity=".5"/><text x="319" y="132" fill="#C9CED6" font-size="18">Товар</text><text x="319" y="158" fill="#C9CED6" font-size="18">Категорія</text><text x="319" y="184" fill="#C9CED6" font-size="18">Бренд</text><rect x="10" y="586" width="205" height="154" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="24" y="616" fill="#F4F6F8" font-size="22" font-weight="700">Клієнт</text><line x1="10" y1="628" x2="215" y2="628" stroke="#C9CED6" stroke-opacity=".5"/><text x="24" y="654" fill="#C9CED6" font-size="18">Клієнт</text><text x="24" y="680" fill="#C9CED6" font-size="18">Сегмент</text><rect x="305" y="586" width="205" height="154" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="319" y="616" fill="#F4F6F8" font-size="22" font-weight="700">Магазин</text><line x1="305" y1="628" x2="510" y2="628" stroke="#C9CED6" stroke-opacity=".5"/><text x="319" y="654" fill="#C9CED6" font-size="18">Магазин</text><text x="319" y="680" fill="#C9CED6" font-size="18">Регіон</text><g><path class="sbf" d="M408 246 L340 290" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="340" cy="290" r="5" fill="#E2B85C"/><text x="420" y="270" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="330" y="284" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g><g><path class="sbf" d="M112 586 L180 544" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="180" cy="544" r="5" fill="#E2B85C"/><text x="98" y="574" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="192" y="562" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g><g><path class="sbf" d="M408 586 L340 544" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="340" cy="544" r="5" fill="#E2B85C"/><text x="422" y="574" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="328" y="562" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g></g><g class="sbS3"><rect x="30" y="786" width="460" height="150" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><text x="44" y="816" fill="#F4F6F8" font-size="22" font-weight="700">_Міри</text><line x1="30" y1="828" x2="490" y2="828" stroke="#E2B85C" stroke-opacity=".5"/><path d="M44.0 842 h14 l4 4 h16 v14 h-34 z" fill="none" stroke="#E2B85C" stroke-width="1.6"/><text x="86.0" y="858" fill="#F4F6F8" font-size="18" font-weight="600">Продажі</text><text x="52.0" y="888" fill="#C9CED6" font-size="17">∑ Виручка</text><text x="52.0" y="914" fill="#C9CED6" font-size="17">∑ Кількість</text><path d="M197.33333333333334 842 h14 l4 4 h16 v14 h-34 z" fill="none" stroke="#E2B85C" stroke-width="1.6"/><text x="239.33333333333334" y="858" fill="#F4F6F8" font-size="18" font-weight="600">Маржа</text><text x="205.33333333333334" y="888" fill="#C9CED6" font-size="17">∑ Маржа</text><text x="205.33333333333334" y="914" fill="#C9CED6" font-size="17">∑ Маржа %</text><path d="M350.6666666666667 842 h14 l4 4 h16 v14 h-34 z" fill="none" stroke="#E2B85C" stroke-width="1.6"/><text x="392.6666666666667" y="858" fill="#F4F6F8" font-size="18" font-weight="600">Час</text><text x="358.6666666666667" y="888" fill="#C9CED6" font-size="17">∑ Виручка МР</text><text x="358.6666666666667" y="914" fill="#C9CED6" font-size="17">∑ Δ до МР</text><path class="sbf" d="M260 740 V786" stroke="#E2B85C" stroke-width="2" stroke-dasharray="5 5"/></g><g class="sbS4"><rect x="18" y="204" width="189" height="32" rx="4" fill="rgba(34,211,238,0.12)" stroke="#22D3EE"/><text x="112.5" y="226" fill="#7FE3F2" font-size="15" font-weight="600" text-anchor="middle">Рік › Квартал › Місяць</text><rect x="313" y="204" width="189" height="32" rx="4" fill="rgba(34,211,238,0.12)" stroke="#22D3EE"/><text x="407.5" y="226" fill="#7FE3F2" font-size="15" font-weight="600" text-anchor="middle">Категорія › Товар</text></g><g class="sbS5"><rect x="313" y="698" width="189" height="32" rx="4" fill="rgba(217,4,41,0.18)" stroke="#D90429" stroke-width="1.8"/><rect x="325" y="712" width="12" height="10" rx="2" fill="#D90429"/><path d="M327 712 v-3 a4 4 0 0 1 8 0 v3" fill="none" stroke="#D90429" stroke-width="2"/><text x="345" y="720" fill="#FF8A9B" font-size="15" font-weight="700">Роль «Регіон»</text></g><g class="sbS6"><rect x="160" y="8" width="200" height="44" rx="22" fill="rgba(226,184,92,0.16)" stroke="#E2B85C" stroke-width="2"/><circle class="sbg" cx="186" cy="30" r="11" fill="#E2B85C"/><path d="M180 30 l4 4 l8 -8" stroke="#14161c" stroke-width="2.6" fill="none"/><text x="276" y="37" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Сертифіковано</text></g><circle cx="170" cy="958" r="6" fill="#5A6475"/><circle class="sbS0" cx="170" cy="958" r="6" fill="#E2B85C"/><circle cx="200" cy="958" r="6" fill="#5A6475"/><circle class="sbS1" cx="200" cy="958" r="6" fill="#E2B85C"/><circle cx="230" cy="958" r="6" fill="#5A6475"/><circle class="sbS2" cx="230" cy="958" r="6" fill="#E2B85C"/><circle cx="260" cy="958" r="6" fill="#5A6475"/><circle class="sbS3" cx="260" cy="958" r="6" fill="#E2B85C"/><circle cx="290" cy="958" r="6" fill="#5A6475"/><circle class="sbS4" cx="290" cy="958" r="6" fill="#E2B85C"/><circle cx="320" cy="958" r="6" fill="#5A6475"/><circle class="sbS5" cx="320" cy="958" r="6" fill="#E2B85C"/><circle cx="350" cy="958" r="6" fill="#5A6475"/><circle class="sbS6" cx="350" cy="958" r="6" fill="#E2B85C"/><text class="sbCap sbC0" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">1. Факти на одному зерні</text><text class="sbCap sbC1" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">2. Таблиця дат без пропусків</text><text class="sbCap sbC2" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">3. Виміри і зв'язки 1:*, в один бік</text><text class="sbCap sbC3" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">4. Окрема таблиця мір із папками</text><text class="sbCap sbC4" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">5. Ієрархії для деталізації</text><text class="sbCap sbC5" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">6. Роль RLS: регіон бачить своє</text><text class="sbCap sbC6" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">7. Звірено з джерелом і сертифіковано</text><text class="sbFinal" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Зразкова модель «Продажі»: 7 кроків</text></svg><figcaption>Умовний приклад. Модель збирається в тому порядку, в якому її варто будувати: факти, дата, виміри, міри, ієрархії, безпека, перевірка.</figcaption></figure>

## Спершу план: п'ять документів до першої таблиці

План займає день чи два і заощаджує місяці переробок. Ось що в ньому має бути.

**1. Питання і рішення.** Випишіть від 10 до 20 питань, на які модель має відповідати: «яка маржа за категоріями цього місяця проти минулого року», «які магазини не виконують план». Кожне питання це майбутня міра і набір вимірів.

**2. Словник мір.** Для кожного показника: назва для людей, формула словами, джерело, власник, формат. Якщо двоє керівників по-різному рахують маржу, це видно тут, а не на нараді після запуску.

| Міра | Формула словами | Джерело | Власник | Формат |
|---|---|---|---|---|
| Виручка | сума рядків чека без ПДВ, без повернень | касова система | фінансовий директор | грн, без копійок |
| Маржа % | (виручка мінус собівартість) / виручка | касова система, облік | фінансовий директор | відсоток, 1 знак |
| Середній чек | виручка / кількість чеків | касова система | комерційний директор | грн |

Умовний приклад. Формула словами важливіша за DAX: з неї видно, про що домовилися.

**3. Матриця процесів і вимірів (bus matrix).** Рядки це бізнес-процеси, які стануть таблицями фактів, стовпці це спільні виміри. Позначка означає, що процес аналізують за цим виміром.

| Процес (факт) | Дата | Товар | Клієнт | Магазин | Менеджер |
|---|---|---|---|---|---|
| Продажі | ✓ | ✓ | ✓ | ✓ | ✓ |
| Повернення | ✓ | ✓ | ✓ | ✓ | |
| Залишки | ✓ | ✓ | | ✓ | |
| План продажів | ✓ (місяць) | ✓ (категорія) | | ✓ | ✓ |

Умовний приклад. Матриця одразу показує дві речі. Виміри «Дата», «Товар» і «Магазин» спільні, тому їх будуємо один раз для всіх фактів. План заданий на рівні місяця й категорії, тому з'єднувати його з денними продажами напряму не можна.

**4. Зерно кожної таблиці фактів.** Одним реченням: «один рядок продажів це один рядок чека». Помилка в зерні ламає всі цифри далі, і її найдорожче виправляти.

**5. Нефункціональні вимоги.** Хто дивиться і що кожен має бачити (це майбутні ролі RLS), наскільки свіжі мають бути дані, скільки рядків за кілька років. З цього випливає режим зберігання, про який нижче.

## Будуємо: 10 кроків на прикладі моделі «Продажі»

Приклад умовний, у Power BI. Для Analysis Services Tabular кроки ті самі.

### Крок 1. Джерело: подання в сховищі, а не файли

Беріть дані з таблиць чи подань сховища, де їх уже очищено. У Power Query залиште лише перейменування, типи й фільтри, які рушій може передати в джерело ([згортання запитів](/glossary/query-folding/)). Складні перетворення в моделі звіту швидко стають ще однією версією правди.

### Крок 2. Таблиця фактів на одному зерні

У факті лише ключі вимірів і числа: кількість, сума, собівартість. Текстові описи (назва товару, адреса магазину) живуть у вимірах. Ключі краще цілочисельні: так модель менша і швидша.

### Крок 3. Виміри: один рядок на ключ

Перевірте унікальність ключа в кожному вимірі до того, як створювати зв'язок. Дублікат ключа в довіднику дає або помилку зв'язку, або «багато до багатьох» і подвоєні цифри. Там, де важлива історія (клієнт перейшов до іншого менеджера), потрібен [повільно змінний вимір](/glossary/slowly-changing-dimension/) типу 2.

### Крок 4. Таблиця дат

Окремий вимір з усіма днями без пропусків, від першої до останньої дати фактів, позначений як [таблиця дат](/glossary/date-table/). Стовпці: дата, місяць, номер місяця для сортування, квартал, рік, фінансовий рік, якщо він інший.

Якщо у факті кілька дат (замовлення і відвантаження), зв'язок з таблицею дат активний лише один. Другий неактивний і вмикається в мірі через `USERELATIONSHIP`.

### Крок 5. Зв'язки: один до багатьох, фільтр в один бік

Кожен вимір фільтрує факт, і лише в цьому напрямку. Двобічні фільтри й «багато до багатьох» лише там, де без них ніяк, і з коментарем, чому. Ключі у фактах приховайте: користувачі беруть поля з вимірів.

### Крок 6. Шар мір

Створіть окрему таблицю для мір і розкладіть їх по папках (display folders). Спершу базові міри, потім похідні, які посилаються на базові:

```
Виручка = SUM ( 'Продажі'[Сума без ПДВ] )

Собівартість = SUM ( 'Продажі'[Собівартість] )

Маржа = [Виручка] - [Собівартість]

Маржа % = DIVIDE ( [Маржа], [Виручка] )

Виручка МР =
CALCULATE (
    [Виручка],
    SAMEPERIODLASTYEAR ( 'Дата'[Дата] )
)
```

Правила, які окупаються:

- **Явні міри замість автоматичних сум.** Числові стовпці фактів приховайте, щоб у звіті не з'являлися «Сума Суми без ПДВ».
- **Назви мовою бізнесу**, без технічних префіксів. «Маржа %», а не «m_pct_2».
- **Формат і опис у кожної міри.** Опис бачить і користувач, і ШІ-асистент, який відповідає на запитання за моделлю.
- **Групи обчислень (calculation groups)**, коли однакові варіанти потрібні для багатьох мір: «з початку року», «минулий рік», «зміна до минулого року». Замість 30 майже однакових мір одна група з трьома елементами. У Power BI Desktop їх можна створювати прямо в поданні моделі.

### Крок 7. Ієрархії, сортування, назви

Ієрархії «Рік › Квартал › Місяць» і «Категорія › Товар» дають деталізацію одним кліком. Назву місяця сортуйте за його номером, інакше квітень стане першим. Технічні стовпці приховайте, решту назвіть так, як кажуть у компанії.

### Крок 8. Безпека

Ролі [RLS](/insights/row-level-security/) для рядків (регіональний менеджер бачить свій регіон) і [OLS](/glossary/object-level-security/) для чутливих таблиць чи стовпців. Перевірте кожну роль під тестовим користувачем і звірте: сума за всіма ролями дорівнює загальному підсумку.

### Крок 9. Режим зберігання й оновлення

- **[Import](/glossary/import-mode/)** з [інкрементальним оновленням](/glossary/incremental-refresh/) підходить для більшості моделей: швидко і передбачувано.
- **[DirectQuery](/glossary/directquery/)** там, де потрібна свіжість у хвилинах, ціною швидкості й навантаження на джерело.
- **[Direct Lake](/glossary/direct-lake/)** у Microsoft Fabric читає таблиці Delta з OneLake без окремого імпорту.
- **Агрегати** для дуже великих фактів: частина запитів іде в підсумкову таблицю, деталі в джерело.

### Крок 10. Код, середовища, публікація

Зберігайте модель як проєкт [PBIP з TMDL](/glossary/pbip-tmdl/) у Git: зміни видно рядок за рядком, їх можна переглянути до злиття. У Power BI Desktop є подання TMDL, де модель редагують як текст. Публікуйте через [конвеєр розгортання](/glossary/deployment-pipeline/) з середовищами розробки, тесту і продакшну. Готову перевірену модель позначте як сертифіковану, а звіти будуйте «тонкими», на ній.

## Як перевірити, що модель якісна

**Звірка цифр.** Візьміть від 5 до 10 ключових мір і звірте з джерелом або з підписаною звітністю за кілька періодів. Запишіть результат у таблицю: міра, період, значення в джерелі, у моделі, різниця, пояснення.

**Швидкість.** DAX Studio показує, скільки часу запит провів у рушії сховища і в рушії формул. VertiPaq Analyzer показує, які стовпці займають найбільше місця. Найчастіший винуватець: стовпець з високою [кардинальністю](/glossary/cardinality/), наприклад дата з часом до секунди чи ідентифікатор транзакції, який ніхто не фільтрує.

**Правила.** Best Practice Analyzer у Tabular Editor перевіряє модель на десятки типових проблем: двобічні зв'язки, міри без формату, видимі ключі, плаваючі типи даних. У Microsoft Fabric те саме можна запустити з ноутбука через бібліотеку semantic-link-labs.

**Безпека.** Перегляд від імені кожної ролі і звірка сум за ролями з загальним підсумком.

Ось як виглядає різниця між моделлю, яку будували без плану, і моделлю за кроками вище:

<figure class="bc-sem"><svg viewBox="0 0 520 872" role="img" aria-label="Погана модель зі спагеті двобічних зв'язків проти чистої зірки" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes sgF{to{stroke-dashoffset:-20}}.sgf{animation:sgF .9s linear infinite}@keyframes sgR{to{stroke-dashoffset:20}}.sgr{animation:sgR .9s linear infinite}@keyframes sgP{0%,100%{opacity:.4}50%{opacity:1}}.sgp{animation:sgP 1.4s ease-in-out infinite}}</style><rect x="6" y="6" width="508" height="420" rx="6" fill="rgba(217,4,41,0.05)" stroke="#D90429" stroke-opacity=".5"/><text x="24" y="40" fill="#FF8A9B" font-size="22" font-weight="700">Погано: «спагеті»</text><path class="sgf" d="M80 110 L420 100" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L420 100" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M80 110 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M80 110 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M420 100 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M420 100 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M420 100 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M420 100 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M90 290 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M90 290 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M80 110 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M420 100 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M420 100 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M90 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M90 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M430 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M430 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><rect x="16.0" y="88.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="80" y="116" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Excel</text><rect x="356.0" y="78.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="420" y="106" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Звіт 1</text><rect x="26.0" y="268.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="90" y="296" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Звіт 2</text><rect x="366.0" y="268.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="430" y="296" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Довідник</text><rect x="180.0" y="165.0" width="150" height="70" rx="6" fill="#14161c" stroke="#D90429" stroke-width="2"/><text x="255" y="206" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Все в одному</text><g class="sgp"><circle cx="255" cy="138" r="13" fill="#D90429"/><text x="255" y="144" fill="#fff" font-size="16" font-weight="700" text-anchor="middle">↔</text></g><text x="260" y="356" fill="#FF8A9B" font-size="18" text-anchor="middle">✕ Двобічні зв'язки</text><text x="260" y="382" fill="#FF8A9B" font-size="18" text-anchor="middle">✕ Таблиця на 140 стовпців</text><text x="260" y="408" fill="#FF8A9B" font-size="18" text-anchor="middle">✕ Міри у звітах</text><rect x="6" y="446" width="508" height="420" rx="6" fill="rgba(226,184,92,0.05)" stroke="#E2B85C" stroke-opacity=".6"/><text x="24" y="480" fill="#E2B85C" font-size="22" font-weight="700">Добре: «зірка»</text><path class="sgf" d="M176 558 L185 606" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="185" cy="606" r="5" fill="#E2B85C"/><path class="sgf" d="M344 558 L335 606" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="335" cy="606" r="5" fill="#E2B85C"/><path class="sgf" d="M176 714 L185 666" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="185" cy="666" r="5" fill="#E2B85C"/><path class="sgf" d="M344 714 L335 666" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="335" cy="666" r="5" fill="#E2B85C"/><rect x="44" y="514" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="110" y="542" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Дата</text><rect x="344" y="514" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="410" y="542" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Товар</text><rect x="44" y="714" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="110" y="742" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Клієнт</text><rect x="344" y="714" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="410" y="742" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Магазин</text><rect x="185" y="606" width="150" height="60" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="2"/><text x="260" y="643" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">Продажі</text><text x="260" y="796" fill="#E2B85C" font-size="18" text-anchor="middle">✓ 1:*, фільтр в один бік</text><text x="260" y="822" fill="#E2B85C" font-size="18" text-anchor="middle">✓ Вузькі факти, описові виміри</text><text x="260" y="848" fill="#E2B85C" font-size="18" text-anchor="middle">✓ Міри в моделі з описом</text></svg><figcaption>Умовний приклад. Зліва фільтр може прийти в таблицю кількома шляхами, і цифра залежить від того, яким. Справа шлях один.</figcaption></figure>

## Ознаки поганої моделі

- Міри з назвами «Маржа 2», «Маржа нова», «Маржа (не чіпати)».
- Широка таблиця на сотню стовпців замість фактів і вимірів.
- Двобічні зв'язки «про всяк випадок».
- Логіка у візуалах і фільтрах сторінок, а не в мірах.
- Ключі й технічні стовпці видно користувачам.
- Немає власника і немає опису мір.
- Модель живе лише у файлі на чиємусь ноутбуці.

## Чекліст: модель готова до публікації

- Є словник мір з формулами словами і власниками.
- Зерно кожної таблиці фактів записане одним реченням.
- Схема «зірка», ключі вимірів унікальні.
- Таблиця дат суцільна і позначена.
- Зв'язки один до багатьох, фільтр в один бік; винятки пояснені.
- Міри в окремій таблиці, з папками, форматом і описом; числові стовпці приховані.
- Ролі RLS перевірені, суми за ролями збігаються з підсумком.
- Режим зберігання обраний під вимоги до свіжості й обсягу.
- Модель у Git, розгортання через середовища.
- Ключові міри звірені з джерелом, Best Practice Analyzer без критичних зауважень.

## З чого почати

Якщо модель уже є, запустіть на ній Best Practice Analyzer і VertiPaq Analyzer. За годину буде список того, що виправити першим. Якщо моделі ще немає, почніть зі словника мір: він найдешевший і найбільше економить потім.

Більше про місце моделі в архітектурі: [схема «зірка»](/insights/star-schema/), [OLAP-куби](/insights/olap-cubes/), [варіанти архітектури BI](/insights/bi-architecture-options/). Допоможу спланувати модель чи провести аудит наявної: [бізнес-аналітика](/business-intelligence/), [архітектура даних](/data-architecture/). Терміни є у [словнику](/glossary/).

Скільки мір у вашій моделі мають опис?
