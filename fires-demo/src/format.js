// Числа й дати за мовою інтерфейсу (основа з демо Світового банку).
import { makeFmt as baseFmt } from '../../wb-demo/src/format.js';

export function makeFmt(T) {
  const f = baseFmt(T);
  const int = v => f.num(v, 0);
  // великі числа скорочено: 4,8 млн; 512 тис.
  const big = v => (!Number.isFinite(v) ? '·' : Math.abs(v) >= 1e6 ? f.num(v / 1e6, Math.abs(v) >= 1e8 ? 0 : 1) + ' ' + T.mln : Math.abs(v) >= 1e4 ? f.num(v / 1e3, 0) + ' ' + T.thou : int(v));
  const date = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return T.dateFmt(y, m, d); };
  const ha = v => (Math.abs(v) >= 1e4 ? f.num(v / 1e3, 1) + ' ' + T.thouHa : int(v) + ' ' + T.haShort);
  return { ...f, int, big, date, ha };
}
