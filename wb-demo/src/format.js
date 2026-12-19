// Числа за мовою інтерфейсу; від'ємні зі знаком мінус (−).
export function makeFmt(T) {
  const loc = T.locale;
  const cache = {};
  const nf = d => (cache[d] ||= new Intl.NumberFormat(loc, { minimumFractionDigits: d, maximumFractionDigits: d }));
  const num = (v, d = 0) => (Number.isFinite(v) ? (v < 0 && Math.abs(v) >= 0.5 * 10 ** -d ? '−' : '') + nf(d).format(Math.abs(v)) : '·');
  const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '');
  const signed = (v, d = 0) => (Number.isFinite(v) ? (Math.abs(v) < 0.5 * 10 ** -d ? '' : sign(v)) + nf(d).format(Math.abs(v)) : '·');
  // гроші скорочено: 16,4 тис. $ або $16.4k
  const usd = v => {
    if (!Number.isFinite(v)) return '·';
    if (v >= 1e3) return T.usdK(num(v / 1e3, v >= 1e5 ? 0 : 1));
    return T.usd1(num(v, 0));
  };
  const people = v => (!Number.isFinite(v) ? '·' : v >= 1e6 ? num(v / 1e6, v >= 1e8 ? 0 : 1) + ' ' + T.mln : num(v / 1e3, 0) + ' ' + T.thou);
  const p = v => (!Number.isFinite(v) ? '·' : v < 0.001 ? '< 0,001'.replace(',', T.dec) : num(v, 3));
  return { num, signed, usd, people, p, pct: (v, d = 0) => num(v, d) + '%', yr: (v, d = 1) => num(v, d) };
}
