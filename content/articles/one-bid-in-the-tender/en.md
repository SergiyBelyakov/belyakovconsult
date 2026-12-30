---
title: "A single bid in the tender: what a procurement network shows a community"
description: "Vinnytsia region procurement from Prozorro: 46% of competitive lots had one bid, and a second bidder adds 8.2 pp of price reduction."
date: 2027-05-31
draft: true
services: [data-analysis, business-intelligence, data-quality, data-governance]
tags: [open data, Prozorro, public procurement, graph analytics, dashboard, communities]
promo:
  hook: "46% of competitive procurement in the region ended with a single bidder. A second bidder brings another 8.2 pp of price reduction on average"
  tag: "Graph analytics"
  cta: "How much competition is there in your procurement?"
carousel:
  - title: A single bid
    text: "Share of competitive lots in Vinnytsia region in 2025 with only one bid."
    visual:
      type: compare
      highlight: left
      left: {label: "single bid", value: "46%"}
      right: {label: "bidders on average", value: "2.51"}
  - title: What a second bidder brings
    text: "Price reduction from the estimated value, median."
    visual:
      type: compare
      highlight: right
      left: {label: "1 bidder", value: "0.9%"}
      right: {label: "2 bidders", value: "7.6%"}
  - title: Under the threshold
    text: "Lots just below the UAH 100k line, from which goods and services are bought through open tenders or the e-catalogue, against lots just above it."
    visual:
      type: compare
      highlight: left
      left: {label: "98-100% of the threshold", value: "2,116"}
      right: {label: "100-102% of the threshold", value: "187"}
  - title: Money in a few hands
    text: "Buyers with UAH 1m or more of contracts and a supplier HHI of 2,500 or more."
    visual:
      type: compare
      highlight: left
      left: {label: "high concentration", value: "429"}
      right: {label: "all buyers", value: "941"}
  - title: Try it yourself
    text: A contract network, competition, concentration and signals to check on anonymised Prozorro data.
    visual: {type: doc, label: "Regional procurement: graphs and a dashboard", note: "Data Lab"}
---

Prozorro is open: every public procurement contract can be found and downloaded. But hundreds of thousands of separate procedures do not answer the question a community or an auditor asks: where procurement lacks competition and who depends on whom.

The Data Lab has a demo, [“Regional procurement: graphs and a dashboard”](/en/cases/procurement-graph/). It takes all procurement announced in 2025 by buyers in Vinnytsia region, Ukraine: 224,539 procedures and UAH 19.1 bn of signed contracts. Names and codes are replaced with arbitrary codes because the demo shows a method rather than accusing specific organisations.

## Nearly half of the tenders with a single bidder

Of the competitive lots with at least one bid, 46% had a single bidder. On average 2.51 bidders come to a lot.

That is not necessarily a violation: a narrow market, remoteness, special requirements. But competition has a price. With one bidder the price drops by 0.9% from the estimated value in the median, with two by 7.6%. A regression controlling for value, method, CPV division and month gives the second bidder 8.2 pp of additional price reduction, the fourth 17.4 pp compared with one.

## The network shows who works with whom

A bipartite buyer → supplier graph links parties by the value of signed contracts. The Leiden algorithm splits it into communities: construction materials and repairs for municipal utilities, medicine, construction works for councils, energy for schools, transport. The graph answers questions a table hides: which suppliers work with hundreds of buyers (48 have 100 or more, the largest 683) and which live off one.

At 429 of 941 buyers with UAH 1m or more of contracts, the supplier HHI is 2,500 or more, so the money is concentrated in a few suppliers. And 435 of 1,159 suppliers with UAH 1m or more get 90% or more from a single buyer.

## Bunching under a threshold

From UAH 100k, goods and services are bought through open tenders or the e-catalogue under the martial-law procurement rules. Just below this line (98-100% of the threshold) there are 2,116 lots, just above it 187. Between 94% and 100% of the threshold there are 3.20 times as many lots as neighbouring amounts would suggest. That is not a mistake in itself, but this is where to look for splitting.

## Signals, not verdicts

The demo collects seven kinds of signals: a single bid in large tenders (878 lots), a winner without the lowest price after cheaper bids were rejected (2,635), repeated wins without competitors, possible splitting, supplier pairs that always bid together, rotation and close prices. Each signal comes with a question to check and an explanation of when everything may be fine.

## What it means for your community or organisation

- Track the share of single-bid lots by CPV division and buyer type: the regional average hides markets with no competition at all.
- Look at the network, not only at a supplier ranking: dependence shows in the links, not in the totals.
- Check the distribution of amounts around thresholds: a jump under the line shows where to look at splitting.
- A signal is a reason to open the documents, not a conclusion. Explanations of when it is fine should sit next to every signal.
- Update the data monthly: the open Prozorro API keeps a dashboard like this current without manual work.

In the demo [“Regional procurement: graphs and a dashboard”](/en/cases/procurement-graph/) the contract network works together with the dashboard: a click on a buyer, a supplier or a community recalculates every indicator.
