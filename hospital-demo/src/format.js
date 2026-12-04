// Числа за мовою інтерфейсу; від'ємні зі знаком мінус (−).
export function makeFmt(T) {
  const loc = T.locale, uk = loc.startsWith('uk');
  const cache = {};
  const nf = d => (cache[d] ||= new Intl.NumberFormat(loc, { minimumFractionDigits: d, maximumFractionDigits: d }));
  const num = (v, d = 0) => (Number.isFinite(v) ? (v < 0 && Math.abs(v) >= 0.5 * 10 ** -d ? '−' : '') + nf(d).format(Math.abs(v)) : '·');
  const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '');
  return {
    uk, num,
    sc: v => num(v, 0),                      // бал 0..100
    sc1: v => num(v, 1),
    signed: (v, d = 0) => (Number.isFinite(v) ? sign(Math.round(v * 10 ** d)) + nf(d).format(Math.abs(v)) : '·'),
    pct: (v, d = 0) => num(v, d) + '%',
    rho: v => num(v, 2),
  };
}
