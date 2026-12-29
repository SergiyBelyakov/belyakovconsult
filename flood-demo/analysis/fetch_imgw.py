"""IMGW-PIB (danepubliczne.imgw.pl): щоденні гідрологічні дані (рівень, витрата, температура води, льодові явища) постів
басейну Бебжі (код річки за MPHP починається з 262) і метеорологічні дані (кліматичні, опадові й синоптичні станції)
на північному сході Польщі. Роки 2001-2025. Координати станцій з API IMGW, запасно назви GeoNames.

Запуск лише в GitHub Actions (flood-data.yml, задача imgw). Вихід: raw/imgw/*.csv.gz, stations_*.json, sources_imgw.json,
log_imgw.txt. Ліцензія: «Źródłem pochodzenia danych jest Instytut Meteorologii i Gospodarki Wodnej - Państwowy Instytut
Badawczy», дані перероблено."""
import csv, gzip, io, json, re, time, zipfile, hashlib, datetime as dt
from concurrent.futures import ThreadPoolExecutor
import requests
from common import RAW, YEARS, log_to

OUT = RAW / 'imgw'; OUT.mkdir(parents=True, exist_ok=True)
log = log_to(RAW / 'log_imgw.txt')
B = 'https://danepubliczne.imgw.pl/data/dane_pomiarowo_obserwacyjne/'
S = requests.Session()
SOURCES = []


def get(url, tries=4):
    for i in range(tries):
        try:
            r = S.get(url, timeout=180)
            if r.status_code == 404:
                return None
            r.raise_for_status()
            SOURCES.append({'url': url, 'bytes': len(r.content), 'sha256': hashlib.sha256(r.content).hexdigest()[:16]})
            return r.content
        except Exception as e:
            if i == tries - 1:
                log('FAIL', url, type(e).__name__, str(e)[:200])
                return None
            time.sleep(3 + 5 * i)


def zip_rows(content):
    # файли 2023-2024 років IMGW випустило в іншому вигляді: UTF-8 (часом з BOM) і крапка з комою замість коми
    z = zipfile.ZipFile(io.BytesIO(content))
    out = {}
    for nm in z.namelist():
        raw = z.read(nm)
        if raw.startswith(b'\xef\xbb\xbf'):
            txt = raw.decode('utf-8-sig', 'replace')
        else:
            try:
                txt = raw.decode('utf-8')
            except UnicodeDecodeError:
                txt = raw.decode('cp1250', 'replace')
        first = txt[:2000].splitlines()[0] if txt else ''
        delim = ';' if first.count(';') > first.count(',') else ','
        rows = []
        for row in csv.reader(io.StringIO(txt), delimiter=delim):
            if not row:
                continue
            # у файлах 2023-2024 років увесь рядок узято в лапки: розбираємо його ще раз
            if len(row) == 1 and delim in row[0]:
                row = next(csv.reader([row[0]], delimiter=delim))
            rows.append([c.strip().strip('"').strip() for c in row])
        out[nm] = rows
    return out


def listing(url):
    r = get(url)
    return re.findall(r'href="([^"?/][^"]*)"', r.decode('utf8', 'replace')) if r else []


def in_region(code):
    c = code.strip().lstrip('0')
    c = code.strip()
    return len(c) == 9 and c[1:3] in ('53', '54') and c[3:5] in ('21', '22', '23')


def hydro():
    rows, ice, info = [], [], {}
    urls = []
    for y in YEARS:
        names = listing(B + f'dane_hydrologiczne/dobowe/{y}/')
        urls += [(y, B + f'dane_hydrologiczne/dobowe/{y}/{n}') for n in names if n.endswith('.zip')]
    log('hydro files', len(urls))
    # пости басейну: код річки за MPHP починається з 262 (Бебжа)
    lst = get(B + 'dane_hydrologiczne/lista_stacji_hydro.csv').decode('cp1250', 'replace')
    codes = set()
    for row in csv.reader(io.StringIO(lst)):
        if len(row) >= 3 and re.search(r'\(262\d*\)', row[2]):
            codes.add(row[0].strip().strip('"').strip())
    log('basin station codes', len(codes))
    with ThreadPoolExecutor(8) as ex:
        res = list(ex.map(lambda u: (u[0], u[1], get(u[1])), urls))
    for y, url, content in res:
        if not content:
            continue
        for nm, lines in zip_rows(content).items():
            n0 = len(rows) + len(ice)
            for r in lines:
                if len(r) < 6:
                    continue
                code = r[0].strip().strip('"').strip()
                m = re.search(r'\((\d+)\)', r[2])
                if code not in codes and not (m and m.group(1).startswith('262')):
                    continue
                r[0] = code
                if nm.startswith('codz'):
                    rows.append(r[:10])
                else:
                    ice.append(r)
            if len(rows) + len(ice) == n0:
                hits = [ln for ln in lines if any('BURZYN' in c.upper() or 'BIEBRZA' in c.upper() for c in ln[:3])]
                log('no basin rows in', url, nm, len(lines), lines[:2], 'name hits', len(hits), hits[:3])
            elif y >= 2023:
                log('rows from', url, nm, len(rows) + len(ice) - n0)
    # опис форматів
    for n in listing(B + 'dane_hydrologiczne/dobowe/'):
        if not re.fullmatch(r'\d{4}/', n):
            c = get(B + 'dane_hydrologiczne/dobowe/' + n)
            if c and len(c) < 200000:
                info[n] = c.decode('cp1250', 'replace')
    for n in ['lista_stacji_hydro.csv', 'hydrologia_info_ogolne.txt', 'UWAGA.txt', 'lista_zmian_hydro.txt']:
        c = get(B + 'dane_hydrologiczne/' + n)
        if c:
            (OUT / n).write_bytes(c)
    with gzip.open(OUT / 'hydro.csv.gz', 'wt', encoding='utf8', newline='') as f:
        w = csv.writer(f); w.writerow(['code', 'name', 'river', 'hyear', 'hmonth', 'day', 'H_cm', 'Q_m3s', 'Tw_C', 'month'])
        w.writerows(rows)
    with gzip.open(OUT / 'ice.csv.gz', 'wt', encoding='utf8', newline='') as f:
        w = csv.writer(f); w.writerows(ice)
    (OUT / 'hydro_info.json').write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding='utf8')
    st = sorted({(r[0], r[1], r[2]) for r in rows})
    log('hydro rows', len(rows), 'ice rows', len(ice), 'stations', len(st))
    for s in st:
        log('  ', s)


def meteo():
    out = {'klimat': [], 'klimat_t': [], 'opad': [], 'synop': [], 'synop_t': []}
    urls = []
    for y in YEARS:
        for kind, suf in [('klimat', 'k'), ('opad', 'o')]:
            urls += [(kind, B + f'dane_meteorologiczne/dobowe/{kind}/{y}/{y}_{m:02d}_{suf}.zip') for m in range(1, 13)]
        urls += [('synop', B + f'dane_meteorologiczne/dobowe/synop/{y}/{n}') for n in listing(B + f'dane_meteorologiczne/dobowe/synop/{y}/') if n.endswith('.zip')]
    # 2000 рік (для розігріву моделей) лежить в архіві 1996_2000
    for kind, suf in [('klimat', 'k'), ('opad', 'o')]:
        names = listing(B + f'dane_meteorologiczne/dobowe/{kind}/1996_2000/')
        urls += [(kind, B + f'dane_meteorologiczne/dobowe/{kind}/1996_2000/{n}') for n in names if n.startswith('2000') and n.endswith('.zip')]
    names = listing(B + 'dane_meteorologiczne/dobowe/synop/1996_2000/')
    urls += [('synop', B + f'dane_meteorologiczne/dobowe/synop/1996_2000/{n}') for n in names if n.endswith('.zip')]
    log('meteo files', len(urls))
    with ThreadPoolExecutor(8) as ex:
        res = list(ex.map(lambda u: (u[0], u[1], get(u[1])), urls))
    for kind, url, content in res:
        if not content:
            continue
        for nm, lines in zip_rows(content).items():
            key = kind + ('_t' if '_t_' in nm else '')
            for r in lines:
                if r and in_region(r[0]) and (kind != 'synop' or '1996_2000' not in url or r[2] == '2000'):
                    out[key].append(r)
    for key, rows in out.items():
        with gzip.open(OUT / f'{key}.csv.gz', 'wt', encoding='utf8', newline='') as f:
            csv.writer(f).writerows(rows)
        st = sorted({(r[0], r[1]) for r in rows})
        log(key, 'rows', len(rows), 'stations', len(st), st[:80])
    for kind in ['klimat', 'opad', 'synop']:
        for n in listing(B + f'dane_meteorologiczne/dobowe/{kind}/'):
            if n.endswith('.txt') or n.endswith('.csv'):
                c = get(B + f'dane_meteorologiczne/dobowe/{kind}/' + n)
                if c:
                    (OUT / f'{kind}_{requests.utils.unquote(n)}').write_bytes(c)
    for n in ['wykaz_stacji.csv', 'Opis.txt']:
        c = get(B + 'dane_meteorologiczne/' + n)
        if c:
            (OUT / n).write_bytes(c)


def stations():
    for kind in ['meteo', 'hydro', 'synop']:
        c = get(f'https://danepubliczne.imgw.pl/api/data/{kind}/')
        if c:
            js = json.loads(c)
            (OUT / f'stations_api_{kind}.json').write_text(json.dumps(js, ensure_ascii=False, indent=0), encoding='utf8')
            log('api', kind, len(js))
    # GeoNames: населені пункти регіону (запасні координати станцій, яких уже немає в API)
    c = get('https://download.geonames.org/export/dump/PL.zip')
    if c:
        z = zipfile.ZipFile(io.BytesIO(c))
        txt = z.read('PL.txt').decode('utf8')
        keep = []
        for ln in txt.splitlines():
            p = ln.split('\t')
            if len(p) > 10 and p[6] == 'P':
                la, lo = float(p[4]), float(p[5])
                if 52.5 <= la <= 55.0 and 20.5 <= lo <= 24.5:
                    keep.append([p[1], p[2], round(la, 5), round(lo, 5), p[7], int(p[14] or 0)])
        (OUT / 'geonames_region.json').write_text(json.dumps(keep, ensure_ascii=False), encoding='utf8')
        log('geonames places', len(keep))


if __name__ == '__main__':
    t0 = time.time()
    for fn in (stations, hydro, meteo):
        try:
            fn()
        except Exception:
            import traceback
            log('FAIL', fn.__name__, traceback.format_exc()[-2000:])
    (RAW / 'sources_imgw.json').write_text(json.dumps({'fetched': dt.datetime.utcnow().isoformat(timespec='seconds') + 'Z',
                                                       'licence': 'IMGW-PIB open data: Źródłem pochodzenia danych jest Instytut Meteorologii i Gospodarki Wodnej - Państwowy Instytut Badawczy',
                                                       'files': SOURCES}, ensure_ascii=False, indent=0), encoding='utf8')
    log('done', len(SOURCES), 'files', f'{time.time() - t0:.0f} s')
