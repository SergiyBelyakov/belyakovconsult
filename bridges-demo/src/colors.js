// Кольори бренд-буку за ролями. Завантаження мостів: Cyan (вільно), Amber (щільно), Coral (черга); підпис з відсотком
// завжди поруч, тож стан не передається лише кольором. Маршрут: Ruby. Напрямки: Cyan на правий берег, Amber на лівий.
import { BRAND } from '../../forecast-demo/src/charts.jsx';

export { BRAND };
export const TO_R = BRAND.cyan, TO_L = BRAND.amber, ROUTE = BRAND.ruby, ALT = BRAND.silver;
export const PIN = [BRAND.cyan, BRAND.magenta];        // лівий і правий береги
export const POP = BRAND.cobalt, JOBS = BRAND.violet;
export const METRO = { 1: '#E0405A', 2: '#4A86F0', 3: '#2FB36E' };
export const WATER = '#0C2342';
export const loadColor = x => (!Number.isFinite(x) ? BRAND.slate : x < 0.75 ? BRAND.cyan : x <= 1.0 ? BRAND.amber : BRAND.coral);
export const loadLevel = x => (x < 0.75 ? 0 : x <= 1.0 ? 1 : 2);
