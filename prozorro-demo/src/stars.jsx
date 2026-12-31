// Граф як зоряне небо (WebGL1 без бібліотек). Вузли світяться як зорі: замовники кулясті, постачальники з чотирма
// променями; спільноти як скупчення з туманностями; ребра як тонкі світлові нитки; позаду глибоке небо з далекими
// зорями. Камера перспективна: у спокої граф лежить точно як двовимірна укладка, а під час руху шари зір на різній
// глибині зсуваються один відносно одного. Глибина задана лише для об'ємності й не несе даних.
// «Проліт між зірками» облітає головні скупчення з нахиленою камерою і слідами руху; вибір вузла чи спільноти
// плавно підводить до неї камеру. Взаємодія та сама, що в graph.jsx (перетягування, Ctrl або ⌘ з колесом, подвійний
// клік, два пальці, кнопки). Якщо WebGL немає або контекст втрачено, працює звичайний граф на canvas (graph.jsx).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useWidth } from '../../forecast-demo/src/charts.jsx';
import { Icon } from '../../dashboard/src/icons.jsx';
import { Graph } from './graph.jsx';
import { RUBY } from './common.jsx';

const D0 = 3;               // висота камери в огляді, в одиницях укладки
const NEAR = 0.05;          // ближче за це зорі зникають (камера пролітає крізь них)
const ZMIN = 0.45, ZMAX = 7.5;
const PAD = 18;
const QMAX = 16000;         // найбільше чотирикутників в одному буфері (індекси Uint16)
const SEL_RGB = [1.0, 0.16, 0.3];            // рубіновий для обраного (яскравіший відтінок #D90429 для світіння)
const HI_RGB = [1.0, 0.69, 0.13];            // бурштиновий для пар із сигналом
const EDGE_RGB = [0.49, 0.54, 0.65];         // зв'язки між спільнотами

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const hexRgb = h => (h && h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) : [0.6, 0.65, 0.75]);
const mixRgb = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function hash(i, s) {
  let x = Math.imul(i + 1, 374761393) ^ Math.imul(s + 7, 668265263);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
const zOfCm = k => (k < 0 ? 0 : (hash(k, 77) - 0.5) * 0.5);
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const quant = (a, f) => a[Math.max(0, Math.min(a.length - 1, Math.round(f * (a.length - 1))))] ?? 0;

// камера: позиція (x, y, z), поворот yaw навколо вертикалі і нахил pitch від погляду строго вниз
function basis(c) {
  const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
  return { R: [cy, sy, 0], U: [sy * cp, -cy * cp, sp], F: [sy * sp, -cy * sp, -cp] };
}
function lerpPose(a, b, e) {
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, z: a.z * Math.pow(b.z / a.z, e), yaw: a.yaw + angDiff(a.yaw, b.yaw) * e, pitch: a.pitch + (b.pitch - a.pitch) * e };
}
// швидкість у прольоті: розгін, рівний рух, гальмування
function warp(t, a = 0.1) {
  const v = 1 / (1 - a);
  if (t < a) return (v * t * t) / (2 * a);
  if (t > 1 - a) return 1 - (v * (1 - t) * (1 - t)) / (2 * a);
  return v * (t - a / 2);
}
// кубічний сплайн Ерміта за вузлами з різною тривалістю відрізків: швидкість на стиках не стрибає
function hermitePath(C, dur) {
  const tot = dur.reduce((a, b) => a + b, 0) || 1, D = dur.map(d => d / tot), cum = [0];
  D.forEach(d => cum.push(cum[cum.length - 1] + d));
  const last = C.length - 1;
  const M = C.map((p, i) => {
    if (i === 0) return [0, 1, 2].map(k => (C[1][k] - C[0][k]) / D[0]);
    if (i === last) return [0, 1, 2].map(k => (C[i][k] - C[i - 1][k]) / D[i - 1]);
    const a = D[i - 1], b = D[i];
    return [0, 1, 2].map(k => (((C[i + 1][k] - C[i][k]) / b) * a + ((C[i][k] - C[i - 1][k]) / a) * b) / (a + b));
  });
  return s => {
    s = clamp(s, 0, 1);
    let i = 0;
    while (i < D.length - 1 && cum[i + 1] < s) i++;
    const h = D[i], t = clamp((s - cum[i]) / Math.max(1e-6, h), 0, 1), t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    return { p: [0, 1, 2].map(k => h00 * C[i][k] + h10 * h * M[i][k] + h01 * C[i + 1][k] + h11 * h * M[i + 1][k]), u: i + t };
  };
}

// ---------- шейдери ----------
const N3 = NEAR.toFixed(3);
const STAR_VS = `
precision highp float;
attribute vec3 aPos;
attribute float aSize;
attribute vec4 aCol;
attribute float aShape;
attribute float aPhase;
uniform vec3 uP, uR, uU, uF, uP0, uR0, uU0, uF0;
uniform vec2 uHalf, uFog;
uniform float uFocal, uDpr, uTime, uTw, uKind, uSpeed, uMaxPt, uVelK;
varying vec3 vCol;
varying float vA, vShape, vStretch, vRel, vGlow;
varying vec2 vDir;
void main() {
  vec3 v = aPos - uP;
  float z = dot(v, uF);
  vA = 0.0; vCol = vec3(0.0); vShape = 0.0; vStretch = 1.0; vRel = 1.0; vDir = vec2(1.0, 0.0); vGlow = 1.0;
  if (z < ${N3} || aCol.a <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
  vec2 s = vec2(dot(v, uR), dot(v, uU)) * (uFocal / z);
  vec3 w = aPos - uP0;
  float z0 = max(dot(w, uF0), ${N3});
  vec2 s0 = vec2(dot(w, uR0), dot(w, uU0)) * (uFocal / z0);
  vec2 vel = (s - s0) * uVelK;
  float vl = length(vel);
  float r = max(aSize * pow(${D0.toFixed(1)} / z, 0.6), 0.3) * uDpr;
  float hs = max(r * 4.5, 2.5 * uDpr);
  float L = clamp(vl - 1.5, 0.0, 140.0) * uDpr;
  float full = min(2.0 * hs + L, uMaxPt);
  float body = min(2.0 * hs, full);
  vStretch = full / body;
  vRel = r / (0.5 * body);
  if (vl > 0.001) vDir = vel / vl;
  vShape = aShape;
  vGlow = uKind < 0.5 ? clamp((r / uDpr - 0.7) / 3.2, 0.12, 1.0) : 1.0;
  float a = aCol.a;
  if (uKind < 0.5) a *= 1.0 - smoothstep(uFog.x, uFog.y, z);
  if (uKind > 1.5) a *= clamp(uSpeed * 1.8, 0.0, 1.0);
  a *= smoothstep(${N3}, ${(NEAR + 0.2).toFixed(3)}, z);
  if (uKind < 0.5) a *= pow(clamp(z / ${D0.toFixed(1)}, 0.05, 1.0), 0.3);
  a *= 1.0 + uTw * 0.2 * sin(uTime * (0.9 + aPhase) + aPhase * 40.0);
  vA = a;
  vCol = aCol.rgb;
  vec2 c = s - vDir * (L / uDpr) * 0.5;
  gl_PointSize = full;
  gl_Position = vec4(c / uHalf, 0.0, 1.0);
}`;
const STAR_FS = `
precision mediump float;
varying vec3 vCol;
varying float vA, vShape, vStretch, vRel, vGlow;
varying vec2 vDir;
void main() {
  if (vA <= 0.003) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  p.y = -p.y;
  vec2 q = vec2(dot(p, vDir), dot(p, vec2(-vDir.y, vDir.x)));
  float rad = 1.0 / vStretch;
  float ax = max(abs(q.x) - (1.0 - rad), 0.0);
  vec2 c = vec2(ax, q.y) / rad;
  float d = length(c);
  if (d > 1.0) discard;
  float u = d / vRel;
  float core = (1.0 - smoothstep(0.45, 1.05, u)) * (1.0 + 2.2 * vGlow * vGlow);
  float glow = exp(-u * u * 0.32) * 0.36 * vGlow;
  float halo = exp(-u * 0.85) * 0.13 * vGlow;
  float sp = 0.0;
  if (vShape > 0.5) {
    vec2 cu = abs(c) / vRel;
    sp = (exp(-cu.y * 2.4 - cu.x * 0.42) + exp(-cu.x * 2.4 - cu.y * 0.42)) * 0.6 * (0.35 + 0.65 * vGlow) / vStretch;
  }
  float edge = 1.0 - smoothstep(0.75, 1.0, d);
  float a = (core + glow + halo + sp) * edge * vA / sqrt(vStretch);
  vec3 col = mix(vCol, vec3(1.0), clamp(core * 0.7 + sp * 0.25, 0.0, 0.9));
  gl_FragColor = vec4(col * a, a);
}`;
const EDGE_VS = `
precision highp float;
attribute vec3 aA;
attribute vec3 aB;
attribute vec2 aQ;
attribute vec4 aCol;
attribute float aW;
uniform vec3 uP, uR, uU, uF;
uniform vec2 uHalf, uFog;
uniform float uFocal, uDpr, uFade, uWmax;
varying vec4 vCol;
varying float vSide, vHw, vAA;
void main() {
  vec3 A = aA, B = aB;
  float dA = dot(A - uP, uF), dB = dot(B - uP, uF);
  float n = ${(NEAR + 0.01).toFixed(3)};
  vCol = vec4(0.0); vSide = 0.0; vHw = 1.0; vAA = 1.0 / uDpr;
  if (dA < n && dB < n) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (dA < n) { A = A + (B - A) * ((n - dA) / (dB - dA)); dA = n; }
  else if (dB < n) { B = B + (A - B) * ((n - dB) / (dA - dB)); dB = n; }
  vec2 sA = vec2(dot(A - uP, uR), dot(A - uP, uU)) * (uFocal / dA);
  vec2 sB = vec2(dot(B - uP, uR), dot(B - uP, uU)) * (uFocal / dB);
  vec2 dir = sB - sA;
  float len = length(dir);
  vec2 nrm = len > 0.0001 ? vec2(-dir.y, dir.x) / len : vec2(0.0, 1.0);
  float z = mix(dA, dB, aQ.x);
  float wpx = aW * clamp(pow(${D0.toFixed(1)} / z, 0.5), 0.45, uWmax);
  float hw = max(wpx, 1.0) * 0.5;
  float aa = 0.7 / uDpr;
  vec2 s = mix(sA, sB, aQ.x) + nrm * aQ.y * (hw + aa);
  vSide = aQ.y * (hw + aa);
  vHw = hw;
  float a = aCol.a * uFade * min(1.0, wpx);
  a *= 1.0 - smoothstep(uFog.x, uFog.y, z);
  a *= smoothstep(n, n + 0.25, z);
  vCol = vec4(aCol.rgb, a);
  gl_Position = vec4(s / uHalf, 0.0, 1.0);
}`;
const EDGE_FS = `
precision mediump float;
varying vec4 vCol;
varying float vSide, vHw, vAA;
void main() {
  float a = vCol.a * (1.0 - smoothstep(vHw - 0.5 * vAA, vHw + 0.7 * vAA, abs(vSide)));
  if (a <= 0.002) discard;
  gl_FragColor = vec4(vCol.rgb * a, a);
}`;
const NEB_VS = `
precision highp float;
attribute vec3 aC;
attribute vec2 aQ;
attribute float aRad;
attribute vec4 aCol;
attribute float aSeed;
uniform vec3 uP, uR, uU, uF;
uniform vec2 uHalf, uFog;
uniform float uFocal;
varying vec2 vQ;
varying vec4 vCol;
varying float vSeed;
void main() {
  float zc = dot(aC - uP, uF);
  float a = aCol.a * smoothstep(aRad * 0.5, aRad * 2.0, zc) * (1.0 - smoothstep(uFog.x, uFog.y, zc));
  vQ = aQ; vSeed = aSeed; vCol = vec4(0.0);
  if (zc < ${N3} || a <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 w = aC + (uR * aQ.x + uU * aQ.y) * aRad;
  vec3 v = w - uP;
  vec2 s = vec2(dot(v, uR), dot(v, uU)) * (uFocal / zc);
  vCol = vec4(aCol.rgb, a);
  gl_Position = vec4(s / uHalf, 0.0, 1.0);
}`;
const NEB_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vQ;
varying vec4 vCol;
varying float vSeed;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float r2 = dot(vQ, vQ);
  if (r2 > 1.0 || vCol.a <= 0.0) discard;
  vec2 o = vec2(vSeed * 13.7, vSeed * 7.3);
  float n = vn(vQ * 2.3 + o) * 0.62 + vn(vQ * 5.2 - o) * 0.38;
  float g = exp(-r2 * 3.4) * (1.0 - smoothstep(0.7, 1.0, r2));
  float a = vCol.a * g * (0.45 + 1.1 * n * n);
  gl_FragColor = vec4(vCol.rgb * a, a);
}`;
const BG_VS = `
attribute vec2 aP;
varying vec2 vP;
void main() { vP = aP; gl_Position = vec4(aP, 0.0, 1.0); }`;
const BG_FS = `
precision mediump float;
varying vec2 vP;
uniform vec2 uAsp;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = vP * uAsp;
  float r = length(p);
  vec3 c = mix(vec3(0.030, 0.042, 0.078), vec3(0.006, 0.009, 0.018), smoothstep(0.0, 1.25, r));
  vec2 q = p - vec2(0.55, -0.32);
  c += vec3(0.022, 0.010, 0.040) * exp(-dot(q, q) * 2.2);
  vec2 q2 = p - vec2(-0.6, 0.4);
  c += vec3(0.006, 0.020, 0.030) * exp(-dot(q2, q2) * 2.6);
  c += (h(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

// Світло зір і ниток збирається в буфер з плаваючою комою (half float), а тут стискається: густі ядра скупчень лишаються
// кольоровими й не вигорають у біле, тож найбільші зорі з білим ядром видно окремо. Якщо такого буфера немає, малюємо як раніше.
const TONE_FS = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uRes;
void main() {
  vec3 c = texture2D(uTex, gl_FragCoord.xy / uRes).rgb;
  float L = max(max(c.r, c.g), c.b);
  vec3 h = c / max(L, 0.0001);
  float m = 1.0 - exp(-L * 2.0);
  float white = smoothstep(1.6, 6.0, L) * 0.7;
  gl_FragColor = vec4(mix(h * m, vec3(m), white), 1.0);
}`;

function program(gl, vs, fs) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(e || 'shader'); }
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  const U = {}, A = {};
  const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < nu; i++) { const u = gl.getActiveUniform(p, i); U[u.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, u.name); }
  const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
  for (let i = 0; i < na; i++) { const a = gl.getActiveAttrib(p, i); A[a.name] = gl.getAttribLocation(p, a.name); }
  return { p, U, A };
}
const LAYOUT = {
  star: [40, [['aPos', 3, 0], ['aSize', 1, 12], ['aCol', 4, 16], ['aShape', 1, 32], ['aPhase', 1, 36]]],
  edge: [52, [['aA', 3, 0], ['aB', 3, 12], ['aQ', 2, 24], ['aCol', 4, 32], ['aW', 1, 48]]],
  neb: [44, [['aC', 3, 0], ['aQ', 2, 12], ['aRad', 1, 20], ['aCol', 4, 24], ['aSeed', 1, 40]]],
};
// чотирикутник ребра: 4 вершини по 13 чисел (кінці A і B, позиція в чотирикутнику, колір, ширина)
function putEdge(out, q, W3, i, j, col, a, w) {
  const QV = [[0, -1], [0, 1], [1, 1], [1, -1]];
  for (let k = 0; k < 4; k++) {
    const o = (q * 4 + k) * 13;
    out[o] = W3.X[i]; out[o + 1] = W3.Y[i]; out[o + 2] = W3.Z[i];
    out[o + 3] = W3.X[j]; out[o + 4] = W3.Y[j]; out[o + 5] = W3.Z[j];
    out[o + 6] = QV[k][0]; out[o + 7] = QV[k][1];
    out[o + 8] = col[0]; out[o + 9] = col[1]; out[o + 10] = col[2]; out[o + 11] = a; out[o + 12] = w;
  }
}

export function StarGraph(props) {
  const [fallback, setFallback] = useState(() => typeof window === 'undefined' || !window.WebGLRenderingContext);
  if (fallback) return <Graph {...props} clusters={props.clusterNums === false ? null : props.clusters} />;
  return <Stars {...props} onFail={() => setFallback(true)} />;
}

function Stars(props) {
  const { nodes, edges, nodeV, sizeV = null, colorKey, selected = -1, selEdges = null, hiEdges = null, dimOthers = false, height = 560,
    labelTop = 8, labelIds = null, labelOf, ariaLabel, T, focusSet = null, clusters = null, tourIds = null, maxEdges = 7000, onFail } = props;
  const wrap = useRef(null), cv = useRef(null), ov = useRef(null);
  const W = useWidth(wrap, 760), H = height;
  const P = useRef(props);
  P.current = props;
  const S = useRef(null);
  if (!S.current) S.current = { alive: true, visible: false, dirty: true, speed: 0, hover: -1, tw: null, tour: null, intro: false, cam: null, prev: null, W, H, dpr: 1 };
  const [touring, setTouring] = useState(false);
  const [cap, setCap] = useState(null);

  // межі укладки за 1-м і 99-м перцентилями (як у graph.jsx): огляд показує саме їх
  const ext = useMemo(() => {
    const xs = nodes.map(n => n.x).sort((a, b) => a - b), ys = nodes.map(n => n.y).sort((a, b) => a - b);
    const x0 = quant(xs, 0.01), x1 = quant(xs, 0.99), y0 = quant(ys, 0.01), y1 = quant(ys, 0.99);
    return { mx: (x0 + x1) / 2, my: (y0 + y1) / 2, w: Math.max(0.2, x1 - x0), h: Math.max(0.2, y1 - y0) };
  }, [nodes]);
  // тривимірні позиції: спільнота на своїй глибині, вузли в «товщі» скупчення; x і y стиснуті до центру огляду так,
  // щоб з камери огляду кожен вузол лежав точно на своєму місці укладки
  const world = useMemo(() => {
    const n = nodes.length, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
    const acc = new Map();
    for (const nd of nodes) { let a = acc.get(nd.cm); if (!a) { a = { sx: 0, sy: 0, n: 0, r2: 0 }; acc.set(nd.cm, a); } a.sx += nd.x; a.sy += nd.y; a.n++; }
    for (const a of acc.values()) { a.cx = a.sx / a.n; a.cy = a.sy / a.n; }
    for (const nd of nodes) { const a = acc.get(nd.cm); a.r2 += (nd.x - a.cx) ** 2 + (nd.y - a.cy) ** 2; }
    for (const [k, a] of acc) { a.r = Math.sqrt(a.r2 / a.n) + 0.02; a.z = zOfCm(k); }
    nodes.forEach((nd, i) => {
      const a = acc.get(nd.cm);
      const dist = Math.hypot(nd.x - a.cx, nd.y - a.cy);
      const th = 0.55 * a.r * Math.sqrt(Math.max(0.08, 1 - (dist / (2.4 * a.r)) ** 2));
      const g = (hash(i, 1) + hash(i, 2) + hash(i, 3) - 1.5) * 0.9;
      const z = clamp(a.z + g * th, -0.55, 0.55), f = (D0 - z) / D0;
      X[i] = ext.mx + (nd.x - ext.mx) * f; Y[i] = ext.my + (nd.y - ext.my) * f; Z[i] = z;
    });
    return { X, Y, Z, acc };
  }, [nodes, ext]);
  const fit = useMemo(() => {
    const s = Math.min((W - 2 * PAD) / (ext.w * 1.16), (H - 2 * PAD) / (ext.h * 1.16));
    return { F: s * D0, cam0: { x: ext.mx, y: ext.my, z: D0, yaw: 0, pitch: 0 } };
  }, [W, H, ext]);
  // розмір зорі за sizeV (кількість зв'язків за фільтром), якщо його передано, інакше за nodeV
  const sv = sizeV || nodeV;
  const maxS = useMemo(() => { let m = 0; if (sv) for (let i = 0; i < sv.length; i++) if ((!nodeV || nodeV[i] > 0) && sv[i] > m) m = sv[i]; return m || 1; }, [sv, nodeV]);
  const maxDeg0 = useMemo(() => { let m = 1; for (const n of nodes) if ((n.deg || 0) > m) m = n.deg; return m; }, [nodes]);
  const maxE = useMemo(() => { let m = 0; for (const e of edges) if (e[2] > m) m = e[2]; return m || 1; }, [edges]);
  const shown = useMemo(() => (edges.length <= maxEdges ? edges : edges.slice().sort((a, b) => b[2] - a[2]).slice(0, maxEdges)), [edges, maxEdges]);
  const labelled = useMemo(() => {
    if (!labelOf || !sv) return [];
    const top = Array.from(sv.keys()).filter(i => (!nodeV || nodeV[i] > 0) && sv[i] > 0).sort((a, b) => sv[b] - sv[a]).slice(0, labelTop);
    return [...(labelIds || []), ...top];
  }, [sv, nodeV, labelTop, labelIds, !!labelOf]);

  const st = S.current;
  st.ext = ext; st.world = world; st.F = fit.F; st.cam0 = fit.cam0; st.labelled = labelled;

  // ---------- камера: огляд, вписати вузли, перельоти ----------
  const fitIds = ids => {
    const nd = P.current.nodes;
    const xs = ids.map(i => nd[i].x).sort((a, b) => a - b), ys = ids.map(i => nd[i].y).sort((a, b) => a - b);
    const lo = ids.length > 12 ? 0.08 : 0, hi = 1 - lo;
    const x0 = quant(xs, lo), x1 = quant(xs, hi), y0 = quant(ys, lo), y1 = quant(ys, hi);
    const bw = Math.max(0.12, x1 - x0), bh = Math.max(0.12, y1 - y0);
    const z = clamp(Math.max((bw * st.F * 1.3) / (st.W - 2 * PAD), (bh * st.F * 1.3) / (st.H - 2 * PAD)), 0.8, D0 * 1.05);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, yaw: 0, pitch: 0 };
  };
  const targetPose = () => {
    const pr = P.current, sel = pr.selected ?? -1;
    if (sel >= 0 && pr.nodes[sel]) {
      const s = new Set([sel]);
      for (const e of pr.edges) { if (e[0] === sel) s.add(e[1]); else if (e[1] === sel) s.add(e[0]); }
      return fitIds([...s]);
    }
    if (pr.focusSet && pr.focusSet.size) return fitIds([...pr.focusSet]);
    return { ...st.cam0 };
  };
  const flyTo = (to, dur = 900, o = {}) => {
    const from = { ...st.cam };
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const arc = o.arc ?? clamp((dist / Math.max(from.z, to.z)) * 0.5, 0, 1);
    st.tw = { from, to, t0: performance.now(), dur: reducedMotion() ? 1 : dur, arc, locked: !!o.locked, ease: o.ease || ease };
    P.current.onHover && P.current.onHover(-1);
  };
  const finishLocked = () => { if (st.tw && st.tw.locked) { st.cam = { ...st.tw.to }; st.tw = null; st.dirty = true; } };

  // ---------- проліт ----------
  // Три режими: уздовж зв'язків обраного вузла (він сам і до 6 найсильніших партнерів), найбільшими вузлами (tourIds,
  // наприклад фільтр «найбільші»), між скупченнями (clusters). Після прольоту камера повертається туди, звідки видно вибір.
  const planOf = pr => {
    const sel = pr.selected ?? -1;
    if (sel >= 0 && pr.nodes[sel]) {
      const w = new Map();
      for (const e of pr.edges) { if (e[0] === sel) w.set(e[1], (w.get(e[1]) || 0) + e[2]); else if (e[1] === sel) w.set(e[0], (w.get(e[0]) || 0) + e[2]); }
      if (w.size) return { kind: 'node', hub: sel, partners: [...w.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5) };
    }
    const ids = (pr.tourIds || []).filter(i => pr.nodes[i]);
    if (ids.length >= 2) return { kind: 'ids', ids: ids.slice(0, 6) };
    const cl = (pr.clusters || []).filter(c => c.name && c.cm >= 0).slice(0, 5);
    if (cl.length >= 2) return { kind: 'cl', cl };
    return null;
  };
  const planKind = useMemo(() => { const p = planOf(props); return p ? p.kind : null; }, [selected, edges, tourIds, clusters, nodes]);
  const endTour = () => { st.tour = null; setTouring(false); setCap(null); };
  const stopTour = (ret = true) => {
    if (!st.tour) return;
    const home = { ...(st.tour.home || st.cam0) };
    endTour();
    if (ret) flyTo(home, 1500, { arc: 0, locked: true });
    else { st.tw = null; st.cam = home; }
    st.dirty = true;
  };
  const startTour = () => {
    const pr = P.current, plan = planOf(pr);
    if (!plan || !st.cam) return;
    finishLocked(); st.tw = null;
    pr.onHover && pr.onHover(-1);
    const tr = buildTour(plan);
    if (!tr) return;
    st.tour = tr;
    setTouring(true);
    st.dirty = true;
  };
  function buildTour(plan) {
    const pr = P.current, W3 = st.world, { mx, my } = st.ext;
    const capOf = (i, hub, w) => (pr.nodeCaption ? pr.nodeCaption(i, hub, w) : null);
    const nodeStop = (i, cap, color) => ({ i, wx: W3.X[i], wy: W3.Y[i], wz: W3.Z[i], r: 0.05, cap, color });
    const nearestFirst = (start, pts, minGap = 0) => {
      const out = [], rest = pts.slice();
      let cur = start;
      while (rest.length) {
        let bi = 0, bd = Infinity;
        rest.forEach((p, i) => { const d = (p.wx - cur.wx) ** 2 + (p.wy - cur.wy) ** 2; if (d < bd) { bd = d; bi = i; } });
        const p = rest.splice(bi, 1)[0];
        if (Math.sqrt(bd) < minGap && out.length) continue;   // майже в тій самій точці, що й попередня зупинка
        out.push(p); cur = p;
      }
      return out;
    };
    let order, home;
    if (plan.kind === 'node') {
      // обраний вузол, потім партнери найкоротшим шляхом від нього; наприкінці камера показує всі зв'язки вибору
      home = targetPose();
      const hub = nodeStop(plan.hub, capOf(plan.hub, -1, 0), '#FF2A4D');
      const parts = plan.partners.map(([i, w]) => nodeStop(i, capOf(i, plan.hub, w), pr.colorOf(pr.nodes[i])));
      order = [hub, ...nearestFirst(hub, parts, 0.006).filter(p => Math.hypot(p.wx - hub.wx, p.wy - hub.wy) >= 0.006)];
    } else {
      home = { ...st.cam0 };
      const pts = plan.kind === 'ids'
        ? plan.ids.map(i => nodeStop(i, capOf(i, -1, 0), pr.colorOf(pr.nodes[i])))
        : plan.cl.map(c => {
          const z = zOfCm(c.cm), f = (D0 - z) / D0, a = W3.acc.get(c.cm);
          return { ...c, wx: mx + (c.x - mx) * f, wy: my + (c.y - my) * f, wz: z, r: a ? a.r : 0.25 };
        });
      // найближчий сусід від центру графа, а потім навпаки: проліт починається з краю і закінчується в центрі, тож після
      // останньої зупинки попереду інші, і камера, піднімаючись, показує весь граф, а не порожнечу
      order = nearestFirst({ wx: st.cam0.x, wy: st.cam0.y }, pts, plan.kind === 'ids' ? 0.006 : 0).reverse();
    }
    if (order.length < 2) return null;
    const rm = reducedMotion();
    const t0 = performance.now();
    if (rm) {
      const poses = order.map(p => {
        if (p.i != null) return { x: pr.nodes[p.i].x, y: pr.nodes[p.i].y, z: 1.1, yaw: 0, pitch: 0 };
        const ids = []; pr.nodes.forEach((n, i) => { if (n.cm === p.cm) ids.push(i); });
        return ids.length ? fitIds(ids) : { ...st.cam0 };
      });
      return { rm, t0, order, poses, home };
    }
    if (plan.kind !== 'cl') {
      const fl = starFlight(order, home, plan.kind === 'node');
      return { rm, t0, order, from: { ...st.cam }, ...fl, ti: 2.6, tc: 2.6 * order.length + 1.2, to: 3.0, home, hubI: plan.kind === 'node' ? plan.hub : null };
    }
    const dir = (a, b) => { const dx = b.wx - a.wx, dy = b.wy - a.wy, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l, l]; };
    const K = order.length, C = [], legs = [];
    const d0 = dir(order[0], order[1]), back = plan.kind === 'cl' ? 1.0 : 0.8;
    C.push([order[0].wx - d0[0] * back, order[0].wy - d0[1] * back, order[0].wz + 0.72]);
    for (let k = 0; k < K; k++) {
      const p = order[k];
      C.push([p.wx, p.wy, p.wz + 0.22 + 0.35 * p.r]);
      if (k < K - 1) {
        const q = order[k + 1], [dx, dy, l] = dir(p, q), side = (k % 2 ? 1 : -1) * 0.18 * l;
        legs.push(l);
        C.push([(p.wx + q.wx) / 2 - dy * side, (p.wy + q.wy) / 2 + dx * side, (p.wz + q.wz) / 2 + Math.min(0.55 + 0.15 * l, 0.22 + 0.8 * l)]);
      }
    }
    const dl = dir(order[K - 2], order[K - 1]);
    // після останнього (центрального) скупчення камера круто набирає висоту й поступово дивиться вниз: видно весь граф
    C.push([order[K - 1].wx + dl[0] * 0.2, order[K - 1].wy + dl[1] * 0.2, order[K - 1].wz + 1.6]);
    const posAt = hermitePath(C, C.slice(1).map((c, i) => Math.max(0.05, Math.hypot(c[0] - C[i][0], c[1] - C[i][1], c[2] - C[i][2])) ** 0.7));
    // камера дивиться на площину скупчень на 0,8 одиниці попереду на шляху: наступне скупчення весь час у кадрі
    const NS = 720, tab = [], dist = [0];
    for (let i = 0; i <= NS; i++) tab.push(posAt(i / NS).p);
    for (let i = 1; i <= NS; i++) dist.push(dist[i - 1] + Math.hypot(tab[i][0] - tab[i - 1][0], tab[i][1] - tab[i - 1][1]));
    const endDir = (() => { const a = tab[NS], b = tab[NS - 8], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / l, (a[1] - b[1]) / l]; })();
    const LOOK = 0.8, cx0 = home.x, cy0 = home.y, uLast = 2 * K - 1;
    const poseAt = s => {
      const { p, u } = posAt(s);
      const f = clamp(s, 0, 1) * NS, i0 = Math.min(NS - 1, Math.floor(f));
      const d0 = dist[i0] + (dist[i0 + 1] - dist[i0]) * (f - i0) + LOOK;
      let L;
      if (d0 >= dist[NS]) { const k = d0 - dist[NS]; L = [tab[NS][0] + endDir[0] * k, tab[NS][1] + endDir[1] * k]; }
      else {
        let lo = 0, hi = NS;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (dist[m] < d0) lo = m; else hi = m; }
        const t = (d0 - dist[lo]) / Math.max(1e-9, dist[hi] - dist[lo]);
        L = [tab[lo][0] + (tab[hi][0] - tab[lo][0]) * t, tab[lo][1] + (tab[hi][1] - tab[lo][1]) * t];
      }
      // скупчення k стоїть у вузлі шляху 1 + 2k; між скупченнями погляд частково переходить на наступне
      const nk = clamp(Math.floor((u - 1) / 2) + 1, 0, K - 1);
      const uPrev = nk === 0 ? 0 : 2 * nk - 1, uNext = 2 * nk + 1;
      const w = u > uNext ? 0 : 0.8 * smooth((u - uPrev) / 0.8) * (1 - smooth((u - uNext + 0.6) / 0.6));
      const tx = L[0] + (order[nk].wx - L[0]) * w, ty = L[1] + (order[nk].wy - L[1]) * w;
      const dx = tx - p[0], dy = ty - p[1];
      let hor = Math.hypot(dx, dy), pmin = 0.5;
      // підйом після останнього скупчення: курс той самий, а погляд поступово опускається до центру графа
      const e = smooth(u - uLast);
      if (e > 0) {
        const ahead = Math.max(0.02, ((cx0 - p[0]) * dx + (cy0 - p[1]) * dy) / (hor || 1));
        hor += (ahead - hor) * e;
        pmin = 0.5 * (1 - e);
      }
      return { x: p[0], y: p[1], z: p[2], yaw: Math.atan2(dx, -dy), pitch: clamp(Math.atan2(hor, Math.max(0.05, p[2] + 0.05)), pmin, 1.2), lx: tx, ly: ty };
    };
    const from = { ...st.cam };
    // скупчення далеко одне від одного: рівні відрізки по 3,3 с; вузли бувають поруч: час за довжиною перельоту
    return { rm, t0, order, from, posAt, poseAt, ti: 2.6, tc: 3.3 * K + 1.2, to: 3.0, home };
  }
  // Проліт до окремих зірок: камера на кожній зупинці стоїть трохи позаду й вище зорі й дивиться просто на неї. Для вибору
  // «позаду» означає на зв'язку від обраного вузла до партнера (камера летить уздовж зв'язків), для найбільших вузлів на
  // шляху від попередньої зупинки. Між зупинками погляд плавно переходить на наступну зорю, наприкінці камера піднімається.
  function starFlight(order, home, radial) {
    const K = order.length, hub = order[0], BACK = 0.32, UP = 0.22;
    const unit = (dx, dy) => { const l = Math.hypot(dx, dy); return l > 1e-6 ? [dx / l, dy / l] : null; };
    const first = unit(order[1].wx - hub.wx, order[1].wy - hub.wy) || [0, -1];
    const dirs = order.map((p, k) => {
      if (k === 0) return first;
      const q = radial ? hub : order[k - 1];
      return unit(p.wx - q.wx, p.wy - q.wy) || unit(p.wx - order[k - 1].wx, p.wy - order[k - 1].wy) || first;
    });
    const V = order.map((p, k) => [p.wx - dirs[k][0] * BACK, p.wy - dirs[k][1] * BACK, p.wz + UP]);
    const C = [[V[0][0] - first[0] * 0.55, V[0][1] - first[1] * 0.55, V[0][2] + 0.5], ...V, [V[K - 1][0], V[K - 1][1], V[K - 1][2] + 1.3]];
    const posAt = hermitePath(C, C.slice(1).map((c, i) => 0.6 + Math.max(0.05, Math.hypot(c[0] - C[i][0], c[1] - C[i][1], c[2] - C[i][2])) ** 0.7));
    const tg = k => [order[k].wx, order[k].wy, order[k].wz];
    const look = (p, T) => { const dx = T[0] - p[0], dy = T[1] - p[1]; return { yaw: Math.atan2(dx, -dy), pitch: clamp(Math.atan2(Math.hypot(dx, dy), Math.max(0.02, p[2] - T[2])), 0, 1.25) }; };
    const yawEnd = look(V[K - 1], tg(K - 1)).yaw;
    const poseAt = s => {
      const { p, u } = posAt(s);
      let T;
      if (u <= 1) T = tg(0);
      else if (u >= K) T = tg(K - 1);
      else { const k = Math.floor(u) - 1, f = smooth((u - k - 1) / 0.7), a = tg(k), b = tg(k + 1); T = a.map((x, j) => x + (b[j] - x) * f); }
      let { yaw, pitch } = look(p, T);
      if (u > K) {
        // підйом: курс останнього перельоту, погляд опускається на центр вибору
        const e = smooth(u - K), H = [home.x, home.y, 0];
        yaw = yawEnd;
        const ahead = Math.max(0.02, (H[0] - p[0]) * Math.sin(yaw) - (H[1] - p[1]) * Math.cos(yaw));
        pitch = pitch + (clamp(Math.atan2(ahead, Math.max(0.05, p[2])), 0, 1.25) - pitch) * e;
      }
      return { x: p[0], y: p[1], z: p[2], yaw, pitch, lx: T[0], ly: T[1] };
    };
    const capAt = s => clamp(Math.floor(posAt(s).u - 0.5), 0, K - 1);
    return { posAt, poseAt, capAt };
  }
  const tourStep = now => {
    const tr = st.tour, t = (now - tr.t0) / 1000;
    const showCap = k => {
      if (tr.capK === k) return;
      tr.capK = k;
      const c = k >= 0 ? tr.order[k] : null;
      if (!c) { setCap(null); return; }
      const of = T.tourOf(k + 1, tr.order.length);
      setCap(c.cap ? { k: k + 1, kicker: `${c.cap.kicker} · ${of}`, name: c.cap.name, color: c.color }
        : { k: k + 1, kicker: `${P.current.clusterWord || ''} ${c.text} · ${of}`.trim(), name: c.name, color: c.color });
    };
    if (tr.rm) {
      const k = Math.floor(t / 2.8);
      if (k >= tr.order.length) { endTour(); st.cam = { ...tr.home }; return; }
      st.cam = tr.poses[k]; showCap(k); return;
    }
    if (t < tr.ti) { st.cam = lerpPose(tr.from, tr.poseAt(0), ease(t / tr.ti)); showCap(0); return; }
    if (t < tr.ti + tr.tc) {
      const sw = warp((t - tr.ti) / tr.tc), pose = tr.poseAt(sw);
      st.cam = pose;
      let k = Math.max(0, tr.capK ?? 0);
      if (tr.capAt) k = Math.max(k, tr.capAt(sw));
      else {
        // підпис того скупчення, на яке зараз дивиться камера: поточне або наступне за порядком прольоту
        const dd = c => (c.wx - pose.lx) ** 2 + (c.wy - pose.ly) ** 2;
        if (k < tr.order.length - 1 && dd(tr.order[k + 1]) < dd(tr.order[k])) k++;
      }
      showCap(k);
      return;
    }
    if (t < tr.ti + tr.tc + tr.to) { st.cam = lerpPose(tr.poseAt(1), tr.home, smooth((t - tr.ti - tr.tc) / tr.to)); showCap(-1); return; }
    endTour(); st.cam = { ...tr.home };
  };

  // ---------- WebGL: створення, цикл малювання ----------
  useEffect(() => {
    const c = cv.current;
    let gl = null;
    try {
      gl = c.getContext('webgl', { alpha: false, antialias: true, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('webgl');
      st.gl = gl;
      st.pStar = program(gl, STAR_VS, STAR_FS);
      st.pEdge = program(gl, EDGE_VS, EDGE_FS);
      st.pNeb = program(gl, NEB_VS, NEB_FS);
      st.pBg = program(gl, BG_VS, BG_FS);
      st.hdr = setupHdr(gl);
      st.buf = {};
      for (const k of ['star', 'edge', 'hi', 'neb', 'sky', 'dust', 'bg']) st.buf[k] = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, st.buf.bg);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const idx = new Uint16Array(QMAX * 6);
      for (let q = 0; q < QMAX; q++) { const b = q * 4, o = q * 6; idx[o] = b; idx[o + 1] = b + 1; idx[o + 2] = b + 2; idx[o + 3] = b; idx[o + 4] = b + 2; idx[o + 5] = b + 3; }
      st.ibuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, st.ibuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      const pr = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
      st.maxPt = Math.max(16, Math.min(512, pr ? pr[1] : 64));
      st.ctx = ov.current.getContext('2d');
      st.nStar = st.nEdge = st.nHi = st.nNeb = st.nSky = st.nDust = 0;
    } catch (e) {
      st.gl = null;
      if (typeof window !== 'undefined') window.__pzStars = String((e && e.message) || e);   // для діагностики, без консолі
      onFail && onFail();
      return undefined;
    }
    st.alive = true;
    st.twinkle = !reducedMotion();
    const onLost = e => { e.preventDefault(); st.alive = false; cancelAnimationFrame(st.raf); onFail && onFail(); };
    c.addEventListener('webglcontextlost', onLost);
    const loop = now => {
      st.raf = 0;
      if (!st.alive || !st.visible) return;
      st.raf = requestAnimationFrame(loop);
      if (typeof document !== 'undefined' && document.hidden) return;
      frame(now);
    };
    st.kick = () => { if (st.alive && st.visible && !st.raf) st.raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(es => {
      const en = es[es.length - 1], vis = en.isIntersecting;
      st.visible = vis;
      if (vis) {
        if (!st.intro && st.cam && en.intersectionRatio >= 0.3) startIntro();
        st.dirty = true; st.kick();
      } else if (st.tour) stopTour(false);
    }, { threshold: [0, 0.05, 0.3, 0.6] });
    io.observe(c);
    return () => {
      st.alive = false;
      cancelAnimationFrame(st.raf); st.raf = 0;
      io.disconnect();
      c.removeEventListener('webglcontextlost', onLost);
      if (st.gl) { const lose = st.gl.getExtension('WEBGL_lose_context'); st.gl = null; if (lose) lose.loseContext(); }
    };
  }, []);

  const farPose = to => ({ x: to.x, y: to.y, z: Math.min(ZMAX * 1.3, to.z * 2.6), yaw: -0.4, pitch: 0 });
  const startIntro = () => {
    st.intro = true;
    const to = targetPose();
    if (reducedMotion()) { st.cam = to; return; }
    st.cam = farPose(to);
    flyTo(to, 2000, { arc: 0, locked: true, ease: easeOut });
  };

  // розмір полотен
  useEffect(() => {
    const c = cv.current, o = ov.current;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    if (W * H * dpr * dpr > 5.2e6) dpr = Math.sqrt(5.2e6 / (W * H));
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    o.width = c.width; o.height = c.height;
    if (st.gl && st.hdr) sizeHdr(st.gl, st.hdr, c.width, c.height);
    st.W = W; st.H = H; st.dpr = dpr; st.cw = c.width; st.ch = c.height;
    if (!st.cam) st.cam = reducedMotion() ? targetPose() : farPose(targetPose());
    st.dirty = true;
    st.kick && st.kick();
  }, [W, H]);

  const upload = (buf, arr) => { const gl = st.gl; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW); };

  // зорі: розмір за сумою договорів (або кількістю пропозицій), колір за спільнотою чи типом, обраний рубіновий
  useEffect(() => {
    if (!st.gl) return;
    const n = nodes.length, a = new Float32Array(n * 10), pr = P.current;
    const { X, Y, Z } = world;
    for (let i = 0; i < n; i++) {
      const nd = nodes[i], v = nodeV ? nodeV[i] : 0, active = !nodeV || v > 0;
      // активні зорі за кількістю зв'язків за фільтром, решта точок за зв'язками в усьому графі, менші й тьмяні
      let size = active ? (sv ? 0.7 + 7.2 * Math.sqrt(Math.max(0, sv[i]) / maxS) : 1.2 + Math.min(4, Math.sqrt(nd.deg || 1) * 0.8))
        : 0.5 + 1.4 * Math.sqrt((nd.deg || 1) / maxDeg0);
      let col = mixRgb(hexRgb(pr.colorOf(nd)), [1, 1, 1], 0.08), al = active ? 0.95 : 0.22;
      if (!active) col = mixRgb(col, [0.55, 0.6, 0.7], 0.55);
      if (focusSet && !focusSet.has(i)) al *= 0.16;
      if (dimOthers && selected >= 0 && i !== selected) al *= 0.35;
      if (i === selected) { col = SEL_RGB; size = Math.max(size * 1.35, 3); al = 1; }
      const o = i * 10;
      a[o] = X[i]; a[o + 1] = Y[i]; a[o + 2] = Z[i]; a[o + 3] = size;
      a[o + 4] = col[0]; a[o + 5] = col[1]; a[o + 6] = col[2]; a[o + 7] = al;
      a[o + 8] = pr.shapeOf ? pr.shapeOf(nd) : 0; a[o + 9] = hash(i, 9);
    }
    upload(st.buf.star, a);
    st.starArr = a; st.nStar = n;
    st.PX = new Float32Array(n); st.PY = new Float32Array(n); st.PR = new Float32Array(n);
    st.dirty = true; st.kick && st.kick();
  }, [nodes, nodeV, sv, colorKey, focusSet, selected, dimOthers, world, maxS, maxDeg0]);

  // світлові нитки: найважчі зв'язки; усередині спільноти її кольору, між спільнотами сірі
  useEffect(() => { st.fadeT0 = performance.now(); }, [shown]);
  useEffect(() => {
    if (!st.gl) return;
    const pr = P.current, out = new Float32Array(Math.min(shown.length, QMAX) * 52);
    let q = 0;
    for (const e of shown) {
      if (q >= QMAX) break;
      if (selected >= 0 && (e[0] === selected || e[1] === selected)) continue;
      const A = nodes[e[0]], B = nodes[e[1]];
      if (!A || !B) continue;
      const w = Math.sqrt(e[2] / maxE);
      const col = A.cm === B.cm ? hexRgb(pr.colorOf(A)) : EDGE_RGB;
      let al = 0.05 + 0.28 * w;
      if (dimOthers && selected >= 0) al *= 0.25;
      if (focusSet && !(focusSet.has(e[0]) && focusSet.has(e[1]))) al *= 0.14;
      putEdge(out, q++, world, e[0], e[1], col, al, 0.35 + 2.0 * w);
    }
    upload(st.buf.edge, out.subarray(0, q * 52));
    st.nEdge = q; st.dirty = true; st.kick && st.kick();
  }, [shown, colorKey, focusSet, selected, dimOthers, world, maxE]);

  // виділені нитки поверх: пари з сигналом (бурштинові) і зв'язки обраного вузла (рубінові), кожна з м'яким сяйвом
  useEffect(() => {
    if (!st.gl) return;
    const L = [];
    if (hiEdges) for (const e of hiEdges) L.push([e[0], e[1], HI_RGB, 0.9, 1.6]);
    if (selected >= 0) for (const e of edges) if (e[0] === selected || e[1] === selected) { const w = Math.sqrt(e[2] / maxE); L.push([e[0], e[1], SEL_RGB, 0.45 + 0.5 * w, 0.9 + 2.2 * w]); }
    if (selEdges) for (const e of selEdges) L.push([e[0], e[1], SEL_RGB, 0.95, 2]);
    const m = Math.min(L.length, QMAX >> 1), out = new Float32Array(m * 2 * 52);
    let q = 0;
    for (let k = 0; k < m; k++) {
      const [i, j, c, a, w] = L[k];
      if (!nodes[i] || !nodes[j]) continue;
      putEdge(out, q++, world, i, j, c, a * 0.16, w * 2.6 + 2);
      putEdge(out, q++, world, i, j, c, a, w);
    }
    upload(st.buf.hi, out.subarray(0, q * 52));
    st.nHi = q; st.dirty = true; st.kick && st.kick();
  }, [edges, selected, selEdges, hiEdges, world, maxE]);

  // туманності: для кожної спільноти від 10 вузлів одна велика хмара в центрі і кілька менших у її товщі
  useEffect(() => {
    if (!st.gl) return;
    const pr = P.current, { X, Y, Z } = world, groups = new Map();
    nodes.forEach((nd, i) => { let g = groups.get(nd.cm); if (!g) { g = []; groups.set(nd.cm, g); } g.push(i); });
    const blobs = [];
    for (const [cm, idx] of groups) {
      if (cm < 0 || idx.length < 10) continue;
      let r = 0, g = 0, b = 0, sx = 0, sy = 0, sz = 0;
      for (const i of idx) { const c = hexRgb(pr.colorOf(nodes[i])); r += c[0]; g += c[1]; b += c[2]; sx += X[i]; sy += Y[i]; sz += Z[i]; }
      const n = idx.length, col = mixRgb([r / n, g / n, b / n], [0.55, 0.65, 1], 0.12);
      const cx = sx / n, cy = sy / n, cz = sz / n;
      let rr = 0; for (const i of idx) rr += (X[i] - cx) ** 2 + (Y[i] - cy) ** 2;
      rr = Math.sqrt(rr / n) + 0.03;
      const dim = focusSet ? (focusSet.has(idx[0]) ? 1 : 0.22) : 1, wt = Math.min(1, 0.35 + Math.sqrt(n) / 40);
      blobs.push([cx, cy, cz - 0.02, rr * 1.5 + 0.06, col, 0.075 * dim * wt, hash(cm, 5)]);
      const m = clamp(Math.round(Math.sqrt(n) / 3), 3, 10);
      const order = idx.slice().sort((p, q) => hash(p, 21) - hash(q, 21));
      for (let k = 0; k < m; k++) {
        const i = order[k];
        blobs.push([X[i], Y[i], Z[i], rr * (0.35 + 0.45 * hash(i, 23)) + 0.03, mixRgb(col, [1, 1, 1], 0.08 + 0.12 * hash(i, 24)), (0.045 + 0.045 * hash(i, 25)) * dim * wt, hash(i, 26)]);
      }
    }
    const QV = [[-1, -1], [-1, 1], [1, 1], [1, -1]], out = new Float32Array(blobs.length * 44);
    blobs.forEach(([x, y, z, rad, c, a, seed], q) => {
      for (let k = 0; k < 4; k++) {
        const o = (q * 4 + k) * 11;
        out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = QV[k][0]; out[o + 4] = QV[k][1]; out[o + 5] = rad;
        out[o + 6] = c[0]; out[o + 7] = c[1]; out[o + 8] = c[2]; out[o + 9] = a; out[o + 10] = seed;
      }
    });
    upload(st.buf.neb, out);
    st.nNeb = blobs.length; st.dirty = true; st.kick && st.kick();
  }, [nodes, colorKey, focusSet, world]);

  // далекі зорі позаду графа (паралакс) і пил, видимий лише в русі
  useEffect(() => {
    if (!st.gl) return;
    const nSky = W < 700 ? 1000 : 1700, nDust = 520, R = Math.max(ext.w, ext.h) * 0.75;
    const sky = new Float32Array(nSky * 10), dust = new Float32Array(nDust * 10);
    for (let i = 0; i < nSky; i++) {
      const z = -0.7 - 4.2 * hash(i, 103), f = ((D0 - z) / D0) * 1.6, o = i * 10, h4 = hash(i, 104), h6 = hash(i, 106);
      const col = h6 < 0.62 ? [0.78, 0.86, 1] : h6 < 0.86 ? [1, 0.9, 0.78] : [0.75, 0.8, 1];
      sky[o] = ext.mx + (hash(i, 101) - 0.5) * 2 * R * f; sky[o + 1] = ext.my + (hash(i, 102) - 0.5) * 2 * R * f; sky[o + 2] = z;
      sky[o + 3] = 0.45 + 1.1 * h4 ** 4;
      sky[o + 4] = col[0]; sky[o + 5] = col[1]; sky[o + 6] = col[2]; sky[o + 7] = 0.3 + 0.6 * hash(i, 105);
      sky[o + 8] = 0; sky[o + 9] = hash(i, 107);
    }
    for (let i = 0; i < nDust; i++) {
      const o = i * 10;
      dust[o] = ext.mx + (hash(i, 201) - 0.5) * ext.w * 1.5; dust[o + 1] = ext.my + (hash(i, 202) - 0.5) * ext.h * 1.5; dust[o + 2] = -0.5 + 3 * hash(i, 203);
      dust[o + 3] = 0.5 + 0.5 * hash(i, 204);
      dust[o + 4] = 0.75; dust[o + 5] = 0.82; dust[o + 6] = 1; dust[o + 7] = 0.5;
      dust[o + 8] = 0; dust[o + 9] = hash(i, 205);
    }
    upload(st.buf.sky, sky); upload(st.buf.dust, dust);
    st.nSky = nSky; st.nDust = nDust; st.dirty = true; st.kick && st.kick();
  }, [ext, W < 700]);

  // вибір вузла чи спільноти підводить камеру до нього і його партнерів; зняття вибору повертає огляд
  const selKey = selected + '|' + (focusSet ? focusSet.size + ':' + focusSet.values().next().value : '');
  useEffect(() => {
    if (st.selKey === undefined) { st.selKey = selKey; return; }
    if (st.selKey === selKey) return;
    st.selKey = selKey;
    if (st.tour || !st.intro || !st.cam) return;
    finishLocked();
    flyTo(targetPose(), 1100);
    st.dirty = true; st.kick && st.kick();
  }, [selKey]);

  useEffect(() => {
    if (!touring) return undefined;
    const k = e => { if (e.key === 'Escape') stopTour(true); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [touring]);
  useEffect(() => { st.dirty = true; st.kick && st.kick(); });

  // ---------- кадр ----------
  function frame(now) {
    const gl = st.gl;
    if (!gl || !st.cam) return;
    const dt = Math.min(0.1, Math.max(0.001, (now - (st.tStep || now - 16)) / 1000));
    st.tStep = now;
    const before = st.cam;
    let moved = false;
    if (st.tour) { tourStep(now); moved = true; }
    else if (st.tw) {
      const tw = st.tw, t = clamp((now - tw.t0) / tw.dur, 0, 1), e = tw.ease(t);
      const p = lerpPose(tw.from, tw.to, e);
      p.z *= 1 + tw.arc * Math.sin(Math.PI * e);
      st.cam = p; moved = true;
      if (t >= 1) st.tw = null;
    }
    const c = st.cam;
    const dpos = Math.hypot(c.x - before.x, c.y - before.y, c.z - before.z) + Math.abs(angDiff(before.yaw, c.yaw)) * 0.4 + Math.abs(c.pitch - before.pitch) * 0.4;
    const sp = clamp((dpos / dt / Math.max(0.35, c.z)) * 0.45, 0, 1);
    st.speed += (sp - st.speed) * (sp > st.speed ? 0.35 : 0.12);
    const fadeT = st.twinkle ? clamp((now - (st.fadeT0 || 0)) / 350, 0, 1) : 1;
    const busy = moved || st.dirty || st.speed > 0.004 || fadeT < 1;
    if (!busy) {
      if (!st.twinkle) return;
      if (now - (st.tDraw || 0) < 50) return;
    }
    // сліди руху: зсув за 1/60 с, хоч би якою була частота кадрів
    const velK = clamp(16.7 / Math.max(1, now - (st.tDraw || now - 16.7)), 0.02, 1.5) * (st.tour || st.tw ? 1 : 0.3);
    st.tDraw = now;
    st.dirty = false;
    const c0 = st.prev || c;
    draw(gl, c, c0, now, fadeT, velK);
    st.prev = { ...c };
    overlay(now);
  }

  function draw(gl, c, c0, now, fadeT, velK) {
    const b = basis(c), b0 = basis(c0), Wc = st.W, Hc = st.H, dpr = st.dpr;
    const hdr = st.hdr && st.hdr.w === st.cw && st.hdr.h === st.ch ? st.hdr : null;
    gl.viewport(0, 0, st.cw, st.ch);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    // небо
    const pb = st.pBg;
    const sky = () => {
      gl.useProgram(pb.p);
      gl.uniform2f(pb.U.uAsp, Wc / Math.max(Wc, Hc), Hc / Math.max(Wc, Hc));
      const u = bindAttrs(gl, pb, st.buf.bg, 8, [['aP', 2, 0]]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      unbind(gl, u);
    };
    if (hdr) { gl.bindFramebuffer(gl.FRAMEBUFFER, hdr.fbo); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    else sky();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const fogN = Math.max(c.z * 1.6, 3.6), fogF = fogN * 2.4;
    const camU = (p, pre = '') => {
      const U = p.U, bb = pre ? b0 : b, cc = pre ? c0 : c;
      gl.uniform3f(U['uP' + pre], cc.x, cc.y, cc.z); gl.uniform3fv(U['uR' + pre], bb.R); gl.uniform3fv(U['uU' + pre], bb.U); gl.uniform3fv(U['uF' + pre], bb.F);
    };
    const common = p => {
      camU(p);
      gl.uniform2f(p.U.uHalf, Wc / 2, Hc / 2);
      if (p.U.uFog) gl.uniform2f(p.U.uFog, fogN, fogF);
      gl.uniform1f(p.U.uFocal, st.F);
      if (p.U.uDpr) gl.uniform1f(p.U.uDpr, dpr);
    };
    const ps = st.pStar;
    const stars = (buf, count, kind) => {
      if (!count) return;
      gl.useProgram(ps.p);
      common(ps); camU(ps, '0');
      gl.uniform1f(ps.U.uTime, now / 1000);
      gl.uniform1f(ps.U.uTw, st.twinkle ? 1 : 0);
      gl.uniform1f(ps.U.uKind, kind);
      gl.uniform1f(ps.U.uSpeed, st.speed);
      gl.uniform1f(ps.U.uMaxPt, st.maxPt);
      gl.uniform1f(ps.U.uVelK, velK);
      const u = bindAttrs(gl, ps, buf, ...LAYOUT.star);
      gl.drawArrays(gl.POINTS, 0, count);
      unbind(gl, u);
    };
    const quads = (pp, buf, count, lay, extra) => {
      if (!count) return;
      gl.useProgram(pp.p);
      common(pp);
      extra && extra(pp);
      const u = bindAttrs(gl, pp, buf, ...lay);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, st.ibuf);
      gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_SHORT, 0);
      unbind(gl, u);
    };
    stars(st.buf.sky, st.nSky, 1);
    quads(st.pNeb, st.buf.neb, st.nNeb, LAYOUT.neb);
    quads(st.pEdge, st.buf.edge, st.nEdge, LAYOUT.edge, p => { gl.uniform1f(p.U.uFade, fadeT); gl.uniform1f(p.U.uWmax, 4); });
    quads(st.pEdge, st.buf.hi, st.nHi, LAYOUT.edge, p => { gl.uniform1f(p.U.uFade, 1); gl.uniform1f(p.U.uWmax, 2); });
    stars(st.buf.star, st.nStar, 0);
    if (st.speed > 0.01) stars(st.buf.dust, st.nDust, 2);
    if (hdr) {
      // небо, а поверх нього стиснене світло з буфера
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND);
      sky();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const pt = hdr.prog;
      gl.useProgram(pt.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, hdr.tex);
      gl.uniform1i(pt.U.uTex, 0);
      gl.uniform2f(pt.U.uRes, st.cw, st.ch);
      const u = bindAttrs(gl, pt, st.buf.bg, 8, [['aP', 2, 0]]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      unbind(gl, u);
    }
    // ті самі проєкції для підписів і наведення
    const A = st.starArr, n = st.nStar, PX = st.PX, PY = st.PY, PR = st.PR;
    if (!A || !PX) return;
    for (let i = 0; i < n; i++) {
      const o = i * 10, vx = A[o] - c.x, vy = A[o + 1] - c.y, vz = A[o + 2] - c.z;
      const dep = vx * b.F[0] + vy * b.F[1] + vz * b.F[2];
      if (dep < NEAR) { PX[i] = -1e5; PY[i] = -1e5; PR[i] = 0; continue; }
      const k = st.F / dep;
      PX[i] = Wc / 2 + (vx * b.R[0] + vy * b.R[1] + vz * b.R[2]) * k;
      PY[i] = Hc / 2 - (vx * b.U[0] + vy * b.U[1] + vz * b.U[2]) * k;
      PR[i] = Math.max(A[o + 3] * Math.pow(D0 / dep, 0.6), 0.3);
    }
  }

  function project(x, y, z) {
    const c = st.cam, b = basis(c), vx = x - c.x, vy = y - c.y, vz = z - c.z;
    const dep = vx * b.F[0] + vy * b.F[1] + vz * b.F[2];
    if (dep < 0.2) return null;
    const k = st.F / dep;
    return [st.W / 2 + (vx * b.R[0] + vy * b.R[1] + vz * b.R[2]) * k, st.H / 2 - (vx * b.U[0] + vy * b.U[1] + vz * b.U[2]) * k];
  }

  function overlay(now) {
    const x = st.ctx, Wc = st.W, Hc = st.H, pr = P.current;
    if (!x) return;
    x.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    x.clearRect(0, 0, Wc, Hc);
    const PX = st.PX, PY = st.PY, PR = st.PR;
    if (!PX) return;
    const fast = st.speed > 0.5 || !!st.tour || !!(st.tw && st.tw.locked);
    const sel = pr.selected ?? -1, hov = st.hover;
    const ringR = i => Math.max(6, PR[i] * 2.1) + 3;
    const boxes = [];
    // номери спільнот біля їхніх центрів (зблизька, коли скупчення на весь кадр, не потрібні)
    if (pr.clusters && pr.clusterNums !== false && !fast && st.cam.z > D0 * 0.55) {
      x.font = '800 15px Montserrat, Inter, system-ui, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      const { mx, my } = st.ext;
      for (const cl of pr.clusters) {
        const z = zOfCm(cl.cm ?? -1), f = (D0 - z) / D0;
        const p = project(mx + (cl.x - mx) * f, my + (cl.y - my) * f, z);
        if (!p || p[0] < 10 || p[0] > Wc - 10 || p[1] < 10 || p[1] > Hc - 10) continue;
        if (sel >= 0 && PX[sel] > -1e4 && Math.hypot(p[0] - PX[sel], p[1] - PY[sel]) < ringR(sel) + 14) continue;
        boxes.push([p[0] - 9, p[1] - 10, p[0] + 9, p[1] + 10]);
        x.lineWidth = 5; x.strokeStyle = 'rgba(3,5,10,.85)'; x.strokeText(cl.text, p[0], p[1]);
        x.fillStyle = cl.color; x.fillText(cl.text, p[0], p[1]);
      }
      x.textAlign = 'start';
    }
    if (sel >= 0 && PX[sel] > -1e4) {
      const pulse = st.twinkle ? Math.sin(now / 320) : 0;
      x.strokeStyle = RUBY; x.lineWidth = 2.2;
      x.beginPath(); x.arc(PX[sel], PY[sel], ringR(sel) + 1.5 + pulse * 1.5, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = 'rgba(217,4,41,.35)'; x.lineWidth = 1;
      x.beginPath(); x.arc(PX[sel], PY[sel], ringR(sel) + 7 + pulse * 3, 0, Math.PI * 2); x.stroke();
    }
    // проліт до зірок: зв'язок, уздовж якого летить камера, і приціл на зорі, яку зараз показує підпис
    const tr = st.tour, stop = tr && tr.capK >= 0 ? tr.order[tr.capK] : null;
    if (stop && stop.i != null && PX[stop.i] > -1e4) {
      const i = stop.i, px = PX[i], py = PY[i], pulse = st.twinkle ? Math.sin(now / 260) : 0;
      if (tr.hubI != null && tr.hubI !== i && PX[tr.hubI] > -1e4) {
        x.lineCap = 'round';
        x.strokeStyle = 'rgba(255,214,224,.22)'; x.lineWidth = 7;
        x.beginPath(); x.moveTo(PX[tr.hubI], PY[tr.hubI]); x.lineTo(px, py); x.stroke();
        x.strokeStyle = 'rgba(255,240,244,.9)'; x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(PX[tr.hubI], PY[tr.hubI]); x.lineTo(px, py); x.stroke();
      }
      const r = Math.max(9, PR[i] * 2.2) + 5 + pulse * 2;
      x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 1.8;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1;
      x.beginPath(); x.arc(px, py, r + 6 + pulse * 2, 0, Math.PI * 2); x.stroke();
      const lab = pr.labelOf && pr.nodes[i] ? pr.labelOf(pr.nodes[i]) : '';
      if (lab) {
        x.font = '700 12px Inter, system-ui, sans-serif'; x.textBaseline = 'middle'; x.lineJoin = 'round';
        const w = x.measureText(lab).width, lx = px + r + 8 + w > Wc - 6 ? px - r - 8 - w : px + r + 8;
        x.lineWidth = 4; x.strokeStyle = 'rgba(3,5,10,.9)'; x.strokeText(lab, lx, py);
        x.fillStyle = '#FFFFFF'; x.fillText(lab, lx, py);
      }
    }
    // найбільші зорі (за розміром або з фільтра «найбільші») обведені тонким кільцем, щоб їх було видно одразу
    if (!fast) {
      x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1;
      const ids = pr.labelIds && pr.labelIds.length ? pr.labelIds : st.labelled.slice(0, 6), done = [];
      for (const i of ids) {
        if (i === sel || PX[i] < -1e4 || (pr.nodeV && !(pr.nodeV[i] > 0))) continue;
        const r = Math.max(6, PR[i] * 1.5) + 3;
        if (done.some(([px, py]) => Math.hypot(px - PX[i], py - PY[i]) < r * 0.9)) continue;   // кільця майже на тому самому місці
        done.push([PX[i], PY[i]]);
        x.beginPath(); x.arc(PX[i], PY[i], r, 0, Math.PI * 2); x.stroke();
      }
    }
    if (hov >= 0 && hov !== sel && PX[hov] > -1e4) {
      x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 1.4;
      x.beginPath(); x.arc(PX[hov], PY[hov], ringR(hov), 0, Math.PI * 2); x.stroke();
    }
    if (pr.labelOf && !fast) {
      x.font = '600 11px Inter, system-ui, sans-serif';
      x.textBaseline = 'middle'; x.lineJoin = 'round';
      const lab = [...new Set([...(sel >= 0 ? [sel] : []), ...(hov >= 0 ? [hov] : []), ...st.labelled])];
      for (const i of lab) {
        const nd = pr.nodes[i];
        if (!nd || PX[i] < -1e4) continue;
        const s = pr.labelOf(nd); if (!s) continue;
        const px = PX[i] + Math.max(4, PR[i] * 1.8) + 4, py = PY[i];
        const w = x.measureText(s).width;
        const bx = [px - 2, py - 8, px + w + 2, py + 8];
        if (boxes.some(o => !(bx[2] < o[0] || bx[0] > o[2] || bx[3] < o[1] || bx[1] > o[3]))) continue;
        if (px + w > Wc - 4 || py < 8 || py > Hc - 8) continue;
        boxes.push(bx);
        x.lineWidth = 3.5; x.strokeStyle = 'rgba(3,5,10,.85)'; x.strokeText(s, px, py);
        x.fillStyle = i === sel ? '#FF8FA1' : '#E6EDF7'; x.fillText(s, px, py);
      }
    }
  }

  // ---------- взаємодія ----------
  const ptrs = useRef(new Map()), drag = useRef(null);
  const nearest = (mx, my) => {
    const pr = P.current, PX = st.PX, PY = st.PY, PR = st.PR;
    if (!PX) return -1;
    let best = -1, bd = Infinity;
    for (let i = 0; i < PX.length; i++) {
      if (PX[i] < -1e4) continue;
      if (pr.nodeV && pr.nodeV[i] <= 0 && i !== pr.selected) continue;
      const dx = PX[i] - mx, dy = PY[i] - my, d = dx * dx + dy * dy, r = PR[i] * 1.6 + 5;
      if (d < r * r && d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const local = e => { const b = cv.current.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const setHov = i => { if (st.hover !== i) { st.hover = i; st.dirty = true; st.kick && st.kick(); } };
  const poseAtCursor = (k, mx, my) => {
    const c = st.cam, z2 = clamp(c.z / k, ZMIN, ZMAX);
    const wx = c.x + ((mx - st.W / 2) * c.z) / st.F, wy = c.y + ((my - st.H / 2) * c.z) / st.F;
    return { x: wx - ((mx - st.W / 2) * z2) / st.F, y: wy - ((my - st.H / 2) * z2) / st.F, z: z2, yaw: 0, pitch: 0 };
  };
  const zoomAt = (k, mx = st.W / 2, my = st.H / 2, animate = true) => {
    if (st.tour) stopTour(false);
    finishLocked();
    const to = poseAtCursor(k, mx, my);
    if (animate) flyTo(to, 320, { arc: 0 }); else { st.tw = null; st.cam = to; }
    st.dirty = true; st.kick && st.kick();
  };
  const interrupt = () => {
    if (st.tour) { stopTour(true); return true; }
    if (st.tw && st.tw.locked) finishLocked();
    else st.tw = null;
    return false;
  };
  const onDown = e => {
    if (interrupt()) { drag.current = { swallow: true }; return; }
    const [mx, my] = local(e);
    ptrs.current.set(e.pointerId, { x: mx, y: my });
    const c = st.cam;
    if (e.pointerType === 'mouse') { drag.current = { x: mx, y: my, cx: c.x, cy: c.y, moved: false }; cv.current.setPointerCapture?.(e.pointerId); }
    else if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      drag.current = { pinch: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cam: { ...c }, moved: true };
    } else drag.current = { x: mx, y: my, tap: true, moved: false };
  };
  const onMove = e => {
    const [mx, my] = local(e);
    if (ptrs.current.has(e.pointerId)) ptrs.current.set(e.pointerId, { x: mx, y: my });
    const d = drag.current;
    if (d && d.swallow) return;
    if (d && d.pinch && ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const z2 = clamp((d.cam.z * d.pinch) / Math.max(10, dist), ZMIN, ZMAX);
      const wx = d.cam.x + ((d.mx - st.W / 2) * d.cam.z) / st.F, wy = d.cam.y + ((d.my - st.H / 2) * d.cam.z) / st.F;
      st.cam = { x: wx - ((cx - st.W / 2) * z2) / st.F, y: wy - ((cy - st.H / 2) * z2) / st.F, z: z2, yaw: 0, pitch: 0 };
      st.dirty = true; st.kick && st.kick();
      return;
    }
    if (d && !d.tap && e.pointerType === 'mouse' && e.buttons) {
      if (Math.abs(mx - d.x) + Math.abs(my - d.y) > 3) d.moved = true;
      const z = st.cam.z;
      st.cam = { ...st.cam, x: d.cx - ((mx - d.x) * z) / st.F, y: d.cy - ((my - d.y) * z) / st.F };
      st.dirty = true; st.kick && st.kick();
      return;
    }
    if (d && d.tap && Math.abs(mx - d.x) + Math.abs(my - d.y) > 8) d.moved = true;
    if (e.pointerType === 'mouse' && !st.tour) {
      const i = nearest(mx, my);
      setHov(i);
      P.current.onHover && P.current.onHover(i, mx, my, st.W);
    }
  };
  const onUp = e => {
    const [mx, my] = local(e);
    const d = drag.current;
    ptrs.current.delete(e.pointerId);
    if (d && !d.swallow && !d.moved && !d.pinch) {
      const i = nearest(mx, my);
      P.current.onPick && P.current.onPick(i);
      if (e.pointerType !== 'mouse') P.current.onHover && P.current.onHover(i, mx, my, st.W);
    }
    if (ptrs.current.size === 0) drag.current = null;
  };
  useEffect(() => {
    const c = cv.current;
    const wheel = e => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); const [mx, my] = local(e); zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, mx, my, false); };
    c.addEventListener('wheel', wheel, { passive: false });
    return () => c.removeEventListener('wheel', wheel);
  }, []);

  const tourLabel = planKind === 'node' ? T.tourSel : planKind === 'ids' ? T.tourTop : T.tour;
  return (
    <div className="pz-graph pz-stars" ref={wrap} style={{ height: H }}>
      <canvas ref={cv} style={{ width: W, height: H }} role="img" aria-label={ariaLabel}
        onPointerEnter={() => { if (!st.intro && st.cam && st.gl) { startIntro(); st.kick && st.kick(); } }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
        onPointerCancel={() => { ptrs.current.clear(); drag.current = null; }}
        onPointerLeave={() => { setHov(-1); P.current.onHover && P.current.onHover(-1); }}
        onDoubleClick={e => { if (st.tour) return; const [mx, my] = local(e); zoomAt(1.8, mx, my); }} />
      <canvas ref={ov} className="pz-ov" style={{ width: W, height: H }} aria-hidden="true" />
      {cap && (
        <div key={cap.k} className="pz-tour-cap" style={{ '--c': cap.color }} aria-live="polite">
          <small>{cap.kicker}</small>
          <b>{cap.name}</b>
        </div>
      )}
      <div className="pz-zoom">
        <button type="button" onClick={() => zoomAt(1.4)} aria-label={T.zoomIn} title={T.zoomIn}><Icon name="plus" size={15} /></button>
        <button type="button" onClick={() => zoomAt(1 / 1.4)} aria-label={T.zoomOut} title={T.zoomOut}><Icon name="minus" size={15} /></button>
        <button type="button" onClick={() => { if (st.tour) stopTour(false); finishLocked(); flyTo({ ...st.cam0 }, 900); st.kick && st.kick(); }} aria-label={T.zoomFit} title={T.zoomFit}><Icon name="expand" size={15} /></button>
      </div>
      {(planKind || touring) && (
        <button type="button" className={'pz-tour' + (touring ? ' on' : '')} aria-pressed={touring}
          onClick={() => { if (touring) stopTour(true); else startTour(); st.kick && st.kick(); }}>
          <Icon name={touring ? 'stop' : 'sparkle'} size={15} />{touring ? T.tourStop : tourLabel}
        </button>
      )}
    </div>
  );
}

// буфер з плаваючою комою для стиснення світла; null, якщо браузер не вміє малювати в half float з додаванням
function setupHdr(gl) {
  try {
    const hf = gl.getExtension('OES_texture_half_float');
    gl.getExtension('EXT_color_buffer_half_float');
    if (!hf) return null;
    const h = { type: hf.HALF_FLOAT_OES, tex: gl.createTexture(), fbo: gl.createFramebuffer(), w: 0, h: 0, prog: program(gl, BG_VS, TONE_FS) };
    gl.bindTexture(gl.TEXTURE_2D, h.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!sizeHdr(gl, h, 4, 4)) return null;
    // перевірка: додавання в цей буфер без помилок
    gl.bindFramebuffer(gl.FRAMEBUFFER, h.fbo);
    gl.viewport(0, 0, 4, 4);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (gl.getError() !== gl.NO_ERROR) return null;
    return h;
  } catch (e) {
    return null;
  }
}
function sizeHdr(gl, h, w, hh) {
  gl.bindTexture(gl.TEXTURE_2D, h.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, hh, 0, gl.RGBA, h.type, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, h.fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, h.tex, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  if (ok) { h.w = w; h.h = hh; } else { h.w = 0; h.h = 0; }
  return ok;
}

function bindAttrs(gl, p, buf, stride, list) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const used = [];
  for (const [name, size, off] of list) {
    const loc = p.A[name];
    if (loc == null || loc < 0) continue;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off);
    used.push(loc);
  }
  return used;
}
function unbind(gl, used) { for (const l of used) gl.disableVertexAttribArray(l); }
