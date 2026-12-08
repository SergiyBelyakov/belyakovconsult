---
title: "Looker: what it is and how it differs from Looker Studio (now Data Studio)"
description: "What Looker is: the LookML semantic layer, queries straight to the warehouse, Gemini agents. How it differs from Looker Studio, now Data Studio."
date: 2026-12-09
services: [business-intelligence, data-architecture, data-governance]
tags: [Looker, what is Looker, Looker Studio, Data Studio, LookML, semantic layer, Google Cloud, BigQuery, BI]
promo:
  hook: "Looker or Data Studio?"
  tag: "Looker in plain words"
  cta: "In how many of your reports is margin calculated with its own formula?"
---

Looker is Google Cloud's BI platform where metrics are defined in code in the LookML semantic layer, and every query is turned into SQL and run directly in the cloud data warehouse. [Looker](/en/glossary/looker/) keeps no copy of the data of its own: it knows how to calculate margin correctly and asks the warehouse.

The naming confusion is real. There was Google Data Studio; in 2022 it was renamed Looker Studio; and in April 2026 Google [brought back the Data Studio name](https://cloud.google.com/blog/products/data-analytics/looker-studio-is-data-studio) and is developing it separately alongside Looker. These are two different products for different jobs. Below: what each one does, how Looker works and how to work with it properly.

## Looker and Data Studio: two different products

| | Looker | Data Studio (formerly Looker Studio) |
|---|---|---|
| What for | enterprise BI and embedded analytics | quick reports and self-service |
| Where metrics live | once in LookML, code in Git | in each report and data source separately |
| Data | queries straight to the warehouse | connectors to Google Sheets, BigQuery, Ads, GA4 and hundreds more |
| Governance | roles, row and field access, versions | sharing like Google Docs |
| Who builds | a LookML developer, then the business | anyone with a Google account |
| Licence | paid, through Google Cloud | free Data Studio and paid Data Studio Pro |

In short: Data Studio is for quickly putting together a report on marketing or spreadsheet data. Looker is for the whole company calculating metrics the same way, with that definition trusted by dashboards, Sheets, embedded reports and AI agents.

<figure class="bc-tab"><svg viewBox="0 0 520 540" role="img" aria-label="Comparison: in Data Studio each report can calculate margin its own way, in Looker margin is defined once in LookML and is the same everywhere" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes bX{0%,100%{opacity:.45}50%{opacity:1}}.bx{animation:bX 1.4s ease-in-out infinite}.bx:nth-of-type(2n){animation-delay:.4s}@keyframes bK{0%,30%{opacity:0}45%,100%{opacity:1}}.bk{animation:bK 3.6s ease-out infinite}}</style><text x="20" y="32" fill="#FF8A9B" font-size="19" font-weight="700" text-anchor="start">Data Studio: each report calculates itself</text><rect x="20" y="50" width="150" height="112" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="2"/><text x="95" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Report 1</text><text x="95" y="106" fill="#C9CED6" font-size="13.5" font-weight="500" text-anchor="middle">Margin = A − B</text><text class="bx" x="95" y="146" fill="#FF8A9B" font-size="22" font-weight="700" text-anchor="middle">24.1%</text><rect x="185" y="50" width="150" height="112" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="2"/><text x="260" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Report 2</text><text x="260" y="106" fill="#C9CED6" font-size="13.5" font-weight="500" text-anchor="middle">Margin = A − B − C</text><text class="bx" x="260" y="146" fill="#FF8A9B" font-size="22" font-weight="700" text-anchor="middle">19.8%</text><rect x="350" y="50" width="150" height="112" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="2"/><text x="425" y="78" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Report 3</text><text x="425" y="106" fill="#C9CED6" font-size="13.5" font-weight="500" text-anchor="middle">Margin = (A − B)/A</text><text class="bx" x="425" y="146" fill="#FF8A9B" font-size="22" font-weight="700" text-anchor="middle">31.0%</text><text x="260" y="196" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">Different formulas, different numbers</text><line x1="20" y1="222" x2="500" y2="222" stroke="#3A4352"/><text x="20" y="258" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="start">Looker: one measure in LookML</text><rect x="120" y="278" width="280" height="62" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="2.6"/><text x="260" y="316" fill="#F4F6F8" font-size="18" font-weight="700" font-family="ui-monospace,Menlo,monospace" text-anchor="middle">measure: margin</text><path class="ff" d="M260 340 L95 392" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="20" y="392" width="150" height="96" rx="6" fill="rgba(226,184,92,0.06)" stroke="#E2B85C" stroke-width="2"/><text x="95" y="422" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Dashboard 1</text><text class="bk" x="95" y="466" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">24.1%</text><path class="ff" d="M260 340 L260 392" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="185" y="392" width="150" height="96" rx="6" fill="rgba(226,184,92,0.06)" stroke="#E2B85C" stroke-width="2"/><text x="260" y="422" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Dashboard 2</text><text class="bk" x="260" y="466" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">24.1%</text><path class="ff" d="M260 340 L425 392" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="350" y="392" width="150" height="96" rx="6" fill="rgba(226,184,92,0.06)" stroke="#E2B85C" stroke-width="2"/><text x="425" y="422" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="middle">Agent</text><text class="bk" x="425" y="466" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">24.1%</text><text x="260" y="520" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">One formula, one number</text></svg><figcaption>A made-up example. Data Studio is handy for quick reports, but a metric definition lives in every report separately. Looker keeps it in one place.</figcaption></figure>

## How Looker works

The heart of Looker is a [semantic layer](/en/glossary/semantic-layer/) written in LookML. It defines:

- **view:** a warehouse table or query and its fields;
- **dimension:** a field to group and filter by (region, date, customer);
- **measure:** an aggregated metric (revenue sum, margin, distinct customers);
- **explore:** which views join and how, so users can combine fields freely.

When a user clicks in an Explore or opens a dashboard, Looker builds SQL from these rules, sends it to the warehouse (BigQuery, Snowflake, Redshift, PostgreSQL and others) and shows the result. LookML code lives in Git: changes are reviewed, visible and can be rolled back.

<figure class="bc-tab"><svg viewBox="0 0 520 540" role="img" aria-label="How Looker answers a question: the request goes to the LookML semantic layer, Looker generates SQL and runs it in the cloud warehouse" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes lD{0%{transform:translateY(0);fill:#22D3EE;opacity:0}5%{opacity:1}45%{transform:translateY(396px);fill:#22D3EE}55%{transform:translateY(396px);fill:#E2B85C}95%{transform:translateY(0);fill:#E2B85C;opacity:1}100%{opacity:0}}.ld{animation:lD 5s ease-in-out infinite}@keyframes qS{0%,30%,70%,100%{fill-opacity:.08}45%,55%{fill-opacity:.3}}.qs{animation:qS 5s ease-in-out infinite}}</style><rect x="90" y="16" width="340" height="72" rx="6" fill="rgba(91,141,239,0.10)" stroke="#5B8DEF" stroke-width="2"/><text x="260" y="46" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Question</text><text x="260" y="72" fill="#C9CED6" font-size="15.5" font-weight="400" text-anchor="middle">dashboard · Explore · Gemini agent</text><path class="ff" d="M260 88 L260 128" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="30" y="128" width="460" height="118" rx="6" fill="rgba(226,184,92,0.12)" stroke="#E2B85C" stroke-width="2.6"/><text x="260" y="162" fill="#F4F6F8" font-size="23" font-weight="700" text-anchor="middle">LookML</text><text x="260" y="190" fill="#E2B85C" font-size="16" font-weight="600" text-anchor="middle">view · dimension · measure · explore</text><rect x="50" y="204" width="420" height="30" rx="4" fill="rgba(0,0,0,0.35)"/><text x="260" y="225" fill="#F4F6F8" font-size="14.5" font-family="ui-monospace,Menlo,monospace" text-anchor="middle">measure: margin { sql: ${revenue} - ${cost} }</text><path class="ff" d="M260 246 L260 286" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect class="qs" x="30" y="286" width="460" height="84" rx="6" fill="rgba(34,211,238,0.08)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="316" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">Looker writes SQL</text><text x="260" y="350" fill="#22D3EE" font-size="15" font-family="ui-monospace,Menlo,monospace" text-anchor="middle">SELECT region, SUM(revenue - cost) …</text><path class="ff" d="M260 370 L260 410" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="50" y="410" width="420" height="78" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="260" y="442" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Cloud warehouse</text><text x="260" y="468" fill="#C9CED6" font-size="15" font-weight="400" text-anchor="middle">BigQuery · Snowflake · Redshift · Postgres</text><text x="260" y="518" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">the result travels back the same way</text><circle class="ld" cx="260" cy="52" r="7" fill="#22D3EE"/></svg><figcaption>Looker keeps no copy of the data. It translates a question into SQL using LookML rules and runs it directly in the warehouse.</figcaption></figure>

In 2026 Google positions Looker as "agentic" BI: Conversational Analytics on Gemini, dashboard agents and an MCP server for external AI assistants all work on top of the same semantic layer. The business point is simple: AI answers using checked metric definitions instead of inventing its own SQL.

## What Looker is good for

- **Data already in a cloud warehouse,** especially BigQuery. Looker does not copy it but works on top.
- **One metric for every tool:** dashboards, Google Sheets, other BI tools through connectors, AI agents.
- **Embedded analytics:** reports inside your own product or a customer portal.
- **A team with SQL and Git** ready to maintain the model as code.

Where Looker is awkward: data is not in a warehouse (Excel files, an ERP with no export), nobody will write LookML, or you need quick one-off reports. Then Data Studio, Power BI or Tableau is simpler. How to choose: [which BI platform to choose](/en/insights/which-bi-platform-to-choose/); on Power BI separately: [how to work with Power BI properly](/en/insights/power-bi-practical-guide/).

## How to work with Looker properly: 7 steps

### 1. A metric glossary before the first line of LookML

A list of metrics with formula, source and owner. LookML only fixes the agreement; it does not replace it.

### 2. Prepared tables in the warehouse

Clean and join in the warehouse (SQL, dbt), in a [star schema](/en/insights/star-schema/). Keep LookML derived tables for small cases, otherwise all the transformation hides inside BI.

### 3. Explores per question, not one for every table

Each explore answers a group of questions: "sales", "payments", "customers". Set correct relationships (relationship: many_to_one) and primary keys, and Looker will not double the totals.

### 4. Measures defined once, with descriptions

Margin, average order value, active customers are each one measure with a description. Dashboards and agents use only those.

### 5. Security in the model

Row access through access_filter and user attributes, field access through access_grant. The same principle as [row-level security](/en/insights/row-level-security/) in other BI tools: one dashboard, everyone sees their own.

### 6. Query cost and speed

Every click is a warehouse query you pay for. Use caching (datagroups), aggregate tables (aggregate awareness) and default date filters.

### 7. Development in Git and checks

LookML changes in a branch, review, the LookML validator and data tests, key numbers reconciled with the warehouse before publishing.

## Common mistakes

- Data Studio chosen as the enterprise BI, and a year later margin is calculated differently in every report.
- Looker bought, but metrics still defined in each dashboard as custom fields.
- One giant explore over every table and doubled totals from wrong relationships.
- All data transformation in LookML derived tables instead of the warehouse.
- No caching or aggregates, and the warehouse bill grows with every dashboard open.
- LookML changes pushed straight to production without review.

## Checklist

- The product fits the job: Looker for shared metrics, Data Studio for quick reports.
- A metric glossary with formula, source and owner.
- Data prepared in the warehouse, star schema.
- Explores per question group, keys and relationships set.
- Metrics only as measures with descriptions.
- Row and field access set in the model.
- Caching and aggregates for heavy dashboards.
- LookML in Git, review and validation before publishing.

## Where to start

If you already use Data Studio, count how many reports have their own calculated field for the same metric, such as margin. If there are more than three, you need a shared semantic layer: Looker, a Power BI [semantic model](/en/insights/semantic-model-guide/) or another.

I can help choose a BI platform and build shared metrics: [business intelligence](/en/business-intelligence/), [data architecture](/en/data-architecture/).

In how many of your reports is margin calculated with its own formula?
