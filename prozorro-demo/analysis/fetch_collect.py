"""Знеособлена вибірка закупівель однієї області з Prozorro (public-api.prozorro.gov.ua/api/2.5).

Задача: collect-<регіон>-<рік>[-test]. Кроки:
1. Стрічка /tenders за датою зміни з 1 січня року до сьогодні (вікна по місяцю паралельно), відбір закупівель,
   оголошених у цьому році замовниками області (procuringEntity.address.region).
2. Повні закупівлі /tenders/{id} паралельно; розбір на лоти, пропозиції, переможців і договори.
3. Знеособлення в пам'яті job: замовники й постачальники отримують випадкові коди (перестановка без збереженого зерна),
   ФОП (10-значний податковий номер або «ФОП» у назві) не отримують кодів і йдуть сукупно як -1, назви, коди ЄДРПОУ,
   адреси, контакти, назви й ідентифікатори закупівель не зберігаються; суми зрізано до 3 значущих цифр донизу
   (сума під порогом лишається під порогом), відносні показники (зниження ціни, відношення до найнижчої пропозиції)
   пораховано з точних сум. Тип замовника й правова форма постачальника визначено з назви тут і лише як категорія.
Репозиторій публічний, логи теж: друкуються лише лічильники.
"""
import collections, csv, gzip, json, math, os, random, re, sys, threading, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone

import requests

B = 'https://public-api.prozorro.gov.ua/api/2.5'
REGIONS = {'vinnytsia': 'вінниц', 'poltava': 'полтав', 'chernivtsi': 'чернівец', 'ternopil': 'тернопіл'}
TZ = timezone(timedelta(hours=2))
COMPETITIVE = {'aboveThreshold', 'aboveThresholdUA', 'aboveThresholdEU', 'belowThreshold', 'priceQuotation',
               'requestForProposal', 'competitiveOrdering', 'competitiveDialogueUA', 'competitiveDialogueEU',
               'competitiveDialogueUA.stage2', 'competitiveDialogueEU.stage2', 'closeFrameworkAgreementUA',
               'closeFrameworkAgreementSelectionUA', 'esco', 'simple.defense', 'aboveThresholdUA.defense'}
SKIP_BID = {'deleted', 'draft', 'invalid'}
_local = threading.local()


def sess():
    s = getattr(_local, 's', None)
    if s is None:
        s = requests.Session()
        s.headers['User-Agent'] = 'belyakovconsult.com open-data demo (research)'
        _local.s = s
    return s


STATUS = collections.Counter()
_rate = threading.Lock()
_last = [0.0]
MIN_GAP = 1 / 90                                  # не частіше 90 запитів на секунду на весь збір (API дозволяє 140)


def get_json(path, params=None, tries=30, timeout=180):
    for i in range(tries):
        with _rate:
            wait = _last[0] + MIN_GAP - time.time()
            if wait > 0:
                time.sleep(wait)
            _last[0] = time.time()
        try:
            r = sess().get(B + path, params=params, timeout=timeout)
            STATUS[str(r.status_code)] += 1
            if r.status_code == 200:
                return r.json()
            if r.status_code == 404:
                return None
        except Exception as e:
            STATUS[type(e).__name__] += 1
        time.sleep(min(120, 2 * 2 ** i) + random.random() * 3)
    return None


def scan(w0, w1, year, rx, stats, start=None):
    """Одне вікно стрічки [w0, w1). Повертає знайдені закупівлі і зсув, на якому зупинилися (None, якщо вікно пройдено)."""
    off, found, pages, seen = start or str(w0), {}, 0, 0
    stop = None
    while True:
        js = get_json('/tenders', {'offset': off, 'limit': 1000,
                                   'opt_fields': 'dateCreated,procuringEntity,procurementMethodType,status'})
        if js is None:
            stop = off
            break
        data = js.get('data') or []
        pages += 1
        seen += len(data)
        for d in data:
            if not (d.get('dateCreated') or '').startswith(year):
                continue
            ad = (d.get('procuringEntity') or {}).get('address') or {}
            reg, loc = (ad.get('region') or '').lower(), (ad.get('locality') or '').lower()
            if rx in reg or (not reg.strip() and rx in loc):
                found[d['id']] = d.get('procurementMethodType')
        nxt = (js.get('next_page') or {}).get('offset')
        if not data or not nxt or nxt == off or float(nxt.split('.')[0]) >= w1:
            break
        off = nxt
    with stats['lock']:
        stats['pages'] += pages
        stats['seen'] += seen
    return found, stop


def trunc3(x):
    """Зрізати до 3 значущих цифр донизу."""
    if x is None or not isinstance(x, (int, float)) or x <= 0 or math.isnan(x):
        return ''
    e = 10 ** max(0, int(math.floor(math.log10(x))) - 2)
    return int(x // e * e)


def norm(s):
    return re.sub(r'\s+', ' ', (s or '').lower().replace('’', "'").replace('`', "'")).strip()


BTYPES = [
    ('security', r'військов|поліці|дснс|надзвичайних ситуацій|національної гвардії|прикордон|прокурат|\bсуд\b|судов|служба безпеки|територіальний центр комплектування|тцк|виконання покарань|пенітенц|оборон'),
    ('roads', r'автомобільних доріг|автодор|дорожн'),
    ('education', r'школ|ліцей|гімназ|дошкільн|садок|ясла|навчально|коледж|училищ|університет|академі|інститут|освіт|позашкільн|дитячо-юнацьк|центр дитячої'),
    ('health', r'лікарн|медичн|медико|амбулатор|клінік|клінічн|госпітал|диспансер|хоспіс|стоматолог|пологов|санаторі|здоров|аптек|медицин'),
    ('culture', r'культур|бібліотек|музе|спорт|мистецтв|клуб|філармон|театр|молод'),
    ('social', r'соціальн|територіальний центр|інтернат|притул|у справах дітей|реабілітац|пенсійн|ветеран'),
    ('authority', r'\bрада\b|сільська|селищна|міська|обласна|районна|адміністрац|виконавчий комітет|виконком|управлінн|департамент|відділ|служба|інспекц|казначейств|податков|державн(а|ий|ої) (служба|агентство|інспекція)|фонд'),
    ('utility', r'комунальн|водоканал|тепло|благоустр|житлов|кп |кнп|енерго|газ|водопостач|вод'),
]


def btype(name, kind):
    n = norm(name)
    for k, rx in BTYPES:
        if re.search(rx, n):
            return k
    if kind == 'special':
        return 'enterprise'
    if re.search(r'державне підприємство|^дп |акціонерне товариство|товариство з обмеженою', n):
        return 'enterprise'
    return 'other'


CITIES = {'vinnytsia': ['бар', 'бершадь', 'гайсин', 'гнівань', 'жмеринка', 'іллінці', 'калинівка', 'козятин', 'ладижин', 'липовець',
                        'могилів-подільський', 'немирів', 'погребище', 'тульчин', 'хмільник', 'шаргород', 'ямпіль']}


def place(loc):
    n = norm(loc)
    if re.search(r'вінниц', n) and not re.search(r'хутор|с\.|село', n):
        return 'center'
    bare = re.sub(r'^(м\.|місто|м )\s*', '', n).strip(' ,')
    if bare in CITIES.get(REGION, []):
        return 'town'
    if re.match(r'(м\.|місто|м )', n):
        return 'town'
    if re.match(r'(смт|селище)', n):
        return 'settlement'
    if re.match(r'(с\.|село|с )', n):
        return 'village'
    return 'unknown'


def sform(name, scheme):
    if scheme and scheme != 'UA-EDR':
        return 'foreign'
    n = norm(name).replace('"', ' ').replace('«', ' ')
    for k, rx in [('tov', r'^тов\b|товариство з обмеженою|тзов'), ('pp', r'^пп\b|приватне підприємство|^мп\b|мале приватне'),
                  ('at', r'^(прат|пат|ат|тдв)\b|акціонерне товариство|товариство з додатковою'),
                  ('state', r'^дп\b|державн|казенн'), ('communal', r'^(кп|кнп|кз|ку)\b|комунальн'),
                  ('farm', r'фермерськ|^фг\b|сільськогосподарськ'), ('ngo', r'громадськ|благодійн|^го\b|^бо\b|асоціац|спілк'),
                  ('coop', r'кооператив|^ск\b|^пск\b')]:
        if re.search(rx, n):
            return k
    return 'other'


def home(region, country):
    r = norm(region)
    if country and norm(country) not in ('україна', 'ukraine', ''):
        return 'foreign'
    if not r:
        return 'unknown'
    if RX in r:
        return 'local'
    if 'київ' in r:
        return 'kyiv'
    return 'other'


def is_fop(ident, name):
    i = (ident or {}).get('id') or ''
    n = norm(name)
    return bool(re.fullmatch(r'\d{10}', i)) or n.startswith('фоп') or n.startswith('фізична особа') or 'фізична особа-підприємець' in n


def party(p):
    ident = p.get('identifier') or {}
    return {'key': (ident.get('scheme') or '') + ':' + (ident.get('id') or norm(p.get('name'))),
            'fop': is_fop(ident, p.get('name') or ident.get('legalName')),
            'name': p.get('name') or ident.get('legalName') or '', 'scheme': ident.get('scheme'),
            'region': (p.get('address') or {}).get('region'), 'country': (p.get('address') or {}).get('countryName'),
            'scale': p.get('scale') or ''}


def parse(t):
    """Повна закупівля → список лотів (точні суми, ключі сторін) і сторони."""
    method = t.get('procurementMethodType')
    pe = t.get('procuringEntity') or {}
    bk = party(pe)
    buyer = {'key': bk['key'], 'name': bk['name'], 'kind': pe.get('kind') or '', 'loc': (pe.get('address') or {}).get('locality') or ''}
    items = t.get('items') or []
    lots = t.get('lots') or [None]
    bids, awards, contracts = t.get('bids') or [], t.get('awards') or [], t.get('contracts') or []
    ncompl = len(t.get('complaints') or []) + sum(len(a.get('complaints') or []) for a in awards) + \
        sum(len(q.get('complaints') or []) for q in (t.get('qualifications') or []))
    out, parties = [], []
    for li, L in enumerate(lots):
        lid = L.get('id') if L else None
        if L and L.get('status') in ('cancelled',) and len(lots) > 1 and not any(a.get('lotID') == lid for a in awards):
            pass
        src = L or t
        val = src.get('value') or t.get('value') or {}
        its = [i for i in items if (i.get('relatedLot') == lid) or lid is None] or items
        cpvs = collections.Counter(((i.get('classification') or {}).get('id') or '')[:8] for i in its)
        cpv = cpvs.most_common(1)[0][0] if cpvs else ''
        cpv_desc = next(((i.get('classification') or {}).get('description') for i in its
                         if ((i.get('classification') or {}).get('id') or '')[:8] == cpv), '')
        part = []
        for b in bids:
            if b.get('status') in SKIP_BID:
                continue
            if lid and b.get('lotValues'):
                lv = [v for v in b['lotValues'] if v.get('relatedLot') == lid and v.get('status') not in SKIP_BID]
                if not lv:
                    continue
                v = lv[0]
                amt, init, st, vat = (v.get('value') or {}).get('amount'), (v.get('initialValue') or {}).get('amount'), v.get('status') or b.get('status'), (v.get('value') or {}).get('valueAddedTaxIncluded')
            elif lid and len(lots) > 1:
                continue
            else:
                amt, init, st, vat = (b.get('value') or {}).get('amount'), (b.get('initialValue') or {}).get('amount'), b.get('status'), (b.get('value') or {}).get('valueAddedTaxIncluded')
            tt = (b.get('tenderers') or [{}])[0]
            p = party(tt)
            parties.append(p)
            part.append({'bid': b.get('id'), 'p': p['key'], 'amt': amt, 'init': init, 'st': st, 'vat': vat})
        aw = [a for a in awards if (a.get('lotID') == lid) or (lid is None) or (len(lots) == 1 and not a.get('lotID'))]
        act = [a for a in aw if a.get('status') == 'active']
        unsucc = [a for a in aw if a.get('status') == 'unsuccessful']
        win = None
        if act:
            sp = (act[0].get('suppliers') or [{}])[0]
            wp = party(sp)
            parties.append(wp)
            win = wp['key']
        for a in act[1:]:
            parties.append(party((a.get('suppliers') or [{}])[0]))
        aids = {a.get('id') for a in aw}
        cons = [c for c in contracts if c.get('awardID') in aids and c.get('status') in ('active', 'terminated')]
        con_amt = sum(((c.get('value') or {}).get('amount') or 0) for c in cons) if cons else None
        sdate = min((c.get('dateSigned') or c.get('date') or '') for c in cons) if cons else ''
        win_amt = (act[0].get('value') or {}).get('amount') if act else None
        wbid = next((x for x in part if act and x['bid'] == act[0].get('bid_id')), None)
        if wbid and wbid['amt']:
            win_amt = wbid['amt']
        amts = [x['amt'] for x in part if isinstance(x['amt'], (int, float)) and x['amt'] > 0]
        units = {((i.get('unit') or {}).get('code') or '') for i in its}
        qty = sum((i.get('quantity') or 0) for i in its) if len(units) == 1 and len(cpvs) == 1 else None
        out.append({'lot_n': li, 'month': (t.get('dateCreated') or '')[:7], 'smonth': sdate[:7], 'method': method,
                    'cat': t.get('mainProcurementCategory') or '', 'cpv': cpv, 'cpv_desc': cpv_desc,
                    'buyer': buyer['key'], 'status': (L or t).get('status') or t.get('status'),
                    'exp': val.get('amount'), 'exp_vat': val.get('valueAddedTaxIncluded'), 'cur': val.get('currency') or 'UAH',
                    'part': part, 'win': win, 'nwin': len(act), 'win_amt': win_amt, 'win_vat': wbid['vat'] if wbid else None,
                    'con_amt': con_amt, 'ndisq': len(unsucc), 'lowest': min(amts) if amts else None,
                    'ncompl': ncompl if li == 0 else 0, 'unit': units.pop() if qty else '', 'qty': qty})
    return out, buyer, parties


def main():
    task = sys.argv[1] if len(sys.argv) > 1 else 'collect-vinnytsia-2025-test'
    parts = task.split('-')
    region, year = parts[1], parts[2]
    test = len(parts) > 3 and parts[3] == 'test'
    global RX, REGION
    RX = REGIONS[region]
    REGION = region
    t0 = time.time()
    stats = collections.Counter()
    stats['lock'] = threading.Lock()
    y = int(year)
    if test:
        wins = [(int(datetime(y, 3, 3, tzinfo=TZ).timestamp()), int(datetime(y, 3, 4, tzinfo=TZ).timestamp()))]
    else:
        starts = []
        d = datetime(y, 1, 1, tzinfo=TZ)
        now = datetime.now(TZ)
        while d < now:
            starts.append(d)
            d = d.replace(day=16) if d.day == 1 else (d.replace(day=1) + timedelta(days=32)).replace(day=1)
        bounds = [int(s.timestamp()) for s in starts] + [int(now.timestamp()) + 86400]
        wins = list(zip(bounds[:-1], bounds[1:]))
    found = {}
    todo = [(a, b, None) for a, b in wins]
    passes = []
    for attempt in range(4):                       # вікна, що зупинилися на збої, продовжуються з того самого зсуву
        nxt = []
        with ThreadPoolExecutor(max_workers=min(10, len(todo))) as ex:
            futs = {ex.submit(scan, a, b, year, RX, stats, st): (a, b) for a, b, st in todo}
            for f in as_completed(futs):
                got, stop = f.result()
                found.update(got)
                if stop:
                    a, b = futs[f]
                    nxt.append((a, b, stop))
        passes.append(len(nxt))
        print(f'прохід {attempt + 1}: незавершених вікон {len(nxt)}, знайдено {len(found)}, {time.time() - t0:.0f} с', flush=True)
        if not nxt:
            break
        todo = nxt
        time.sleep(60)
    stats['incomplete'] = len(nxt)
    stats['passes'] = passes
    t_scan = time.time() - t0
    ids = list(found)
    if test:
        ids = ids[:500]
    print(f'стрічка: сторінок {stats["pages"]}, записів {stats["seen"]}, знайдено {len(found)}, {t_scan:.0f} с', flush=True)
    rows, buyers, sup = [], {}, {}
    fails = 0

    def work(tid):
        js = get_json('/tenders/' + tid)
        return (js or {}).get('data')

    done = 0
    with ThreadPoolExecutor(max_workers=48) as ex:
        futs = {ex.submit(work, tid): tid for tid in ids}
        for f in as_completed(futs):
            t = f.result()
            done += 1
            if done % 10000 == 0:
                print(f'повних {done} з {len(ids)}, {time.time() - t0:.0f} с', flush=True)
            if not t:
                fails += 1
                continue
            try:
                lots, b, ps = parse(t)
            except Exception as e:
                stats['parse_err'] += 1
                continue
            buyers.setdefault(b['key'], b)
            for p in ps:
                s = sup.setdefault(p['key'], p)
                if not s.get('scale') and p.get('scale'):
                    s['scale'] = p['scale']
            tk = len(rows)
            for L in lots:
                L['tender'] = tk
                rows.append(L)
    stats['fetch_fail'] = fails
    # ---- знеособлення
    rng = random.SystemRandom()
    bkeys = list(buyers)
    rng.shuffle(bkeys)
    bcode = {k: i + 1 for i, k in enumerate(bkeys)}
    skeys = [k for k, p in sup.items() if not p['fop']]
    rng.shuffle(skeys)
    scode = {k: i + 1 for i, k in enumerate(skeys)}
    for k, p in sup.items():
        if p['fop']:
            scode[k] = -1
    tkeys = sorted({r['tender'] for r in rows})
    tperm = tkeys[:]
    rng.shuffle(tperm)
    tcode = {k: i + 1 for i, k in enumerate(tperm)}
    pre = 'test_' if test else ''
    os.makedirs('raw', exist_ok=True)
    cpv_names = collections.defaultdict(collections.Counter)
    kept = dropped_cur = 0
    order = list(range(len(rows)))
    rng.shuffle(order)
    with gzip.open(f'raw/{pre}lots.csv.gz', 'wt', encoding='utf8', newline='') as fl, \
            gzip.open(f'raw/{pre}bids.csv.gz', 'wt', encoding='utf8', newline='') as fb:
        wl, wb = csv.writer(fl), csv.writer(fb)
        wl.writerow(['row', 'tender', 'lot_n', 'month', 'smonth', 'method', 'comp', 'cat', 'cpv', 'buyer', 'status', 'exp3',
                     'exp_vat', 'nb', 'winner', 'nwin', 'win3', 'con3', 'ndisq', 'sav', 'lowr', 'win_vat', 'ncompl', 'unit', 'qty3'])
        wb.writerow(['row', 'bidder', 'amt3', 'rank', 'st', 'won', 'dr', 'vat'])
        rid = 0
        for i in order:
            r = rows[i]
            if r['cur'] != 'UAH':
                dropped_cur += 1
                continue
            rid += 1
            kept += 1
            if r['cpv']:
                cpv_names[r['cpv']][r['cpv_desc']] += 1
            comp = r['method'] in COMPETITIVE
            part = r['part']
            nb = len(part) if comp else ''
            exp = r['exp'] if isinstance(r['exp'], (int, float)) else None
            sav = round(100 * (exp - r['win_amt']) / exp, 1) if comp and exp and r['win_amt'] else ''
            lowr = round(r['win_amt'] / r['lowest'], 3) if comp and r['win_amt'] and r['lowest'] else ''
            w = scode.get(r['win'], '') if r['win'] else ''
            wl.writerow([rid, tcode[r['tender']], r['lot_n'], r['month'], r['smonth'], r['method'], int(comp), r['cat'], r['cpv'],
                         bcode[r['buyer']], r['status'], trunc3(exp), '' if r['exp_vat'] is None else int(bool(r['exp_vat'])),
                         nb, w, r['nwin'], trunc3(r['win_amt']), trunc3(r['con_amt']), r['ndisq'], sav, lowr,
                         '' if r['win_vat'] is None else int(bool(r['win_vat'])), r['ncompl'], r['unit'], trunc3(r['qty'])])
            if comp:
                am = sorted([x['amt'] for x in part if isinstance(x['amt'], (int, float))])
                for x in part:
                    rank = am.index(x['amt']) + 1 if isinstance(x['amt'], (int, float)) else ''
                    dr = round(x['amt'] / x['init'], 4) if isinstance(x['amt'], (int, float)) and isinstance(x['init'], (int, float)) and x['init'] else ''
                    wb.writerow([rid, scode.get(x['p'], ''), trunc3(x['amt']), rank, (x['st'] or '')[:1], int(bool(r['win']) and x['p'] == r['win']), dr,
                                 '' if x['vat'] is None else int(bool(x['vat']))])
    with open(f'raw/{pre}buyers.csv', 'w', encoding='utf8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['buyer', 'kind', 'btype', 'place'])
        for k in sorted(bcode, key=bcode.get):
            b = buyers[k]
            w.writerow([bcode[k], b['kind'], btype(b['name'], b['kind']), place(b['loc'])])
    with open(f'raw/{pre}suppliers.csv', 'w', encoding='utf8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['supplier', 'form', 'home', 'scale'])
        for k in sorted((k for k in scode if scode[k] > 0), key=scode.get):
            p = sup[k]
            w.writerow([scode[k], sform(p['name'], p['scheme']), home(p['region'], p['country']), p['scale']])
    with open(f'raw/{pre}cpv.csv', 'w', encoding='utf8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['cpv', 'name_uk', 'n'])
        for c, cn in sorted(cpv_names.items()):
            w.writerow([c, cn.most_common(1)[0][0], sum(cn.values())])
    meth = collections.Counter(found.values())
    fop_lots = sum(1 for r in rows if r['win'] and sup.get(r['win'], {}).get('fop'))
    src = {'source': 'Prozorro, public-api.prozorro.gov.ua/api/2.5 (стрічка /tenders і повні закупівлі /tenders/{id})',
           'task': task, 'region_filter': RX, 'year': year, 'retrieved': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
           'feed_windows': len(wins), 'feed_pages': stats['pages'], 'feed_records': stats['seen'], 'feed_incomplete': stats['incomplete'],
           'feed_passes': stats['passes'], 'http_status': dict(STATUS),
           'tenders_found': len(found), 'tenders_fetched': len(ids) - fails, 'fetch_fail': fails, 'parse_err': stats['parse_err'],
           'lots_kept': kept, 'lots_dropped_currency': dropped_cur, 'methods_found': dict(meth.most_common()),
           'buyers': len(bcode), 'suppliers_coded': len(skeys), 'suppliers_fop': sum(1 for p in sup.values() if p['fop']),
           'lots_won_by_fop': fop_lots, 'seconds': round(time.time() - t0),
           'anonymisation': 'random codes for buyers and suppliers, FOP as -1, amounts truncated to 3 significant digits, no names, EDRPOU, addresses or procurement ids'}
    json.dump(src, open(f'raw/{pre}sources.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(json.dumps({k: v for k, v in src.items() if k not in ('anonymisation',)}, ensure_ascii=False))


RX = ''
REGION = ''
if __name__ == '__main__':
    main()
