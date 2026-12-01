---
title: "A bridge closes: where the city drives and how many minutes it costs"
description: "A model on OpenStreetMap data: where trips go when a bridge closes, where queues grow, what a reversible lane gives and how to get around without bridges."
date: 2027-04-05
draft: true
services: [geospatial-analysis, data-analysis]
tags: [transport, GIS, modelling, OpenStreetMap, bridges]
promo:
  hook: "One bridge under repair. Fifteen more minutes for you"
  tag: "Geospatial analysis"
  cta: "Do you know what happens to your network when one link disappears?"
carousel:
  - title: Fifteen more minutes
    text: Troieshchyna to Khreshchatyk at 8:00. Without the North Bridge the route takes the Podilskyi Bridge and waits in a queue.
    visual:
      type: compare
      highlight: right
      left: {label: "all bridges", value: "35 min"}
      right: {label: "no North Bridge", value: "50 min"}
  - title: The model in five steps
    text: "Road graph from OpenStreetMap\nZones from building floor area\nGravity demand model\nBridge choice and equilibrium\nQueues and elastic demand"
    visual: {type: list}
  - title: A reversible lane instead of a new bridge
    text: One lane that serves the right bank in the morning and the left bank in the evening cuts delays on every bridge.
    visual:
      type: bars
      items: [{label: "No reversible", value: 10.5}, {label: "Paton +1", value: 8.4}, {label: "All 3-lane", value: 6.9}]
      note: "thousand vehicle-hours of delay a day, model"
  - title: Without bridges the city splits
    text: The nearest crossings of the Dnipro run over hydropower dams. Their capacity covers 9% of the morning peak.
    visual:
      type: compare
      highlight: left
      left: {label: "north detour", value: "180 km"}
      right: {label: "south detour", value: "300 km"}
  - title: Try the model yourself
    text: Close a bridge, drag the route points, change the reversible schedule.
    visual: {type: doc, label: "Kyiv bridges", note: "Data Lab"}
---

Six road bridges cross the Dnipro in Kyiv. Any closure, whether repairs, a crash or a city event, sends tens of thousands of drivers looking for another way. The questions are always the same: where does the traffic go, where do queues grow and how much time does it cost a particular person.

A transport model answers them. The Data Lab has a [Kyiv bridges](/en/cases/kyiv-bridges/) demo: a model of traffic across the Dnipro on open data where you can close any bridge and see what happens.

## How the model works

1. **Road graph.** Motorways, primary, secondary and tertiary streets from OpenStreetMap: 2,500 junctions and 1,700 km of roads. Speed depends on the street class, and in peak hours the streets on both banks get slower.
2. **Demand zones.** The city is split into 205 zones of 2 km. Population and jobs are estimated from building floor area and land use: about a third of people live on the left bank, and it has fewer jobs.
3. **Demand.** A gravity model: the closer the zones and the more people and jobs they hold, the more trips between them. 300,000 trips a day each way, spread across the hours with a morning peak to the right bank and an evening peak to the left.
4. **Bridge choice.** For every pair of zones the model takes the time via each bridge: approach, bridge, exit. Trips are assigned so that nobody can shorten their trip just by switching bridges.
5. **Queues and elastic demand.** When flow exceeds capacity, a queue builds and carries over into the next hour. The longer a trip gets compared with normal, the more people switch to the metro, travel at another time or stay home.

## What one closed bridge shows

At 8:00 a trip from Troieshchyna to Khreshchatyk takes 35 minutes over the North Bridge in the model. Close it, and the fastest way runs over the Podilskyi Bridge and takes 50 minutes: fifteen more, most of them in the queue.

For the city as a whole the picture differs from a single route:

| At 8:00 | All bridges | No North Bridge |
| --- | --- | --- |
| Average trip across the Dnipro | 40 min | 49 min |
| Cars queuing at bridges | 1,500 | 4,700 |
| Bridges over capacity | 4 of 6 | 5 of 5 |
| Trips not made by car | 0% | 8% |

The load spreads across the whole network: queues grow even on bridges far from the closed one, because drivers from central districts shift south and their place is taken by those who used to cross further north.

## Scenarios with sliders

How much load moves to other bridges depends on how drivers behave. In the demo these are sliders: the share of drivers of a closed bridge who look for another bridge, giving up the trip in jams, overall demand and lane capacity, plus the lanes on each bridge and the hours of works. If nobody gives up the trip without the North Bridge, the load on the remaining bridges at 8:00 grows to 117-122% and the average trip across the Dnipro to 54 minutes. If half of its drivers switch to the metro at once, the average trip grows only to 44 minutes. Scenarios can be saved and compared.

## The reversible lane

In the morning the city drives to the right bank, in the evening back, while bridge lanes are split evenly. A reversible lane changes direction on a schedule: this is how the scheme the city is testing on the Paton Bridge works, to the right bank from 7:00 to 10:00 and to the left bank from 16:00 to 20:00.

In the model, one such lane on the Paton Bridge cuts total delays on all bridges from 10,500 to 8,400 vehicle-hours a day. Moving one more lane in the peak on each bridge with three lanes each way brings delays down to 6,900. The price: the opposite direction keeps fewer lanes in the peak, so the schedule has to be tuned to real traffic counters.

## If no bridge works

Without bridges the left and right banks split within the city. The nearest road crossings run over hydropower dams: north through Oster and the Kyiv HPP, about 180 km, and south through the Kaniv HPP, about 300 km. Each dam carries one lane each way, so both detours together pass about 9% of the morning peak. The rest has to go to the metro and city rail, river vessels, temporary crossings, remote work and trips shifted in time.

## How to build such a model for your city

1. Take the road graph from OpenStreetMap or your own GIS and mark the links that can disappear: bridges, tunnels, level crossings.
2. Estimate where people live and work: census, building floor area, mobile operator or transit card data.
3. Calibrate demand to traffic counters: the model has to reproduce real flows on the key links.
4. Compute an equilibrium with queues, not shortest paths: otherwise everyone "drives" the same route.
5. Give dispatchers a scenario tool: closures, reversible lanes, schedules, not just a report.

## Try the model yourself

The [Kyiv bridges](/en/cases/kyiv-bridges/) demo: a map with bridges and your route, options via each bridge, reversible lanes with a draggable schedule and regional detours. Lanes and demand are simplified, so it is a teaching model, not a traffic forecast.

Such a model can be built for a city, a logistics network or a region: [geospatial analysis](/en/geospatial-analysis/).

Do you know what happens to your network when one link disappears?
