"""Друга перевірка: списки станцій IMGW (координати?), API IMGW, межі басейнів (dane.gov.pl, Overpass), GeoNames.
Вихід: raw/log_probe2.txt."""
import json, re, traceback, io, zipfile
from pathlib import Path
import requests

HERE = Path(__file__).resolve().parent
LOG = HERE / 'raw' / 'log_probe2.txt'


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(s + '\n')


def show(url, n=1500, enc=None):
    try:
        r = requests.get(url, timeout=90)
        t = r.content.decode(enc or 'utf8', 'replace') if enc else r.text
        log('GET', url, r.status_code, len(r.content))
        log(t[:n])
        return r
    except Exception as e:
        log('FAIL', url, type(e).__name__, str(e)[:300])


def main():
    B = 'https://danepubliczne.imgw.pl/data/dane_pomiarowo_obserwacyjne/'
    r = show(B + 'dane_hydrologiczne/lista_stacji_hydro.csv', 600, 'cp1250')
    if r is not None and r.ok:
        t = r.content.decode('cp1250', 'replace')
        for ln in t.splitlines():
            if any(k in ln.upper() for k in ['BIEBRZ', 'BURZYN', 'OSOWIEC', 'SZTABIN', 'DĘBOWO', 'LIPSK', 'NETTA', 'EŁK', 'JEGRZNIA', 'WISSA', 'SIDRA', 'LEGA', 'ŁĘG', 'BRZOZÓWKA']):
                log('  H', ln)
    show(B + 'dane_hydrologiczne/hydrologia_info_ogolne.txt', 3000, 'cp1250')
    show(B + 'dane_hydrologiczne/UWAGA.txt', 1500, 'cp1250')
    r = show(B + 'dane_meteorologiczne/wykaz_stacji.csv', 600, 'cp1250')
    show(B + 'dane_meteorologiczne/Opis.txt', 200, 'cp1250')
    for d in ['klimat', 'synop', 'opad']:
        rr = requests.get(B + f'dane_meteorologiczne/dobowe/{d}/', timeout=60)
        names = re.findall(r'href="([^"?/][^"]*)"', rr.text)
        log('LIST', d, [x for x in names if not re.fullmatch(r'\d{4}(_\d{4})?/', x)])
    for nm in ['k_d_format.txt', 'o_d_format.txt', 's_d_format.txt', 's_d_t_format.txt', 'k_d_t_format.txt']:
        for d in ['klimat', 'opad', 'synop']:
            rr = requests.get(B + f'dane_meteorologiczne/dobowe/{d}/{nm}', timeout=60)
            if rr.ok:
                log('FORMAT', d, nm)
                log(rr.content.decode('cp1250', 'replace')[:2500])
    # приклад файлів 2021
    for u in [B + 'dane_meteorologiczne/dobowe/klimat/2021/2021_03_k.zip', B + 'dane_meteorologiczne/dobowe/opad/2021/2021_03_o.zip',
              B + 'dane_meteorologiczne/dobowe/synop/2021/2021_295_s.zip', B + 'dane_hydrologiczne/dobowe/2021/zjaw_2021.zip']:
        try:
            rr = requests.get(u, timeout=120)
            z = zipfile.ZipFile(io.BytesIO(rr.content))
            for nm in z.namelist():
                lines = z.read(nm).decode('cp1250', 'replace').splitlines()
                log('ZIP', u.rsplit('/', 1)[1], nm, len(lines))
                for ln in lines[:2]:
                    log('   ', ln[:400])
                hit = [ln for ln in lines if any(k in ln.upper() for k in ['SUWAŁKI', 'BIAŁYSTOK', 'AUGUSTÓW', 'BIEBRZA', 'BURZYN', 'OSOWIEC', 'GRAJEWO', 'EŁK'])]
                for ln in hit[:6]:
                    log('   *', ln[:400])
        except Exception as e:
            log('ZIP FAIL', u, e)
    # API IMGW: чи є координати
    for u in ['https://danepubliczne.imgw.pl/api/data/hydro/', 'https://danepubliczne.imgw.pl/api/data/hydro2/',
              'https://danepubliczne.imgw.pl/api/data/synop/', 'https://danepubliczne.imgw.pl/api/data/meteo/']:
        try:
            rr = requests.get(u, timeout=60)
            js = rr.json()
            log('API', u, rr.status_code, len(js))
            log('   ', json.dumps(js[0], ensure_ascii=False)[:600])
            hit = [x for x in js if any('BIEBRZ' in str(v).upper() or 'BURZYN' in str(v).upper() or 'SUWAŁKI' in str(v).upper() for v in x.values())]
            for x in hit[:8]:
                log('   *', json.dumps(x, ensure_ascii=False)[:500])
        except Exception as e:
            log('API FAIL', u, e)
    # dane.gov.pl: межі басейнів (MPHP)
    for q in ['MPHP', 'podział hydrograficzny', 'zlewnie', 'Mapa Podziału Hydrograficznego']:
        try:
            rr = requests.get('https://api.dane.gov.pl/1.4/search', params={'q': q, 'per_page': 10}, timeout=60)
            js = rr.json()
            log('DANE', q, rr.status_code, js.get('meta', {}).get('count'))
            for d in js.get('data', [])[:10]:
                a = d.get('attributes', {})
                log('   ', d.get('id'), d.get('type'), a.get('title'), (a.get('url') or '')[:200])
        except Exception as e:
            log('DANE FAIL', q, e)
    # Overpass: ріки в прямокутнику
    q = '[out:json][timeout:90];way["waterway"~"river|canal"](53.1,21.8,54.3,23.75);out tags 5;'
    try:
        rr = requests.post('https://overpass-api.de/api/interpreter', data={'data': q}, timeout=120)
        log('OVERPASS', rr.status_code, rr.text[:800])
    except Exception as e:
        log('OVERPASS FAIL', e)
    for u in ['https://download.geonames.org/export/dump/PL.zip', 'https://www.naturalearthdata.com/',
              'https://figshare.com/', 'https://zenodo.org/api/records?q=hydrobasins%20europe&size=5',
              'https://wody.isok.gov.pl/', 'https://geoportal.kzgw.gov.pl/', 'https://mapy.geoportal.gov.pl/']:
        try:
            rr = requests.get(u, timeout=60, stream=True)
            log('GET', u, rr.status_code, rr.headers.get('content-length'), rr.headers.get('content-type'))
            if 'zenodo' in u:
                js = rr.json()
                for h in js.get('hits', {}).get('hits', [])[:5]:
                    log('   ', h.get('id'), h.get('metadata', {}).get('title'), [f.get('key') for f in h.get('files', [])][:6])
        except Exception as e:
            log('GET FAIL', u, type(e).__name__, str(e)[:200])


if __name__ == '__main__':
    try:
        main()
    except Exception:
        log(traceback.format_exc())
