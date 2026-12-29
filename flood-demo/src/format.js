// Числа й дати за мовою інтерфейсу (основа з демо пожеж і Світового банку) і короткі назви місяців для осей.
import { makeFmt as fireFmt } from '../../fires-demo/src/format.js';

export function makeFmt(T) {
  const f = fireFmt(T);
  const monShort = iso => T.monthsShort[+iso.slice(5, 7) - 1];
  return { ...f, monShort };
}
