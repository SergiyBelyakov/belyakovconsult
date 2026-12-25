// Дані й методика: набори OECD і запити SDMX, кроки обробки, визначення, методи з формулами, застереження,
// файли CSV і код Python для відтворення.
import { useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { D, YEARS, DON, groupOf, REC, SEC } from '../common.jsx';

const csvCell = v => (v == null ? '' : /[",\n;]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
function download(name, rows) {
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export const PY = `# Reproduce the core of the study with the OECD SDMX API (OECD Data Explorer)
import numpy as np, pandas as pd

API = "https://sdmx.oecd.org/public/rest/data"
HDR = "?startPeriod=2005&format=csv"            # CSV with codes; Accept: application/vnd.sdmx.data+csv

# DAC2A: ODA disbursements to Ukraine from every donor, constant prices (Q), USD million
dac2a = pd.read_csv(f"{API}/OECD.DCD.FSD,DSD_DAC2@DF_DAC2A,1.8/.UKR.206+201+204.USD.Q{HDR}")
oda = dac2a.pivot_table(index="DONOR", columns=["MEASURE", "TIME_PERIOD"], values="OBS_VALUE")

total = oda.loc["ALLD", 206]                    # all official donors, net
groups = {"EU institutions": oda.loc["4EU001", 206], "United States": oda.loc["USA", 206],
          "Other DAC": oda.loc["DAC", 206] - oda.loc["USA", 206],
          "Other multilateral": oda.loc["ALLM", 206] - oda.loc["4EU001", 206],
          "Non-DAC": oda.loc["WXDAC", 206]}
loan_share = oda.loc["ALLD", 204] / (oda.loc["ALLD", 201] + oda.loc["ALLD", 204])

# donor concentration: Herfindahl-Hirschman index on gross disbursements of individual donors
def hhi(s):
    s = s.clip(lower=0); s = s[s > 0] / s[s > 0].sum()
    return float((s ** 2).sum() * 10_000)

# donor effort and a small cross-country regression (OLS with HC3 robust errors)
import statsmodels.api as sm
eff = pd.read_csv("oecd-aid-ukraine-model.csv")          # from the Files panel of the demo
X = sm.add_constant(np.column_stack([np.log(eff.distance_km), np.log(eff.gni_per_capita_usd), eff.eu]))
fit = sm.OLS(np.log(eff.share_of_gni_pct), X).fit(cov_type="HC3")
print(fit.summary(xname=["const", "ln distance", "ln GNI per capita", "EU member"]))
`;

export default function Method({ ctx }) {
  const { T, fmt, lang, notify, track, params } = ctx;
  const [copied, setCopied] = useState(false);
  const dl = (name, rows, f) => { download(name, rows); track('download', { f }); notify(T.downloaded, 'download'); };
  const donorsCsv = () => {
    const rows = [['donor_code', 'donor', 'group', 'year', 'oda_net_const', 'grants_const', 'loans_gross_const', 'humanitarian_const', 'imputed_multilateral_const', 'oda_net_current']];
    DON.forEach(d => YEARS.forEach((y, t) => { if (d.q[t] != null || d.g[t] != null) rows.push([d.id, d[lang], T.grp[groupOf(d)], y, d.q[t], d.g[t], d.l[t], d.h[t], d.imp ? d.imp[t] : '', d.v[t]]); }));
    dl('oecd-aid-ukraine-donors.csv', rows, 'donors');
  };
  const sectorsCsv = () => {
    const rows = [['year', 'sector_group', 'sector', 'oda_const', 'of_which_loans_const']];
    D.sectors.years.forEach((y, t) => SEC.forEach(g => rows.push([y, g.id, g[lang], g.v[t], g.loan[t]])));
    dl('oecd-aid-ukraine-sectors.csv', rows, 'sectors');
  };
  const recCsv = () => {
    const rows = [['iso3', 'country', 'year', 'oda_net_const', 'oda_per_capita_current', 'oda_pct_gni']];
    REC.forEach(r => D.ry.forEach((y, t) => { if (r.v[t] != null) rows.push([r.id, r[lang], y, r.v[t], r.pc[t], r.gni[t]]); }));
    dl('oecd-aid-ukraine-recipients.csv', rows, 'recipients');
  };
  const modelCsv = () => {
    const rows = [['donor_code', 'donor', 'eu', 'distance_km', 'gni_per_capita_usd', 'share_of_gni_pct', 'bilateral_share_of_gni_pct', 'per_inhabitant_usd_per_year', 'model_fit_pct', 'log_residual']];
    D.reg.rows.forEach(r => { const d = DON[r.i]; rows.push([d.id, d[lang], r.eu, d.dist, r.gnipc, r.tot, r.bil, r.pc, r.fit, r.res]); });
    dl('oecd-aid-ukraine-model.csv', rows, 'model');
  };
  const copy = () => { try { navigator.clipboard.writeText(PY); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy_code'); } catch { /* немає доступу до буфера */ } };
  const M = D.meta;
  return (
    <>
      <div className="grid sm-two">
        <Panel title={T.mSrcTitle} sub={T.mSrcSub(M.fetched)}>
          <div className="scroll">
            <table className="data-table oa-src">
              <thead><tr><th>{T.mSet}</th><th>{T.mCode}</th><th>{T.mUse}</th></tr></thead>
              <tbody>
                {T.mSets.map(s => <tr key={s[1]} className="plain-row"><td><b>{s[0]}</b></td><td><code>{s[1]}</code></td><td>{s[2]}</td></tr>)}
              </tbody>
            </table>
          </div>
          <p className="oa-note">{T.mSrcNote(fmt.num(M.rows, 0), M.base)}</p>
          <details className="oa-details">
            <summary>{T.mQueries(M.queries.length)}</summary>
            <ul className="oa-queries">{M.queries.map(q => <li key={q.f}><b>{q.f}</b> · {fmt.num(q.rows, 0)} {T.rowsW}<code>{q.url}</code></li>)}</ul>
          </details>
        </Panel>
        <Panel title={T.mStepsTitle}>
          <ol className="oa-steps">{T.mSteps(M.queries.length).map((s, j) => <li key={j}><b>{s[0]}</b><p>{s[1]}</p></li>)}</ol>
        </Panel>
      </div>

      <Panel title={T.mDefTitle} sub={T.mDefSub}>
        <dl className="oa-defs">{T.mDefs.map((d, j) => <div key={j}><dt>{d[0]}</dt><dd>{d[1]}</dd></div>)}</dl>
      </Panel>

      <Panel title={T.mMethodsTitle} sub={T.mMethodsSub}>
        <div className="oa-methods">
          {T.mMethods.map((m, j) => <div key={j} className="oa-m"><b>{m[0]}</b><p>{m[1]}</p>{m[2] && <code className="oa-formula">{m[2]}</code>}</div>)}
        </div>
      </Panel>

      <div className="grid sm-two">
        <Panel title={T.mCaveatsTitle}>
          <ul className="oa-caveats">{T.mCaveats(M.lie ? fmt.num(M.lie[0], 2) : null, M.lie ? M.lie[1] : null).map((c, j) => <li key={j}>{c}</li>)}</ul>
        </Panel>
        <Panel title={T.mFilesTitle} sub={T.mFilesSub} id="files" className={params.files ? 'oa-flash' : ''}>
          <div className="oa-files">
            <Button icon="download" kind="primary" onClick={donorsCsv}>{T.fileDonors}</Button>
            <Button icon="download" onClick={sectorsCsv}>{T.fileSectors}</Button>
            <Button icon="download" onClick={recCsv}>{T.fileRec}</Button>
            <Button icon="download" onClick={modelCsv}>{T.fileModel}</Button>
          </div>
          <div className="oa-code-h"><b>{T.codeTitle}</b><Button icon="file" onClick={copy}>{copied ? T.copiedCode : T.copyCode}</Button></div>
          <pre className="oa-code"><code>{PY}</code></pre>
          <p className="oa-note">{T.sources}: <a href="https://data-explorer.oecd.org/" target="_blank" rel="noopener">data-explorer.oecd.org</a>, <a href="https://sdmx.oecd.org/public/rest/dataflow/all" target="_blank" rel="noopener">SDMX API</a>, <a href="https://www.oecd.org/en/about/terms-conditions.html" target="_blank" rel="noopener">{T.terms}</a>. {T.license}</p>
          <p className="oa-note">{T.cite(M.fetched)}</p>
        </Panel>
      </div>
    </>
  );
}
