---
title: "Income explains 75% of the life expectancy gap. What explains the rest?"
description: "A study on World Bank open data: 177 countries, correlations, clusters and multiple regression. What besides income goes with longer lives."
date: 2027-04-19
draft: true
services: [data-analysis, data-strategy]
tags: [open data, statistics, regression, clustering, World Bank]
promo:
  hook: "People in Hong Kong live 85 years, in Nigeria 55. Income explains only part of it"
  tag: "Data analysis"
  cta: "What besides the obvious goes with the results of your programme or community?"
carousel:
  - title: A 30-year gap
    text: Life expectancy in 2024. Another 175 countries sit between these two.
    visual:
      type: compare
      highlight: right
      left: {label: "Nigeria", value: "54.6"}
      right: {label: "Hong Kong", value: "85.4"}
  - title: What the model explains
    text: Income and sanitation account for two thirds of the explained variation. Immunisation mostly duplicates them.
    visual:
      type: bars
      items: [{label: "GDP per capita", value: 35.5}, {label: "Sanitation", value: 29.8}, {label: "Immunisation", value: 10.6}, {label: "Health spending", value: 5.6}, {label: "Unexplained", value: 18.5}]
      note: "% of the variation in life expectancy between countries, LMG decomposition"
  - title: Same income, longer life
    text: Life expectancy in a country with GDP of $10k per person at PPP.
    visual:
      type: compare
      highlight: right
      left: {label: "1990", value: "65.5"}
      right: {label: "2024", value: "71.4"}
  - title: A study in five steps
    text: "Descriptive statistics\nCorrelations\nClusters\nMultiple regression\nResiduals and checks"
    visual: {type: list}
  - title: Explore the study yourself
    text: An animation for 1990-2024, country clusters, regression and a what-if simulator.
    visual: {type: doc, label: "World Bank open data research", note: "Data Lab"}
---

Why do people in some countries live 30 years longer than in others? "Because they are richer" is only partly right, and that partial truth is the interesting part. Anyone who compares regions, communities or facilities faces the same question: which indicators are really linked to the result, and which merely move alongside it.

The Data Lab has a demo, [World Bank open data research](/en/cases/world-bank-research/): a full analysis cycle on open World Development Indicators data. 177 countries with at least 300,000 people, 17 indicators of income, health, infrastructure and demography, and series from 1980 to 2024. In 2024 people lived longest in Hong Kong (85.4 years) and shortest in Nigeria (54.6).

## First, look at each variable

Descriptive statistics feel like a formality, but they tell you how to calculate next. GDP per capita has a long right tail: the median is $16.6k at PPP while the mean is $27.2k, because a few very rich countries pull it up. Child mortality, CO₂ emissions and HIV prevalence are skewed in the same way. For such variables the median is more honest than the mean, and correlations and regression work better on logs.

The second trap: a simple mean across countries and a population-weighted mean answer different questions. In the simple mean Montenegro counts as much as India.

## Correlations show where to look

Under-5 mortality has the strongest link with life expectancy (r = −0.92); this is partly mechanical, since child deaths enter the calculation of life expectancy at birth. Next come log GDP per capita (0.87) and the fertility rate (−0.84). Yet the correlation with CO₂ emissions per person is also high, 0.79, although smokestacks do not lengthen lives: both rise with income. Correlations are good at showing where to look and poor at explaining why.

## Regression: what remains once income is accounted for

Multiple regression answers a different question: how a factor relates to life expectancy, other things being equal. The models were built step by step on the same 165 countries with complete data:

| Model | R² |
| --- | --- |
| Income only (log GDP per capita) | 74.9% |
| + basic sanitation | 79.9% |
| + health spending and measles immunisation | 81.5% |

In the main model, doubling income goes with lives 2.2 years longer. Ten more percentage points of people with basic sanitation add another 0.9 years, and each extra percent of GDP spent on health 0.3 years. Measles immunisation is not statistically significant apart from income and sanitation: it is so closely tied to them that the model cannot separate its contribution.

That is why the LMG decomposition of R² helps: it averages each factor's contribution over every order in which it can enter the model. Income accounts for 35.5 points of the 81.5, sanitation 29.8, immunisation 10.6 and health spending 5.6. A model with HIV prevalence lifts R² to 85.3%, but the database has no HIV figures for many richer countries, Ukraine included, so the main model stays without it.

These are observational data at one point in time. The coefficients describe differences between countries, not what would happen if one country changed policy.

## The most interesting part is in the residuals

A residual is the gap between actual life expectancy and what the model expects for a country with the same resources. Nigeria (−12.3 years), Lesotho (−9.4) and Guyana (−8.5), where income grew faster than everything else over a few years of oil production, fall furthest below the prediction. The Solomon Islands (+7.7), Ethiopia and Vanuatu (+7.1) sit furthest above it.

On the map the deviations form patches: southern Africa, marked by the HIV epidemic, parts of the former USSR with high male mortality, the Pacific islands and East Africa. The model gives Ukraine 76.1 years against an actual 74.7: 1.4 years less than its income, sanitation and immunisation would suggest.

## Five development profiles

K-means clustering on 13 standardised features splits the world most cleanly into two groups, rich and poor. Five groups tell a richer story: agrarian high-fertility economies, rural economies with few women in work, middle-income countries, urban fossil-fuelled economies and wealthy ageing societies. Ukraine falls into the last group, even though its income is closer to the middle-income countries.

## How to run such a study on your own data

1. Frame one question and one outcome variable: life expectancy, service coverage, spending per resident.
2. Collect factors from open and internal sources and record the code, year and version of each.
3. Look at the distributions: skewed variables need logs, and gaps need a deliberate decision.
4. Move from correlations to regression step by step and check the assumptions: robust errors, multicollinearity, influential observations.
5. Pay most attention to the residuals: that is where you find the countries, communities or facilities to start the conversation with.

## Explore the study yourself

The demo [World Bank open data research](/en/cases/world-bank-research/): an animated chart for 1990-2024, descriptive statistics, a correlation matrix, clusters on a map, regression with a what-if simulator and a profile of any country. Every number traces back to an indicator code, and the data and Python code can be downloaded.

A study like this can be done for communities, regions, facilities or a programme: [data analysis](/en/data-analysis/).

What besides the obvious goes with the results of your programme or community?
