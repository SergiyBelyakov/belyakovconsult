// Дані й методика: джерело, кроки збору й знеособлення, визначення, формули, застереження, файли CSV і код Python.
import { useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';

export const PY = `# Procurement of one region from the Prozorro public API: feed by modification date, full tenders, a buyer-supplier graph.
import requests, networkx as nx
from concurrent.futures import ThreadPoolExecutor

API = 'https://public-api.prozorro.gov.ua/api/2.5'
S = requests.Session()

def feed(offset, until):                      # offset: epoch seconds or ISO date; the feed is sorted by dateModified
    while True:
        js = S.get(API + '/tenders', params={'offset': offset, 'limit': 1000,
                    'opt_fields': 'dateCreated,procuringEntity,procurementMethodType'}).json()
        yield from js['data']
        nxt = js['next_page']['offset']
        if not js['data'] or float(nxt.split('.')[0]) >= until:
            return
        offset = nxt

ids = [d['id'] for d in feed('2025-01-01T00:00:00+02:00', 1767225600)
       if d.get('dateCreated', '').startswith('2025')
       and 'вінниц' in d['procuringEntity'].get('address', {}).get('region', '').lower()]

def tender(i):
    return S.get(f'{API}/tenders/{i}').json()['data']

G = nx.Graph()
with ThreadPoolExecutor(16) as ex:
    for t in ex.map(tender, ids):
        buyer = t['procuringEntity']['identifier']['id']
        awards = {a['id']: a for a in t.get('awards', []) if a['status'] == 'active'}
        for c in t.get('contracts', []):
            if c['status'] in ('active', 'terminated') and c['awardID'] in awards:
                sup = awards[c['awardID']]['suppliers'][0]['identifier']['id']
                w = G.get_edge_data(buyer, sup, {'w': 0})['w']
                G.add_edge(buyer, sup, w=w + c['value']['amount'])

parts = nx.community.louvain_communities(G, weight='w', seed=1)
print(G.number_of_nodes(), 'parties,', G.number_of_edges(), 'buyer-supplier pairs,', len(parts), 'communities')`;

export default function Method({ ctx }) {
  const { T, track, params, fmt, assetBase } = ctx;
  const t = T.m;
  const [copied, setCopied] = useState(false);
  const copy = () => { try { navigator.clipboard.writeText(PY); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy_code'); } catch { /* немає доступу до буфера */ } };
  const files = [['competitive_lots.csv', t.fLots], ['pairs.csv', t.fPairs], ['cobidding_pairs.csv', t.fCobid], ['buyers.csv', t.fBuyers], ['signals.csv', t.fSignals]];
  return (
    <>
      <Panel title={t.srcTitle} sub={t.srcSub}>
        <div className="scroll">
          <table className="sf-src">
            <thead><tr>{t.cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{t.src(fmt).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </Panel>
      <div className="grid sm-two">
        <Panel title={t.stepsTitle}>
          <ol className="sf-steps">{t.steps(fmt).map((s, j) => <li key={j}><b>{s[0]}</b> {s[1]}</li>)}</ol>
        </Panel>
        <Panel title={t.anonTitle}>
          <ul className="oe-caveats">{t.anon(fmt).map((c, j) => <li key={j}>{c}</li>)}</ul>
        </Panel>
      </div>
      <Panel title={t.cavTitle}>
        <ul className="oe-caveats">{t.caveats(fmt).map((c, j) => <li key={j}>{c}</li>)}</ul>
      </Panel>
      <Panel title={t.fTitle}>
        <div className="oe-methods">{t.formulas(fmt).map((f, j) => <div key={j} className="oe-m"><b>{f[0]}</b><p>{f[2]}</p><code className="oe-formula">{f[1]}</code></div>)}</div>
      </Panel>
      <Panel title={t.filesTitle} sub={t.filesSub} id="files" className={params.files ? 'oe-flash' : ''}>
        <div className="oe-files">
          {files.map(([f, lab], j) => (
            <a key={f} className={'btn ' + (j ? 'btn-ghost' : 'btn-primary')} href={assetBase + 'data/pz/' + f} download={'procurement-' + f.replace(/_/g, '-')} onClick={() => track('download', { f })}>
              <span>{lab}</span>
            </a>
          ))}
        </div>
        <p className="oe-note">{t.filesNote}</p>
        <div className="oe-code-h"><b>{t.codeTitle}</b><Button icon="file" onClick={copy}>{copied ? T.copiedCode : T.copyCode}</Button></div>
        <pre className="oe-code"><code>{PY}</code></pre>
        <p className="oe-note">{t.codeNote} <a href="https://prozorro.gov.ua/" target="_blank" rel="noopener">Prozorro</a> · <a href="https://prozorro-api-docs.readthedocs.io/" target="_blank" rel="noopener">{t.apiDocs}</a></p>
      </Panel>
    </>
  );
}
