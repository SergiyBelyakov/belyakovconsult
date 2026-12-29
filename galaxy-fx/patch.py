# Тестова версія стартової сторінки з ефектами (гілка galaxy-fx): ті самі правки в site/index.html, site/en/index.html, site/pt/index.html.
import re, sys, pathlib
HERE = pathlib.Path(__file__).parent
ROOT = pathlib.Path('/home/claude/belyakovconsult/site')
# --prod: ефекти ввімкнено, без кнопки й панелі FX (тестового інструмента порівняння)
PROD = '--prod' in sys.argv
MODULE = (HERE / 'fx_module.js').read_text(encoding='utf8')
GLRENDER = (HERE / 'glrender.js').read_text(encoding='utf8')
UI_JS = (HERE / 'fx_ui.js').read_text(encoding='utf8')


def apply(s):
    def rep(a, b, cnt=1):
        nonlocal s
        n = s.count(a)
        if n != cnt:
            raise SystemExit(f'anchor x{n}: {a[:90]!r}')
        s = s.replace(a, b)

    # ---- star shader: mirror, aerial perspective, emissive
    rep("uniform mediump float uDust;\nvarying vec3 vCol;",
        "uniform mediump float uDust;\nuniform float uMirror, uPlaneY, uFogK, uFogNear, uFogFar, uEmis;\nuniform vec3 uFogCol;\nvarying vec3 vCol;")
    rep("""  vec3 hd = pos - uHover;
  pos -= hd * exp(-dot(hd, hd) / 110.0) * 0.12 * uHoverStr * m;
""", """  vec3 hd = pos - uHover;
  pos -= hd * exp(-dot(hd, hd) / 110.0) * 0.12 * uHoverStr * m;
  if (uMirror > 0.5) {
    if (kind > 1.5 && kind < 2.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vAlpha = 0.0; return; }
    pos.y = 2.0 * uPlaneY - pos.y;
  }
""")
    rep("""  vCol = aCol * bright * (0.92 + 0.14 * flare) * (1.0 + 0.7 * smoothstep(1.7, 2.6, aSize));
  vAlpha = alpha * uGain;
""", """  vCol = aCol * bright * (0.92 + 0.14 * flare) * (1.0 + 0.7 * smoothstep(1.7, 2.6, aSize));
  vAlpha = alpha * uGain;
  vCol *= 1.0 + uEmis * smoothstep(1.7, 2.6, aSize);
  float fogT = smoothstep(uFogNear, uFogFar, z) * uFogK * (kind > 1.5 && kind < 2.5 ? 0.55 : 1.0);
  vCol = mix(vCol, vCol * uFogCol, fogT);
  vAlpha *= 1.0 - 0.4 * fogT;
""")
    # ---- sprite shader: mirror
    rep("""uniform vec2 uCenter;
varying vec2 vUv;
varying vec3 vColor;
varying float vShape;
varying float vInt;
void main() {
  vec3 rel = aCenter - uEye;""", """uniform vec2 uCenter;
uniform float uMirror, uPlaneY;
varying vec2 vUv;
varying vec3 vColor;
varying float vShape;
varying float vInt;
void main() {
  vec3 cen = aCenter;
  if (uMirror > 0.5) cen.y = 2.0 * uPlaneY - cen.y;
  vec3 rel = cen - uEye;""")
    # ---- init and resize hooks
    rep("""  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  R.ok = true;
  return true;
}""", """  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  fxInit();
  R.ok = true;
  return true;
}""")
    rep("""      if (t.half && t.qa && t.qb && (R.q.bloom < 2 || (t.ea && t.eb))) { R.T = t; R.fxOk = true; }
      else Object.values(t).forEach(glFreeTarget);
    }
  }
}""", """      if (t.half && t.qa && t.qb && (R.q.bloom < 2 || (t.ea && t.eb))) { R.T = t; R.fxOk = true; }
      else Object.values(t).forEach(glFreeTarget);
    }
  }
  fxResize(w, h);
}""")
    # ---- glRender with hooks, then the module before section 4
    i = s.index('function glRender(F) {')
    j = s.index('/* ==========================================================================\n   4. VIEW, PROJECTION')
    s = s[:i] + GLRENDER + '\n' + MODULE + '\n' + s[j:]
    # ---- frame: stronger depth of field, FX update
    rep("const apT = S.fx && !S.reduced ? (S.system ? 0.3 : S.selected ? 0.16 : 0.05) * (flight ? 0.35 : 1) : 0;",
        "const apT = S.fx && !S.reduced ? (S.system ? 0.3 : S.selected ? 0.16 : 0.05) * (flight ? 0.35 : 1) * (1 + 1.3 * FX.P.depth) : 0;")
    rep("""  P.centerUV = [(VIEW.center[0] + 1) / 2, (VIEW.center[1] + 1) / 2];
  return F;
}""", """  P.centerUV = [(VIEW.center[0] + 1) / 2, (VIEW.center[1] + 1) / 2];
  fxUpdate(F, b, dt);
  return F;
}""")
    # ---- Digital Earth: globe position for callouts
    rep("""  // study markers
  EFX.studyQ.clear();""", """  // study markers
  EFX.studyQ.clear();
  EFX.globe = { cx, cy, r };""")
    rep("  else EFX.studyQ.clear();", "  else { EFX.studyQ.clear(); EFX.globe = null; }")
    # ---- labels: short names, callout layout
    rep("""    } else if (bc.type === 'study') {
      name.textContent = L(bc.ref.name);
      bc.el.querySelector('.b-tag').textContent = L(bc.ref.src);""", """    } else if (bc.type === 'study') {
      const sh = FX.on.labels && STUDY_SHORT[bc.ref.key];
      name.textContent = sh ? L(STUDY_SHORT[bc.ref.key]) : L(bc.ref.name);
      bc.el.querySelector('.b-tag').textContent = sh ? '' : L(bc.ref.src);""")
    rep("""  const cand = [];
  for (const bc of BEACONS) {
    let tgt = 0, pos, prio = 1;""", """  const cand = [], studyList = [];
  for (const bc of BEACONS) {
    let tgt = 0, pos, prio = 1;""")
    rep("""    bc.x = q[0]; bc.y = q[1]; bc.z = q[2];
""", """    bc.x = q[0]; bc.y = q[1]; bc.z = q[2];
    if (bc.type === 'study' && FX.on.labels && EFX.globe) { studyList.push(bc); continue; }
""")
    rep("""  cand.sort((a, c) => c.prio - a.prio || a.bc.z - c.bc.z);
  const placed = [];
""", """  cand.sort((a, c) => c.prio - a.prio || a.bc.z - c.bc.z);
  const placed = [];
  if (studyList.length) fxLayoutStudies(studyList, W, H, blocks, small, placed);
""")
    rep("""    if (bc.type === 'study' && bc.dyS !== bc.dy) { bc.dyS = bc.dy; bc.el.style.setProperty('--dy', (bc.dy || 0) + 'px'); }
""", """    if (bc.type === 'study' && bc.dyS !== bc.dy) { bc.dyS = bc.dy; bc.el.style.setProperty('--dy', (bc.dy || 0) + 'px'); }
    if (bc.type === 'study') fxApplyCallout(bc);
""")
    rep("""  else if (bc.type === 'topic' || bc.type === 'study') { x = bc.flip ? bc.x - 12 - pw : bc.x + 12; y = bc.y + bc.h / 2 + 10; }""",
        """  else if (bc.type === 'study' && bc.coOn && bc.co) { x = bc.side === 'L' ? bc.x + bc.co.cx + bc.w - pw : bc.x + bc.co.cx; y = bc.y + bc.co.cy + bc.h / 2 + 10; }
  else if (bc.type === 'topic' || bc.type === 'study') { x = bc.flip ? bc.x - 12 - pw : bc.x + 12; y = bc.y + bc.h / 2 + 10; }""")
    # ---- tech cursor
    rep("  if (bc && r.mag && bc.o > 0.3) { tx = mix(tx, bc.x, 0.3); ty = mix(ty, bc.y, 0.3); }",
        "  if (bc && r.mag && bc.o > 0.3 && !FXC.on) { tx = mix(tx, bc.x, 0.3); ty = mix(ty, bc.y, 0.3); }")
    rep("  cursorRing.classList.toggle('mag', !!r.mag);\n}", "  cursorRing.classList.toggle('mag', !!r.mag);\n  fxCursor(r, bc, dt);\n}")
    # ---- UI: language, boot, debug API
    rep("""  refreshBeaconTexts(); renderPanel(); buildDrawer($('#search').value);""",
        """  refreshBeaconTexts(); renderPanel(); buildDrawer($('#search').value); fxRenderUI();""")
    rep("""  createBeacons();
  bindUI();
""", """  createBeacons();
  bindUI();
  fxBindUI();
""")
    rep("      S, R, cam, goal, VIEW, UIS, Music, AREAS, TOPICS, LINKS, CONFIG,", "      S, R, FX, cam, goal, VIEW, UIS, Music, AREAS, TOPICS, LINKS, CONFIG,")
    # UI functions right before section 9
    k = s.index('/* ==========================================================================\n   9. MAIN')
    s = s[:k] + UI_JS + '\n' + s[k:]
    # ---- markup: button and panel
    if not PROD:
        rep("""      <button class="cbtn" id="fullBtn" type="button""", """      <button class="cbtn fxbtn" id="fxBtn" type="button" aria-expanded="false" aria-controls="fxPanel"><i class="fx-dot" aria-hidden="true"></i><span>FX</span></button>
      <span class="csep" aria-hidden="true"></span>
      <button class="cbtn" id="fullBtn" type="button""")
        rep("""  <div class="settings" id="settings" role="dialog" inert>""", """  <div class="settings fxp" id="fxPanel" role="dialog" inert>
    <span class="label" id="fxTitle"></span>
    <p class="fxp-note" id="fxNote"></p>
    <div id="fxRows"></div>
    <div class="fxp-foot"><button class="btn secondary sm" id="fxHold" type="button"></button><button class="fxp-all" id="fxAll" type="button"></button></div>
  </div>
  <div class="settings" id="settings" role="dialog" inert>""")
    # ---- styles
    rep("""/* ---------------- contact menu ---------------- */""", """/* ---------------- test version: FX panel, Digital Earth callouts ---------------- */
.cbtn.fxbtn { width: auto; padding: 0 12px; gap: 7px; display: inline-flex; align-items: center; font: 600 11.5px/1 var(--fh); letter-spacing: 0.06em; color: var(--ink); }
.fxbtn .fx-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--ruby); box-shadow: 0 0 10px rgba(217, 4, 41, 0.85); flex: none; }
.fxp { top: auto; bottom: 92px; right: auto; left: 50%; width: 372px; max-height: calc(100vh - 180px); overflow-y: auto; z-index: 14; transform: translate(-50%, 6px); }
.fxp.open { transform: translate(-50%, 0); }
.fxp .s-row { padding: 9px 6px; font-size: 13.5px; }
.fxp .s-row .n { display: inline-block; min-width: 16px; margin-right: 6px; font: 600 11px/1 var(--fh); color: var(--ruby); }
.fxp-note { margin: 0 6px 8px; font: 400 12px/1.5 var(--fb); color: var(--pale); }
.fxp-grades { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 6px 10px 28px; }
.fxp-grades button { font: 500 12px/1 var(--fb); color: var(--muted); border: 1px solid var(--border); border-radius: 3px; padding: 6px 8px; transition: color 0.2s, border-color 0.2s, background 0.2s; }
.fxp-grades button:hover { color: var(--ink); }
.fxp-grades button[aria-pressed="true"] { color: var(--ink); border-color: rgba(217, 4, 41, 0.7); background: rgba(217, 4, 41, 0.16); }
.fxp-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 6px 4px; border-top: 1px solid rgba(255, 255, 255, 0.06); }
.fxp-foot .btn { user-select: none; -webkit-user-select: none; touch-action: none; }
.fxp-all { font: 500 12px/1 var(--fb); color: var(--muted); text-decoration: underline; text-underline-offset: 3px; }
.fxp-all:hover { color: var(--ink); }
.b-lead2 { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none; display: none; }
.b-lead2 path { fill: none; stroke: rgba(244, 246, 248, 0.4); stroke-width: 1; transition: stroke 0.25s; }
.beacon.study.callout .b-lead2 { display: block; }
.beacon.study.callout .b-chip { left: var(--cx, 12px); top: var(--cy, 0px); transition: border-color 0.25s, background 0.25s; }
.beacon.study.callout .b-tag { display: none; }
.beacon.study.callout:hover .b-lead2 path { stroke: rgba(217, 4, 41, 0.85); }
@@MOBILE@@
.cursor-ring .tc { display: none; position: absolute; left: 0; top: 0; overflow: visible; fill: none; stroke-linecap: square; }
.cursor-ring.tech, .cursor-ring.tech.mag { width: 160px; height: 160px; margin: -80px 0 0 -80px; border: 0; border-radius: 0; transition: opacity 0.3s; }
.cursor-ring.tech .tc { display: block; }
.tc-ring { stroke: rgba(244, 246, 248, 0.72); stroke-width: 1; stroke-dasharray: 12.7 3; transition: stroke 0.25s; }
.tc-arc { stroke: rgba(244, 246, 248, 0.3); stroke-width: 1; transition: stroke 0.25s; }
.tc-ticks line { stroke: rgba(244, 246, 248, 0.62); stroke-width: 1; }
.tc-dot { fill: #fff; stroke: none; }
.tc-xy { font: 500 8.5px/1 var(--fh); letter-spacing: 0.12em; fill: rgba(244, 246, 248, 0.6); stroke: none; }
.tc-cn { stroke: #FF2A4A; stroke-width: 1.6; }
.tc-dia { stroke: #FF2A4A; stroke-width: 1; }
.tc-pulse { stroke: rgba(217, 4, 41, 0.9); stroke-width: 1; opacity: 0; }
.tc.locked .tc-ring { stroke: rgba(255, 77, 106, 0.85); }
.tc.locked .tc-arc { stroke: rgba(217, 4, 41, 0.75); }
body.tech-cursor .scene, body.tech-cursor .scene.dragging, body.tech-cursor .labels button, body.tech-cursor .labels button * { cursor: none !important; }

/* ---------------- contact menu ---------------- */""")
    s = s.replace('@@MOBILE@@', '' if PROD else '@media (max-width: 760px) { .fxp { width: calc(100vw - 24px); bottom: 84px; } #fxBtn + .csep, .controls #fullBtn { display: none; } .cbtn.fxbtn { padding: 0 9px; color: #FF4D6A; } .cbtn.fxbtn .fx-dot { display: none; } .dock > .filter-wrap { min-width: 0; } }')
    return s


for p in [ROOT / 'index.html', ROOT / 'en' / 'index.html', ROOT / 'pt' / 'index.html']:
    s = p.read_text(encoding='utf8')
    if 'ТЕСТОВА ВЕРСІЯ ЕФЕКТІВ' in s:
        print('already patched', p); continue
    out = apply(s)
    p.write_text(out, encoding='utf8')
    print('patched', p, len(s), '->', len(out))
