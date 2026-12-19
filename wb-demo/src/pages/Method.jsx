// Методика і дані: джерела, обробка, методи, застереження, файли й код для відтворення.
import { useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { D, N, MAIN, REG, cName, clusterNames, buzz } from '../common.jsx';

const csvCell = v => (v == null ? '' : /[",\n;]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
function download(name, text) {
  const blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export const PY = `# Reproduce the study: World Development Indicators via the World Bank API
import requests, numpy as np, pandas as pd
from sklearn.cluster import KMeans
from sklearn.impute import KNNImputer

API = "https://api.worldbank.org/v2"
meta = requests.get(f"{API}/country?format=json&per_page=400", timeout=60).json()[1]
economies = {c["id"] for c in meta if c["region"]["value"] != "Aggregates"}

def wdi(code):  # most recent non-empty value since 2015 for every economy
    rows = requests.get(f"{API}/country/all/indicator/{code}?format=json&mrnev=1&per_page=400", timeout=60).json()[1]
    return pd.Series({r["countryiso3code"]: r["value"] for r in rows
                      if r["countryiso3code"] in economies and r["value"] is not None and int(r["date"]) >= 2015})

CODES = {"LE": "SP.DYN.LE00.IN", "GDP": "NY.GDP.PCAP.PP.KD", "HEXP": "SH.XPD.CHEX.GD.ZS",
         "SAN": "SH.STA.BASS.ZS", "ELEC": "EG.ELC.ACCS.ZS", "NET": "IT.NET.USER.ZS",
         "URB": "SP.URB.TOTL.IN.ZS", "TFR": "SP.DYN.TFRT.IN", "U5M": "SH.DYN.MORT",
         "CO2": "EN.GHG.CO2.PC.CE.AR5", "MEAS": "SH.IMM.MEAS", "OLD": "SP.POP.65UP.TO.ZS",
         "AGR": "NV.AGR.TOTL.ZS", "FLFP": "SL.TLF.CACT.FE.ZS", "REN": "EG.FEC.RNEW.ZS",
         "POP": "SP.POP.TOTL"}
df = pd.DataFrame({k: wdi(c) for k, c in CODES.items()})
df = df[df.POP >= 300_000]                      # economies with 300k+ people

# multiple regression (OLS); HC3 robust errors are computed separately
d = df.dropna(subset=["LE", "GDP", "SAN", "HEXP", "MEAS"])
X = np.column_stack([np.ones(len(d)), np.log(d.GDP), d.SAN, d.HEXP, d.MEAS])
b, *_ = np.linalg.lstsq(X, d.LE, rcond=None)
r2 = 1 - ((d.LE - X @ b) ** 2).sum() / ((d.LE - d.LE.mean()) ** 2).sum()
print(dict(zip(["const", "lnGDP", "SAN", "HEXP", "MEAS"], b.round(3))), round(r2, 3))

# clustering: 13 features, logs for skewed ones, z-scores, gaps from 5 nearest neighbours, k-means
FEAT = ["GDP", "LE", "TFR", "U5M", "SAN", "ELEC", "NET", "URB", "OLD", "CO2", "AGR", "FLFP", "REN"]
F = df[FEAT].copy()
F[["GDP", "U5M", "CO2"]] = np.log(F[["GDP", "U5M", "CO2"]])
Z = KNNImputer(n_neighbors=5).fit_transform((F - F.mean()) / F.std(ddof=0))
labels = KMeans(n_clusters=5, n_init=100, random_state=7).fit_predict(Z)
`;

export default function Method({ ctx }) {
  const { T, fmt, lang, notify, track, params } = ctx;
  const [copied, setCopied] = useState(false);
  const names = clusterNames(5, lang);
  const dataCsv = () => {
    const head = ['iso3', 'country', 'region', 'income', ...D.vars.flatMap(v => [v.id, v.id + '_year']), 'cluster_k5', 'le_predicted', 'le_residual'];
    const rows = D.countries.map((c, i) => [c.id, c[lang], T.regFull[c.r], T.inc[c.inc], ...D.vars.flatMap(v => [D.X[v.id][i], D.YR[v.id][i] == null ? '' : 2000 + D.YR[v.id][i]]), names[D.clus.k[5].labels[i]], REG.pred[i], REG.resid[i]]);
    download('world-bank-research-data.csv', [head, ...rows].map(r => r.map(csvCell).join(',')).join('\n'));
    track('download', { f: 'data' }); notify(T.downloaded, 'download');
  };
  const panelCsv = () => {
    const head = ['iso3', 'country', 'year', 'life_expectancy', 'gdp_pc_ppp_2021', 'population'];
    const rows = []; D.panel.years.forEach((y, t) => D.countries.forEach((c, i) => rows.push([c.id, c[lang], y, D.panel.le[t][i], D.panel.gdp[t][i], D.panel.pop[t][i]])));
    download('world-bank-research-panel.csv', [head, ...rows].map(r => r.map(csvCell).join(',')).join('\n'));
    track('download', { f: 'panel' }); notify(T.downloaded, 'download');
  };
  const copy = () => { try { navigator.clipboard.writeText(PY); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy_code'); } catch { /* немає доступу до буфера */ } };
  return (
    <>
      <div className="grid sm-two">
        <Panel title={T.mSrcTitle} sub={T.mSrcSub}>
          <div className="scroll">
            <table className="data-table wb-src">
              <thead><tr><th>{T.indicator}</th><th>{T.code}</th><th>n</th><th>{T.years}</th></tr></thead>
              <tbody>
                {D.vars.map(v => { const ys = D.YR[v.id].filter(y => y != null).map(y => 2000 + y); return (
                  <tr key={v.id} className="plain-row"><td>{T.v[v.id]}</td><td><code>{v.code}</code></td><td>{D.desc[v.id].n}</td><td>{Math.min(...ys) === Math.max(...ys) ? Math.max(...ys) : `${Math.min(...ys)}-${Math.max(...ys)}`}</td></tr>
                ); })}
              </tbody>
            </table>
          </div>
          <p className="wb-note">{T.mSrcNote}</p>
        </Panel>
        <Panel title={T.mStepsTitle}>
          <ol className="wb-steps">{T.mSteps.map((s, j) => <li key={j}><b>{s[0]}</b><p>{s[1]}</p></li>)}</ol>
        </Panel>
      </div>

      <Panel title={T.mMethodsTitle} sub={T.mMethodsSub}>
        <div className="wb-methods">
          {T.mMethods.map((m, j) => <div key={j} className="wb-m"><b>{m[0]}</b><p>{m[1]}</p>{m[2] && <code className="wb-formula">{m[2]}</code>}</div>)}
        </div>
      </Panel>

      <div className="grid sm-two">
        <Panel title={T.mCaveatsTitle}>
          <ul className="wb-caveats">{T.mCaveats.map((c, j) => <li key={j}>{c}</li>)}</ul>
        </Panel>
        <Panel title={T.mFilesTitle} sub={T.mFilesSub} id="files" className={params.files ? 'wb-flash' : ''}>
          <div className="wb-files">
            <Button icon="download" kind="primary" onClick={dataCsv}>{T.fileData(N)}</Button>
            <Button icon="download" onClick={panelCsv}>{T.filePanel}</Button>
          </div>
          <div className="wb-code-h"><b>{T.codeTitle}</b><Button icon="file" onClick={copy}>{copied ? T.copiedCode : T.copyCode}</Button></div>
          <pre className="wb-code"><code>{PY}</code></pre>
          <p className="wb-note">{T.sources}: <a href="https://data.worldbank.org/" target="_blank" rel="noopener">data.worldbank.org</a>, <a href="https://datahelpdesk.worldbank.org/knowledgebase/articles/889392" target="_blank" rel="noopener">API</a>. {T.license}</p>
        </Panel>
      </div>
    </>
  );
}
