---
title: "How to plan and build a semantic model: step by step, with a sample"
description: "What to plan before the first table, 10 steps to build a sales semantic model, the measures layer, DAX, RLS, storage mode, Git and quality checks."
date: 2026-12-07
services: [business-intelligence, data-architecture, data-governance]
tags: [semantic model, Power BI, star schema, DAX, date table, RLS, TMDL, Best Practice Analyzer]
promo:
  hook: "A model in 7 steps"
  tag: "Semantic model step by step"
  cta: "How many measures in your model have a description?"
---

Most semantic models get built like this: connect the tables at hand, draw some relationships, write measures for the first report. A year later the model has 300 measures, among them “Margin”, “Margin 2” and “Margin new”, and the report takes a minute to open.

The problem is not DAX and not Power BI. The model was started without a plan. Below: what to plan before the first table, how to assemble the model step by step and how to check that it is good. What a semantic model is and which kinds exist, I covered separately: [semantic model: types, purpose and how to build one](/en/insights/semantic-model-guide/).

Here is the sample we are heading for: a made-up “Sales” model, assembled in the order it is worth building.

<figure class="bc-sem"><svg viewBox="0 0 520 1010" role="img" aria-label="A sample sales semantic model assembles step by step: facts, date table, dimensions with relationships, measures, hierarchies, an RLS role and a quality badge" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@keyframes sbIn{0%{opacity:0}100%{opacity:1}}@media (prefers-reduced-motion:no-preference){@keyframes sbS0{0%,0.0%{opacity:0;transform:translateY(8px)}2.5%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS0{animation:sbS0 24s ease-out infinite}@keyframes sbC0{0%,0.0%{opacity:0}1.5%,13.3%{opacity:1}14.3%,100%{opacity:0}}.sbC0{animation:sbC0 24s linear infinite}@keyframes sbS1{0%,14.3%{opacity:0;transform:translateY(8px)}16.8%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS1{animation:sbS1 24s ease-out infinite}@keyframes sbC1{0%,14.3%{opacity:0}15.8%,27.6%{opacity:1}28.6%,100%{opacity:0}}.sbC1{animation:sbC1 24s linear infinite}@keyframes sbS2{0%,28.6%{opacity:0;transform:translateY(8px)}31.1%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS2{animation:sbS2 24s ease-out infinite}@keyframes sbC2{0%,28.6%{opacity:0}30.1%,41.9%{opacity:1}42.9%,100%{opacity:0}}.sbC2{animation:sbC2 24s linear infinite}@keyframes sbS3{0%,42.9%{opacity:0;transform:translateY(8px)}45.4%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS3{animation:sbS3 24s ease-out infinite}@keyframes sbC3{0%,42.9%{opacity:0}44.4%,56.1%{opacity:1}57.1%,100%{opacity:0}}.sbC3{animation:sbC3 24s linear infinite}@keyframes sbS4{0%,57.1%{opacity:0;transform:translateY(8px)}59.6%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS4{animation:sbS4 24s ease-out infinite}@keyframes sbC4{0%,57.1%{opacity:0}58.6%,70.4%{opacity:1}71.4%,100%{opacity:0}}.sbC4{animation:sbC4 24s linear infinite}@keyframes sbS5{0%,71.4%{opacity:0;transform:translateY(8px)}73.9%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS5{animation:sbS5 24s ease-out infinite}@keyframes sbC5{0%,71.4%{opacity:0}72.9%,84.7%{opacity:1}85.7%,100%{opacity:0}}.sbC5{animation:sbC5 24s linear infinite}@keyframes sbS6{0%,85.7%{opacity:0;transform:translateY(8px)}88.2%,94%{opacity:1;transform:none}98%,100%{opacity:0}}.sbS6{animation:sbS6 24s ease-out infinite}@keyframes sbC6{0%,85.7%{opacity:0}87.2%,99.0%{opacity:1}100.0%,100%{opacity:0}}.sbC6{animation:sbC6 24s linear infinite}@keyframes sbF{to{stroke-dashoffset:-24}}.sbf{animation:sbF 1.1s linear infinite}.sbFinal{display:none}@keyframes sbG{0%,100%{opacity:.35}50%{opacity:1}}.sbg{animation:sbG 1.6s ease-in-out infinite}}@media (prefers-reduced-motion:reduce){.sbCap{display:none}}.sbC0{opacity:0}.sbC1{opacity:0}.sbC2{opacity:0}.sbC3{opacity:0}.sbC4{opacity:0}.sbC5{opacity:0}.sbC6{opacity:0}@media (prefers-reduced-motion:reduce){.sbC0{opacity:0}.sbC1{opacity:0}.sbC2{opacity:0}.sbC3{opacity:0}.sbC4{opacity:0}.sbC5{opacity:0}.sbC6{opacity:0}}</style><g class="sbS0"><rect x="150" y="290" width="220" height="254" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><text x="164" y="320" fill="#F4F6F8" font-size="22" font-weight="700">Sales</text><line x1="150" y1="332" x2="370" y2="332" stroke="#E2B85C" stroke-opacity=".5"/><text x="164" y="358" fill="#8A93A1" font-size="18">Date (key)</text><text x="164" y="384" fill="#8A93A1" font-size="18">Product (key)</text><text x="164" y="410" fill="#8A93A1" font-size="18">Customer (key)</text><text x="164" y="436" fill="#8A93A1" font-size="18">Store (key)</text><text x="164" y="462" fill="#C9CED6" font-size="18">Quantity</text><text x="164" y="488" fill="#C9CED6" font-size="18">Net amount</text><text x="260.0" y="530" fill="#E2B85C" font-size="16" font-weight="600" text-anchor="middle">1 row = receipt line</text></g><g class="sbS1"><rect x="10" y="64" width="205" height="182" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="24" y="94" fill="#F4F6F8" font-size="22" font-weight="700">Date</text><line x1="10" y1="106" x2="215" y2="106" stroke="#C9CED6" stroke-opacity=".5"/><text x="24" y="132" fill="#C9CED6" font-size="18">Date</text><text x="24" y="158" fill="#C9CED6" font-size="18">Month</text><text x="24" y="184" fill="#C9CED6" font-size="18">Year</text><rect x="123" y="76" width="84" height="24" rx="4" fill="rgba(226,184,92,0.18)"/><text x="165.0" y="93" fill="#E2B85C" font-size="13" font-weight="600" text-anchor="middle">date table</text><g><path class="sbf" d="M112 246 L180 290" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="180" cy="290" r="5" fill="#E2B85C"/><text x="100" y="270" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="190" y="284" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g></g><g class="sbS2"><rect x="305" y="64" width="205" height="182" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="319" y="94" fill="#F4F6F8" font-size="22" font-weight="700">Product</text><line x1="305" y1="106" x2="510" y2="106" stroke="#C9CED6" stroke-opacity=".5"/><text x="319" y="132" fill="#C9CED6" font-size="18">Product</text><text x="319" y="158" fill="#C9CED6" font-size="18">Category</text><text x="319" y="184" fill="#C9CED6" font-size="18">Brand</text><rect x="10" y="586" width="205" height="154" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="24" y="616" fill="#F4F6F8" font-size="22" font-weight="700">Customer</text><line x1="10" y1="628" x2="215" y2="628" stroke="#C9CED6" stroke-opacity=".5"/><text x="24" y="654" fill="#C9CED6" font-size="18">Customer</text><text x="24" y="680" fill="#C9CED6" font-size="18">Segment</text><rect x="305" y="586" width="205" height="154" rx="6" fill="rgba(255,255,255,0.05)" stroke="#C9CED6" stroke-width="2"/><text x="319" y="616" fill="#F4F6F8" font-size="22" font-weight="700">Store</text><line x1="305" y1="628" x2="510" y2="628" stroke="#C9CED6" stroke-opacity=".5"/><text x="319" y="654" fill="#C9CED6" font-size="18">Store</text><text x="319" y="680" fill="#C9CED6" font-size="18">Region</text><g><path class="sbf" d="M408 246 L340 290" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="340" cy="290" r="5" fill="#E2B85C"/><text x="420" y="270" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="330" y="284" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g><g><path class="sbf" d="M112 586 L180 544" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="180" cy="544" r="5" fill="#E2B85C"/><text x="98" y="574" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="192" y="562" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g><g><path class="sbf" d="M408 586 L340 544" stroke="#E2B85C" stroke-width="2.4" stroke-dasharray="7 5" fill="none"/><circle cx="340" cy="544" r="5" fill="#E2B85C"/><text x="422" y="574" fill="#E2B85C" font-size="20" font-weight="700" text-anchor="middle">1</text><text x="328" y="562" fill="#E2B85C" font-size="22" font-weight="700" text-anchor="middle">*</text></g></g><g class="sbS3"><rect x="30" y="786" width="460" height="150" rx="6" fill="rgba(226,184,92,0.10)" stroke="#E2B85C" stroke-width="2"/><text x="44" y="816" fill="#F4F6F8" font-size="22" font-weight="700">_Measures</text><line x1="30" y1="828" x2="490" y2="828" stroke="#E2B85C" stroke-opacity=".5"/><path d="M44.0 842 h14 l4 4 h16 v14 h-34 z" fill="none" stroke="#E2B85C" stroke-width="1.6"/><text x="86.0" y="858" fill="#F4F6F8" font-size="18" font-weight="600">Sales</text><text x="52.0" y="888" fill="#C9CED6" font-size="17">∑ Revenue</text><text x="52.0" y="914" fill="#C9CED6" font-size="17">∑ Quantity</text><path d="M197.33333333333334 842 h14 l4 4 h16 v14 h-34 z" fill="none" stroke="#E2B85C" stroke-width="1.6"/><text x="239.33333333333334" y="858" fill="#F4F6F8" font-size="18" font-weight="600">Margin</text><text x="205.33333333333334" y="888" fill="#C9CED6" font-size="17">∑ Margin</text><text x="205.33333333333334" y="914" fill="#C9CED6" font-size="17">∑ Margin %</text><path d="M350.6666666666667 842 h14 l4 4 h16 v14 h-34 z" fill="none" stroke="#E2B85C" stroke-width="1.6"/><text x="392.6666666666667" y="858" fill="#F4F6F8" font-size="18" font-weight="600">Time</text><text x="358.6666666666667" y="888" fill="#C9CED6" font-size="17">∑ Revenue PY</text><text x="358.6666666666667" y="914" fill="#C9CED6" font-size="17">∑ Δ vs PY</text><path class="sbf" d="M260 740 V786" stroke="#E2B85C" stroke-width="2" stroke-dasharray="5 5"/></g><g class="sbS4"><rect x="18" y="204" width="189" height="32" rx="4" fill="rgba(34,211,238,0.12)" stroke="#22D3EE"/><text x="112.5" y="226" fill="#7FE3F2" font-size="15" font-weight="600" text-anchor="middle">Year › Quarter › Month</text><rect x="313" y="204" width="189" height="32" rx="4" fill="rgba(34,211,238,0.12)" stroke="#22D3EE"/><text x="407.5" y="226" fill="#7FE3F2" font-size="15" font-weight="600" text-anchor="middle">Category › Product</text></g><g class="sbS5"><rect x="313" y="698" width="189" height="32" rx="4" fill="rgba(217,4,41,0.18)" stroke="#D90429" stroke-width="1.8"/><rect x="325" y="712" width="12" height="10" rx="2" fill="#D90429"/><path d="M327 712 v-3 a4 4 0 0 1 8 0 v3" fill="none" stroke="#D90429" stroke-width="2"/><text x="345" y="720" fill="#FF8A9B" font-size="15" font-weight="700">Role “Region”</text></g><g class="sbS6"><rect x="160" y="8" width="200" height="44" rx="22" fill="rgba(226,184,92,0.16)" stroke="#E2B85C" stroke-width="2"/><circle class="sbg" cx="186" cy="30" r="11" fill="#E2B85C"/><path d="M180 30 l4 4 l8 -8" stroke="#14161c" stroke-width="2.6" fill="none"/><text x="276" y="37" fill="#F4F6F8" font-size="18" font-weight="700" text-anchor="middle">Certified</text></g><circle cx="170" cy="958" r="6" fill="#5A6475"/><circle class="sbS0" cx="170" cy="958" r="6" fill="#E2B85C"/><circle cx="200" cy="958" r="6" fill="#5A6475"/><circle class="sbS1" cx="200" cy="958" r="6" fill="#E2B85C"/><circle cx="230" cy="958" r="6" fill="#5A6475"/><circle class="sbS2" cx="230" cy="958" r="6" fill="#E2B85C"/><circle cx="260" cy="958" r="6" fill="#5A6475"/><circle class="sbS3" cx="260" cy="958" r="6" fill="#E2B85C"/><circle cx="290" cy="958" r="6" fill="#5A6475"/><circle class="sbS4" cx="290" cy="958" r="6" fill="#E2B85C"/><circle cx="320" cy="958" r="6" fill="#5A6475"/><circle class="sbS5" cx="320" cy="958" r="6" fill="#E2B85C"/><circle cx="350" cy="958" r="6" fill="#5A6475"/><circle class="sbS6" cx="350" cy="958" r="6" fill="#E2B85C"/><text class="sbCap sbC0" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">1. Facts at one grain</text><text class="sbCap sbC1" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">2. A date table with no gaps</text><text class="sbCap sbC2" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">3. Dimensions, 1:* relationships, one way</text><text class="sbCap sbC3" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">4. A separate measures table with folders</text><text class="sbCap sbC4" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">5. Hierarchies for drill-down</text><text class="sbCap sbC5" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">6. RLS role: a region sees its own</text><text class="sbCap sbC6" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">7. Reconciled with source and certified</text><text class="sbFinal" x="260" y="992" fill="#F4F6F8" font-size="21" font-weight="700" text-anchor="middle">Sample “Sales” model: 7 steps</text></svg><figcaption>Made-up example. The model assembles in the order it is worth building: facts, date, dimensions, measures, hierarchies, security, checks.</figcaption></figure>

## Plan first: five documents before the first table

A plan takes a day or two and saves months of rework. This is what goes into it.

**1. Questions and decisions.** Write down 10 to 20 questions the model must answer: “what is the margin by category this month against last year”, “which stores are behind plan”. Each question is a future measure plus a set of dimensions.

**2. A measure dictionary.** For each metric: a name for people, the formula in words, the source, the owner, the format. If two managers calculate margin differently, you see it here, not in a meeting after launch.

| Measure | Formula in words | Source | Owner | Format |
|---|---|---|---|---|
| Revenue | sum of receipt lines excluding VAT and returns | point of sale system | CFO | currency, no decimals |
| Margin % | (revenue minus cost) / revenue | point of sale, accounting | CFO | percent, 1 decimal |
| Average basket | revenue / number of receipts | point of sale system | commercial director | currency |

Made-up example. The formula in words matters more than DAX: it shows what was agreed.

**3. A bus matrix of processes and dimensions.** Rows are business processes that will become fact tables, columns are shared dimensions. A tick means the process is analysed by that dimension.

| Process (fact) | Date | Product | Customer | Store | Manager |
|---|---|---|---|---|---|
| Sales | ✓ | ✓ | ✓ | ✓ | ✓ |
| Returns | ✓ | ✓ | ✓ | ✓ | |
| Stock | ✓ | ✓ | | ✓ | |
| Sales plan | ✓ (month) | ✓ (category) | | ✓ | ✓ |

Made-up example. The matrix shows two things at once. Date, Product and Store are shared, so you build them once for all facts. The plan is set by month and category, so you cannot join it to daily sales directly.

**4. The grain of each fact table.** One sentence: “one sales row is one receipt line”. A wrong grain breaks every number downstream, and it is the most expensive thing to fix.

**5. Non-functional requirements.** Who looks and what each person may see (future RLS roles), how fresh the data must be, how many rows over a few years. The storage mode below follows from this.

## Building it: 10 steps on the “Sales” model

The example is made up and in Power BI. For Analysis Services Tabular the steps are the same.

### Step 1. Source: warehouse views, not files

Take data from warehouse tables or views where it is already cleaned. In Power Query keep only renaming, types and filters the engine can push to the source ([query folding](/en/glossary/query-folding/)). Complex transformations inside a report model quickly become one more version of the truth.

### Step 2. A fact table at one grain

The fact holds only dimension keys and numbers: quantity, amount, cost. Text descriptions (product name, store address) live in dimensions. Integer keys keep the model smaller and faster.

### Step 3. Dimensions: one row per key

Check key uniqueness in every dimension before creating a relationship. A duplicate key in a lookup gives either a relationship error or many-to-many and doubled numbers. Where history matters (a customer moved to another manager), you need a type 2 [slowly changing dimension](/en/glossary/slowly-changing-dimension/).

### Step 4. The date table

A separate dimension with every day and no gaps, from the first to the last fact date, marked as a [date table](/en/glossary/date-table/). Columns: date, month, month number for sorting, quarter, year, fiscal year if it differs.

If the fact has several dates (order and shipment), only one relationship to the date table is active. The other is inactive and switched on inside a measure with `USERELATIONSHIP`.

### Step 5. Relationships: one to many, filtering one way

Each dimension filters the fact, in that direction only. Bidirectional filters and many-to-many only where there is no other way, with a comment on why. Hide the keys in facts: users take fields from dimensions.

### Step 6. The measures layer

Create a separate table for measures and organise them in display folders. Base measures first, then derived ones that reference them:

```
Revenue = SUM ( 'Sales'[Net amount] )

Cost = SUM ( 'Sales'[Cost] )

Margin = [Revenue] - [Cost]

Margin % = DIVIDE ( [Margin], [Revenue] )

Revenue PY =
CALCULATE (
    [Revenue],
    SAMEPERIODLASTYEAR ( 'Date'[Date] )
)
```

Rules that pay off:

- **Explicit measures instead of implicit sums.** Hide numeric fact columns so reports never show “Sum of Net amount”.
- **Business names**, no technical prefixes. “Margin %”, not “m_pct_2”.
- **A format and a description on every measure.** The description is seen by users and by the AI assistant answering questions over the model.
- **Calculation groups** when the same variants are needed for many measures: year to date, prior year, change against prior year. One group with three items instead of 30 near-identical measures. Power BI Desktop lets you author them right in the model view.

### Step 7. Hierarchies, sorting, names

Hierarchies “Year › Quarter › Month” and “Category › Product” give drill-down in one click. Sort the month name by month number, or April comes first. Hide technical columns and name the rest the way the company talks.

### Step 8. Security

[RLS](/en/insights/row-level-security/) roles for rows (a regional manager sees their region) and [OLS](/en/glossary/object-level-security/) for sensitive tables or columns. Test each role as a test user and reconcile: the sum over all roles equals the overall total.

### Step 9. Storage mode and refresh

- **[Import](/en/glossary/import-mode/)** with [incremental refresh](/en/glossary/incremental-refresh/) fits most models: fast and predictable.
- **[DirectQuery](/en/glossary/directquery/)** where you need freshness in minutes, at the cost of speed and source load.
- **[Direct Lake](/en/glossary/direct-lake/)** in Microsoft Fabric reads Delta tables from OneLake without a separate import.
- **Aggregations** for very large facts: some queries hit a summary table, details go to the source.

### Step 10. Code, environments, publishing

Store the model as a [PBIP project with TMDL](/en/glossary/pbip-tmdl/) in Git: changes are visible line by line and can be reviewed before merging. Power BI Desktop has a TMDL view where you edit the model as text. Publish through a [deployment pipeline](/en/glossary/deployment-pipeline/) with development, test and production stages. Mark the finished, checked model as certified, and build “thin” reports on top of it.

## How to check the model is good

**Reconcile the numbers.** Take 5 to 10 key measures and reconcile them with the source or signed-off reports over several periods. Record the result: measure, period, source value, model value, difference, explanation.

**Speed.** DAX Studio shows how long a query spent in the storage engine and the formula engine. VertiPaq Analyzer shows which columns take the most space. The usual culprit is a high [cardinality](/en/glossary/cardinality/) column, such as a timestamp to the second or a transaction id nobody filters by.

**Rules.** Best Practice Analyzer in Tabular Editor checks the model for dozens of common issues: bidirectional relationships, measures without a format, visible keys, floating point types. In Microsoft Fabric you can run the same from a notebook with the semantic-link-labs library.

**Security.** View as each role and reconcile the sums across roles with the total.

This is the difference between a model built without a plan and one built by the steps above:

<figure class="bc-sem"><svg viewBox="0 0 520 872" role="img" aria-label="A bad model with spaghetti of bidirectional relationships versus a clean star" style="width:100%;height:auto;max-width:620px;display:block;margin:0 auto;font-family:Inter,Arial,sans-serif"><style>@media (prefers-reduced-motion:no-preference){@keyframes sgF{to{stroke-dashoffset:-20}}.sgf{animation:sgF .9s linear infinite}@keyframes sgR{to{stroke-dashoffset:20}}.sgr{animation:sgR .9s linear infinite}@keyframes sgP{0%,100%{opacity:.4}50%{opacity:1}}.sgp{animation:sgP 1.4s ease-in-out infinite}}</style><rect x="6" y="6" width="508" height="420" rx="6" fill="rgba(217,4,41,0.05)" stroke="#D90429" stroke-opacity=".5"/><text x="24" y="40" fill="#FF8A9B" font-size="22" font-weight="700">Bad: “spaghetti”</text><path class="sgf" d="M80 110 L420 100" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L420 100" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M80 110 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M80 110 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M420 100 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M420 100 L90 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M420 100 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M420 100 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M90 290 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M90 290 L430 290" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M80 110 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M80 110 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M420 100 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M420 100 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M90 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M90 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><path class="sgf" d="M430 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="6 4"/><path class="sgr" d="M430 290 L255 200" stroke="#C86A7E" stroke-width="1.8" stroke-dasharray="3 9" stroke-opacity=".7"/><rect x="16.0" y="88.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="80" y="116" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Excel</text><rect x="356.0" y="78.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="420" y="106" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Report 1</text><rect x="26.0" y="268.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="90" y="296" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Report 2</text><rect x="366.0" y="268.0" width="128" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="430" y="296" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Lookup</text><rect x="180.0" y="165.0" width="150" height="70" rx="6" fill="#14161c" stroke="#D90429" stroke-width="2"/><text x="255" y="206" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">All in one</text><g class="sgp"><circle cx="255" cy="138" r="13" fill="#D90429"/><text x="255" y="144" fill="#fff" font-size="16" font-weight="700" text-anchor="middle">↔</text></g><text x="260" y="356" fill="#FF8A9B" font-size="18" text-anchor="middle">✕ Bidirectional relationships</text><text x="260" y="382" fill="#FF8A9B" font-size="18" text-anchor="middle">✕ A 140-column table</text><text x="260" y="408" fill="#FF8A9B" font-size="18" text-anchor="middle">✕ Measures in reports</text><rect x="6" y="446" width="508" height="420" rx="6" fill="rgba(226,184,92,0.05)" stroke="#E2B85C" stroke-opacity=".6"/><text x="24" y="480" fill="#E2B85C" font-size="22" font-weight="700">Good: “star”</text><path class="sgf" d="M176 558 L185 606" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="185" cy="606" r="5" fill="#E2B85C"/><path class="sgf" d="M344 558 L335 606" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="335" cy="606" r="5" fill="#E2B85C"/><path class="sgf" d="M176 714 L185 666" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="185" cy="666" r="5" fill="#E2B85C"/><path class="sgf" d="M344 714 L335 666" stroke="#E2B85C" stroke-width="2.2" stroke-dasharray="6 5"/><circle cx="335" cy="666" r="5" fill="#E2B85C"/><rect x="44" y="514" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="110" y="542" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Date</text><rect x="344" y="514" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="410" y="542" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Product</text><rect x="44" y="714" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="110" y="742" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Customer</text><rect x="344" y="714" width="132" height="44" rx="6" fill="#14161c" stroke="#C9CED6" stroke-width="1.5"/><text x="410" y="742" fill="#F4F6F8" font-size="18" font-weight="600" text-anchor="middle">Store</text><rect x="185" y="606" width="150" height="60" rx="6" fill="rgba(226,184,92,0.14)" stroke="#E2B85C" stroke-width="2"/><text x="260" y="643" fill="#F4F6F8" font-size="20" font-weight="700" text-anchor="middle">Sales</text><text x="260" y="796" fill="#E2B85C" font-size="18" text-anchor="middle">✓ 1:*, filter one way</text><text x="260" y="822" fill="#E2B85C" font-size="18" text-anchor="middle">✓ Narrow facts, descriptive dimensions</text><text x="260" y="848" fill="#E2B85C" font-size="18" text-anchor="middle">✓ Measures in the model, described</text></svg><figcaption>Made-up example. On the left a filter can reach a table by several paths, and the number depends on which. On the right there is one path.</figcaption></figure>

## Signs of a bad model

- Measures called “Margin 2”, “Margin new”, “Margin (do not touch)”.
- A wide table with a hundred columns instead of facts and dimensions.
- Bidirectional relationships “just in case”.
- Logic in visuals and page filters instead of measures.
- Keys and technical columns visible to users.
- No owner and no measure descriptions.
- The model lives only in a file on someone’s laptop.

## Checklist: the model is ready to publish

- A measure dictionary with formulas in words and owners exists.
- The grain of each fact table is written in one sentence.
- A star schema, dimension keys are unique.
- The date table has no gaps and is marked.
- Relationships are one to many, filtering one way; exceptions are explained.
- Measures sit in a separate table with folders, formats and descriptions; numeric columns are hidden.
- RLS roles are tested, sums across roles match the total.
- The storage mode fits freshness and volume requirements.
- The model is in Git, deployed through stages.
- Key measures are reconciled with the source, Best Practice Analyzer shows no critical issues.

## Where to start

If you already have a model, run Best Practice Analyzer and VertiPaq Analyzer on it. Within an hour you have a list of what to fix first. If there is no model yet, start with the measure dictionary: it is the cheapest step and saves the most later.

More on where the model sits in the architecture: [star schema](/en/insights/star-schema/), [OLAP cubes](/en/insights/olap-cubes/), [BI architecture options](/en/insights/bi-architecture-options/). I can help plan a model or audit an existing one: [business intelligence](/en/business-intelligence/), [data architecture](/en/data-architecture/). Terms are in the [glossary](/en/glossary/).

How many measures in your model have a description?
