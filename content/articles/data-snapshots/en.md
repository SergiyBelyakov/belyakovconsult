---
title: "Data snapshots: what they are, why you need them and how to make them"
description: "What a data snapshot is, the kinds of snapshots, where they are needed and how to build them: SQL, dbt snapshots, time travel in Snowflake and Delta Lake, retention and common mistakes."
date: 2026-12-28
services: [data-architecture, business-intelligence, data-quality]
tags: [data snapshot, data warehouse, SCD2, dbt, time travel, data architecture, reporting]
promo:
  hook: "Why did the March figure change?"
  tag: "Data snapshots: what and how"
  cta: "Could you reproduce the figure from last month's meeting to the cent?"
---

At the meeting on 3 April the CFO sees March revenue of UAH 12.4 m. In May the same report shows 11.8 m. Nobody made a mistake: in the meantime returns were processed, late invoices were posted and a few documents were corrected retroactively. But the question "which figure is right, and what did we rely on when we made the decision" has no answer. A data snapshot is what answers it.

## What a data snapshot is

A **[snapshot](/en/glossary/data-snapshot/)** is a saved copy of the state of data at a given moment that never changes once saved. Every snapshot has a cut-off date: "stock as of 31 Mar 23:59", "customer status at quarter end".

The key reason you need one: most operational systems only keep the current state. The CRM knows a customer's status now but does not remember it a month ago. The accounting system knows today's stock, not last Friday's. If that state is not saved every day, it is gone for good.

<figure class="bc-snap"><svg viewBox="0 0 600 300" role="img" aria-label="Stock levels in the source change every day, and every night their state is copied into a separate dated column that never changes again." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sav0{0%,27%{opacity:1}30%,100%{opacity:0}}@keyframes sav1{0%,27%{opacity:0}30%,57%{opacity:1}60%,100%{opacity:0}}@keyframes sav2{0%,57%{opacity:0}60%,96%{opacity:1}100%{opacity:0}}@keyframes saf{0%,100%{opacity:0}2%{opacity:.4}10%{opacity:0}}@keyframes sac0{0%,23%{opacity:0;transform:translateX(-24px)}28%,96%{opacity:1;transform:none}100%{opacity:0}}@keyframes sac1{0%,53%{opacity:0;transform:translateX(-24px)}58%,96%{opacity:1;transform:none}100%{opacity:0}}@keyframes sac2{0%,83%{opacity:0;transform:translateX(-24px)}88%,96%{opacity:1;transform:none}100%{opacity:0}}@keyframes sap{0%,100%{transform:translateX(0);opacity:0}5%{opacity:1}60%{opacity:1}75%{transform:translateX(56px);opacity:0}}@media (prefers-reduced-motion:no-preference){.sav0{animation:sav0 10s linear infinite}.sav1{animation:sav1 10s linear infinite}.sav2{animation:sav2 10s linear infinite}.saf0,.saf1,.saf2{animation:saf 10s linear infinite}.saf0{animation-delay:2.2s}.saf1{animation-delay:5.2s}.saf2{animation-delay:8.2s}.sac0{animation:sac0 10s ease-out infinite}.sac1{animation:sac1 10s ease-out infinite}.sac2{animation:sac2 10s ease-out infinite}.sap{animation:sap 3.333s ease-in-out infinite}}.sav0,.sav1{opacity:0}.saf0,.saf1,.saf2,.sap{opacity:0}</style><text x="20" y="34" fill="#FF8A9B" font-size="14.5" font-weight="600">Source: state right now</text><text x="330" y="34" fill="#FF8A9B" font-size="14.5" font-weight="600">Snapshots: end-of-day state</text><rect x="20" y="48" width="230" height="226" rx="8" fill="rgba(255,255,255,0.04)" stroke="#C9CED6" stroke-width="1.4"/><rect class="saf0" x="20" y="48" width="230" height="226" rx="8" fill="#F4F6F8"/><rect class="saf1" x="20" y="48" width="230" height="226" rx="8" fill="#F4F6F8"/><rect class="saf2" x="20" y="48" width="230" height="226" rx="8" fill="#F4F6F8"/><text x="40" y="110" fill="#F4F6F8" font-size="17" font-weight="600">Coffee</text><text class="sav0" x="226" y="110" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">120</text><text class="sav1" x="226" y="110" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">96</text><text class="sav2" x="226" y="110" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">140</text><line x1="34" y1="135" x2="236" y2="135" stroke="rgba(201,206,214,0.16)"/><text x="40" y="168" fill="#F4F6F8" font-size="17" font-weight="600">Tea</text><text class="sav0" x="226" y="168" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">45</text><text class="sav1" x="226" y="168" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">45</text><text class="sav2" x="226" y="168" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">12</text><line x1="34" y1="193" x2="236" y2="193" stroke="rgba(201,206,214,0.16)"/><text x="40" y="226" fill="#F4F6F8" font-size="17" font-weight="600">Sugar</text><text class="sav0" x="226" y="226" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">8</text><text class="sav1" x="226" y="226" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">30</text><text class="sav2" x="226" y="226" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="end">30</text><line x1="256" y1="161" x2="318" y2="161" stroke="#8A93A1" stroke-width="1.5" stroke-dasharray="3 4"/><path d="M311 156 L318 161 L311 166" fill="none" stroke="#8A93A1" stroke-width="1.5"/><text x="287" y="150" fill="#C9CED6" font-size="12.5" text-anchor="middle">nightly</text><circle class="sap" cx="262" cy="161" r="5" fill="#D90429"/><g class="sac0"><rect x="330" y="48" width="80" height="226" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><rect x="330" y="48" width="80" height="30" rx="8" fill="rgba(255,255,255,0.07)"/><text x="370" y="68" fill="#F4F6F8" font-size="13" font-weight="700" text-anchor="middle">29 Mar</text><text x="370" y="110" fill="#C9CED6" font-size="18" text-anchor="middle">120</text><text x="370" y="168" fill="#C9CED6" font-size="18" text-anchor="middle">45</text><text x="370" y="226" fill="#C9CED6" font-size="18" text-anchor="middle">8</text></g><g class="sac1"><rect x="420" y="48" width="80" height="226" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><rect x="420" y="48" width="80" height="30" rx="8" fill="rgba(255,255,255,0.07)"/><text x="460" y="68" fill="#F4F6F8" font-size="13" font-weight="700" text-anchor="middle">30 Mar</text><text x="460" y="110" fill="#C9CED6" font-size="18" text-anchor="middle">96</text><text x="460" y="168" fill="#C9CED6" font-size="18" text-anchor="middle">45</text><text x="460" y="226" fill="#C9CED6" font-size="18" text-anchor="middle">30</text></g><g class="sac2"><rect x="510" y="48" width="80" height="226" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><rect x="510" y="48" width="80" height="30" rx="8" fill="rgba(217,4,41,0.22)"/><text x="550" y="68" fill="#F4F6F8" font-size="13" font-weight="700" text-anchor="middle">31 Mar</text><text x="550" y="110" fill="#C9CED6" font-size="18" text-anchor="middle">140</text><text x="550" y="168" fill="#C9CED6" font-size="18" text-anchor="middle">12</text><text x="550" y="226" fill="#C9CED6" font-size="18" text-anchor="middle">30</text></g></svg><figcaption>The source only remembers the current state. A snapshot saves a dated copy of it every night, so yesterday's state never disappears.</figcaption></figure>

An analytical snapshot is worth telling apart from two similar things:

- **A database or disk snapshot** in IT operations is a backup for recovery after a failure. It keeps everything, but it is not meant for reporting and usually lives a few days.
- **An event log** (sales, payments, transfers) already dates every record, so history can be rebuilt by summing. Snapshots are needed for states: stock, statuses, balances, attributes that are overwritten in place.

## Why snapshots

<figure class="bc-snap"><svg viewBox="0 0 600 316" role="img" aria-label="March revenue in a live calculation changes with every new report because of returns and corrections, while in the 31 March snapshot it stays the same." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sbh{0%,28%{transform:scaleY(1)}36%,61%{transform:scaleY(0.917)}69%,94%{transform:scaleY(0.827)}100%{transform:scaleY(1)}}@keyframes sbt0{0%,28%{opacity:1}33%,95%{opacity:0}100%{opacity:1}}@keyframes sbt1{0%,30%{opacity:0}36%,61%{opacity:1}66%,100%{opacity:0}}@keyframes sbt2{0%,63%{opacity:0}69%,94%{opacity:1}99%,100%{opacity:0}}@keyframes sbg{0%,28%{opacity:0}34%{opacity:.9}50%{opacity:0}64%{opacity:0}69%{opacity:.9}85%,100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.sb-bar{transform-box:fill-box;transform-origin:bottom;animation:sbh 9s ease-in-out infinite}.sbt0{animation:sbt0 9s linear infinite}.sbt1{animation:sbt1 9s linear infinite}.sbt2{animation:sbt2 9s linear infinite}.sbg{animation:sbg 9s linear infinite}}.sbt1,.sbt2,.sbg{opacity:0}</style><text x="300" y="24" fill="#C9CED6" font-size="14" text-anchor="middle">March revenue, UAH m</text><text x="160" y="284" fill="#F4F6F8" font-size="15" font-weight="700" text-anchor="middle">Live calculation</text><text x="440" y="284" fill="#F4F6F8" font-size="15" font-weight="700" text-anchor="middle">Snapshot as of 31 Mar</text><line x1="40" y1="250" x2="560" y2="250" stroke="#8A93A1" stroke-width="1.3"/><rect class="sb-bar" x="110" y="94" width="100" height="156" rx="4" fill="rgba(201,206,214,0.55)" stroke="#C9CED6" stroke-width="1.2"/><rect class="sbg" x="104" y="88" width="112" height="162" rx="6" fill="none" stroke="#FF8A9B" stroke-width="2" stroke-dasharray="4 4"/><g class="sbt0"><text x="160" y="80" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">12.4</text><text x="160" y="304" fill="#C9CED6" font-size="13" text-anchor="middle">report of 1 Apr</text></g><g class="sbt1"><text x="160" y="93" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">12.1</text><text x="160" y="304" fill="#C9CED6" font-size="13" text-anchor="middle">report of 15 Apr</text></g><g class="sbt2"><text x="160" y="107" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">11.8</text><text x="160" y="304" fill="#C9CED6" font-size="13" text-anchor="middle">report of 2 May</text></g><rect x="390" y="94" width="100" height="156" rx="4" fill="rgba(217,4,41,0.6)" stroke="#D90429" stroke-width="1.4"/><text x="440" y="80" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">12.4</text><g transform="translate(440 32)"><rect x="-8" y="-4" width="16" height="12" rx="2" fill="#FF8A9B"/><path d="M-5 -4 V-8 A5 5 0 0 1 5 -8 V-4" fill="none" stroke="#FF8A9B" stroke-width="2"/></g><text x="440" y="58" fill="#FF8A9B" font-size="12.5" text-anchor="middle">frozen</text></svg><figcaption>Returns, late invoices and backdated fixes change last month. A snapshot keeps the figure that was seen at the meeting.</figcaption></figure>

- **Reproducible reporting.** A figure shown to the board, a donor or a regulator must be reproducible a year later. A closed month is frozen in a snapshot, and corrections go into the next period or a separate adjustment.
- **History of states.** Stock at the end of every day, receivables at month end, active customers at the start of the week. Without snapshots these series simply do not exist.
- **Change analysis.** Comparing two snapshots shows who moved from "active" to "churned", which products left the range, whose credit limit changed.
- **Audit and investigations.** What the system showed on the day a decision was made. That matters in finance, procurement, humanitarian programmes and anywhere work is checked later.
- **Model training.** A churn model has to learn from what was known at prediction time, not from today's data. Otherwise the future leaks into training and the model looks more accurate than it is.

## Kinds of snapshots

| Type | What it keeps | Example | When to choose it |
|---|---|---|---|
| Full periodic | a copy of the whole table for each date | all product stock every night | small table, simple queries wanted |
| Periodic fact | an aggregate at period end | account balance at month end | totals are needed, not every row |
| Accumulating | one row per process, milestone dates fill in | order: created, paid, shipped, delivered | a process with known stages where duration matters |
| Changes only (SCD2) | a new row version when something changed | a customer changed segment or account manager | a large table where a small share of rows changes |
| Warehouse time travel | previous table versions for a few days | `AT` in Snowflake, `TIMESTAMP AS OF` in Delta Lake | quickly undo a mistake or look at yesterday's state |

The accumulating snapshot behaves differently from the others: the row is not added daily but updated when the process passes a milestone.

<figure class="bc-snap"><svg viewBox="0 0 600 220" role="img" aria-label="Accumulating snapshot: one order row in which milestone dates fill in over time, and the duration is calculated at the end." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes scc0{0%,6%{opacity:0}10%,94%{opacity:1}100%{opacity:0}}@keyframes sch0{0%,6%{opacity:0}9%{opacity:1}18%,100%{opacity:0}}@keyframes scc1{0%,21%{opacity:0}25%,94%{opacity:1}100%{opacity:0}}@keyframes sch1{0%,21%{opacity:0}24%{opacity:1}33%,100%{opacity:0}}@keyframes scc2{0%,36%{opacity:0}40%,94%{opacity:1}100%{opacity:0}}@keyframes sch2{0%,36%{opacity:0}39%{opacity:1}48%,100%{opacity:0}}@keyframes scc3{0%,51%{opacity:0}55%,94%{opacity:1}100%{opacity:0}}@keyframes sch3{0%,51%{opacity:0}54%{opacity:1}63%,100%{opacity:0}}@keyframes scc4{0%,66%{opacity:0}70%,94%{opacity:1}100%{opacity:0}}@keyframes sch4{0%,66%{opacity:0}69%{opacity:1}78%,100%{opacity:0}}@keyframes scm{0%{transform:translateX(0)}6%{transform:translateX(0)}10%,21%{transform:translateX(0px)}25%,36%{transform:translateX(88px)}40%,51%{transform:translateX(183px)}55%,66%{transform:translateX(285px)}94%{transform:translateX(371px)}100%{transform:translateX(0)}}@media (prefers-reduced-motion:no-preference){.scc0{animation:scc0 10s linear infinite}.sch0{animation:sch0 10s linear infinite}.scc1{animation:scc1 10s linear infinite}.sch1{animation:sch1 10s linear infinite}.scc2{animation:scc2 10s linear infinite}.sch2{animation:sch2 10s linear infinite}.scc3{animation:scc3 10s linear infinite}.sch3{animation:sch3 10s linear infinite}.scc4{animation:scc4 10s linear infinite}.sch4{animation:sch4 10s linear infinite}.scm{animation:scm 10s ease-in-out infinite}}.sch0,.sch1,.sch2,.sch3,.sch4{opacity:0}</style><rect x="10" y="40" width="580" height="44" rx="8" fill="rgba(255,255,255,0.06)"/><text x="75.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Order</text><text x="181.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Created</text><text x="269.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Paid</text><text x="364.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Shipped</text><text x="466.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Delivered</text><text x="552.0" y="67" fill="#C9CED6" font-size="13.5" font-weight="600" text-anchor="middle">Days</text><rect x="10" y="92" width="580" height="60" rx="8" fill="rgba(255,255,255,0.03)" stroke="#8A93A1" stroke-width="1.1"/><text x="75.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">#50417</text><rect x="144" y="100" width="74" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch0" x="144" y="100" width="74" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc0" x="181.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">2 Mar</text><rect x="232" y="100" width="74" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch1" x="232" y="100" width="74" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc1" x="269.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">3 Mar</text><rect x="320" y="100" width="88" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch2" x="320" y="100" width="88" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc2" x="364.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">6 Mar</text><rect x="422" y="100" width="88" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch3" x="422" y="100" width="88" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc3" x="466.0" y="128" fill="#F4F6F8" font-size="16" font-weight="700" text-anchor="middle">9 Mar</text><rect x="524" y="100" width="56" height="44" rx="6" fill="none" stroke="rgba(201,206,214,0.22)" stroke-dasharray="3 4"/><rect class="sch4" x="524" y="100" width="56" height="44" rx="6" fill="rgba(217,4,41,0.25)" stroke="#D90429" stroke-width="1.8"/><text class="scc4" x="552.0" y="128" fill="#FF8A9B" font-size="19" font-weight="700" text-anchor="middle">7</text><g class="scm"><path d="M181 162 l-7 10 h14 z" fill="#D90429"/></g><line x1="140" y1="196" x2="584" y2="196" stroke="#8A93A1" stroke-width="1"/><path d="M577 191 L585 196 L577 201" fill="none" stroke="#8A93A1" stroke-width="1.2"/></svg><figcaption>Accumulating snapshot: the row is not added daily but updated whenever the process passes the next milestone.</figcaption></figure>

The "changes only" approach is known as [slowly changing dimensions type 2](/en/glossary/slowly-changing-dimension/) (SCD2): every row version has a valid-from and a valid-to date. Technically it is a snapshot too, just compressed: the state on any date is rebuilt with a query.

## How to make snapshots

### 1. A full daily copy in SQL

The simplest and most reliable option for small tables. The run must be [idempotent](/en/glossary/idempotency/): rerunning it for the same date must not double the rows.

```sql
-- every night at 23:30: warehouse stock snapshot
BEGIN;

DELETE FROM snap.stock_daily
WHERE snapshot_date = CURRENT_DATE;

INSERT INTO snap.stock_daily (snapshot_date, warehouse_id, product_id, qty, reserved, unit_cost)
SELECT CURRENT_DATE, warehouse_id, product_id, qty, reserved, unit_cost
FROM erp.stock;

COMMIT;
```

The state on any date is now one filter away:

```sql
SELECT warehouse_id, sum(qty * unit_cost) AS stock_value
FROM snap.stock_daily
WHERE snapshot_date = DATE '2026-03-31'
GROUP BY warehouse_id;
```

And comparing two snapshots shows exactly what changed:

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

### 2. Changes only: dbt snapshots

When a table is large and only a small share of rows changes, a full daily copy is expensive. dbt has a built-in mechanism that compares the source with the latest version and adds a new one only for changed rows. This is a snapshot defined in YAML (dbt 1.9 and later):

```yaml
snapshots:
  - name: customers_snapshot
    relation: source('crm', 'customers')
    config:
      schema: snapshots
      unique_key: customer_id
      strategy: timestamp      # a new version when updated_at changes
      updated_at: updated_at
```

Running `dbt snapshot` on schedule maintains a table with `dbt_valid_from` and `dbt_valid_to` columns. Customers as of the end of March:

```sql
SELECT *
FROM snapshots.customers_snapshot
WHERE dbt_valid_from <= TIMESTAMP '2026-03-31 23:59:59'
  AND (dbt_valid_to IS NULL OR dbt_valid_to > TIMESTAMP '2026-03-31 23:59:59');
```

If the source has no reliable last-modified date, there is the `check` strategy: dbt compares the values of chosen columns.

### 3. Time travel in the warehouse

Modern warehouses keep previous table versions on their own. In Snowflake:

```sql
SELECT * FROM erp.stock AT (TIMESTAMP => '2026-03-31 23:59:59'::timestamp_ltz);
```

In Delta Lake (Databricks, Microsoft Fabric):

```sql
SELECT * FROM erp.stock TIMESTAMP AS OF '2026-03-31 23:59:59';
```

This is handy for undoing a bad load or looking at yesterday's state. But [time travel](/en/glossary/time-travel/) does not replace snapshots: versions live for a limited time (one day by default in Snowflake; in Delta Lake VACUUM removes old files, typically after 7 days), and keeping them for years is expensive. Reporting on past periods needs explicit snapshots.

### 4. Accumulating snapshot

A table with one row per order, request or tender, where each stage has its own date column. The pipeline updates the rows that passed a new stage every day and calculates durations. Such a snapshot answers "how many days on average from payment to delivery" with one simple query.

## What it costs and how to keep it

<figure class="bc-snap"><svg viewBox="0 0 600 230" role="img" aria-label="A year of daily full snapshots of a 2 million row table adds up to 730 million rows, while keeping only changes takes about 7.3 million." style="width:100%;height:auto;max-width:640px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sdg{0%,6%{transform:scaleX(0)}70%,94%{transform:scaleX(1)}100%{transform:scaleX(1);opacity:0}}@keyframes sdt{0%,66%{opacity:0}74%,94%{opacity:1}100%{opacity:0}}@media (prefers-reduced-motion:no-preference){.sd-b{transform-box:fill-box;transform-origin:left;animation:sdg 8s cubic-bezier(.3,0,.3,1) infinite}.sd-t{animation:sdt 8s linear infinite}}</style><text x="10" y="26" fill="#C9CED6" font-size="14">A 2 m row table, 1% of rows change a day, over a year</text><text x="10" y="62" fill="#F4F6F8" font-size="15" font-weight="700">Full copy every day</text><rect x="10" y="74" width="560" height="30" rx="5" fill="rgba(255,255,255,0.03)" stroke="rgba(201,206,214,0.18)"/><rect class="sd-b" x="10" y="74" width="560.0" height="30" rx="4" fill="rgba(201,206,214,0.55)" stroke="#C9CED6" stroke-width="1.2"/><text class="sd-t" x="556" y="95" fill="#07090D" font-size="15" font-weight="700" text-anchor="end">730 m rows</text><text x="10" y="144" fill="#F4F6F8" font-size="15" font-weight="700">Changes only (SCD2)</text><rect x="10" y="156" width="560" height="30" rx="5" fill="rgba(255,255,255,0.03)" stroke="rgba(201,206,214,0.18)"/><rect class="sd-b" x="10" y="156" width="6.0" height="30" rx="4" fill="#D90429" stroke="#FF8A9B" stroke-width="1.2"/><text class="sd-t" x="28" y="177" fill="#FF8A9B" font-size="15" font-weight="700" text-anchor="start">7.3 m rows</text></svg><figcaption>A full daily copy is simple but grows a hundred times faster. That is why large tables keep only changes, or keep daily copies for 90 days and month-end ones after that.</figcaption></figure>

The arithmetic for a 2 million row table in which 1% of rows change a day: a full daily copy gives 730 million rows a year, SCD2 about 7.3 million. So a combination works:

1. **Full daily copies** for small tables (reference data, stock, plans), and for a limited period, say 90 days.
2. **Month-end snapshots** forever: these are what auditors, donors and the board ask for.
3. **SCD2** for large tables with rarely changing attributes: customers, contracts, employees.
4. **Time travel** as insurance against bad loads, not as an archive.

One more rule: snapshots hold states, so they must not be summed across dates. Stock on 30 Mar plus stock on 31 Mar is not any real stock. Such measures are called [semi-additive](/en/glossary/semi-additive-measure/): they can be added across products or warehouses, but over time you take the value on the last date or an average.

## Common mistakes

- **A missed snapshot cannot be recovered.** If the nightly run failed, that day's state is lost forever: the source has already overwritten it. You need failure alerts and a check that today's snapshot exists and has the expected row count.
- **A snapshot mid-load.** The copy was taken while the ERP was still posting the day's documents, and half the invoices were missed. Snapshot timing has to match the source's working cycle.
- **Time zone.** A server in UTC takes "end of day" at 02:00 Kyiv time or at 22:00 the previous day. The cut-off date must be explicit in business time.
- **No idempotency.** A rerun for the same date doubles the stock. DELETE plus INSERT in one transaction, or MERGE on a key with the cut-off date, solves it.
- **Summing stock across days.** A "stock for March" report adds up 31 daily snapshots and shows a number 31 times the real one.
- **Snapshotting only the result.** The final figure was saved, but not the data it was calculated from. A year later nobody can explain where it came from. Keep the level of detail the report is built from.
- **Silently fixing the past.** Someone recalculated the March snapshot "because there was an error", and the report shown to a donor can no longer be reproduced. Closed snapshots change only through an explicit adjustment with a reason and a date.

If past-period figures in your reports keep drifting and nothing can answer "what did we see on the day of the decision", [get in touch](/en/contact/): we will decide which states to capture, how often and how long to keep them.
