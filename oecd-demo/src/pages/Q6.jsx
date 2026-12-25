// Q6. Скільки світу годує Україна: перегони експортерів, частки і місця, баланс, еквівалент людей, розрив урожайності.
import { useMemo, useState } from 'react';
import { Panel, Segmented, Select } from '../../../dashboard/src/ui.jsx';
import { D, BRAND, AY, BASE, CROP_C, CROPS6, cName, entOptions, yi } from '../common.jsx';
import { Lines } from '../charts.jsx';
import { Answer, Race, Sankey } from '../charts2.jsx';
import { answers } from '../answers.js';

export default function Q6({ ctx }) {
  const { T, fmt, lang, ent, setEnt, track } = ctx;
  const t = T.q6, A = answers(T, fmt, lang).q6, Q = D.q6;
  const [crop, setCrop] = useState('wheat');
  const [sk, setSk] = useState('wheat');
  const [sy, setSy] = useState('2025');
  const [yg, setYg] = useState('wheat');
  const fut = yi(BASE + 1), j25 = yi(BASE), j21 = yi(2021);
  const mt = v => fmt.num(v, v < 10 ? 1 : 0) + ' ' + T.mt;
  const raceData = useMemo(() => Q.exp[crop], [crop]);
  const b = Q.sank[sk][sy];
  const left = [{ k: 'qp', label: t.bal.qp, v: b.qp, c: BRAND.amber }, { k: 'im', label: t.bal.im, v: b.im, c: BRAND.silver }, { k: 'draw', label: t.bal.draw, v: b.draw, c: BRAND.slate }];
  const right = [{ k: 'ex', label: t.bal.ex, v: b.ex, c: BRAND.ruby }, { k: 'fo', label: t.bal.fo, v: b.fo, c: BRAND.emerald }, { k: 'fe', label: t.bal.fe, v: b.fe, c: BRAND.teal },
    { k: 'cr', label: t.bal.cr, v: b.cr, c: BRAND.violet }, { k: 'bf', label: t.bal.bf, v: b.bf, c: BRAND.cyan }, { k: 'other', label: t.bal.other, v: b.other, c: BRAND.pale }, { k: 'build', label: t.bal.build, v: b.build, c: BRAND.slate }];
  const exShare = sk && b.qp ? (100 * b.ex) / b.qp : 0;
  const shareSeries = CROPS6.map(k => ({ id: k, label: t.crop[k], color: CROP_C[k], v: Q.share[k], w: k === crop ? 3 : 2 }));
  const ent2 = ent === 'UKR' ? 'EU' : ent;
  return (
    <>
      <Answer q={t.q} big={A.big} text={A.text} chips={t.chips} />

      <Panel title={t.raceTitle(t.crop[crop])} sub={t.raceSub} aside={<div className="oe-ctl">
        <Select value={crop} onChange={v => { setCrop(v); track('q6_crop', { v }); }} label={t.cropL} options={CROPS6.map(k => ({ value: k, label: t.crop[k] }))} />
        <Select value={ent2} onChange={v => { setEnt(v); track('pick_e', { e: v, p: 'q6' }); }} label={t.compare} options={entOptions(lang, Q.ent.filter(e => e !== 'UKR'))} />
      </div>}>
        <Race key={crop} years={AY} data={raceData} n={10} fmt={mt} labelOf={id => cName(id, lang)} colorOf={id => (id === ent2 ? BRAND.cyan : id === 'EU' ? BRAND.cobalt : BRAND.slate)} picked="UKR" T={T}
          future={fut} futureLabel={T.forecastShort} label={t.raceTitle(t.crop[crop])} initial={yi(BASE)} onPlay={() => track('race_play', { p: 'q6', crop })} speed={1.7} unit={t.raceUnit} />
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.shTitle} sub={t.shSub}>
          <Lines xs={AY} series={shareSeries} height={300} yFmt={v => fmt.num(v, 1) + '%'} tickFmt={v => fmt.num(v, 0) + '%'} future={fut} futureLabel={T.forecast} marks={[{ x: 2022, label: t.war }]} label={t.shTitle} picked={crop} onPick={setCrop} />
          <div className="oe-chips2">{CROPS6.map(k => <span key={k} style={{ '--c': CROP_C[k] }} className="tag"><i />{t.crop[k]}: {t.place(Q.ranks[k][j25])}</span>)}</div>
          <p className="oe-note">{t.shNote}</p>
        </Panel>
        <Panel title={t.pplTitle} sub={t.pplSub}>
          <Lines xs={AY} height={300} yFmt={v => fmt.num(v, 0) + ' ' + T.mlnShort} future={fut} futureLabel={T.forecast} marks={[{ x: 2022, label: t.war }]} label={t.pplTitle} series={[
            { id: 'wheat', label: t.crop.wheat, color: CROP_C.wheat, v: Q.people.wheat, w: 3 },
            { id: 'vegoil', label: t.crop.vegoil, color: CROP_C.vegoil, v: Q.people.vegoil, w: 3 },
          ]} />
          <p className="oe-note">{t.pplNote(fmt, Q.fopc.wheat[j25], Q.fopc.vegoil[j25], Q.people.wheat[j21], Q.people.wheat[j25])}</p>
        </Panel>
      </div>

      <Panel title={t.skTitle} sub={t.skSub} aside={<div className="oe-ctl">
        <Segmented value={sk} onChange={setSk} label={t.cropL} options={['wheat', 'maize', 'sun'].map(k => ({ value: k, label: t.crop[k] }))} />
        <Segmented value={sy} onChange={setSy} label={T.year} options={['2021', '2025'].map(y => ({ value: y, label: y }))} />
      </div>}>
        <Sankey left={left} right={right} fmt={mt} totalLabel={t.bal.total} label={t.skTitle} />
        <p className="oe-note">{t.skNote(fmt, exShare, t.crop[sk], sy)}</p>
      </Panel>

      <div className="grid sm-two">
        <Panel title={t.ygTitle} sub={t.ygSub} aside={<Segmented value={yg} onChange={setYg} label={t.cropL} options={['wheat', 'maize'].map(k => ({ value: k, label: t.crop[k] }))} />}>
          <Lines xs={AY} height={250} yFmt={v => fmt.num(v, 1) + ' ' + T.tha} future={fut} futureLabel={T.forecast} label={t.ygTitle} series={[
            { id: 'EU', label: cName('EU', lang), color: BRAND.cobalt, v: Q.ygap[yg].eu },
            { id: 'UKR', label: cName('UKR', lang), color: BRAND.ruby, v: Q.ygap[yg].ua, w: 3 },
          ]} />
          <div className="oe-callout"><strong>{t.ygHead(fmt, Q.ygap[yg].extra[j25], t.crop[yg])}</strong><p>{t.ygText}</p></div>
        </Panel>
        <Panel title={t.cnTitle} sub={t.cnSub}>
          <Lines xs={AY} height={250} yFmt={v => fmt.num(v, 0) + '%'} future={fut} futureLabel={T.forecast} label={t.cnTitle} series={['wheat', 'maize', 'sun', 'vegoil'].map(k => ({ id: k, label: t.crop[k], color: CROP_C[k], v: Q.conc[k].cr5 }))} />
          <p className="oe-note">{t.cnNote(fmt, Q.conc.wheat.cr5[0], Q.conc.wheat.cr5[j25])}</p>
        </Panel>
      </div>
      <div className="oe-callout big"><strong>{t.meanTitle}</strong><p>{t.meanText}</p></div>
    </>
  );
}
