---
title: "More hours, less money: what really explains wages"
description: "Mexicans work 718 hours a year more than Germans yet earn a third as much. Regression, a decision tree and a random forest on 38 OECD countries explain why."
date: 2027-04-26
draft: true
services: [data-analysis, management-analytics]
tags: [open data, OECD, multiple regression, decision tree, random forest, labour productivity]
promo:
  hook: "Mexicans work 718 hours a year more than Germans, yet earn a third as much"
  tag: "Data analysis"
  cta: "What really drives results in your team: hours or processes?"
carousel:
  - title: A 718-hour gap
    text: Hours per worker in 2024. The average wage in Germany is 3.1 times higher.
    visual:
      type: compare
      highlight: right
      left: {label: "Mexico", value: "2,063"}
      right: {label: "Germany", value: "1,345"}
  - title: What the regression sees
    text: Once productivity is accounted for, hours are no longer significant.
    visual:
      type: compare
      highlight: right
      left: {label: "Hours", value: "p = 0.40"}
      right: {label: "Productivity", value: "p < 0.001"}
  - title: What the random forest sees
    text: How much worse the forecast for unseen countries gets without a feature.
    visual:
      type: bars
      items: [{label: "GDP per hour", value: 1.44}, {label: "Tax wedge", value: 0.07}, {label: "Employment", value: 0.01}, {label: "Hours", value: 0}]
      note: "drop in R² after shuffling the feature, 5 groups of countries"
  - title: The decision tree never asks about hours
    text: "First split: GDP per hour up to $55\nThen: productivity, tax wedge, employment\nHours: not once"
    visual: {type: list}
  - title: Explore the study yourself
    text: Nine questions for OECD data about work in Europe and the world’s food.
    visual: {type: doc, label: "OECD data: 9 questions", note: "Data Lab"}
---

It seems obvious: whoever works more earns more. That is why many teams still reward hours rather than results and treat overtime as a sign of commitment. Data from 38 OECD countries show the opposite, and the example shows nicely how a correlation differs from an explanation.

The Data Lab has a demo, [“OECD data: 9 questions”](/en/cases/oecd-research/#q3). One of the questions is exactly this: does working more mean earning more? The answer uses an OECD panel: average annual wages at 2025 prices and purchasing power parity, hours per worker, GDP per hour worked, the tax wedge and employment for 2000-2025, 947 country-year observations in all.

## First, the paradox

In 2024 Mexicans worked 2,063 hours a year on average and Germans 1,345: 718 hours more, roughly 18 working weeks. Yet the average wage in Germany is 3.1 times higher. Colombians work the longest, 2,219 hours; Germans, Danes and Norwegians the least.

Across all 38 countries the correlation of hours with log wages is −0.71. Concluding “work less and you will earn more” would be a mistake: hours are just as strongly linked to productivity (r = −0.84). Where an hour of work creates little value, people work longer. Productivity is the confounding variable that moves both.

## Regression: what is left once productivity is accounted for

Multiple regression answers a different question: how each factor relates to wages with the others held equal. The model explains log wages with log GDP per hour, log hours, the tax wedge and employment, with year effects; errors are clustered by country, because one country’s observations are not independent.

| Factor | Between countries | Within countries |
| --- | --- | --- |
| GDP per hour, +1% | +0.86% (p < 0.001) | +0.82% (p < 0.001) |
| Hours per year, +1% | not significant (p = 0.40) | not significant (p = 0.60) |
| Tax wedge, +1 pp | −0.7% (p = 0.01) | not significant (p = 0.37) |
| Employment, +1 pp | not significant (p = 0.10) | +1.2% (p = 0.01) |

The between-country model explains 82% of the spread in wages. The second model adds country effects and looks only at changes within each country: the link with productivity is almost the same and hours are again not significant. An LMG decomposition of R² gives productivity 52% of what is explained, employment 20% and hours 19%. Hours get those 19% only because they are closely tied to productivity: on their own they add almost nothing.

## A decision tree and a random forest: checking another way

Regression assumes linear links. So the same conclusion is worth checking with models that do not need that assumption, and on data the model has not seen.

A depth-3 decision tree estimates the average wage, each time picking the most useful question. The first split: is GDP per hour at most $55 at constant prices and purchasing power parity? Then the tree asks three more times about productivity, once about the tax wedge and twice about employment. It never asks about hours.

A 400-tree random forest was tested honestly: the countries were split into five groups, and each time the model predicted countries it had not seen. On unseen countries the R² is 0.61 for a linear model, 0.69 for the tree and 0.74 for the forest. Permutation importance shows how much worse the forecast gets when one feature is shuffled: for GDP per hour R² drops by 1.44, for the tax wedge by 0.07, for hours not at all. The partial dependence curve for hours is almost flat.

## Hours fall as countries get richer

There is a second half to the story. In 33 of 36 countries with full series, hours shrink in the same years that real wages grow: the median correlation is −0.77. Richer societies take part of their growth as free time. So the negative link between hours and wages does not mean a short week makes people richer: both hours and wages respond to the same productivity.

An honest caveat: these are observational data and country averages, not an experiment. The model describes associations, not what would happen if one company shortened or lengthened its working day.

## What it means for a team

Overtime can save a deadline, but it does not make work more valuable. The value of work grows when an hour creates more: better processes, automated routine, data that needs no manual compiling, fewer switches between tasks. For a manager it is more useful to measure results per hour than the number of hours.

## How to check this on your own data

1. Define the outcome variable: revenue per employee, cases closed, service quality.
2. Collect candidate explanations, including ones that may be confounders, like productivity in this example.
3. Start with correlations, but move on to multiple regression with robust errors and group effects.
4. Check the conclusion with another class of models, a tree or a forest, on groups the model has not seen.
5. Compare links between groups and within groups over time: they often tell different stories.

## Explore the study yourself

The demo [“OECD data: 9 questions”](/en/cases/oecd-research/) answers nine questions with one number each and shows how it was calculated: how much of a salary you take home, where wages buy the most and what comes by 2030, whether overtime pays, where housing is least affordable, how much less women earn, how much of the world Ukraine feeds, what the war took from Ukrainian grain, what drives grain prices and who will feed the world in 2035. The data, CSV files and Python code can be downloaded.

A study like this can be run on your company’s or organisation’s data: [data analysis](/en/data-analysis/).

What really drives results in your team: hours or processes?
