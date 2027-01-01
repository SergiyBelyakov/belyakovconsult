"""Повний збір історії відкритих даних НБУ (одноразово або для перезбору)."""
import datetime as dt
import nbu_fetch as N

today = dt.date.today()
for cur, s in N.CURRENCIES.items():
    N.fx(cur, dt.date.fromisoformat(s), today + dt.timedelta(days=1))
N.key(dt.date(2000, 1, 1), today + dt.timedelta(days=1))
N.cpi(dt.date(2007, 2, 1), today)
N.res(dt.date(2002, 12, 1), today)
N.monetary(dt.date(2003, 1, 1), today)
N.kursf(dt.date(2017, 1, 1), today)
N.banks(dt.date(2016, 1, 1), today)
N.uonia(dt.date(2020, 6, 1), today)
N.regions()
N.write_log("collect")
