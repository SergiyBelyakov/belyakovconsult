"""Збір відкритих даних НБУ (API bank.gov.ua) у компактні CSV у raw/. Повний збір: fetch_collect.py; щоденне
оновлення останніх періодів: fetch_update.py. Ключ рядка в кожному CSV дозволяє зливати нові вибірки зі старими."""
import csv, datetime as dt, json, os, time
import requests

UA = {"User-Agent": "belyakovconsult-demo/1.0 (+https://www.belyakovconsult.com)"}
B = "https://bank.gov.ua/NBUStatService/v1/statdirectory/"
RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), "raw")
os.makedirs(RAW, exist_ok=True)
CURRENCIES = {"USD": "1996-09-02", "EUR": "1999-01-04", "PLN": "2000-01-01", "GBP": "2000-01-01", "CNY": "2000-01-01", "CHF": "2000-01-01"}
LOG = {"requests": 0, "errors": [], "rows": {}}


def get(url, tries=6):
    for k in range(tries):
        try:
            LOG["requests"] += 1
            r = requests.get(url, headers=UA, timeout=120)
            if r.status_code == 200:
                time.sleep(0.25)
                return r.json() if r.text.strip() else []
            if r.status_code in (429, 500, 502, 503, 504):
                time.sleep(3 * (k + 1)); continue
            LOG["errors"].append([url, r.status_code, r.text[:160]]); return None
        except Exception as e:  # noqa: BLE001
            time.sleep(3 * (k + 1))
            if k == tries - 1: LOG["errors"].append([url, "exc", str(e)[:160]])
    return None


def ymd(d): return d.strftime("%Y%m%d")
def months(start, end):
    y, m = start.year, start.month
    while (y, m) <= (end.year, end.month):
        yield dt.date(y, m, 1)
        m += 1
        if m > 12: y, m = y + 1, 1


# ---------- CSV зі злиттям за ключем ----------
def merge_csv(name, header, rows, key):
    path = os.path.join(RAW, name)
    old = {}
    if os.path.exists(path):
        with open(path, encoding="utf8") as f:
            for r in csv.DictReader(f):
                old[tuple(r[k] for k in key)] = r
    for r in rows:
        old[tuple(str(r[k]) for k in key)] = {h: r[h] for h in header}
    out = sorted(old.values(), key=lambda r: tuple(str(r[k]) for k in key))
    with open(path, "w", encoding="utf8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=header); w.writeheader(); w.writerows(out)
    LOG["rows"][name] = len(out)


# ---------- набори ----------
def fx(cur, start, end):
    """Офіційний курс: щодня, включно з вихідними (НБУ публікує курс на кожен календарний день)."""
    rows, s = [], start
    while s <= end:
        e = min(end, dt.date(s.year + 4, 12, 31))
        data = get(f"https://bank.gov.ua/NBU_Exchange/exchange_site?start={ymd(s)}&end={ymd(e)}&valcode={cur.lower()}&sort=exchangedate&order=asc&json") or []
        for r in data:
            d = dt.datetime.strptime(r["exchangedate"], "%d.%m.%Y").date()
            rows.append({"cur": cur, "date": d.isoformat(), "rate": r["rate_per_unit"] if r.get("rate_per_unit") is not None else r["rate"]})
        s = e + dt.timedelta(days=1)
    merge_csv(f"fx_{cur}.csv", ["cur", "date", "rate"], rows, ["cur", "date"])


def key(start, end):
    """Облікова ставка і ставки овернайт (коридор), щодня."""
    rows, s = [], start
    while s <= end:
        e = min(end, dt.date(s.year, 12, 31))
        for r in get(f"{B}key?start={ymd(s)}&end={ymd(e)}&json") or []:
            rows.append({"date": dt.datetime.strptime(r["dt"], "%Y%m%d").date().isoformat(), "id": r["id_api"], "value": r["value"]})
        s = e + dt.timedelta(days=1)
    merge_csv("key.csv", ["date", "id", "value"], rows, ["date", "id"])


def monthly(name, url_of, keep, fields=("id_api",), start=None, end=None, fname=None):
    """Місячні набори: один запит на місяць, dt = перше число місяця (НБУ ставить дату наступного місяця для звітного)."""
    rows = []
    for m in months(start, end):
        for r in get(url_of(m)) or []:
            if not keep(r): continue
            row = {"dt": r["dt"]}
            for f in fields: row[f] = "" if r.get(f) in (None, "NULL") else r.get(f)
            row["value"] = r.get("value")
            rows.append(row)
    merge_csv(fname or f"{name}.csv", ["dt", *fields, "value"], rows, ["dt", *fields])


def cpi(start, end):
    keep = lambda r: r["id_api"] in ("prices_price_cpi_", "prices_price_ci_") and r["tzep"] in ("PCCM_", "PCPM_", "DTPY_") and (r.get("ku") in (None, "NULL") or (r["mcrd081"] == "Total"))
    monthly("cpi", lambda m: f"{B}inflation?period=m&date={m.strftime('%Y%m')}&json", keep, ("id_api", "mcrd081", "ku", "tzep"), start, end)


def res(start, end):
    monthly("res", lambda m: f"{B}res?date={m.strftime('%Y%m')}&json", lambda r: True, ("id_api", "tzep"), start, end)


def monetary(start, end):
    keep = lambda r: r.get("k076") in (None, "Total", "NULL") or True
    monthly("monetary", lambda m: f"{B}monetary?date={ymd(m)}&json", keep, ("id_api", "k076"), start, end)


def kursf(start, end):
    monthly("kursf", lambda m: f"{B}kursf?date={ymd(m)}&period=m&json", lambda r: True, ("id_api",), start, end)


def banks(start, end):
    monthly("banks", lambda m: f"{B}basindbank?date={ymd(m)}&period=m&json", lambda r: True, ("id_api",), start, end)


def uonia(start, end):
    rows = []
    for r in get(f"https://bank.gov.ua/NBU_uonia?id_api=UONIA_UnsecLoansDepo&start={ymd(start)}&end={ymd(end)}&sort=dt&order=asc&json") or []:
        d = r.get("dt") or r.get("date")
        try: d = dt.datetime.strptime(str(d)[:10].replace("-", ""), "%Y%m%d").date().isoformat()
        except Exception: d = str(d)  # noqa: BLE001
        val = r.get("value", r.get("uonia"))
        rows.append({"date": d, "value": val, "raw": json.dumps({k: r[k] for k in list(r)[:8]}, ensure_ascii=False)})
    merge_csv("uonia.csv", ["date", "value", "raw"], rows, ["date"])


def regions():
    data = get(f"{B}stat/dim/spr_kodter") or []
    merge_csv("regions.csv", ["ku", "txt"], [{"ku": str(r.get("KU") or r.get("ku")), "txt": r.get("TXT") or r.get("txt")} for r in data], ["ku"])


def write_log(task):
    LOG["task"] = task
    LOG["fetched_at"] = dt.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"
    with open(os.path.join(RAW, "sources.json"), "w", encoding="utf8") as f:
        json.dump(LOG, f, ensure_ascii=False, indent=1)
    print(json.dumps({k: LOG[k] for k in ("requests", "rows")}, ensure_ascii=False), len(LOG["errors"]), "errors")
