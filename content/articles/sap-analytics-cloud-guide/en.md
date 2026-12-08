---
title: "What is SAP Analytics Cloud: uses, strengths and when it fits"
description: "SAP Analytics Cloud explained: BI, planning and predictive in one SAP service. Live or import connections, licensing and when SAC is the right choice."
date: 2026-12-10
services: [business-intelligence, financial-analytics, data-architecture]
tags: [SAP Analytics Cloud, SAP, BI, planning, budgeting, Datasphere, Joule, choosing a BI platform]
promo:
  hook: "Plan and actuals in one model?"
  tag: "SAP Analytics Cloud explained"
  cta: "Where does your budget live: in SAP or in Excel?"
---

[SAP Analytics Cloud](/en/glossary/sap-analytics-cloud/) (SAC) is SAP's cloud service where reporting, planning and predictive analytics run on one data model. Its real strength is not the charts. It is that the budget, the actuals and the report stop drifting apart across a dozen files.

The question I hear most often: "We run SAP and someone is offering us SAC. Is it better than Power BI, and do we need it at all?" Below is a straight answer: what SAC includes, how it connects to data, where it is strong and when another tool fits better. I compared the platforms in general separately: [which BI platform to choose](/en/insights/which-bi-platform-to-choose/).

## What SAP Analytics Cloud is

SAC combines three jobs that other organisations cover with different tools:

- **BI and dashboards.** Stories, analytic applications, management reports and mobile viewing.
- **Planning.** Budgets, forecasts, versions and scenarios, allocations, approval workflows, comments on numbers. This is where SAC is strongest.
- **Predictive analytics and AI.** Automated time series forecasts, key driver analysis, and the Joule assistant that answers questions in natural language and helps build reports.

SAP now positions SAC as the analytics and planning layer of [SAP Business Data Cloud](https://www.sap.com/products/data-cloud/cloud-analytics.html). In other words, it is no longer a standalone "nice dashboards" product but the front end to SAP data: S/4HANA, BW/4HANA and SAP Datasphere.

<figure class="bc-sac"><svg viewBox="0 0 520 560" role="img" aria-label="SAP Analytics Cloud: BI, planning and predictive on one model; a live connection keeps data in the source, an import copies it into SAC" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes saF{to{stroke-dashoffset:-24}}.saf{animation:saF 1.1s linear infinite}@keyframes saP{0%{offset-distance:0%;opacity:0}10%{opacity:1}90%{opacity:1}100%{offset-distance:100%;opacity:0}}@keyframes saH{0%,100%{opacity:.25}33%{opacity:1}66%{opacity:.25}}.sah{animation:saH 6s ease-in-out infinite}}@media (prefers-reduced-motion:no-preference){.sap{opacity:1}}</style><rect x="10" y="20" width="156" height="70" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sah" x="10" y="20" width="156" height="70" rx="6" fill="none" stroke="#22D3EE" stroke-width="2.2" style="animation-delay:0s;opacity:0"/><text x="88" y="42" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">BI</text><text x="88" y="64" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">and dashboards</text><path class="saf" d="M88 90 L88 170" stroke="#E2B85C" stroke-width="2" stroke-dasharray="6 6"/><rect x="182" y="20" width="156" height="70" rx="6" fill="rgba(226,184,92,0.08)" stroke="#E2B85C" stroke-width="1.6"/><rect class="sah" x="182" y="20" width="156" height="70" rx="6" fill="none" stroke="#22D3EE" stroke-width="2.2" style="animation-delay:2s;opacity:0"/><text x="260" y="56" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">Planning</text><path class="saf" d="M260 90 L260 170" stroke="#E2B85C" stroke-width="2" stroke-dasharray="6 6"/><rect x="354" y="20" width="156" height="70" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sah" x="354" y="20" width="156" height="70" rx="6" fill="none" stroke="#22D3EE" stroke-width="2.2" style="animation-delay:4s;opacity:0"/><text x="432" y="42" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">Predictive,</text><text x="432" y="64" fill="#F4F6F8" font-size="17" font-weight="600" text-anchor="middle">Joule</text><path class="saf" d="M432 90 L432 170" stroke="#E2B85C" stroke-width="2" stroke-dasharray="6 6"/><rect x="60" y="170" width="400" height="70" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="2.2"/><text x="260" y="213" fill="#F4F6F8" font-size="22" font-weight="700" text-anchor="middle">SAC model</text><rect x="10" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="65" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">S/4HANA</text><path class="saf" d="M65 400 L170 240" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5" fill="none"/><circle r="5" fill="#22D3EE" style="offset-path:path('M65 400 L170 240');animation:saP 2.2s linear infinite;animation-delay:0.0s;opacity:0" class="sap"/><rect x="140" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="195" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">BW/4HANA</text><path class="saf" d="M195 400 L230 240" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5" fill="none"/><circle r="5" fill="#22D3EE" style="offset-path:path('M195 400 L230 240');animation:saP 2.5s linear infinite;animation-delay:0.4s;opacity:0" class="sap"/><rect x="270" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="325" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Datasphere</text><path class="saf" d="M325 400 L290 240" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5" fill="none"/><circle r="5" fill="#22D3EE" style="offset-path:path('M325 400 L290 240');animation:saP 2.8000000000000003s linear infinite;animation-delay:0.8s;opacity:0" class="sap"/><rect x="400" y="400" width="110" height="56" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="455" y="434" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Excel, SQL</text><path class="saf" d="M455 400 L350 240" stroke="#E2B85C" stroke-width="2" stroke-dasharray="3 7" fill="none"/><circle r="5" fill="#E2B85C" style="offset-path:path('M455 400 L350 240');animation:saP 3.1s linear infinite;animation-delay:1.2000000000000002s;opacity:0" class="sap"/><line x1="30" y1="500" x2="80" y2="500" stroke="#22D3EE" stroke-width="2.4" stroke-dasharray="8 5"/><text x="92" y="506" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">live: data stays in the source</text><line x1="30" y1="534" x2="80" y2="534" stroke="#E2B85C" stroke-width="2" stroke-dasharray="3 7"/><text x="92" y="540" fill="#C9CED6" font-size="17" font-weight="400" text-anchor="start">import: a copy in SAC</text><circle cx="65" cy="392" r="6" fill="#D90429"/></svg><figcaption>A simplified diagram. Available connections depend on the source: some systems support both live and import.</figcaption></figure>

## Live connection or import

Almost everything depends on this choice: speed, security, what the model can do.

**Live connection.** SAC sends a query to the source and the data stays there: in S/4HANA, BW/4HANA, HANA or Datasphere. The source's access rights apply in SAC too. This suits data that must not be copied to the cloud, and models already built in BW or Datasphere.

**Import.** Data is copied into an SAC model on a schedule. This is how you bring in Excel, SQL databases and cloud services. An imported model allows more transformations and planning features, but it is one more copy of the data whose freshness you have to watch.

A practical rule: read SAP data that already has a model in BW or Datasphere live, and use import or planning on Datasphere (Seamless Planning, where plan data is stored in Datasphere and SAC stays the interface) for planning and non-SAP sources. Check SAP's documentation for what your connection type supports: capabilities differ by source.

## Planning: the main reason to choose SAC

Most BI platforms show data. SAC lets you change it: enter a plan, spread a budget down the structure, compare versions, run approvals.

<figure class="bc-sac"><svg viewBox="0 0 520 470" role="img" aria-label="Planning cycle in SAP Analytics Cloud: actuals, forecast, versions and scenarios, approval, approved plan and back to actuals" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes scO{from{offset-distance:0%}to{offset-distance:100%}}.sco{animation:scO 10s linear infinite}@keyframes scF{to{stroke-dashoffset:-30}}.scf{animation:scF 1.4s linear infinite}@keyframes scH0{0%,0%{opacity:0}3%,17%{opacity:1}20%,100%{opacity:0}}.sch0{animation:scH0 10s linear infinite}@keyframes scH1{0%,20%{opacity:0}23%,37%{opacity:1}40%,100%{opacity:0}}.sch1{animation:scH1 10s linear infinite}@keyframes scH2{0%,40%{opacity:0}43%,57%{opacity:1}60%,100%{opacity:0}}.sch2{animation:scH2 10s linear infinite}@keyframes scH3{0%,60%{opacity:0}63%,77%{opacity:1}80%,100%{opacity:0}}.sch3{animation:scH3 10s linear infinite}@keyframes scH4{0%,80%{opacity:0}83%,97%{opacity:1}100%,100%{opacity:0}}.sch4{animation:scH4 10s linear infinite}}.sco{display:none}@media (prefers-reduced-motion:no-preference){.sco{display:inline}}</style><path class="scf" d="M260 52 A184 184 0 1 1 259.99 52" fill="none" stroke="#E2B85C" stroke-opacity=".7" stroke-width="2" stroke-dasharray="10 6"/><rect x="162" y="28" width="196" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch0" x="162" y="28" width="196" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="260" y="58" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Actuals from ERP</text><rect x="318" y="155" width="196" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch1" x="318" y="155" width="196" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="416" y="185" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Forecast</text><rect x="280" y="361" width="176" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch2" x="280" y="361" width="176" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="368" y="391" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Versions, scenarios</text><rect x="64" y="361" width="176" height="48" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="sch3" x="64" y="361" width="176" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="152" y="391" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Approval</text><rect x="6" y="155" width="196" height="48" rx="6" fill="rgba(226,184,92,0.12)" stroke="#E2B85C" stroke-width="1.6"/><rect class="sch4" x="6" y="155" width="196" height="48" rx="6" fill="none" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><text x="104" y="185" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Plan approved</text><circle class="sco" r="8" fill="#D90429" style="offset-path:path('M260 52 A184 184 0 1 1 259.99 52')"/><text x="260" y="258" fill="#F4F6F8" font-size="24" font-weight="700" text-anchor="middle">Budget 2027</text><text x="260" y="286" fill="#8A93A1" font-size="16" font-weight="400" text-anchor="middle">made-up example</text></svg><figcaption>A made-up example. The strength of SAC is that plan, actuals and reports live on one model and do not drift apart across files.</figcaption></figure>

In practice (a made-up example):

1. Last year's actuals come from the ERP into the planning model.
2. An automated forecast creates the starting version for next year.
3. Departments enter their numbers, finance assembles scenarios: base, optimistic, stress.
4. Approval happens inside SAC, with comments on specific cells.
5. The approved version becomes the plan, and plan versus actual in reports runs on the same model.

If today the budget lives in 40 Excel files collected by email, this is where SAC pays off most. I write about bringing financial metrics into one logic on the [financial analytics](/en/financial-analytics/) page.

## When SAC fits and when it does not

| Situation | SAC | What to consider instead |
|---|---|---|
| Company runs S/4HANA or BW, needs reporting and planning | good choice | |
| Budgeting in Excel is the main pain | strong choice | |
| Data already in Datasphere or Business Data Cloud | natural choice | |
| Little SAP, many different sources | weak choice | [Power BI](/en/glossary/power-bi/), Tableau, Qlik |
| Deep self-service analytics for many analysts | partly | Power BI, Tableau |
| Small team and tight budget | often too expensive | Power BI |

## Licensing: what to know up front

SAP publishes exact prices on its site and agrees them in the contract, so here is only the logic. SAC licences differ by role: one for reporting (BI) and one for planning, and planning has levels (from taking part in planning to full model configuration). Predictive and AI features depend on the edition. Before buying, count the roles: who only views, who enters the plan, who builds models. The most common mistake is buying planning "for everyone" when, say, 20 people out of 300 actually enter data.

## How to roll out SAC: 6 steps

1. **Start with the process, not the dashboards.** Describe the reporting or budgeting cycle: who enters and approves what, and when.
2. **Decide where the data lives.** A live connection to BW or Datasphere, import, or Seamless Planning. One model per subject area.
3. **Agree the metrics.** Revenue, margin and cost definitions must be the same for plan and actuals. Otherwise plan versus actual will never reconcile.
4. **Security.** Source rights with a live connection, roles and data access restrictions in SAC models with import. The principle is the same as in the article on [row-level security](/en/insights/row-level-security/).
5. **Pilot one cycle.** For example, the budget of one business line or the monthly management report.
6. **Reconcile and train.** Check key numbers against the ERP, train the people who enter the plan, and only then expand.

## Common mistakes

- Buying SAC "as a Power BI" and not using the planning you are essentially paying for.
- Importing the same SAP data into several models instead of one shared model.
- Different metric definitions in plan and in actuals.
- A live connection to a transactional system without a proper analytic model, and slow reports.
- Planning licences for every user.

## Checklist

- The reporting or budgeting process moving into SAC is described.
- SAP and non-SAP sources are known, with a connection type chosen for each.
- One model per subject area, no duplicates.
- Plan and actual metrics share one definition.
- Licence roles counted against real tasks.
- Security tested as a user.
- Key numbers reconciled with the ERP.

I can help you assess whether you need SAC and plan the rollout without surplus licences: [business intelligence](/en/business-intelligence/), [data architecture](/en/data-architecture/).
