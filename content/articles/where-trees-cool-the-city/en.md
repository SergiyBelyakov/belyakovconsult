---
title: "Where should a city plant trees to cool down?"
description: "In Kyiv, +0.1 NDVI cools the surface by 2.5 °C in one district and by 1.3 °C in another. Why one coefficient for the whole city misleads, and how to check it."
date: 2027-05-10
draft: true
services: [geospatial-analysis, data-analysis, data-quality]
tags: [open data, Landsat, satellite data, urban heat island, geographically weighted regression, GWR]
promo:
  hook: "The same greening cools Darnytskyi District almost twice as much as Pecherskyi"
  tag: "Geospatial analytics"
  cta: "Is your effect the same in every region, or just an average?"
carousel:
  - title: The heat island in numbers
    text: Mean surface temperature of 500 m cells on clear summer days in 2023-2025 from Landsat images.
    visual:
      type: compare
      highlight: right
      left: {label: "up to 10% sealed", value: "29.9 °C"}
      right: {label: "over 70% sealed", value: "40.0 °C"}
  - title: One model for the whole city
    text: Ordinary regression explains almost all the spread, but neighbouring cells err in the same direction.
    visual:
      type: compare
      highlight: right
      left: {label: "R²", value: "0.958"}
      right: {label: "Moran’s I of residuals", value: "0.44"}
  - title: The same effect, different districts
    text: Surface cooling from +0.1 NDVI by geographically weighted regression, district median.
    visual:
      type: compare
      highlight: right
      left: {label: "Pecherskyi", value: "−1.3 °C"}
      right: {label: "Darnytskyi", value: "−2.5 °C"}
  - title: The most accurate model is not the most reliable
    text: Share of neighbourhoods where the features are too interdependent (condition number above 30).
    visual:
      type: compare
      highlight: right
      left: {label: "AICc optimum, 48 neighbours", value: "53%"}
      right: {label: "stable model, 500 neighbours", value: "5.6%"}
  - title: What if
    text: "+0.05 NDVI across a whole district, GWR estimate:\nDarnytskyi: −1.2 °C\nDesnianskyi: −1.2 °C\nSolomianskyi: −0.8 °C\nPecherskyi: −0.7 °C\nOne model for the city: −1.0 °C for all"
    visual: {type: list}
  - title: Explore the map yourself
    text: A heat island map of Kyiv, a local model and greening scenarios for a district or a circle on the map.
    visual: {type: doc, label: "Kyiv’s heat island", note: "Data Lab"}
---

Every summer a city decides where to plant trees and take up asphalt. The budget is limited, so it makes sense to start where the effect is largest. The usual answer is to regress temperature on greenery and multiply the coefficient by the area. But one coefficient for the whole city is an average, and an average does not say where to plant.

The Data Lab has a demo, [“Kyiv’s heat island”](/en/cases/geo-regression/). It takes surface temperature from 23 clear summer Landsat 8 and 9 images for 2023-2025, puts it on a 500 m grid and compares it with three features: greenery (NDVI), building density (NDBI) and the share of sealed surface from ESA WorldCover.

## The heat island is plain to see

The hottest 10% of the city’s area is on average 12.9 °C hotter than the coolest 10%. Cells where sealed surface covers more than 70% average 40.0 °C, while those with up to 10% average only 29.9 °C. This is surface temperature at the moment of the satellite overpass, not air temperature, but hot roofs and asphalt are what pass heat on to streets and buildings.

## One model for the whole city

Ordinary regression (OLS) explains 95.8% of the spread in temperature, and the greening effect in it is the same everywhere: +0.1 NDVI lowers surface temperature by 2.1 °C. A good R² hides something else: the model’s errors cluster in patches. Moran’s I of the residuals is 0.44, so neighbouring cells err in the same direction. In Pecherskyi District the model overestimates temperature by 0.8 °C on average.

## Geographically weighted regression

Geographically weighted regression (GWR) fits a separate regression for every cell, weighting neighbours by distance. It shows that greenery cools unevenly: the median effect of +0.1 NDVI is −2.5 °C in Darnytskyi District and −1.3 °C in Pecherskyi, almost half as much. The model does not explain why: it only shows that the relationship differs across the city and points to where to look for the cause.

## The most accurate model is not the most reliable

This is where it is easy to go wrong a second time. The AICc criterion picks the smallest window, 48 neighbours, and the model explains 98.8% of the spread. But NDVI, NDBI and the sealed share almost mirror each other (VIF up to 48.8), and in 53% of small neighbourhoods the single coefficients are unreliable: the condition number there is above 30. So the main model in the demo is the stable one: 500 neighbours, a radius of about 7.8 km, where 5.6% of neighbourhoods are like that. And the answer comes not from single coefficients but from the combined effect of a real change: more greenery together with the reduction in built surface that typically comes with it in the city.

## What if

Adding +0.05 NDVI across a whole district, the local model gives −1.2 °C in Darnytskyi and Desnianskyi districts, −0.8 °C in Solomianskyi, the hottest in the city, and −0.7 °C in Pecherskyi. One model for the whole city would give −1.0 °C to all: it overstates the effect for the hottest district and understates it for the left bank.

## What this means for your data

- One effect for a whole region, country or chain of stores can be an average of very different effects. Check whether the model’s errors cluster on the map (Moran’s I).
- A local model shows where the effect is stronger, but it needs a stability check: when features are interdependent, look at the condition number and do not trust single coefficients in small windows.
- Ask the model about realistic changes (“more greenery and less asphalt together”), not about one feature with everything else held fixed.
- Describing a relationship does not prove its cause. Decisions need field measurements and pilots.

The [“Kyiv’s heat island”](/en/cases/geo-regression/) demo has a temperature map with 25 m pixels, a model for the whole city, a local model for seven bandwidths and what-if scenarios for a district or a circle on the map.
