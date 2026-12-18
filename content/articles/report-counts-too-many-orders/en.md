---
title: "7,946 orders in the report, 3,123 in the system: the JOIN trap"
description: Why counts and totals in a report exceed the source system after a JOIN, how to find the cause with one query and how to write SQL that avoids it.
date: 2027-04-12
draft: true
services: [data-analysis, business-intelligence, data-architecture]
tags: [SQL, data quality, reporting, data analysis]
promo:
  hook: "The report says 7,946 orders. The system says 3,123. Both counted correctly."
  tag: "SQL"
  cta: "How many of your reports count rows instead of orders?"
carousel:
  - title: Two figures for the same thing
    text: The same period, the same orders. The report shows 2.5 times more than the source system.
    visual:
      type: compare
      highlight: right
      left: {label: "in the report", value: "7,946"}
      right: {label: "in the system", value: "3,123"}
  - title: Where the extra ones come from
    text: An order with four lines appears four times after a JOIN. count() counts rows, not orders.
    visual:
      type: bars
      items:
        - {label: "1 line", value: 717}
        - {label: "2 lines", value: 784}
        - {label: "3 lines", value: 827}
        - {label: "4 lines", value: 795}
  - title: Two ways to fix it
    text: count(DISTINCT) for counts. For totals, bring the lines to order level first and join afterwards.
    visual:
      type: flow
      items: ["Order lines", "GROUP BY order_id", "JOIN", "Report"]
  - title: Try it in your browser
    text: The row multiplication lesson in the SQL trainer, with a sales database you can query right on the site.
    visual: {type: doc, label: "SQL trainer", note: "Data Lab"}
---

The head of sales asks for a simple figure: how many orders the chain received in eighteen months. An analyst writes a query and the report shows 7,946. The source system says 3,123. Nobody made an arithmetic mistake, and that is exactly why such a gap goes unnoticed for so long.

## What happened

The analyst needed the products in the orders as well, so he joined the orders table to the order lines table:

```sql
SELECT count(o.order_id) AS orders
FROM orders o
JOIN order_items i ON i.order_id = o.order_id;
```

The `orders` table has one row per order. The `order_items` table has one row for every product in an order. After the JOIN an order with four products appears four times in the result, and `count(o.order_id)` honestly counts all four. The query returns the number of order lines, not the number of orders.

In the practice sales database, where this is easy to check, the split is: 717 orders with one line, 784 with two, 827 with three and 795 with four. That is 3,123 orders and 7,946 lines, 2.5 lines per order on average. This is the factor by which the report is inflated.

## Why it is dangerous

A 2.5 times error is visible. It is much worse when the factor is small. If most orders have one line and a few percent have two, the report overstates the count by those same few percent. Such a gap looks like a "difference between systems" and gets blamed on an export delay.

Another place where the trap hides is order-level amounts. If an order carries a delivery fee and the query joins it to the lines and sums `sum(delivery_fee)`, the delivery is counted as many times as there are products in the order.

## How to fix it

For counts it is enough to count distinct values:

```sql
SELECT count(o.order_id) AS rows_counted,
       count(DISTINCT o.order_id) AS orders_counted
FROM orders o
JOIN order_items i ON i.order_id = o.order_id;
```

For totals `DISTINCT` will not help: two equal delivery fees in different orders would merge into one. The rule here is different: bring the child table to the granularity of the parent first, then join.

```sql
WITH lines AS (
  SELECT order_id,
         count(*) AS items,
         sum(quantity * unit_price * (1 - discount)) AS revenue
  FROM order_items
  GROUP BY order_id
)
SELECT o.store_id,
       count(*) AS orders,
       sum(l.revenue) AS revenue
FROM orders o
JOIN lines l ON l.order_id = o.order_id
GROUP BY o.store_id;
```

Now each row of the result is one order, and any order-level amounts are counted once.

## How to spot the trap in someone else's query

1. **Check the granularity of the result.** Ask: what is one row of the result? An order, an order line, a customer per day? If the answer is "it depends", the trap is close.
2. **Compare `count(*)` with `count(DISTINCT key)`.** If they differ, rows are multiplying.
3. **Reconcile the total with the source.** One control figure from the source system for the same period catches most of these errors before the report reaches management.

## Try it yourself

The Data Lab [SQL trainer](/en/cases/sql-trainer/) has a row multiplication lesson on the same sales database: an example with both counts, an exercise with an automatic check and a sandbox where you can join any tables and watch the figures change. The queries run in your browser, so there is nothing to install.

If the figures in your reports disagree with the source systems, [get in touch](/en/#contact): we will start with control figures and the granularity of every report.
