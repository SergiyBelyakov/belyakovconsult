---
title: "Fewer fires, or a satellite passing at the wrong time?"
description: "MODIS puts 2025 18% below the average, the independent VIIRS only 10%. How to check a drop in a metric before looking for its cause."
date: 2027-05-03
draft: true
services: [data-quality, geospatial-analysis, data-analysis]
tags: [open data, NASA FIRMS, satellite data, data quality, trend, Theil-Sen]
promo:
  hook: "One satellite saw 18% fewer fires in 2025, another 10%. The instrument made the difference"
  tag: "Data quality"
  cta: "Your metric fell: did the business change, or the way you measure it?"
carousel:
  - title: Minus 18% or minus 10%?
    text: Fire detections in 2025 against the 2013-2024 average from two independent sensors.
    visual:
      type: compare
      highlight: right
      left: {label: "MODIS", value: "−17.8%"}
      right: {label: "VIIRS", value: "−10.1%"}
  - title: Two identical instruments drifted apart
    text: Terra detections for every Aqua detection. The MODIS instruments are identical, the overpass time changed.
    visual:
      type: compare
      highlight: right
      left: {label: "before 2019", value: "0.50"}
      right: {label: "2025", value: "0.37"}
  - title: The long trend and the short one
    text: The decline belongs to the first decade. In 2013-2025 there is no significant trend.
    visual:
      type: compare
      highlight: right
      left: {label: "2003-2025", value: "−1.0% a year"}
      right: {label: "2013-2025", value: "−0.2%, p 0.85"}
  - title: Where fire really declined
    text: "Europe: −3.2% a year\nRussia, Central Asia and Mongolia: −2.6%\nEast and Southeast Asia: −2.1%\nAfrica north of the equator: −1.3%\nThe only increase, South Asia: +1.2%"
    visual: {type: list}
  - title: Explore the map yourself
    text: 23 years of NASA FIRMS satellite data and Copernicus images before and after large fires.
    visual: {type: doc, label: "Fires of the world", note: "Data Lab"}
---

A metric drops by a fifth, and the meeting is already hunting for a cause: the season, competitors, the new team. A different question comes up less often: has the way it is measured changed? Satellite fire data shows this especially clearly, because there the "instrument" literally flies in orbit.

The Data Lab has a demo, [Fires of the world](/en/cases/world-fires/#trends). It brings together 392 million rows of NASA FIRMS thermal anomalies: the MODIS instrument on the Terra and Aqua satellites since 2001 and VIIRS since 2012. The unit of data is a detection, a pixel hotter than its surroundings during an overpass.

## What MODIS sees

Over 2003-2025 MODIS records 4.2 million detections a year on average. The Theil-Sen trend is −1.0% a year, and the Mann-Kendall test is significant (p < 0.001). The 2023-2025 average is 16% below 2003-2005, and 2025 is the lowest year of the series. It sounds like news: "the planet burns less". Before writing it, three checks are worth making.

## Check 1: two identical instruments

Terra and Aqua carry identical MODIS instruments, so the ratio of their detections should stay stable. It did: until 2019 there were 0.50 Terra detections for every Aqua detection. In 2025 there were only 0.37. Terra gave 901 thousand detections, 37.5% below its own 2003-2019 average, while Aqua was 16.2% lower.

The cause is known: after their last orbit manoeuvres (Aqua in 2021, Terra by 2022) both satellites drift. Terra, as [NASA explains](https://svs.gsfc.nasa.gov/4938/), crosses the equator ever earlier than designed, Aqua later, and both see the ground at another time of day. The fires did not disappear: the instrument started looking at a different hour.

## Check 2: an independent sensor

VIIRS on the S-NPP satellite is a different instrument in a different orbit. Compare 2025 with the 2013-2024 average: MODIS shows 17.8% fewer detections, VIIRS 10.1% fewer. The dip was real, but 7.7 percentage points smaller than MODIS suggests. And by VIIRS the lowest year was 2022, not 2025.

What matters even more: over 2013-2025, when both sensors work, there is no significant trend in either MODIS (−0.2% a year, p = 0.85) or VIIRS (+0.1% a year, p = 0.95). The long decline of the MODIS series belongs to the first decade, and the recent years add almost nothing to it.

## Check 3: where exactly it changed

A single total hides the geography. The demo computes the trend of every cell of a 1° grid and corrects for thousands of simultaneous tests (FDR), so that random "trends" do not make it into the conclusions. Of 8,900 tested cells, 1,946 show a significant decline and 651 a significant increase; the declining cells hold 21% of all detections.

By region, there is a significant decline in Europe (−3.2% a year), in Russia, Central Asia and Mongolia (−2.6%), in East and Southeast Asia (−2.1%) and in Africa north of the equator (−1.3%). The only significant increase is in South Asia (+1.2%). A decline that holds in several regions and over a long series needs a different explanation from a one-year dip in one instrument.

## What it means for your data

The same logic works for sales, requests or payments.

- Compare two sources that should move together: two accounting systems, two branches with the same process, online orders and the till. If their ratio was stable for years and suddenly shifted, look for a change in measurement first.
- Find an independent sensor: bank data against the CRM, a footfall counter against receipts, hotline calls against requests in the app.
- Break the change down by place and group: is it everywhere or in a few spots?
- Ask what changed in how the data are collected: a new form, a new field, another export time, another contractor. For the satellite it was the overpass time; for a company it is often a system update.

A check takes hours, while a decision made on a false decline costs far more.

The [Fires of the world](/en/cases/world-fires/) demo has a map of thermal anomalies over 23 years, a fire calendar, anomalous months, fire regimes and Copernicus Sentinel-2 images before and after three large fires. The same sensor check sits at the bottom of the trends page.
