"""Друга проба НБУ: повні зразки відповідей для розбору кодів. Пише raw/probe2/*.json (публічні дані, до 400 КБ кожен)."""
import json, os, time
import requests

UA = {"User-Agent": "belyakovconsult-demo/1.0 (+https://www.belyakovconsult.com)"}
OUT = os.path.join(os.path.dirname(__file__), "raw", "probe2")
os.makedirs(OUT, exist_ok=True)
B = "https://bank.gov.ua/NBUStatService/v1/statdirectory/"
TESTS = {
    "infl_202411": B + "inflation?period=m&date=202411&json",
    "key_20241201": B + "key?date=20241201&json",
    "key_range": B + "key?start=20150101&end=20241231&json",
    "key_20150301": B + "key?date=20150301&json",
    "mir_20241101": B + "mir?date=20241101&json",
    "deposit_20241101": B + "deposit?date=20241101&json",
    "loan_20241101": B + "loan?date=20241101&json",
    "kursf_d_20241202": B + "kursf?date=20241202&period=d&json",
    "kursf_m_20241101": B + "kursf?date=20241101&period=m&json",
    "bop_2024": B + "balanceofpayments?start=20240101&end=20241101&json",
    "basind_20241101": B + "basindbank?date=20241101&period=m&json",
    "uiir_20241202": B + "uiir?date=20241202&json",
    "res_200212": B + "res?date=200212&json",
    "monetary_20030101": B + "monetary?date=20030101&json",
    "usd_1996": "https://bank.gov.ua/NBU_Exchange/exchange_site?start=19960901&end=19961231&valcode=usd&sort=exchangedate&order=asc&json",
    "usd_2000_2004": "https://bank.gov.ua/NBU_Exchange/exchange_site?start=20000101&end=20041231&valcode=usd&sort=exchangedate&order=asc&json",
    "eur_1999": "https://bank.gov.ua/NBU_Exchange/exchange_site?start=19990101&end=19990131&valcode=eur&sort=exchangedate&order=asc&json",
    "exch_all_20261231": B + "exchange?date=20261231&json",
    "dims": B + "stat/dim",
    "core_202411": B + "inflation?period=m&date=202411&json&id_api=prices_price_cpi_core",
    "infl_y_202401": B + "inflation?period=y&date=202401&json",
}


def main():
    log = {}
    for k, u in TESTS.items():
        try:
            r = requests.get(u, headers=UA, timeout=120)
            body = r.text
            log[k] = {"url": u, "status": r.status_code, "len": len(r.content)}
            with open(os.path.join(OUT, k + ".json"), "w", encoding="utf8") as f:
                f.write(body[:400000])
        except Exception as e:  # noqa: BLE001
            log[k] = {"url": u, "error": str(e)[:300]}
        time.sleep(0.5)
    with open(os.path.join(OUT, "_log.json"), "w", encoding="utf8") as f:
        json.dump(log, f, ensure_ascii=False, indent=1)
    print(json.dumps(log, ensure_ascii=False)[:3000])


if __name__ == "__main__":
    main()
