---
title: "dbt: що це, навіщо він і як із ним працювати"
description: "Що таке dbt, з чого складається проєкт, як виглядають моделі, тести й інкрементні завантаження, коли dbt потрібен і яких помилок уникати."
date: 2026-12-28
services: [data-architecture, business-intelligence, data-quality]
tags: [dbt, ELT, сховище даних, SQL, тести даних, аналітична інженерія, архітектура даних]
promo:
  hook: "Де живе логіка ваших показників?"
  tag: "dbt: що це і як працювати"
  cta: "Скільки різних формул «виручки» є у ваших звітах і поданнях?"
---

У більшості компаній логіка показників розкидана: частина в SQL-поданнях у сховищі, частина в збережених процедурах, частина в мірах Power BI і ще трохи у формулах Excel, з якого все колись починалося. Коли фінансовий директор питає, чому «виручка» в двох звітах різна, відповідь шукають днями. dbt з’явився саме як відповідь на цей хаос: він робить перетворення даних кодом, який можна прочитати, перевірити тестами і відтворити.

## Що таке dbt

**[dbt](/glossary/dbt/)** (data build tool) це інструмент для перетворення даних усередині сховища. Він відповідає за букву T у підході [ELT](/glossary/elt/): дані вже завантажені в Snowflake, BigQuery, Databricks, Microsoft Fabric, PostgreSQL чи інше сховище, а dbt перетворює їх на чисті таблиці й вітрини для звітів.

dbt не забирає дані з джерел і не будує дашбордів. Його робота посередині: взяти сирі таблиці, які привіз конектор чи конвеєр, і за SQL-моделями, які пише команда, побудувати те, з чого читає BI. Про те, як дані потрапляють у сховище, є окрема стаття: [ETL і ELT: які бувають і як виглядають](/insights/etl-vs-elt/).

Кожна модель у dbt це файл із запитом `SELECT`. Ви не пишете `CREATE TABLE` чи `INSERT`: dbt сам обгортає запит у потрібні команди, визначає порядок запуску і перевіряє результат.

dbt розвиває компанія dbt Labs, яка об’єдналася з Fivetran. Сьогодні є дві версії рушія: dbt v1, класичний dbt Core на Python, і dbt v2, новий рушій на Rust, що виріс із dbt Fusion і став загальнодоступним у вересні 2026 року. Він значно швидше розбирає великі проєкти і показує помилки ще до запуску. Хмарний сервіс з редактором, розкладом і перевірками змін називається dbt platform (раніше dbt Cloud). Сам спосіб роботи, описаний нижче, однаковий для всіх варіантів.

## Навіщо dbt

- **Одна логіка для всіх звітів.** Показник рахується в одній моделі, а всі звіти читають результат. Формула «виручки» більше не живе в п’яти місцях.
- **Порядок запуску без ручної роботи.** Моделі посилаються одна на одну через `ref()`, і dbt будує граф залежностей. Запустити «все, від чого залежить ця вітрина» можна однією командою.
- **Тести даних.** Унікальність ключів, відсутність пропусків, допустимі значення, зв’язки між таблицями перевіряються після кожного запуску.
- **Документація і походження даних.** Опис кожної таблиці й колонки лежить поруч із кодом, а граф показує, з яких джерел зібрано кожен показник.
- **Робота як у розробників.** Код у Git, зміни через запити на злиття, автоматичні перевірки перед продакшном, окреме середовище для кожного розробника.

## Як це влаштовано

<figure class="bc-dbt"><svg viewBox="0 0 600 280" role="img" aria-label="Граф залежностей dbt: сирі таблиці джерел, моделі staging, проміжна модель і вітрини. dbt build запускає їх по черзі, від джерел до вітрин." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes daf{to{stroke-dashoffset:-20}}@keyframes dah0{0%,8%{opacity:0}12%,90%{opacity:1}100%{opacity:0}}@keyframes dah1{0%,26%{opacity:0}30%,90%{opacity:1}100%{opacity:0}}@keyframes dah2{0%,44%{opacity:0}48%,90%{opacity:1}100%{opacity:0}}@keyframes dah3{0%,62%{opacity:0}66%,90%{opacity:1}100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.da-e{animation:daf 1.2s linear infinite}.dah0{animation:dah0 9s linear infinite}.dah1{animation:dah1 9s linear infinite}.dah2{animation:dah2 9s linear infinite}.dah3{animation:dah3 9s linear infinite}}.dah0,.dah1,.dah2,.dah3{opacity:0}</style><text x="81.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">джерела</text><text x="227.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">staging</text><text x="373.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">intermediate</text><text x="519.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">marts</text><path class="da-e" d="M146 90 C154.0 90 154.0 90 160 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M146 210 C154.0 210 154.0 210 160 210" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M292 90 C300.0 90 300.0 90 306 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M292 210 C300.0 210 300.0 90 306 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M438 90 C446.0 90 446.0 90 452 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M292 210 C373.0 210 373.0 210 452 210" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><rect x="16" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah0" x="16" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="81.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">raw.orders</text><text class="dah0" x="136" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="16" y="190" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah0" x="16" y="190" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="81.0" y="215" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">raw.customers</text><text class="dah0" x="136" y="184" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="162" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah1" x="162" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="227.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">stg_orders</text><text class="dah1" x="282" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="162" y="190" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah1" x="162" y="190" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="227.0" y="215" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">stg_customers</text><text class="dah1" x="282" y="184" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="308" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah2" x="308" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="373.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">int_orders</text><text class="dah2" x="428" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="454" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah3" x="454" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="519.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">fct_orders</text><text class="dah3" x="574" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="454" y="190" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah3" x="454" y="190" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="519.0" y="215" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">dim_customers</text><text class="dah3" x="574" y="184" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><text x="300" y="266" fill="#C9CED6" font-size="13" text-anchor="middle">dbt build: моделі запускаються в порядку залежностей</text></svg><figcaption>dbt сам будує граф із посилань ref() і source() і запускає моделі в правильному порядку. Порядок ніхто не прописує вручну.</figcaption></figure>

Основні поняття, з якими працює dbt:

| Поняття | Що це | Приклад |
|---|---|---|
| Модель | SQL-файл із `SELECT`, з якого dbt будує таблицю чи подання | `fct_orders.sql` |
| `source()` | посилання на сиру таблицю, яку завантажив конектор | `{{ source('crm', 'orders') }}` |
| `ref()` | посилання на іншу модель; з цих посилань будується граф | `{{ ref('stg_crm__orders') }}` |
| Матеріалізація | як зберегти результат: подання, таблиця, інкрементна таблиця | `materialized='incremental'` |
| Тест | перевірка, яка має повернути нуль рядків | `unique`, `not_null`, `relationships` |
| Seed | невеликий довідник у CSV, що лежить у репозиторії | курси валют, мапінг регіонів |
| Snapshot | історія змін рядків (SCD2) | зміни сегмента клієнта |
| Макрос | повторюваний шматок SQL на Jinja | перерахунок копійок у гривні |
| Пакет | готові макроси й тести від спільноти | `dbt_utils`, `dbt_expectations` |

Код моделей пишеться на SQL із шаблонізатором Jinja. Саме він дає `ref()`, умови й цикли. Перед запуском dbt компілює шаблон у звичайний SQL для конкретного сховища і середовища:

<figure class="bc-dbt"><svg viewBox="0 0 600 250" role="img" aria-label="Під час компіляції dbt замінює ref('stg_orders') на повне ім’я таблиці: у середовищі розробки це особиста схема розробника, у продакшні робоча схема." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes dbd{0%,46%{opacity:1}50%,96%{opacity:0}100%{opacity:1}}@keyframes dbp{0%,46%{opacity:0}50%,96%{opacity:1}100%{opacity:0}}@keyframes dbk{0%,4%{opacity:0}10%,40%{opacity:1}46%,54%{opacity:0}60%,90%{opacity:1}96%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.db-d{animation:dbd 8s linear infinite}.db-p{animation:dbp 8s linear infinite}.db-k{animation:dbk 8s linear infinite}}.db-p{opacity:0}</style><text x="16" y="26" fill="#FF8A9B" font-size="13.5" font-weight="600">Код моделі</text><rect x="10" y="38" width="580" height="50" rx="8" fill="rgba(5,8,12,0.8)" stroke="#8A93A1" stroke-width="1"/><text x="26" y="69" font-size="15" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><tspan fill="#9CC0FF">select</tspan><tspan fill="#F4F6F8"> * </tspan><tspan fill="#9CC0FF">from</tspan><tspan fill="#F4F6F8"> </tspan><tspan fill="#FF8A9B" font-weight="700">{{ ref('stg_orders') }}</tspan></text><line x1="300" y1="96" x2="300" y2="136" stroke="#8A93A1" stroke-width="1.5"/><path d="M294 128 L300 137 L306 128" fill="none" stroke="#8A93A1" stroke-width="1.5"/><text x="312" y="121" fill="#C9CED6" font-size="12.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">dbt compile</text><text x="16" y="160" fill="#FF8A9B" font-size="13.5" font-weight="600">Що отримує сховище</text><rect x="10" y="172" width="580" height="50" rx="8" fill="rgba(5,8,12,0.8)" stroke="#8A93A1" stroke-width="1"/><g class="db-d"><text x="26" y="203" font-size="15" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><tspan fill="#9CC0FF">select</tspan><tspan fill="#F4F6F8"> * </tspan><tspan fill="#9CC0FF">from</tspan><tspan fill="#F4F6F8"> "dwh".</tspan><tspan fill="#FF8A9B" font-weight="700">"dbt_serhii"</tspan><tspan fill="#F4F6F8">."stg_orders"</tspan></text><rect x="438" y="10" width="150" height="22" rx="11" fill="rgba(217,4,41,0.16)" stroke="#D90429"/><text x="513" y="25" fill="#F4F6F8" font-size="12" text-anchor="middle">середовище: dev</text></g><g class="db-p"><text x="26" y="203" font-size="15" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><tspan fill="#9CC0FF">select</tspan><tspan fill="#F4F6F8"> * </tspan><tspan fill="#9CC0FF">from</tspan><tspan fill="#F4F6F8"> "dwh".</tspan><tspan fill="#FF8A9B" font-weight="700">"analytics"</tspan><tspan fill="#F4F6F8">."stg_orders"</tspan></text><rect x="438" y="10" width="150" height="22" rx="11" fill="rgba(217,4,41,0.16)" stroke="#D90429"/><text x="513" y="25" fill="#F4F6F8" font-size="12" text-anchor="middle">середовище: prod</text></g><rect class="db-k" x="22" y="180" width="560" height="34" rx="6" fill="none" stroke="#FF8A9B" stroke-width="1.4" stroke-dasharray="4 4"/></svg><figcaption>Один і той самий код працює і в особистій схемі розробника, і в продакшні: dbt підставляє правильні імена при компіляції.</figcaption></figure>

## Структура проєкту

Типовий проєкт ділиться на три шари. Їх легко зіставити з [медальйонною архітектурою](/glossary/medallion-architecture/): staging відповідає бронзі й сріблу, marts золоту.

```text
my_dwh/
├── dbt_project.yml
├── models/
│   ├── staging/          # 1:1 з джерелами: імена, типи, чистка
│   │   └── crm/
│   │       ├── _crm__sources.yml
│   │       ├── stg_crm__orders.sql
│   │       └── stg_crm__customers.sql
│   ├── intermediate/     # проміжні з’єднання й розрахунки
│   └── marts/            # вітрини для BI: факти й виміри
│       └── sales/
│           ├── fct_orders.sql
│           ├── dim_customers.sql
│           └── _sales__models.yml
├── seeds/                # невеликі довідники в CSV
├── snapshots/            # історія змін (SCD2)
├── macros/               # повторювані шматки SQL
└── tests/                # окремі перевірки на SQL
```

## Як виглядає код

### Джерела

Спершу описуємо сирі таблиці і правило їхньої свіжості: якщо конектор не привозив дані понад добу, dbt про це скаже.

```yaml
# models/staging/crm/_crm__sources.yml
sources:
  - name: crm
    schema: raw_crm
    tables:
      - name: orders
        config:
          loaded_at_field: _loaded_at
          freshness:
            warn_after: {count: 6, period: hour}
            error_after: {count: 24, period: hour}
      - name: customers
```

### Модель staging

Один файл на одну таблицю джерела: зрозумілі імена колонок, правильні типи, відкидання сміття. Жодних з’єднань і бізнес-логіки.

```sql
-- models/staging/crm/stg_crm__orders.sql
with source as (
    select * from {{ source('crm', 'orders') }}
)

select
    id                              as order_id,
    customer_id,
    cast(created_at as timestamp)   as ordered_at,
    cast(updated_at as timestamp)   as updated_at,
    lower(status)                   as status,
    {{ cents_to_uah('total_cents') }} as amount_uah
from source
where status <> 'TEST'
```

`cents_to_uah` тут це макрос, який описано один раз і використовується всюди, де суми приходять у копійках:

```sql
-- macros/cents_to_uah.sql
{% macro cents_to_uah(column) %}
    round(cast({{ column }} as numeric(14, 2)) / 100, 2)
{% endmacro %}
```

### Вітрина

Вітрина посилається на інші моделі тільки через `ref()`. Саме з цих посилань dbt дізнається, що `fct_orders` треба будувати після `stg_crm__orders` і `dim_customers`.

```sql
-- models/marts/sales/fct_orders.sql
{{ config(materialized='table') }}

select
    o.order_id,
    o.ordered_at,
    o.customer_id,
    c.segment,
    o.amount_uah
from {{ ref('stg_crm__orders') }} as o
left join {{ ref('dim_customers') }} as c
    on c.customer_id = o.customer_id
where o.status <> 'cancelled'
```

### Тести й документація

Тести й описи лежать у YAML поруч із моделями. Кожен тест це запит, який шукає порушення: якщо він повернув хоч один рядок, тест не пройдено.

```yaml
# models/marts/sales/_sales__models.yml
models:
  - name: fct_orders
    description: "Одне замовлення на рядок, без тестових і скасованих."
    columns:
      - name: order_id
        description: "Ключ замовлення з CRM."
        data_tests:
          - unique
          - not_null
      - name: customer_id
        data_tests:
          - relationships:
              arguments:
                to: ref('dim_customers')
                field: customer_id
      - name: segment
        data_tests:
          - accepted_values:
              arguments:
                values: ['b2b', 'b2c', 'gov']
```

Тест `relationships` ловить [сиротські записи](/glossary/orphan-record/): замовлення з клієнтом, якого немає в довіднику. Для складніших правил є окремі SQL-тести в папці `tests/` і модульні тести, які перевіряють логіку моделі на кількох рядках вигаданих даних.

<figure class="bc-dbt"><svg viewBox="0 0 600 250" role="img" aria-label="Тест unique перевіряє stg_orders. Коли тест проходить, дані йдуть у fct_orders і в Power BI. Коли з’являються дублікати, тест падає, а залежні моделі пропускаються." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes dcg{0%,8%{opacity:0}12%,44%{opacity:1}48%,100%{opacity:0}}@keyframes dcr{0%,56%{opacity:0}60%,92%{opacity:1}96%,100%{opacity:0}}@keyframes dct1{0%,2%{transform:translateX(0);opacity:0}5%{opacity:1}40%{transform:translateX(420px);opacity:1}44%,100%{transform:translateX(420px);opacity:0}}@keyframes dct2{0%,50%{transform:translateX(0);opacity:0}53%{opacity:1}62%,90%{transform:translateX(140px);opacity:1}94%,100%{transform:translateX(140px);opacity:0}}@keyframes dcb{0%,18%{opacity:0}24%,44%{opacity:1}48%,100%{opacity:0}}@keyframes dcs{0%,60%{opacity:0}64%,92%{opacity:1}96%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.dc-g,.dc-g2{animation:dcg 10s linear infinite}.dc-r{animation:dcr 10s linear infinite}.dc-t1{animation:dct1 10s ease-in-out infinite}.dc-t2{animation:dct2 10s ease-in-out infinite}.dc-b{animation:dcb 10s linear infinite}.dc-s{animation:dcs 10s linear infinite}}.dc-r,.dc-t1,.dc-t2,.dc-b,.dc-s{opacity:0}</style><line x1="126" y1="100" x2="148" y2="100" stroke="#8A93A1" stroke-width="1.5"/><path d="M141 95 L149 100 L141 105" fill="none" stroke="#8A93A1" stroke-width="1.5"/><line x1="326" y1="100" x2="350" y2="100" stroke="#8A93A1" stroke-width="1.5"/><path d="M343 95 L351 100 L343 105" fill="none" stroke="#8A93A1" stroke-width="1.5"/><line x1="468" y1="100" x2="490" y2="100" stroke="#8A93A1" stroke-width="1.5"/><path d="M483 95 L491 100 L483 105" fill="none" stroke="#8A93A1" stroke-width="1.5"/><rect x="10" y="80" width="116" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="68.0" y="105" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">stg_orders</text><rect x="150" y="72" width="176" height="56" rx="28" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="238.0" y="105" fill="#F4F6F8" font-size="12.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">тест: unique(order_id)</text><rect class="dc-g" x="150" y="72" width="176" height="56" rx="28" fill="rgba(16,185,129,0.14)" stroke="#10B981" stroke-width="2"/><rect class="dc-r" x="150" y="72" width="176" height="56" rx="28" fill="rgba(255,107,107,0.14)" stroke="#FF6B6B" stroke-width="2"/><text class="dc-g2" x="238.0" y="152" fill="#B9F3DC" font-size="13" text-anchor="middle">✓ пройдено</text><text class="dc-r" x="238.0" y="152" fill="#FFC9C9" font-size="13" text-anchor="middle">✗ 2 дублікати</text><rect x="352" y="80" width="116" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="410.0" y="105" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">fct_orders</text><text class="dc-b" x="410.0" y="152" fill="#B9F3DC" font-size="13" text-anchor="middle">✓ оновлено</text><g class="dc-s"><rect x="352" y="80" width="116" height="40" rx="7" fill="rgba(7,9,13,0.72)" stroke="#8A93A1" stroke-dasharray="4 4"/><text x="410.0" y="152" fill="#C9CED6" font-size="13" text-anchor="middle">пропущено</text></g><rect x="492" y="80" width="98" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="541.0" y="105" fill="#F4F6F8" font-size="13" font-family="Inter,Arial,sans-serif" text-anchor="middle">Power BI</text><text class="dc-b" x="541.0" y="152" fill="#B9F3DC" font-size="13" text-anchor="middle">✓ оновлено</text><g class="dc-s"><rect x="492" y="80" width="98" height="40" rx="7" fill="rgba(7,9,13,0.72)" stroke="#8A93A1" stroke-dasharray="4 4"/><text x="541.0" y="152" fill="#C9CED6" font-size="13" text-anchor="middle">пропущено</text></g><g class="dc-t1"><rect x="40" y="186" width="62" height="16" rx="4" fill="rgba(201,206,214,0.3)" stroke="#C9CED6"/></g><g class="dc-t2"><rect x="40" y="186" width="30" height="16" rx="4" fill="rgba(255,107,107,0.4)" stroke="#FF6B6B"/><rect x="74" y="186" width="30" height="16" rx="4" fill="rgba(255,107,107,0.4)" stroke="#FF6B6B"/></g><line x1="16" y1="214" x2="584" y2="214" stroke="rgba(201,206,214,0.18)"/></svg><figcaption>dbt build запускає тести одразу після моделі. Якщо тест упав, залежні моделі не перебудовуються, і зламані дані не доходять до звіту.</figcaption></figure>

## Матеріалізації: як зберігати результат

[Матеріалізація](/glossary/materialization/) визначає, що саме dbt створить у сховищі з моделі.

| Матеріалізація | Що створюється | Коли доречна |
|---|---|---|
| `view` | подання, запит виконується під час читання | staging, невеликі обсяги |
| `table` | таблиця, перебудовується щоразу повністю | вітрини середнього розміру |
| `incremental` | таблиця, до якої додаються або оновлюються лише нові рядки | великі таблиці фактів |
| `ephemeral` | нічого: код вставляється в залежні моделі | дрібні проміжні кроки |
| `materialized_view` | матеріалізоване подання, яке оновлює саме сховище | там, де сховище це підтримує |

<figure class="bc-dbt"><svg viewBox="0 0 600 290" role="img" aria-label="Модель table щоразу перебудовує всі рядки, а інкрементна модель додає лише нові рядки до вже готової таблиці." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes ddl0{0%,6%{opacity:0}9%{opacity:1}18%,100%{opacity:0}}@keyframes ddl1{0%,13%{opacity:0}16%{opacity:1}25%,100%{opacity:0}}@keyframes ddl2{0%,20%{opacity:0}23%{opacity:1}32%,100%{opacity:0}}@keyframes ddl3{0%,27%{opacity:0}30%{opacity:1}39%,100%{opacity:0}}@keyframes ddl4{0%,34%{opacity:0}37%{opacity:1}46%,100%{opacity:0}}@keyframes ddl5{0%,41%{opacity:0}44%{opacity:1}53%,100%{opacity:0}}@keyframes ddl6{0%,48%{opacity:0}51%{opacity:1}60%,100%{opacity:0}}@keyframes ddl7{0%,55%{opacity:0}58%{opacity:1}67%,100%{opacity:0}}@keyframes ddl8{0%,62%{opacity:0}65%{opacity:1}74%,100%{opacity:0}}@keyframes ddn{0%,40%{transform:translateY(-26px);opacity:0}50%{transform:none;opacity:1}88%{transform:none;opacity:1}96%,100%{opacity:0}}@keyframes ddh{0%,48%{opacity:0}52%{opacity:1}70%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.ddl0{animation:ddl0 9s linear infinite}.ddl1{animation:ddl1 9s linear infinite}.ddl2{animation:ddl2 9s linear infinite}.ddl3{animation:ddl3 9s linear infinite}.ddl4{animation:ddl4 9s linear infinite}.ddl5{animation:ddl5 9s linear infinite}.ddl6{animation:ddl6 9s linear infinite}.ddl7{animation:ddl7 9s linear infinite}.ddl8{animation:ddl8 9s linear infinite}.dd-n{animation:ddn 9s ease-out infinite}.dd-h{animation:ddh 9s linear infinite}}.ddl0,.ddl1,.ddl2,.ddl3,.ddl4,.ddl5,.ddl6,.ddl7,.ddl8,.dd-h{opacity:0}</style><text x="150" y="24" fill="#F4F6F8" font-size="13.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">materialized='table'</text><text x="150" y="278" fill="#C9CED6" font-size="13" text-anchor="middle">усі рядки перебудовуються щоразу</text><text x="450" y="24" fill="#F4F6F8" font-size="13.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">materialized='incremental'</text><text x="450" y="278" fill="#C9CED6" font-size="13" text-anchor="middle">додаються лише нові рядки</text><rect x="30" y="226" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl0" x="30" y="226" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="226" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="204" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl1" x="30" y="204" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="204" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="182" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl2" x="30" y="182" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="182" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="160" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl3" x="30" y="160" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="160" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="138" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl4" x="30" y="138" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="138" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="116" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl5" x="30" y="116" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="116" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="94" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl6" x="30" y="94" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="94" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="72" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl7" x="30" y="72" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="72" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="50" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl8" x="30" y="50" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><g class="dd-n"><rect x="330" y="50" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/></g><rect class="dd-h" x="326" y="46" width="248" height="26" rx="5" fill="none" stroke="#FF8A9B" stroke-width="1.5" stroke-dasharray="4 3"/></svg><figcaption>Для великих таблиць фактів інкрементні моделі скорочують і час запуску, і рахунок за обчислення в хмарному сховищі.</figcaption></figure>

Інкрементна модель на кожному запуску бере лише те, що змінилося з попереднього разу. Тут працює той самий [водяний знак](/glossary/high-water-mark/), що й у звичайних конвеєрах, тільки описаний у моделі:

```sql
-- models/marts/sales/fct_orders_incremental.sql
{{ config(
    materialized='incremental',
    unique_key='order_id',
    incremental_strategy='merge'
) }}

select order_id, ordered_at, updated_at, customer_id, status, amount_uah
from {{ ref('stg_crm__orders') }}

{% if is_incremental() %}
where updated_at >= (select max(updated_at) from {{ this }})
{% endif %}
```

`unique_key` разом зі стратегією `merge` оновлює змінені замовлення замість того, щоб додавати їх повторно. Завдяки цьому запуск [ідемпотентний](/glossary/idempotency/).

## Як запускати

Основні команди:

```bash
dbt build                                   # моделі, тести, снепшоти й seeds у порядку залежностей
dbt build --select +fct_orders              # fct_orders і все, від чого вона залежить
dbt build --select state:modified+ --defer --state prod-artifacts/   # перевірка змін: лише змінене і все нижче
dbt source freshness                        # чи свіжі дані в джерелах
dbt docs generate                           # документація і граф походження
```

У продакшні dbt запускають за розкладом або після завантаження даних:

- **dbt platform:** розклад, журнал запусків, перевірки кожного запиту на злиття і документація в одному сервісі.
- **Свій [оркестратор](/glossary/data-orchestration/):** Airflow, Dagster, Prefect чи Azure Data Factory запускають команду `dbt build` після того, як конектор завантажив дані.
- **Конвеєр перевірок у Git:** GitHub Actions чи Azure DevOps будують змінені моделі в окремій схемі й запускають тести до злиття змін.

Добра практика: кожен розробник працює у своїй схемі (`dbt_serhii`), зміни потрапляють у продакшн лише після перевірки, а `dbt build` у продакшні запускає ті самі тести, що й під час розробки.

## Коли dbt доречний, а коли ні

**Доречний, якщо:**
- є хмарне чи локальне SQL-сховище і дані вже туди завантажуються;
- звітів і моделей стає багато, і логіку треба тримати в одному місці;
- над даними працює більше ніж одна людина;
- потрібні тести, документація і [походження даних](/glossary/data-lineage/) для аудиту чи донорів.

**Можна обійтися без нього, якщо:**
- усе живе в Power BI чи Excel і сховища немає;
- три-чотири таблиці, які рідко змінюються;
- потрібна обробка потоку подій за секунди: dbt працює пакетами;
- основна робота не на SQL: складна обробка текстів, зображень чи машинне навчання. Python-моделі в dbt є, але не на всіх сховищах.

## Типові помилки

- **Одна величезна модель.** Тисяча рядків SQL, яка робить усе: чистку, з’єднання, розрахунки. Її неможливо перевірити й перевикористати. Розбивайте на staging, intermediate і marts.
- **Імена таблиць замість `ref()`.** Хтось написав `from analytics.stg_orders` напряму. dbt не знає про цю залежність, і порядок запуску ламається.
- **Тести лише для галочки.** `unique` і `not_null` на ключах це мінімум. Найдорожчі помилки ловлять тести зв’язків, допустимих значень і бізнес-правил.
- **Повна перебудова величезних таблиць щогодини.** Рахунок за обчислення росте, а запуск триває довше за інтервал. Для великих фактів потрібні інкрементні моделі.
- **Інкрементна модель без оновлень.** Фільтр за датою створення пропускає змінені й запізнілі рядки. Фільтруйте за датою зміни і задавайте `unique_key`.
- **Логіка знову в BI.** Модель у dbt є, але в Power BI поверх неї написали ще десять мір із власними правилами. Бізнес-логіку тримайте в dbt або в одній [семантичній моделі](/glossary/semantic-model/), а не в обох одночасно.
- **Розробка в продакшн-схемі.** Без окремих середовищ кожен експеримент розробника одразу бачать користувачі звітів.

Якщо у вашій компанії формули показників розкидані між поданнями, процедурами й звітами, [напишіть мені](/contact/): почнемо з карти показників і джерел і визначимо, як перенести логіку в dbt без зупинки звітності.
