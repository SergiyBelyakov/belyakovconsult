---
title: "dbt: what it is, why you need it and how to work with it"
description: "What dbt is, what a project is made of, what models, tests and incremental loads look like, when you need dbt and which mistakes to avoid."
date: 2026-12-28
services: [data-architecture, business-intelligence, data-quality]
tags: [dbt, ELT, data warehouse, SQL, data tests, analytics engineering, data architecture]
promo:
  hook: "Where does the logic of your metrics live?"
  tag: "dbt: what it is and how to work with it"
  cta: "How many different formulas for revenue exist in your reports and views?"
---

In most companies metric logic is scattered: some in SQL views in the warehouse, some in stored procedures, some in Power BI measures and a bit more in the Excel formulas where it all once started. When the CFO asks why revenue differs between two reports, the answer takes days to find. dbt appeared as an answer to exactly this chaos: it turns data transformation into code that can be read, tested and reproduced.

## What dbt is

**[dbt](/en/glossary/dbt/)** (data build tool) is a tool for transforming data inside the warehouse. It covers the T in [ELT](/en/glossary/elt/): data is already loaded into Snowflake, BigQuery, Databricks, Microsoft Fabric, PostgreSQL or another warehouse, and dbt turns it into clean tables and marts for reporting.

dbt does not fetch data from sources and does not build dashboards. Its job is in the middle: take the raw tables a connector or pipeline delivered and, following SQL models the team writes, build what BI reads from. How data gets into the warehouse is covered in a separate article: [ETL and ELT: the types and what they look like](/en/insights/etl-vs-elt/).

Every dbt model is a file with a `SELECT` query. You do not write `CREATE TABLE` or `INSERT`: dbt wraps the query in the right commands, works out the run order and checks the result.

dbt is developed by dbt Labs, which has merged with Fivetran. Today there are two engine versions: dbt v1, the classic Python dbt Core, and dbt v2, a new Rust engine that grew out of dbt Fusion and became generally available in September 2026. It parses large projects much faster and shows errors before anything runs. The cloud service with an editor, scheduling and change checks is called the dbt platform (formerly dbt Cloud). The way of working described below is the same for all of them.

## Why dbt

- **One logic for every report.** A metric is calculated in one model and every report reads the result. The revenue formula no longer lives in five places.
- **Run order without manual work.** Models refer to each other with `ref()`, and dbt builds the dependency graph. "Everything this mart depends on" runs with one command.
- **Data tests.** Key uniqueness, missing values, accepted values and relationships between tables are checked after every run.
- **Documentation and lineage.** A description of every table and column sits next to the code, and the graph shows which sources every metric is built from.
- **Working like developers.** Code in Git, changes through pull requests, automatic checks before production, a separate environment for every developer.

## How it works

<figure class="bc-dbt"><svg viewBox="0 0 600 280" role="img" aria-label="A dbt dependency graph: raw source tables, staging models, an intermediate model and marts. dbt build runs them in turn, from sources to marts." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes daf{to{stroke-dashoffset:-20}}@keyframes dah0{0%,8%{opacity:0}12%,90%{opacity:1}100%{opacity:0}}@keyframes dah1{0%,26%{opacity:0}30%,90%{opacity:1}100%{opacity:0}}@keyframes dah2{0%,44%{opacity:0}48%,90%{opacity:1}100%{opacity:0}}@keyframes dah3{0%,62%{opacity:0}66%,90%{opacity:1}100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.da-e{animation:daf 1.2s linear infinite}.dah0{animation:dah0 9s linear infinite}.dah1{animation:dah1 9s linear infinite}.dah2{animation:dah2 9s linear infinite}.dah3{animation:dah3 9s linear infinite}}.dah0,.dah1,.dah2,.dah3{opacity:0}</style><text x="81.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">sources</text><text x="227.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">staging</text><text x="373.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">intermediate</text><text x="519.0" y="40" fill="#FF8A9B" font-size="13.5" font-weight="600" text-anchor="middle">marts</text><path class="da-e" d="M146 90 C154.0 90 154.0 90 160 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M146 210 C154.0 210 154.0 210 160 210" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M292 90 C300.0 90 300.0 90 306 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M292 210 C300.0 210 300.0 90 306 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M438 90 C446.0 90 446.0 90 452 90" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><path class="da-e" d="M292 210 C373.0 210 373.0 210 452 210" fill="none" stroke="#8A93A1" stroke-width="1.6" stroke-dasharray="5 5"/><rect x="16" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah0" x="16" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="81.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">raw.orders</text><text class="dah0" x="136" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="16" y="190" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah0" x="16" y="190" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="81.0" y="215" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">raw.customers</text><text class="dah0" x="136" y="184" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="162" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah1" x="162" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="227.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">stg_orders</text><text class="dah1" x="282" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="162" y="190" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah1" x="162" y="190" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="227.0" y="215" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">stg_customers</text><text class="dah1" x="282" y="184" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="308" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah2" x="308" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="373.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">int_orders</text><text class="dah2" x="428" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="454" y="70" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah3" x="454" y="70" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="519.0" y="95" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">fct_orders</text><text class="dah3" x="574" y="64" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><rect x="454" y="190" width="130" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><rect class="dah3" x="454" y="190" width="130" height="40" rx="7" fill="rgba(217,4,41,0.22)" stroke="#D90429" stroke-width="2"/><text x="519.0" y="215" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">dim_customers</text><text class="dah3" x="574" y="184" fill="#B9F3DC" font-size="12" text-anchor="end">✓</text><text x="300" y="266" fill="#C9CED6" font-size="13" text-anchor="middle">dbt build: models run in dependency order</text></svg><figcaption>dbt builds the graph from ref() and source() itself and runs models in the right order. Nobody writes the order by hand.</figcaption></figure>

The main concepts dbt works with:

| Concept | What it is | Example |
|---|---|---|
| Model | a SQL file with a `SELECT` that dbt builds into a table or view | `fct_orders.sql` |
| `source()` | a reference to a raw table loaded by a connector | `{{ source('crm', 'orders') }}` |
| `ref()` | a reference to another model; the graph is built from these | `{{ ref('stg_crm__orders') }}` |
| Materialization | how to store the result: view, table, incremental table | `materialized='incremental'` |
| Test | a check that must return zero rows | `unique`, `not_null`, `relationships` |
| Seed | a small CSV lookup kept in the repository | exchange rates, region mapping |
| Snapshot | a history of row changes (SCD2) | a customer's segment changes |
| Macro | a reusable piece of SQL in Jinja | converting cents to currency units |
| Package | ready-made macros and tests from the community | `dbt_utils`, `dbt_expectations` |

Models are written in SQL with the Jinja templating language, which provides `ref()`, conditions and loops. Before a run dbt compiles the template into plain SQL for a specific warehouse and environment:

<figure class="bc-dbt"><svg viewBox="0 0 600 250" role="img" aria-label="At compile time dbt replaces ref('stg_orders') with the full table name: in development it is the developer's own schema, in production the production schema." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes dbd{0%,46%{opacity:1}50%,96%{opacity:0}100%{opacity:1}}@keyframes dbp{0%,46%{opacity:0}50%,96%{opacity:1}100%{opacity:0}}@keyframes dbk{0%,4%{opacity:0}10%,40%{opacity:1}46%,54%{opacity:0}60%,90%{opacity:1}96%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.db-d{animation:dbd 8s linear infinite}.db-p{animation:dbp 8s linear infinite}.db-k{animation:dbk 8s linear infinite}}.db-p{opacity:0}</style><text x="16" y="26" fill="#FF8A9B" font-size="13.5" font-weight="600">Model code</text><rect x="10" y="38" width="580" height="50" rx="8" fill="rgba(5,8,12,0.8)" stroke="#8A93A1" stroke-width="1"/><text x="26" y="69" font-size="15" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><tspan fill="#9CC0FF">select</tspan><tspan fill="#F4F6F8"> * </tspan><tspan fill="#9CC0FF">from</tspan><tspan fill="#F4F6F8"> </tspan><tspan fill="#FF8A9B" font-weight="700">{{ ref('stg_orders') }}</tspan></text><line x1="300" y1="96" x2="300" y2="136" stroke="#8A93A1" stroke-width="1.5"/><path d="M294 128 L300 137 L306 128" fill="none" stroke="#8A93A1" stroke-width="1.5"/><text x="312" y="121" fill="#C9CED6" font-size="12.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">dbt compile</text><text x="16" y="160" fill="#FF8A9B" font-size="13.5" font-weight="600">What the warehouse receives</text><rect x="10" y="172" width="580" height="50" rx="8" fill="rgba(5,8,12,0.8)" stroke="#8A93A1" stroke-width="1"/><g class="db-d"><text x="26" y="203" font-size="15" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><tspan fill="#9CC0FF">select</tspan><tspan fill="#F4F6F8"> * </tspan><tspan fill="#9CC0FF">from</tspan><tspan fill="#F4F6F8"> "dwh".</tspan><tspan fill="#FF8A9B" font-weight="700">"dbt_serhii"</tspan><tspan fill="#F4F6F8">."stg_orders"</tspan></text><rect x="438" y="10" width="150" height="22" rx="11" fill="rgba(217,4,41,0.16)" stroke="#D90429"/><text x="513" y="25" fill="#F4F6F8" font-size="12" text-anchor="middle">environment: dev</text></g><g class="db-p"><text x="26" y="203" font-size="15" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><tspan fill="#9CC0FF">select</tspan><tspan fill="#F4F6F8"> * </tspan><tspan fill="#9CC0FF">from</tspan><tspan fill="#F4F6F8"> "dwh".</tspan><tspan fill="#FF8A9B" font-weight="700">"analytics"</tspan><tspan fill="#F4F6F8">."stg_orders"</tspan></text><rect x="438" y="10" width="150" height="22" rx="11" fill="rgba(217,4,41,0.16)" stroke="#D90429"/><text x="513" y="25" fill="#F4F6F8" font-size="12" text-anchor="middle">environment: prod</text></g><rect class="db-k" x="22" y="180" width="560" height="34" rx="6" fill="none" stroke="#FF8A9B" stroke-width="1.4" stroke-dasharray="4 4"/></svg><figcaption>The same code runs in a developer's personal schema and in production: dbt fills in the right names at compile time.</figcaption></figure>

## Project structure

A typical project is split into three layers. They map easily onto the [medallion architecture](/en/glossary/medallion-architecture/): staging matches bronze and silver, marts match gold.

```text
my_dwh/
├── dbt_project.yml
├── models/
│   ├── staging/          # 1:1 with sources: names, types, clean-up
│   │   └── crm/
│   │       ├── _crm__sources.yml
│   │       ├── stg_crm__orders.sql
│   │       └── stg_crm__customers.sql
│   ├── intermediate/     # intermediate joins and calculations
│   └── marts/            # marts for BI: facts and dimensions
│       └── sales/
│           ├── fct_orders.sql
│           ├── dim_customers.sql
│           └── _sales__models.yml
├── seeds/                # small CSV lookups
├── snapshots/            # change history (SCD2)
├── macros/               # reusable pieces of SQL
└── tests/                # standalone SQL checks
```

## What the code looks like

### Sources

First we describe the raw tables and their freshness rule: if the connector has not delivered data for more than a day, dbt will say so.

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

### A staging model

One file per source table: clear column names, correct types, junk removed. No joins and no business logic.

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

`cents_to_uah` here is a macro defined once and used wherever amounts arrive in cents:

```sql
-- macros/cents_to_uah.sql
{% macro cents_to_uah(column) %}
    round(cast({{ column }} as numeric(14, 2)) / 100, 2)
{% endmacro %}
```

### A mart

A mart refers to other models only through `ref()`. That is how dbt learns that `fct_orders` must be built after `stg_crm__orders` and `dim_customers`.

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

### Tests and documentation

Tests and descriptions live in YAML next to the models. Every test is a query that looks for violations: if it returns even one row, the test fails.

```yaml
# models/marts/sales/_sales__models.yml
models:
  - name: fct_orders
    description: "One order per row, without test and cancelled orders."
    columns:
      - name: order_id
        description: "Order key from the CRM."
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

The `relationships` test catches [orphan records](/en/glossary/orphan-record/): orders whose customer is missing from the dimension. For more complex rules there are standalone SQL tests in the `tests/` folder and unit tests that check a model's logic against a few rows of made-up data.

<figure class="bc-dbt"><svg viewBox="0 0 600 250" role="img" aria-label="A unique test checks stg_orders. When the test passes, data flows into fct_orders and Power BI. When duplicates appear, the test fails and dependent models are skipped." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes dcg{0%,8%{opacity:0}12%,44%{opacity:1}48%,100%{opacity:0}}@keyframes dcr{0%,56%{opacity:0}60%,92%{opacity:1}96%,100%{opacity:0}}@keyframes dct1{0%,2%{transform:translateX(0);opacity:0}5%{opacity:1}40%{transform:translateX(420px);opacity:1}44%,100%{transform:translateX(420px);opacity:0}}@keyframes dct2{0%,50%{transform:translateX(0);opacity:0}53%{opacity:1}62%,90%{transform:translateX(140px);opacity:1}94%,100%{transform:translateX(140px);opacity:0}}@keyframes dcb{0%,18%{opacity:0}24%,44%{opacity:1}48%,100%{opacity:0}}@keyframes dcs{0%,60%{opacity:0}64%,92%{opacity:1}96%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.dc-g,.dc-g2{animation:dcg 10s linear infinite}.dc-r{animation:dcr 10s linear infinite}.dc-t1{animation:dct1 10s ease-in-out infinite}.dc-t2{animation:dct2 10s ease-in-out infinite}.dc-b{animation:dcb 10s linear infinite}.dc-s{animation:dcs 10s linear infinite}}.dc-r,.dc-t1,.dc-t2,.dc-b,.dc-s{opacity:0}</style><line x1="126" y1="100" x2="148" y2="100" stroke="#8A93A1" stroke-width="1.5"/><path d="M141 95 L149 100 L141 105" fill="none" stroke="#8A93A1" stroke-width="1.5"/><line x1="326" y1="100" x2="350" y2="100" stroke="#8A93A1" stroke-width="1.5"/><path d="M343 95 L351 100 L343 105" fill="none" stroke="#8A93A1" stroke-width="1.5"/><line x1="468" y1="100" x2="490" y2="100" stroke="#8A93A1" stroke-width="1.5"/><path d="M483 95 L491 100 L483 105" fill="none" stroke="#8A93A1" stroke-width="1.5"/><rect x="10" y="80" width="116" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="68.0" y="105" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">stg_orders</text><rect x="150" y="72" width="176" height="56" rx="28" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="238.0" y="105" fill="#F4F6F8" font-size="12.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">test: unique(order_id)</text><rect class="dc-g" x="150" y="72" width="176" height="56" rx="28" fill="rgba(16,185,129,0.14)" stroke="#10B981" stroke-width="2"/><rect class="dc-r" x="150" y="72" width="176" height="56" rx="28" fill="rgba(255,107,107,0.14)" stroke="#FF6B6B" stroke-width="2"/><text class="dc-g2" x="238.0" y="152" fill="#B9F3DC" font-size="13" text-anchor="middle">✓ passed</text><text class="dc-r" x="238.0" y="152" fill="#FFC9C9" font-size="13" text-anchor="middle">✗ 2 duplicates</text><rect x="352" y="80" width="116" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="410.0" y="105" fill="#F4F6F8" font-size="13" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">fct_orders</text><text class="dc-b" x="410.0" y="152" fill="#B9F3DC" font-size="13" text-anchor="middle">✓ refreshed</text><g class="dc-s"><rect x="352" y="80" width="116" height="40" rx="7" fill="rgba(7,9,13,0.72)" stroke="#8A93A1" stroke-dasharray="4 4"/><text x="410.0" y="152" fill="#C9CED6" font-size="13" text-anchor="middle">skipped</text></g><rect x="492" y="80" width="98" height="40" rx="7" fill="#0F141B" stroke="#C9CED6" stroke-width="1.3"/><text x="541.0" y="105" fill="#F4F6F8" font-size="13" font-family="Inter,Arial,sans-serif" text-anchor="middle">Power BI</text><text class="dc-b" x="541.0" y="152" fill="#B9F3DC" font-size="13" text-anchor="middle">✓ refreshed</text><g class="dc-s"><rect x="492" y="80" width="98" height="40" rx="7" fill="rgba(7,9,13,0.72)" stroke="#8A93A1" stroke-dasharray="4 4"/><text x="541.0" y="152" fill="#C9CED6" font-size="13" text-anchor="middle">skipped</text></g><g class="dc-t1"><rect x="40" y="186" width="62" height="16" rx="4" fill="rgba(201,206,214,0.3)" stroke="#C9CED6"/></g><g class="dc-t2"><rect x="40" y="186" width="30" height="16" rx="4" fill="rgba(255,107,107,0.4)" stroke="#FF6B6B"/><rect x="74" y="186" width="30" height="16" rx="4" fill="rgba(255,107,107,0.4)" stroke="#FF6B6B"/></g><line x1="16" y1="214" x2="584" y2="214" stroke="rgba(201,206,214,0.18)"/></svg><figcaption>dbt build runs tests right after each model. If a test fails, dependent models are not rebuilt, and broken data never reaches the report.</figcaption></figure>

## Materializations: how the result is stored

A [materialization](/en/glossary/materialization/) decides what exactly dbt creates in the warehouse from a model.

| Materialization | What gets created | When it fits |
|---|---|---|
| `view` | a view; the query runs at read time | staging, small volumes |
| `table` | a table rebuilt in full every time | medium-sized marts |
| `incremental` | a table to which only new or changed rows are added | large fact tables |
| `ephemeral` | nothing: the code is inlined into dependent models | small intermediate steps |
| `materialized_view` | a materialized view the warehouse refreshes itself | where the warehouse supports it |

<figure class="bc-dbt"><svg viewBox="0 0 600 290" role="img" aria-label="A table model rebuilds every row each time, while an incremental model only adds new rows to the existing table." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes ddl0{0%,6%{opacity:0}9%{opacity:1}18%,100%{opacity:0}}@keyframes ddl1{0%,13%{opacity:0}16%{opacity:1}25%,100%{opacity:0}}@keyframes ddl2{0%,20%{opacity:0}23%{opacity:1}32%,100%{opacity:0}}@keyframes ddl3{0%,27%{opacity:0}30%{opacity:1}39%,100%{opacity:0}}@keyframes ddl4{0%,34%{opacity:0}37%{opacity:1}46%,100%{opacity:0}}@keyframes ddl5{0%,41%{opacity:0}44%{opacity:1}53%,100%{opacity:0}}@keyframes ddl6{0%,48%{opacity:0}51%{opacity:1}60%,100%{opacity:0}}@keyframes ddl7{0%,55%{opacity:0}58%{opacity:1}67%,100%{opacity:0}}@keyframes ddl8{0%,62%{opacity:0}65%{opacity:1}74%,100%{opacity:0}}@keyframes ddn{0%,40%{transform:translateY(-26px);opacity:0}50%{transform:none;opacity:1}88%{transform:none;opacity:1}96%,100%{opacity:0}}@keyframes ddh{0%,48%{opacity:0}52%{opacity:1}70%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.ddl0{animation:ddl0 9s linear infinite}.ddl1{animation:ddl1 9s linear infinite}.ddl2{animation:ddl2 9s linear infinite}.ddl3{animation:ddl3 9s linear infinite}.ddl4{animation:ddl4 9s linear infinite}.ddl5{animation:ddl5 9s linear infinite}.ddl6{animation:ddl6 9s linear infinite}.ddl7{animation:ddl7 9s linear infinite}.ddl8{animation:ddl8 9s linear infinite}.dd-n{animation:ddn 9s ease-out infinite}.dd-h{animation:ddh 9s linear infinite}}.ddl0,.ddl1,.ddl2,.ddl3,.ddl4,.ddl5,.ddl6,.ddl7,.ddl8,.dd-h{opacity:0}</style><text x="150" y="24" fill="#F4F6F8" font-size="13.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">materialized='table'</text><text x="150" y="278" fill="#C9CED6" font-size="13" text-anchor="middle">every row rebuilt on each run</text><text x="450" y="24" fill="#F4F6F8" font-size="13.5" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle">materialized='incremental'</text><text x="450" y="278" fill="#C9CED6" font-size="13" text-anchor="middle">only new rows are added</text><rect x="30" y="226" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl0" x="30" y="226" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="226" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="204" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl1" x="30" y="204" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="204" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="182" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl2" x="30" y="182" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="182" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="160" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl3" x="30" y="160" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="160" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="138" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl4" x="30" y="138" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="138" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="116" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl5" x="30" y="116" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="116" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="94" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl6" x="30" y="94" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="94" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="72" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl7" x="30" y="72" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><rect x="330" y="72" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect x="30" y="50" width="240" height="18" rx="3" fill="rgba(201,206,214,0.16)" stroke="rgba(201,206,214,0.35)"/><rect class="ddl8" x="30" y="50" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/><g class="dd-n"><rect x="330" y="50" width="240" height="18" rx="3" fill="rgba(217,4,41,0.55)" stroke="#D90429"/></g><rect class="dd-h" x="326" y="46" width="248" height="26" rx="5" fill="none" stroke="#FF8A9B" stroke-width="1.5" stroke-dasharray="4 3"/></svg><figcaption>For large fact tables, incremental models cut both run time and the compute bill in a cloud warehouse.</figcaption></figure>

An incremental model only takes what changed since the previous run. It uses the same [high-water mark](/en/glossary/high-water-mark/) as ordinary pipelines, just described in the model:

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

`unique_key` together with the `merge` strategy updates changed orders instead of adding them again. That makes the run [idempotent](/en/glossary/idempotency/).

## How to run it

The main commands:

```bash
dbt build                                   # models, tests, snapshots and seeds in dependency order
dbt build --select +fct_orders              # fct_orders and everything it depends on
dbt build --select state:modified+ --defer --state prod-artifacts/   # change check: only what changed and everything downstream
dbt source freshness                        # are the source data fresh
dbt docs generate                           # documentation and the lineage graph
```

In production dbt runs on a schedule or after data has loaded:

- **dbt platform:** scheduling, a run log, checks on every pull request and documentation in one service.
- **Your own [orchestrator](/en/glossary/data-orchestration/):** Airflow, Dagster, Prefect or Azure Data Factory runs `dbt build` after the connector has loaded the data.
- **A check pipeline in Git:** GitHub Actions or Azure DevOps builds the changed models in a separate schema and runs the tests before the change is merged.

Good practice: every developer works in their own schema (`dbt_serhii`), changes reach production only after checks, and `dbt build` in production runs the same tests as in development.

## When dbt fits and when it does not

**It fits if:**
- there is a cloud or on-premises SQL warehouse and data is already loaded into it;
- the number of reports and models is growing and the logic needs to live in one place;
- more than one person works on the data;
- tests, documentation and [data lineage](/en/glossary/data-lineage/) are needed for audit or donors.

**You can do without it if:**
- everything lives in Power BI or Excel and there is no warehouse;
- there are three or four tables that rarely change;
- you need to process an event stream within seconds: dbt works in batches;
- most of the work is not SQL: complex text or image processing, or machine learning. dbt has Python models, but not on every warehouse.

## Common mistakes

- **One giant model.** A thousand lines of SQL that does everything: clean-up, joins, calculations. It cannot be tested or reused. Split it into staging, intermediate and marts.
- **Table names instead of `ref()`.** Someone wrote `from analytics.stg_orders` directly. dbt does not know about the dependency, and the run order breaks.
- **Tests just to tick a box.** `unique` and `not_null` on keys are the minimum. The costliest errors are caught by relationship, accepted-value and business-rule tests.
- **Rebuilding huge tables every hour.** The compute bill grows and the run takes longer than the interval. Large facts need incremental models.
- **An incremental model without updates.** A filter on creation date misses changed and late rows. Filter on the last-modified date and set a `unique_key`.
- **Logic back in BI.** The dbt model exists, but ten Power BI measures with their own rules sit on top of it. Keep business logic in dbt or in one [semantic model](/en/glossary/semantic-model/), not in both at once.
- **Developing in the production schema.** Without separate environments, every developer experiment is immediately visible to report users.

If metric formulas in your company are scattered across views, procedures and reports, [get in touch](/en/contact/): we will start with a map of metrics and sources and work out how to move the logic into dbt without stopping reporting.
