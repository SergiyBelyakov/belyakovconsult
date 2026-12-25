"""Вибірка даних OECD для демо «Допомога Україні: дослідження на відкритих даних OECD» (/cases/oecd-aid-ukraine/).

Джерело: OECD Data Explorer (https://data-explorer.oecd.org/), SDMX REST API:
  https://sdmx.oecd.org/public/rest/      DAC1, DAC2A
  https://sdmx.oecd.org/dcd-public/rest/  CRS (Creditor Reporting System)
Набори Комітету сприяння розвитку (DAC) OECD:
  OECD.DCD.FSD:DSD_DAC2@DF_DAC2A(1.8)  DAC2A: Aid (ODA) disbursements to countries and regions
  OECD.DCD.FSD:DSD_CRS@DF_CRS(1.8)     CRS: Creditor Reporting System (flows)
  OECD.DCD.FSD:DSD_DAC1@DF_DAC1(1.8)   DAC1: Flows by provider (ODA+OOF+Private)
Умови OECD (https://www.oecd.org/en/about/terms-conditions.html): дані можна копіювати, змінювати й поширювати
для будь-якої мети, зокрема комерційної, з посиланням «OECD (рік), назва набору, джерело, URL (дата доступу)».

Запуск: python3 oecd-aid-demo/analysis/fetch.py  (потрібен доступ до sdmx.oecd.org)
Вихід: raw/*.csv.gz (відповіді API як є, CSV з кодами), raw/codelists.json (назви кодів англійською),
raw/sources.json (запит, версія набору, дата вибірки, кількість рядків, SHA-256).
"""
import gzip, hashlib, json, sys, time, urllib.request, urllib.error
from datetime import datetime, timezone
from pathlib import Path

RAW = Path(__file__).resolve().parent / 'raw'
PUB, DCD = 'https://sdmx.oecd.org/public/rest', 'https://sdmx.oecd.org/dcd-public/rest'
DAC2A, CRS, DAC1 = 'OECD.DCD.FSD,DSD_DAC2@DF_DAC2A,1.8', 'OECD.DCD.FSD,DSD_CRS@DF_CRS,1.8', 'OECD.DCD.FSD,DSD_DAC1@DF_DAC1,1.8'

# Розділи CRS для профілів отримувачів (верхні рівні класифікації DAC)
GROUPS = '1000+110+120+130+140+150+160+210+220+230+240+250+310+320+330+410+430+510+520+530+600+700+910+930+998'
MODAL = 'A+B+C+D+E+F+G+H+J+0'

# назва файлу, корінь API, набір, ключ, параметри, пояснення
QUERIES = [
    ('dac2a_ukr', PUB, DAC2A, '.UKR.206+240+201+204+205+218+216+207+213+106+286+296..', {'startPeriod': '2005'},
     'ODA Україні від кожного донора: нетто й брутто, гранти, позики, гуманітарна, технічна, імпутована багатостороння, % ВНД, на особу'),
    ('dac2a_world_q', PUB, DAC2A, 'ALLD..206+240+201+204+216+250.USD.Q', {'startPeriod': '1990'},
     'ODA всім отримувачам від усіх офіційних донорів, постійні ціни (зокрема без списання боргів)'),
    ('dac2a_world_v', PUB, DAC2A, 'ALLD..206+296+286.USD.V', {'startPeriod': '1990'},
     'ODA всім отримувачам у поточних цінах, на особу і у % ВНД отримувача (для населення й частки ВНД)'),
    ('dac2a_world_split', PUB, DAC2A, 'DAC+ALLM+4EU001+USA+WXDAC..206.USD.Q', {'startPeriod': '2010'},
     'ODA всім отримувачам за групами донорів: країни DAC, багатосторонні, інституції ЄС, США, країни поза DAC'),
    ('dac1_donors', PUB, DAC1, '._Z.1+4+1010+11010+2+11002._Z...', {'startPeriod': '2010'},
     'Донори: ВНД, населення, уся ODA (нетто і грантовий еквівалент), ODA у % ВНД'),
    ('crs_ukr_sector', DCD, CRS, '.UKR..100+11+13._T._T.D.Q._T.0.USD', {'startPeriod': '2010'},
     'CRS: виплати ODA Україні за донорами й секторами (усі рівні класифікації), гранти й позики, постійні ціни'),
    ('crs_ukr_modality', DCD, CRS, '.UKR.1000.100+11+13._T..D.Q._T.0.USD', {'startPeriod': '2010'},
     'CRS: виплати ODA Україні за донорами й типами допомоги (бюджетна підтримка, проєкти, внески у фонди тощо)'),
    ('crs_ukr_channel', DCD, CRS, '.UKR.1000.100.._T.D.Q._T.0.USD', {'startPeriod': '2010'},
     'CRS: виплати ODA Україні за донорами й каналами (держсектор, багатосторонні, НУО, приватний сектор)'),
    ('crs_ukr_commit', DCD, CRS, '.UKR.1000.100._T._T.C+D.Q._T.0.USD', {'startPeriod': '2005'},
     'CRS: зобов’язання і виплати ODA Україні за донорами'),
    ('crs_world_sector', DCD, CRS, f'ALLD..{GROUPS}.100+11+13._T._T.D.Q._T.0.USD', {'startPeriod': '2022'},
     'CRS: ODA всім отримувачам за секторами, гранти й позики, 2022+'),
    ('crs_world_modality', DCD, CRS, f'ALLD..1000.100._T.{MODAL}.D.Q._T.0.USD', {'startPeriod': '2022'},
     'CRS: ODA всім отримувачам за типами допомоги, 2022+'),
]

# Структури: з них беруться назви кодів (донори, отримувачі, сектори, типи допомоги, канали, показники)
STRUCTS = [
    ('dac2a', f'{PUB}/dataflow/OECD.DCD.FSD/DSD_DAC2@DF_DAC2A/1.8?references=all&detail=referencepartial'),
    ('crs', f'{DCD}/dataflow/OECD.DCD.FSD/DSD_CRS@DF_CRS/1.8?references=all&detail=referencepartial'),
    ('dac1', f'{PUB}/dataflow/OECD.DCD.FSD/DSD_DAC1@DF_DAC1/1.8?references=all&detail=referencepartial'),
]


def get(url, accept, tries=6):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'Accept': accept, 'User-Agent': 'belyakovconsult-demo/1.0'})
            with urllib.request.urlopen(req, timeout=600) as r:
                return r.read(), dict(r.headers)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and k < tries - 1:
                wait = 30 * (k + 1)
                print(f'  HTTP {e.code}, повтор через {wait} с', file=sys.stderr); time.sleep(wait); continue
            raise
        except (urllib.error.URLError, TimeoutError):
            if k < tries - 1:
                time.sleep(15 * (k + 1)); continue
            raise


def main(only=()):
    RAW.mkdir(exist_ok=True)
    src_path = RAW / 'sources.json'
    sources = json.loads(src_path.read_text(encoding='utf8')) if src_path.exists() else {}
    now = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    for name, root, flow, key, params, about in QUERIES:
        if only and name not in only:
            continue
        url = f'{root}/data/{flow}/{key}?' + '&'.join(f'{k}={v}' for k, v in params.items())
        print('→', name, url)
        body, hdr = get(url, 'application/vnd.sdmx.data+csv; charset=utf-8')
        (RAW / f'{name}.csv.gz').write_bytes(gzip.compress(body, mtime=0))
        rows = body.count(b'\n') - 1
        sources[name] = {'about': about, 'dataflow': flow.replace(',', ':', 1).replace(',', '(', 1) + ')', 'url': url,
                         'fetched_at': now, 'rows': rows, 'bytes': len(body), 'sha256': hashlib.sha256(body).hexdigest()}
        print(f'   {rows} рядків, {len(body) / 1e6:.1f} МБ')
        time.sleep(4)   # API OECD обмежує частоту запитів
    if not only or 'codelists' in only:
        lists = {}
        for name, url in STRUCTS:
            print('→ структура', name)
            body, _ = get(url, 'application/vnd.sdmx.structure+json; charset=utf-8; version=1.0')
            data = json.loads(body)['data']
            for cl in data.get('codelists', []):
                cid = cl['id']
                if cid in ('CL_AREA_ORG', 'CL_DAC_SECTOR', 'CL_CRS_MODALITY', 'CL_CRS_CHANNEL', 'CL_DAC2_MEASURE', 'CL_CRS_MEASURE', 'CL_DAC157_MEASURE'):
                    # структури повертають лише коди, що є в наборі, тож списки з різних наборів об'єднуються
                    acc = lists.setdefault(cid, {'version': cl['version'], 'codes': {}})
                    acc['version'] = max(acc['version'], cl['version'])
                    for c in cl['codes']:
                        acc['codes'][c['id']] = {'name': c['name'], **({'parent': c['parent']} if c.get('parent') else {})}
            for df in data.get('dataflows', []):
                sources['struct_' + name] = {'dataflow': f"{df['agencyID']}:{df['id']}({df['version']})", 'name': df['name'], 'url': url, 'fetched_at': now,
                                             'files': [a['text'] for a in df.get('annotations', []) if a.get('type') == 'EXT_RESOURCE'][:3]}
            time.sleep(4)
        (RAW / 'codelists.json').write_text(json.dumps(lists, ensure_ascii=False, indent=0, sort_keys=True), encoding='utf8')
    src_path.write_text(json.dumps(sources, ensure_ascii=False, indent=1, sort_keys=True), encoding='utf8')
    print('готово:', src_path)


if __name__ == '__main__':
    main(tuple(sys.argv[1:]))
