// Безпека: шари захисту тренажера, запити, які він не виконає, і що з цього варто взяти у свої системи
import { Example } from '../runner.jsx';

export default function Safety({ ctx }) {
  const { T } = ctx;
  const S = T.safety;
  return (
    <>
      <h2 className="kp-h2">{S.layersTitle}</h2>
      <div className="sq-layers">
        {S.layers.map(([h, p], k) => (
          <article key={h} className="glass">
            <span className="sq-big">{k + 1}</span>
            <h3>{h}</h3>
            <p>{p}</p>
          </article>
        ))}
      </div>
      <section className="sq-block glass" aria-labelledby="try-h">
        <h3 id="try-h">{S.tryTitle}</h3>
        <p className="kp-prose">{S.tryText}</p>
        <div className="sq-tries">
          {S.tries.map(([title, sql]) => <Example key={title} ctx={ctx} schema="sales" sql={sql} title={title} />)}
        </div>
      </section>
      <section className="sq-block glass" aria-labelledby="pr-h">
        <h3 id="pr-h">{S.practiceTitle}</h3>
        <ol className="sq-practice">{S.practice.map((p) => <li key={p}>{p}</li>)}</ol>
      </section>
    </>
  );
}
