"""Щоденне оновлення: останні 60 днів курсів, ставок і UONIA, останні 4 місяці місячних наборів."""
import datetime as dt
import nbu_fetch as N

today = dt.date.today()
d60 = today - dt.timedelta(days=60)
m4 = (today.replace(day=1) - dt.timedelta(days=100)).replace(day=1)
for cur in N.CURRENCIES:
    N.fx(cur, d60, today + dt.timedelta(days=1))
N.key(d60, today + dt.timedelta(days=1))
N.cpi(m4, today)
N.res(m4, today)
N.monetary(m4, today)
N.kursf(m4, today)
N.banks(m4, today)
N.uonia(d60, today)
N.write_log("update")
