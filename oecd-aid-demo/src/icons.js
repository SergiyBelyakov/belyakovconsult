// Додаткові іконки демо «Допомога Україні на даних OECD» у спільному наборі (stroke 1.7, 24×24).
import { ICONS } from '../../dashboard/src/icons.jsx';

Object.assign(ICONS, {
  flag: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
  arc: <><path d="M3 19c3-9 9-13 18-13" /><circle cx="21" cy="6" r="1.6" /><circle cx="3" cy="19" r="1.6" /></>,
  loan: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6.5 9.5v5M17.5 9.5v5" /></>,
  surge: <><path d="M3 20h18" /><path d="M4 17l4-1 3-9 3 4 2-6 4 12" /></>,
});
