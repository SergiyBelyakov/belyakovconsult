// До і після: Copernicus Sentinel-2 для трьох пожеж, dNBR, звʼязок опіків з виявленнями FIRMS і поширення вогню за днями.
import { Panel } from '../../../dashboard/src/ui.jsx';
import { Bars } from '../../../oecd-demo/src/charts.jsx';
import { D, BRAND } from '../common.jsx';
import { Compare, addDays } from '../compare.jsx';
import { DayChart } from '../charts.jsx';

const SEV_C = ['#FFD666', '#F8961E', '#E85D04', BRAND.ruby];

export default function Satellite({ ctx }) {
  const { T, fmt, lang, track, assetBase, caseId, setCaseId } = ctx;
  const t = T.s2;
  if (!D.cases.length) return <p className="oe-note">{t.none}</p>;
  const cs = D.cases.find(c => c.id === caseId) || D.cases[0];
  const info = t.cases[cs.id] || { name: cs.id, place: '', text: '' };
  const sev = ['low', 'modlow', 'modhigh', 'high'];
  return (
    <>
      <div className="fw-cases" role="tablist" aria-label={t.casesLabel}>
        {D.cases.map(c => {
          const x = t.cases[c.id] || { name: c.id, place: '' };
          return (
            <button key={c.id} type="button" role="tab" aria-selected={c.id === cs.id} className={'fw-case' + (c.id === cs.id ? ' on' : '')} onClick={() => { setCaseId(c.id); track('s2_case', { id: c.id }); }}>
              <b>{x.name}</b><small>{x.place} · {fmt.ha(c.linked_total_ha)}</small>
            </button>
          );
        })}
      </div>
      <div className="oe-callout big"><strong>{info.name}: {info.place}</strong><p>{info.text}</p></div>
      <Panel title={t.viewTitle} sub={t.viewSub((cs.preDates || [[cs.pre.date]]).map(d => fmt.date(d[0])), (cs.postDates || [[cs.post.date]]).map(d => fmt.date(d[0])))}>
        <Compare cs={cs} base={assetBase} T={T} fmt={fmt} lang={lang} track={track} />
      </Panel>
      <div className="oe-kv">
        <span><em>{t.kBurned}</em><b>{fmt.ha(cs.linked_total_ha)}</b><small>{t.kBurnedSub}</small></span>
        <span><em>{t.kAll}</em><b>{fmt.ha(cs.burned27_ha)}</b><small>{t.kAllSub}</small></span>
        <span><em>{t.kViirs}</em><b>{fmt.int(cs.viirs_n)}</b><small>{t.kViirsSub(fmt.pct(cs.viirs_on_burned * 100, 0))}</small></span>
        <span><em>{t.kNear}</em><b>{fmt.pct(cs.burned27_near_viirs_750 * 100, 0)}</b><small>{t.kNearSub}</small></span>
        <span><em>{t.kUnlinked}</em><b>{fmt.ha(cs.unlinked27_ha)}</b><small>{t.kUnlinkedSub}</small></span>
        <span><em>{t.kDays}</em><b>{cs.viirs_first != null ? cs.viirs_last - cs.viirs_first + 1 : '·'}</b><small>{t.kDaysSub(fmt.date(cs.start))}</small></span>
      </div>
      <div className="sm-two">
        <Panel title={t.dayTitle} sub={t.daySub}>
          <DayChart daily={cs.viirs_daily} growth={cs.growth_ha} start={cs.start} T={T} fmt={fmt} label={t.dayTitle} addDays={addDays} />
          <div className="fw-legend" style={{ marginTop: 8 }}><span style={{ '--c': BRAND.amber }}><i />{T.s2DailyLeg}</span><span style={{ '--c': BRAND.ruby }}><i />{T.s2CumLeg}</span></div>
        </Panel>
        <Panel title={t.sevTitle} sub={t.sevSub}>
          <Bars rows={sev.map((k, j) => ({ id: k, label: T.sev[j], v: cs.area_ha[k], c: SEV_C[j], text: fmt.ha(cs.area_ha[k]), tag: t.sevLinked(fmt.ha(cs.linked_ha[k])) }))} fmt={v => fmt.ha(v)} label={t.sevTitle} valueW={88} />
          <p className="oe-note">{t.sevNote(fmt.pct(cs.valid_share * 100, 0))}</p>
        </Panel>
      </div>
      <div className="oe-callout"><strong>{t.howTitle}</strong><p>{t.howText}</p></div>
      {(() => {
        // атрибуція Copernicus: роки знімків, кількість сцен і плитки; повний список сцен у розгортці
        const items = cs.pre.items.concat(cs.post.items);
        const yrs = [...new Set(items.map(id => id.split('_')[2].slice(0, 4)))].sort();
        const tiles = [...new Set(items.map(id => id.split('_')[1].replace(/^T/, '')))].sort();
        return (
          <>
            <p className="oe-note">{t.credit(yrs.length > 1 ? yrs[0] + '-' + yrs[yrs.length - 1] : yrs[0], items.length, tiles.join(', '))}</p>
            <details className="fw-scenes"><summary>{t.sceneList}</summary><p>{items.join(', ')}</p></details>
          </>
        );
      })()}
    </>
  );
}
