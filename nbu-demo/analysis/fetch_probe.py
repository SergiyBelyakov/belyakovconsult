"""Проба відкритих даних НБУ: адреси наборів зі сторінки API і перевірка кандидатів. Пише raw/probe.json."""
import json, os, re, sys, time
import requests

UA = {"User-Agent": "belyakovconsult-demo/1.0 (+https://www.belyakovconsult.com)"}
OUT = os.path.join(os.path.dirname(__file__), "raw")
os.makedirs(OUT, exist_ok=True)


def get(url, n=900):
    try:
        r = requests.get(url, headers=UA, timeout=60)
        return {"url": url, "status": r.status_code, "type": r.headers.get("content-type", ""), "len": len(r.content), "head": r.text[:n]}
    except Exception as e:  # noqa: BLE001
        return {"url": url, "error": str(e)[:300]}


def main():
    res = {"pages": {}, "links": [], "tests": []}
    for u in ["https://bank.gov.ua/open-data/api-dev", "https://bank.gov.ua/en/open-data/api-dev", "https://bank.gov.ua/ua/open-data"]:
        try:
            r = requests.get(u, headers=UA, timeout=60)
            res["pages"][u] = {"status": r.status_code, "len": len(r.content)}
            for h in re.findall(r'href=["\']([^"\']+)["\']', r.text):
                if ("NBUStatService" in h or "NBU_Exchange" in h or "json" in h.lower()) and h not in res["links"]:
                    res["links"].append(h.replace("&amp;", "&"))
        except Exception as e:  # noqa: BLE001
            res["pages"][u] = {"error": str(e)[:300]}
    base = "https://bank.gov.ua/NBUStatService/v1/statdirectory/"
    cand = [
        "https://bank.gov.ua/NBU_Exchange/exchange_site?start=20241201&end=20241210&valcode=usd&sort=exchangedate&order=asc&json",
        base + "exchange?date=20241231&json",
        base + "exchange?valcode=USD&date=19970102&json",
        base + "discount?json", base + "key?json", base + "discount-rate?json", base + "discount?date=20240101&json",
        base + "inflation?period=m&date=202411&json",
        base + "res?date=202411&json",
        base + "monetary?date=20241101&json",
        base + "basindbank?date=20241101&period=m&json",
    ]
    for h in res["links"]:
        if h.startswith("http") and h not in cand:
            cand.append(h)
    for u in cand[:80]:
        res["tests"].append(get(u))
        time.sleep(0.4)
    with open(os.path.join(OUT, "probe.json"), "w", encoding="utf8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    print(len(res["links"]), "links,", len(res["tests"]), "tests")


if __name__ == "__main__":
    main()
