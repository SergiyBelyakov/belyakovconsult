"""Третя перевірка: офіційні межі басейнів MPHP10k (портал відкритих даних dane.gov.pl): перелік ресурсів набору.
Вихід: raw/log_probe3.txt."""
import traceback
from pathlib import Path
import requests

HERE = Path(__file__).resolve().parent
LOG = HERE / 'raw' / 'log_probe3.txt'


def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(s + '\n')


def main():
    for dsid in [2167, 2170]:
        try:
            r = requests.get(f'https://api.dane.gov.pl/1.4/datasets/{dsid}/resources', params={'per_page': 50}, timeout=60)
            js = r.json()
            log('DS', dsid, r.status_code, len(js.get('data', [])))
            for d in js.get('data', []):
                a = d.get('attributes', {})
                log('  ', d.get('id'), a.get('title'), '|', a.get('format'), '|', a.get('link'), '|', a.get('download_url'), '|', a.get('file_size'))
        except Exception as e:
            log('DS FAIL', dsid, e)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        log(traceback.format_exc())
