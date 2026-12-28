// Дані й методика: джерела і дати знімків, кроки збору, формули, застереження, перевірки, CSV і ядро GWR на Python.
import { useState } from 'react';
import { Panel, Button } from '../../../dashboard/src/ui.jsx';
import { D, VARS, MODELS, STABLE } from '../common.jsx';

const csvCell = v => (v == null ? '' : /[",\n;]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
function download(name, rows) {
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export const PY = `# GWR with an adaptive bisquare kernel on k nearest neighbours (numpy, scipy). Same formulas as mgwr.
import numpy as np
from scipy.spatial import cKDTree
from scipy import stats

def gwr(coords, y, X, bw):
    """coords: n x 2 metres; y: n; X: n x p standardised features; bw: neighbours in the kernel."""
    X = np.column_stack([np.ones(len(y)), X]); n, p = X.shape
    d, j = cKDTree(coords).query(coords, k=bw)
    b = d[:, -1:] * 1.0000001                                  # distance to the bw-th neighbour
    w = np.where(d < b, (1 - (d / b) ** 2) ** 2, 0.0)          # bisquare weights
    Xn, yn = X[j], y[j]                                        # n x bw x p, n x bw
    A = np.einsum('mkp,mk,mkq->mpq', Xn, w, Xn)                # X'WX for every point
    Ainv = np.linalg.pinv(A, rcond=1e-8, hermitian=True)
    beta = np.einsum('mpq,mkq,mk,mk->mp', Ainv, Xn, w, yn)     # local coefficients
    S = np.einsum('mp,mpq,mq->m', X, Ainv, X)                  # diagonal of the hat matrix
    resid = y - (X * beta).sum(1); rss = resid @ resid; trS = S.sum()
    llf = -n / 2 * (np.log(2 * np.pi * rss / n) + 1)
    aicc = -2 * llf + 2 * n * (trS + 1) / (n - trS - 2)
    C = np.einsum('mpq,mrq,mr->mpr', Ainv, Xn, w)              # C_i = (X'W_iX)^-1 X'W_i
    se = np.sqrt(np.einsum('mpr,mpr->mp', C, C) * rss / (n - trS))
    tcrit = stats.t.ppf(1 - 0.05 * p / trS / 2, n - 1)         # da Silva and Fotheringham correction
    return beta, se, np.abs(beta / se) > tcrit, aicc

def select_bw(coords, y, X, lo=None, hi=None):
    """Golden section search for the bandwidth with the lowest AICc (integers, as Sel_BW in mgwr)."""
    a, c = lo or 40 + 2 * X.shape[1], hi or len(y); cache = {}
    f = lambda k: cache.setdefault(int(round(k)), gwr(coords, y, X, int(round(k)))[3])
    g = 0.38197; b, d = a + g * (c - a), c - g * (c - a)
    while c - a > 1:
        if f(b) <= f(d): c, d, b = d, b, a + g * (d - a)
        else: a, b, d = b, d, c - g * (c - b)
    return min(cache, key=cache.get)

# combined effect of +0.1 NDVI with the typical NDBI change: a = [0, 0.1/sd_ndvi, k * 0.1/sd_ndbi, 0]; effect_i = beta_i @ a
`;

export default function Method({ ctx }) {
  const { T, lang, notify, track, params, fmt, cells } = ctx;
  const t = T.m;
  const [copied, setCopied] = useState(false);
  const done = f => { track('download', { f }); notify(T.downloaded, 'download'); };
  const name = i => (D.districts[i] ? D.districts[i].name : '');
  const nameEn = i => { const p = D.paths.districts.find(x => x.name === name(i)); return p && p.en ? p.en : ''; };
  const cellsCsv = () => {
    if (!cells) return;
    const g = cells.gwr[String(STABLE.bw)], m = D.meta;
    const rows = [['col', 'row', 'x_utm36n', 'y_utm36n', 'district', 'district_en', 'lst_c', 'ndvi', 'ndbi', 'sealed_share', 'tree_share', 'ols_residual',
      'gwr_greening_c_per_0_1_ndvi', 'greening_significant', 'gwr_sealing_c_per_10pp', 'sealing_significant', ...VARS.map(v => 'gwr_' + v + '_alone'), 'local_r2', 'condition_number', 'gwr_residual']];
    for (let i = 0; i < cells.n; i++) {
      rows.push([cells.c[i], cells.r[i], m.x0 + (cells.c[i] + 0.5) * m.cell, m.y1 - (cells.r[i] + 0.5) * m.cell, name(cells.dist[i]), nameEn(cells.dist[i]),
        cells.lst[i], cells.ndvi[i], cells.ndbi[i], cells.built[i], cells.tree[i], cells.olsRes[i], g.g[i], g.gs[i], g.k[i], g.ks[i], ...VARS.map((v, k) => g.e[k][i]), g.lr2[i], g.cn[i], g.res[i]]);
    }
    download('kyiv-heat-gwr-cells-500m.csv', rows); done('cells');
  };
  const distCsv = () => {
    const rows = [['district', 'district_en', 'cells', 'lst_mean_c', 'ndvi_mean', 'sealed_share', 'hottest10_share', 'gwr_greening_median', 'gwr_sealing_median', ...VARS.map(v => 'gwr_' + v + '_alone_median'), 'ols_residual_mean', 'gwr_residual_mean']];
    D.districts.forEach((d, i) => rows.push([d.name, nameEn(i), d.n, d.lst, d.ndvi, d.built, d.hot, d.green, d.seal, ...VARS.map(v => d['e_' + v]), d.resOls, d.resGwr]));
    download('kyiv-heat-gwr-districts.csv', rows); done('districts');
  };
  const modelsCsv = () => {
    const O = D.ols;
    const rows = [['model', 'bandwidth_neighbours', 'radius_km', 'r2', 'adj_r2', 'aicc', 'moran_i_residuals', 'moran_p', 'cn_over_30_share', 'mean_abs_error_c', 'error_over_1c_share',
      'greening_median', 'greening_p10', 'greening_p90', 'greening_significant_share', 'sealing_median', 'sealing_p10', 'sealing_p90', 'sealing_significant_share']];
    rows.push(['OLS', '', '', O.R2, O.adjR2, O.aicc, O.moran, O.moranP, '', O.mae, O.big1, O.combo.green.eff, '', '', '', O.combo.seal.eff, '', '', '']);
    MODELS.forEach(m => rows.push(['GWR' + (m.opt ? ' (AICc optimum)' : '') + (m.stable ? ' (stable)' : ''), m.bw, m.km, m.R2, m.adjR2, m.aicc, m.moran, m.moranP, m.cn30, m.mae, m.big1,
      m.combo.green.med, m.combo.green.p10, m.combo.green.p90, m.combo.green.sig, m.combo.seal.med, m.combo.seal.p10, m.combo.seal.p90, m.combo.seal.sig]));
    download('kyiv-heat-gwr-models.csv', rows); done('models');
  };
  const copy = () => { try { navigator.clipboard.writeText(PY); setCopied(true); setTimeout(() => setCopied(false), 1800); track('copy_code'); } catch { /* немає доступу до буфера */ } };
  return (
    <>
      <Panel title={t.srcTitle} sub={t.srcSub(D.meta.scenes, D.meta.scenesAll)}>
        <div className="scroll">
          <table className="gw-src">
            <thead><tr>{t.cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{t.src.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <details className="gw-dates"><summary>{t.scenes} ({D.meta.dates.length})</summary>
          <p>{D.meta.dates.map(d => fmt.date(d)).join(' · ')}</p>
        </details>
      </Panel>
      <div className="grid sm-two">
        <Panel title={t.stepsTitle}>
          <ol className="gw-steps">{t.steps.map((s, j) => <li key={j}><b>{s[0]}</b> {s[1]}</li>)}</ol>
        </Panel>
        <Panel title={t.cavTitle}>
          <ul className="oe-caveats">{t.caveats.map((c, j) => <li key={j}>{c}</li>)}</ul>
        </Panel>
      </div>
      <Panel title={t.fTitle}>
        <div className="oe-methods">{t.formulas.map((f, j) => <div key={j} className="oe-m"><b>{f[0]}</b><p>{f[2]}</p><code className="oe-formula">{f[1]}</code></div>)}</div>
      </Panel>
      <Panel title={t.qTitle}>
        <div className="oe-methods">
          {t.q.map((q, j) => <div key={j} className="oe-m"><b>{q[0]}</b><p>{typeof q[1] === 'function' ? q[1](fmt) : q[1]}</p></div>)}
        </div>
      </Panel>
      <Panel title={t.filesTitle} sub={t.filesSub} id="files" className={params.files ? 'oe-flash' : ''}>
        <div className="oe-files">
          <Button icon="download" kind="primary" onClick={cellsCsv} disabled={!cells}>{t.fCells}</Button>
          <Button icon="download" onClick={distCsv}>{t.fDist}</Button>
          <Button icon="download" onClick={modelsCsv}>{t.fModels}</Button>
        </div>
        <div className="oe-code-h"><b>{t.codeTitle}</b><Button icon="file" onClick={copy}>{copied ? T.copiedCode : T.copyCode}</Button></div>
        <pre className="oe-code"><code>{PY}</code></pre>
        <p className="oe-note">{t.codeNote} <a href="https://planetarycomputer.microsoft.com/dataset/landsat-c2-l2" target="_blank" rel="noopener">Landsat C2 L2</a> · <a href="https://esa-worldcover.org/" target="_blank" rel="noopener">ESA WorldCover</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://github.com/pysal/mgwr" target="_blank" rel="noopener">mgwr</a></p>
      </Panel>
    </>
  );
}
