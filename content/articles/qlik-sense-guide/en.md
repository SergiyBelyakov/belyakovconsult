---
title: "What is Qlik Sense: the associative model and when to choose it"
description: "What is Qlik Sense and Qlik Cloud: the associative model (green, white, grey), load script and QVD, the data model and when to choose Qlik."
date: 2026-12-12
services: [business-intelligence, data-architecture]
tags: [Qlik, Qlik Sense, Qlik Cloud, associative model, QVD, load script, BI, choosing a BI platform]
promo:
  hook: "What does grey tell you?"
  tag: "Qlik Sense: what it is and when to choose it"
  cta: "Does your dashboard show what is missing from the data?"
---

Qlik Sense is a BI platform where selecting any value instantly shows what is related to it in the data and what is not. Other tools filter and hide the rest. Qlik filters and shows the rest in grey, and the grey is often the answer.

A typical situation: a manager selects a region and sees its sales. But the real question was different: which products this region did not sell at all. In an ordinary dashboard those products simply disappear. In [Qlik](/en/glossary/qlik/) they stay in the list in dark grey. Below I cover how this works, what Qlik consists of in 2026, how to build an app without surprises and when Qlik is a better choice than [Power BI](/en/glossary/power-bi/) or [Tableau](/en/glossary/tableau/).

## What Qlik is today

Qlik is a company and a family of products. When people say “Qlik” they usually mean analytics:

| Product | What it is for |
|---|---|
| Qlik Cloud Analytics | cloud analytics: apps, dashboards, reports, an AI assistant |
| Qlik Sense Enterprise on Windows | the same Qlik Sense on your own servers |
| QlikView | the older product: still has supported versions, but new development goes into Qlik Sense and Qlik Cloud |
| Qlik Talend Cloud | data integration and data quality: Qlik acquired Talend in 2023 |

If you run QlikView, this is not an emergency, but you should have a migration plan: Qlik publishes the end of support date for each version in advance.

## The associative model: green, white, grey

The heart of Qlik is the associative engine. It keeps data in memory and knows every link between values. When you select a value, every list on the sheet shows one of four states:

- **green**: the selected value;
- **white**: possible, related to the selection;
- **light grey**: alternative, in the same field, you could select it instead;
- **dark grey**: excluded, there is not a single record for it in the current selection.

<figure class="bc-qlik"><svg viewBox="0 0 520 456" role="img" aria-label="Qlik associative model: the user selects the South region and every list instantly shows green selected, white possible, light grey alternative and dark grey excluded values" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes qa{0%,22%{opacity:0}30%,92%{opacity:1}100%{opacity:0}}.qa{animation:qa 7s ease-in-out infinite}@keyframes qc{0%,12%{opacity:0;transform:scale(.4)}20%{opacity:1;transform:scale(1)}30%,100%{opacity:0;transform:scale(1.8)}}.qc{transform-box:fill-box;transform-origin:center;animation:qc 7s ease-out infinite}}</style><text x="14" y="30" fill="#8A93A1" font-size="19" font-weight="600" text-anchor="start">Region</text><rect x="10" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">North</text><g class="qa"><rect x="10" y="46" width="160" height="44" rx="5" fill="#B9BFC8"/><text x="24" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">North</text></g><rect x="10" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Centre</text><g class="qa"><rect x="10" y="98" width="160" height="44" rx="5" fill="#B9BFC8"/><text x="24" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Centre</text></g><rect x="10" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">South</text><g class="qa"><rect x="10" y="150" width="160" height="44" rx="5" fill="#3FB950"/><text x="24" y="178" fill="#06130A" font-size="18" font-weight="600" text-anchor="start">South</text><path d="M140 172 l6 6 l12 -12" stroke="#06130A" stroke-width="3" fill="none"/></g><rect x="10" y="202" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="24" y="230" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">West</text><g class="qa"><rect x="10" y="202" width="160" height="44" rx="5" fill="#B9BFC8"/><text x="24" y="230" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">West</text></g><text x="184" y="30" fill="#8A93A1" font-size="19" font-weight="600" text-anchor="start">Product</text><rect x="180" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Laptops</text><g class="qa"><rect x="180" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Laptops</text></g><rect x="180" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Phones</text><g class="qa"><rect x="180" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Phones</text></g><rect x="180" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Tablets</text><g class="qa"><rect x="180" y="150" width="160" height="44" rx="5" fill="#5A6270"/><text x="194" y="178" fill="#C9CED6" font-size="18" font-weight="500" text-anchor="start">Tablets</text></g><rect x="180" y="202" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="194" y="230" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">Accessories</text><g class="qa"><rect x="180" y="202" width="160" height="44" rx="5" fill="#5A6270"/><text x="194" y="230" fill="#C9CED6" font-size="18" font-weight="500" text-anchor="start">Accessories</text></g><text x="354" y="30" fill="#8A93A1" font-size="19" font-weight="600" text-anchor="start">Year</text><rect x="350" y="46" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="74" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2024</text><g class="qa"><rect x="350" y="46" width="160" height="44" rx="5" fill="#5A6270"/><text x="364" y="74" fill="#C9CED6" font-size="18" font-weight="500" text-anchor="start">2024</text></g><rect x="350" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2025</text><g class="qa"><rect x="350" y="98" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="126" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2025</text></g><rect x="350" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2026</text><g class="qa"><rect x="350" y="150" width="160" height="44" rx="5" fill="#F4F6F8"/><text x="364" y="178" fill="#14171C" font-size="18" font-weight="500" text-anchor="start">2026</text></g><circle class="qc" cx="106" cy="172.0" r="15" fill="none" stroke="#D90429" stroke-width="3"/><rect x="10" y="270" width="22" height="22" rx="4" fill="#3FB950" stroke="#2A3038"/><text x="42" y="287" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Selected</text><rect x="265" y="270" width="22" height="22" rx="4" fill="#F4F6F8" stroke="#2A3038"/><text x="297" y="287" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Possible</text><rect x="10" y="304" width="22" height="22" rx="4" fill="#B9BFC8" stroke="#2A3038"/><text x="42" y="321" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Alternative</text><rect x="265" y="304" width="22" height="22" rx="4" fill="#5A6270" stroke="#2A3038"/><text x="297" y="321" fill="#C9CED6" font-size="17" font-weight="500" text-anchor="start">Excluded</text><rect x="10" y="350" width="500" height="96" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-opacity=".55"/><text x="26" y="380" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="start">Dark grey values are an answer too:</text><text x="26" y="408" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">the South sold no tablets or accessories</text><text x="26" y="432" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">and had no sales in 2024.</text></svg><figcaption>A made-up example. One click on a region, and every list shows four states: what is selected, what is related to it, what you could select instead and what is not in this selection at all.</figcaption></figure>

For an analyst this is a way to find gaps: customers without orders, products with no sales in a region, invoices without a contract. An ordinary filter does not show this, because empty simply disappears.

## The load script and QVD

In Qlik, data gets into an app through the **load script**. It is a sequence of commands: connect, select, rename, join, store. A script can be simple, or it can do the work of a whole ETL process.

The **QVD** format plays an important role: Qlik's own file that tables load from very quickly. Good practice is to keep several layers:

1. a script extracts raw data from sources into QVD as is;
2. a second script cleans it: keys, types, lookups, history of changes;
3. the app reads ready tables and builds the model.

<figure class="bc-qlik"><svg viewBox="0 0 520 636" role="img" aria-label="The data path in Qlik: sources, load script, a raw QVD layer, a cleaned QVD layer, the app model as a star and the sheets" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes qf{to{stroke-dashoffset:-22}}.qf{animation:qf 1s linear infinite}@keyframes qp{0%,100%{opacity:.35}50%{opacity:1}}.qp{animation:qp 2.4s ease-in-out infinite}}</style><rect x="96" y="20" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="53" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">Sources</text><text x="116" y="80" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">ERP, CRM, Excel, warehouse</text><path class="qf" d="M303 100 V130" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="115.0" r="5" fill="#E2B85C" style="animation-delay:0.0s"/><rect x="96" y="132" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="165" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">QVD: raw</text><text x="116" y="192" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">script 1 extracts as is</text><path class="qf" d="M303 212 V242" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="227.0" r="5" fill="#E2B85C" style="animation-delay:0.4s"/><rect x="96" y="244" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="277" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">QVD: cleaned</text><text x="116" y="304" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">script 2: keys, types, lookups</text><path class="qf" d="M303 324 V354" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="339.0" r="5" fill="#E2B85C" style="animation-delay:0.8s"/><rect x="96" y="356" width="414" height="78" rx="6" fill="rgba(217,4,41,0.10)" stroke="#D90429" stroke-opacity="1" stroke-width="2"/><text x="116" y="389" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">App data model</text><text x="116" y="416" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">star, one key per link</text><path class="qf" d="M303 436 V466" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="5 6"/><circle class="qp" cx="303" cy="451.0" r="5" fill="#E2B85C" style="animation-delay:1.2s"/><rect x="96" y="468" width="414" height="78" rx="6" fill="rgba(255,255,255,0.04)" stroke="#E2B85C" stroke-opacity="0.6" stroke-width="1.5"/><text x="116" y="501" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="start">Sheets</text><text x="116" y="528" fill="#C9CED6" font-size="16.5" font-weight="400" text-anchor="start">charts and associative selection</text><path d="M78 132 H66 V434 H78" stroke="#8A93A1" stroke-width="2" fill="none"/><text x="50" y="283.0" fill="#8A93A1" font-size="16" font-weight="600" text-anchor="middle" transform="rotate(-90 50 283.0)">load script</text><rect x="10" y="570" width="242" height="56" rx="6" fill="rgba(217,4,41,0.10)" stroke="#D90429" stroke-opacity=".7"/><path d="M24 588 l20 20 M44 588 l-20 20" stroke="#D90429" stroke-width="3"/><text x="54" y="604" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="start">Synthetic keys $Syn</text><rect x="268" y="570" width="242" height="56" rx="6" fill="rgba(63,185,80,0.10)" stroke="#3FB950" stroke-opacity=".7"/><path d="M282 598 l8 8 l16 -16" stroke="#3FB950" stroke-width="3" fill="none"/><text x="314" y="595" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="start">Check in the data</text><text x="314" y="615" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="start">model viewer</text></svg><figcaption>A typical Qlik app. The load script gathers data into QVD layers, and the app reads already cleaned tables. Synthetic keys in the data model viewer mean the links should be rebuilt.</figcaption></figure>

This way each app does not query the source system separately, and refreshes can be incremental: read only the new records.

## Data model: a star and no synthetic keys

Qlik links tables by fields with the **same name** on its own. This is convenient and dangerous at the same time. If two tables share two fields, Qlik creates a synthetic key ($Syn). If links form a loop, you get a circular reference, and Qlik breaks it on its own, not always where you need it.

Rules that save you:

- a [star schema](/en/glossary/star-schema/) model: a fact table with lookups around it, as in other BI platforms;
- one shared field per link, rename the rest;
- combine several fact tables into one or connect them through a link table;
- after every load, check the data model viewer: there should be no synthetic keys and no loops.

More on the schema and why it works: [star schema](/en/insights/star-schema/).

## Calculations: master items and set analysis

**Master items.** Dimensions and measures stored in the app library with a name, a description and a format. Sheet authors take them from there instead of writing the margin formula again each time. It is the same principle as in a [semantic model](/en/insights/semantic-model-step-by-step/): one definition per measure.

**Set analysis.** A way to calculate a measure for a different set of data than the current selection. For example, last year's sales next to the current year:

`Sum({<Year = {2025}>} Amount)`

The formula ignores the selected year and takes 2025. Sets are powerful but easy to make unreadable. Keep them in master items with an explanation.

## How to build an app people trust

1. **Questions and users.** Write down 3 to 5 questions the app answers and who will use it.
2. **QVD layers.** Raw data, cleaned data, the app. No direct queries from sheets to the source system.
3. **A star schema model.** One key per link, no synthetic keys or loops.
4. **Master items.** Every measure in the library with a description. Formulas on sheets only as an exception.
5. **Security in the script.** Section Access restricts rows and fields for each user. The logic is the same as in the article on [row-level security](/en/insights/row-level-security/). Test it with an account that has restricted access: a mistake in Section Access can lock even the author out of the app.
6. **Refresh.** A refresh schedule that matches business needs, incremental loads for large tables.
7. **Reconciliation.** Check 3 to 5 key numbers against signed reports or the source before publishing.

## When to choose Qlik

Consider Qlik if:

- users need to explore data freely, not only read ready reports;
- you need to see not only “what is there” but also “what is missing”;
- much of the data preparation is already done in scripts, and the team knows them;
- the company already has Qlik and people with experience.

Power BI is usually the simpler choice if the company lives in Microsoft 365, needs one semantic model for many reports and cares about licence cost for many users. Tableau is stronger in fine-grained visualisation. A comparison on ten criteria is in the article [which BI platform to choose](/en/insights/which-bi-platform-to-choose/).

## Common mistakes

- A model with synthetic keys that “obviously works anyway”.
- Every app reads the source system directly instead of a QVD layer.
- Margin formulas on every sheet instead of master items.
- Long set analysis expressions with no explanation that only the author understands.
- Section Access never tested as a user.
- A dashboard like in any other tool, with no lists and selections: the associative model goes unused.

## Checklist

- The app's questions and users are written down.
- Data flows through QVD layers, large tables refresh incrementally.
- A star schema model, no synthetic keys or circular references.
- Measures in master items with a name, a description and a format.
- Set analysis explained and stored in master items.
- Section Access tested with a restricted user.
- Key numbers reconciled with the source.

## Where to start

If you already have Qlik, open the data model viewer of your main app. Synthetic keys or circular references there are the fastest explanation for “strange” totals.

I can help bring order to Qlik apps or choose a platform: [business intelligence](/en/business-intelligence/), [data architecture](/en/data-architecture/).

Does your dashboard show what is missing from the data?
