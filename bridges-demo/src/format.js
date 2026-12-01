// Форматування хвилин, кілометрів, потоків і відсотків за мовою інтерфейсу. Від'ємні значення зі знаком мінус (−).
export function makeFmt(T) {
  const loc = T.locale, uk = loc.startsWith('uk');
  const nf = (a, b = a) => new Intl.NumberFormat(loc, { minimumFractionDigits: a, maximumFractionDigits: b });
  const n0 = nf(0), n1 = nf(1);
  const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '');
  const int = v => (Number.isFinite(v) ? (v < 0 ? '−' : '') + n0.format(Math.abs(Math.round(v))) : '·');
  const min = v => {
    if (!Number.isFinite(v)) return '∞';
    const m = Math.round(v);
    if (m < 90) return `${m} ${uk ? 'хв' : 'min'}`;
    const h = Math.floor(m / 60), r = m % 60;
    return uk ? `${h} год ${r} хв` : `${h} h ${r} min`;
  };
  return {
    locale: loc, uk, int, min,
    minS: v => (Number.isFinite(v) ? sign(Math.round(v)) + min(Math.abs(v)) : '·'),
    km: v => `${n1.format(v)} ${uk ? 'км' : 'km'}`,
    kmi: v => `${n0.format(Math.round(v))} ${uk ? 'км' : 'km'}`,
    dec1: v => n1.format(v),
    h: v => nf(0, 1).format(v),
    pct: (v, d = 0) => (Number.isFinite(v) ? (v < 0 ? '−' : '') + nf(d).format(Math.abs(v) * 100) + '%' : '·'),
    pctS: (v, d = 0) => (Number.isFinite(v) ? sign(Math.round(v * 10 ** (d + 2))) + nf(d).format(Math.abs(v) * 100) + '%' : '·'),
    k: v => { const a = Math.abs(v), sg = v < 0 && Math.round(a) > 0 ? '−' : ''; return sg + (a >= 1e4 ? n0.format(a / 1e3) + (uk ? ' тис.' : 'k') : a >= 1e3 ? n1.format(a / 1e3) + (uk ? ' тис.' : 'k') : n0.format(a)); },
    vph: v => `${int(v)} ${uk ? 'авт./год' : 'veh/h'}`,
    hour: h => `${String(h % 24).padStart(2, '0')}:00`,
    hh: h => String(h % 24).padStart(2, '0'),
    signed: v => sign(Math.round(v)) + n0.format(Math.abs(Math.round(v))),
  };
}
