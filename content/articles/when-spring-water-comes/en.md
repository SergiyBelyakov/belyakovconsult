---
title: "When the spring water comes: what satellites can tell, and what they cannot"
description: "The spring flood on the Biebrza: how many days lie between snow melt and the peak, why optical images see snow as water, why radar mistakes wet snow for a flood, and why a runoff model must be checked on new years."
date: 2027-05-24
draft: true
services: [geospatial-analysis, data-analysis, data-quality]
tags: [open data, Copernicus, Sentinel-1, Sentinel-2, MODIS, floods, snow, runoff models]
promo:
  hook: "The flood peaks a median 12 days after the snow is gone. But a satellite water map can show 5,185 km² of “water” where snow lies"
  tag: "Geospatial analytics"
  cta: "Does your flood map see water, or snow?"
carousel:
  - title: From snow to peak in two weeks
    text: Days between MODIS snow melt-out and the discharge peak at the Burzyn gauge.
    visual:
      type: compare
      highlight: left
      left: {label: "median over 20 winters", value: "12"}
      right: {label: "spring 2021", value: "4"}
  - title: Snow looks like water
    text: 18 February 2021, the basin under snow. “Water” in a Sentinel-2 image, km².
    visual:
      type: compare
      highlight: left
      left: {label: "MNDWI > 0", value: "5,185"}
      right: {label: "MNDWI and dark NIR", value: "29.9"}
  - title: The model learned the wrong thing
    text: A random forest trained on frozen lakes called snow water. On the reference everything looked fine.
    visual:
      type: compare
      highlight: left
      left: {label: "“water”, km²", value: "3,474"}
      right: {label: "water found on the reference", value: "99%"}
  - title: Wet snow for the radar
    text: Sentinel-1, “water” by the Otsu threshold in a basin under snow, km².
    visual:
      type: compare
      highlight: left
      left: {label: "20 February, 17:19", value: "386"}
      right: {label: "23 February, 05:43", value: "9.8"}
  - title: The basin is drying
    text: "Mean discharge of the Biebrza at Burzyn, m³/s:\n2002-2013: 38.7\n2013-2025: 28.5"
    visual: {type: list}
  - title: Explore it yourself
    text: Snow, water in images and runoff of the Biebrza, 11 water models and 6 runoff models.
    visual: {type: doc, label: "Biebrza spring flood", note: "Data Lab"}
---

Every year the spring flood asks the same questions: when will the water come, and how much of it will there be. Satellites look like a ready answer: snow is visible from space, and so is water. But a map made “out of the box” easily shows something other than it seems.

The Data Lab has a demo, [Biebrza spring flood](/en/cases/snowmelt-flood/). It compares models of snow, water in images and runoff on open data over 25 winters for the Biebrza basin in north-eastern Poland: MODIS snow cover, Copernicus Sentinel-2 images and Sentinel-1 radar, IMGW-PIB stations and gauges.

## What the satellite tells well

Snow and the flood are closely linked: the discharge at the Burzyn gauge peaks a median 12 days after the snow is gone (20 winters). MODIS correctly sees whether snow lies at a station on 97% of clear days. And a snow module in the runoff model cuts the error in the spring peak date from 13 to 4 days in the calibration years.

## Trap 1: snow looks like water

For Sentinel-2, the MNDWI water index and the NDSI snow index are computed from the same bands. On 18 February 2021, with the basin under snow, MNDWI showed 5,185 km² of “water”. A simple extra threshold on a dark near-infrared band left 29.9 km².

## Trap 2: the model learned the wrong thing

A random forest given permanent lakes as its water examples learned, in winter, from ice under snow. It called 3,474 km² of snow water, and on the reference pixels it found 99% of the water, because the reference was wrong in the same way as the model. High accuracy in a check guarantees nothing if the check uses the same wrong labels.

## Trap 3: clouds exactly when they matter

Of 57 Sentinel-2 images between February and May 2021, 9 showed at least half of the basin free of cloud. In the week around the flood peak there were 2 images, and the best showed 22% of the basin.

## Trap 4: wet snow for the radar

Sentinel-1 radar sees through clouds, but on 20 February 2021 at 17:19, when the day warmed to 2.6 °C after a frost, it showed 386 km² of “water” while snow covered the whole basin. Wet snow absorbs the radar signal just as smooth water does. The morning pass on 23 February at 05:43, after a night frost, showed 9.8 km².

## Trap 5: a flood among the grass

Even after the snow was gone, radar saw at most 29 km² of open water outside permanent water bodies, although the basin has 1,438 km² of lowland within 2 m of the channel. Most likely the water stands among sedge and reeds, where both optics and radar see it poorly. So the radar water area is only weakly linked to discharge: ρ = 0.41 over 409 passes in 2017-2025.

## The past does not always fit the future

Runoff in 2013-2025 is 26% lower than in 2002-2013: 1.3 °C warmer, 46 snow days a year instead of 85. All six runoff models trained on the earlier years overestimate runoff in validation. The best of them, gradient boosting on weather, has a validation KGE of 0.67.

## What this means for your data

- Check a water map on snowy days: if “water” appears where snow lies, the model confuses the two.
- Do not trust accuracy on a reference taken from the same source as the training examples: an error in the labels gives a “perfect” model.
- Floods need radar, but images taken during a thaw and evening passes should be checked for wet snow.
- Check a runoff model on years it has not seen: the climate changes, and past relationships weaken.
- A satellite sees open water. Water among grass and forest needs other data and measurements on the ground.

The [Biebrza spring flood](/en/cases/snowmelt-flood/) demo has a basin map with MODIS snow, images of the valley before and after, comparisons of water and runoff models, and methods with every check.
