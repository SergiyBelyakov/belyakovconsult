// Числа за мовою інтерфейсу. Суми в даних у мільйонах доларів США; від'ємні зі знаком мінус (−).
export function makeFmt(T) {
  const loc = T.locale;
  const cache = {};
  const nf = d => (cache[d] ||= new Intl.NumberFormat(loc, { minimumFractionDigits: d, maximumFractionDigits: d }));
  const num = (v, d = 0) => (Number.isFinite(v) ? (v < 0 && Math.abs(v) >= 0.5 * 10 ** -d ? '−' : '') + nf(d).format(Math.abs(v)) : '·');
  const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '');
  const signed = (v, d = 0) => (Number.isFinite(v) ? (Math.abs(v) < 0.5 * 10 ** -d ? '' : sign(v)) + nf(d).format(Math.abs(v)) : '·');
  // гроші з мільйонів: 43,1 млрд $ / $43.1bn; 950 млн $ / $950m; 9,4 млн $ / $9.4m
  const money = (v, opt = {}) => {
    if (!Number.isFinite(v)) return '·';
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1000) return s + T.bn(nf(a >= 100000 ? 0 : 1).format(a / 1000));
    if (a >= 100 || opt.round) return s + T.mn(nf(0).format(a));
    if (a < 0.05) return T.mn('0');
    return s + T.mn(nf(1).format(a));
  };
  const usd = v => (Number.isFinite(v) ? T.usd(nf(v >= 100 ? 0 : 1).format(v)) : '·');
  const tick = v => (Math.abs(v) >= 1000 ? T.bnTick(nf(Math.abs(v) >= 10000 || v % 1000 === 0 ? 0 : 1).format(v / 1000)) : T.mnTick(nf(0).format(v)));
  const pct = (v, d = 1) => (Number.isFinite(v) ? num(v, d) + '%' : '·');
  const p = v => (!Number.isFinite(v) ? '·' : v < 0.001 ? (T.dec === ',' ? '< 0,001' : '< 0.001') : num(v, 3));
  const times = v => (Number.isFinite(v) ? T.times(num(v, v >= 10 ? 0 : 1), v >= 10 ? Math.round(v) : Math.round(v * 10) / 10) : '·');
  return { num, signed, money, usd, tick, pct, p, times };
}
