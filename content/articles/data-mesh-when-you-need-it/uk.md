---
title: "Data mesh: що це і коли він справді потрібен"
description: "Data mesh простими словами: чотири принципи, відмінність від сховища, озера і data fabric, передумови і коли data mesh вам не потрібен."
date: 2026-12-11
services: [data-governance, data-architecture, data-strategy]
tags: [data mesh, продукт даних, власник даних, управління даними, data fabric, архітектура даних, сховище даних, озеро даних]
promo:
  hook: "Черга до команди даних?"
  tag: "Data mesh: коли він справді потрібен"
  cta: "Скільки запитів зараз чекає на вашу команду даних?"
---

[Data mesh](/glossary/data-mesh/) це організаційний підхід до даних, у якому відповідальність за дані несуть бізнес-домени, що їх створюють, а не одна центральна команда. Домени публікують дані як продукти на спільній платформі і за спільними правилами. Це не технологія і не продукт, який можна купити.

Зазвичай про data mesh питають після того, як центральна команда даних перетворилася на чергу: десятки запитів, кожен новий звіт чекає тижнями, а дані про продажі знає краще відділ продажів, ніж аналітики. У статті про [6 рівнів архітектури даних](/insights/data-architecture-types/) data mesh стоїть на верхньому рівні. Тут я розбираю його окремо: принципи, передумови, і головне, коли він вам не потрібен.

## Яку проблему розв'язує data mesh

Класична схема: дані з усіх систем збирає одна команда в [сховище](/glossary/data-warehouse/) чи [озеро даних](/glossary/data-lake/), вона ж будує моделі й звіти. Поки доменів мало, це найкращий варіант. Коли доменів десятки, з'являються три симптоми:

- **Черга.** Будь-яка зміна в даних іде через одну команду, яка не встигає.
- **Втрата змісту.** Аналітики центральної команди не знають бізнес-правил кожного домену так, як їх знає сам домен.
- **Розмита відповідальність.** Помилку в даних знаходять у звіті, а виправити її може лише система-джерело, яка про звіт не знає.

<figure class="bc-mesh"><svg viewBox="0 0 520 712" role="img" aria-label="Зверху всі домени чекають на центральну команду даних і черга запитів росте; знизу домени самі публікують продукти даних на спільній платформі за спільними правилами" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes mmF{to{stroke-dashoffset:-24}}.mmf{animation:mmF 1.2s linear infinite}@keyframes mmQ0{0%,0%{opacity:0;transform:translateY(-10px)}6%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq0{animation:mmQ0 7s ease-out infinite}@keyframes mmQ1{0%,12%{opacity:0;transform:translateY(-10px)}18%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq1{animation:mmQ1 7s ease-out infinite}@keyframes mmQ2{0%,24%{opacity:0;transform:translateY(-10px)}30%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq2{animation:mmQ2 7s ease-out infinite}@keyframes mmQ3{0%,36%{opacity:0;transform:translateY(-10px)}42%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq3{animation:mmQ3 7s ease-out infinite}@keyframes mmQ4{0%,48%{opacity:0;transform:translateY(-10px)}54%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq4{animation:mmQ4 7s ease-out infinite}@keyframes mmQ5{0%,60%{opacity:0;transform:translateY(-10px)}66%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq5{animation:mmQ5 7s ease-out infinite}@keyframes mmU{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}.mmu{animation:mmU 2.4s ease-in-out infinite}}</style><rect x="6" y="6" width="508" height="330" rx="6" fill="rgba(217,4,41,0.04)" stroke="#D90429" stroke-opacity=".45"/><text x="24" y="38" fill="#FF8A9B" font-size="21" font-weight="700" text-anchor="start">Одна центральна команда</text><rect x="18" y="60" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="74" y="88" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Продажі</text><path class="mmf" d="M74 104 L260 186" stroke="#C9CED6" stroke-opacity=".6" stroke-width="1.8" stroke-dasharray="5 6" fill="none"/><rect x="142" y="60" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="198" y="88" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Склад</text><path class="mmf" d="M198 104 L260 186" stroke="#C9CED6" stroke-opacity=".6" stroke-width="1.8" stroke-dasharray="5 6" fill="none"/><rect x="266" y="60" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="322" y="88" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Фінанси</text><path class="mmf" d="M322 104 L260 186" stroke="#C9CED6" stroke-opacity=".6" stroke-width="1.8" stroke-dasharray="5 6" fill="none"/><rect x="390" y="60" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="446" y="88" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Кадри</text><path class="mmf" d="M446 104 L260 186" stroke="#C9CED6" stroke-opacity=".6" stroke-width="1.8" stroke-dasharray="5 6" fill="none"/><rect x="170" y="186" width="180" height="56" rx="6" fill="rgba(217,4,41,0.12)" stroke="#D90429" stroke-width="2"/><text x="260" y="220" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Команда даних</text><rect class="mmq0" x="150" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq1" x="188" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq2" x="226" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq3" x="264" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq4" x="302" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq5" x="340" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><text x="260" y="318" fill="#FF8A9B" font-size="16" font-weight="400" text-anchor="middle">черга запитів</text><rect x="6" y="352" width="508" height="352" rx="6" fill="rgba(226,184,92,0.04)" stroke="#E2B85C" stroke-opacity=".55"/><text x="24" y="384" fill="#E2B85C" font-size="21" font-weight="700" text-anchor="start">Data mesh</text><rect x="18" y="404" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="74" y="432" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Продажі</text><g class="mmu" style="animation-delay:0.0s"><rect x="24" y="478" width="100" height="56" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="1.8"/><text x="74" y="512" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="middle">Замовлення</text></g><path class="mmf" d="M74 448 L74 478" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><path class="mmf" d="M74 534 L74 572" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><rect x="142" y="404" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="198" y="432" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Склад</text><g class="mmu" style="animation-delay:0.5s"><rect x="148" y="478" width="100" height="56" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="1.8"/><text x="198" y="512" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="middle">Залишки</text></g><path class="mmf" d="M198 448 L198 478" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><path class="mmf" d="M198 534 L198 572" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><rect x="266" y="404" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="322" y="432" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Фінанси</text><g class="mmu" style="animation-delay:1.0s"><rect x="272" y="478" width="100" height="56" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="1.8"/><text x="322" y="512" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="middle">Платежі</text></g><path class="mmf" d="M322 448 L322 478" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><path class="mmf" d="M322 534 L322 572" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><rect x="390" y="404" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="446" y="432" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Кадри</text><g class="mmu" style="animation-delay:1.5s"><rect x="396" y="478" width="100" height="56" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="1.8"/><text x="446" y="512" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="middle">Штат</text></g><path class="mmf" d="M446 448 L446 478" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><path class="mmf" d="M446 534 L446 572" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><rect x="18" y="572" width="484" height="48" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><text x="260" y="603" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Спільна платформа</text><rect x="18" y="634" width="484" height="52" rx="6" fill="rgba(34,211,238,0.08)" stroke="#22D3EE" stroke-width="1.6"/><text x="260" y="667" fill="#7FE3F2" font-size="16" font-weight="600" text-anchor="middle">Спільні правила: ідентифікатори, якість, доступ</text></svg><figcaption>Умовний приклад. Data mesh прибирає чергу до однієї команди, але лише якщо в доменах є власники даних, а платформа і правила спільні.</figcaption></figure>

## Чотири принципи

Підхід описала Жамак Дегані (Zhamak Dehghani) у 2019 році в [статті на сайті Мартіна Фаулера](https://martinfowler.com/articles/data-mesh-principles.html), а потім у книзі «Data Mesh» (2022). Принципів чотири:

1. **Домени володіють даними.** Хто створює дані, той відповідає за їхню якість і за те, щоб ними могли користуватися інші. Продажі відповідають за дані про замовлення, склад за залишки.
2. **Дані як продукт.** Домен публікує не «вивантаження таблиці», а [продукт даних](/glossary/data-product/): з [власником](/glossary/data-owner/), описом, гарантованою якістю і свіжістю, умовами використання, способом доступу.
3. **Платформа самообслуговування.** Спільна платформа дає доменам усе, щоб публікувати продукти без черги до ІТ: сховище, обчислення, каталог, доступи, моніторинг.
4. **Федеративне обчислюване управління.** Спільні правила (ідентифікатори, класифікація, безпека, якість) задаються разом і перевіряються автоматично на платформі, а не вручну комітетом.

<figure class="bc-mesh"><svg viewBox="0 0 520 452" role="img" aria-label="Чотири принципи data mesh: домени володіють даними, дані як продукт, платформа самообслуговування, федеративне обчислюване управління; без будь-якого з них підхід не працює" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes mpH0{0%,0%{opacity:0}4%,21%{opacity:1}25%,100%{opacity:0}}.mph0{animation:mpH0 8s linear infinite}@keyframes mpH1{0%,25%{opacity:0}29%,46%{opacity:1}50%,100%{opacity:0}}.mph1{animation:mpH1 8s linear infinite}@keyframes mpH2{0%,50%{opacity:0}54%,71%{opacity:1}75%,100%{opacity:0}}.mph2{animation:mpH2 8s linear infinite}@keyframes mpH3{0%,75%{opacity:0}79%,96%{opacity:1}100%,100%{opacity:0}}.mph3{animation:mpH3 8s linear infinite}@keyframes mpL{to{stroke-dashoffset:-24}}.mpl{animation:mpL 1.2s linear infinite}}</style><rect x="10" y="14" width="244" height="170" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="mph0" x="10" y="14" width="244" height="170" rx="6" fill="rgba(217,4,41,0.06)" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><circle cx="40" cy="48" r="17" fill="none" stroke="#E2B85C" stroke-width="2"/><text x="40" y="55" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="middle">1</text><text x="66" y="54" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">Домени володіють</text><text x="66" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">даними</text><text x="28" y="118" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">хто створює дані, той за</text><text x="28" y="140" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">них відповідає</text><rect x="266" y="14" width="244" height="170" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="mph1" x="266" y="14" width="244" height="170" rx="6" fill="rgba(217,4,41,0.06)" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><circle cx="296" cy="48" r="17" fill="none" stroke="#E2B85C" stroke-width="2"/><text x="296" y="55" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="middle">2</text><text x="322" y="54" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">Дані як продукт</text><text x="284" y="118" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">власник, опис, якість,</text><text x="284" y="140" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">умови використання</text><rect x="10" y="204" width="244" height="170" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="mph2" x="10" y="204" width="244" height="170" rx="6" fill="rgba(217,4,41,0.06)" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><circle cx="40" cy="238" r="17" fill="none" stroke="#E2B85C" stroke-width="2"/><text x="40" y="245" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="middle">3</text><text x="66" y="244" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">Платформа</text><text x="66" y="268" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">самообслуговування</text><text x="28" y="308" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">домен публікує без черги</text><text x="28" y="330" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">до ІТ</text><rect x="266" y="204" width="244" height="170" rx="6" fill="rgba(226,184,92,0.08)" stroke="#E2B85C" stroke-width="1.6"/><rect class="mph3" x="266" y="204" width="244" height="170" rx="6" fill="rgba(217,4,41,0.06)" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><circle cx="296" cy="238" r="17" fill="none" stroke="#E2B85C" stroke-width="2"/><text x="296" y="245" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="middle">4</text><text x="322" y="244" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">Федеративне</text><text x="322" y="268" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">управління</text><text x="284" y="308" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">спільні правила,</text><text x="284" y="330" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">перевірки автоматичні</text><path class="mpl" d="M254 99 H266 M254 289 H266 M132 184 V204 M388 184 V204" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 4"/><rect x="10" y="394" width="500" height="50" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="1.6"/><text x="260" y="425" fill="#FF8A9B" font-size="17" font-weight="600" text-anchor="middle">Прибрати один принцип: знову хаос або знову черга</text></svg><figcaption>Принципи описала Жамак Дегані (Zhamak Dehghani). Вони працюють лише разом: кожен закриває слабке місце іншого.</figcaption></figure>

Найчастіше ламається саме четвертий принцип. Без нього кожен домен публікує дані у своєму форматі зі своїми кодами, і замість одного сховища з'являються двадцять несумісних. Про те, як побудувати спільні правила, я пишу на сторінці [управління даними](/data-governance/).

## Data mesh, сховище, озеро і data fabric

| Підхід | Що це | Хто відповідає за дані |
|---|---|---|
| Сховище даних | одна модель для звітності, побудована центрально | центральна команда |
| Озеро даних, lakehouse | одне місце для сирих і підготовлених даних | центральна команда |
| [Data fabric](/glossary/data-fabric/) | шар метаданих і віртуального доступу поверх наявних систем | центральна команда за допомогою автоматизації |
| Data mesh | організаційна модель: домени публікують продукти даних | домени, за спільними правилами |

Ці підходи не виключають одне одного. У data mesh домен може тримати свій продукт у lakehouse, а спільна платформа може бути побудована на Microsoft Fabric, Databricks чи Snowflake. Технологія відповідає на питання «де і як зберігати», data mesh на питання «хто відповідає і як домовляємося».

## Коли data mesh потрібен

Data mesh виправданий, коли одночасно виконуються кілька умов:

- **Багато доменів зі своїми системами і своєю логікою.** Десяток і більше напрямів, кожен з власними джерелами.
- **Центральна команда стала вузьким місцем.** Черга росте, хоча команда працює добре.
- **У доменах є люди, які можуть володіти даними.** Не лише бізнес-власник, а й інженер чи аналітик даних у домені.
- **Є бюджет на спільну платформу і на людей, які її ведуть.**
- **Керівництво готове змінити відповідальність, а не лише архітектуру.**

## Коли data mesh не потрібен

Чесна відповідь для більшості організацій, з якими я працюю: data mesh зараз не потрібен.

- **Одна-дві людини працюють з даними.** Data mesh додасть бюрократії і не дасть швидкості.
- **Немає спільних довідників і ідентифікаторів.** Спершу [управління даними](/glossary/data-governance/) і майстер-дані, інакше продукти доменів не з'єднаються.
- **Проблема в якості даних у джерелі.** Децентралізація її не виправить, а розмаже.
- **Мета «модна архітектура».** Data mesh не вирішує технічних проблем повільних звітів. Їх вирішує модель даних.

Для таких організацій кращий шлях: добре [сховище](/glossary/data-warehouse/) або lakehouse, [семантична модель](/insights/semantic-model-guide/) і чіткі власники даних. Власники даних і є першим кроком до data mesh, якщо він колись знадобиться.

## Як виглядає продукт даних: умовний приклад

Умовний приклад для держсектору. Реєстр отримувачів допомоги веде один підрозділ, виплати інший, звернення громадян третій. Продукт даних «Отримувачі» від першого підрозділу має:

- власника і контакт для питань;
- опис полів і бізнес-правил (хто вважається активним отримувачем);
- гарантію свіжості (оновлення щодня до 07:00) і показники якості (повнота ідентифікатора, частка дублікатів);
- єдиний ідентифікатор особи, домовлений для всіх доменів;
- спосіб доступу: таблиця на платформі, права за ролями, журнал використання.

Тоді підрозділ виплат будує свій продукт, з'єднуючи власні дані з продуктом «Отримувачі» за спільним ідентифікатором, а не просить центральну команду «зробити вивантаження». Для бізнесу логіка та сама: продукти «Замовлення», «Залишки», «Платежі» від різних відділів.

## Як почати, якщо data mesh справді на часі

1. **Оберіть 2-3 домени-піонери** з найбільшою чергою запитів і готовими людьми.
2. **Домовтеся про спільні правила** до першого продукту: ідентифікатори, класифікація, мінімальний паспорт продукту.
3. **Зробіть мінімальну платформу:** сховище, каталог, доступи, перевірки якості. Не все одразу.
4. **Опублікуйте перші продукти** і виміряйте: скільки часу пішло, хто ними користується.
5. **Автоматизуйте правила** на платформі: перевірки схеми, якості, класифікації перед публікацією.
6. **Розширюйте домен за доменом,** а центральна команда поступово стає командою платформи.

## Типові помилки

- Перейменувати центральну команду на «платформу» і нічого не змінити у відповідальності.
- Віддати дані доменам без спільних ідентифікаторів і правил.
- Вважати продуктом даних будь-яку таблицю без власника й опису.
- Купити «data mesh» як продукт у вендора.
- Почати з усіх доменів одразу.

## Чекліст готовності

- Центральна команда справді вузьке місце, і це видно за чергою запитів.
- Є щонайменше 2-3 домени з людьми, готовими володіти даними.
- Є спільні ідентифікатори і довідники, або план їх створити.
- Є бюджет на спільну платформу.
- Керівництво підтримує зміну відповідальності.
- Визначено мінімальний паспорт продукту даних.

Допоможу оцінити, чи на часі вам data mesh, і побудувати управління даними, з якого він починається: [управління даними](/data-governance/), [архітектура даних](/data-architecture/), [стратегія даних](/data-strategy/).
