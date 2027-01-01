"""Аналіз відкритих даних НБУ для демо: з raw/*.csv у public/nbu/data.json і CSV для завантаження.
Запуск: python analyze.py (після fetch_collect.py чи fetch_update.py). Лише стандартна бібліотека Python.

Домовленості про дати (перевірено на відомих значеннях):
  * курси й ставки: день, на який встановлено значення;
  * ІСЦ і валютний ринок (kursf): dt = перше число місяця ПІСЛЯ звітного (dt 2024-11-01 = жовтень 2024);
  * резерви, грошові агрегати, показники банків: залишки на дату dt (на 1 грудня = кінець листопада).
Усі числа, що потрапляють у тексти демо, рахуються тут або в браузері з цих даних.
"""
import csv, datetime as dt, json, math, os, shutil, statistics as st
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw")
OUT = os.path.join(HERE, "..", "public", "nbu")
SITE = os.path.join(HERE, "..", "..", "site", "cases", "nbu-statistics", "assets", "data", "nbu")
os.makedirs(OUT, exist_ok=True)
CUR = ["USD", "EUR", "PLN", "GBP", "CNY", "CHF"]
D = dt.date
iso = lambda d: d.isoformat()


def rd(name):
    p = os.path.join(RAW, name)
    if not os.path.exists(p): return []
    with open(p, encoding="utf8") as f: return list(csv.DictReader(f))


def num(v):
    try:
        x = float(v)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def pdt(s): return D(int(s[:4]), int(s[4:6]), int(s[6:8])) if len(s) == 8 else D.fromisoformat(s[:10])
def mi(d): return d.year * 12 + d.month - 1                      # індекс місяця
def ms(k): return f"{k // 12}-{k % 12 + 1:02d}"
def prev_m(d): return mi(d) - 1                                   # звітний місяць для dt наступного місяця
def r(v, n=2): return None if v is None else round(v, n)


# ---------- курси: щодня, пропуски заповнено попереднім значенням ----------
fx = {}
for c in CUR:
    rows = [(D.fromisoformat(x["date"]), num(x["rate"])) for x in rd(f"fx_{c}.csv")]
    rows = [(d, v) for d, v in rows if v]
    if not rows: continue
    rows.sort()
    s, e = rows[0][0], rows[-1][0]
    byd = dict(rows)
    v, out, filled = None, [], 0
    for i in range((e - s).days + 1):
        d = s + dt.timedelta(i)
        if d in byd: v = byd[d]
        else: filled += 1
        out.append(v)
    fx[c] = {"s": s, "v": out, "filled": filled, "src_rows": len(rows)}

usd = fx["USD"]
U0, UV = usd["s"], usd["v"]
udays = [U0 + dt.timedelta(i) for i in range(len(UV))]
LAST_FX = udays[-1]


def rate_on(c, d):
    f = fx[c]; i = (d - f["s"]).days
    return f["v"][i] if 0 <= i < len(f["v"]) else None


def enc(vals, k=10000):
    """Цілі десятитисячні частки з різницями: стискається в рази краще за дробові числа."""
    out, prev = [], 0
    for v in vals:
        q = int(round(v * k)); out.append(q - prev); prev = q
    return out


# робочі дні: НБУ встановлює курс на вихідні в п'ятницю, тож зміни рахуємо між буднями
bd = [(d, v) for d, v in zip(udays, UV) if d.weekday() < 5]
chg = [(bd[i][0], bd[i - 1][1], bd[i][1], (bd[i][1] / bd[i - 1][1] - 1) * 100) for i in range(1, len(bd))]

# ---------- режими: довгі періоди майже незмінного курсу ----------
regimes, i = [], 0
while i < len(UV):
    lo = hi = UV[i]; j = i
    while j + 1 < len(UV):
        nlo, nhi = min(lo, UV[j + 1]), max(hi, UV[j + 1])
        if (nhi - nlo) / nlo > 0.004: break
        lo, hi, j = nlo, nhi, j + 1
    if j - i + 1 >= 90:
        seg = UV[i:j + 1]
        regimes.append({"a": iso(udays[i]), "b": iso(udays[j]), "days": j - i + 1, "lvl": r(st.median(seg), 4),
                        "lo": r(lo, 4), "hi": r(hi, 4), "exact": lo == hi})
        i = j + 1
    else:
        i += 1

# сусідні періоди з близьким рівнем зливаємо; лишаємо довші за 120 днів
merged = []
for g in regimes:
    if merged and (D.fromisoformat(g["a"]) - D.fromisoformat(merged[-1]["b"])).days <= 45 and abs(g["lvl"] / merged[-1]["lvl"] - 1) <= 0.015:
        m = merged[-1]; m.update({"b": g["b"], "lo": min(m["lo"], g["lo"]), "hi": max(m["hi"], g["hi"]), "exact": m["exact"] and g["exact"] and m["lo"] == g["lo"]})
        m["days"] = (D.fromisoformat(m["b"]) - D.fromisoformat(m["a"])).days + 1
        seg = [v for d, v in zip(udays, UV) if m["a"] <= iso(d) <= m["b"]]; m["lvl"] = r(st.median(seg), 4)
    else:
        merged.append(dict(g))
regimes = [g for g in merged if g["days"] >= 120]

# найбільші денні стрибки (обидва напрями), без перших місяців 1996 року з нерегулярними записами
jumps = sorted([c for c in chg if c[0] >= D(1997, 1, 1)], key=lambda c: -abs(c[3]))[:10]
jumps = [{"d": iso(c[0]), "r0": r(c[1], 4), "r1": r(c[2], 4), "pct": r(c[3], 2)} for c in jumps]

# ---------- роки: зміна, діапазон, мінливість ----------
years = []
for y in range(U0.year + 1, LAST_FX.year + 1):
    ys = [c for c in chg if c[0].year == y]
    pts = [(d, v) for d, v in zip(udays, UV) if d.year == y]
    if len(ys) < 20 or not pts: continue
    prev_end = rate_on("USD", D(y - 1, 12, 31)) or pts[0][1]
    p = [c[3] for c in ys]
    up = max(ys, key=lambda c: c[3]); dn = min(ys, key=lambda c: c[3])
    years.append({"y": y, "first": r(prev_end, 4), "last": r(pts[-1][1], 4), "chg": r((pts[-1][1] / prev_end - 1) * 100, 2),
                  "hi": r(max(v for _, v in pts), 4), "lo": r(min(v for _, v in pts), 4), "sd": r(st.pstdev(p), 3),
                  "upDays": sum(1 for x in p if x > 0.0001), "dnDays": sum(1 for x in p if x < -0.0001), "flat": sum(1 for x in p if abs(x) <= 0.0001),
                  "maxUp": r(up[3], 2), "maxUpD": iso(up[0]), "maxDn": r(dn[3], 2), "maxDnD": iso(dn[0]), "n": len(p), "partial": pts[-1][0] < D(y, 12, 31)})

# ---------- середні місячні курси й девальвація за рік ----------
mavg = defaultdict(list)
for d, v in zip(udays, UV): mavg[mi(d)].append(v)
mavg = {k: sum(v) / len(v) for k, v in mavg.items() if len(v) >= 20 or k == mi(LAST_FX)}
dep = {k: (mavg[k] / mavg[k - 12] - 1) * 100 for k in mavg if k - 12 in mavg}

# кризи: місяці, коли гривня за рік подешевшала до долара більш ніж на 30% (сусідні епізоди злито)
crises, cur = [], None
for k in sorted(dep):
    if dep[k] > 30:
        if cur and k - cur["b"] <= 4: cur["b"] = k
        else:
            cur = {"a": k, "b": k}; crises.append(cur)
for c in crises:
    seg = {k: dep[k] for k in dep if c["a"] <= k <= c["b"]}
    pk = max(seg, key=seg.get)
    c.update({"peak": ms(pk), "dep": r(seg[pk], 1), "a": ms(c["a"]), "b": ms(c["b"])})
crises = [c for c in crises if c["a"] >= "1998"]

# ---------- облікова ставка й коридор: точки змін ----------
keyr = defaultdict(dict)
for x in rd("key.csv"):
    v = num(x["value"])
    if v is not None: keyr[x["id"]][D.fromisoformat(x["date"])] = v


def changes(m):
    out, prev = [], None
    for d in sorted(m):
        if m[d] != prev: out.append([iso(d), m[d]]); prev = m[d]
    return out


policy = changes(keyr["KEY_PolicyRate"])
cd = changes(keyr.get("KEY_RateOvernightCD", {}))
onl = changes(keyr.get("KEY_RateOvernightLoans", {}))
LAST_KEY = max(keyr["KEY_PolicyRate"])
def key_on(d):
    v = None
    for a, x in policy:
        if a <= iso(d): v = x
        else: break
    return v


# ---------- ІСЦ ----------
cpi_nat = defaultdict(dict)       # (id, group, tzep) -> {k: v}
cpi_reg = defaultdict(dict)       # (ku, tzep) -> {k: v}
for x in rd("cpi.csv"):
    v = num(x["value"])
    if v is None: continue
    k = prev_m(pdt(x["dt"]))
    if x["ku"] in ("", "NULL", "None"): cpi_nat[(x["id_api"], x["mcrd081"], x["tzep"])][k] = v
    elif x["mcrd081"] == "Total" and x["id_api"] == "prices_price_cpi_": cpi_reg[(x["ku"], x["tzep"])][k] = v
yy = cpi_nat[("prices_price_cpi_", "Total", "PCCM_")]
K0, K1 = min(yy), max(yy)
krange = range(K0, K1 + 1)
ser = lambda m, n=1: [r(m.get(k), n) for k in krange]
groups = [f"{g:02d}" for g in range(1, 13)]
cpi = {"k0": ms(K0), "yy": ser(yy), "mm": ser(cpi_nat[("prices_price_cpi_", "Total", "PCPM_")]),
       "ytd": ser(cpi_nat[("prices_price_cpi_", "Total", "DTPY_")]), "core": ser(cpi_nat[("prices_price_ci_", "Total", "PCCM_")]),
       "g": {g: ser(cpi_nat[("prices_price_cpi_", g, "PCCM_")]) for g in groups}}


def chain(mm, k):
    """Річна зміна з дванадцяти місячних (для областей НБУ публікує лише місячні зміни й зміну з грудня)."""
    vals = [mm.get(k - j) for j in range(12)]
    if any(v is None for v in vals): return None
    p = 1.0
    for v in vals: p *= 1 + v / 100
    return (p - 1) * 100


# перевірка способу: ланцюг місячних змін країни проти офіційної річної інфляції
mm_nat = cpi_nat[("prices_price_cpi_", "Total", "PCPM_")]
errs = [abs(chain(mm_nat, k) - yy[k]) for k in krange if chain(mm_nat, k) is not None and k in yy]
chain_err = {"mae": r(sum(errs) / len(errs), 2), "max": r(max(errs), 2), "n": len(errs)}

REG_ID = {"1": "vin", "2": "vol", "3": "dni", "4": "don", "5": "zhy", "6": "zak", "7": "zap", "8": "ivf", "9": "kyo", "10": "kir", "11": "cri", "12": "luh",
          "13": "lvi", "14": "myk", "15": "ode", "16": "pol", "17": "riv", "18": "sum", "19": "ter", "20": "kha", "21": "khe", "22": "khm", "23": "che",
          "24": "chn", "25": "chv", "26": "kyc", "29": "sev"}
reg = {"k0": ms(K0), "yy": {}, "mm": {}, "last": {}}
for ku, rid in REG_ID.items():
    mm = cpi_reg.get((ku, "PCPM_"), {})
    if not mm: continue
    reg["mm"][rid] = ser(mm)
    reg["yy"][rid] = [r(chain(mm, k), 1) for k in krange]
    reg["last"][rid] = ms(max(mm))

# ---------- переніс курсу в ціни: кореляція за лагами і регресія ----------
def corr(xs, ys):
    n = len(xs); mx, my = sum(xs) / n, sum(ys) / n
    sxy = sum((a - mx) * (b - my) for a, b in zip(xs, ys)); sxx = sum((a - mx) ** 2 for a in xs); syy = sum((b - my) ** 2 for b in ys)
    return sxy / math.sqrt(sxx * syy) if sxx and syy else 0


def ols(xs, ys):
    n = len(xs); mx, my = sum(xs) / n, sum(ys) / n
    b = sum((a - mx) * (c - my) for a, c in zip(xs, ys)) / sum((a - mx) ** 2 for a in xs)
    a = my - b * mx
    res = [c - (a + b * x) for x, c in zip(xs, ys)]
    r2 = 1 - sum(e * e for e in res) / sum((c - my) ** 2 for c in ys)
    return a, b, r2


def pass_through(k_from, k_to, lags=19):
    rs = []
    for L in range(lags):
        ks = [k for k in krange if k_from <= k <= k_to and k in yy and (k - L) in dep]
        rs.append(corr([dep[k - L] for k in ks], [yy[k] for k in ks]) if len(ks) > 24 else None)
    best = max(range(lags), key=lambda L: rs[L] if rs[L] is not None else -9)
    ks = [k for k in krange if k_from <= k <= k_to and k in yy and (k - best) in dep]
    a, b, r2 = ols([dep[k - best] for k in ks], [yy[k] for k in ks])
    return {"r": [r(x, 3) for x in rs], "best": best, "a": r(a, 3), "b": r(b, 3), "r2": r(r2, 3), "n": len(ks), "k0": ms(ks[0]), "k1": ms(ks[-1]),
            "pts": [[r(dep[k - best], 1), yy[k], ms(k)] for k in ks]}


pt_all = pass_through(K0, K1)
split = mi(D(2016, 1, 1))
pt_old = pass_through(K0, split - 1)
pt_new = pass_through(split, K1)
for p in (pt_old, pt_new): p.pop("pts")

# ---------- резерви (залишок на дату), валютний ринок (звітний місяць) ----------
resm = defaultdict(dict)
for x in rd("res.csv"):
    v = num(x["value"])
    if v is not None: resm[x["id_api"]][pdt(x["dt"])] = v
rd_ = sorted(resm["RES_OffReserveAssets"])
res = {"d0": iso(rd_[0]), "tot": [r(resm["RES_OffReserveAssets"].get(d), 1) for d in rd_]}
for key_, id_ in (("fx", "RES_ForCurrencyAssets"), ("gold", "RES_Gold"), ("sdr", "RES_SDRs"), ("imf", "RES_IMFResPosition"), ("oth", "RES_OthReserveAssets")):
    res[key_] = [r(resm[id_].get(d), 1) for d in rd_]

fxm_raw = defaultdict(dict)
for x in rd("kursf.csv"):
    v = num(x["value"])
    if v is not None: fxm_raw[x["id_api"]][prev_m(pdt(x["dt"]))] = v
FK0 = min(fxm_raw["VolumNbuICM_SelPerM"]); FK1 = max(fxm_raw["VolumNbuICM_SelPerM"])
fr = range(FK0, FK1 + 1)
mln = lambda m: [r(m[k] / 1e6, 1) if k in m else None for k in fr]
fxm = {"k0": ms(FK0), "sell": mln(fxm_raw["VolumNbuICM_SelPerM"]), "buy": mln(fxm_raw["VolumNbuICM_BuyPerM"]),
       "hhCash": [r(-fxm_raw["CashVolumBalPerM"][k] / 1e6, 1) if k in fxm_raw["CashVolumBalPerM"] else None for k in fr],
       "hhBuy": mln(fxm_raw["TotalCliBuyPerMFO"]), "hhSell": mln(fxm_raw["TotalCliSelPerMFO"]),
       "cliBuy": mln(fxm_raw["TotalCliBuyPerM"]), "cliSell": mln(fxm_raw["TotalCliSelPerM"]),
       "avgCash": [r(fxm_raw["AvgKursPerM"].get(k), 4) for k in fr]}
fxm["net"] = [r(b - s, 1) if b is not None and s is not None else None for b, s in zip(fxm["buy"], fxm["sell"])]

# зміна резервів за місяць = операції НБУ на ринку + інші потоки (допомога, борг, переоцінка)
res_at = {d: v for d, v in zip(rd_, res["tot"])}
dec = {"k0": ms(FK0), "d": [], "nbu": [], "oth": []}
for k in fr:
    a, b = D(k // 12, k % 12 + 1, 1), D((k + 1) // 12, (k + 1) % 12 + 1, 1)
    net = fxm["net"][k - FK0]
    if a in res_at and b in res_at and net is not None:
        d_ = res_at[b] - res_at[a]; dec["d"].append(r(d_, 1)); dec["nbu"].append(net); dec["oth"].append(r(d_ - net, 1))
    else:
        dec["d"].append(None); dec["nbu"].append(None); dec["oth"].append(None)

# ---------- гроші і банки (залишки на дату) ----------
monm = defaultdict(dict)
for x in rd("monetary.csv"):
    v = num(x["value"])
    if v is not None and x["k076"] == "Total" and x["id_api"] in ("M0", "M1", "M2", "M3"): monm[x["id_api"]][pdt(x["dt"])] = v
md = sorted(monm["M3"])
money = {"d0": iso(md[0]), **{k.lower(): [r(monm[k].get(d) / 1e3, 2) if monm[k].get(d) is not None else None for d in md] for k in ("M0", "M1", "M2", "M3")}}

bk = defaultdict(dict)
for x in rd("banks.csv"):
    v = num(x["value"])
    if v is not None: bk[x["id_api"]][pdt(x["dt"])] = v
bdates = sorted(bk["BS3_Assets"])
bn = lambda id_, n=1, k=1e3: [r(bk[id_].get(d) / k, n) if bk[id_].get(d) is not None else None for d in bdates]
banks = {"d0": iso(bdates[0]), "n": bn("BS3_NumberBanks", 0, 1), "nF": bn("BS3_NumberBanksFCap", 0, 1), "n100": bn("BS3_NumberBanks100FCap", 0, 1),
         "iglb": bn("BS3_IGLB"), "corp": bn("BS3_CorporateLoans"), "corpFC": bn("BS3_CorporateLoansFC"), "retail": bn("BS3_RetailLoans"),
         "hhNC": bn("BS3_AmountsDueIndividNC"), "hhFC": bn("BS3_AmountsDueIndividFC"), "coNC": bn("BS3_AmountsDueCorpNC"), "coFC": bn("BS3_AmountsDueCorpFC"),
         "assets": bn("BS3_Assets"), "equity": bn("BS3_Equity"), "roe": bn("BS3_ReturnEquity", 1, 1), "roa": bn("BS3_ReturnAssets", 1, 1)}

# ---------- підсумки для плиток і текстів ----------
def pct_rank(vals, v): vals = [x for x in vals if x is not None]; return r(100 * sum(1 for x in vals if x < v) / len(vals), 1)


def prev_rate(c):
    """Попередній офіційний курс: день перед тим, як почав діяти поточний (вихідні й свята ділять один курс, тож не далі трьох днів)."""
    v = fx[c]["v"]; j = len(v) - 1
    while j > 0 and v[j - 1] == v[-1] and len(v) - 1 - (j - 1) <= 3: j -= 1
    return (v[j - 1], fx[c]["s"] + dt.timedelta(j - 1)) if j > 0 else (None, None)


usd_now = UV[-1]
usd_prev, usd_prev_d = prev_rate("USD")
ago = lambda c, days: rate_on(c, LAST_FX - dt.timedelta(days))
kpi = {
    "usd": {"d": iso(LAST_FX), "v": usd_now, "d1": r((usd_now / usd_prev - 1) * 100, 2) if usd_prev else None, "d1From": iso(usd_prev_d) if usd_prev else None,
            "d30": r((usd_now / ago("USD", 30) - 1) * 100, 2), "d365": r((usd_now / ago("USD", 365) - 1) * 100, 2), "rank": pct_rank(UV, usd_now),
            "max": r(max(UV), 4), "maxD": iso(udays[max(range(len(UV)), key=lambda j: UV[j])])},
    "eur": {"d": iso(LAST_FX), "v": rate_on("EUR", LAST_FX), "d30": r((rate_on("EUR", LAST_FX) / ago("EUR", 30) - 1) * 100, 2),
            "d365": r((rate_on("EUR", LAST_FX) / ago("EUR", 365) - 1) * 100, 2), "rank": pct_rank(fx["EUR"]["v"], rate_on("EUR", LAST_FX))},
    "key": {"v": policy[-1][1], "since": policy[-1][0], "prev": policy[-2][1] if len(policy) > 1 else None,
            "days": (LAST_KEY - D.fromisoformat(policy[-1][0])).days, "n12": sum(1 for a, _ in policy if a > iso(LAST_KEY - dt.timedelta(365)))},
    "cpi": {"k": ms(K1), "yy": yy[K1], "mm": mm_nat.get(K1), "core": cpi_nat[("prices_price_ci_", "Total", "PCCM_")].get(K1),
            "yy12": yy.get(K1 - 12), "min": min(yy.values()), "minK": ms(min(yy, key=yy.get)), "max": max(yy.values()), "maxK": ms(max(yy, key=yy.get))},
    "res": {"d": iso(rd_[-1]), "v": res["tot"][-1], "m1": r(res["tot"][-1] - res["tot"][-2], 1), "y1": r(res["tot"][-1] - res["tot"][-13], 1),
            "max": max(x for x in res["tot"] if x), "maxD": iso(rd_[max(range(len(rd_)), key=lambda j: res["tot"][j] or 0)])},
    "nbu": {"k": ms(FK1), "net": fxm["net"][-1], "y12": r(sum(x for x in fxm["net"][-12:] if x is not None), 1),
            "rec": min(x for x in fxm["net"] if x is not None), "recK": ms(FK0 + min(range(len(fxm["net"])), key=lambda j: fxm["net"][j] if fxm["net"][j] is not None else 9e9))},
}
# реальна ставка: облікова на кінець місяця мінус річна інфляція того місяця
real = {}
for k in krange:
    end = D((k + 1) // 12, (k + 1) % 12 + 1, 1) - dt.timedelta(1)
    kv = key_on(min(end, LAST_KEY))
    if kv is not None and k in yy: real[k] = kv - yy[k]
kpi["real"] = {"k": ms(K1), "v": r(real.get(K1), 1), "negMonths": sum(1 for v in real.values() if v < 0), "n": len(real)}
dl = bdates[-1]
dep_tot = bk["BS3_AmountsDueIndivid"].get(dl, 0) + bk["BS3_AmountsDueCorp"].get(dl, 0)
dep_fc = bk["BS3_AmountsDueIndividFC"].get(dl, 0) + bk["BS3_AmountsDueCorpFC"].get(dl, 0)
kpi["dollar"] = {"d": iso(dl), "v": r(100 * dep_fc / dep_tot, 1) if dep_tot else None}
# періоди, коли банки тримали більше ОВДП, ніж кредитів бізнесу
over = [d for d in bdates if bk["BS3_IGLB"].get(d, 0) > bk["BS3_CorporateLoans"].get(d, 1e18)]
segs = []
for d in over:
    if segs and bdates.index(d) == bdates.index(segs[-1][1]) + 1: segs[-1][1] = d
    else: segs.append([d, d])
kpi["iglb"] = {"segs": [[iso(a), iso(b)] for a, b in segs], "months": len(over), "now": bk["BS3_IGLB"].get(dl, 0) > bk["BS3_CorporateLoans"].get(dl, 1e18)}
# курси всіх валют для стрічки: поточний і попередній офіційний
kpi["tick"] = {c: {"v": fx[c]["v"][-1], "p": prev_rate(c)[0], "d": r((fx[c]["v"][-1] / prev_rate(c)[0] - 1) * 100, 2) if prev_rate(c)[0] else None} for c in fx}

meta = {
    "updated": dt.datetime.now(dt.timezone.utc).replace(microsecond=0, tzinfo=None).isoformat() + "Z",
    "fetched": json.load(open(os.path.join(RAW, "sources.json"), encoding="utf8")).get("fetched_at") if os.path.exists(os.path.join(RAW, "sources.json")) else None,
    "last": {"fx": iso(LAST_FX), "key": iso(LAST_KEY), "cpi": ms(K1), "res": iso(rd_[-1]), "fxm": ms(FK1), "money": iso(md[-1]), "banks": iso(bdates[-1])},
    "first": {"fx": iso(U0), "key": policy[0][0], "cpi": ms(K0), "res": iso(rd_[0]), "fxm": ms(FK0), "money": iso(md[0]), "banks": iso(bdates[0])},
    "filled": {c: fx[c]["filled"] for c in fx},
}
data = {
    "meta": meta,
    "fx": {c: {"s": iso(fx[c]["s"]), "q": enc(fx[c]["v"])} for c in fx},
    "key": {"policy": policy, "cd": cd, "onl": onl},
    "cpi": cpi, "reg": reg, "res": res, "fxm": fxm, "dec": dec, "money": money, "banks": banks,
    "an": {"regimes": regimes, "jumps": jumps, "years": years, "crises": crises, "pass": pt_all, "passOld": pt_old, "passNew": pt_new,
           "chainErr": chain_err, "dep": {"k0": ms(min(dep)), "v": [r(dep.get(k), 2) for k in range(min(dep), max(dep) + 1)]},
           "real": {"k0": ms(K0), "v": [r(real.get(k), 1) for k in krange]}},
    "kpi": kpi,
}
# час оновлення змінюється лише тоді, коли змінилися самі дані: у дні без нових даних файл лишається той самий
def core(d): return json.dumps({**d, "meta": {**d.get("meta", {}), "updated": None, "fetched": None}}, ensure_ascii=False, sort_keys=True)
PATH = os.path.join(OUT, "data.json")
old = None
if os.path.exists(PATH):
    try: old = json.load(open(PATH, encoding="utf8"))
    except Exception: old = None  # noqa: BLE001
CHANGED = old is None or core(old) != core(data)
if CHANGED:
    with open(PATH, "w", encoding="utf8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
else:
    meta["updated"] = old["meta"]["updated"]


# ---------- CSV для завантаження ----------
def wcsv(name, header, rows):
    with open(os.path.join(OUT, name), "w", encoding="utf8", newline="") as f:
        w = csv.writer(f); w.writerow(header); w.writerows(rows)


wcsv("nbu_fx_daily.csv", ["date", *CUR], [[iso(d), *[r(rate_on(c, d), 4) if c in fx else "" for c in CUR]] for d in udays])
wcsv("nbu_policy_rate.csv", ["date", "policy_rate", "overnight_cd_rate", "overnight_loan_rate"],
     [[d, key_on(D.fromisoformat(d)), next((v for a, v in reversed(cd) if a <= d), ""), next((v for a, v in reversed(onl) if a <= d), "")]
      for d in sorted({a for a, _ in policy + cd + onl})])
wcsv("nbu_cpi_monthly.csv", ["month", "cpi_yoy", "cpi_mom", "cpi_vs_dec", "core_yoy", *[f"group_{g}_yoy" for g in groups], "real_policy_rate", "uah_usd_depreciation_yoy"],
     [[ms(k), yy.get(k), mm_nat.get(k), cpi["ytd"][k - K0], cpi["core"][k - K0], *[cpi["g"][g][k - K0] for g in groups], r(real.get(k), 2), r(dep.get(k), 2)] for k in krange])
wcsv("nbu_cpi_regions.csv", ["month", "region", "cpi_mom", "cpi_yoy_chained"],
     [[ms(k), rid, reg["mm"][rid][k - K0], reg["yy"][rid][k - K0]] for rid in reg["mm"] for k in krange if reg["mm"][rid][k - K0] is not None])
wcsv("nbu_reserves.csv", ["as_of", "total_mln_usd", "fx_mln_usd", "gold_mln_usd", "sdr_mln_usd", "imf_position_mln_usd", "other_mln_usd"],
     [[iso(d), *[res[k][j] for k in ("tot", "fx", "gold", "sdr", "imf", "oth")]] for j, d in enumerate(rd_)])
wcsv("nbu_fx_market.csv", ["month", "nbu_sales_mln_usd", "nbu_purchases_mln_usd", "nbu_net_mln_usd", "households_cash_net_purchases_mln_usd",
                          "reserves_change_mln_usd", "other_flows_mln_usd", "avg_cash_rate"],
     [[ms(k), fxm["sell"][j], fxm["buy"][j], fxm["net"][j], fxm["hhCash"][j], dec["d"][j], dec["oth"][j], fxm["avgCash"][j]] for j, k in enumerate(fr)])
wcsv("nbu_money_banks.csv", ["as_of", "m0_bn_uah", "m1_bn_uah", "m2_bn_uah", "m3_bn_uah"], [[iso(d), *[money[k][j] for k in ("m0", "m1", "m2", "m3")]] for j, d in enumerate(md)])
wcsv("nbu_banks.csv", ["as_of", "banks", "foreign_capital_banks", "govt_bonds_bn_uah", "corporate_loans_bn_uah", "retail_loans_bn_uah",
                       "household_deposits_uah_bn", "household_deposits_fx_bn_uah", "corporate_deposits_uah_bn", "corporate_deposits_fx_bn_uah", "roe_pct"],
     [[iso(d), *[banks[k][j] for k in ("n", "nF", "iglb", "corp", "retail", "hhNC", "hhFC", "coNC", "coFC", "roe")]] for j, d in enumerate(bdates)])
wcsv("nbu_usd_years.csv", ["year", "rate_start", "rate_end", "change_pct", "high", "low", "daily_sd_pct", "days_up", "days_down", "days_flat", "max_daily_up_pct", "max_up_date", "max_daily_down_pct", "max_down_date"],
     [[y["y"], y["first"], y["last"], y["chg"], y["hi"], y["lo"], y["sd"], y["upDays"], y["dnDays"], y["flat"], y["maxUp"], y["maxUpD"], y["maxDn"], y["maxDnD"]] for y in years])
wcsv("nbu_passthrough.csv", ["lag_months", "correlation"], [[L, v] for L, v in enumerate(pt_all["r"])])

# копія в зібраний сайт: щоденне оновлення не потребує перебудови демо
if os.path.isdir(os.path.dirname(SITE)):
    os.makedirs(SITE, exist_ok=True)
    for f in os.listdir(OUT): shutil.copy2(os.path.join(OUT, f), os.path.join(SITE, f))

print(json.dumps({"changed": CHANGED, "updated": meta["updated"], "last": meta["last"], "regimes": len(regimes), "crises": [c["a"] + ".." + c["b"] for c in crises],
                  "pass": {k: pt_all[k] for k in ("best", "b", "r2", "n")}, "passOld": {k: pt_old[k] for k in ("best", "b", "r2")},
                  "passNew": {k: pt_new[k] for k in ("best", "b", "r2")}, "chainErr": chain_err,
                  "size_kb": round(os.path.getsize(os.path.join(OUT, "data.json")) / 1024)}, ensure_ascii=False))
