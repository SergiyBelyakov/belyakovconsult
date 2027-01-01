// Дані й методика: набори API НБУ з охопленням, щоденне оновлення, кроки обробки, формули, застереження,
// файли CSV і код Python.
import { useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';

export const PY = `# Official hryvnia rate and consumer prices from the NBU open data API, then exchange rate pass-through.
import requests, statistics as st

B = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/'
usd = requests.get('https://bank.gov.ua/NBU_Exchange/exchange_site', params={
    'start': '20070101', 'end': '20261231', 'valcode': 'usd', 'sort': 'exchangedate', 'order': 'asc', 'json': ''}).json()

monthly = {}                                    # month -> list of daily official rates
for r in usd:
    d, m, y = r['exchangedate'].split('.')
    monthly.setdefault(f'{y}-{m}', []).append(r['rate'])
avg = {k: st.mean(v) for k, v in monthly.items()}
keys = sorted(avg)
dep = {k: (avg[k] / avg[keys[i - 12]] - 1) * 100 for i, k in enumerate(keys) if i >= 12}

cpi = {}                                        # dt is the first day of the month AFTER the reference month
for y in range(2008, 2027):
    for m in range(1, 13):
        for r in requests.get(B + 'inflation', params={'period': 'm', 'date': f'{y}{m:02d}', 'json': ''}).json():
            if r['id_api'] == 'prices_price_cpi_' and r['mcrd081'] == 'Total' and r['tzep'] == 'PCCM_' and r['ku'] in (None, 'NULL'):
                ref = (y * 12 + m - 2)
                cpi[f'{ref // 12}-{ref % 12 + 1:02d}'] = r['value']

def lagged(lag):
    ks = [k for k in cpi if k in dep]
    idx = {k: i for i, k in enumerate(keys)}
    pairs = [(dep[keys[idx[k] - lag]], cpi[k]) for k in ks if idx[k] - lag >= 12]
    return st.correlation(*zip(*pairs)), st.linear_regression(*zip(*pairs))

best = max(range(13), key=lambda L: lagged(L)[0])
r, fit = lagged(best)
print(f'lag {best} months, r = {r:.2f}, CPI = {fit.intercept:.2f} + {fit.slope:.2f} x depreciation')`;

export default function Method({ ctx }) {
  const { T, track, params, fmt, assetBase, D } = ctx;
  const t = T.mt;
  const [copied, setCopied] = useState(false);
  const copy = () => { try { navigator.clipboard.writeText(PY); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy_code'); } catch { /* немає доступу до буфера */ } };
  const files = [['nbu_fx_daily.csv', t.fFx], ['nbu_policy_rate.csv', t.fKey], ['nbu_cpi_monthly.csv', t.fCpi], ['nbu_cpi_regions.csv', t.fReg],
    ['nbu_reserves.csv', t.fRes], ['nbu_fx_market.csv', t.fFxm], ['nbu_money_banks.csv', t.fMoney], ['nbu_banks.csv', t.fBanks], ['nbu_usd_years.csv', t.fYears], ['nbu_passthrough.csv', t.fPass]];
  return (
    <>
      <Panel title={t.srcTitle} sub={t.srcSub(fmt, D)}>
        <div className="scroll">
          <table className="sf-src">
            <thead><tr>{t.cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{t.src(fmt, D).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{k === 1 ? <code>{c}</code> : c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </Panel>
      <div className="grid sm-two">
        <Panel title={t.stepsTitle}>
          <ol className="sf-steps">{t.steps(fmt, D).map((s, j) => <li key={j}><b>{s[0]}</b> {s[1]}</li>)}</ol>
        </Panel>
        <Panel title={t.updTitle}>
          <ul className="oe-caveats">{t.upd(fmt, D).map((c, j) => <li key={j}>{c}</li>)}</ul>
        </Panel>
      </div>
      <Panel title={t.fTitle}>
        <div className="oe-methods">{t.formulas(fmt, D).map((f, j) => <div key={j} className="oe-m"><b>{f[0]}</b><p>{f[2]}</p><code className="oe-formula">{f[1]}</code></div>)}</div>
      </Panel>
      <Panel title={t.cavTitle}>
        <ul className="oe-caveats">{t.caveats(fmt, D).map((c, j) => <li key={j}>{c}</li>)}</ul>
      </Panel>
      <Panel title={t.filesTitle} sub={t.filesSub} id="files" className={params.files ? 'oe-flash' : ''}>
        <div className="oe-files">
          {files.map(([f, lab], j) => (
            <a key={f} className={'btn ' + (j ? 'btn-ghost' : 'btn-primary')} href={assetBase + 'data/nbu/' + f} download={f.replace(/_/g, '-')} onClick={() => track('download', { f })}>
              <span>{lab}</span>
            </a>
          ))}
        </div>
        <p className="oe-note">{t.filesNote}</p>
        <div className="oe-code-h"><b>{t.codeTitle}</b><Button icon="file" onClick={copy}>{copied ? T.copiedCode : T.copyCode}</Button></div>
        <pre className="oe-code"><code>{PY}</code></pre>
        <p className="oe-note">{t.codeNote} <a href="https://bank.gov.ua/ua/open-data/api-dev" target="_blank" rel="noopener">{t.apiDocs}</a> · <a href="https://github.com/SergiyBelyakov/belyakovconsult/tree/main/nbu-demo/analysis" target="_blank" rel="noopener">{t.repo}</a></p>
      </Panel>
    </>
  );
}
