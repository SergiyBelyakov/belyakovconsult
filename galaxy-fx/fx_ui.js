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
      refl: ['Планарні відображення', 'Темне дзеркало під галактикою: відбиття за кутом погляду (Френель) і розмиття з відстанню'],
      depth: ['Глибина й об’єм', 'Повітряна перспектива, порошинки з боке перед камерою, сильніша глибина різкості'],
      bloom: ['Емісивний блум', 'Піраміда з 6 рівнів: світяться ядра, гарячі зорі й рубінові кристали'],
      rays: ['Об’ємне світло', 'Промені від ядра крізь пилові смуги, на рівні Землі від Сонця'],
      grade: ['Кольорокорекція', 'Баланс білого, тіні й світло, насиченість, контраст'],
      labels: ['Підписи Цифрової Землі', 'Короткі назви у двох колонках обабіч глобуса з виносками до точок']
    },
    grades: { neutral: 'Як зараз', cinema: 'Кіно', ruby: 'Рубін', arctic: 'Арктика' },
    hold: 'Утримуйте: як зараз', all: 'Усі / жодного'
  },
  en: {
    btn: 'FX · test', title: 'Test version · effects',
    note: 'The start page with new effects. The live site still has the old version. Switch effects off one by one to see the difference.',
    items: {
      inst: ['Procedural instancing', '{n} crystals orbiting the core: the shader computes each one’s shape, orbit and spin from its index'],
      refl: ['Planar reflections', 'A dark mirror under the galaxy: reflection by viewing angle (Fresnel), blurred with distance'],
      depth: ['Depth and volume', 'Aerial perspective, bokeh motes in front of the camera, stronger depth of field'],
      bloom: ['Emissive bloom', 'A 6-level pyramid: cores, hot stars and ruby crystals glow'],
      rays: ['Volumetric light', 'Rays from the core through the dust lanes, from the Sun at Earth level'],
      grade: ['Colour grading', 'White balance, shadows and highlights, saturation, contrast'],
      labels: ['Digital Earth labels', 'Short names in two columns beside the globe with leader lines']
    },
    grades: { neutral: 'As now', cinema: 'Cinema', ruby: 'Ruby', arctic: 'Arctic' },
    hold: 'Hold: as now', all: 'All / none'
  },
  pt: {
    btn: 'FX · teste', title: 'Versão de teste · efeitos',
    note: 'A página inicial com novos efeitos. O site ainda tem a versão antiga. Desligue os efeitos um a um para ver a diferença.',
    items: {
      inst: ['Instanciação procedural', '{n} cristais em órbita do núcleo: o shader calcula a forma, a órbita e a rotação de cada um a partir do índice'],
      refl: ['Reflexos planares', 'Um espelho escuro sob a galáxia: reflexo pelo ângulo de visão (Fresnel), desfocado com a distância'],
      depth: ['Profundidade e volume', 'Perspetiva atmosférica, partículas com bokeh à frente da câmara, profundidade de campo mais forte'],
      bloom: ['Bloom emissivo', 'Pirâmide de 6 níveis: brilham os núcleos, as estrelas quentes e os cristais rubi'],
      rays: ['Luz volumétrica', 'Raios do núcleo através das faixas de poeira, do Sol ao nível da Terra'],
      grade: ['Correção de cor', 'Equilíbrio de brancos, sombras e realces, saturação, contraste'],
      labels: ['Rótulos da Terra digital', 'Nomes curtos em duas colunas ao lado do globo, com linhas de chamada']
    },
    grades: { neutral: 'Como agora', cinema: 'Cinema', ruby: 'Rubi', arctic: 'Ártico' },
    hold: 'Mantenha: como agora', all: 'Todos / nenhum'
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
