---
title: "BI architecture on Tableau: 4 options and practices that pay off"
description: "Workbooks, Tableau Server with a warehouse, Tableau Cloud with a cloud warehouse and Tableau Next: pros, cons and when to pick each."
date: 2026-12-03
services: [business-intelligence, data-architecture]
tags: [BI, data architecture, Tableau, Tableau Cloud, Tableau Server, Tableau Next, data warehouse, semantic layer]
promo:
  hook: "4 BI architectures on Tableau"
  tag: "Pros, cons and when to pick each"
  cta: "How many copies of one table live in your workbooks?"
---

Good-looking dashboards come quickly in Tableau. The problems come later: revenue differs between two workbooks, nightly extract refreshes do not finish by morning, and a regional sales team gets its own copy of a report because otherwise it would see someone else's data. Usually this is not a flaw of Tableau. It is a consequence of the architecture behind the dashboards.

Below are the four options I see most often: what each does well, what it does badly, when to choose it and when to outgrow it. They are not mutually exclusive: companies move from the first to the second or third, and large organisations often live in a hybrid. At the end: Tableau practices that pay off with any architecture. A general comparison of architectures using Power BI is in a separate piece: [BI architecture: four options](/en/insights/bi-architecture-options/).

## In short

| | Workbooks with their own data | Tableau Server and a classic warehouse | Tableau Cloud and a cloud warehouse | Tableau Next on Data 360 |
|---|---|---|---|---|
| Time to start | days | months | weeks or months | weeks or months |
| Scale | small | medium to large | large | large |
| Main strength | speed | control and one version of the truth | no servers of your own, scales on demand | semantic layer and agents next to the CRM |
| Main risk | several versions of one number | administering and upgrading servers | on-premises data needs Bridge | dependence on Salesforce, a new platform |
| Fits | a pilot, one team | regulated sectors, data must stay in your perimeter | many sources, several teams | companies already living in Salesforce |

The table is a rough guide. Real timelines and costs depend on the number of sources, their quality, volumes and the team.

## 1. Workbooks with their own data

**What it looks like.** An analyst connects Tableau Desktop to the accounting system, the CRM and Excel files, builds the data model inside the workbook, creates an extract and publishes everything together to Tableau Cloud or Server. Each workbook has its own embedded data source and its own refresh schedule.

**Pros**

- The first dashboard in a few days, with no separate data infrastructure.
- The analyst decides what to connect, and the business sees results quickly.
- The cheapest way to test whether analytics is needed at all.

**Cons**

- Logic and calculated fields are scattered across workbooks. The same indicator is calculated differently in two of them.
- Ten workbooks pull ten extracts of the same table and hit the source ten times.
- Row-level security has to be repeated in every workbook, so it is often replaced with copies of reports.
- The model and calculations depend on one person.

**When to choose it.** A pilot, one team, a few sources, testing a hypothesis before investing in a warehouse.

**Signs it is time to move on.** Two versions of one number in a meeting. The same calculated field copied into five workbooks. Extract refreshes still queued in the morning. Why fixing sources inside BI is a bad idea is covered separately: [BI should not be the place where source systems are repaired](/en/insights/bi-is-not-for-fixing-sources/).

## 2. Tableau Server and a classic warehouse

**What it looks like.** Tableau Server runs on your own servers or private cloud. Source data goes through scheduled ETL into a relational warehouse arranged as a star schema. On top of the warehouse, analysts publish shared published data sources, and workbooks connect to those rather than to tables directly.

**Pros**

- Data and reports stay inside your perimeter. This is often the deciding argument for banks, the public sector and healthcare.
- One version of the truth: indicators are defined in the warehouse and the published data source.
- Full control over versions, refresh schedules and integration with corporate sign-in.
- The Enterprise edition adds Data Management (catalogue, lineage, Prep Conductor, virtual connections) and Advanced Management (activity log, Content Migration Tool).

**Cons**

- Servers, version upgrades, backups and monitoring are on your team.
- New features reach Tableau Cloud first or only. Some agentic features on Server are available only in the Server+ edition.
- Every change to an indicator goes through the data team, so a new indicator takes weeks.

**When to choose it.** Regulated sectors, requirements to keep data in your own perimeter, stable processes where accuracy and reproducibility matter more than speed of change.

## 3. Tableau Cloud and a cloud warehouse

**What it looks like.** Tableau Cloud runs as a service, with no servers to manage. Data is loaded into a cloud warehouse (Snowflake, BigQuery, Databricks, Redshift) and transformed inside it, often as code in dbt. Tableau connects live or uses extracts, and data that stays on your own servers reaches the cloud through Tableau Bridge.

**Pros**

- No Tableau servers of your own; upgrades arrive automatically.
- A live connection to a cloud warehouse gives fresh data without copies, and compute scales on the warehouse side.
- Virtual connections with data policies define row access once for all workbooks.
- New capabilities (Tableau Pulse, Tableau Agent, Tableau Studio) appear here first.

**Cons**

- The cloud warehouse bill depends on queries: a live dashboard opened by hundreds of people sends hundreds of queries.
- On-premises data needs Tableau Bridge, which has to be deployed, scaled and monitored.
- Data and reports leave your infrastructure, so security, storage region and regulatory requirements need thought.
- Agentic features and Tableau Knowledge are only in the higher editions (Cloud+ and the Tableau+ bundle).

**When to choose it.** Many sources, fast-growing volumes, several teams consuming the same data, and no wish to run your own servers.

## 4. Tableau Next on Data 360

**What it looks like.** Tableau Next is built on the Salesforce platform. Data lives in Data 360 (formerly Data Cloud), and on top of it sits the Tableau Semantics layer: a data model with business definitions, fields and calculations. Above that come metrics, visualisations, dashboards and Agentforce agents that help build analysis and answer questions.

**Pros**

- The semantic layer defines an indicator once for people, dashboards and agents.
- Analytics next to the CRM: dashboard actions can trigger Salesforce Flow processes.
- Tableau Cloud, Server and Desktop can connect to Tableau Semantics models through a dedicated connector, so some users can stay in familiar tools.

**Cons**

- Tableau Next comes only in the Tableau+ bundle, and data must be Data 360 objects. For companies outside Salesforce this is a large new platform.
- The product is young: features ship monthly, and some are still in beta.
- Agents answer only as well as the data is described. Without a clean foundation and indicator definitions, they confidently repeat the same discrepancies.

**When to choose it.** The company already works in Salesforce, customer data is gathered in Data 360, and the goal is analytics and agents inside sales and service workflows. Start with a pilot in one subject area.

## How to choose: five questions

1. **Where must the data live?** If a regulator or security policy rules out the cloud, the choice between Tableau Server and Server+ is already made.
2. **Who will run the servers?** Tableau Server without an administrator is worse than Tableau Cloud with the same data.
3. **How fresh must the data be?** If decisions are made weekly, a live connection only adds queries and cost.
4. **Does the business live in Salesforce?** If so, Tableau Next is worth considering. If not, a cloud warehouse with Tableau Cloud is usually the simpler path.
5. **What are the reproducibility requirements?** Financial and regulatory reporting needs history in the warehouse, not just the current state in an extract.

If you are still choosing the platform rather than the architecture, start with the [BI platform comparison map](/en/insights/which-bi-platform-to-choose/).

## How Tableau gets data: which method when

| Method | Pros | Cons | When to choose |
|---|---|---|---|
| Extract (Hyper) | fast queries, no daytime load on the source | data is fresh only after a refresh, a copy of the data | the default for most dashboards |
| Incremental extract | only new rows are refreshed | changes to older rows need watching | large fact tables that only grow |
| Live connection | always current data, no copy | every action in the dashboard queries the source | a fast cloud warehouse, need for fresh data |
| Published data source | one model and one set of calculations for many workbooks | changes need planning because every workbook depends on them | shared indicators for a subject area |
| Virtual connection | row access is defined once in a data policy | needs an edition with Data Management | many workbooks over the same tables with different access |

## Tableau practices that pay off with any architecture

**Model**

- **Star schema in the warehouse, not in the workbook.** Prepare facts and dimensions before Tableau, and in Tableau combine them with logical-layer relationships rather than heavy joins.
- **Keep custom SQL to a minimum.** Custom SQL stops Tableau from optimising queries and hides logic from the catalogue.
- **Only the fields and detail you need.** Hide unused fields before extracting, aggregate extracts to the level you need, filter at the data source.

**Shared sources and indicators**

- **One published data source per subject area** and thin workbooks on top. Calculated fields that define an indicator live in the source, not in each workbook.
- **Certify trusted sources** and set data quality warnings so users know what to rely on.
- **Row-level security in one place:** USERNAME() or ISMEMBEROF() filters in the published data source, or data policies in a virtual connection. Not a copy of the report for each region.

**Performance**

- **Check workbooks with Tableau's own tools:** Workbook Optimizer flags common problems, and Performance Recording shows what exactly is slow.
- **Fewer sheets and quick filters per dashboard.** Filters set to "only relevant values" run a separate query each time.
- **Refresh schedules driven by business need,** not "hourly just in case". Refresh large tables incrementally.

**Development and release**

- **Separate projects or sites for development, test and production,** and content moved between them (Content Migration Tool in Advanced Management, or the REST API).
- **Automation with the REST API and the Tableau Server Client library:** publishing, permissions, refresh checks. Workbook .twb files are XML, so you can keep them in Git and compare versions.
- **Revision history turned on,** so you can restore a previous version of a workbook or data source after a bad change.

**Operations**

- **Monitor refreshes and usage:** Admin Insights in Tableau Cloud, the activity log, view statistics. You should see refresh failures before the managing director does in the morning.
- **Clean up unused content.** Workbooks nobody has opened in six months still refresh and confuse users.
- **An owner for every published data source and a short description of indicators.** The catalogue and lineage show which workbooks will break if a table changes.

## Common mistakes

- Every workbook with its own extract of the same table. Numbers diverge and the server is busy refreshing.
- A live connection straight to the accounting system. The dashboard is slow and accounting complains about a sluggish system.
- A copy of the report for each region instead of row-level security.
- Buying a higher edition for the agents while indicators are still undefined. The agent will just show the same discrepancy faster.
- Moving dashboards to Tableau Cloud without planning Tableau Bridge for on-premises data.

## Where to start

Count how many workbooks pull the same sales table into their own extract and how many calculated fields are called "Revenue". If the answer is more than one, the next step is not a new dashboard but [data architecture](/en/data-architecture/) and shared published data sources for [business intelligence](/en/business-intelligence/).

How many people and which skills each of these architectures needs is covered separately: [BI team sizing: how many people and which skills](/en/insights/analytics-team-sizing/).

Tableau editions, names and capabilities change every quarter. This description reflects Tableau documentation and pricing pages as of December 2026; check current terms with the vendor before making licensing decisions.

So how many copies of one table live in your workbooks?
