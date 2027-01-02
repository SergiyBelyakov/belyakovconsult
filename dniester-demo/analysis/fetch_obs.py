"""Виміряний стік у басейні Дністра, який є у відкритому доступі: (1) EStreams (Zenodo 17598150, CC BY 4.0): індекси
стоку постів GRDC в Україні й Молдові, самі щоденні ряди GRDC закриті; (2) IMGW-PIB: щоденні витрати поста Krościenko
на Стривігорі (Strwiąż), притоці верхнього Дністра. Запуск у GitHub Actions (dniester-data.yml, задача obs)."""
import csv, gzip, io, json, re, traceback, zipfile
from pathlib import Path
import requests
import fetch_imgw as fi
from common import RAW, log_to

OUT = RAW / 'obs'; OUT.mkdir(parents=True, exist_ok=True)
log = log_to(RAW / 'log_obs.txt')


def estreams():
    rec = requests.get('https://zenodo.org/api/records/17598150', timeout=120).json()
    log('zenodo', rec['metadata']['title'], rec['metadata'].get('version'), rec['metadata'].get('license'))
    for f in rec['files']:
        log('file', f['key'], f['size'])
    for f in rec['files']:
        if not f['key'].endswith('.zip'):
            continue
        p = Path('/tmp') / f['key']
        with requests.get(f['links']['self'], stream=True, timeout=600) as r, open(p, 'wb') as o:
            r.raise_for_status()
            for c in r.iter_content(1 << 22):
                o.write(c)
        z = zipfile.ZipFile(p); names = z.namelist()
        log('zip', f['key'], len(names), [n for n in names if re.search(r'UA0|MD0', n)][:5], names[:25])
        for n in names:
            low = n.lower()
            if not low.endswith('.csv'):
                continue
            base = n.split('/')[-1]
            if re.search(r'(UA|MD)\d{5,}', base):
                (OUT / 'es_files').mkdir(exist_ok=True)
                with gzip.open(OUT / 'es_files' / (n.replace('/', '__') + '.gz'), 'wb') as o:
                    o.write(z.read(n))
                continue
            if 'streamflow' not in low:
                continue
            with z.open(n) as fh:
                tx = io.TextIOWrapper(fh, 'utf8', errors='replace'); rd = csv.reader(tx)
                head = next(rd)
                cols = [i for i, h in enumerate(head) if re.match(r'(UA|MD)\d', h)]
                if cols:                                       # таблиця: дати × пости
                    rows = [[head[0]] + [head[i] for i in cols]] + [[r[0]] + [r[i] for i in cols] for r in rd if r]
                else:                                          # таблиця: пости × властивості
                    rows = [head] + [r for r in rd if r and re.match(r'(UA|MD)\d', r[0])]
            log('table', n, len(head), 'rows', len(rows))
            if len(rows) > 1:
                with gzip.open(OUT / ('es_' + n.replace('/', '__') + '.gz'), 'wt', encoding='utf8') as o:
                    csv.writer(o).writerows(rows)
        p.unlink()


def strwiaz():
    from concurrent.futures import ThreadPoolExecutor
    urls = []
    for y in range(2001, 2026):
        urls += [fi.B + f'dane_hydrologiczne/dobowe/{y}/{n}' for n in fi.listing(fi.B + f'dane_hydrologiczne/dobowe/{y}/') if n.startswith('codz') and n.endswith('.zip')]
    log('imgw files', len(urls))
    rows = []
    def one(u):
        c = fi.get(u); out = []
        if c:
            for nm, rr in fi.zip_rows(c).items():
                out += [r for r in rr if len(r) > 8 and re.search(r'strwi', ' '.join(r[1:3]).lower())]
        return out
    with ThreadPoolExecutor(8) as ex:
        for o in ex.map(one, urls):
            rows += o
    log('strwiaz rows', len(rows), rows[:2], sorted({tuple(r[:3]) for r in rows}))
    with gzip.open(OUT / 'strwiaz.csv.gz', 'wt', encoding='utf8') as o:
        csv.writer(o).writerows(rows)
    api = requests.get('https://danepubliczne.imgw.pl/api/data/hydro/', timeout=60).json()
    log('api', [a for a in api if 'strwi' in str(a.get('rzeka')).lower()])


if __name__ == '__main__':
    bad = 0
    for fn in (strwiaz, estreams):
        try:
            fn()
        except Exception:
            bad += 1; log('FAIL', fn.__name__, traceback.format_exc()[-2000:])
    raise SystemExit(bad)
