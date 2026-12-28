---
title: "What a satellite says about air, and what it does not"
description: "Satellite NO₂ data over Ukraine and its neighbours: where pollution is highest and who breathes it, why one model explains only 29%, and why comparing years can mislead."
date: 2027-05-17
draft: true
services: [geospatial-analysis, data-quality, data-analysis]
tags: [open data, Copernicus, Sentinel-5P, air quality, NO2, geographically weighted regression, GWR]
promo:
  hook: "36% of people in Ukraine and its neighbours live where NO₂ is 40 µmol/m² or more. But one model explains only 29% of the map"
  tag: "Geospatial analytics"
  cta: "Does your map show sources, or just background?"
carousel:
  - title: Pollution is uneven
    text: Mean NO₂ in 2025 in the cleanest and the most polluted 10% of the area, µmol/m², Copernicus Sentinel-5P.
    visual:
      type: compare
      highlight: right
      left: {label: "cleanest 10%", value: "19.3"}
      right: {label: "most polluted 10%", value: "50.2"}
  - title: People live where NO₂ is higher
    text: Mean NO₂ over the area and weighted by population, µmol/m².
    visual:
      type: compare
      highlight: right
      left: {label: "over the area", value: "29.7"}
      right: {label: "for people", value: "38.6"}
  - title: One model explains less than a third
    text: Roads, industry and population explain 29% of the spread. Much of the rest is regional background.
    visual:
      type: compare
      highlight: left
      left: {label: "R² of one model", value: "0.29"}
      right: {label: "Moran’s I of errors", value: "0.83"}
  - title: The most accurate model repeats the background
    text: A local model with a window of about 43 km explains 98.0% of the spread, but a background-only model explains 96.3%.
    visual:
      type: compare
      highlight: right
      left: {label: "background only", value: "96.3%"}
      right: {label: "background and urban features", value: "98.0%"}
  - title: One month changes the conclusion
    text: "Change in NO₂ in Ukraine in 2025 against 2021:\nAugust-December: −13.5%\nAugust-November: +0.9%"
    visual: {type: list}
  - title: Explore the map yourself
    text: NO₂ over Ukraine and its neighbours, population exposure and geographically weighted regression.
    visual: {type: doc, label: "Air over Ukraine and its neighbours", note: "Data Lab"}
---

A satellite map of air pollution looks convincing: red patches over cities, blue over mountains. It is shown gladly at meetings and in reports to donors. But it is easy to draw conclusions from such a map that it does not support.

The Data Lab has a demo, [“Air over Ukraine and its neighbours”](/en/cases/air-quality/). It brings 1,082 orbits of the Copernicus Sentinel-5P satellite for 2025 onto a 0.125° grid over Ukraine, Poland, Slovakia, Hungary, Romania and Moldova and compares nitrogen dioxide (NO₂) with roads and industrial land from OpenStreetMap and population density.

## What the map shows well

Pollution is uneven: the most polluted 10% of the area has 2.6 times as much NO₂ as the cleanest. And people live exactly where there is more of it: the population-weighted mean is 30% above the mean over the area. 36% of the region’s population live in cells with NO₂ of 40 µmol/m² or more: 65% in Poland, 23% in Ukraine.

## What the map does not explain on its own

It seems that cities cause the pollution, so it should be enough to count roads, industry and people. But one model for the whole region explains only 29% of the spread in NO₂, and its errors form large patches (Moran’s I 0.83). There is a background over the region that does not depend on how many roads a cell has: weather, air transport, neighbouring sources.

Geographically weighted regression lets the background change from place to place. A model with a window of about 43 km explains 98.0% of the spread, and that looks like success. But a background-only model with the same window explains 96.3%. Almost all of the “explanation” comes from a smoothed map, not from roads or industry. To see the contribution of cities a wider regional window is needed: there every tenfold increase in population density adds 2.7 µmol/m² on average, and the effect is significant in 58% of cells.

## The most interesting part is often in the errors

Where NO₂ is much higher than roads, industry and population explain, it is worth looking for sources that are not in the data. The largest such residual, +23.4 µmol/m², is near Târgu Jiu in Romania. The model does not say what is there: it shows where to look next.

## The trap of comparing years

A natural question: how has the air changed since 2021? For Ukraine August-December gives −13.5%, while August-November gives +0.9%. One month changes the conclusion: in December 2025 NO₂ over Ukraine was half the November level, but it fell the same way over Belarus. Most likely this is the weather and observing conditions, not emissions. Add a different version of data processing in the first half of 2021, and a before and after comparison becomes unreliable. That is why the demo does not include one.

## What this means for your data

- Before explaining a map, check whether the model’s errors form patches (Moran’s I): if they do, there is a background your features do not see.
- Compare your model with a background-only model. High accuracy may mean the model simply repeats the neighbours.
- Look for answers in the residuals: places where values are higher than they should be often matter more than the average effect.
- Check that a conclusion does not change with one month, source or data version before showing a before and after.
- The satellite sees the NO₂ column over a cell in clear weather, not the air on a street. Decisions about particular streets need monitoring stations.

The [“Air over Ukraine and its neighbours”](/en/cases/air-quality/) demo has an NO₂ map, population exposure, ordinary and geographically weighted regression and methods with all the checks.
