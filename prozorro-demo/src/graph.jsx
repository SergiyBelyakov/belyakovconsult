// Граф на canvas: вузли з готовими координатами (укладка в analyze.py), ребра з вагою за поточним фільтром.
// Мишею: перетягування зсуває, Ctrl або ⌘ з колесом і подвійний клік наближають; на дотик: дотик обирає, двома пальцями
// масштаб і зсув (одним пальцем сторінка прокручується як завжди). Кнопки масштабу й «показати все» поруч.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useWidth } from '../../forecast-demo/src/charts.jsx';
import { Icon } from '../../dashboard/src/icons.jsx';
import { RUBY, rgba } from './common.jsx';

const PAD = 18;

export function Graph({ nodes, edges, nodeV, sizeV = null, colorOf, shapeOf, selected = -1, selEdges = null, hiEdges = null, dimOthers = false,
  onHover, onPick, height = 560, labelOf, labelTop = 8, labelIds = null, ariaLabel, T, focusSet = null, clusters = null, maxEdges = 7000 }) {
  const wrap = useRef(null), cv = useRef(null);
  const W = useWidth(wrap, 760);
  const H = height;
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState(-1);
  const anim = useRef({ t: 1, raf: 0 });
  const ptrs = useRef(new Map());
  const drag = useRef(null);
  const [, force] = useState(0);
  // базове перетворення: координати [-1.15, 1.15] у пікселі з полями
  // вписати граф у полотно: межі за 1-м і 99-м перцентилями координат вузлів
  const ext = useMemo(() => {
    const xs = nodes.map(n => n.x).sort((a, b) => a - b), ys = nodes.map(n => n.y).sort((a, b) => a - b);
    const q = (a, f) => a[Math.max(0, Math.min(a.length - 1, Math.round(f * (a.length - 1))))] ?? 0;
    const x0 = q(xs, 0.01), x1 = q(xs, 0.99), y0 = q(ys, 0.01), y1 = q(ys, 0.99);
    return { mx: (x0 + x1) / 2, my: (y0 + y1) / 2, w: Math.max(0.2, x1 - x0), h: Math.max(0.2, y1 - y0) };
  }, [nodes]);
  const base = useMemo(() => {
    const s = Math.min((W - 2 * PAD) / (ext.w * 1.16), (H - 2 * PAD) / (ext.h * 1.16));
    return { s, cx: W / 2 - ext.mx * s, cy: H / 2 - ext.my * s };
  }, [W, H, ext]);
  const X = n => base.cx + (n.x * base.s) * view.k + view.x;
  const Y = n => base.cy + (n.y * base.s) * view.k + view.y;
  // розмір вузла за sizeV (кількість зв'язків за фільтром), якщо його передано, інакше за nodeV
  const sv = sizeV || nodeV;
  const maxV = useMemo(() => { let m = 0; if (sv) for (let i = 0; i < sv.length; i++) if ((!nodeV || nodeV[i] > 0) && sv[i] > m) m = sv[i]; return m || 1; }, [sv, nodeV]);
  const maxE = useMemo(() => { let m = 0; for (const e of edges) if (e[2] > m) m = e[2]; return m || 1; }, [edges]);
  // щоб граф не перетворювався на клубок, малюємо найважчі ребра (решта видна при виборі вузла)
  const shown = useMemo(() => (edges.length <= maxEdges ? edges : edges.slice().sort((a, b) => b[2] - a[2]).slice(0, maxEdges)), [edges, maxEdges]);
  const rad = i => {
    if (!sv) return 2.2 + Math.min(6, Math.sqrt(nodes[i].deg || 1));
    const active = !nodeV || nodeV[i] > 0;
    return active && sv[i] > 0 ? 1.6 + 9.5 * Math.sqrt(sv[i] / maxV) : 1.1;
  };
  // перехід при зміні ребер (фільтр): ребра проявляються за 350 мс
  useEffect(() => {
    const a = anim.current;
    cancelAnimationFrame(a.raf);
    if (typeof window !== 'undefined' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { a.t = 1; force(x => x + 1); return undefined; }
    const t0 = performance.now();
    const tick = now => { a.t = Math.min(1, (now - t0) / 350); force(x => x + 1); if (a.t < 1) a.raf = requestAnimationFrame(tick); };
    a.t = 0; a.raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(a.raf);
  }, [edges]);
  // підписи: найбільші вузли за поточним фільтром, обраний і під курсором
  const labelled = useMemo(() => {
    if (!labelOf) return [];
    const idx = [...(labelIds || [])];
    if (sv) {
      const ord = Array.from(sv.keys()).filter(i => (!nodeV || nodeV[i] > 0) && sv[i] > 0).sort((a, b) => sv[b] - sv[a]);
      idx.push(...ord.slice(0, labelTop));
    }
    return idx;
  }, [sv, nodeV, labelTop, labelIds, labelOf]);

  useEffect(() => {
    const c = cv.current; if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, W, H);
    const t = anim.current.t;
    const sel = selected;
    const selSet = selEdges;
    // ребра пачками за кольором і товщиною
    const buckets = new Map();
    for (let k = 0; k < shown.length; k++) {
      const e = shown[k];
      const a = nodes[e[0]], b = nodes[e[1]];
      const q = Math.sqrt(e[2] / maxE);
      const isSel = sel >= 0 && (e[0] === sel || e[1] === sel);
      if (isSel) continue;
      let col = a.cm === b.cm ? colorOf(a) : '#7C8AA5';
      let alpha = (0.07 + 0.42 * q) * t;
      if (dimOthers && sel >= 0) alpha *= 0.25;
      if (focusSet && !(focusSet.has(e[0]) && focusSet.has(e[1]))) alpha *= 0.18;
      const wb = q > 0.5 ? 3 : q > 0.2 ? 2 : q > 0.06 ? 1 : 0;
      const ab = Math.min(5, Math.floor(alpha * 10));
      const key = col + '|' + wb + '|' + ab;
      let p = buckets.get(key);
      if (!p) { p = { col, wb, ab, path: new Path2D() }; buckets.set(key, p); }
      p.path.moveTo(X(a), Y(a)); p.path.lineTo(X(b), Y(b));
    }
    x.lineCap = 'round';
    for (const p of buckets.values()) {
      x.strokeStyle = rgba(p.col, Math.max(0.03, (p.ab + 0.5) / 10));
      x.lineWidth = [0.35, 0.7, 1.3, 2.3][p.wb];
      x.stroke(p.path);
    }
    // виділені пари (сигнали) і ребра обраного вузла поверх
    const drawEdge = (e, col, wdt) => { const a = nodes[e[0]], b = nodes[e[1]]; x.strokeStyle = col; x.lineWidth = wdt; x.beginPath(); x.moveTo(X(a), Y(a)); x.lineTo(X(b), Y(b)); x.stroke(); };
    if (hiEdges) for (const e of hiEdges) drawEdge(e, rgba('#FFB020', 0.85 * t + 0.15), 1.6);
    if (sel >= 0) for (const e of edges) if (e[0] === sel || e[1] === sel) drawEdge(e, rgba(RUBY, 0.35 + 0.5 * Math.sqrt(e[2] / maxE)), 0.8 + 2.2 * Math.sqrt(e[2] / maxE));
    if (selSet) for (const e of selSet) drawEdge(e, rgba(RUBY, 0.9), 2);
    // вузли пачками за кольором і формою
    const nb = new Map();
    const order = Array.from(nodes.keys());
    for (const i of order) {
      const n = nodes[i];
      const r = rad(i);
      const px = X(n), py = Y(n);
      if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
      const active = !nodeV || nodeV[i] > 0;
      let alpha = active ? 0.92 : 0.16;
      if (focusSet && !focusSet.has(i)) alpha *= 0.25;
      if (dimOthers && sel >= 0 && i !== sel) alpha *= 0.35;
      const col = colorOf(n);
      const shp = shapeOf ? shapeOf(n) : 0;
      const key = col + '|' + shp + '|' + Math.round(alpha * 10);
      let p = nb.get(key);
      if (!p) { p = { col, shp, a: Math.round(alpha * 10) / 10, path: new Path2D() }; nb.set(key, p); }
      if (shp === 1) { const s = r * 1.15; p.path.moveTo(px, py - s); p.path.lineTo(px + s, py); p.path.lineTo(px, py + s); p.path.lineTo(px - s, py); p.path.closePath(); }
      else { p.path.moveTo(px + r, py); p.path.arc(px, py, r, 0, Math.PI * 2); }
    }
    for (const p of nb.values()) { x.fillStyle = rgba(p.col, p.a); x.fill(p.path); }
    // номери спільнот біля їхніх центрів
    if (clusters) {
      x.font = '800 15px Montserrat, Inter, system-ui, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      for (const c of clusters) {
        const px = base.cx + c.x * base.s * view.k + view.x, py = base.cy + c.y * base.s * view.k + view.y;
        if (px < 10 || px > W - 10 || py < 10 || py > H - 10) continue;
        x.lineWidth = 5; x.strokeStyle = 'rgba(7,10,16,.85)'; x.strokeText(c.text, px, py);
        x.fillStyle = c.color; x.fillText(c.text, px, py);
      }
      x.textAlign = 'start';
    }
    const ring = (i, col, w = 2, extra = 3) => { const n = nodes[i]; x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(X(n), Y(n), rad(i) + extra, 0, Math.PI * 2); x.stroke(); };
    if (sel >= 0 && nodes[sel]) { ring(sel, RUBY, 2.4, 4); x.fillStyle = RUBY; x.beginPath(); x.arc(X(nodes[sel]), Y(nodes[sel]), Math.max(2.5, rad(sel)), 0, Math.PI * 2); x.fill(); }
    if (hover >= 0 && nodes[hover]) ring(hover, '#FFFFFF', 1.6, 3);
    // підписи
    if (labelOf) {
      x.font = '600 11px Inter, system-ui, sans-serif';
      x.textBaseline = 'middle';
      const lab = [...new Set([...labelled, ...(sel >= 0 ? [sel] : []), ...(hover >= 0 ? [hover] : [])])];
      const boxes = [];
      for (const i of lab) {
        const n = nodes[i]; if (!n) continue;
        const s = labelOf(n); if (!s) continue;
        const px = X(n) + rad(i) + 5, py = Y(n);
        const w = x.measureText(s).width;
        const bx = [px - 2, py - 8, px + w + 2, py + 8];
        if (i !== sel && i !== hover && boxes.some(o => !(bx[2] < o[0] || bx[0] > o[2] || bx[3] < o[1] || bx[1] > o[3]))) continue;
        if (px + w > W - 4) continue;
        boxes.push(bx);
        x.lineWidth = 3.5; x.strokeStyle = 'rgba(7,10,16,.85)'; x.strokeText(s, px, py);
        x.fillStyle = i === sel ? '#FF8FA1' : '#E6EDF7'; x.fillText(s, px, py);
      }
    }
  });

  // ---------- взаємодія ----------
  const nearest = (mx, my) => {
    let best = -1, bd = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (nodeV && nodeV[i] <= 0 && !(i === selected)) continue;
      const dx = X(n) - mx, dy = Y(n) - my, d = dx * dx + dy * dy, r = rad(i) + 5;
      if (d < r * r && d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const local = e => { const b = cv.current.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const zoomAt = (k, mx = W / 2, my = H / 2) => setView(v => {
    const nk = Math.max(0.6, Math.min(14, v.k * k));
    const f = nk / v.k;
    return { k: nk, x: mx - base.cx - (mx - base.cx - v.x) * f, y: my - base.cy - (my - base.cy - v.y) * f };
  });
  const onDown = e => {
    const [mx, my] = local(e);
    ptrs.current.set(e.pointerId, { x: mx, y: my, t: e.pointerType });
    if (e.pointerType === 'mouse') { drag.current = { x: mx, y: my, vx: view.x, vy: view.y, moved: false }; cv.current.setPointerCapture?.(e.pointerId); }
    else if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      drag.current = { pinch: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, k: view.k, vx: view.x, vy: view.y, moved: true };
    } else drag.current = { x: mx, y: my, tap: true, moved: false };
  };
  const onMove = e => {
    const [mx, my] = local(e);
    if (ptrs.current.has(e.pointerId)) ptrs.current.set(e.pointerId, { x: mx, y: my, t: e.pointerType });
    const d = drag.current;
    if (d && d.pinch && ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const nk = Math.max(0.6, Math.min(14, d.k * dist / d.pinch)), f = nk / d.k;
      setView({ k: nk, x: cx - base.cx - (d.cx - base.cx - d.vx) * f, y: cy - base.cy - (d.cy - base.cy - d.vy) * f });
      return;
    }
    if (d && !d.tap && e.pointerType === 'mouse' && e.buttons) {
      if (Math.abs(mx - d.x) + Math.abs(my - d.y) > 3) d.moved = true;
      setView(v => ({ ...v, x: d.vx + mx - d.x, y: d.vy + my - d.y }));
      return;
    }
    if (d && d.tap && Math.abs(mx - d.x) + Math.abs(my - d.y) > 8) d.moved = true;
    if (e.pointerType === 'mouse') {
      const i = nearest(mx, my);
      if (i !== hover) { setHover(i); }
      onHover && onHover(i, mx, my, W);
    }
  };
  const onUp = e => {
    const [mx, my] = local(e);
    const d = drag.current;
    ptrs.current.delete(e.pointerId);
    if (d && !d.moved && !d.pinch) {
      const i = nearest(mx, my);
      onPick && onPick(i);
      if (e.pointerType !== 'mouse') onHover && onHover(i, mx, my, W);
    }
    if (ptrs.current.size === 0) drag.current = null;
  };
  const onWheel = e => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); const [mx, my] = local(e); zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, mx, my); };
  useEffect(() => {
    const c = cv.current; if (!c) return undefined;
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  });
  return (
    <div className="pz-graph" ref={wrap} style={{ height: H }}>
      <canvas ref={cv} style={{ width: W, height: H }} role="img" aria-label={ariaLabel}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { ptrs.current.clear(); drag.current = null; }}
        onPointerLeave={() => { if (hover >= 0) setHover(-1); onHover && onHover(-1); }}
        onDoubleClick={e => { const [mx, my] = local(e); zoomAt(1.8, mx, my); }} />
      <div className="pz-zoom">
        <button type="button" onClick={() => zoomAt(1.4)} aria-label={T.zoomIn} title={T.zoomIn}><Icon name="plus" size={15} /></button>
        <button type="button" onClick={() => zoomAt(1 / 1.4)} aria-label={T.zoomOut} title={T.zoomOut}><Icon name="minus" size={15} /></button>
        <button type="button" onClick={() => setView({ k: 1, x: 0, y: 0 })} aria-label={T.zoomFit} title={T.zoomFit}><Icon name="expand" size={15} /></button>
      </div>
    </div>
  );
}
