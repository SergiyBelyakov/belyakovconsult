// Числа за мовою інтерфейсу (основа з демо Світового банку): гривні скорочено (тис., млн, млрд), частки, коди сторін.
import { makeFmt as baseFmt } from '../../wb-demo/src/format.js';

export function makeFmt(T) {
  const f = baseFmt(T);
  const int = v => f.num(v, 0);
  const uah = v => {
    if (!Number.isFinite(v)) return '·';
    const a = Math.abs(v);
    if (a >= 1e9) return f.num(v / 1e9, a >= 1e11 ? 0 : 2) + ' ' + T.bln;
    if (a >= 1e6) return f.num(v / 1e6, a >= 1e8 || a % 1e6 === 0 ? 0 : 1) + ' ' + T.mln;
    if (a >= 1e3) return f.num(v / 1e3, a >= 1e5 || a % 1e3 === 0 ? 0 : 1) + ' ' + T.thou;
    return int(v);
  };
  const uahU = v => (T.uahPre ? T.uah + ' ' + uah(v) : uah(v) + ' ' + T.uah);
  const share = (v, d = 0) => (Number.isFinite(v) ? f.num(v * 100, d) + '%' : '·');
  const pp = (v, d = 1) => f.signed(v, d) + ' ' + T.pp;
  const buyer = c => T.buyerCode(c);
  const sup = c => (c === -1 || c === 65535 ? T.fopAll : T.supCode(c));
  return { ...f, int, uah, uahU, share, pp, buyer, sup };
}
