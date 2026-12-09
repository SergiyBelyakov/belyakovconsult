---
publish_at: 2027-01-05 13:00   # holiday period x5, slot B, live demo make_live_demo.py
link: false
media: motion
video: en/hol-forecast-season.mp4
---
January is not December. A "same as last month" forecast on a seasonal series misses by 28.4%.

Live demo, Forecast lab: monthly electricity use of a fictional community from 2019 to 2025, with winter peaks and a slow decline. Each model forecasts 12 months it has not seen, four times, and the mean error decides the ranking.

With seasonality: time series decomposition 2.2%, most accurate in 3 of 4 tests. Holt-Winters 2.8%. Even the seasonal naive "same as last year" gets 4.2%. Without seasonality: the naive forecast 28.4%, Holt's trend with no season 54.5%.

Holt-Winters keeps a seasonal coefficient for every month, so a winter peak is not mistaken for a trend.

Test your own series, the file stays in your browser: Data Lab, link in bio. Synthetic data, real models.

Send this to whoever builds your monthly forecast.

#forecasting #timeseries #fpa #dataanalytics #planning
