---
title: "Power BI: what it is, what it is for and how to work with it properly"
description: "What Power BI is in plain words: its parts, Pro, PPU and F64 licensing, what it is good for and 8 steps to reports people trust."
date: 2026-12-08
services: [business-intelligence, data-architecture, data-governance]
tags: [Power BI, what is Power BI, BI, semantic model, DAX, Power Query, Microsoft Fabric, Power BI licensing]
promo:
  hook: "What is Power BI?"
  tag: "Power BI done properly"
  cta: "How many Power BI models in your company hold the same sales table?"
---

Power BI is Microsoft's business intelligence platform: it connects to data, brings it into a model with measures, and shows reports and dashboards in the browser, in Teams and on mobile. [Power BI](/en/glossary/power-bi/) is now part of [Microsoft Fabric](/en/glossary/microsoft-fabric/), but you can use it without the rest of Fabric.

Power BI is often seen as "a tool for nice charts". That is its least important part. Its strength is the data model under the charts, and so are most of its problems: two different revenue figures, slow reports, a copy of the report for every department. Below: what Power BI is made of, what it is good for, how licensing works and how to build reports people trust.

## What Power BI is made of

| Part | What it is for |
|---|---|
| Power BI Desktop | free Windows app: connecting to data, the model, reports |
| Power Query | data preparation in the M language: connect, clean, combine |
| Semantic model | tables, relationships, DAX measures, security; one per subject area |
| DAX | the formula language for measures: revenue, margin, plan vs actual, year over year |
| Power BI Service | the cloud: workspaces, apps, scheduled refresh, sharing |
| Power BI Mobile | viewing reports on a phone |
| Power BI Report Server | reports on your own servers, without the cloud |
| Copilot | AI assistant for questions about data and report drafts |

The most important row is the third. The [semantic model](/en/glossary/semantic-model/) (formerly "dataset") is where a measure is defined once. Reports only draw what is in it.

<figure class="bc-tab"><svg viewBox="0 0 520 616" role="img" aria-label="Data path in Power BI: sources, Power Query, semantic model, reports and publishing to the Power BI Service" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes pP{0%{transform:translateY(0);opacity:0}6%{opacity:1}90%{opacity:1}100%{transform:translateY(476px);opacity:0}}.pp{animation:pP 4.8s linear infinite}@keyframes pG{0%,100%{stroke-opacity:.6}50%{stroke-opacity:1}}.pg{animation:pG 2.4s ease-in-out infinite}}</style><rect x="110" y="16" width="300" height="70" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="260" y="46" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Sources</text><text x="260" y="72" fill="#C9CED6" font-size="15.5" font-weight="400" text-anchor="middle">Excel · SQL · SharePoint · API</text><path class="ff" d="M260 86 L260 122" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="110" y="122" width="300" height="70" rx="6" fill="rgba(34,211,238,0.08)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="152" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Power Query</text><text x="260" y="178" fill="#C9CED6" font-size="15.5" font-weight="400" text-anchor="middle">connect and clean (M)</text><path class="ff" d="M260 192 L260 228" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect class="pg" x="40" y="228" width="440" height="96" rx="6" fill="rgba(226,184,92,0.12)" stroke="#E2B85C" stroke-width="2.6"/><text x="260" y="266" fill="#F4F6F8" font-size="23" font-weight="700" text-anchor="middle">Semantic model</text><text x="260" y="296" fill="#E2B85C" font-size="16.5" font-weight="600" text-anchor="middle">tables · relationships · DAX · RLS</text><path class="ff" d="M260 324 L100 372" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="30" y="372" width="140" height="54" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="100" y="405" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Report</text><path class="ff" d="M100 426 L260 470" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 324 L260 372" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="190" y="372" width="140" height="54" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="260" y="405" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Report</text><path class="ff" d="M260 426 L260 470" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 324 L420 372" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="350" y="372" width="140" height="54" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="420" y="405" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Excel</text><path class="ff" d="M420 426 L260 470" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="70" y="470" width="380" height="72" rx="6" fill="rgba(91,141,239,0.10)" stroke="#5B8DEF" stroke-width="2"/><text x="260" y="500" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Power BI Service</text><text x="260" y="526" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="middle">workspace → app</text><path class="ff" d="M260 542 L260 576" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><text x="260" y="600" fill="#C9CED6" font-size="17" font-weight="600" text-anchor="middle">Users: browser, Teams, mobile</text><circle class="pp" cx="260" cy="96" r="7" fill="#22D3EE" style="animation-delay:0.0s"/><circle class="pp" cx="260" cy="96" r="7" fill="#22D3EE" style="animation-delay:1.6s"/><circle class="pp" cx="260" cy="96" r="7" fill="#22D3EE" style="animation-delay:3.2s"/></svg><figcaption>How Power BI fits together. The core is in the middle: one semantic model that every report sits on.</figcaption></figure>

## What Power BI is good for

- **Regular management reporting.** Plan vs actual, sales, finance, HR, programme indicators: refreshed automatically, the same for everyone.
- **One version of the numbers.** A shared model with DAX measures that dozens of reports sit on.
- **The Microsoft ecosystem.** Excel, Teams, SharePoint, SQL Server, Azure, Entra ID for sign-in and permissions.
- **Self-service.** Business analysts build their own reports on a trusted model without waiting for a developer.

Where Power BI is weaker: complex interactive visual exploration (Tableau is stronger here), very large real-time volumes without a prepared warehouse, and development without Windows. How to choose between platforms: [which BI platform to choose](/en/insights/which-bi-platform-to-choose/); on Tableau separately: [how to work with Tableau properly](/en/insights/tableau-practical-guide/).

## Licensing: who can publish and who can view

This is where purchases most often go wrong. Simplified:

- **Free.** Build reports for yourself. No sharing with others.
- **Pro.** Publish, share and view content others have published.
- **Premium Per User (PPU).** Everything in Pro plus most capacity features: larger models, more frequent refresh, advanced features.
- **Fabric capacity (F SKU) or Power BI Premium (P SKU).** Compute for the organisation's workspaces. Microsoft no longer sells new P capacities; [F capacities](/en/glossary/fabric-capacity/) replace them.

The key rule that drives the bill: users with a free licence can view reports only in workspaces on F64 capacity or larger (or Premium P). On a smaller capacity or in a regular workspace every viewer needs Pro or PPU.

<figure class="bc-tab"><svg viewBox="0 0 520 640" role="img" aria-label="Who can view reports: in a Pro workspace viewers need Pro, on F64 capacity and above free users can view too" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes fF{to{stroke-dashoffset:-24}}.ff{animation:fF 1.1s linear infinite}@keyframes vK{0%,20%{opacity:0}35%,100%{opacity:1}}.vk{animation:vK 4s ease-out infinite}@keyframes vX{0%,30%{opacity:0}40%,60%{opacity:1}70%{opacity:.4}80%,100%{opacity:1}}.vx{animation:vX 4s ease-out infinite}}</style><rect x="10" y="10" width="500" height="300" rx="6" fill="rgba(255,255,255,0.025)" stroke="#C9CED6" stroke-width="1.6"/><text x="260" y="44" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Pro workspace</text><rect x="160" y="70" width="200" height="48" rx="6" fill="rgba(34,211,238,0.10)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="101" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Author: Pro</text><path class="ff" d="M260 118 L145 168" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 118 L375 168" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="40" y="168" width="210" height="92" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><circle cx="70" cy="200" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M54 230 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="165" y="206" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Pro viewer</text><g class="vk"><circle cx="112" cy="234" r="10" fill="#E2B85C"/><path d="M106 234 l4 4 l7 -8" stroke="#14161c" stroke-width="2.4" fill="none"/><text x="180" y="240" fill="#E2B85C" font-size="17" font-weight="700" text-anchor="middle">can view</text></g><rect x="270" y="168" width="210" height="92" rx="6" fill="rgba(217,4,41,0.10)" stroke="#D90429" stroke-width="2"/><circle cx="300" cy="200" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M284 230 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="395" y="206" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Free viewer</text><g class="vx"><circle cx="342" cy="234" r="10" fill="#D90429"/><path d="M337 229 l10 10 M347 229 l-10 10" stroke="#fff" stroke-width="2.4"/><text x="410" y="240" fill="#FF8A9B" font-size="17" font-weight="700" text-anchor="middle">cannot view</text></g><rect x="10" y="330" width="500" height="300" rx="6" fill="rgba(255,255,255,0.025)" stroke="#5B8DEF" stroke-width="1.6"/><text x="260" y="364" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Workspace on F64+ capacity (or Premium</text><text x="260" y="388" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">P)</text><rect x="160" y="414" width="200" height="48" rx="6" fill="rgba(34,211,238,0.10)" stroke="#22D3EE" stroke-width="2"/><text x="260" y="445" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Author: Pro</text><path class="ff" d="M260 462 L145 512" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><path class="ff" d="M260 462 L375 512" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 6" fill="none"/><rect x="40" y="512" width="210" height="92" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><circle cx="70" cy="544" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M54 574 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="165" y="550" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Pro viewer</text><g class="vk"><circle cx="112" cy="578" r="10" fill="#E2B85C"/><path d="M106 578 l4 4 l7 -8" stroke="#14161c" stroke-width="2.4" fill="none"/><text x="180" y="584" fill="#E2B85C" font-size="17" font-weight="700" text-anchor="middle">can view</text></g><rect x="270" y="512" width="210" height="92" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><circle cx="300" cy="544" r="11" fill="none" stroke="#C9CED6" stroke-width="2"/><path d="M284 574 q16 -20 32 0" stroke="#C9CED6" stroke-width="2" fill="none"/><text x="395" y="550" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Free viewer</text><g class="vk"><circle cx="342" cy="578" r="10" fill="#E2B85C"/><path d="M336 578 l4 4 l7 -8" stroke="#14161c" stroke-width="2.4" fill="none"/><text x="410" y="584" fill="#E2B85C" font-size="17" font-weight="700" text-anchor="middle">can view</text></g></svg><figcaption>Licensing simplified. Publishing always needs Pro or PPU. Free users see content only in workspaces on Fabric F64 or larger capacity, or Power BI Premium.</figcaption></figure>

Copilot in Power BI also depends on capacity: according to Microsoft's documentation the workspace must be on a paid Fabric capacity (F2 or above) or Premium (P1 or above); trial capacities are not supported. Prices and terms change, so check the current Microsoft page before you buy.

## Concepts without which reports lie

**Storage mode.** In [Import](/en/glossary/import-mode/) mode data is copied into a compressed in-memory model ([VertiPaq](/en/glossary/vertipaq/)): the fastest and most complete default. [DirectQuery](/en/glossary/directquery/) queries the source every time. [Direct Lake](/en/glossary/direct-lake/) in Fabric reads Delta tables straight from OneLake.

**Star schema.** Fact tables (sales, payments) and dimensions (date, product, customer, region) linked one-to-many in one direction. Power BI is built for exactly this shape: [star schema](/en/insights/star-schema/).

**Measure vs calculated column.** A [measure](/en/glossary/measure/) is computed at query time and respects filters. A calculated column is computed at refresh and makes the model bigger. Metrics are written as measures.

**Filter context.** The same "Revenue" measure gives different numbers in a region row, in the total and on a card, because each cell is computed with its own set of filters. Most "wrong totals" come from here.

**Date table.** A separate calendar with no gaps. Without it, year-over-year and running totals become fragile formulas.

## How to work with Power BI properly: 8 steps

### 1. The questions and a metric glossary first

Write down 3 to 5 questions the report answers and who uses it. For each metric, one definition: formula, source, owner. That is half the success before you open Desktop.

### 2. Data from a prepared source

Do heavy cleaning and joining before Power BI: in a warehouse, a data mart or a lakehouse. Keep [Power Query](/en/glossary/power-query/) for light steps and make sure the query folds back to the source.

### 3. A star schema, one-direction relationships

Facts at one grain, dimensions with unique keys, 1:* relationships filtering in one direction. Bidirectional relationships only where there is no other way. I wrote this up step by step in [the semantic model step by step](/en/insights/semantic-model-step-by-step/).

### 4. Metrics as measures in one shared model

One model per subject area, measures with descriptions and formats in a separate measures table. Reports connect to it as [thin reports](/en/glossary/thin-report/). Then margin is the same in every report, and a formula change is made once.

### 5. Mode and refresh to fit the need

Import by default. [Incremental refresh](/en/glossary/incremental-refresh/) for large tables. DirectQuery only when you need data "right now" or the volume does not fit. Refresh schedules follow the business rhythm, not "every 30 minutes just in case".

### 6. A report that reads

The main figure at top left, details below. No more than 6 to 8 visuals per page. The same colours for the same things. Tooltips and drill-through instead of a dozen pages.

### 7. Security and order in the Service

[Row-level security](/en/insights/row-level-security/) instead of a report copy per region. Development, test and production workspaces, a [deployment pipeline](/en/glossary/deployment-pipeline/), the model in Git as [PBIP and TMDL](/en/glossary/pbip-tmdl/). Give users an app, not the workspace.

### 8. Checks before publishing

Key numbers reconciled with the source. Viewing as each RLS role. Speed checked in Performance Analyzer and DAX Studio. Best Practice Analyzer with no critical findings.

## Common mistakes

- A separate model with the same sales table in every report, and the numbers diverge.
- Heavy Power Query transformations that do not fold, and an hour-long refresh.
- Bidirectional relationships "to make it work" and doubled totals.
- Calculated columns instead of measures and a bloated model.
- No date table, year-over-year built on fragile formulas.
- A report copy for every department instead of RLS.
- Buying Pro for a hundred viewers when capacity would be cheaper, or the other way round.
- "One analyst" work with no Git, no test and no metric descriptions.

## Checklist

- The report's questions and users are written down.
- A metric glossary with formula, source and owner.
- Data from a prepared source, Power Query kept light.
- A star schema, 1:* one-direction relationships, a date table.
- Metrics as measures in one shared model, thin reports.
- Storage mode and refresh schedule chosen on purpose.
- RLS tested as each role.
- Development, test and production workspaces, the model in Git.
- Key numbers reconciled with the source.
- Licences counted for the real number of authors and viewers.

## Where to start

If Power BI is already running, open the list of semantic models in the Service and count how many contain the same sales or payments table. Every extra copy is a potential second version of the number.

What a semantic model is and what kinds there are is covered in a separate article: [the semantic model](/en/insights/semantic-model-guide/). I can help sort out Power BI models and licences or choose a platform: [business intelligence](/en/business-intelligence/), [data architecture](/en/data-architecture/).

How many Power BI models in your company hold the same sales table?
