---
title: "Снепшот даних: що це, навіщо і як його робити"
description: "Що таке снепшот даних, які бувають знімки, де вони потрібні і як їх робити: SQL, dbt snapshots, time travel у Snowflake і Delta Lake, зберігання і типові помилки."
date: 2026-12-28
services: [data-architecture, business-intelligence, data-quality]
tags: [снепшот даних, знімок даних, сховище даних, SCD2, dbt, архітектура даних, звітність]
promo:
  hook: "Чому цифра за березень змінилася?"
  tag: "Снепшот даних: що це і як робити"
  cta: "Чи зможете ви відтворити цифру з минулої наради до копійки?"
---

На нараді 3 квітня фінансовий директор бачить виручку за березень 12,4 млн грн. У травні той самий звіт показує 11,8 млн. Ніхто не помилився: за цей час оформили повернення, провели запізнілі накладні й виправили кілька документів заднім числом. Але питання «яка ж цифра правильна і на що ми спиралися, коли ухвалювали рішення» лишається без відповіді. Відповідь на нього дає снепшот даних.

## Що таке снепшот даних

**[Снепшот](/glossary/data-snapshot/)** (знімок даних, зріз) це збережена копія стану даних на певний момент, яка після збереження більше не змінюється. У кожного снепшота є дата зрізу: «залишки на 31.03 23:59», «статус клієнтів на кінець кварталу».

Ключова причина, навіщо він потрібен: більшість робочих систем зберігає лише поточний стан. CRM знає, в якому статусі клієнт зараз, але не пам’ятає, в якому він був місяць тому. Облікова система знає залишок на складі зараз, а не на минулу п’ятницю. Якщо цей стан щодня не зберегти, він зникає назавжди.

<figure class="bc-snap"><svg viewBox="0 0 600 300" role="img" aria-label="Залишки товарів у джерелі змінюються щодня, а щоночі їхній стан копіюється в окремий стовпчик зі своєю датою, який більше не змінюється." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sav0{0%,27%{opacity:1}30%,100%{opacity:0}}@keyframes sav1{0%,27%{opacity:0}30%,57%{opacity:1}60%,100%{opacity:0}}@keyframes sav2{0%,57%{opacity:0}60%,96%{opacity:1}100%{opacity:0}}@keyframes saf{0%,100%{opacity:0}2%{opacity:.4}10%{opacity:0}}@keyframes sac0{0%,23%{opacity:0;transform:translateX(-24px)}28%,96%{opacity:1;transform:none}100%{opacity:0}}@keyframes sac1{0%,53%{opacity:0;transform:translateX(-24px)}58%,96%{opacity:1;transform:none}100%{opacity:0}}@keyframes sac2{0%,83%{opacity:0;transform:translateX(-24px)}88%,96%{opacity:1;transform:none}100%{opacity:0}}@keyframes sap{0%,100%{transform:translateX(0);opacity:0}5%{opacity:1}60%{opacity:1}75%{transform:translateX(56px);opacity:0}}@media (prefers-reduced-motion:no-preference){.sav0{animation:sav0 10s linear infinite}.sav1{animation:sav1 10s linear infinite}.sav2{animation:sav2 10s linear infinite}.saf0,.saf1,.saf2{animation:saf 10s linear infinite}.saf0{animation-delay:2.2s}.saf1{animation-delay:5.2s}.saf2{animation-delay:8.2s}.sac0{animation:sac0 10s ease-out infinite}.sac1{animation:sac1 10s ease-out infinite}.sac2{animation:sac2 10s ease-out infinite}.sap{animation:sap 3.333s ease-in-out infinite}}.sav0,.sav1{opacity:0}.saf0,.saf1,.saf2,.sap{opacity:0}</style><text x="20" y="34" fill="#FF8A9B" font-size="14.5" font-weight="600">Джерело: стан зараз</text><text x="330" y="34" fill="#FF8A9B" font-size="14.5" font-weight="600">Снепшоти: стан на кінець дня</text><rect x="20" y="48" width="230" height="226" rx="8" fill="rgba(255,255,255,0.04)" stroke="#C9CED6" stroke-width="1.4"/><rect class="saf0" x="20" y="48" width="230" height="226" rx="8" fill="#F4F6F8"/><rect class="saf1" x="20" y="48" width="230" height="226" rx="8" fill="#F4F6F8"/><rect class="saf2" x="20" y="48" width="230" height="226" rx="8" fill="#F4F6F8"/><text x="40" y="110" fill="#F4F6F8" font-size="17" font-weight="600">Кава</text><text class="sav0" x="226" y="110" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">120</text><text class="sav1" x="226" y="110" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">96</text><text class="sav2" x="226" y="110" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">140</text><line x1="34" y1="135" x2="236" y2="135" stroke="rgba(201,206,214,0.16)"/><text x="40" y="168" fill="#F4F6F8" font-size="17" font-weight="600">Чай</text><text class="sav0" x="226" y="168" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">45</text><text class="sav1" x="226" y="168" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">45</text><text class="sav2" x="226" y="168" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">12</text><line x1="34" y1="193" x2="236" y2="193" stroke="rgba(201,206,214,0.16)"/><text x="40" y="226" fill="#F4F6F8" font-size="17" font-weight="600">Цукор</text><text class="sav0" x="226" y="226" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">8</text><text class="sav1" x="226" y="226" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">30</text><text class="sav2" x="226" y="226" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">30</text><line x1="256" y1="161" x2="318" y2="161" stroke="#8A93A1" stroke-width="1.5" stroke-dasharray="3 4"/><path d="M311 156 L318 161 L311 166" fill="none" stroke="#8A93A1" stroke-width="1.5"/><text x="287" y="150" fill="#C9CED6" font-size="12.5" text-anchor="middle">щоночі</text><circle class="sap" cx="262" cy="161" r="5" fill="#D90429"/><g class="sac0"><rect x="330" y="48" width="80" height="226" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><rect x="330" y="48" width="80" height="30" rx="8" fill="rgba(255,255,255,0.07)"/><text x="370" y="68" fill="#F4F6F8" font-size="13" font-weight="700" text-anchor="middle">29.03</text><text x="370" y="110" fill="#C9CED6" font-size="18" text-anchor="middle">120</text><text x="370" y="168" fill="#C9CED6" font-size="18" text-anchor="middle">45</text><text x="370" y="226" fill="#C9CED6" font-size="18" text-anchor="middle">8</text></g><g class="sac1"><rect x="420" y="48" width="80" height="226" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><rect x="420" y="48" width="80" height="30" rx="8" fill="rgba(255,255,255,0.07)"/><text x="460" y="68" fill="#F4F6F8" font-size="13" font-weight="700" text-anchor="middle">30.03</text><text x="460" y="110" fill="#C9CED6" font-size="18" text-anchor="middle">96</text><text x="460" y="168" fill="#C9CED6" font-size="18" text-anchor="middle">45</text><text x="460" y="226" fill="#C9CED6" font-size="18" text-anchor="middle">30</text></g><g class="sac2"><rect x="510" y="48" width="80" height="226" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><rect x="510" y="48" width="80" height="30" rx="8" fill="rgba(217,4,41,0.22)"/><text x="550" y="68" fill="#F4F6F8" font-size="13" font-weight="700" text-anchor="middle">31.03</text><text x="550" y="110" fill="#C9CED6" font-size="18" text-anchor="middle">140</text><text x="550" y="168" fill="#C9CED6" font-size="18" text-anchor="middle">12</text><text x="550" y="226" fill="#C9CED6" font-size="18" text-anchor="middle">30</text></g></svg><figcaption>Джерело пам’ятає лише поточний стан. Снепшот щоночі зберігає його копію з датою, і вчорашній стан уже не зникне.</figcaption></figure>

Варто відрізняти аналітичний снепшот від двох схожих речей:

- **Снепшот бази чи диска** в адмініструванні це резервна копія для відновлення після збою. Він зберігає все, але не призначений для звітів і зазвичай живе кілька днів.
- **Журнал подій** (продажі, платежі, переміщення) вже має дату кожного запису, тож історію можна відновити сумуванням. Снепшот потрібен саме для станів: залишків, статусів, балансів, атрибутів, які перезаписуються на місці.

## Навіщо снепшоти

<figure class="bc-snap"><svg viewBox="0 0 600 316" role="img" aria-label="Виручка за березень у живому розрахунку змінюється з кожним новим звітом через повернення й виправлення, а в снепшоті на 31 березня лишається тією самою." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sbh{0%,28%{transform:scaleY(1)}36%,61%{transform:scaleY(0.917)}69%,94%{transform:scaleY(0.827)}100%{transform:scaleY(1)}}@keyframes sbt0{0%,28%{opacity:1}33%,95%{opacity:0}100%{opacity:1}}@keyframes sbt1{0%,30%{opacity:0}36%,61%{opacity:1}66%,100%{opacity:0}}@keyframes sbt2{0%,63%{opacity:0}69%,94%{opacity:1}99%,100%{opacity:0}}@keyframes sbg{0%,28%{opacity:0}34%{opacity:.9}50%{opacity:0}64%{opacity:0}69%{opacity:.9}85%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.sb-bar{transform-box:fill-box;transform-origin:bottom;animation:sbh 9s ease-in-out infinite}.sbt0{animation:sbt0 9s linear infinite}.sbt1{animation:sbt1 9s linear infinite}.sbt2{animation:sbt2 9s linear infinite}.sbg{animation:sbg 9s linear infinite}}.sbt1,.sbt2,.sbg{opacity:0}</style><text x="300" y="24" fill="#C9CED6" font-size="14" text-anchor="middle">Виручка за березень, млн грн</text><text x="160" y="284" fill="#F4F6F8" font-size="15" font-weight="700" text-anchor="middle">Живий розрахунок</text><text x="440" y="284" fill="#F4F6F8" font-size="15" font-weight="700" text-anchor="middle">Снепшот на 31.03</text><line x1="40" y1="250" x2="560" y2="250" stroke="#8A93A1" stroke-width="1.3"/><rect class="sb-bar" x="110" y="94" width="100" height="156" rx="4" fill="rgba(201,206,214,0.55)" stroke="#C9CED6" stroke-width="1.2"/><rect class="sbg" x="104" y="88" width="112" height="162" rx="6" fill="none" stroke="#FF8A9B" stroke-width="2" stroke-dasharray="4 4"/><g class="sbt0"><text x="160" y="80" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">12,4</text><text x="160" y="304" fill="#C9CED6" font-size="13" text-anchor="middle">звіт від 01.04</text></g><g class="sbt1"><text x="160" y="93" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">12,1</text><text x="160" y="304" fill="#C9CED6" font-size="13" text-anchor="middle">звіт від 15.04</text></g><g class="sbt2"><text x="160" y="107" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">11,8</text><text x="160" y="304" fill="#C9CED6" font-size="13" text-anchor="middle">звіт від 02.05</text></g><rect x="390" y="94" width="100" height="156" rx="4" fill="rgba(217,4,41,0.6)" stroke="#D90429" stroke-width="1.4"/><text x="440" y="80" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">12,4</text><g transform="translate(440 32)"><rect x="-8" y="-4" width="16" height="12" rx="2" fill="#FF8A9B"/><path d="M-5 -4 V-8 A5 5 0 0 1 5 -8 V-4" fill="none" stroke="#FF8A9B" stroke-width="2"/></g><text x="440" y="58" fill="#FF8A9B" font-size="12.5" text-anchor="middle">заморожено</text></svg><figcaption>Повернення, запізнілі накладні й виправлення заднім числом змінюють минулий місяць. Снепшот фіксує цифру, яку бачили на нараді.</figcaption></figure>

- **Відтворюваність звітності.** Цифра, яку показали правлінню, донору чи регулятору, має відтворюватися через рік. Закритий місяць фіксується снепшотом, а виправлення потрапляють у наступний період або окремим коригуванням.
- **Історія станів.** Залишки на кінець кожного дня, дебіторська заборгованість на кінець місяця, кількість активних клієнтів на початок тижня. Без знімків таких рядів просто немає.
- **Аналіз змін.** Порівняння двох знімків показує, хто перейшов із «активних» у «відтік», які товари зникли з асортименту, чий ліміт змінили.
- **Аудит і розслідування.** Що бачила система в день, коли ухвалили рішення. Це важливо для фінансів, закупівель, гуманітарних програм і будь-де, де потім перевіряють.
- **Навчання моделей.** Модель прогнозу відтоку треба вчити на тому, що було відомо на момент прогнозу, а не на сьогоднішніх даних. Інакше в навчання потрапляє майбутнє, і модель здається точнішою, ніж є.

## Які бувають снепшоти

| Тип | Що зберігає | Приклад | Коли обирати |
|---|---|---|---|
| Повний періодичний | копію всієї таблиці на кожну дату | залишки всіх товарів щоночі | таблиця невелика, потрібна проста логіка запитів |
| Періодичний факт | агрегат на кінець періоду | баланс рахунку на кінець місяця | потрібні підсумки, а не кожен рядок |
| Накопичувальний | один рядок на процес, дати етапів заповнюються | замовлення: створено, оплачено, відвантажено, доставлено | процес з відомими етапами, важлива тривалість |
| Лише зміни (SCD2) | нову версію рядка, коли щось змінилося | клієнт змінив сегмент чи менеджера | велика таблиця, змінюється мала частка рядків |
| Time travel сховища | попередні версії таблиці на кілька днів | `AT` у Snowflake, `TIMESTAMP AS OF` у Delta Lake | швидко відкотити помилку чи подивитися вчорашній стан |

Накопичувальний знімок поводиться інакше, ніж інші: рядок не додається щодня, а оновлюється, коли процес проходить етап.

<figure class="bc-snap"><svg viewBox="0 0 600 220" role="img" aria-label="Накопичувальний снепшот: один рядок замовлення, у якому з часом заповнюються дати етапів, а наприкінці рахується тривалість." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes scc0{0%,6%{opacity:0}10%,94%{opacity:1}100%{opacity:0}}@keyframes sch0{0%,6%{opacity:0}9%{opacity:1}18%,100%{opacity:0}}@keyframes scc1{0%,21%{opacity:0}25%,94%{opacity:1}100%{opacity:0}}@keyframes sch1{0%,21%{opacity:0}24%{opacity:1}33%,100%{opacity:0}}@keyframes scc2{0%,36%{opacity:0}40%,94%{opacity:1}100%{opacity:0}}@keyframes sch2{0%,36%{opacity:0}39%{opacity:1}48%,100%{opacity:0}}@keyframes scc3{0%,51%{opacity:0}55%,94%{opacity:1}100%{opacity:0}}@keyframes sch3{0%,51%{opacity:0}54%{opacity:1}63%,100%{opacity:0}}@keyframes scc4{0%,66%{opacity:0}70%,94%{opacity:1}100%{opacity:0}}@keyframes sch4{0%,66%{opacity:0}69%{opacity:1}78%,100%{opacity:0}}@keyframes scm{0%{transform:translateX(0)}6%{transform:translateX(0)}10%,21%{transform:translateX(0px)}25%,36%{transform:translateX(88px)}40%,51%{transform:translateX(183px)}55%,66%{transform:translateX(285px)}94%{transform:translateX(371px)}100%{transform:translateX(0)}}@media (prefers-reduced-motion:no-preference){.scc0{animation:scc0 10s linear infinite}.sch0{animation:sch0 10s linear infinite}.scc1{animation:scc1 10s linear infinite}.sch1{animation:sch1 10s linear infinite}.scc2{animation:scc2 10s linear infinite}.sch2{animation:sch2 10s linear infinite}.scc3{animation:scc3 10s linear infinite}.sch3{animation:sch3 10s linear infinite}.scc4{animation:scc4 10s linear infinite}.sch4{animation:sch4 10s linear infinite}.scm{animation:scm 10s ease-in-out infinite}}.sch0,.sch1,.sch2,.sch3,.sch4{opacity:0}</style><rect x="10" y="40" width="580" height="44" rx="8" fill="rgba(255,255,255,0.06)"/><text x="75.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Замовлення</text><text x="181.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Створено</text><text x="269.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Оплачено</text><text x="364.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Відвантажено</text><text x="466.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Доставлено</text><text x="552.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Днів</text><rect x="10" y="92" width="580" height="60" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><text x="75.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">#50417</text><rect x="144" y="100" width="74" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch0" x="144" y="100" width="74" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc0" x="181.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">02.03</text><rect x="232" y="100" width="74" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch1" x="232" y="100" width="74" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc1" x="269.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">03.03</text><rect x="320" y="100" width="88" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch2" x="320" y="100" width="88" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc2" x="364.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">06.03</text><rect x="422" y="100" width="88" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch3" x="422" y="100" width="88" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc3" x="466.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">09.03</text><rect x="524" y="100" width="56" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch4" x="524" y="100" width="56" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc4" x="552.0" y="128" fill="#FF8A9B" font-size="19" font-weight="700" text-anchor="middle">7</text><g class="scm"><path d="M181 162 l-7 10 h14 z" fill="#D90429"/></g><line x1="140" y1="196" x2="584" y2="196" stroke="#8A93A1" stroke-width="1"/><path d="M577 191 L585 196 L577 201" fill="none" stroke="#8A93A1" stroke-width="1.2"/></svg><figcaption>Накопичувальний снепшот: рядок не додається щодня, а оновлюється, коли процес проходить черговий етап.</figcaption></figure>

Підхід «лише зміни» відомий як [повільно змінні виміри другого типу](/glossary/slowly-changing-dimension/) (SCD2): кожна версія рядка має дату початку і кінця дії. Технічно це теж знімок, тільки стиснений: стан на будь-яку дату відновлюється запитом.

## Як робити снепшоти

### 1. Повний щоденний зріз на SQL

Найпростіший і найнадійніший варіант для невеликих таблиць. Важливо, щоб запуск був [ідемпотентним](/glossary/idempotency/): повторний запуск за ту саму дату не має задвоювати рядки.

```sql
-- щоночі о 23:30: зріз залишків на складах
BEGIN;

DELETE FROM snap.stock_daily
WHERE snapshot_date = CURRENT_DATE;

INSERT INTO snap.stock_daily (snapshot_date, warehouse_id, product_id, qty, reserved, unit_cost)
SELECT CURRENT_DATE, warehouse_id, product_id, qty, reserved, unit_cost
FROM erp.stock;

COMMIT;
```

Стан на будь-яку дату тепер читається одним фільтром:

```sql
SELECT warehouse_id, sum(qty * unit_cost) AS stock_value
FROM snap.stock_daily
WHERE snapshot_date = DATE '2026-03-31'
GROUP BY warehouse_id;
```

А порівняння двох знімків показує, що саме змінилося:

```sql
SELECT coalesce(a.warehouse_id, b.warehouse_id) AS warehouse_id,
       coalesce(a.product_id, b.product_id)     AS product_id,
       a.qty AS qty_before,
       b.qty AS qty_after
FROM (SELECT * FROM snap.stock_daily WHERE snapshot_date = DATE '2026-03-30') a
FULL JOIN (SELECT * FROM snap.stock_daily WHERE snapshot_date = DATE '2026-03-31') b
  ON a.warehouse_id = b.warehouse_id AND a.product_id = b.product_id
WHERE a.qty IS DISTINCT FROM b.qty;
```

### 2. Лише зміни: dbt snapshots

Коли таблиця велика, а змінюється мала частка рядків, зберігати щодня повну копію дорого. dbt має вбудований механізм, який порівнює джерело з останньою версією і додає нову лише для змінених рядків. Так виглядає опис знімка у форматі YAML (dbt 1.9 і новіші):

```yaml
snapshots:
  - name: customers_snapshot
    relation: source('crm', 'customers')
    config:
      schema: snapshots
      unique_key: customer_id
      strategy: timestamp      # нова версія, коли змінилося updated_at
      updated_at: updated_at
```

Команда `dbt snapshot` за розкладом веде таблицю з колонками `dbt_valid_from` і `dbt_valid_to`. Стан клієнтів на кінець березня:

```sql
SELECT *
FROM snapshots.customers_snapshot
WHERE dbt_valid_from <= TIMESTAMP '2026-03-31 23:59:59'
  AND (dbt_valid_to IS NULL OR dbt_valid_to > TIMESTAMP '2026-03-31 23:59:59');
```

Якщо в джерелі немає надійної дати зміни, є стратегія `check`: dbt порівнює значення обраних колонок.

### 3. Time travel у сховищі

Сучасні сховища зберігають попередні версії таблиць самі. У Snowflake:

```sql
SELECT * FROM erp.stock AT (TIMESTAMP => '2026-03-31 23:59:59'::timestamp_ltz);
```

У Delta Lake (Databricks, Microsoft Fabric):

```sql
SELECT * FROM erp.stock TIMESTAMP AS OF '2026-03-31 23:59:59';
```

Це зручно, щоб відкотити помилкове завантаження чи подивитися вчорашній стан. Але [time travel](/glossary/time-travel/) не замінює снепшоти: версії живуть обмежений час (у Snowflake за замовчуванням одна доба, у Delta Lake старі файли прибирає VACUUM, типово через 7 днів), а тримати їх роками дорого. Для звітності за минулі періоди потрібні явні знімки.

### 4. Накопичувальний знімок

Таблиця з одним рядком на замовлення, заявку чи тендер, де кожен етап має свою колонку дати. Конвеєр щодня оновлює рядки, які пройшли новий етап, і рахує тривалості. Такий знімок відповідає на питання «скільки днів у середньому від оплати до доставки» одним простим запитом.

## Скільки це коштує і як зберігати

<figure class="bc-snap"><svg viewBox="0 0 600 230" role="img" aria-label="За рік щоденних повних знімків таблиці на 2 мільйони рядків накопичується 730 мільйонів рядків, а якщо зберігати лише зміни, близько 7,3 мільйона." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sdg{0%,6%{transform:scaleX(0)}70%,94%{transform:scaleX(1)}100%{transform:scaleX(1);opacity:0}}@keyframes sdt{0%,66%{opacity:0}74%,94%{opacity:1}100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.sd-b{transform-box:fill-box;transform-origin:left;animation:sdg 8s cubic-bezier(.3,0,.3,1) infinite}.sd-t{animation:sdt 8s linear infinite}}</style><text x="10" y="26" fill="#C9CED6" font-size="14">Таблиця на 2 млн рядків, 1% змін на добу, за рік</text><text x="10" y="62" fill="#F4F6F8" font-size="15" font-weight="700">Повний зріз щодня</text><rect x="10" y="74" width="560" height="30" rx="5" fill="rgba(255,255,255,0.03)" stroke="rgba(201,206,214,0.18)"/><rect class="sd-b" x="10" y="74" width="560.0" height="30" rx="4" fill="rgba(201,206,214,0.55)" stroke="#C9CED6" stroke-width="1.2"/><text class="sd-t" x="556" y="95" fill="#07090D" font-size="15" font-weight="700" text-anchor="end">730 млн рядків</text><text x="10" y="144" fill="#F4F6F8" font-size="15" font-weight="700">Лише зміни (SCD2)</text><rect x="10" y="156" width="560" height="30" rx="5" fill="rgba(255,255,255,0.03)" stroke="rgba(201,206,214,0.18)"/><rect class="sd-b" x="10" y="156" width="6.0" height="30" rx="4" fill="#D90429" stroke="#FF8A9B" stroke-width="1.2"/><text class="sd-t" x="28" y="177" fill="#FF8A9B" font-size="15" font-weight="700" text-anchor="start">7,3 млн рядків</text></svg><figcaption>Повний щоденний зріз простий, але росте в сотню разів швидше. Тому для великих таблиць зберігають лише зміни або залишають щоденні зрізи на 90 днів, а далі місячні.</figcaption></figure>

Розрахунок для таблиці на 2 млн рядків, у якій за добу змінюється 1% рядків: щоденний повний зріз дає 730 млн рядків за рік, а SCD2 близько 7,3 млн. Тому працює комбінація:

1. **Щоденні повні зрізи** для невеликих таблиць (довідники, залишки, плани) і на обмежений строк, наприклад 90 днів.
2. **Зрізи на кінець місяця** назавжди: саме їх запитують аудитори, донори й правління.
3. **SCD2** для великих таблиць з атрибутами, які змінюються рідко: клієнти, договори, працівники.
4. **Time travel** як страховка від помилок завантаження, а не як архів.

Окреме правило: у снепшотах лежать стани, тому сумувати їх за датами не можна. Залишок на 30.03 плюс залишок на 31.03 не дорівнює жодному реальному залишку. Такі показники називають [напівадитивними](/glossary/semi-additive-measure/): за товарами чи складами їх можна додавати, а за часом береться значення на останню дату або середнє.

## Типові помилки

- **Пропущений знімок не відновити.** Якщо нічний запуск упав, стан того дня втрачено назавжди: джерело вже перезаписало його. Потрібні сповіщення про збій і перевірка, що знімок за сьогодні є і в ньому очікувана кількість рядків.
- **Знімок посеред завантаження.** Зріз зробили, поки ERP ще проводила документи дня, і половина накладних не потрапила. Час знімка треба узгодити з циклом роботи джерела.
- **Часовий пояс.** Сервер у UTC знімає «кінець дня» о 02:00 за Києвом або о 22:00 попереднього дня. Дата зрізу має бути явно в бізнес-часі.
- **Немає ідемпотентності.** Повторний запуск за ту саму дату задвоює залишки. DELETE плюс INSERT у транзакції чи MERGE за ключем із датою зрізу вирішують це.
- **Сумування залишків за днями.** Звіт «залишки за березень» складає 31 щоденний знімок і показує число в 31 раз більше за реальне.
- **Знімок лише результату.** Зберегли підсумкову цифру, але не дані, з яких її пораховано. Через рік неможливо пояснити, звідки вона взялася. Зберігайте рівень деталізації, з якого будується звіт.
- **Тихе виправлення минулого.** Хтось перерахував знімок за березень «бо там була помилка», і звіт, показаний донору, більше не відтворюється. Закриті знімки змінюються лише явним коригуванням з причиною і датою.

Якщо цифри минулих періодів у ваших звітах «пливуть», а на питання «що ми бачили в день рішення» відповісти нічим, [напишіть мені](/contact/): визначимо, які стани треба фіксувати, з якою частотою і як довго їх зберігати.
