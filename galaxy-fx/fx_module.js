/* ==========================================================================
   3b. ТЕСТОВА ВЕРСІЯ ЕФЕКТІВ (гілка galaxy-fx, не для продакшну)
   1 процедурні інстанси: кристали-уламки на орбіті ядра й порошинки, кожен
     екземпляр рахується в шейдері лише з номера (instanced arrays);
   2 планарне відображення: темне дзеркало під галактикою (дзеркальний прохід
     у половинній роздільності, Френель, розмиття з відстанню);
   3 глибина й об’єм: повітряна перспектива, порошинки з боке, сильніша глибина
     різкості;
   4 емісивний блум: піраміда з 6 рівнів (13 точок вниз, намет 3×3 угору);
   5 об’ємне світло: промені від ядра (радіальне розмиття яскравих місць);
   6 кольорокорекція: баланс білого, підйом/гамма/підсилення, розділене
     тонування, насиченість, контраст;
   7 короткі підписи Цифрової Землі у двох колонках із виносками.
   ?fx=0 вимикає все, ?fx=refl,bloom вмикає лише названі, ?grade=ruby.
   ========================================================================== */

const FX_KEY = 'bc-galaxy-fx-test';
const FX_LIST = ['inst', 'refl', 'depth', 'bloom', 'rays', 'grade', 'labels'];
const GRADES = {
  neutral: { wb: [1, 1, 1], lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], sat: 1, con: 1, sh: [0, 0, 0], hi: [0, 0, 0] },
  cinema: { wb: [1.015, 1.0, 0.98], lift: [-0.006, -0.003, 0.003], gamma: [1.0, 1.0, 1.03], gain: [1.04, 1.02, 0.99], sat: 1.07, con: 1.08, sh: [-0.012, 0.004, 0.02], hi: [0.024, 0.01, -0.006] },
  ruby: { wb: [1.03, 0.985, 0.97], lift: [-0.004, -0.004, 0.0], gamma: [1.0, 0.98, 1.0], gain: [1.08, 1.0, 0.98], sat: 1.02, con: 1.1, sh: [-0.004, 0.0, 0.012], hi: [0.06, -0.004, -0.006] },
  arctic: { wb: [0.95, 1.0, 1.07], lift: [-0.002, 0.0, 0.006], gamma: [1.0, 1.0, 1.0], gain: [0.99, 1.03, 1.08], sat: 0.9, con: 1.06, sh: [-0.01, 0.008, 0.024], hi: [-0.01, 0.02, 0.035] }
};
const FX = {
  on: {}, grade: 'cinema', hold: false,
  planeY: -11, planeR: 150,
  ok: false, T: null, progs: {}, buf: {}, inst: null, nShard: 0, nMote: 0,
  P: { inst: 0, refl: 0, depth: 0, bloom: 0, rays: 0, grade: 0 },
  G: null,
  F: { light: [0.5, 0.5], lightK: 0, glow: [0, 0, 0], fogNear: 60, fogFar: 300, fogCol: [0.42, 0.5, 0.72], threshold: 0.72, planeK: 0 }
};
(function fxPrefs() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(FX_KEY) || '{}') || {}; } catch (e) { saved = {}; }
  FX_LIST.forEach(k => { FX.on[k] = saved[k] !== false; });
  const q = params.get('fx');
  if (q === '0' || q === 'off') FX_LIST.forEach(k => { FX.on[k] = false; });
  else if (q && q !== '1' && q !== 'on') { const set = q.split(','); FX_LIST.forEach(k => { FX.on[k] = set.includes(k); }); }
  if (saved.preset && GRADES[saved.preset]) FX.grade = saved.preset;
  const g = params.get('grade');
  if (g && GRADES[g]) FX.grade = g;
  FX.G = JSON.parse(JSON.stringify(GRADES[FX.on.grade ? FX.grade : 'neutral']));
  ['inst', 'refl', 'depth', 'bloom', 'rays', 'grade'].forEach(k => { FX.P[k] = FX.on[k] ? 1 : 0; });
})();
function fxSave() { try { localStorage.setItem(FX_KEY, JSON.stringify(Object.assign({}, FX.on, { preset: FX.grade }))); } catch (e) { /* private mode */ } }
const fxOn = k => !!FX.on[k] && !FX.hold && (k === 'grade' || k === 'labels' || R.q.name !== 'low');

SH.fxPlaneFS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
varying vec2 vNdc;
uniform sampler2D uRefl, uReflB;
uniform vec3 uEye, uRight, uUp, uFwd, uGlow;
uniform vec2 uCenter;
uniform float uTan, uAspect, uPlaneY, uK, uRadius;
void main() {
  vec2 p = vNdc - uCenter;
  vec3 dir = uFwd + uRight * (p.x * uTan * uAspect) + uUp * (p.y * uTan);
  float h = uEye.y - uPlaneY;
  if (h <= 0.05 || dir.y > -0.0005) { gl_FragColor = vec4(0.0); return; }
  float t = h / -dir.y;
  vec3 P = uEye + dir * t;
  float dist = t * length(dir);
  float rr = length(P.xz);
  float fade = (1.0 - smoothstep(uRadius * 0.4, uRadius, rr)) * uK;
  if (fade <= 0.001) { gl_FragColor = vec4(0.0); return; }
  float cosT = clamp(-dir.y / length(dir), 0.0, 1.0);
  float fres = 0.12 + 0.88 * pow(1.0 - cosT, 4.0);
  float rough = smoothstep(20.0, 160.0, dist);
  vec3 refl = mix(texture2D(uRefl, vUv).rgb, texture2D(uReflB, vUv).rgb, 0.25 + 0.75 * rough);
  refl = refl / (1.0 + dot(refl, vec3(0.7))) * 2.1;
  vec3 pool = uGlow * exp(-rr * rr / 1400.0);
  float a = 0.66 * fade;
  vec3 col = (vec3(0.0025, 0.0035, 0.006) + pool) * a + refl * fres * 1.15 * fade;
  gl_FragColor = vec4(col, a);
}`;

SH.fxDown13FS = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
vec3 s(vec2 o) { return texture2D(uTex, vUv + uTexel * o).rgb; }
void main() {
  vec3 a = s(vec2(-2.0, 2.0)), b = s(vec2(0.0, 2.0)), c = s(vec2(2.0, 2.0));
  vec3 d = s(vec2(-2.0, 0.0)), e = s(vec2(0.0, 0.0)), f = s(vec2(2.0, 0.0));
  vec3 g = s(vec2(-2.0, -2.0)), h = s(vec2(0.0, -2.0)), i = s(vec2(2.0, -2.0));
  vec3 j = s(vec2(-1.0, 1.0)), k = s(vec2(1.0, 1.0)), l = s(vec2(-1.0, -1.0)), m = s(vec2(1.0, -1.0));
  vec3 col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  gl_FragColor = vec4(col, 1.0);
}`;

SH.fxUpFS = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uK;
vec3 s(vec2 o) { return texture2D(uTex, vUv + uTexel * o).rgb; }
void main() {
  vec3 col = s(vec2(0.0, 0.0)) * 4.0
    + (s(vec2(-1.0, 0.0)) + s(vec2(1.0, 0.0)) + s(vec2(0.0, -1.0)) + s(vec2(0.0, 1.0))) * 2.0
    + s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0));
  gl_FragColor = vec4(col * (uK / 16.0), 1.0);
}`;

SH.fxRaysFS = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uLight;
uniform float uDensity, uDecay, uWeight;
void main() {
  vec2 uv = vUv;
  vec2 delta = (uv - uLight) * (uDensity / 40.0);
  float illum = 1.0;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 40; i++) {
    uv -= delta;
    vec2 inb = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    acc += texture2D(uTex, uv).rgb * illum * inb.x * inb.y;
    illum *= uDecay;
  }
  float d = length((vUv - uLight) * vec2(1.6, 1.0));
  gl_FragColor = vec4(acc * uWeight * (0.35 + 0.65 * exp(-d * 1.6)), 1.0);
}`;

SH.fxCompositeFS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uScene, uBloomA, uBloomB, uBloomC, uRays;
uniform float uKA, uKB, uKC, uKR, uExposure, uHDR, uVignette, uGrain, uTime, uCA, uGradeK, uSat, uCon;
uniform vec2 uCenterUV, uRes;
uniform vec3 uRayCol, uWB, uLift, uGamma, uGain, uSh, uHi;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 grade(vec3 c) {
  vec3 o = c * uWB;
  o = o * uGain + uLift * (1.0 - o);
  o = pow(max(o, vec3(0.0)), 1.0 / uGamma);
  float l = dot(o, vec3(0.2126, 0.7152, 0.0722));
  o += uSh * (1.0 - l) * (1.0 - l) + uHi * l * l;
  l = dot(o, vec3(0.2126, 0.7152, 0.0722));
  o = mix(vec3(l), o, uSat);
  o = 0.18 * pow(max(o, vec3(0.0)) / 0.18, vec3(uCon));
  return mix(c, clamp(o, 0.0, 1.0), uGradeK);
}
void main() {
  vec3 col;
  if (uCA > 0.00001) {
    vec2 d = vUv - uCenterUV;
    col.r = texture2D(uScene, vUv + d * uCA).r;
    col.g = texture2D(uScene, vUv).g;
    col.b = texture2D(uScene, vUv - d * uCA).b;
  } else {
    col = texture2D(uScene, vUv).rgb;
  }
  col += texture2D(uBloomA, vUv).rgb * uKA + texture2D(uBloomB, vUv).rgb * uKB + texture2D(uBloomC, vUv).rgb * uKC;
  col += texture2D(uRays, vUv).rgb * uRayCol * uKR;
  col *= uExposure;
  if (uHDR > 0.5) {
    vec3 a = aces(col);
    float l = max(max(col.r, col.g), col.b);
    float lt = aces(vec3(l)).r;
    vec3 b = col * (lt / max(l, 0.0001));
    col = mix(b, a, 0.5);
  } else {
    col = min(col, vec3(1.0));
  }
  vec3 graphite = vec3(0.0196, 0.0275, 0.039);
  col = graphite + col * (1.0 - graphite);
  col = grade(col);
  vec2 v = (vUv - uCenterUV) * vec2(uRes.x / uRes.y, 1.0);
  float vig = smoothstep(1.3, 0.3, length(v));
  col *= mix(1.0 - uVignette, 1.0, vig);
  vec2 px = floor(vUv * uRes) + floor(fract(uTime * 0.37) * 64.0) * vec2(5.588238, 3.0);
  float n = hash(px) - 0.5;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col += n * uGrain * (1.0 - lum * 0.7);
  gl_FragColor = vec4(col, 1.0);
}`;

SH.fxShardVS = `
precision highp float;
attribute vec3 aV;
attribute vec3 aN;
attribute vec3 aB;
attribute float aI;
uniform vec3 uEye, uRight, uUp, uFwd;
uniform float uTan, uAspect, uHalfH;
uniform vec2 uCenter;
uniform float uTime, uMotion, uForm, uK, uMirror, uPlaneY;
uniform vec3 uBC, uBU, uBV, uBN, uLightPos;
uniform float uR0, uRW, uBH, uBS, uSpeed, uRuby;
uniform vec2 uNear, uFar;
varying vec3 vN;
varying vec3 vV;
varying vec3 vL;
varying vec3 vB;
varying vec3 vCol;
varying float vEm;
varying float vA;
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec3 rotA(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void main() {
  float i = aI;
  float h1 = hash11(i + 0.5), h2 = hash11(i * 1.37 + 7.1), h3 = hash11(i * 2.11 + 3.3), h4 = hash11(i * 3.7 + 1.9);
  float h5 = hash11(i * 5.3 + 4.4), h6 = hash11(i * 7.9 + 2.2), h7 = hash11(i * 11.3 + 9.7), h8 = hash11(i * 13.1 + 5.5);
  // два пояси з проміжком між ними; орбіта, нахил, розмір і обертання з номера екземпляра
  float lane = step(0.66, h1);
  float r = uR0 + uRW * mix(0.46 * h2, 0.65 + 0.35 * h2, lane) + (h3 - 0.5) * uRW * 0.12;
  float a = 6.2831853 * h4 + uTime * uSpeed * pow(uR0 / r, 1.5) * uMotion;
  float y = ((h5 - 0.5) + sin(a * 2.0 + h6 * 6.2831853) * 0.23) * uBH;
  vec3 C = uBC + uBU * (cos(a) * r) + uBV * (sin(a) * r) + uBN * y;
  float s = uBS * (0.07 + 0.24 * pow(h6, 3.0));
  vec3 ax = normalize(vec3(h7, h8, hash11(i * 17.7 + 0.3)) - 0.5 + vec3(0.0001));
  float ang = h8 * 6.2831853 + uTime * (0.25 + 1.1 * h3) * uMotion;
  vec3 P = C + rotA(aV * vec3(1.0, 1.75, 1.0) * s, ax, ang);
  vec3 N = normalize(rotA(aN * vec3(1.0, 0.5714, 1.0), ax, ang));
  if (uMirror > 0.5) { P.y = 2.0 * uPlaneY - P.y; C.y = 2.0 * uPlaneY - C.y; N.y = -N.y; }
  float zc = dot(C - uEye, uFwd);
  if (zc < uNear.x * 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
  vec3 rel = P - uEye;
  float z = max(dot(rel, uFwd), uNear.x * 0.25);
  vec2 ndc = vec2(dot(rel, uRight) / (z * uTan * uAspect), dot(rel, uUp) / (z * uTan)) + uCenter;
  gl_Position = vec4(ndc, 0.0, 1.0);
  vN = N; vV = uEye - P; vL = uLightPos - P; vB = aB;
  float tint = hash11(i * 19.3 + 8.8);
  vCol = tint > uRuby ? vec3(1.0, 0.13, 0.2) : tint > 0.8 ? vec3(1.0, 0.85, 0.68) : vec3(0.74, 0.79, 0.86);
  vEm = tint > uRuby ? 1.0 : 0.0;
  float px = s * 1.75 * uHalfH / (zc * uTan);
  vA = uK * 0.8 * smoothstep(0.55 + 0.3 * h7, 1.0, uForm) * smoothstep(0.4, 1.8, px) * (1.0 - smoothstep(uFar.x, uFar.y, zc)) * smoothstep(uNear.x, uNear.y, zc) / (1.0 + max(px - 4.0, 0.0) * 0.22);
}`;

SH.fxShardFS = `
precision mediump float;
varying vec3 vN;
varying vec3 vV;
varying vec3 vL;
varying vec3 vB;
varying vec3 vCol;
varying float vEm;
varying float vA;
uniform vec3 uLightCol;
void main() {
  if (vA <= 0.002) discard;
  vec3 N = normalize(vN);
  vec3 L = normalize(vL);
  vec3 V = normalize(vV);
  if (dot(N, V) < 0.0) N = -N;
  float dif = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 56.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  float edge = 1.0 - smoothstep(0.0, 0.08, min(min(vB.x, vB.y), vB.z));
  vec3 col = vCol * (0.04 + 0.34 * dif) * uLightCol + vec3(1.0, 0.95, 0.88) * spec * 1.9 + vec3(0.55, 0.7, 0.92) * rim * 0.16;
  col += vCol * edge * (0.06 + vEm * 1.4) + vCol * vEm * 0.35;
  gl_FragColor = vec4(col * vA, vA);
}`;

SH.fxMoteVS = `
precision highp float;
attribute vec2 aC;
attribute float aI;
uniform vec3 uEye, uRight, uUp, uFwd;
uniform float uTan, uAspect, uTime, uMotion, uK, uBox, uFocus, uAperture;
uniform vec2 uCenter, uViewport;
varying vec2 vUv;
varying float vA;
varying vec3 vCol;
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
void main() {
  float i = aI;
  vec3 s = vec3(hash11(i * 3.1 + 0.7), hash11(i * 5.7 + 2.3), hash11(i * 9.3 + 4.1));
  vec3 drift = vec3(0.011, 0.004, 0.008) * uTime * uMotion;
  vec3 P = uEye + (fract(s + drift - uEye / uBox) - 0.5) * uBox;
  vec3 rel = P - uEye;
  float z = dot(rel, uFwd);
  if (z < 0.25) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
  vec2 ndc = vec2(dot(rel, uRight) / (z * uTan * uAspect), dot(rel, uUp) / (z * uTan)) + uCenter;
  float coc = abs(z - uFocus) / max(z, 0.25);
  float px = clamp(2.0 + coc * uAperture * 50.0, 2.0, 30.0);
  gl_Position = vec4(ndc + aC * vec2(px / uViewport.x, px / uViewport.y), 0.0, 1.0);
  vUv = aC;
  float near = smoothstep(0.25, 1.4, z) * (1.0 - smoothstep(uBox * 0.3, uBox * 0.48, z));
  vA = uK * near * (0.45 + 0.55 * hash11(i * 13.3)) * 0.13 / (1.0 + px * 0.06) * mix(0.4, 1.0, smoothstep(4.0, 40.0, uFocus));
  vCol = mix(vec3(0.74, 0.82, 1.0), vec3(1.0, 0.84, 0.72), hash11(i * 7.7 + 1.0));
}`;

SH.fxMoteFS = `
precision mediump float;
varying vec2 vUv;
varying float vA;
varying vec3 vCol;
void main() {
  float r = length(vUv);
  if (r > 1.0 || vA <= 0.0005) discard;
  float disk = 1.0 - smoothstep(0.72, 1.0, r);
  float ring = smoothstep(0.5, 0.9, r) * (1.0 - smoothstep(0.9, 1.0, r)) * 0.7;
  float a = (disk * 0.55 + ring) * vA;
  gl_FragColor = vec4(vCol * a, a);
}`;

function fxInit() {
  const gl = R.gl;
  FX.ok = false;
  try {
    FX.progs.plane = glProgram(SH.fullVS, SH.fxPlaneFS, ['aPos']);
    FX.progs.down13 = glProgram(SH.fullVS, SH.fxDown13FS, ['aPos']);
    FX.progs.up = glProgram(SH.fullVS, SH.fxUpFS, ['aPos']);
    FX.progs.rays = glProgram(SH.fullVS, SH.fxRaysFS, ['aPos']);
    FX.progs.comp = glProgram(SH.fullVS, SH.fxCompositeFS, ['aPos']);
    FX.progs.shard = glProgram(SH.fxShardVS, SH.fxShardFS, ['aV', 'aN', 'aB', 'aI']);
    FX.progs.mote = glProgram(SH.fxMoteVS, SH.fxMoteFS, ['aC', 'aI']);
  } catch (e) {
    console.warn('FX test shaders failed:', e);
    return false;
  }
  if (R.gl2) FX.inst = { div: (l, d) => gl.vertexAttribDivisor(l, d), draw: (m, f, c, n) => gl.drawArraysInstanced(m, f, c, n) };
  else {
    const ext = gl.getExtension('ANGLE_instanced_arrays');
    FX.inst = ext ? { div: (l, d) => ext.vertexAttribDivisorANGLE(l, d), draw: (m, f, c, n) => ext.drawArraysInstancedANGLE(m, f, c, n) } : null;
  }
  // octahedron: 8 faces, flat normals, barycentric coordinates for glowing edges
  const V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  const BY = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const g = [];
  faces.forEach(f => {
    const a = V[f[0]], b = V[f[1]], c = V[f[2]];
    const n = vnorm(vcross(vsub(b, a), vsub(c, a)));
    [a, b, c].forEach((p, k) => g.push(p[0], p[1], p[2], n[0], n[1], n[2], BY[k][0], BY[k][1], BY[k][2]));
  });
  FX.buf.shard = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, FX.buf.shard);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.STATIC_DRAW);
  FX.buf.quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, FX.buf.quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const mobile = Math.min(VIEW.W, VIEW.H) < 600 || isCoarse;
  FX.nShard = mobile ? 1200 : 2400;
  FX.nMote = mobile ? 60 : 140;
  const ids = new Float32Array(Math.max(FX.nShard, FX.nMote));
  for (let i = 0; i < ids.length; i++) ids[i] = i;
  FX.buf.ids = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, FX.buf.ids);
  gl.bufferData(gl.ARRAY_BUFFER, ids, gl.STATIC_DRAW);
  FX.ok = true;
  return true;
}

function fxResize(w, h) {
  const old = FX.T;
  if (old) { old.mip.forEach(glFreeTarget); [old.refl, old.reflB, old.reflC, old.rays].forEach(glFreeTarget); }
  FX.T = null;
  if (!FX.ok || !R.T) return;
  const hdr = R.T.scene.hdr, mip = [];
  let mw = w / 2, mh = h / 2;
  for (let i = 0; i < 6 && mw >= 2 && mh >= 2; i++) {
    const t = glTarget(mw, mh, hdr);
    if (!t) { mip.forEach(glFreeTarget); return; }
    mip.push(t); mw /= 2; mh /= 2;
  }
  const refl = glTarget(w / 2, h / 2, hdr), reflB = glTarget(w / 4, h / 4, hdr), reflC = glTarget(w / 4, h / 4, hdr), rays = glTarget(w / 4, h / 4, hdr);
  if (mip.length < 3 || !refl || !reflB || !reflC || !rays) { mip.forEach(glFreeTarget); [refl, reflB, reflC, rays].forEach(glFreeTarget); return; }
  FX.T = { mip, refl, reflB, reflC, rays };
}

function fxPass(prog, src, dst, setup) {
  const gl = R.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
  gl.viewport(0, 0, dst.w, dst.h);
  gl.useProgram(prog.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, src.tex);
  gl.uniform1i(prog.u.uTex, 0);
  if (setup) setup(prog.u, src);
  drawFull(prog);
}

function fxInstAttribs(prog, perVertex, stride, idLoc) {
  const gl = R.gl;
  for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
  perVertex.forEach(([buf, name, size, offset]) => {
    const l = prog.a[name];
    if (l < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, offset * 4);
  });
  const li = prog.a[idLoc];
  gl.bindBuffer(gl.ARRAY_BUFFER, FX.buf.ids);
  gl.enableVertexAttribArray(li);
  gl.vertexAttribPointer(li, 1, gl.FLOAT, false, 4, 0);
  FX.inst.div(li, 1);
  return li;
}

// Два набори процедурних екземплярів одним мешем: пояс кристалів довкола галактики (видно здалеку)
// і пояс астероїдів між Марсом і Юпітером у Цифровій Землі.
function fxBelts(F) {
  const out = [];
  const gk = FX.P.inst * smoothstep(55, 115, F.focus);
  if (gk > 0.004) out.push({ k: gk, c: [0, 0, 0], u: [1, 0, 0], v: [0, 0.1197, 0.9928], n: [0, 0.9928, -0.1197], light: [0, 0, 0], r0: 63, rw: 13, h: 1.5, s: 1, speed: 0.035, time: F.time, ruby: 0.955, near: [8, 34], far: [190, 330], mirror: true });
  const sk = FX.P.inst * smoothstep(0, 1, EFX.vis) * smoothstep(0.55, 0.95, S.form);
  if (sk > 0.004) out.push({ k: sk * 0.9, c: SOLAR.p, u: PU, v: PV, n: PN, light: SOLAR.p, r0: 1.16, rw: 0.2, h: 0.05, s: 0.032, speed: 1.4, time: EFX.t, ruby: 2.0, near: [0.6, 2.2], far: [24, 46], mirror: false });
  return out;
}
function fxDrawShards(F, mirror, halfH) {
  if (!FX.inst || FX.P.inst < 0.004) return;
  const belts = fxBelts(F).filter(bt => !mirror || bt.mirror);
  if (!belts.length) return;
  const gl = R.gl, p = FX.progs.shard, u = p.u;
  gl.useProgram(p.p);
  setCam(p, F);
  gl.uniform1f(u.uHalfH, halfH);
  gl.uniform1f(u.uMotion, F.motion);
  gl.uniform1f(u.uForm, F.form);
  gl.uniform1f(u.uMirror, mirror ? 1 : 0);
  gl.uniform1f(u.uPlaneY, FX.planeY);
  gl.uniform3fv(u.uLightCol, [1.0, 0.9, 0.8]);
  const li = fxInstAttribs(p, [[FX.buf.shard, 'aV', 3, 0], [FX.buf.shard, 'aN', 3, 3], [FX.buf.shard, 'aB', 3, 6]], 9, 'aI');
  gl.blendFunc(gl.ONE, gl.ONE);
  for (const bt of belts) {
    gl.uniform1f(u.uK, bt.k * (mirror ? 0.8 : 1));
    gl.uniform1f(u.uTime, bt.time);
    gl.uniform3fv(u.uBC, bt.c); gl.uniform3fv(u.uBU, bt.u); gl.uniform3fv(u.uBV, bt.v); gl.uniform3fv(u.uBN, bt.n);
    gl.uniform3fv(u.uLightPos, bt.light);
    gl.uniform1f(u.uR0, bt.r0); gl.uniform1f(u.uRW, bt.rw); gl.uniform1f(u.uBH, bt.h); gl.uniform1f(u.uBS, bt.s);
    gl.uniform1f(u.uSpeed, bt.speed); gl.uniform1f(u.uRuby, bt.ruby);
    gl.uniform2fv(u.uNear, bt.near); gl.uniform2fv(u.uFar, bt.far);
    FX.inst.draw(gl.TRIANGLES, 0, 24, FX.nShard);
  }
  FX.inst.div(li, 0);
}

function fxDrawMotes(F) {
  if (!FX.inst || FX.P.depth < 0.004) return;
  const gl = R.gl, p = FX.progs.mote, u = p.u;
  gl.useProgram(p.p);
  setCam(p, F);
  gl.uniform1f(u.uTime, F.time);
  gl.uniform1f(u.uMotion, F.motion);
  gl.uniform1f(u.uK, FX.P.depth);
  gl.uniform1f(u.uBox, clamp(F.focus * 0.9, 2.5, 140));
  gl.uniform1f(u.uFocus, F.focus);
  gl.uniform1f(u.uAperture, Math.max(F.aperture, 0.06));
  gl.uniform2f(u.uViewport, R.rw, R.rh);
  const li = fxInstAttribs(p, [[FX.buf.quad, 'aC', 2, 0]], 2, 'aI');
  gl.blendFunc(gl.ONE, gl.ONE);
  FX.inst.draw(gl.TRIANGLES, 0, 6, FX.nMote);
  FX.inst.div(li, 0);
}

function fxDrawPlane(F, X) {
  const gl = R.gl, p = FX.progs.plane, u = p.u;
  gl.useProgram(p.p);
  setCam(p, F);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, X.refl.tex); gl.uniform1i(u.uRefl, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, X.reflB.tex); gl.uniform1i(u.uReflB, 1);
  gl.uniform1f(u.uPlaneY, FX.planeY);
  gl.uniform1f(u.uRadius, FX.planeR);
  gl.uniform1f(u.uK, FX.P.refl * FX.F.planeK);
  gl.uniform3fv(u.uGlow, FX.F.glow);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  drawFull(p);
  gl.activeTexture(gl.TEXTURE0);
}

// Дзеркальний прохід: та сама сцена, віддзеркалена відносно площини y = planeY, у половинній роздільності.
// Викликається, коли програма зір уже налаштована на кадр.
function fxReflect(F, X, st) {
  const gl = R.gl, u = st.u;
  gl.bindFramebuffer(gl.FRAMEBUFFER, X.refl.fb);
  gl.viewport(0, 0, X.refl.w, X.refl.h);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.uniform1f(u.uMirror, 1);
  gl.uniform1f(u.uDpr, R.rdpr * X.refl.w / R.rw);
  gl.uniform2f(u.uViewport, X.refl.w, X.refl.h);
  gl.drawArrays(gl.POINTS, R.ranges.A[0], R.ranges.A[1]);
  gl.drawArrays(gl.POINTS, R.ranges.C[0], R.ranges.C[1]);
  const sp = R.progs.sprite;
  gl.useProgram(sp.p);
  setCam(sp, F);
  gl.uniform1f(sp.u.uMirror, 1);
  gl.uniform1f(sp.u.uPlaneY, FX.planeY);
  drawSprites(F.sprites.back, sp, F);
  drawSprites(F.sprites.front, sp, F);
  gl.uniform1f(sp.u.uMirror, 0);
  fxDrawShards(F, true, X.refl.h / 2);
  gl.disable(gl.BLEND);
  fxPass(FX.progs.down13, X.refl, X.reflB, (uu, src) => gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h));
  for (let i = 0; i < 2; i++) {
    fxPass(R.progs.blur, X.reflB, X.reflC, (uu, src) => gl.uniform2f(uu.uDir, 1 / src.w, 0));
    fxPass(R.progs.blur, X.reflC, X.reflB, (uu, src) => gl.uniform2f(uu.uDir, 0, 1 / src.h));
  }
  gl.useProgram(st.p);
  gl.uniform1f(u.uMirror, 0);
  gl.uniform1f(u.uDpr, R.rdpr);
  gl.uniform2f(u.uViewport, R.rw, R.rh);
}

// Пост-обробка тестової версії: блум (старий або піраміда), промені, кольорокорекція.
function fxPost(F, T, X) {
  const gl = R.gl, M = X.mip, P = FX.P, G = FX.G;
  const newK = P.bloom, oldK = 1 - P.bloom;
  const needMip = newK > 0.004 || P.rays > 0.004;
  if (oldK > 0.004) {
    const pf = R.progs.prefilter, dn = R.progs.down, bl = R.progs.blur;
    fxPass(pf, T.scene, T.half, (uu, src) => { gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h); gl.uniform1f(uu.uThreshold, F.post.threshold); gl.uniform1f(uu.uKnee, 0.35); });
    fxPass(dn, T.half, T.qa, (uu, src) => gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h));
    fxPass(bl, T.qa, T.qb, (uu, src) => gl.uniform2f(uu.uDir, 1 / src.w, 0));
    fxPass(bl, T.qb, T.qa, (uu, src) => gl.uniform2f(uu.uDir, 0, 1 / src.h));
    if (T.ea) {
      fxPass(dn, T.qa, T.ea, (uu, src) => gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h));
      fxPass(bl, T.ea, T.eb, (uu, src) => gl.uniform2f(uu.uDir, 1 / src.w, 0));
      fxPass(bl, T.eb, T.ea, (uu, src) => gl.uniform2f(uu.uDir, 0, 1 / src.h));
    }
  }
  const raysOn = P.rays > 0.004 && FX.F.lightK > 0.002;
  if (needMip) {
    fxPass(R.progs.prefilter, T.scene, M[0], (uu, src) => { gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h); gl.uniform1f(uu.uThreshold, FX.F.threshold); gl.uniform1f(uu.uKnee, 0.45); });
    const depth = newK > 0.004 ? M.length : 3;
    for (let i = 1; i < depth; i++) fxPass(FX.progs.down13, M[i - 1], M[i], (uu, src) => gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h));
    if (raysOn) {
      fxPass(FX.progs.rays, M[2], X.rays, uu => {
        gl.uniform2fv(uu.uLight, FX.F.light);
        gl.uniform1f(uu.uDensity, 0.86);
        gl.uniform1f(uu.uDecay, 0.952);
        gl.uniform1f(uu.uWeight, 0.034);
      });
    }
    if (newK > 0.004) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = M.length - 1; i > 0; i--) fxPass(FX.progs.up, M[i], M[i - 1], (uu, src) => { gl.uniform2f(uu.uTexel, 1 / src.w, 1 / src.h); gl.uniform1f(uu.uK, 1.0); });
      gl.disable(gl.BLEND);
    }
  }
  const cp = FX.progs.comp, u = cp.u;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, R.rw, R.rh);
  gl.useProgram(cp.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.scene.tex); gl.uniform1i(u.uScene, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.qa.tex); gl.uniform1i(u.uBloomA, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, (T.ea || T.qa).tex); gl.uniform1i(u.uBloomB, 2);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, M[0].tex); gl.uniform1i(u.uBloomC, 3);
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, X.rays.tex); gl.uniform1i(u.uRays, 4);
  gl.uniform1f(u.uKA, F.post.bloomA * oldK);
  gl.uniform1f(u.uKB, T.ea ? F.post.bloomB * oldK : 0);
  gl.uniform1f(u.uKC, newK > 0.004 ? 0.11 * newK : 0);
  gl.uniform1f(u.uKR, raysOn ? P.rays * FX.F.lightK : 0);
  gl.uniform3fv(u.uRayCol, [1.0, 0.86, 0.72]);
  gl.uniform1f(u.uExposure, T.scene.hdr ? F.post.exposure : 1.0);
  gl.uniform1f(u.uHDR, T.scene.hdr ? 1 : 0);
  gl.uniform1f(u.uVignette, F.post.vignette);
  gl.uniform1f(u.uGrain, F.post.grain * R.q.grain);
  gl.uniform1f(u.uTime, F.time);
  gl.uniform1f(u.uCA, F.post.ca * R.q.ca);
  gl.uniform2fv(u.uCenterUV, F.post.centerUV);
  gl.uniform2f(u.uRes, R.rw, R.rh);
  gl.uniform3fv(u.uWB, G.wb);
  gl.uniform3fv(u.uLift, G.lift);
  gl.uniform3fv(u.uGamma, G.gamma);
  gl.uniform3fv(u.uGain, G.gain);
  gl.uniform3fv(u.uSh, G.sh);
  gl.uniform3fv(u.uHi, G.hi);
  gl.uniform1f(u.uSat, G.sat);
  gl.uniform1f(u.uCon, G.con);
  gl.uniform1f(u.uGradeK, P.grade);
  drawFull(cp);
  gl.activeTexture(gl.TEXTURE0);
}

// Плавні переходи ефектів, світло для променів, туман і площина: раз на кадр перед рендером.
function fxUpdate(F, b, dt) {
  const k = S.reduced ? 1 : 1 - Math.exp(-dt * 5);
  ['inst', 'refl', 'depth', 'bloom', 'rays', 'grade'].forEach(key => { FX.P[key] = mix(FX.P[key], fxOn(key) ? 1 : 0, k); });
  const tgt = GRADES[FX.on.grade ? FX.grade : 'neutral'], G = FX.G;
  ['wb', 'lift', 'gamma', 'gain', 'sh', 'hi'].forEach(key => { for (let i = 0; i < 3; i++) G[key][i] = mix(G[key][i], tgt[key][i], k); });
  G.sat = mix(G.sat, tgt.sat, k); G.con = mix(G.con, tgt.con, k);
  const hdr = !!(R.T && R.T.scene.hdr);
  FX.F.threshold = hdr ? 0.62 : 0.55;
  // джерело світла: ядро галактики, на рівні Цифрової Землі Сонце
  const Lw = isEarthLevel() || S.system === SOLAR ? SOLAR.p : [0, 0, 0];
  const q = project(Lw, b);
  let lk = 0;
  if (q) {
    const ux = q[0] / VIEW.W, uy = 1 - q[1] / VIEW.H;
    FX.F.light = [ux, uy];
    const out = Math.max(Math.abs(ux - 0.5) - 0.5, Math.abs(uy - 0.5) - 0.5, 0);
    lk = (1 - smoothstep(0, 0.25, out)) * smoothstep(0.1, 0.9, S.form);
    if (!(isEarthLevel() || S.system === SOLAR)) lk *= 1 - 0.55 * F.selK;
  }
  FX.F.lightK = mix(FX.F.lightK, lk, S.reduced ? 1 : 1 - Math.exp(-dt * 6));
  const core = smoothstep(0.08, 0.8, S.form) * (1 - 0.5 * F.selK);
  FX.F.glow = [0.05 * core, 0.038 * core, 0.03 * core];
  FX.F.planeK = smoothstep(2, 9, b.eye[1] - FX.planeY) * smoothstep(0.05, 0.6, S.form) * smoothstep(60, 120, F.focus);
  FX.F.fogNear = F.focus * 0.62;
  FX.F.fogFar = F.focus * 1.75 + 12;
}
