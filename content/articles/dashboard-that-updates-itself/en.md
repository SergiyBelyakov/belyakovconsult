---
title: "A report that ages in a day: an NBU data dashboard that updates itself"
description: "Rates, inflation and reserves from the NBU open data API, updated daily with no manual work: a two month pass-through into prices and a reserves breakdown."
date: 2027-06-07
draft: true
services: [financial-analytics, business-intelligence, data-analysis, data-architecture]
tags: [open data, National Bank of Ukraine, hryvnia, inflation, dashboard, automation]
promo:
  hook: "Each percentage point of annual devaluation goes with 0.32 pp of inflation two months later on average. The dashboard that shows it updates itself every day"
  tag: "Live dashboard"
  cta: "How many hours a week does your team spend refreshing reports?"
carousel:
  - title: Thirty years of the rate
    text: "The official dollar rate on the first day of the series, 2 September 1996, and on 2 January 2027."
    visual:
      type: compare
      highlight: right
      left: {label: "1996, UAH", value: "1.7610"}
      right: {label: "2027, UAH", value: "45.3630"}
  - title: The rate passes into prices
    text: "Annual inflation against the annual change of the dollar rate two months earlier, January 2007 … November 2026."
    visual:
      type: compare
      highlight: right
      left: {label: "lag", value: "2 months"}
      right: {label: "pp of inflation per pp of devaluation", value: "0.32"}
  - title: The real rate
    text: "Months when the policy rate was below annual inflation, out of 239 months in the series."
    visual:
      type: compare
      highlight: left
      left: {label: "negative", value: "102"}
      right: {label: "months in total", value: "239"}
  - title: What moves the reserves
    text: "March 2022 … November 2026: net NBU operations on the FX market and other flows."
    visual:
      type: compare
      highlight: right
      left: {label: "NBU operations, bn USD", value: "−174.2"}
      right: {label: "other flows, bn USD", value: "+203.0"}
  - title: Try it yourself
    text: The hryvnia, inflation, the policy rate, reserves, money and banks on National Bank of Ukraine open data, updated daily.
    visual: {type: doc, label: "NBU statistics, updated daily", note: "Data Lab"}
---

Every Monday a finance team pulls the exchange rate, inflation and the policy rate into one report. By the time it reaches the director the rate has moved, and in the spreadsheet it is easy to mix up the month: for the consumer price index the National Bank of Ukraine dates each value with the first day of the following month. The open data exist, but a report refreshed by hand ages in a day.

The Data Lab has a demo, [NBU statistics, updated daily](/en/cases/nbu-statistics/). It uses seven datasets from the NBU open data API: official rates for six currencies since 1996, the policy rate, the consumer price index by product group and region, international reserves, the FX market, monetary aggregates and banking indicators. The numbers below were computed on the data of 2 January 2027; in the demo itself they are recomputed every day.

## A dashboard that updates itself

Every evening GitHub Actions queries the API, merges new values into the archive by date key, recomputes the whole analysis and puts the files on the site. If the NBU revises past values, the archive picks up the revision. The texts with numbers come from the same data as the charts, so a finding like "inflation accelerated" never disagrees with the picture. A person is needed only when the question itself changes.

## The rate passes into prices within two months

The correlation of annual inflation with the annual change of the dollar rate peaks at a lag of two months: r = 0.74 over 239 months from January 2007 to November 2026. The regression gives 0.32 pp of inflation for each percentage point of devaluation and explains 55% of the variation. Before 2016 the coefficient was 0.32 at a lag of three months; since 2016 it is 0.35 at a lag of two months: the link did not disappear with inflation targeting.

This is a correlation, not proof of causation: harvests, tariffs and the war move prices too. But for a procurement budget or a price negotiation such an estimate beats the feeling that "the rate went up, so something will get dearer".

## Four crises in thirty years

Since 1996 the official dollar rate has risen 25.8 times. The algorithm finds four episodes in the daily data when the average rate rose more than 30% in a year: 1998-2000, 2008-2009, 2014-2016 and 2022-2023. The deepest: +185% year on year in February 2015. Between crises the rate often barely moved: the algorithm finds nine such periods of 120 days or more.

## The real rate and reserves

The policy rate was below annual inflation in 102 of 239 months; in November 2026 the real rate stood at +4.5 pp. From March 2022 to November 2026 the NBU sold a net 174.2 bn USD on the FX market, while other flows (inflows from partners, debt payments and revaluation together) added 203.0 bn USD. This breakdown of monthly reserve changes only becomes visible when both datasets sit side by side.

## What this means for your team

- Take data from the API rather than from spreadsheets someone copies by hand: one script replaces the weekly collection.
- Keep raw extracts and merge new values by date key, so revisions of past values are not lost.
- Check the dates: for the CPI and the FX market the NBU uses the first day of the following month, while reserves are shown at the stock date.
- Compute the texts from the same data as the charts: findings will not drift from the picture after an update.
- Refresh calculations together with the data: the pass-through coefficient depends on the period.

The demo [NBU statistics, updated daily](/en/cases/nbu-statistics/) has a pulse with tiles and findings, thirty years of the rate with a calendar of changes, an inflation spiral, a regional map, a reserves breakdown, money and banks, plus methods, CSV files and Python code.
