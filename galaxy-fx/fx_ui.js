/* ---------------- test version: short Digital Earth labels, callout layout, FX panel ---------------- */
const STUDY_SHORT = {
  'world-fires': T('Пожежі світу', 'World fires', 'Incêndios'),
  'world-bank-research': T('Тривалість життя', 'Life expectancy', 'Esperança de vida'),
  'oecd-research': T('Дані ОЕСР', 'OECD data', 'Dados da OCDE'),
  'kyiv-bridges': T('Мости Києва', 'Kyiv bridges', 'Pontes de Kyiv'),
  'geo-regression': T('Острів тепла', 'Heat island', 'Ilha de calor'),
  'air-quality': T('Повітря', 'Air quality', 'Qualidade do ar'),
  'snowmelt-flood': T('Повінь Бебжі', 'Biebrza flood', 'Cheia do Biebrza')
};

// Підписи досліджень у двох колонках обабіч глобуса: точка → вихід за край атмосфери → підпис.
// Колонка, що наїжджає на панель чи край екрана, віддає підписи іншій.
function fxLayoutStudies(list, W, H, blocks, small, placed) {
  const g = EFX.globe, ring = g.r * 1.16 + 8, gap = 6;
  const top = 76, bottom = H - (small ? 124 : 100);
  const maxW = Math.max(...list.map(bc => bc.w));
  const colL = g.cx - ring - 18, colR = g.cx + ring + 18;
  const y0 = Math.max(top, g.cy - ring), y1 = Math.min(bottom, g.cy + ring);
  const okL = colL - maxW > 8 && !rectHit({ x0: colL - maxW, x1: colL, y0, y1 }, blocks, 0);
  const okR = colR + maxW < W - 8 && !rectHit({ x0: colR, x1: colR + maxW, y0, y1 }, blocks, 0);
  const cols = { L: [], R: [] };
  for (const bc of list) {
    const ang = Math.atan2(bc.y - g.cy, bc.x - g.cx);
    bc.ex = g.cx + Math.cos(ang) * ring;
    bc.ey = g.cy + Math.sin(ang) * ring;
    let side = bc.x >= g.cx ? 'R' : 'L';
    if (side === 'R' && !okR) side = okL ? 'L' : null;
    else if (side === 'L' && !okL) side = okR ? 'R' : null;
    if (!side) { bc.tgt = 0; continue; }
    bc.side = side;
    cols[side].push(bc);
  }
  for (const side of ['L', 'R']) {
    const c = cols[side];
    if (!c.length) continue;
    c.sort((a, d) => a.ey - d.ey);
    const y = c.map(bc => clamp(bc.ey, top + bc.h / 2, bottom - bc.h / 2));
    for (let i = 1; i < c.length; i++) y[i] = Math.max(y[i], y[i - 1] + (c[i - 1].h + c[i].h) / 2 + gap);
    const last = c.length - 1;
    if (y[last] > bottom - c[last].h / 2) {
      y[last] = bottom - c[last].h / 2;
      for (let i = last - 1; i >= 0; i--) y[i] = Math.min(y[i], y[i + 1] - (c[i + 1].h + c[i].h) / 2 - gap);
    }
    c.forEach((bc, i) => {
      const lx = side === 'R' ? colR : colL - bc.w;
      const ly = y[i];
      bc.co = { cx: lx - bc.x, cy: ly - bc.y, ex: bc.ex - bc.x, ey: bc.ey - bc.y, tx: (side === 'R' ? colR - 3 : colL + 3) - bc.x, ty: ly - bc.y };
      bc.flip = false;
      bc.dy = 0;
      placed.push({ x0: bc.x - 6, x1: bc.x + 6, y0: bc.y - 6, y1: bc.y + 6 }, { x0: lx, x1: lx + bc.w, y0: ly - bc.h / 2, y1: ly + bc.h / 2 });
    });
  }
}

function fxApplyCallout(bc) {
  const on = !!(bc.co && FX.on.labels && EFX.globe);
  if (bc.coOn !== on) { bc.coOn = on; bc.el.classList.toggle('callout', on); bc.coKey = ''; }
  if (!on) return;
  const c = bc.co;
  const key = `${c.cx.toFixed(1)}|${c.cy.toFixed(1)}|${c.ex.toFixed(1)}|${c.ey.toFixed(1)}`;
  if (bc.coKey === key) return;
  bc.coKey = key;
  bc.el.style.setProperty('--cx', c.cx.toFixed(1) + 'px');
  bc.el.style.setProperty('--cy', c.cy.toFixed(1) + 'px');
  let path = bc.el.querySelector('.b-lead2 path');
  if (!path) {
    bc.el.insertAdjacentHTML('afterbegin', '<svg class="b-lead2" aria-hidden="true"><path/></svg>');
    path = bc.el.querySelector('.b-lead2 path');
  }
  path.setAttribute('d', `M0 0L${c.ex.toFixed(1)} ${c.ey.toFixed(1)}L${c.tx.toFixed(1)} ${c.ty.toFixed(1)}`);
}

const FXT = {
  uk: {
    btn: 'FX · тест', title: 'Тестова версія · ефекти',
    note: 'Стартова сторінка з новими ефектами. На сайті поки стара версія. Вимикайте ефекти по одному, щоб побачити різницю.',
    items: {
      inst: ['Процедурні інстанси', '{n} кристалів на орбіті ядра: форму, орбіту й обертання кожного шейдер рахує з номера'],
      depth: ['Глибина й об’єм', 'Повітряна перспектива, порошинки з боке перед камерою, сильніша глибина різкості'],
      bloom: ['Емісивний блум', 'Піраміда з 6 рівнів: світяться ядра, гарячі зорі й рубінові кристали'],
      rays: ['Об’ємне світло', 'Промені від ядра крізь пилові смуги, на рівні Землі від Сонця'],
      grade: ['Кольорокорекція', 'Баланс білого, тіні й світло, насиченість, контраст'],
      labels: ['Підписи Цифрової Землі', 'Короткі назви у двох колонках обабіч глобуса з виносками до точок'],
      cursor: ['Технологічний курсор', 'Приціл із поділками й координатами; над розділом захоплює ціль рамкою і показує її номер']
    },
    grades: { neutral: 'Як зараз', cinema: 'Кіно', ruby: 'Рубін', arctic: 'Арктика' },
    hold: 'Утримуйте: як зараз', all: 'Усі / жодного', lock: 'ЦІЛЬ', core: 'ЯДРО'
  },
  en: {
    btn: 'FX · test', title: 'Test version · effects',
    note: 'The start page with new effects. The live site still has the old version. Switch effects off one by one to see the difference.',
    items: {
      inst: ['Procedural instancing', '{n} crystals orbiting the core: the shader computes each one’s shape, orbit and spin from its index'],
      depth: ['Depth and volume', 'Aerial perspective, bokeh motes in front of the camera, stronger depth of field'],
      bloom: ['Emissive bloom', 'A 6-level pyramid: cores, hot stars and ruby crystals glow'],
      rays: ['Volumetric light', 'Rays from the core through the dust lanes, from the Sun at Earth level'],
      grade: ['Colour grading', 'White balance, shadows and highlights, saturation, contrast'],
      labels: ['Digital Earth labels', 'Short names in two columns beside the globe with leader lines'],
      cursor: ['Tech cursor', 'A reticle with ticks and coordinates; over a section it locks on with a frame and shows its number']
    },
    grades: { neutral: 'As now', cinema: 'Cinema', ruby: 'Ruby', arctic: 'Arctic' },
    hold: 'Hold: as now', all: 'All / none', lock: 'TARGET', core: 'CORE'
  },
  pt: {
    btn: 'FX · teste', title: 'Versão de teste · efeitos',
    note: 'A página inicial com novos efeitos. O site ainda tem a versão antiga. Desligue os efeitos um a um para ver a diferença.',
    items: {
      inst: ['Instanciação procedural', '{n} cristais em órbita do núcleo: o shader calcula a forma, a órbita e a rotação de cada um a partir do índice'],
      depth: ['Profundidade e volume', 'Perspetiva atmosférica, partículas com bokeh à frente da câmara, profundidade de campo mais forte'],
      bloom: ['Bloom emissivo', 'Pirâmide de 6 níveis: brilham os núcleos, as estrelas quentes e os cristais rubi'],
      rays: ['Luz volumétrica', 'Raios do núcleo através das faixas de poeira, do Sol ao nível da Terra'],
      grade: ['Correção de cor', 'Equilíbrio de brancos, sombras e realces, saturação, contraste'],
      labels: ['Rótulos da Terra digital', 'Nomes curtos em duas colunas ao lado do globo, com linhas de chamada'],
      cursor: ['Cursor tecnológico', 'Uma mira com marcas e coordenadas; sobre uma secção trava o alvo com uma moldura e mostra o número']
    },
    grades: { neutral: 'Como agora', cinema: 'Cinema', ruby: 'Rubi', arctic: 'Ártico' },
    hold: 'Mantenha: como agora', all: 'Todos / nenhum', lock: 'ALVO', core: 'NÚCLEO'
  }
};

function fxPanelOpen(on) {
  const btn = $('#fxBtn'), panel = $('#fxPanel');
  if (!btn || !panel) return;
  panel.classList.toggle('open', on);
  if (on) panel.removeAttribute('inert'); else panel.setAttribute('inert', '');
  btn.setAttribute('aria-expanded', String(on));
  if (on && S.settingsOpen) openSettings(false);
}
function fxChanged() { fxSave(); fxRenderUI(); refreshBeaconTexts(); }
function fxRenderUI() {
  const btn = $('#fxBtn');
  if (!btn) return;
  const t = FXT[S.lang] || FXT.uk;
  const loc = S.lang === 'en' ? 'en-GB' : S.lang === 'pt' ? 'pt-PT' : 'uk-UA';
  btn.querySelector('span').textContent = 'FX';
  btn.setAttribute('title', t.title);
  btn.setAttribute('aria-label', t.title);
  $('#fxTitle').textContent = t.title;
  $('#fxNote').textContent = t.note;
  $('#fxHold').textContent = t.hold;
  $('#fxAll').textContent = t.all;
  const rows = $('#fxRows');
  // кольорокорекція: пресети йдуть одразу під її рядком
  const grades = `<div class="fxp-grades" role="group">${Object.keys(GRADES).map(g => `<button type="button" data-grade="${g}" aria-pressed="${!!FX.on.grade && FX.grade === g}">${esc(t.grades[g])}</button>`).join('')}</div>`;
  rows.innerHTML = FX_LIST.map((k, i) => `<button class="s-row" type="button" role="switch" data-fx="${k}" aria-checked="${!!FX.on[k]}"><span><span class="n">${i + 1}</span>${esc(t.items[k][0])}<small>${esc(fmt(t.items[k][1], { n: FX.nShard.toLocaleString(loc) }))}</small></span><i class="switch" aria-hidden="true"></i></button>${k === 'grade' ? grades : ''}`).join('');
  rows.querySelectorAll('[data-fx]').forEach(el => { el.onclick = () => { const k = el.dataset.fx; FX.on[k] = !FX.on[k]; fxChanged(); }; });
  rows.querySelectorAll('[data-grade]').forEach(el => { el.onclick = () => { FX.grade = el.dataset.grade; FX.on.grade = true; fxChanged(); }; });
}
function fxBindUI() {
  const btn = $('#fxBtn'), panel = $('#fxPanel'), hold = $('#fxHold');
  if (!btn || !panel) return;
  btn.onclick = e => { e.stopPropagation(); fxPanelOpen(!panel.classList.contains('open')); };
  $('#setBtn').addEventListener('click', () => fxPanelOpen(false));
  document.addEventListener('pointerdown', e => { if (panel.classList.contains('open') && !panel.contains(e.target) && !btn.contains(e.target)) fxPanelOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('open')) { fxPanelOpen(false); btn.focus(); } });
  hold.addEventListener('pointerdown', e => { e.preventDefault(); FX.hold = true; hold.setPointerCapture && hold.setPointerCapture(e.pointerId); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => hold.addEventListener(t, () => { FX.hold = false; }));
  hold.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); FX.hold = true; } });
  hold.addEventListener('keyup', () => { FX.hold = false; });
  $('#fxAll').onclick = () => { const any = FX_LIST.some(k => FX.on[k]); FX_LIST.forEach(k => { FX.on[k] = !any; }); fxChanged(); };
  fxRenderUI();
}

// Технологічний курсор: приціл із поділками, що слідує за мишею; над розділом рамка захоплює ціль на її точці.
const FXC = { side: -1, svg: null, on: false, spin: 0, lk: 0, lx: 0, ly: 0, txt: '', pulse: 0 };
function fxCursorInit() {
  const ring = $('#cursorRing');
  if (!ring || FXC.svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const ticks = [0, 90, 180, 270].map(a => `<line x1="0" y1="-14" x2="0" y2="-19" transform="rotate(${a})"/>`).join('');
  const fine = Array.from({ length: 24 }, (_, i) => i * 15).filter(a => a % 90).map(a => `<line x1="0" y1="-16.5" x2="0" y2="-18" transform="rotate(${a})"/>`).join('');
  const corner = 'M-1 -1V5M-1 -1H5';
  ring.insertAdjacentHTML('beforeend', `<svg class="tc" viewBox="-80 -80 160 160" width="160" height="160" aria-hidden="true" xmlns="${NS}">
    <g class="tc-lock"><g class="tc-box">${[0, 90, 180, 270].map(a => `<g transform="rotate(${a})"><path class="tc-cn" d="${corner}"/></g>`).join('')}</g>
      <path class="tc-dia" d="M0 -3L3 0L0 3L-3 0Z"/><text class="tc-tag" x="0" y="0"></text><rect class="tc-bar" x="0" y="0" width="0" height="1.6"/></g>
    <g class="tc-aim">
      <circle class="tc-pulse" r="10"/>
      <g class="tc-spin"><circle class="tc-ring" r="10"/><path class="tc-arc" d="M15.6 -15.6A22 22 0 0 1 21.2 -5.7M-15.6 15.6A22 22 0 0 1 -21.2 5.7"/></g>
      <g class="tc-ticks">${ticks}${fine}</g>
      <circle class="tc-dot" r="1.4"/>
      <text class="tc-xy" x="14" y="31"></text>
    </g>
  </svg>`);
  FXC.svg = ring.querySelector('.tc');
  FXC.el = {
    lock: FXC.svg.querySelector('.tc-lock'), box: FXC.svg.querySelector('.tc-box'), cn: FXC.svg.querySelectorAll('.tc-box > g'),
    tag: FXC.svg.querySelector('.tc-tag'), bar: FXC.svg.querySelector('.tc-bar'), spin: FXC.svg.querySelector('.tc-spin'),
    ticks: FXC.svg.querySelector('.tc-ticks'), xy: FXC.svg.querySelector('.tc-xy'), pulse: FXC.svg.querySelector('.tc-pulse')
  };
  // над підписами сцена отримує pointerleave: приціл лишається видимим і йде за мишею
  labelsEl.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !FXC.on) return;
    const r = UIS.ring;
    r.tx = e.clientX; r.ty = e.clientY;
    if (!r.on) { r.on = true; r.x = e.clientX; r.y = e.clientY; ring.classList.add('on'); }
  });
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && FXC.on && (sceneEl.contains(e.target) || labelsEl.contains(e.target))) FXC.pulse = 1;
  });
}
function fxCursorTag(bc) {
  const t = FXT[S.lang] || FXT.uk;
  if (bc.type === 'core') return t.core;
  const idx = bc.el.querySelector('.b-idx');
  return t.lock + (idx && idx.textContent ? ' ' + idx.textContent : '');
}
function fxCursor(r, bc, dt) {
  const ring = $('#cursorRing');
  if (!ring) return;
  const on = fxOn('cursor') && matchMedia('(pointer: fine)').matches;
  if (on !== FXC.on) {
    FXC.on = on;
    fxCursorInit();
    ring.classList.toggle('tech', on);
    document.body.classList.toggle('tech-cursor', on);
  }
  if (!on || !FXC.svg) return;
  const E = FXC.el, lockOn = !!(bc && r.mag && bc.o > 0.3);
  const k = 1 - Math.exp(-dt * 9);
  FXC.lk += ((lockOn ? 1 : 0) - FXC.lk) * k;
  FXC.spin += dt * (S.reduced ? 0 : 0.5 + 2.6 * FXC.lk);
  E.spin.setAttribute('transform', `rotate(${(FXC.spin * 57.2958).toFixed(1)})`);
  // поділки розходяться під час обертання сцени і стискаються на цілі
  const sc = (sceneEl.classList.contains('dragging') ? 1.25 : 1) * (1 - 0.18 * FXC.lk);
  E.ticks.setAttribute('transform', `scale(${sc.toFixed(3)})`);
  FXC.svg.classList.toggle('locked', FXC.lk > 0.5);
  if (lockOn) {
    FXC.lx = bc.x - r.x; FXC.ly = bc.y - r.y; FXC.side = bc.flip ? 1 : -1;
    const tag = fxCursorTag(bc);
    if (tag !== FXC.txt) { FXC.txt = tag; E.tag.textContent = tag; }
  }
  const s = 34 - 21 * FXC.lk; // напіврозмір рамки: від 34 до 13 px
  E.lock.setAttribute('transform', `translate(${FXC.lx.toFixed(1)} ${FXC.ly.toFixed(1)})`);
  E.lock.style.opacity = FXC.lk.toFixed(3);
  E.cn.forEach((g, i) => g.setAttribute('transform', `rotate(${i * 90}) translate(${-s} ${-s})`));
  // номер цілі збоку від рамки, з протилежного від підпису розділу боку (картка внизу)
  const L = FXC.side < 0;
  E.tag.setAttribute('text-anchor', L ? 'end' : 'start');
  E.tag.setAttribute('x', (L ? -s - 7 : s + 7).toFixed(1)); E.tag.setAttribute('y', '-1');
  E.bar.setAttribute('x', (L ? -s - 7 - 34 : s + 7).toFixed(1)); E.bar.setAttribute('y', '3.5');
  E.bar.setAttribute('width', (34 * Math.min(1, FXC.lk * 1.15)).toFixed(1));
  const W = VIEW.W || innerWidth, H = VIEW.H || innerHeight;
  E.xy.textContent = `X ${String(Math.round(r.x / W * 1000)).padStart(3, '0')} · Y ${String(Math.round(r.y / H * 1000)).padStart(3, '0')}`;
  E.xy.style.opacity = (1 - FXC.lk).toFixed(3);
  if (FXC.pulse > 0) {
    FXC.pulse = Math.max(0, FXC.pulse - dt * 2.6);
    const p = 1 - FXC.pulse;
    E.pulse.setAttribute('r', (10 + 26 * p).toFixed(1));
    E.pulse.style.opacity = (FXC.pulse * 0.9).toFixed(3);
  } else E.pulse.style.opacity = '0';
}
