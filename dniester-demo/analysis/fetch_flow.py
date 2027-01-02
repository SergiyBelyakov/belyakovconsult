"""Відкриті ряди витрати Дністра в Заліщиках за трьома глобальними моделями (виміряних щоденних рядів у відкритому доступі
немає): Google Runoff Reanalysis 2026 і 2024 років (нейромережі LSTM, навчені на постах GRDC, CC BY 4.0) і GEOGLOWS v2
(руслова модель на стоці ERA5, CC BY 4.0), а також станції NOAA GHCN-Daily. Запуск локально: python3 fetch_flow.py
(потрібні gcsfs, xarray, zarr). Вихід raw/flow/zalishchyky.csv.gz, raw/ghcn/obs.csv.gz.

Ланку обрано за найближчим до Заліщиків створом на головному руслі (середня витрата близько 200 м³/с, сусідні створи того ж
радіуса це малі притоки): Google subhybas_2120462710 (48,685° 25,627°), GEOGLOWS 220720172 (водозбір 25 783 км²)."""
import json
import gcsfs, pandas as pd, xarray as xr
from common import RAW

B = 'flood-forecasting/hydrologic_predictions/'


def main():
    fs = gcsfs.GCSFileSystem(token='anon')
    a = xr.open_zarr(fs.get_mapper(B + 'distributed_model_2026_11/reanalysis/streamflow.zarr')).streamflow
    b = xr.open_zarr(fs.get_mapper(B + 'model_id_8583a5c2_v0/reanalysis/streamflow.zarr')).streamflow
    pick = lambda d, i: d.isel(gauge_id=int((d.gauge_id.astype(str) == i).values.argmax())).to_series()
    g = xr.open_zarr('https://geoglows-v2.s3.amazonaws.com/retrospective/daily.zarr', consolidated=True).Q.sel(river_id=220720172).to_series()
    d = pd.DataFrame({'google26': pick(a, 'subhybas_2120462710'), 'google24': pick(b, 'hybas_2120462710'), 'geoglows': g})
    d = d.loc['1980-12-31':'2026-11-30'].round(1); d.index.name = 'date'
    (RAW / 'flow').mkdir(exist_ok=True); d.to_csv(RAW / 'flow' / 'zalishchyky.csv.gz')
    out = []
    for s in json.loads((RAW / 'imgw' / 'stations_api_meteo.json').read_text()):
        try:
            x = pd.read_csv(f"https://noaa-ghcn-pds.s3.amazonaws.com/csv/by_station/{s['kod_stacji']}.csv", low_memory=False)
        except Exception:
            continue
        x = x[(x.DATE >= 20001101) & x.ELEMENT.isin(['SNWD', 'TAVG', 'TMAX', 'TMIN', 'PRCP']) & x.Q_FLAG.isna()]
        out.append(x[['ID', 'DATE', 'ELEMENT', 'DATA_VALUE']])
    (RAW / 'ghcn').mkdir(exist_ok=True); pd.concat(out).to_csv(RAW / 'ghcn' / 'obs.csv.gz', index=False)


if __name__ == '__main__':
    main()
