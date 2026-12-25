"""Вибірка сирих даних з OECD Data Explorer (SDMX API sdmx.oecd.org) для демо «Дані ОЕСР: 9 питань».

Запуск з машини з інтернетом: python3 oecd-demo/analysis/fetch.py
Файли пишуться в oecd-demo/analysis/raw/*.csv.gz. API ОЕСР пропускає до 60 запитів на годину.
Дата вибірки цього знімка: 25.12.2026. Ліцензія даних ОЕСР: CC BY 4.0 (https://www.oecd.org/termsandconditions/).
"""
import gzip
import pathlib
import urllib.request

B = "https://sdmx.oecd.org/public/rest/data"
CSV = "dimensionAtObservation=AllDimensions&format=csvfilewithlabels"
CROPS = "CPC_0111+CPC_0112+CPC_0114T0119+CPC_0113+CPC_0141+CPC_0144+CPC_216+CPC_21920"
QUERIES = {
    # Праця: податки на зарплату (Taxing Wages), порівняльні показники 2000-2025 і розклад клина 2025
    "taxwages_comp": f"{B}/OECD.CTP.TPS,DSD_TAX_WAGES_COMP@DF_TW_COMP,2.1/.AV_TW+NIAT+GEBT+GLCBT+AV_ITR+AV_R_EMPEE_SSC+AV_R_EMPER_SSC+NPATR..S_C0+C_C2.AW67+AW100+AW167..A?startPeriod=2000&{CSV}",
    "taxwedge": f"{B}/OECD.CTP.TPS,DSD_TAX_WAGES_DECOMP@DF_TW_DECOMP,2.1/.AV_TW+IT_CG+IT_LG+EESSC+ERSSC_PT+CB+NPATR+MR_TW+GWE+NWE+LC.PT_COS_LB+PT_WG_EARN_G+XDC.S_C0+C_C2.AW50+AW67+AW100+AW133+AW167+AW200+AW250._Z.A?startPeriod=2000&{CSV}",
    # Праця: середні річні зарплати, продуктивність і години, житло, гендерний розрив
    "avwage": f"{B}/OECD.ELS.SAE,DSD_EARNINGS@AV_AN_WAGE,1.0/all?startPeriod=2000&{CSV}",
    "pdb_total": f"{B}/OECD.SDD.TPS,DSD_PDB@DF_PDB,2.0/all?startPeriod=2000&{CSV}",   # дуже великий файл; у знімку лишено загальну економіку
    "house": f"{B}/OECD.ECO.MPD,DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES,1.0/.A..?startPeriod=2000&{CSV}",
    "gendergap": f"{B}/OECD.ELS.SAE,DSD_EARNINGS@GENDER_WAGE_GAP,1.1/all?startPeriod=2000&{CSV}",
    # Їжа: OECD-FAO Agricultural Outlook 2026-2035 і попередні випуски (для перевірки прогнозів)
    "ao2026_main": f"{B}/OECD.TAD.ATM,DSD_AGR@DF_OUTLOOK_2026_2035,1.1/.A.{CROPS}+CPC_235+CPC_EX_BV+CPC_EX_PK+CPC_EX_PT+CPC_EX_SH+CPC_0221.QP+EX+IM+QC+YLD+AH+FO_PC+ECOE_TOT+PP+ST+FE+FO+BF..?startPeriod=2000&dimensionAtObservation=AllDimensions&format=csvfile",
    "ao2026_extra": f"{B}/OECD.TAD.ATM,DSD_AGR@DF_OUTLOOK_2026_2035,1.1/.A.{CROPS}.OU+CR+FOA..?startPeriod=2000&dimensionAtObservation=AllDimensions&format=csvfile",
    "ao2026_wp": f"{B}/OECD.TAD.ATM,DSD_AGR@DF_OUTLOOK_2026_2035,1.1/W+OECD+DPGC+DPDC.A..WP..?startPeriod=2000&{CSV}",
}
for ed, ver in [("2021_2030", "1.0"), ("2022_2031", "1.0"), ("2023_2032", "1.0"), ("2024_2033", "1.1"), ("2025_2034", "1.1")]:
    QUERIES[f"ao{ed}_hist"] = f"{B}/OECD.TAD.ATM,DSD_AGR@DF_OUTLOOK_{ed},{ver}/.A.{CROPS}.QP+EX+IM+YLD.T+T_HA.?startPeriod=2015&dimensionAtObservation=AllDimensions&format=csvfile"

if __name__ == "__main__":
    out = pathlib.Path(__file__).parent / "raw"
    out.mkdir(exist_ok=True)
    for name, url in QUERIES.items():
        print(name)
        with urllib.request.urlopen(url, timeout=900) as r:
            data = r.read()
        if name == "pdb_total":   # лишаємо загальну економіку й потрібні показники, інакше файл займає сотні мегабайт
            import io
            import pandas as pd
            d = pd.read_csv(io.BytesIO(data), low_memory=False)
            m = (d.ACTIVITY == "_T") & (d.TRANSFORMATION == "N") & (
                ((d.MEASURE == "GDPHRS") & (d.UNIT_MEASURE == "USD_PPP_H") & d.PRICE_BASE.isin(["LR", "V"]))
                | d.MEASURE.isin(["HRSAV", "POP", "EMP"])
                | ((d.MEASURE == "GDPPOP") & (d.UNIT_MEASURE == "USD_PPP_PS") & d.PRICE_BASE.isin(["LR", "V"]))
                | ((d.MEASURE == "LCHRS") & (d.PRICE_BASE == "V")))
            data = d[m][["REF_AREA", "Reference area", "MEASURE", "ACTIVITY", "UNIT_MEASURE", "PRICE_BASE", "TRANSFORMATION", "CONVERSION_TYPE", "TIME_PERIOD", "OBS_VALUE"]].to_csv(index=False).encode()
        (out / f"{name}.csv.gz").write_bytes(gzip.compress(data))
