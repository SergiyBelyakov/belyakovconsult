---
title: "What is data mesh and when do you really need it"
description: "Data mesh explained: the four principles, how it differs from a warehouse, lake and data fabric, prerequisites and when you do not need it."
date: 2026-12-11
services: [data-governance, data-architecture, data-strategy]
tags: [data mesh, data product, data owner, data governance, data fabric, data architecture, data warehouse, data lake]
promo:
  hook: "A queue to the data team?"
  tag: "Data mesh: when you really need it"
  cta: "How many requests are waiting for your data team right now?"
---

[Data mesh](/en/glossary/data-mesh/) is an organisational approach to data in which the business domains that create data are accountable for it, rather than one central team. Domains publish data as products on a shared platform under shared rules. It is not a technology and not a product you can buy.

People usually ask about data mesh once the central data team has turned into a queue: dozens of requests, every new report waits for weeks, and the sales team understands sales data better than the analysts do. In the article on [6 levels of data architecture](/en/insights/data-architecture-types/) data mesh sits at the top. Here I look at it on its own: the principles, the prerequisites and, most importantly, when you do not need it.

## What problem data mesh solves

The classic setup: one team collects data from every system into a [warehouse](/en/glossary/data-warehouse/) or a [data lake](/en/glossary/data-lake/) and builds the models and reports. While there are few domains, this is the best option. When there are dozens, three symptoms appear:

- **A queue.** Every change to data goes through one team that cannot keep up.
- **Lost meaning.** Central analysts do not know each domain's business rules as well as the domain itself.
- **Blurred accountability.** A data error is found in a report, but only the source system can fix it, and it knows nothing about the report.

<figure class="bc-mesh"><svg viewBox="0 0 520 712" role="img" aria-label="Top: every domain waits for one central data team and the request queue grows; bottom: domains publish data products themselves on a shared platform under shared rules" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes mmF{to{stroke-dashoffset:-24}}.mmf{animation:mmF 1.2s linear infinite}@keyframes mmQ0{0%,0%{opacity:0;transform:translateY(-10px)}6%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq0{animation:mmQ0 7s ease-out infinite}@keyframes mmQ1{0%,12%{opacity:0;transform:translateY(-10px)}18%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq1{animation:mmQ1 7s ease-out infinite}@keyframes mmQ2{0%,24%{opacity:0;transform:translateY(-10px)}30%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq2{animation:mmQ2 7s ease-out infinite}@keyframes mmQ3{0%,36%{opacity:0;transform:translateY(-10px)}42%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq3{animation:mmQ3 7s ease-out infinite}@keyframes mmQ4{0%,48%{opacity:0;transform:translateY(-10px)}54%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq4{animation:mmQ4 7s ease-out infinite}@keyframes mmQ5{0%,60%{opacity:0;transform:translateY(-10px)}66%,92%{opacity:1;transform:none}100%{opacity:0}}.mmq5{animation:mmQ5 7s ease-out infinite}@keyframes mmU{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}.mmu{animation:mmU 2.4s ease-in-out infinite}}</style><rect x="6" y="6" width="508" height="330" rx="6" fill="rgba(217,4,41,0.04)" stroke="#D90429" stroke-opacity=".45"/><text x="24" y="38" fill="#FF8A9B" font-size="21" font-weight="700" text-anchor="start">One central team</text><rect x="18" y="60" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="74" y="88" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Sales</text><path class="mmf" d="M74 104 L260 186" stroke="#C9CED6" stroke-opacity=".6" stroke-width="1.8" stroke-dasharray="5 6" fill="none"/><rect x="142" y="60" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="198" y="88" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Warehouse</text><path class="mmf" d="M198 104 L260 186" stroke="#C9CED6" stroke-opacity=".6" stroke-width="1.8" stroke-dasharray="5 6" fill="none"/><rect x="266" y="60" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="322" y="88" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Finance</text><path class="mmf" d="M322 104 L260 186" stroke="#C9CED6" stroke-opacity=".6" stroke-width="1.8" stroke-dasharray="5 6" fill="none"/><rect x="390" y="60" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="446" y="88" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">HR</text><path class="mmf" d="M446 104 L260 186" stroke="#C9CED6" stroke-opacity=".6" stroke-width="1.8" stroke-dasharray="5 6" fill="none"/><rect x="170" y="186" width="180" height="56" rx="6" fill="rgba(217,4,41,0.12)" stroke="#D90429" stroke-width="2"/><text x="260" y="220" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Data team</text><rect class="mmq0" x="150" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq1" x="188" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq2" x="226" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq3" x="264" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq4" x="302" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><rect class="mmq5" x="340" y="262" width="30" height="26" rx="4" fill="rgba(217,4,41,0.35)" stroke="#D90429"/><text x="260" y="318" fill="#FF8A9B" font-size="16" font-weight="400" text-anchor="middle">request queue</text><rect x="6" y="352" width="508" height="352" rx="6" fill="rgba(226,184,92,0.04)" stroke="#E2B85C" stroke-opacity=".55"/><text x="24" y="384" fill="#E2B85C" font-size="21" font-weight="700" text-anchor="start">Data mesh</text><rect x="18" y="404" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="74" y="432" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Sales</text><g class="mmu" style="animation-delay:0.0s"><rect x="24" y="478" width="100" height="56" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="1.8"/><text x="74" y="512" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="middle">Orders</text></g><path class="mmf" d="M74 448 L74 478" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><path class="mmf" d="M74 534 L74 572" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><rect x="142" y="404" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="198" y="432" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Warehouse</text><g class="mmu" style="animation-delay:0.5s"><rect x="148" y="478" width="100" height="56" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="1.8"/><text x="198" y="512" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="middle">Stock</text></g><path class="mmf" d="M198 448 L198 478" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><path class="mmf" d="M198 534 L198 572" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><rect x="266" y="404" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="322" y="432" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">Finance</text><g class="mmu" style="animation-delay:1.0s"><rect x="272" y="478" width="100" height="56" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="1.8"/><text x="322" y="512" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="middle">Payments</text></g><path class="mmf" d="M322 448 L322 478" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><path class="mmf" d="M322 534 L322 572" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><rect x="390" y="404" width="112" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><text x="446" y="432" fill="#F4F6F8" font-size="16" font-weight="600" text-anchor="middle">HR</text><g class="mmu" style="animation-delay:1.5s"><rect x="396" y="478" width="100" height="56" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="1.8"/><text x="446" y="512" fill="#F4F6F8" font-size="15" font-weight="600" text-anchor="middle">Headcount</text></g><path class="mmf" d="M446 448 L446 478" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><path class="mmf" d="M446 534 L446 572" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 5"/><rect x="18" y="572" width="484" height="48" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><text x="260" y="603" fill="#F4F6F8" font-size="19" font-weight="700" text-anchor="middle">Shared platform</text><rect x="18" y="634" width="484" height="52" rx="6" fill="rgba(34,211,238,0.08)" stroke="#22D3EE" stroke-width="1.6"/><text x="260" y="667" fill="#7FE3F2" font-size="16" font-weight="600" text-anchor="middle">Shared rules: identifiers, quality, access</text></svg><figcaption>A made-up example. Data mesh removes the queue to one team, but only if domains have data owners and the platform and rules are shared.</figcaption></figure>

## The four principles

Zhamak Dehghani described the approach in 2019 in [an article on Martin Fowler's site](https://martinfowler.com/articles/data-mesh-principles.html) and later in the book "Data Mesh" (2022). There are four principles:

1. **Domain ownership.** Whoever creates the data is accountable for its quality and for making it usable by others. Sales owns order data, the warehouse owns stock.
2. **Data as a product.** A domain does not publish "a table export" but a [data product](/en/glossary/data-product/): with an [owner](/en/glossary/data-owner/), a description, guaranteed quality and freshness, terms of use and a way to access it.
3. **Self-serve data platform.** A shared platform gives domains everything they need to publish products without queuing for IT: storage, compute, a catalogue, access control, monitoring.
4. **Federated computational governance.** Shared rules (identifiers, classification, security, quality) are agreed together and checked automatically on the platform, not by hand in a committee.

<figure class="bc-mesh"><svg viewBox="0 0 520 452" role="img" aria-label="Four principles of data mesh: domain ownership, data as a product, self-serve data platform, federated computational governance; without any of them the approach fails" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes mpH0{0%,0%{opacity:0}4%,21%{opacity:1}25%,100%{opacity:0}}.mph0{animation:mpH0 8s linear infinite}@keyframes mpH1{0%,25%{opacity:0}29%,46%{opacity:1}50%,100%{opacity:0}}.mph1{animation:mpH1 8s linear infinite}@keyframes mpH2{0%,50%{opacity:0}54%,71%{opacity:1}75%,100%{opacity:0}}.mph2{animation:mpH2 8s linear infinite}@keyframes mpH3{0%,75%{opacity:0}79%,96%{opacity:1}100%,100%{opacity:0}}.mph3{animation:mpH3 8s linear infinite}@keyframes mpL{to{stroke-dashoffset:-24}}.mpl{animation:mpL 1.2s linear infinite}}</style><rect x="10" y="14" width="244" height="170" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="mph0" x="10" y="14" width="244" height="170" rx="6" fill="rgba(217,4,41,0.06)" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><circle cx="40" cy="48" r="17" fill="none" stroke="#E2B85C" stroke-width="2"/><text x="40" y="55" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="middle">1</text><text x="66" y="54" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">Domain ownership</text><text x="28" y="118" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">whoever creates the data</text><text x="28" y="140" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">is accountable for it</text><rect x="266" y="14" width="244" height="170" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="mph1" x="266" y="14" width="244" height="170" rx="6" fill="rgba(217,4,41,0.06)" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><circle cx="296" cy="48" r="17" fill="none" stroke="#E2B85C" stroke-width="2"/><text x="296" y="55" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="middle">2</text><text x="322" y="54" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">Data as a product</text><text x="284" y="118" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">owner, description,</text><text x="284" y="140" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">quality, terms of use</text><rect x="10" y="204" width="244" height="170" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.6"/><rect class="mph2" x="10" y="204" width="244" height="170" rx="6" fill="rgba(217,4,41,0.06)" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><circle cx="40" cy="238" r="17" fill="none" stroke="#E2B85C" stroke-width="2"/><text x="40" y="245" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="middle">3</text><text x="66" y="244" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">Self-serve</text><text x="66" y="268" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">platform</text><text x="28" y="308" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">a domain publishes</text><text x="28" y="330" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">without a queue to IT</text><rect x="266" y="204" width="244" height="170" rx="6" fill="rgba(226,184,92,0.08)" stroke="#E2B85C" stroke-width="1.6"/><rect class="mph3" x="266" y="204" width="244" height="170" rx="6" fill="rgba(217,4,41,0.06)" stroke="#D90429" stroke-width="2.6" style="opacity:0"/><circle cx="296" cy="238" r="17" fill="none" stroke="#E2B85C" stroke-width="2"/><text x="296" y="245" fill="#E2B85C" font-size="19" font-weight="700" text-anchor="middle">4</text><text x="322" y="244" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">Federated</text><text x="322" y="268" fill="#F4F6F8" font-size="17" font-weight="700" text-anchor="start">governance</text><text x="284" y="308" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">shared rules, checks</text><text x="284" y="330" fill="#C9CED6" font-size="16" font-weight="400" text-anchor="start">automated</text><path class="mpl" d="M254 99 H266 M254 289 H266 M132 184 V204 M388 184 V204" stroke="#E2B85C" stroke-width="2" stroke-dasharray="4 4"/><rect x="10" y="394" width="500" height="50" rx="6" fill="rgba(217,4,41,0.08)" stroke="#D90429" stroke-width="1.6"/><text x="260" y="425" fill="#FF8A9B" font-size="17" font-weight="600" text-anchor="middle">Drop one principle: back to chaos or back to the queue</text></svg><figcaption>The principles were set out by Zhamak Dehghani. They only work together: each covers the weak spot of another.</figcaption></figure>

The fourth principle is the one that breaks most often. Without it every domain publishes data in its own format with its own codes, and instead of one warehouse you get twenty incompatible ones. I write about building shared rules on the [data governance](/en/data-governance/) page.

## Data mesh, warehouse, lake and data fabric

| Approach | What it is | Who is accountable for data |
|---|---|---|
| Data warehouse | one reporting model built centrally | central team |
| Data lake, lakehouse | one place for raw and prepared data | central team |
| [Data fabric](/en/glossary/data-fabric/) | a layer of metadata and virtual access over existing systems | central team, helped by automation |
| Data mesh | an operating model: domains publish data products | domains, under shared rules |

These approaches are not mutually exclusive. In a data mesh a domain can keep its product in a lakehouse, and the shared platform can run on Microsoft Fabric, Databricks or Snowflake. Technology answers "where and how to store", data mesh answers "who is accountable and how we agree".

## When you need data mesh

Data mesh is justified when several conditions hold at once:

- **Many domains with their own systems and logic.** Ten or more business lines, each with its own sources.
- **The central team has become the bottleneck.** The queue grows even though the team works well.
- **Domains have people who can own data.** Not only a business owner but also a data engineer or analyst inside the domain.
- **There is a budget for a shared platform and the people who run it.**
- **Leadership is ready to change accountability, not only architecture.**

## When you do not need data mesh

The honest answer for most organisations I work with: you do not need data mesh right now.

- **One or two people work with data.** Data mesh adds bureaucracy and no speed.
- **There are no shared reference data and identifiers.** Start with [data governance](/en/glossary/data-governance/) and master data, otherwise domain products will not join up.
- **The problem is data quality at the source.** Decentralisation will not fix it, it will spread it.
- **The goal is "a fashionable architecture".** Data mesh does not solve slow reports. A data model does.

For these organisations the better path is a good [warehouse](/en/glossary/data-warehouse/) or lakehouse, a [semantic model](/en/insights/semantic-model-guide/) and clear data owners. Data owners are also the first step towards data mesh, if you ever need it.

## What a data product looks like: a made-up example

A made-up public sector example. One unit keeps the register of benefit recipients, another runs payments, a third handles citizen requests. The "Recipients" data product from the first unit has:

- an owner and a contact for questions;
- a description of fields and business rules (who counts as an active recipient);
- a freshness guarantee (updated daily by 07:00) and quality metrics (identifier completeness, share of duplicates);
- one person identifier agreed by all domains;
- a way to access it: a table on the platform, role-based rights, a usage log.

The payments unit then builds its own product by joining its data to "Recipients" on the shared identifier, instead of asking the central team for "an export". The logic is the same in business: "Orders", "Stock" and "Payments" products from different departments.

## How to start if data mesh really is due

1. **Pick 2 to 3 pioneer domains** with the longest request queue and people ready to own data.
2. **Agree shared rules** before the first product: identifiers, classification, a minimal product passport.
3. **Build a minimal platform:** storage, catalogue, access, quality checks. Not everything at once.
4. **Publish the first products** and measure: how long it took and who uses them.
5. **Automate the rules** on the platform: schema, quality and classification checks before publishing.
6. **Expand domain by domain,** while the central team gradually becomes the platform team.

## Common mistakes

- Renaming the central team "the platform" and changing nothing about accountability.
- Handing data to domains without shared identifiers and rules.
- Calling any table without an owner and a description a data product.
- Buying "data mesh" as a product from a vendor.
- Starting with all domains at once.

## Readiness checklist

- The central team really is the bottleneck, and the request queue shows it.
- There are at least 2 to 3 domains with people ready to own data.
- Shared identifiers and reference data exist, or there is a plan to create them.
- There is a budget for a shared platform.
- Leadership supports changing accountability.
- A minimal data product passport is defined.

I can help you assess whether data mesh is due and build the data governance it starts from: [data governance](/en/data-governance/), [data architecture](/en/data-architecture/), [data strategy](/en/data-strategy/).
