"""Розвідка API Prozorro: формати offset, поля стрічки, розподіл регіонів і методів, скелет повних закупівель.
У файл ідуть лише агрегати й скелет без назв, кодів і ідентифікаторів (репозиторій публічний)."""
import collections, json, os, re, sys, time
import requests

B = 'https://public-api.prozorro.gov.ua/api/2.5'
S = requests.Session()
S.headers['User-Agent'] = 'belyakovconsult.com open-data demo (research)'
OUT = {'base': B, 'started': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
KEEP = {'status', 'procurementMethodType', 'procurementMethod', 'scheme', 'currency', 'region', 'kind',
        'mainProcurementCategory', 'countryName', 'valueAddedTaxIncluded', 'submissionMethod', 'awardCriteria',
        'type', 'documentType', 'legalType', 'mode', 'unit_code', 'cause', 'reasonType'}


def get(path, **p):
    t = time.time()
    try:
        r = S.get(B + path, params=p, timeout=90)
        dt = time.time() - t
        try:
            return r.status_code, r.json(), dt, len(r.content)
        except Exception:
            return r.status_code, r.text[:300], dt, len(r.content)
    except Exception as e:
        return -1, str(e)[:300], time.time() - t, 0


def skel(x, key=''):
    """Скелет без персональних даних: числа лишаються, рядки замінено типом, крім службових переліків."""
    if isinstance(x, dict):
        return {k: skel(v, k) for k, v in x.items()}
    if isinstance(x, list):
        return [skel(v, key) for v in x[:3]] + ([f'... {len(x)} шт.'] if len(x) > 3 else [])
    if isinstance(x, str):
        if key in KEEP:
            return x
        if key == 'id' and re.fullmatch(r'\d{8}|\d{10}', x):
            return f'<{len(x)} цифр>'
        if re.fullmatch(r'\d{4}-\d\d-\d\dT[\d:.]+([+-]\d\d:\d\d|Z)?', x):
            return x[:7] + '-..'
        if key == 'id' and re.fullmatch(r'\d{8}-\d', x):
            return x  # код CPV
        return f'<рядок {len(x)}>'
    return x


# 1. формати offset
for off in ['1735689600', '1735689600.0', '2025-01-01T00:00:00+02:00', '2025-01-01']:
    code, js, dt, n = get('/tenders', offset=off, limit=3, opt_fields='dateCreated,procurementMethodType,status')
    OUT['offset_' + off] = {'code': code, 'sec': round(dt, 2),
                            'data': [{k: v for k, v in d.items() if k != 'id'} for d in js.get('data', [])] if isinstance(js, dict) else js,
                            'next_offset': (js.get('next_page') or {}).get('offset') if isinstance(js, dict) else None}

# 2. п'ять сторінок стрічки з середини 2025 року з полями замовника
off = '1749000000'
cnt = {k: collections.Counter() for k in ['region', 'method', 'status', 'kind', 'scheme', 'year', 'idlen']}
examples = {}
pages = []
for i in range(5):
    code, js, dt, n = get('/tenders', offset=off, limit=1000, opt_fields='dateCreated,procuringEntity,procurementMethodType,status,contracts,lots')
    if code != 200 or not isinstance(js, dict):
        OUT['feed_error'] = {'code': code, 'body': js}
        break
    pages.append({'sec': round(dt, 2), 'bytes': n, 'items': len(js['data']),
                  'first_mod': js['data'][0].get('dateModified', '')[:19] if js['data'] else None})
    for d in js['data']:
        pe = d.get('procuringEntity') or {}
        cnt['region'][(pe.get('address') or {}).get('region', '?')] += 1
        cnt['method'][d.get('procurementMethodType', '?')] += 1
        cnt['status'][d.get('status', '?')] += 1
        cnt['kind'][pe.get('kind', '?')] += 1
        cnt['scheme'][(pe.get('identifier') or {}).get('scheme', '?')] += 1
        cnt['year'][d.get('dateCreated', '????')[:4]] += 1
        m = d.get('procurementMethodType')
        if m not in examples and d.get('status') == 'complete':
            examples[m] = d['id']
    off = js['next_page']['offset']
OUT['feed_pages'] = pages
OUT['feed_counts'] = {k: v.most_common(60) for k, v in cnt.items()}
OUT['feed_item_skeleton'] = skel(js['data'][0]) if pages else None

# 3. скелети повних закупівель різних методів
full = {}
for m, tid in list(examples.items())[:12]:
    code, js, dt, n = get('/tenders/' + tid)
    if code == 200:
        full[m] = {'sec': round(dt, 2), 'bytes': n, 'skeleton': skel(js.get('data', {}))}
OUT['full'] = full
OUT['finished'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
os.makedirs('raw', exist_ok=True)
json.dump(OUT, open('raw/probe.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in OUT.items() if k.startswith('offset_')}, ensure_ascii=False)[:3000])
print('ok', len(full), pages)
