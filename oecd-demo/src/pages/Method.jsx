// Дані й методика: джерела з кодами наборів ОЕСР, кроки обробки, методи за питаннями, застереження, файли й код.
import { useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { D, AY, YEARS, OECD, cName } from '../common.jsx';

const csvCell = v => (v == null ? '' : /[",\n;]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
function download(name, rows) {
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export const SOURCES = [
  ['q1', 'OECD.CTP.TPS', 'DSD_TAX_WAGES_DECOMP@DF_TW_DECOMP', '2025'],
  ['q1', 'OECD.CTP.TPS', 'DSD_TAX_WAGES_COMP@DF_TW_COMP', '2000-2025'],
  ['q2', 'OECD.ELS.SAE', 'DSD_EARNINGS@AV_AN_WAGE', '2000-2025'],
  ['q3', 'OECD.SDD.TPS', 'DSD_PDB@DF_PDB', '2000-2025'],
  ['q4', 'OECD.ECO.MPD', 'DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES', '2000-2025'],
  ['q5', 'OECD.ELS.SAE', 'DSD_EARNINGS@GENDER_WAGE_GAP', '2000-2025'],
  ['q6', 'OECD.TAD.ATM', 'DSD_AGR@DF_OUTLOOK_2026_2035', '2000-2035'],
  ['q7', 'OECD.TAD.ATM', 'DSD_AGR@DF_OUTLOOK_2021_2030 … 2025_2034', '2015-2034'],
];

export const PY = `# Reproduce the core of the OECD study (Python 3.11+: pandas, statsmodels, scikit-learn)
import io, requests, numpy as np, pandas as pd, statsmodels.api as sm
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import GroupKFold, cross_val_predict

API = "https://sdmx.oecd.org/public/rest/data"
def oecd(flow, key="all", start=2000):
    url = f"{API}/{flow}/{key}?startPeriod={start}&dimensionAtObservation=AllDimensions&format=csvfilewithlabels"
    return pd.read_csv(io.StringIO(requests.get(url, timeout=600).text), low_memory=False)

# Q2: average annual wages, constant prices, USD PPP
w = oecd("OECD.ELS.SAE,DSD_EARNINGS@AV_AN_WAGE,1.0")
w = w[(w.UNIT_MEASURE == "USD_PPP") & (w.PRICE_BASE == "Q")].pivot_table(
    index="TIME_PERIOD", columns="REF_AREA", values="OBS_VALUE")
print("countries where the real wage fell in 2022:", (w.loc[2022] < w.loc[2021]).sum())

# Q3: does working more pay? ln wage ~ ln productivity + ln hours + year effects, errors clustered by country
# (simplified: the demo also adds the tax wedge and employment and keeps the 38 OECD members only)
p = oecd("OECD.SDD.TPS,DSD_PDB@DF_PDB,2.0")          # large file: keep total economy only
p = p[(p.ACTIVITY == "_T") & (p.TRANSFORMATION == "N")]
prod = p[(p.MEASURE == "GDPHRS") & (p.UNIT_MEASURE == "USD_PPP_H") & (p.PRICE_BASE == "LR")]
hrs = p[p.MEASURE == "HRSAV"]
df = (w.stack().rename("wage").to_frame()
      .join(prod.set_index(["TIME_PERIOD", "REF_AREA"]).OBS_VALUE.rename("prod"))
      .join(hrs.set_index(["TIME_PERIOD", "REF_AREA"]).OBS_VALUE.rename("hrs")).dropna().reset_index())
X = pd.get_dummies(df.TIME_PERIOD, prefix="y", drop_first=True, dtype=float)
X["lp"], X["lh"] = np.log(df["prod"]), np.log(df["hrs"])
m = sm.OLS(np.log(df.wage), sm.add_constant(X)).fit(cov_type="cluster", cov_kwds={"groups": df.REF_AREA})
print(m.params[["lp", "lh"]].round(3), m.pvalues[["lp", "lh"]].round(3))

# random forest with country-level cross-validation (no country is in train and test at once)
rf = RandomForestRegressor(n_estimators=400, min_samples_leaf=5, random_state=7)
pred = cross_val_predict(rf, df[["prod", "hrs"]], df.wage, groups=df.REF_AREA, cv=GroupKFold(5))
print("out-of-country R2:", round(1 - ((df.wage - pred) ** 2).sum() / ((df.wage - df.wage.mean()) ** 2).sum(), 3))

# Q6: Ukraine's share of world wheat exports, OECD-FAO Agricultural Outlook 2026-2035 (2026+ is projection)
ao = oecd("OECD.TAD.ATM,DSD_AGR@DF_OUTLOOK_2026_2035,1.1", "UKR+W.A.CPC_0111.EX..")
ex = ao.pivot_table(index="TIME_PERIOD", columns="REF_AREA", values="OBS_VALUE")
print((100 * ex.UKR / ex.W).round(1).loc[[2021, 2025, 2030, 2035]])
`;

export default function Method({ ctx }) {
  const { T, lang, notify, track, params } = ctx;
  const t = T.m;
  const [copied, setCopied] = useState(false);
  const done = f => { track('download', { f }); notify(T.downloaded, 'download'); };
  const labourCsv = () => {
    const q1 = Object.fromEntries(D.q1.rows.map(r => [r.id, r])), q4 = Object.fromEntries(D.q4.rows.map(r => [r.id, r])), q5 = Object.fromEntries(D.q5.rows.map(r => [r.id, r]));
    const f3 = D.q3.feat;
    const head = ['iso3', 'country', 'tax_wedge_2025', 'income_tax', 'employee_ssc', 'employer_ssc', 'wedge_one_earner_couple_2kids', 'wedge_2000', 'take_home_usd_ppp_2025',
      'avg_wage_usd_ppp_2025', 'avg_wage_growth_2000_2025_pct', 'real_wage_change_2022_pct', 'wage_forecast_2030', 'wage_forecast_2030_lo80', 'wage_forecast_2030_hi80',
      'hours_per_worker', 'gdp_per_hour_const_ppp', 'employed_per_100', 'house_price_to_income_vs_lt_avg_2025', 'house_prices_2015_2025_pct', 'incomes_2015_2025_pct',
      'gender_gap_median_pct', 'gender_gap_year', 'gender_gap_d1', 'gender_gap_d9'];
    const rows = OECD.map(id => {
      const a = q1[id] || {}, h = q4[id] || {}, g = q5[id] || {}, f = f3[id] || {}, fc = D.q2.fc[id] || { mid: [], lo80: [], hi80: [] };
      return [id, cName(id, lang), a.tw, a.it, a.ee, a.er, a.fam, a.t00, a.niat, D.q2.wage[id][25], D.q2.growth[id], D.q2.g22[id], fc.mid[4], fc.lo80[4], fc.hi80[4],
        f.hrs, f.prod, f.er, h.ptia, h.g15, h.inc15, g.gap, g.y, g.d1, g.d9];
    });
    download('oecd-labour-38-countries.csv', [head, ...rows]); done('labour');
  };
  const wagesCsv = () => {
    const rows = [['iso3', 'country', 'year', 'avg_wage_usd_ppp_2025_prices', 'kind']];
    [...OECD, 'OECD'].forEach(id => { YEARS.forEach((y, i) => rows.push([id, cName(id, lang), y, D.q2.wage[id][i], 'actual'])); (D.q2.fc[id]?.mid || []).forEach((v, h) => rows.push([id, cName(id, lang), 2026 + h, v, 'forecast_' + D.q2.chosen])); });
    download('oecd-average-wages-2000-2030.csv', rows); done('wages');
  };
  const foodCsv = () => {
    const ks = ['wheat', 'maize', 'barley', 'sun', 'vegoil', 'meal', 'soy'];
    const head = ['year', 'kind', ...ks.flatMap(k => [`ukr_production_mt_${k}`, `ukr_exports_mt_${k}`, `world_exports_mt_${k}`, `ukr_share_pct_${k}`, `ukr_rank_${k}`]), 'people_fed_wheat_mln', 'people_fed_vegoil_mln'];
    const rows = AY.map((y, i) => [y, y > D.meta.base ? 'projection' : 'actual', ...ks.flatMap(k => [D.q6.uqp[k][i], D.q6.uex[k][i], D.q6.wex[k][i], D.q6.share[k][i], D.q6.ranks[k][i]]), D.q6.people.wheat[i], D.q6.people.vegoil[i]]);
    download('oecd-fao-ukraine-food-2000-2035.csv', [head, ...rows]); done('food');
  };
  const pricesCsv = () => {
    const ks = Object.keys(D.q8.price);
    const head = ['year', 'kind', ...ks.flatMap(k => [`price_usd_t_${k}`, `stocks_to_use_ex_china_pct_${k}`, `black_sea_share_pct_${k}`]), 'crude_oil', 'fertiliser'];
    const rows = AY.map((y, i) => [y, y > D.meta.base ? 'projection' : 'actual', ...ks.flatMap(k => [D.q8.price[k][i], D.q8.stu[k][i], D.q8.bss[k][i]]), D.q8.oil[i], D.q8.fert[i]]);
    download('oecd-fao-world-prices-2000-2035.csv', [head, ...rows]); done('prices');
  };
  const copy = () => { try { navigator.clipboard.writeText(PY); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy_code'); } catch { /* немає доступу до буфера */ } };
  return (
    <>
      <Panel title={t.srcTitle} sub={t.srcSub}>
        <div className="scroll">
          <table className="data-table oe-src">
            <thead><tr><th>{t.q}</th><th>{t.dataset}</th><th>{t.code}</th><th>{t.years}</th></tr></thead>
            <tbody>{SOURCES.map(([q, ag, flow, yrs]) => (
              <tr key={flow} className="plain-row"><td>{q.toUpperCase()}</td><td>{t.ds[flow.split(' ')[0]]}</td><td><code>{ag}, {flow}</code></td><td>{yrs}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <p className="oe-note">{t.srcNote}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.stepsTitle}>
          <ol className="oe-steps">{t.steps.map((s, j) => <li key={j}><b>{s[0]}</b><p>{s[1]}</p></li>)}</ol>
        </Panel>
        <Panel title={t.cavTitle}>
          <ul className="oe-caveats">{t.caveats.map((c, j) => <li key={j}>{c}</li>)}</ul>
        </Panel>
      </div>

      <Panel title={t.methTitle} sub={t.methSub}>
        <div className="oe-methods">{t.methods.map((m, j) => <div key={j} className="oe-m"><b>{m[0]}</b><p>{m[1]}</p>{m[2] && <code className="oe-formula">{m[2]}</code>}</div>)}</div>
      </Panel>

      <Panel title={t.filesTitle} sub={t.filesSub} id="files" className={params.files ? 'oe-flash' : ''}>
        <div className="oe-files">
          <Button icon="download" kind="primary" onClick={labourCsv}>{t.fLabour}</Button>
          <Button icon="download" onClick={wagesCsv}>{t.fWages}</Button>
          <Button icon="download" onClick={foodCsv}>{t.fFood}</Button>
          <Button icon="download" onClick={pricesCsv}>{t.fPrices}</Button>
        </div>
        <div className="oe-code-h"><b>{t.codeTitle}</b><Button icon="file" onClick={copy}>{copied ? T.copiedCode : T.copyCode}</Button></div>
        <pre className="oe-code"><code>{PY}</code></pre>
        <p className="oe-note">{t.codeNote} <a href="https://data-explorer.oecd.org/" target="_blank" rel="noopener">data-explorer.oecd.org</a> · <a href="https://www.oecd.org/termsandconditions/" target="_blank" rel="noopener">{t.license}</a></p>
      </Panel>
    </>
  );
}
