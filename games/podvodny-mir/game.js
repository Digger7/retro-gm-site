/* ═══════════════════════════════════════════════════════════════
   «ПОДВОДНЫЙ МИР» — трёхмерная ретро-аркада.
   Собственный мини-движок на WebGL (без внешних зависимостей):
   256×192, палитра ZX Spectrum, туман воды, чиптюн-музыка.
   Героиня — прекрасная русалка Нерита: плавает среди красочных кораллов
   и рифов, собирает сокровища со дна, рубит акул и морских тварей
   мечом, а в конце каждой из 8 глав ждёт босс — от Акулы-Пожирателя
   до Владыки Глубин.
   ═══════════════════════════════════════════════════════════════ */
'use strict';

/* ── палитра ZX Spectrum ─────────────────────────────────────── */
const P = {
  black: '#000000', blue: '#0044ff', red: '#ff0000', mag: '#ff00ff',
  green: '#00ff00', cyan: '#00ffff', yel: '#ffff00', white: '#ffffff',
  dblue: '#0000aa', dred: '#aa0000', dgreen: '#00aa00', dcyan: '#00aaaa',
  dyel: '#aaaa00', dmag: '#aa00aa', grey: '#555555', lgrey: '#aaaaaa',
  skin: '#ffcc88', brown: '#aa6622', dbrown: '#553311', pink: '#ff88aa',
  tgreen: '#22cc44', sand: '#cc9944', dsand: '#886622',
};
function hex3(h) {
  return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
}
const RGB = {};
for (const k in P) RGB[k] = hex3(P[k]);

const W = 256, H = 192, HUD_H = 18;
const HALF = 58;                 // половина мира (границы рифа ±58)
const WATER_Y = 26;              // уровень воды
const FOG_DENSITY = 0.022;

/* ── канвас + масштаб ────────────────────────────────────────── */
const cv = document.getElementById('c');
const hud = document.getElementById('hud');
const hcx = hud.getContext('2d');
cv.width = W; cv.height = H; hud.width = W; hud.height = H;

let SCALE = 2;
/* сенсорный режим: экранные кнопки вместо клавиатуры */
const IS_TOUCH = (() => {
  const q = /[?&]touch=(1|0)/.exec(location.search);
  if (q) return q[1] === '1';
  return (window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints || 0) > 0;
})();
function fit() {
  const aw = window.innerWidth || W, ah = window.innerHeight || H;
  const portrait = ah >= aw;
  /* в портретной ориентации оставляем полосу под джойстик и кнопки */
  /* полосу под геймпад отмеряет сам модуль (в ландшафте — 0) */
  const reserve = (IS_TOUCH && portrait) ? ((window.__retroPad && window.__retroPad.height) || 0) : 0;
  document.body.style.paddingBottom = reserve ? reserve + 'px' : '';
  const s = Math.max(0.25, Math.min(aw / W, (ah - reserve) / H));
  SCALE = s;
  cv.style.width = (W * s) + 'px'; cv.style.height = (H * s) + 'px';
  hud.style.width = (W * s) + 'px'; hud.style.height = (H * s) + 'px';
}
window.addEventListener('resize', fit);
fit();

/* ── WebGL: мини-движок ──────────────────────────────────────── */
/* preserveDrawingBuffer: обложка (make-cover) читает канвас через drawImage */
const gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true })
        || cv.getContext('experimental-webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });

const VS = `
attribute vec3 aPos; attribute vec3 aNormal; attribute vec3 aColor;
uniform mat4 uMVP; uniform mat4 uModel;
varying vec3 vN; varying vec3 vC; varying float vD;
uniform vec3 uCam;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vN = mat3(uModel) * aNormal;
  vC = aColor;
  vD = length(wp.xyz - uCam);
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;
const FS = `
precision mediump float;
varying vec3 vN; varying vec3 vC; varying float vD;
uniform vec3 uFog; uniform float uDensity; uniform float uAlpha;
void main() {
  vec3 n = normalize(vN);
  float l = abs(dot(n, vec3(0.35, 0.9, 0.25))) * 0.55 + 0.55;
  vec3 col = vC * l;
  float f = clamp(1.0 - exp(-vD * uDensity), 0.0, 1.0);
  col = mix(col, uFog, f);
  gl_FragColor = vec4(col, uAlpha);
}`;

let prog = null, loc = {}, ok3D = !!gl;
function initGL() {
  function sh(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s);
    return s;
  }
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw gl.getProgramInfoLog(prog);
  gl.useProgram(prog);
  loc.aPos = gl.getAttribLocation(prog, 'aPos');
  loc.aNormal = gl.getAttribLocation(prog, 'aNormal');
  loc.aColor = gl.getAttribLocation(prog, 'aColor');
  loc.uMVP = gl.getUniformLocation(prog, 'uMVP');
  loc.uModel = gl.getUniformLocation(prog, 'uModel');
  loc.uCam = gl.getUniformLocation(prog, 'uCam');
  loc.uFog = gl.getUniformLocation(prog, 'uFog');
  loc.uDensity = gl.getUniformLocation(prog, 'uDensity');
  loc.uAlpha = gl.getUniformLocation(prog, 'uAlpha');
  gl.enable(gl.DEPTH_TEST);
  /* двусторонняя отрисовка: плавники, медузы и вода видны с любой стороны */
}
if (gl) {
  try { initGL(); } catch (e) { ok3D = false; }
  /* потеря контекста (реальные браузеры и headless-GPU): гасим и восстанавливаем */
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok3D = false; });
  cv.addEventListener('webglcontextrestored', () => {
    try {
      initGL();
      buildMeshes();
      buildStaticWorld(game.level, 1337 + game.level * 7919);
      ok3D = true;
    } catch (e) { ok3D = false; }
  });
}

/* ── матрицы (column-major) ──────────────────────────────────── */
function mIdent() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); }
function mMul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
function mTrans(x, y, z) { const m = mIdent(); m[12] = x; m[13] = y; m[14] = z; return m; }
function mScale(x, y, z) { const m = mIdent(); m[0] = x; m[5] = y; m[10] = z; return m; }
function mRotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]); }
function mRotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]); }
function mRotZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]); }
function mPersp(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f;
  m[10] = (far + near) / (near - far); m[11] = -1;
  m[14] = 2 * far * near / (near - far);
  return m;
}
function mLookAt(eye, tgt, up) {
  const z = norm3(sub3(eye, tgt));
  const x = norm3(cross3(up, z));
  const y = cross3(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot3(x, eye), -dot3(y, eye), -dot3(z, eye), 1,
  ]);
}
function sub3(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function cross3(a, b) { return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
function dot3(a, b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function norm3(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0]/l, v[1]/l, v[2]/l]; }

/* ── меши: примитивы ─────────────────────────────────────────── */
function mesh(pos, nrm, idx, color) {
  const p = new Float32Array(pos), n = new Float32Array(nrm);
  const m = {
    vbo: null, nbo: null, cbo: null, ibo: null,
    count: idx ? idx.length : p.length / 3,
    _data: { p, n, idx: idx ? new Uint16Array(idx) : null },
  };
  if (!gl) return m; // без WebGL — заглушка (данные нужны для bake статики)
  m.vbo = gl.createBuffer(); m.nbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
  gl.bufferData(gl.ARRAY_BUFFER, p, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.nbo);
  gl.bufferData(gl.ARRAY_BUFFER, n, gl.STATIC_DRAW);
  if (color) {
    m.cbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, m.cbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(color), gl.STATIC_DRAW);
  }
  if (idx) {
    m.ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m._data.idx, gl.STATIC_DRAW);
  }
  return m;
}

function boxMesh(w, h, d) {
  const x = w / 2, y = h / 2, z = d / 2;
  const pos = [], nrm = [], idx = [];
  const faces = [
    [[-x,-y, z], [ x,-y, z], [ x, y, z], [-x, y, z], [0,0,1]],
    [[ x,-y,-z], [-x,-y,-z], [-x, y,-z], [ x, y,-z], [0,0,-1]],
    [[ x,-y, z], [ x,-y,-z], [ x, y,-z], [ x, y, z], [1,0,0]],
    [[-x,-y,-z], [-x,-y, z], [-x, y, z], [-x, y,-z], [-1,0,0]],
    [[-x, y, z], [ x, y, z], [ x, y,-z], [-x, y,-z], [0,1,0]],
    [[-x,-y,-z], [ x,-y,-z], [ x,-y, z], [-x,-y, z], [0,-1,0]],
  ];
  for (const f of faces) {
    const b = pos.length / 3;
    for (let i = 0; i < 4; i++) { pos.push(...f[i]); nrm.push(...f[4]); }
    idx.push(b, b+1, b+2, b, b+2, b+3);
  }
  return mesh(pos, nrm, idx);
}

function cylMesh(rTop, rBot, hgt, seg, capTop, capBot) {
  const pos = [], nrm = [], idx = [];
  const hy = hgt / 2;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const b = pos.length / 3;
    // боковая грань (два треугольника), наружу
    pos.push(rBot*c0, -hy, rBot*s0,  rTop*c1, hy, rTop*s1,  rBot*c1, -hy, rBot*s1);
    pos.push(rBot*c0, -hy, rBot*s0,  rTop*c0, hy, rTop*s0,  rTop*c1, hy, rTop*s1);
    const n = norm3([c0 + c1, 0, s0 + s1]);
    for (let k = 0; k < 6; k++) nrm.push(...n);
    idx.push(b, b+1, b+2, b+3, b+4, b+5);
    if (capTop && rTop > 0) {
      const t = pos.length / 3;
      pos.push(0, hy, 0,  rTop*c1, hy, rTop*s1,  rTop*c0, hy, rTop*s0);
      nrm.push(0,1,0, 0,1,0, 0,1,0);
      idx.push(t, t+1, t+2);
    }
    if (capBot && rBot > 0) {
      const t = pos.length / 3;
      pos.push(0, -hy, 0,  rBot*c0, -hy, rBot*s0,  rBot*c1, -hy, rBot*s1);
      nrm.push(0,-1,0, 0,-1,0, 0,-1,0);
      idx.push(t, t+1, t+2);
    }
  }
  return mesh(pos, nrm, idx);
}

function sphereMesh(r, lat, lon) {
  const pos = [], nrm = [], idx = [];
  for (let i = 0; i <= lat; i++) {
    const phi = (i / lat) * Math.PI;
    for (let j = 0; j <= lon; j++) {
      const th = (j / lon) * Math.PI * 2;
      const x = Math.sin(phi) * Math.cos(th), y = Math.cos(phi), z = Math.sin(phi) * Math.sin(th);
      pos.push(r * x, r * y, r * z); nrm.push(x, y, z);
    }
  }
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const a = i * (lon + 1) + j, b = a + lon + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return mesh(pos, nrm, idx);
}

/* плавник/хвост: треугольник в плоскости YZ — вытянут вдоль +Z, высота вдоль +Y */
function finMesh(len, height) {
  const pos = [0,0,0,  0,height,len,  0,0,len];
  const nrm = [1,0,0, 1,0,0, 1,0,0];
  return mesh(pos, nrm);
}

/* рыба: тело-сфера (вытягивается масштабом) + хвост + спинной плавник */
const M = {};
function buildMeshes() {
  M.box = boxMesh(1, 1, 1);
  M.sphere = sphereMesh(0.5, 6, 8);
  M.cyl = cylMesh(0.5, 0.5, 1, 8, true, true);
  M.cone = cylMesh(0.02, 0.5, 1, 8, false, true);
  M.fin = finMesh(1, 0.7);
  M.quad = (function () { // большой плоский квадрат (вода, пол) в XZ
    const p = [-0.5,0,-0.5, 0.5,0,-0.5, 0.5,0,0.5, -0.5,0,0.5];
    const n = [0,1,0, 0,1,0, 0,1,0, 0,1,0];
    return mesh(p, n, [0,1,2, 0,2,3]);
  })();
  M.ring = (function () { // плоское кольцо-волна удара меча (в XZ)
    const p = [], n = [], ix = [];
    const seg = 16, r0 = 0.8, r1 = 1;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const b = p.length / 3;
      p.push(r0*Math.cos(a0),0,r0*Math.sin(a0), r1*Math.cos(a0),0,r1*Math.sin(a0), r1*Math.cos(a1),0,r1*Math.sin(a1));
      p.push(r0*Math.cos(a0),0,r0*Math.sin(a0), r1*Math.cos(a1),0,r1*Math.sin(a1), r0*Math.cos(a1),0,r0*Math.sin(a1));
      for (let k = 0; k < 6; k++) n.push(0,1,0);
      ix.push(b,b+1,b+2, b+3,b+4,b+5);
    }
    return mesh(p, n, ix);
  })();
  M.ray = (function () { // столб света: вертикальная плоскость от дна (y=0) вверх (y=1)
    const p = [-0.5,0,0, 0.5,0,0, 0.5,1,0, -0.5,1,0];
    const n = [0,0,1, 0,0,1, 0,0,1, 0,0,1];
    return mesh(p, n, [0,1,2, 0,2,3]);
  })();
}
buildMeshes();

/* ── статический мир (песок + кораллы + рифы), запечённый меш ── */
let staticMesh = null;
let shipwreck = [];   // части корабля для уровня 5 (рисуется динамически)
let rays = [];        // столбы света с поверхности (позиции уровня)

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* добавляет примитив в буфер статического мира с цветом вершин */
function bake(prim, mtx, col) {
  const pos = prim._data.p, nrm = prim._data.n, idx = prim._data.idx;
  /* индексированные меши (сфера) разворачиваем в треугольники по idx —
     иначе сырые вершины сетки склеятся в мусорные треугольники */
  const nVerts = idx ? idx.length : pos.length / 3;
  for (let k = 0; k < nVerts; k++) {
    const i = (idx ? idx[k] : k) * 3;
    const x = pos[i], y = pos[i+1], z = pos[i+2];
    const wx = mtx[0]*x + mtx[4]*y + mtx[8]*z + mtx[12];
    const wy = mtx[1]*x + mtx[5]*y + mtx[9]*z + mtx[13];
    const wz = mtx[2]*x + mtx[6]*y + mtx[10]*z + mtx[14];
    staticPos.push(wx, wy, wz);
    const nx = mtx[0]*nrm[i] + mtx[4]*nrm[i+1] + mtx[8]*nrm[i+2];
    const ny = mtx[1]*nrm[i] + mtx[5]*nrm[i+1] + mtx[9]*nrm[i+2];
    const nz = mtx[2]*nrm[i] + mtx[6]*nrm[i+1] + mtx[10]*nrm[i+2];
    const nn = norm3([nx, ny, nz]);
    staticNrm.push(nn[0], nn[1], nn[2]);
    staticCol.push(col[0], col[1], col[2]);
  }
}
let staticPos = [], staticNrm = [], staticCol = [];

function buildStaticWorld(levelIdx, seed) {
  staticPos = []; staticNrm = []; staticCol = [];
  const rnd = mulberry32(seed);
  shipwreck = [];
  rays = [];

  /* Песчаное дно: сетка 24×24; высота — общая функция координат,
     поэтому углы соседних клеток совпадают и щелей между тайлами нет */
  const N = 24, cell = (HALF * 2 + 8) / N;
  const sandH = (x, z) => 0.4 * Math.sin(x * 0.15) * Math.cos(z * 0.13)
                       + 0.1 * Math.sin(x * 0.9 + z * 0.7);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = -HALF - 4 + i * cell, z0 = -HALF - 4 + j * cell;
    const x1 = x0 + cell, z1 = z0 + cell;
    const yA = sandH(x0, z0), yB = sandH(x1, z0);
    const yC = sandH(x1, z1), yD = sandH(x0, z1);
    const shade = rnd();
    const col = shade < 0.12 ? RGB.dsand : (shade < 0.5 ? RGB.sand : RGB.dyel);
    const p = [
      x0, yA, z0,  x1, yC, z1,  x1, yB, z0,
      x0, yA, z0,  x0, yD, z1,  x1, yC, z1,
    ];
    for (let k = 0; k < 6; k++) {
      staticPos.push(p[k*3], p[k*3+1], p[k*3+2]);
      staticNrm.push(0, 1, 0);
      staticCol.push(col[0], col[1], col[2]);
    }
  }

  /* Кораллы: ветвящиеся (цилиндры), веер (конус), мозг (сфера), трубочки */
  const coralCols = [RGB.mag, RGB.cyan, RGB.yel, RGB.green, RGB.red, RGB.pink, RGB.white, RGB.dmag];
  const nCorals = 70 + levelIdx * 6;
  for (let c = 0; c < nCorals; c++) {
    const x = (rnd() * 2 - 1) * (HALF - 4), z = (rnd() * 2 - 1) * (HALF - 4);
    if (Math.hypot(x, z) < 6) continue;   // не заспамим стартовую точку
    const col = coralCols[(rnd() * coralCols.length) | 0];
    const kind = rnd();
    if (kind < 0.4) {
      /* ветвистый коралл: ствол + 2-3 ветки */
      const h = 1.6 + rnd() * 2.6;
      bake(M.cyl, mMul(mTrans(x, h / 2, z), mScale(0.35, h, 0.35)), col);
      const branches = 2 + ((rnd() * 2) | 0);
      for (let b = 0; b < branches; b++) {
        const a = rnd() * Math.PI * 2, tilt = 0.4 + rnd() * 0.5;
        const bh = h * (0.45 + rnd() * 0.35);
        const mx = mMul(mTrans(x, h * (0.5 + rnd() * 0.3), z),
          mMul(mRotZ(tilt), mMul(mRotY(a), mScale(0.22, bh, 0.22))));
        bake(M.cyl, mx, col);
      }
    } else if (kind < 0.65) {
      /* веер-конус */
      const h = 1.2 + rnd() * 1.8;
      bake(M.cone, mMul(mTrans(x, h / 2, z), mMul(mRotY(rnd() * 3), mScale(1.4 + rnd(), h, 0.5))), col);
    } else if (kind < 0.85) {
      /* коралл-мозг */
      const r = 0.8 + rnd() * 1.2;
      bake(M.sphere, mMul(mTrans(x, r * 0.35, z), mScale(r * 1.4, r * 0.8, r * 1.4)), col);
    } else {
      /* трубочки-анемоны */
      const n = 3 + ((rnd() * 3) | 0);
      for (let t = 0; t < n; t++) {
        const ox = (rnd() - 0.5) * 1.2, oz = (rnd() - 0.5) * 1.2;
        const h = 0.5 + rnd() * 0.9;
        bake(M.cyl, mMul(mTrans(x + ox, h / 2, z + oz), mScale(0.18, h, 0.18)), col);
      }
    }
  }

  /* Камни-рифы */
  const rockCols = [RGB.grey, RGB.dblue, RGB.lgrey, RGB.dbrown];
  for (let r = 0; r < 26 + levelIdx * 2; r++) {
    const x = (rnd() * 2 - 1) * (HALF - 2), z = (rnd() * 2 - 1) * (HALF - 2);
    const s = 1 + rnd() * 3.4;
    const col = rockCols[(rnd() * rockCols.length) | 0];
    bake(M.sphere, mMul(mTrans(x, s * 0.25, z), mScale(s * 1.5, s, s * 1.3)), col);
  }

  /* Водоросли (ламинария) — тонкие зелёные цилиндры */
  const nKelp = 14 + levelIdx * 3;
  for (let k = 0; k < nKelp; k++) {
    const x = (rnd() * 2 - 1) * (HALF - 3), z = (rnd() * 2 - 1) * (HALF - 3);
    const h = 3 + rnd() * 5;
    const col = rnd() < 0.5 ? RGB.dgreen : RGB.tgreen;
    bake(M.cyl, mMul(mTrans(x, h / 2, z), mMul(mRotZ((rnd() - 0.5) * 0.25), mScale(0.16, h, 0.16))), col);
  }

  /* Столбы света с поверхности — мягкие лучи, пробивающиеся сквозь толщу воды */
  for (let i = 0; i < 12; i++) {
    rays.push({
      x: (rnd() * 2 - 1) * (HALF - 6),
      z: (rnd() * 2 - 1) * (HALF - 6),
      w: 2.4 + rnd() * 3.6,
      rot: rnd() * Math.PI,
      tilt: (rnd() - 0.5) * 0.28,
      a: 0.05 + rnd() * 0.05,
      ph: rnd() * 6.28,
    });
  }

  /* Уровень 5 — затонувший корабль */
  if (levelIdx === 4) {
    const sx = 10, sz = -14;
    const hullCol = RGB.dbrown, mastCol = RGB.brown;
    shipwreck.push({ mesh: M.box, mtx: mMul(mTrans(sx, 1.2, sz), mScale(9, 2.4, 3.4)), col: hullCol });
    shipwreck.push({ mesh: M.box, mtx: mMul(mTrans(sx - 4.5, 2.6, sz), mRotZ(0.5), mScale(2.6, 2, 3)), col: hullCol });
    shipwreck.push({ mesh: M.cyl, mtx: mMul(mTrans(sx + 1, 5, sz), mRotZ(0.18), mScale(0.4, 7, 0.4)), col: mastCol });
    shipwreck.push({ mesh: M.fin, mtx: mMul(mTrans(sx + 1, 7.5, sz), mRotY(0.4), mScale(3, 1, 2)), col: RGB.lgrey });
    shipwreck.push({ mesh: M.box, mtx: mMul(mTrans(sx + 3.4, 0.5, sz + 2.6), mRotY(0.7), mScale(2.2, 1, 1)), col: hullCol });
  }

  if (staticMesh && gl && staticMesh.vbo) {
    gl.deleteBuffer(staticMesh.vbo); gl.deleteBuffer(staticMesh.nbo); gl.deleteBuffer(staticMesh.cbo);
  }
  staticMesh = mesh(staticPos, staticNrm, null, staticCol);
  return { corals: nCorals, rocks: 26 + levelIdx * 2, kelp: nKelp };
}

/* ── отрисовка ───────────────────────────────────────────────── */
const proj = mPersp(1.15, W / H, 0.1, 220);
let viewM = mIdent(), camPos = [0, 8, -10];

function bindMesh(m, useColor) {
  gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
  gl.enableVertexAttribArray(loc.aPos);
  gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.nbo);
  gl.enableVertexAttribArray(loc.aNormal);
  gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 0, 0);
  if (useColor && m.cbo) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.cbo);
    gl.enableVertexAttribArray(loc.aColor);
    gl.vertexAttribPointer(loc.aColor, 3, gl.FLOAT, false, 0, 0);
  } else {
    gl.disableVertexAttribArray(loc.aColor);
  }
  if (m.ibo) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
}

function draw(m, model, colRGB, alpha) {
  if (!ok3D) return;
  const mv = mMul(viewM, model);
  gl.uniformMatrix4fv(loc.uMVP, false, mMul(proj, mv));
  gl.uniformMatrix4fv(loc.uModel, false, model);
  if (alpha !== undefined && alpha < 1) {
    gl.disableVertexAttribArray(loc.aColor);
    gl.vertexAttrib3f(loc.aColor, colRGB[0], colRGB[1], colRGB[2]);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.uniform1f(loc.uAlpha, alpha);
    bindMeshNoColor(m);
    if (m.ibo) gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    else gl.drawArrays(gl.TRIANGLES, 0, m.count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  } else {
    gl.uniform1f(loc.uAlpha, 1);
    if (m.cbo) {
      bindMesh(m, true);
      if (m.ibo) gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, m.count);
    } else {
      gl.disableVertexAttribArray(loc.aColor);
      gl.vertexAttrib3f(loc.aColor, colRGB[0], colRGB[1], colRGB[2]);
      bindMesh(m, false);
      if (m.ibo) gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
  }
}
function bindMeshNoColor(m) {
  gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
  gl.enableVertexAttribArray(loc.aPos);
  gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.nbo);
  gl.enableVertexAttribArray(loc.aNormal);
  gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 0, 0);
  if (m.ibo) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
}

/* composite-объект: список частей {mesh, mtx?, pos, rotY, rotX, rotZ, scale, col, alpha} */
function drawParts(parts, baseMtx) {
  for (const p of parts) {
    let m = baseMtx;
    if (p.mtx) m = mMul(m, p.mtx);
    if (p.pos) m = mMul(m, mTrans(p.pos[0], p.pos[1], p.pos[2]));
    if (p.rotY) m = mMul(m, mRotY(p.rotY));
    if (p.rotX) m = mMul(m, mRotX(p.rotX));
    if (p.rotZ) m = mMul(m, mRotZ(p.rotZ));
    if (p.scale) m = mMul(m, mScale(p.scale[0], p.scale[1], p.scale[2]));
    draw(p.mesh, m, p.col, p.alpha);
  }
}

/* ── модели существ ──────────────────────────────────────────── */
/* Все «модели» — функции, возвращающие список частей в локальных координатах.
   baseMtx = world-матрица (позиция + поворот). */

function modelMermaid(t, swing, move) {
  /* Русалка Нерита: длинные огненные волосы, ракушки-топ, золотой пояс и
     изумрудный рыбий хвост с плавником. В покое она мягко парит, а в
     движении хвост, плавник и локоны работают сильнее и размашистее.
     Правая рука с мечом делает замах вокруг плеча, как и раньше. */
  const mv = move === undefined ? 0.4 : move;   // 0 — парит, 1 — плывёт во весь дух
  const skin = RGB.skin, hair = RGB.red, hairD = RGB.dred;
  const parts = [];

  /* корпус, шея, ракушки-топ с жемчужиной */
  parts.push({ mesh: M.sphere, pos: [0, 0.12, 0], scale: [0.46, 0.58, 0.34], col: skin });
  parts.push({ mesh: M.sphere, pos: [0, 0.4, 0], scale: [0.22, 0.24, 0.22], col: skin });
  parts.push({ mesh: M.sphere, pos: [-0.11, 0.22, 0.15], scale: [0.2, 0.17, 0.12], col: RGB.pink });
  parts.push({ mesh: M.sphere, pos: [0.11, 0.22, 0.15], scale: [0.2, 0.17, 0.12], col: RGB.pink });
  parts.push({ mesh: M.sphere, pos: [0, 0.22, 0.21], scale: [0.09, 0.09, 0.07], col: RGB.yel });
  /* золотой пояс на стыке с хвостом */
  parts.push({ mesh: M.sphere, pos: [0, -0.1, 0], scale: [0.58, 0.13, 0.42], col: RGB.yel });
  parts.push({ mesh: M.sphere, pos: [0, -0.1, 0.2], scale: [0.14, 0.14, 0.1], col: RGB.cyan });

  /* голова, глаза (изредка моргают), улыбка */
  const blink = (t % 4.3) > 4.12 ? 0.25 : 1;
  parts.push({ mesh: M.sphere, pos: [0, 0.64, 0.02], scale: [0.42, 0.46, 0.42], col: skin });
  parts.push({ mesh: M.sphere, pos: [-0.09, 0.66, 0.21], scale: [0.07, 0.09 * blink, 0.05], col: RGB.black });
  parts.push({ mesh: M.sphere, pos: [0.09, 0.66, 0.21], scale: [0.07, 0.09 * blink, 0.05], col: RGB.black });
  parts.push({ mesh: M.box, pos: [0, 0.52, 0.21], scale: [0.1, 0.035, 0.03], col: RGB.red });
  /* пышная шапка волос, чёлка и цветок-ракушка сбоку */
  parts.push({ mesh: M.sphere, pos: [0, 0.78, -0.03], scale: [0.5, 0.38, 0.52], col: hair });
  parts.push({ mesh: M.sphere, pos: [-0.16, 0.7, 0.15], scale: [0.2, 0.26, 0.16], col: hair });
  parts.push({ mesh: M.sphere, pos: [0.16, 0.7, 0.15], scale: [0.2, 0.26, 0.16], col: hair });
  parts.push({ mesh: M.sphere, pos: [0.24, 0.82, 0.02], scale: [0.14, 0.14, 0.14], col: RGB.pink });
  parts.push({ mesh: M.sphere, pos: [0.24, 0.82, 0.08], scale: [0.07, 0.07, 0.07], col: RGB.yel });

  /* струящиеся локоны: три пряди по три сегмента, колышутся волной */
  const hairX = [-0.19, 0, 0.19];
  const hairPh = [0, 1.1, 2.2];
  for (let s = 0; s < 3; s++) {
    for (let k = 0; k < 3; k++) {
      const f = (k + 1) / 3;
      const sway = Math.sin(t * (2.2 + mv * 1.6) - k * 0.9 + hairPh[s]) * (0.04 + 0.06 * k) * (0.7 + mv * 0.7);
      const lift = Math.cos(t * 1.8 - k * 0.7 + hairPh[s]) * 0.03 * k;
      parts.push({
        mesh: M.sphere,
        pos: [hairX[s] * (1 - f * 0.3) + sway, 0.68 - f * 0.26 + lift, -0.14 - f * (0.24 + mv * 0.06)],
        scale: [0.2 - f * 0.05, 0.22 - f * 0.04, 0.32],
        col: s === 1 ? hairD : hair,
      });
    }
  }

  /* хвост: цепочка сегментов, по которой бежит волна (слева-направо) */
  const phase = t * (3.0 + mv * 2.4);
  const tailCols = [RGB.dcyan, RGB.cyan, RGB.cyan, RGB.tgreen, RGB.tgreen, RGB.dcyan];
  const tailN = 6;
  let tipX = 0, tipY = 0, tipZ = 0;
  for (let i = 0; i < tailN; i++) {
    const f = i / (tailN - 1);
    const amp = (0.03 + f * 0.13) * (0.55 + mv * 0.75);
    const x = Math.sin(phase - i * 0.78) * amp;
    const y = -0.14 - i * 0.145;
    const z = -0.02 - f * 0.12;
    const r = 0.34 - f * 0.19;
    parts.push({ mesh: M.sphere, pos: [x, y, z], scale: [r * 2, 0.36, r * 2 * 0.92], col: tailCols[i] });
    if (i === tailN - 1) { tipX = x; tipY = y; tipZ = z; }
  }
  /* плавник-хвост: две лопасти, взмахивают в такт волне */
  const wag = Math.sin(phase - (tailN - 1) * 0.78);
  const flukeY = tipY - 0.1;
  parts.push({ mesh: M.sphere, pos: [tipX, flukeY, tipZ - 0.08], scale: [0.2, 0.16, 0.26], col: RGB.tgreen });
  parts.push({ mesh: M.sphere, pos: [tipX + 0.2, flukeY - 0.02, tipZ - 0.14], rotY: 0.62 + wag * 0.22, scale: [0.52, 0.08, 0.36], col: RGB.tgreen });
  parts.push({ mesh: M.sphere, pos: [tipX - 0.2, flukeY - 0.02, tipZ - 0.14], rotY: -0.62 + wag * 0.22, scale: [0.52, 0.08, 0.36], col: RGB.cyan });
  /* маленький спинной плавничок на поясе */
  parts.push({ mesh: M.fin, pos: [0, -0.2, -0.02], rotY: Math.PI, scale: [1, 0.34, 0.38], col: RGB.pink });

  /* левая рука изящно отведена в сторону и плавно покачивается */
  const armL = mMul(mTrans(-0.3, 0.32, 0),
    mMul(mRotZ(-0.5 - Math.sin(t * 1.9) * 0.12), mRotX(0.55 + Math.sin(t * 2.1) * 0.18 - swing * 0.6)));
  parts.push({ mesh: M.sphere, mtx: armL, pos: [0, -0.18, 0], scale: [0.14, 0.42, 0.14], col: skin });
  parts.push({ mesh: M.sphere, mtx: armL, pos: [0, -0.42, 0], scale: [0.15, 0.15, 0.15], col: skin });

  /* правая рука с мечом: рукоять в ладони, клинок с блеском и остриём;
     замах вокруг плеча — из покоя вперёд-вверх только во время удара */
  const armA = 0.6 - swing * 2.4;
  const shoulder = mMul(mTrans(0.33, 0.32, 0), mRotX(armA));
  parts.push({ mesh: M.sphere, mtx: shoulder, pos: [0, -0.2, 0], scale: [0.14, 0.42, 0.14], col: skin });
  parts.push({ mesh: M.sphere, mtx: shoulder, pos: [0, -0.43, 0], scale: [0.15, 0.15, 0.15], col: skin });
  parts.push({ mesh: M.sphere, mtx: shoulder, pos: [0, -0.25, 0], scale: [0.12, 0.12, 0.12], col: RGB.yel });      // навершие
  parts.push({ mesh: M.box, mtx: shoulder, pos: [0, -0.37, 0], scale: [0.08, 0.22, 0.08], col: RGB.brown });      // рукоять
  parts.push({ mesh: M.box, mtx: shoulder, pos: [0, -0.5, 0], scale: [0.36, 0.08, 0.12], col: RGB.yel });          // гарда
  parts.push({ mesh: M.box, mtx: shoulder, pos: [0, -0.98, 0], scale: [0.13, 0.9, 0.06], col: RGB.lgrey });        // клинок
  parts.push({ mesh: M.box, mtx: shoulder, pos: [0, -0.98, 0.035], scale: [0.04, 0.86, 0.02], col: RGB.white });   // блеск грани
  parts.push({ mesh: M.cone, mtx: shoulder, pos: [0, -1.54, 0], rotZ: Math.PI, scale: [0.13, 0.22, 0.06], col: RGB.white }); // остриё
  return parts;
}

function modelFish(t, col, size) {
  /* рыбка лицом вдоль +Z: тело + хвост + спинной плавник, хвост покачивается */
  const wag = Math.sin(t * 8) * 0.5;
  return [
    { mesh: M.sphere, scale: [size * 0.7, size, size * 1.6], col },
    { mesh: M.fin, pos: [0, 0, -size * 0.8], rotY: Math.PI + wag, scale: [1, size * 1.3, size * 0.9], col },
    { mesh: M.fin, pos: [0, size * 0.35, 0], rotX: -Math.PI / 2 + 0.35, scale: [1, size * 0.7, size * 0.8], col },
  ];
}

function modelShark(t, col, size) {
  const wag = Math.sin(t * 5) * 0.3;
  return [
    { mesh: M.sphere, scale: [size * 0.8, size * 0.9, size * 2.4], col },
    { mesh: M.sphere, pos: [0, -size * 0.25, 0], scale: [size * 0.7, size * 0.5, size * 2], col: RGB.white }, // брюхо
    { mesh: M.fin, pos: [0, 0, -size * 1.2], rotY: Math.PI + wag, scale: [1, size * 1.4, size * 1.1], col },
    { mesh: M.fin, pos: [0, size * 0.45, -size * 0.1], rotX: -Math.PI / 2 + 0.3, scale: [1, size * 0.8, size * 0.9], col }, // спинной
    { mesh: M.fin, pos: [size * 0.4, -size * 0.1, size * 0.3], rotY: Math.PI / 2 - 0.35, rotZ: -0.25, scale: [1, size * 0.45, size * 0.7], col },
    { mesh: M.fin, pos: [-size * 0.4, -size * 0.1, size * 0.3], rotY: -Math.PI / 2 + 0.35, rotZ: 0.25, scale: [1, size * 0.45, size * 0.7], col },
    { mesh: M.box, pos: [0, -size * 0.15, size * 1.1], scale: [size * 0.4, size * 0.2, size * 0.8], col: RGB.white }, // челюсть
  ];
}

function modelJelly(t, col, size) {
  const pulse = 1 + Math.sin(t * 3) * 0.15;
  const parts = [
    { mesh: M.sphere, pos: [0, size * 0.2, 0], scale: [size * 1.4 * pulse, size * 0.9, size * 1.4 * pulse], col, alpha: 0.8 },
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push({
      mesh: M.cyl,
      pos: [Math.cos(a) * size * 0.5, -size * 0.5, Math.sin(a) * size * 0.5],
      rotX: Math.sin(t * 2 + i) * 0.2,
      scale: [size * 0.1, size * 1.1, size * 0.1], col, alpha: 0.7,
    });
  }
  return parts;
}

function modelOctopus(t, col, size) {
  const parts = [
    { mesh: M.sphere, pos: [0, size * 0.3, 0], scale: [size * 1.5, size * 1.3, size * 1.5], col },
    { mesh: M.sphere, pos: [size * 0.4, size * 0.5, size * 0.55], scale: [size * 0.3, size * 0.3, size * 0.3], col: RGB.white },
    { mesh: M.sphere, pos: [-size * 0.4, size * 0.5, size * 0.55], scale: [size * 0.3, size * 0.3, size * 0.3], col: RGB.white },
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sw = Math.sin(t * 3 + i * 0.8) * 0.35;
    parts.push({
      mesh: M.cyl,
      pos: [Math.cos(a) * size * 0.8, -size * 0.4, Math.sin(a) * size * 0.8],
      rotX: sw, rotZ: Math.cos(a) * 0.4,
      scale: [size * 0.28, size * 1.6, size * 0.28], col,
    });
  }
  return parts;
}

function modelCrab(t, col, size) {
  const claw = Math.sin(t * 4) * 0.3;
  const parts = [
    { mesh: M.box, scale: [size * 1.8, size * 0.9, size * 1.2], col },
    { mesh: M.sphere, pos: [size * 0.5, size * 0.5, size * 0.4], scale: [size * 0.25, size * 0.25, size * 0.25], col: RGB.black },
    { mesh: M.sphere, pos: [-size * 0.5, size * 0.5, size * 0.4], scale: [size * 0.25, size * 0.25, size * 0.25], col: RGB.black },
    { mesh: M.box, pos: [size * 1.2, 0, size * 0.3], rotY: claw, scale: [size * 0.7, size * 0.35, size * 0.35], col },
    { mesh: M.box, pos: [-size * 1.2, 0, size * 0.3], rotY: -claw, scale: [size * 0.7, size * 0.35, size * 0.35], col },
  ];
  for (let i = 0; i < 3; i++) {
    parts.push({ mesh: M.cyl, pos: [size * (0.6 + i * 0.3), -size * 0.5, -size * 0.4], rotZ: 0.6, scale: [size * 0.12, size * 0.9, size * 0.12], col });
    parts.push({ mesh: M.cyl, pos: [-size * (0.6 + i * 0.3), -size * 0.5, -size * 0.4], rotZ: -0.6, scale: [size * 0.12, size * 0.9, size * 0.12], col });
  }
  return parts;
}

function modelSquid(t, col, size) {
  const parts = [
    { mesh: M.sphere, pos: [0, 0, -size * 0.6], scale: [size * 1.1, size * 1.1, size * 2.6], col },
    { mesh: M.fin, pos: [0, 0, size * 0.4], rotY: Math.PI / 2, scale: [size * 1.4, 1, size * 1.6], col, alpha: 0.9 },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sw = Math.sin(t * 4 + i) * 0.3;
    parts.push({
      mesh: M.cyl,
      pos: [Math.cos(a) * size * 0.4, Math.sin(a) * size * 0.4, size * 1.1],
      rotX: Math.PI / 2 + sw,
      scale: [size * 0.2, size * 1.8, size * 0.2], col,
    });
  }
  return parts;
}

function modelEel(t, col, size) {
  /* мурена: цепочка сегментов, извивается */
  const parts = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const z = -i * size * 0.55;
    const x = Math.sin(t * 5 - i * 0.7) * size * 0.35;
    parts.push({ mesh: M.sphere, pos: [x, 0, z], scale: [size * (0.8 - i * 0.07), size * (0.7 - i * 0.06), size * 0.7], col });
  }
  parts.push({ mesh: M.box, pos: [0, -size * 0.1, size * 0.35], scale: [size * 0.5, size * 0.15, size * 0.4], col: RGB.white });
  return parts;
}

function modelPuffer(t, col, size) {
  const puff = 1 + Math.sin(t * 2) * 0.12;
  const parts = [
    { mesh: M.sphere, scale: [size * 1.5 * puff, size * 1.4 * puff, size * 1.5 * puff], col },
    { mesh: M.fin, pos: [0, 0, -size * 0.8], rotY: Math.PI, scale: [1, size * 0.5, size * 0.5], col }, // хвост
  ];
  /* шипы: два ортогональных кольца вокруг тела */
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    /* кольцо в плоскости XY (вертикально): rotZ наводит конус наружу */
    parts.push({
      mesh: M.cone,
      pos: [Math.cos(a) * size * 0.75, Math.sin(a) * size * 0.75, 0],
      rotZ: a - Math.PI / 2,
      scale: [size * 0.16, size * 0.55, size * 0.16], col,
    });
    /* кольцо в плоскости XZ (горизонтально): rotZ(-π/2) ставит конус вдоль +X, rotY(-a) разворачивает наружу */
    parts.push({
      mesh: M.cone,
      pos: [Math.cos(a) * size * 0.75, 0, Math.sin(a) * size * 0.75],
      rotY: -a, rotZ: -Math.PI / 2,
      scale: [size * 0.16, size * 0.55, size * 0.16], col,
    });
  }
  return parts;
}

function modelAngler(t, col, size, lureCol) {
  const bob = Math.sin(t * 2) * 0.1;
  return [
    { mesh: M.sphere, scale: [size * 1.1, size * 1.3, size * 1.6], col },
    { mesh: M.box, pos: [0, -size * 0.3, size * 0.7], scale: [size * 0.7, size * 0.25, size * 0.9], col: RGB.white }, // пасть
    { mesh: M.fin, pos: [0, 0, -size * 0.9], rotY: Math.PI + bob, scale: [1, size * 0.6, size * 0.7], col }, // хвост
    /* удочка со светящейся приманкой надо ртом (+Z) */
    { mesh: M.cyl, pos: [0, size * 1.1, size * 0.2], rotX: 0.7, scale: [size * 0.08, size * 1.2, size * 0.08], col },
    { mesh: M.sphere, pos: [0, size * 1.5, size * 0.9], scale: [size * 0.35, size * 0.35, size * 0.35], col: lureCol || RGB.yel },
  ];
}

/* ── данные уровней ──────────────────────────────────────────── */
const LEVELS = [
  { name: 'МЕЛКОВОДЬЕ',        fog: '#0066cc', treasures: 5,  enemies: 5,  boss: 'shark',   bossName: 'АКУЛА-ПОЖИРАТЕЛЬ' },
  { name: 'КОРАЛЛОВЫЙ САД',    fog: '#0055bb', treasures: 6,  enemies: 7,  boss: 'octopus',  bossName: 'ОСЬМИНОГ-БАНДИТ' },
  { name: 'ВОДОРОСЛЕВЫЕ ЗАРОСЛИ', fog: '#007744', treasures: 6, enemies: 8, boss: 'eel', bossName: 'МУРЕНА-ГРЫЗУН' },
  { name: 'КАМЕННЫЙ РИФ',      fog: '#003399', treasures: 7,  enemies: 9,  boss: 'crab',     bossName: 'КРАБ-РАЗРУШИТЕЛЬ' },
  { name: 'ЗАТОНУВШИЙ КОРАБЛЬ', fog: '#002288', treasures: 7, enemies: 10, boss: 'puffer',   bossName: 'ИГЛА-МОНСТР' },
  { name: 'ХОЛОДНОЕ ТЕЧЕНИЕ',  fog: '#004488', treasures: 8,  enemies: 11, boss: 'jelly',    bossName: 'МЕДУЗА-ТИРАН' },
  { name: 'ПРОПАСТЬ',          fog: '#001166', treasures: 8,  enemies: 12, boss: 'squid',    bossName: 'КРАКЕН' },
  { name: 'ЦАРСТВО ВЛАДЫКИ',   fog: '#000055', treasures: 9,  enemies: 14, boss: 'angler',   bossName: 'ВЛАДЫКА ГЛУБИН' },
];
const BOSS_SCALE = [3.2, 3.0, 2.6, 2.6, 2.8, 3.0, 3.4, 3.2];
const BOSS_HP = [14, 16, 15, 18, 17, 16, 20, 26];
const BOSS_SPEED = [4.6, 3.6, 4.4, 3.0, 3.4, 3.2, 4.2, 4.0];
const BOSS_COL = [RGB.grey, RGB.mag, RGB.dgreen, RGB.red, RGB.yel, RGB.cyan, RGB.dblue, RGB.dmag];
/* пауза между залпами боссов (0 — босс бьёт только тараном/маневром) */
const BOSS_FIRE_CD = [0, 2.8, 0, 3.2, 2.6, 3.0, 3.4, 2.4];

/* ── ввод ────────────────────────────────────────────────────── */
const keys = {};
let gpStartPrev = false, gpConfirmPrev = false;

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) togglePause();
  if (e.code === 'Enter' && !e.repeat) primaryAction();
  /* ПРОБЕЛ в меню/интро/финале — подтверждение (в игре это удар мечом).
     Так обещание «ПРОБЕЛ — СТАРТ» на титуле и кнопка A сенсорного пульта
     (она шлёт Space) действительно работают. */
  if (e.code === 'Space' && !e.repeat && game.state !== 'play' && game.state !== 'pause') primaryAction();
  if (e.code === 'KeyM' && !e.repeat) toggleMute();
  unlockAudio();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
/* окно потеряло фокус — не даём «залипнуть» зажатой клавише */
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
cv.addEventListener('mousedown', () => { primaryAction(); unlockAudio(); });
cv.addEventListener('touchstart', e => { primaryAction(); unlockAudio(); e.preventDefault(); }, { passive: false });

/* ── сенсорный ввод: единый геймпад каталога (web/js/touchpad.js) ──
   Он нажимает те же клавиши, что и клавиатура (настройка — window.RETRO_PAD
   в index.html), поэтому здесь только резерв полосы под кнопки. */
function keyDown(...codes) { return codes.some(c => keys[c]); }

function gpState() {
  const none = { fwd: 0, turn: 0, up: false, down: false, attack: false, start: false };
  if (!document.hasFocus()) return none;
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const p of gps) if (p && p.connected) { gp = p; break; }
  if (!gp) return none;
  const b = gp.buttons || [], ax = gp.axes || [];
  const pressed = i => !!(b[i] && b[i].pressed);
  const value = i => b[i] && typeof b[i].value === 'number' ? b[i].value : (pressed(i) ? 1 : 0);
  let fwd = Math.abs(ax[1] || 0) > 0.25 ? -ax[1] : 0;
  let turn = Math.abs(ax[0] || 0) > 0.25 ? ax[0] : 0;
  if (pressed(12)) fwd = 1;
  if (pressed(13)) fwd = -1;
  if (pressed(14)) turn = -1;
  if (pressed(15)) turn = 1;
  return {
    fwd, turn,
    up: pressed(5) || value(7) > 0.4,    // RB или RT
    down: pressed(4) || value(6) > 0.4,  // LB или LT
    attack: pressed(0),
    start: pressed(9),
  };
}

/* ── звук: WebAudio-чиптюн ───────────────────────────────────── */
let AC = null, musicGain = null, sfxGain = null;
let musicTimer = null, musicStep = 0;
let muted = false;

function applyVolume() {
  if (musicGain) musicGain.gain.value = muted ? 0 : 0.13;
  if (sfxGain) sfxGain.gain.value = muted ? 0 : 0.2;
}
function toggleMute() {
  muted = !muted;
  applyVolume();
  if (game.state === 'play') setMsg(muted ? 'ЗВУК ВЫКЛ' : 'ЗВУК ВКЛ', P.lgrey, 1.2);
}

function unlockAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    musicGain = AC.createGain(); musicGain.connect(AC.destination);
    sfxGain = AC.createGain(); sfxGain.connect(AC.destination);
    applyVolume();
    startMusic();
  } catch (e) { AC = null; }
}

function tone(freq, dur, type, when, vol, dest) {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'square';
  o.frequency.value = freq;
  const t0 = AC.currentTime + (when || 0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 1, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || musicGain);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, when, vol) {
  if (!AC) return;
  const len = Math.max(1, (AC.sampleRate * dur) | 0);
  const buf = AC.createBuffer(1, len, AC.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = AC.createBufferSource(), g = AC.createGain();
  src.buffer = buf;
  const t0 = AC.currentTime + (when || 0);
  g.gain.setValueAtTime(vol || 0.5, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(g); g.connect(sfxGain);
  src.start(t0);
}

/* морская чиптюн-петля: минорная мелодия + бас; в бою с боссом — тревожнее */
const MELODY = [220, 0, 262, 220, 196, 0, 175, 196, 220, 262, 294, 262, 220, 0, 196, 175];
const BOSS_MELODY = [220, 262, 233, 175, 220, 262, 294, 262, 233, 220, 175, 196, 220, 233, 262, 196];
const BASS = [110, 110, 87, 87, 98, 98, 110, 131];
function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!AC || muted || game.state !== 'play') return;
    const s = musicStep++;
    const urgent = !!(boss && game.bossActive);
    const mel = urgent ? BOSS_MELODY : MELODY;
    const m = mel[s % mel.length];
    if (m) tone(m, urgent ? 0.13 : 0.18, 'triangle', 0, 0.9);
    const bassStep = urgent ? 1 : 2;
    if (s % bassStep === 0) {
      const b = BASS[((s / bassStep) | 0) % BASS.length] * (urgent ? 0.75 : 1);
      tone(b, urgent ? 0.2 : 0.3, 'square', 0, 0.5);
    }
    if (s % (urgent ? 4 : 8) === 4) noise(0.05, 0, 0.15);
  }, 210);
}

function sfxSlash() { noise(0.12, 0, 0.5); tone(880, 0.08, 'sawtooth', 0, 0.3, sfxGain); }
function sfxHit() { tone(220, 0.1, 'square', 0, 0.8, sfxGain); noise(0.08, 0, 0.4); }
function sfxKill() { tone(440, 0.1, 'square', 0, 0.7, sfxGain); tone(660, 0.12, 'square', 0.08, 0.7, sfxGain); }
function sfxCollect() { tone(660, 0.09, 'square', 0, 0.8, sfxGain); tone(880, 0.09, 'square', 0.07, 0.8, sfxGain); tone(1320, 0.14, 'square', 0.14, 0.8, sfxGain); }
function sfxCoin() { tone(1047, 0.07, 'square', 0, 0.6, sfxGain); tone(1568, 0.1, 'square', 0.05, 0.6, sfxGain); }
function sfxHurt() { tone(160, 0.25, 'sawtooth', 0, 0.9, sfxGain); noise(0.2, 0, 0.5); }
function sfxBoss() { tone(80, 0.6, 'sawtooth', 0, 1, sfxGain); tone(60, 0.7, 'sawtooth', 0.3, 1, sfxGain); noise(0.5, 0.1, 0.4); }
function sfxLevel() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', i * 0.13, 0.8, sfxGain)); }
function sfxOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', i * 0.25, 0.9, sfxGain)); }
function sfxBossShot() { tone(150, 0.16, 'sawtooth', 0, 0.55, sfxGain); tone(90, 0.2, 'square', 0.05, 0.45, sfxGain); }
function sfxBlock() { tone(1200, 0.05, 'square', 0, 0.35, sfxGain); }

/* ── пиксельный шрифт (латиница + кириллица, как в других играх) ── */
const FONT = {
  'A':'01110 10001 10001 11111 10001 10001 10001','B':'11110 10001 10001 11110 10001 10001 11110',
  'C':'01110 10001 10000 10000 10000 10001 01110','D':'11110 10001 10001 10001 10001 10001 11110',
  'E':'11111 10000 10000 11110 10000 10000 11111','F':'11111 10000 10000 11110 10000 10000 10000',
  'G':'01110 10001 10000 10111 10001 10001 01111','H':'10001 10001 10001 11111 10001 10001 10001',
  'I':'11111 00100 00100 00100 00100 00100 11111','J':'00111 00010 00010 00010 00010 10010 01100',
  'K':'10001 10010 10100 11000 10100 10010 10001','L':'10000 10000 10000 10000 10000 10000 11111',
  'M':'10001 11011 10101 10101 10001 10001 10001','N':'10001 11001 10101 10011 10001 10001 10001',
  'O':'01110 10001 10001 10001 10001 10001 01110','P':'11110 10001 10001 11110 10000 10000 10000',
  'Q':'01110 10001 10001 10001 10101 10010 01101','R':'11110 10001 10001 11110 10100 10010 10001',
  'S':'01111 10000 10000 01110 00001 00001 11110','T':'11111 00100 00100 00100 00100 00100 00100',
  'U':'10001 10001 10001 10001 10001 10001 01110','V':'10001 10001 10001 10001 10001 01010 00100',
  'W':'10001 10001 10001 10101 10101 11011 10001','X':'10001 10001 01010 00100 01010 10001 10001',
  'Y':'10001 10001 01010 00100 00100 00100 00100','Z':'11111 00001 00010 00100 01000 10000 11111',
  '0':'01110 10001 10011 10101 11001 10001 01110','1':'00100 01100 00100 00100 00100 00100 01110',
  '2':'01110 10001 00001 00010 00100 01000 11111','3':'11110 00001 00001 01110 00001 00001 11110',
  '4':'00010 00110 01010 10010 11111 00010 00010','5':'11111 10000 11110 00001 00001 10001 01110',
  '6':'00110 01000 10000 11110 10001 10001 01110','7':'11111 00001 00010 00100 01000 01000 01000',
  '8':'01110 10001 10001 01110 10001 10001 01110','9':'01110 10001 10001 01111 00001 00010 01100',
  ' ':'00000 00000 00000 00000 00000 00000 00000','!':'00100 00100 00100 00100 00100 00000 00100',
  '?':'01110 10001 00001 00110 00100 00000 00100','.':'00000 00000 00000 00000 00000 01100 01100',
  ',':'00000 00000 00000 00000 00110 00110 01100',
  ':':'00000 01100 01100 00000 01100 01100 00000','-':'00000 00000 00000 11111 00000 00000 00000',
  '+':'00000 00100 00100 11111 00100 00100 00000','*':'00000 10101 01110 11111 01110 10101 00000',
  '/':'00001 00010 00010 00100 01000 01000 10000',
  'А':'01110 10001 10001 11111 10001 10001 10001','Б':'11111 10000 10000 11110 10001 10001 11110',
  'В':'11110 10001 10001 11110 10001 10001 11110','Г':'11111 10000 10000 10000 10000 10000 10000',
  'Д':'00100 01110 10101 10101 10101 11111 10001','Е':'11111 10000 10000 11110 10000 10000 11111',
  'Ж':'10101 10101 11111 01110 11111 10101 10101','З':'01110 10001 00001 00110 00001 10001 01110',
  'И':'10001 10001 10011 10101 11001 10001 10001','Й':'01010 10001 10011 10101 11001 10001 10001',
  'К':'10001 10010 10100 11000 10100 10010 10001','Л':'00110 01010 01010 01010 01010 01010 10001',
  'М':'10001 11011 10101 10101 10001 10001 10001','Н':'10001 10001 10001 11111 10001 10001 10001',
  'О':'01110 10001 10001 10001 10001 10001 01110','П':'11111 10001 10001 10001 10001 10001 10001',
  'Р':'11110 10001 10001 11110 10000 10000 10000','С':'01110 10001 10000 10000 10000 10001 01110',
  'Т':'11111 00100 00100 00100 00100 00100 00100','У':'10001 10001 01010 00100 00100 01000 10000',
  'Ф':'01010 11111 10101 10101 10101 11111 01010','Х':'10001 10001 01010 00100 01010 10001 10001',
  'Ц':'10001 10001 10001 10001 10001 11111 00001','Ч':'10001 10001 10001 01111 00001 00001 00001',
  'Ш':'10101 10101 10101 10101 10101 10101 11111','Щ':'10101 10101 10101 10101 10101 11111 00001',
  'Ъ':'11100 01000 01110 01001 01001 01001 01110','Ы':'10001 10001 11101 10011 10011 11101 10001',
  'Ь':'10000 10000 11110 10001 10001 10001 11110','Э':'01110 10001 10001 01111 10001 10001 01110',
  'Ю':'00001 01101 10011 10001 10011 01101 00001','Я':'01111 10001 10001 01111 00101 01001 10001',
  '«':'00000 01010 01000 00100 00100 01000 01010','»':'00000 01010 00010 00100 00100 00010 01010',
   'Ё':'01010 00000 11111 10000 11110 10000 11111','·':'00000 00000 00000 01100 01100 00000 00000',
  '—':'00000 00000 00000 11111 11111 00000 00000','♥':'01010 11111 11111 01110 00100 00000 00000',
};
function drawText(str, x, y, col, scale) {
  scale = scale || 1;
  hcx.fillStyle = col;
  let cx0 = x;
  for (const chRaw of str.toUpperCase()) {
    const ch = FONT[chRaw] || FONT['?'];
    const rows = ch.split(' ');
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (rows[r][c] === '1') hcx.fillRect(cx0 + c * scale, y + r * scale, scale, scale);
      }
    }
    cx0 += 6 * scale;
  }
}
function textWidth(str, scale) { return str.length * 6 * (scale || 1); }
function drawTextC(str, y, col, scale) {
  drawText(str, Math.round((W - textWidth(str, scale || 1)) / 2), y, col, scale || 1);
}

/* ── состояние игры ──────────────────────────────────────────── */
const game = {
  state: 'title',          // title | intro | play | pause | cleared | gameover | victory
  level: 0,
  lives: 3,
  score: 0,
  treasuresGot: 0,
  treasuresTotal: 0,
  bossActive: false,
  time: 0,
};

const player = {
  pos: [0, 10, 0], vel: [0, 0, 0], yaw: 0,
  swing: 0, swingT: 0,        // анимация меча
  attackCD: 0,
  inv: 0,                     // неуязвимость после удара
  bank: 0,                    // плавный крен в поворот (анимация русалки)
  bubbleT: 0,                 // таймер пузырьков за хвостом
};

let fishes = [];        // декоративные рыбки
let enemies = [];
let treasures = [];
let coins = [];
let bubbles = [];
let particles = [];
let boss = null;
let shots = [];         // снаряды боссов: шары, камни, иглы и кольца
let trail = [];         // пузырьковый след за героиней
let slashWave = null;   // {t, pos}
let hurtFlash = 0;      // красная вспышка при ранении
let introT = 0, clearT = 0, titleT = 0;
let msg = null;         // {text, t, col}

/* рекорд в localStorage (если хранилище недоступно — просто в памяти) */
const RECORD_KEY = 'retro_podvodny_record';
let record = 0;
try { record = parseInt(localStorage.getItem(RECORD_KEY) || '0', 10) || 0; } catch (e) { record = 0; }
let newRecord = false;
function saveRecord() {
  if (game.score > record) {
    record = game.score;
    try { localStorage.setItem(RECORD_KEY, String(record)); } catch (e) {}
    return true;
  }
  return false;
}

function setMsg(text, col, dur) { msg = { text, col: col || P.yel, t: dur || 2.2 }; }

/* ── генерация уровня ────────────────────────────────────────── */
function startLevel(idx) {
  const L = LEVELS[idx];
  buildStaticWorld(idx, 1337 + idx * 7919);
  game.level = idx;
  game.treasuresGot = 0;
  game.treasuresTotal = L.treasures;
  game.bossActive = false;
  boss = null;
  enemies = [];
  treasures = [];
  coins = [];
  particles = [];
  shots = [];
  trail = [];
  hurtFlash = 0;
  slashWave = null;
  msg = null;

  player.pos = [0, 12, -4];
  player.vel = [0, 0, 0];
  player.yaw = 0;
  player.swing = 0; player.swingT = 0;
  player.attackCD = 0;
  player.inv = 1;
  player.bank = 0; player.bubbleT = 0;

  const rnd = mulberry32(999 + idx * 101);

  /* сундуки с сокровищами на дне */
  for (let i = 0; i < L.treasures; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 12 + rnd() * (HALF - 20);
    treasures.push({
      pos: [Math.cos(a) * r, 0.7 + rnd() * 0.4, Math.sin(a) * r],
      taken: false, bob: rnd() * 6,
    });
  }
  /* монетки — бонусные очки */
  for (let i = 0; i < 10 + idx; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 8 + rnd() * (HALF - 14);
    coins.push({
      pos: [Math.cos(a) * r, 1 + rnd() * 6, Math.sin(a) * r],
      taken: false, spin: rnd() * 6,
    });
  }
  /* декоративные рыбы */
  fishes = [];
  const fishCols = [RGB.cyan, RGB.yel, RGB.mag, RGB.green, RGB.red, RGB.pink, RGB.white, RGB.dmag, RGB.dcyan];
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 6 + rnd() * (HALF - 10);
    fishes.push({
      anchor: [Math.cos(a) * r, 3 + rnd() * 16, Math.sin(a) * r],
      col: fishCols[(rnd() * fishCols.length) | 0],
      size: 0.35 + rnd() * 0.5,
      speed: 0.6 + rnd() * 1.2,
      phase: rnd() * 6,
      radius: 2 + rnd() * 5,
      t: rnd() * 10,
    });
  }
  /* враги */
  spawnEnemies(L, rnd);
  /* пузыри */
  bubbles = [];
  for (let i = 0; i < 26; i++) {
    bubbles.push({
      pos: [(rnd() * 2 - 1) * HALF, rnd() * WATER_Y, (rnd() * 2 - 1) * HALF],
      v: 0.8 + rnd() * 1.4, s: 0.08 + rnd() * 0.12,
    });
  }

  game.state = 'intro';
  introT = 0;
}

function spawnEnemies(L, rnd) {
  const n = L.enemies;
  for (let i = 0; i < n; i++) {
    const roll = rnd();
    let type;
    if (roll < 0.4) type = 'shark';
    else if (roll < 0.65) type = 'jelly';
    else if (roll < 0.85) type = 'barracuda';
    else type = 'angler';
    const a = rnd() * Math.PI * 2;
    const r = 16 + rnd() * (HALF - 22);
    const e = {
      type,
      pos: [Math.cos(a) * r, 3 + rnd() * 17, Math.sin(a) * r],
      vel: [0, 0, 0],
      yaw: rnd() * 6,
      hp: 1,
      t: rnd() * 10,
      hitT: 0,
      dashT: 2 + rnd() * 4,
    };
    if (type === 'shark') { e.hp = 2 + ((L.enemies / 4) | 0); e.size = 0.8 + rnd() * 0.4; e.col = RGB.grey; }
    else if (type === 'jelly') { e.hp = 1; e.size = 0.6 + rnd() * 0.3; e.col = rnd() < 0.5 ? RGB.mag : RGB.pink; }
    else if (type === 'barracuda') { e.hp = 1; e.size = 0.6; e.col = RGB.dcyan; }
    else { e.hp = 3; e.size = 0.9; e.col = RGB.dmag; }
    e.maxHp = e.hp;
    enemies.push(e);
  }
}

function spawnBoss() {
  const L = LEVELS[game.level];
  const a = Math.random() * Math.PI * 2;
  boss = {
    kind: L.boss,
    name: L.bossName,
    pos: [Math.cos(a) * (HALF - 8), 10, Math.sin(a) * (HALF - 8)],
    vel: [0, 0, 0],
    yaw: 0,
    hp: BOSS_HP[game.level],
    maxHp: BOSS_HP[game.level],
    size: BOSS_SCALE[game.level],
    col: BOSS_COL[game.level],
    t: 0, hitT: 0,
    dashT: 3, dashing: 0,
    shootT: 2.2, tele: 0,     // таймер залпа и телеграф (мигание перед выстрелом)
  };
  game.bossActive = true;
  setMsg('БОСС: ' + L.bossName, P.red, 3);
  sfxBoss();
}

/* ── управление состояниями ──────────────────────────────────── */
/* титульная сцена: мир 0-го уровня, пузыри и декоративные рыбки */
function initTitleScene() {
  buildStaticWorld(0, 1337);
  bubbles = [];
  for (let i = 0; i < 26; i++) {
    bubbles.push({
      pos: [(Math.random() * 2 - 1) * HALF, Math.random() * WATER_Y, (Math.random() * 2 - 1) * HALF],
      v: 0.8 + Math.random() * 1.4, s: 0.08 + Math.random() * 0.12,
    });
  }
  fishes = [];
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * (HALF - 10);
    fishes.push({
      anchor: [Math.cos(a) * r, 3 + Math.random() * 16, Math.sin(a) * r],
      col: fishColsTitle[(Math.random() * fishColsTitle.length) | 0],
      size: 0.35 + Math.random() * 0.5, speed: 0.6 + Math.random() * 1.2,
      phase: Math.random() * 6, radius: 2 + Math.random() * 5, t: Math.random() * 10,
    });
  }
}

/* возврат в меню: чистим уровень, чтобы враги/босс/сундуки не замирали
   на фоне титульного экрана после game over или победы */
function enterTitle() {
  game.state = 'title';
  game.level = 0;
  game.bossActive = false;
  boss = null; enemies = []; treasures = []; coins = [];
  particles = []; shots = []; trail = []; slashWave = null; msg = null;
  hurtFlash = 0; newRecord = false;
  player.swing = 0; player.swingT = 0; player.attackCD = 0; player.inv = 0;
  player.bank = 0; player.bubbleT = 0;
  initTitleScene();
}

function primaryAction() {
  if (game.state === 'title') { game.score = 0; game.lives = 3; newRecord = false; startLevel(0); }
  else if (game.state === 'gameover' || game.state === 'victory') enterTitle();
  else if (game.state === 'intro') { game.state = 'play'; }
}
function togglePause() {
  if (game.state === 'play') game.state = 'pause';
  else if (game.state === 'pause') game.state = 'play';
}

/* ── бой и урон ──────────────────────────────────────────────── */
function playerAttack() {
  /* повторный удар блокирует только откат (attackCD 0.42 с > длительности
     замаха 0.35 с), иначе короткое касание ✦ могло «не засчитаться» */
  if (player.attackCD > 0) return;
  player.swingT = 0.001;
  player.attackCD = 0.42;
  sfxSlash();
  slashWave = { t: 0, pos: [player.pos[0], player.pos[1], player.pos[2]] };
  /* попадание: конус перед героем */
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const tryHit = (e, range, dmg) => {
    if (e.dead) return false;
    const dx = e.pos[0] - player.pos[0], dy = e.pos[1] - player.pos[1], dz = e.pos[2] - player.pos[2];
    const d = Math.hypot(dx, dy, dz);
    if (d > range) return false;
    const dot = (dx * fx + dy * 0.3 + dz * fz) / (d || 1);
    if (dot < 0.35) return false;
    e.hp -= dmg;
    e.hitT = 0.15;
    /* отбрасывание (босс слишком тяжёл, чтобы его отбросить) */
    if (e !== boss) { e.vel[0] += dx / d * 4; e.vel[1] += 1.5; e.vel[2] += dz / d * 4; }
    spawnParticles(e.pos, e.col, 6);
    if (e.hp <= 0) {
      if (e === boss) bossDefeated();
      else {
        /* враг действительно погибает: помечаем и убираем из списка после
           обхода — иначе он продолжал бы гнаться за героиней и повторно
           приносить очки за каждый удар */
        e.dead = true;
        sfxKill();
        game.score += 50;
        spawnParticles(e.pos, e.col, 12);
        /* с поверженного врага иногда падает монетка */
        if (Math.random() < 0.45) {
          coins.push({
            pos: [e.pos[0], Math.max(1.3, Math.min(WATER_Y - 2, e.pos[1])), e.pos[2]],
            taken: false, spin: Math.random() * 6,
          });
        }
        if (Math.random() < 0.18 && game.lives < 5) { game.lives++; setMsg('♥ +1', P.red, 1.2); }
      }
    } else sfxHit();
    return true;
  };
  for (const e of enemies) tryHit(e, 3.6, 1);
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);
  if (boss) tryHit(boss, 4.2 + boss.size * 0.4, 1);
  /* меч сбивает и вражеские снаряды в конусе перед героиней */
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    if (s.kind === 'ring') continue;
    const dx = s.pos[0] - player.pos[0], dy = s.pos[1] - player.pos[1], dz = s.pos[2] - player.pos[2];
    const d = Math.hypot(dx, dy, dz) || 1;
    if (d < 4.0 && (dx * fx + dz * fz) / d > 0.25) {
      spawnParticles(s.pos, s.col, 5);
      shots.splice(i, 1);
      game.score += 5;
      sfxBlock();
    }
  }
}

function bossDefeated() {
  game.bossActive = false;
  game.score += 1000;
  spawnParticles(boss.pos, boss.col, 40);
  sfxLevel();
  boss = null;
  shots = [];
  game.state = 'cleared';
  clearT = 0;
}

function hurtPlayer(dmg) {
  if (player.inv > 0) return;
  game.lives -= dmg;
  player.inv = 1.6;
  hurtFlash = 0.45;
  sfxHurt();
  spawnParticles(player.pos, RGB.red, 8);
  if (game.lives <= 0) {
    game.lives = 0;
    game.state = 'gameover';
    newRecord = saveRecord();
    sfxOver();
  }
}

function spawnParticles(pos, col, n) {
  for (let i = 0; i < n; i++) {
    particles.push({
      pos: [pos[0], pos[1], pos[2]],
      vel: [(Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6],
      col, t: 0.6 + Math.random() * 0.5,
    });
  }
}

/* ── обновление ──────────────────────────────────────────────── */
function update(dt) {
  game.time += dt;
  if (msg) { msg.t -= dt; if (msg.t <= 0) msg = null; }

  /* геймпад опрашиваем каждый кадр: A/Start работают на всех экранах
     (старт с титула, пропуск интро, рестарт после финала), Start — пауза */
  const gp = gpState();
  const gpStartNow = gp.start && !gpStartPrev;
  const gpConfirmNow = gpStartNow || (gp.attack && !gpConfirmPrev);
  gpStartPrev = gp.start;
  gpConfirmPrev = gp.attack;

  if (game.state === 'pause') {
    if (gpStartNow) togglePause();
    return;
  }
  if (game.state === 'play' && gpStartNow) { togglePause(); return; }
  if (gpConfirmNow && (game.state === 'title' || game.state === 'intro' ||
      game.state === 'gameover' || game.state === 'victory')) {
    primaryAction();
  }

  /* пузыри всегда живые */
  for (const b of bubbles) {
    b.pos[1] += b.v * dt;
    if (b.pos[1] > WATER_Y - 0.5) {
      b.pos[1] = 0.5;
      b.pos[0] = (Math.random() * 2 - 1) * HALF;
      b.pos[2] = (Math.random() * 2 - 1) * HALF;
    }
  }
  /* частицы */
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t -= dt;
    p.pos[0] += p.vel[0] * dt; p.pos[1] += p.vel[1] * dt; p.pos[2] += p.vel[2] * dt;
    p.vel[1] += 2 * dt;
    if (p.t <= 0) particles.splice(i, 1);
  }
  if (slashWave) { slashWave.t += dt; if (slashWave.t > 0.25) slashWave = null; }
  if (hurtFlash > 0) hurtFlash = Math.max(0, hurtFlash - dt);
  /* пузырьковый след героини */
  for (let i = trail.length - 1; i >= 0; i--) {
    const b = trail[i];
    b.t -= dt;
    b.pos[0] += Math.sin(b.t * 6 + b.ph) * 0.45 * dt;
    b.pos[1] += b.v * dt;
    b.pos[2] += Math.cos(b.t * 5 + b.ph) * 0.45 * dt;
    if (b.t <= 0 || b.pos[1] > WATER_Y - 0.3) trail.splice(i, 1);
  }

  if (game.state === 'title') { titleT += dt; updateFishes(dt); return; }
  if (game.state === 'intro') {
    introT += dt;
    if (introT > 2.4) game.state = 'play';
    return;
  }
  if (game.state === 'cleared') {
    clearT += dt;
    if (clearT > 3) {
      if (game.level >= LEVELS.length - 1) {
        game.state = 'victory';
        newRecord = saveRecord();
      } else startLevel(game.level + 1);
    }
    return;
  }
  if (game.state !== 'play') return;

  /* движение героя */
  let fwd = 0, turn = 0, up = 0;
  if (keyDown('KeyW', 'ArrowUp')) fwd += 1;
  if (keyDown('KeyS', 'ArrowDown')) fwd -= 1;
  if (keyDown('KeyA', 'ArrowLeft')) turn -= 1;
  if (keyDown('KeyD', 'ArrowRight')) turn += 1;
  if (keyDown('ShiftLeft', 'ShiftRight')) up += 1;
  if (keyDown('ControlLeft', 'ControlRight', 'KeyC')) up -= 1;
  fwd += gp.fwd; turn += gp.turn;
  if (gp.up) up += 1;
  if (gp.down) up -= 1;
  fwd = Math.max(-1, Math.min(1, fwd));
  turn = Math.max(-1, Math.min(1, turn));
  up = Math.max(-1, Math.min(1, up));
  player.bank = (player.bank || 0) + (turn - (player.bank || 0)) * Math.min(1, 6 * dt);

  /* turn > 0 — вправо (D / стик вправо / D-pad вправо): камера смотрит вдоль
     +Z, поэтому экранное «вправо» — это уменьшение yaw (поворот к −X) */
  player.yaw -= turn * 2.4 * dt;
  const speed = 7.5;
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  player.vel[0] += (fx * fwd * speed - player.vel[0]) * 3 * dt;
  player.vel[2] += (fz * fwd * speed - player.vel[2]) * 3 * dt;
  player.vel[1] += (up * speed * 0.7 - player.vel[1]) * 3 * dt;
  /* лёгкое течение */
  player.vel[0] += Math.sin(game.time * 0.4) * 0.15 * dt;

  player.pos[0] += player.vel[0] * dt;
  player.pos[1] += player.vel[1] * dt;
  player.pos[2] += player.vel[2] * dt;
  player.pos[0] = Math.max(-HALF + 2, Math.min(HALF - 2, player.pos[0]));
  player.pos[2] = Math.max(-HALF + 2, Math.min(HALF - 2, player.pos[2]));
  player.pos[1] = Math.max(1.4, Math.min(WATER_Y - 1.5, player.pos[1]));

  if (keyDown('Space') || gp.attack) playerAttack();
  /* замах мечом идёт только после удара (swingT > 0) и длится 0.35 с;
     в покое swingT = 0 — иначе рука бесконечно «машет палкой» */
  if (player.swingT > 0) {
    player.swingT += dt;
    if (player.swingT > 0.35) player.swingT = 0;
  }
  player.attackCD = Math.max(0, player.attackCD - dt);
  player.inv = Math.max(0, player.inv - dt);

  /* пузырьки из-под хвоста, когда русалка плывёт */
  player.bubbleT = (player.bubbleT || 0) - dt;
  const moving = Math.abs(fwd) > 0.1 || Math.abs(up) > 0.1;
  if (moving && player.bubbleT <= 0 && trail.length < 70) {
    player.bubbleT = 0.085;
    trail.push({
      pos: [player.pos[0] - fx * 0.5 + (Math.random() - 0.5) * 0.5,
            player.pos[1] - 0.5 + (Math.random() - 0.5) * 0.4,
            player.pos[2] - fz * 0.5 + (Math.random() - 0.5) * 0.5],
      v: 0.9 + Math.random() * 0.9,
      s: 0.08 + Math.random() * 0.1,
      t: 1.6 + Math.random() * 1.2,
      ph: Math.random() * 6.28,
    });
  }

  /* сбор сокровищ */
  for (const tr of treasures) {
    if (tr.taken) continue;
    if (dist3(player.pos, tr.pos) < 2) {
      tr.taken = true;
      game.treasuresGot++;
      game.score += 100;
      sfxCollect();
      spawnParticles(tr.pos, RGB.yel, 10);
      if (game.treasuresGot >= game.treasuresTotal && !game.bossActive) {
        spawnBoss();
      } else {
        setMsg('СОКРОВИЩЕ: ' + game.treasuresGot + '/' + game.treasuresTotal, P.yel, 1.4);
      }
    }
  }
  /* монетки */
  for (const c of coins) {
    if (c.taken) continue;
    c.spin += dt * 3;
    if (dist3(player.pos, c.pos) < 1.6) {
      c.taken = true;
      game.score += 25;
      sfxCoin();
      spawnParticles(c.pos, RGB.yel, 5);
    }
  }

  updateEnemies(dt);
  updateShots(dt);
  updateFishes(dt);
}

function updateEnemies(dt) {
  const L = LEVELS[game.level];
  const aggro = 26;
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.t += dt;
    e.hitT = Math.max(0, e.hitT - dt);
    const d = dist3(e.pos, player.pos);

    if (e.type === 'jelly') {
      /* медленное дрейфование вверх-вниз */
      e.vel[1] = Math.sin(e.t * 0.7) * 0.8;
      e.vel[0] = Math.sin(e.t * 0.3 + e.yaw) * 0.5;
      e.vel[2] = Math.cos(e.t * 0.25) * 0.5;
    } else if (e.type === 'barracuda') {
      /* рывки к игроку */
      e.dashT -= dt;
      if (e.dashT <= 0 && d < aggro + 10) {
        const dir = norm3(sub3(player.pos, e.pos));
        e.vel[0] = dir[0] * 9; e.vel[1] = dir[1] * 4; e.vel[2] = dir[2] * 9;
        e.dashT = 1.6 + Math.random() * 1.5;
      }
      e.vel[0] *= (1 - 1.5 * dt); e.vel[2] *= (1 - 1.5 * dt);
      e.vel[1] *= (1 - 2 * dt);
    } else {
      /* акула и удильщик: преследование */
      if (d < aggro) {
        const dir = norm3(sub3(player.pos, e.pos));
        const sp = e.type === 'shark' ? 3.6 + game.level * 0.25 : 2.2;
        e.vel[0] += (dir[0] * sp - e.vel[0]) * 2 * dt;
        e.vel[1] += (dir[1] * sp * 0.6 - e.vel[1]) * 2 * dt;
        e.vel[2] += (dir[2] * sp - e.vel[2]) * 2 * dt;
      } else {
        e.vel[0] *= (1 - dt); e.vel[2] *= (1 - dt);
        e.vel[1] += Math.sin(e.t) * 0.3 * dt;
      }
    }

    e.pos[0] += e.vel[0] * dt;
    e.pos[1] += e.vel[1] * dt;
    e.pos[2] += e.vel[2] * dt;
    e.pos[1] = Math.max(1.2, Math.min(WATER_Y - 1, e.pos[1]));
    e.pos[0] = Math.max(-HALF + 1, Math.min(HALF - 1, e.pos[0]));
    e.pos[2] = Math.max(-HALF + 1, Math.min(HALF - 1, e.pos[2]));
    if (Math.hypot(e.vel[0], e.vel[2]) > 0.3) e.yaw = Math.atan2(e.vel[0], e.vel[2]);

    /* контакт — урон игроку */
    const touchR = 1.2 + e.size;
    if (d < touchR) hurtPlayer(1);
  }

  /* босс */
  if (boss) {
    boss.t += dt;
    boss.hitT = Math.max(0, boss.hitT - dt);
    const d = dist3(boss.pos, player.pos);
    const dir = norm3(sub3(player.pos, boss.pos));
    const sp = BOSS_SPEED[game.level];
    /* краб и медуза не таранят: краб ползёт по дну, медуза парит и бьёт кольцом */
    const calm = boss.kind === 'jelly' || boss.kind === 'crab';
    boss.dashT -= dt;
    if (boss.dashing > 0) {
      boss.dashing -= dt;
    } else if (!calm && boss.dashT <= 0 && d < 40) {
      boss.vel[0] = dir[0] * sp * 2.2;
      boss.vel[1] = dir[1] * 2;
      boss.vel[2] = dir[2] * sp * 2.2;
      boss.dashing = 0.8;
      boss.dashT = 3.5 + Math.random() * 2;
      sfxBoss();
    }

    /* залп: сначала короткий телеграф (мигание), потом выстрел */
    if (boss.tele > 0) {
      boss.tele -= dt;
      if (boss.tele <= 0) {
        bossFire(boss);
        boss.shootT = BOSS_FIRE_CD[game.level];
      }
    } else if (BOSS_FIRE_CD[game.level] > 0 && boss.dashing <= 0) {
      boss.shootT -= dt;
      if (boss.shootT <= 0 && d < 40) boss.tele = 0.5;
    }

    if (boss.dashing <= 0) {
      let tx = dir[0] * sp, ty = dir[1] * sp * 0.5, tz = dir[2] * sp;
      if (boss.kind === 'octopus' || boss.kind === 'eel') {
        /* поперечный маневр: осьминог обходит сбоку, мурена идёт зигзагом */
        const k = boss.kind === 'eel'
          ? Math.sin(boss.t * 4.2) * 3.6
          : Math.cos(boss.t * 1.1) * 2.6;
        tx += -dir[2] * k; tz += dir[0] * k;
      }
      if (boss.kind === 'crab') {
        /* краб держится у дна и семенит быстрее */
        tx *= 1.25; tz *= 1.25; ty = (2.6 - boss.pos[1]) * 2.2;
      } else if (boss.kind === 'jelly') {
        /* медуза медленно парит вверх-вниз */
        ty = Math.sin(boss.t * 1.4) * 1.1; tx *= 0.75; tz *= 0.75;
      }
      if (boss.tele > 0) { tx *= 0.25; ty = 0; tz *= 0.25; }
      boss.vel[0] += (tx - boss.vel[0]) * 1.5 * dt;
      boss.vel[1] += (ty - boss.vel[1]) * 1.5 * dt;
      boss.vel[2] += (tz - boss.vel[2]) * 1.5 * dt;
    }
    boss.pos[0] += boss.vel[0] * dt;
    boss.pos[1] += boss.vel[1] * dt;
    boss.pos[2] += boss.vel[2] * dt;
    boss.pos[1] = Math.max(2, Math.min(WATER_Y - 2, boss.pos[1]));
    boss.pos[0] = Math.max(-HALF + 2, Math.min(HALF - 2, boss.pos[0]));
    boss.pos[2] = Math.max(-HALF + 2, Math.min(HALF - 2, boss.pos[2]));
    if (Math.hypot(boss.vel[0], boss.vel[2]) > 0.5) boss.yaw = Math.atan2(boss.vel[0], boss.vel[2]);
    if (d < 1.6 + boss.size) hurtPlayer(game.level >= 7 ? 2 : 1);
  }
}

/* ── снаряды боссов ──────────────────────────────────────────── */
function addShot(kind, pos, vel, col, r, life) {
  shots.push({
    kind, pos: [pos[0], pos[1], pos[2]],
    vel: vel ? [vel[0], vel[1], vel[2]] : [0, 0, 0],
    col, r: r || 0.45, t: 0, life: life || 4, hit: false,
  });
}
/* выстрел под углом ang к направлению на игрока */
function fireSpread(b, dir, ang, sp, col) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const dx = dir[0] * c - dir[2] * s;
  const dz = dir[0] * s + dir[2] * c;
  const ox = b.pos[0] + dx * b.size * 0.45, oy = b.pos[1] + dir[1] * b.size * 0.25, oz = b.pos[2] + dz * b.size * 0.45;
  addShot('orb', [ox, oy, oz], [dx * sp, dir[1] * sp * 0.45, dz * sp], col, 0.42, 4.2);
}
function bossFire(b) {
  const dir = norm3(sub3(player.pos, b.pos));
  switch (b.kind) {
    case 'octopus': // веер чернильных шаров
      for (let k = -1; k <= 1; k++) fireSpread(b, dir, k * 0.32, 8, RGB.dmag);
      break;
    case 'crab': // залп камней
      for (let k = -1; k <= 1; k++) fireSpread(b, dir, k * 0.28, 9, RGB.sand);
      break;
    case 'puffer': // иглы во все стороны по горизонтали
      for (let i = 0; i < 8; i++) {
        const a = b.yaw + i * Math.PI / 4;
        addShot('orb', b.pos, [Math.sin(a) * 9, 0.6, Math.cos(a) * 9], RGB.yel, 0.38, 3.4);
      }
      break;
    case 'jelly': // расширяющееся электрическое кольцо
      addShot('ring', b.pos, null, RGB.cyan, 1, 0.9);
      break;
    case 'squid': // плотный веер чернил
      for (let k = -2; k <= 2; k++) fireSpread(b, dir, k * 0.24, 8.5, RGB.dblue);
      break;
    case 'angler': // светящиеся шары
      for (let k = -1; k <= 1; k++) fireSpread(b, dir, k * 0.22, 11, RGB.yel);
      break;
  }
  sfxBossShot();
}

function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.t += dt;
    if (s.kind === 'ring') {
      s.r = 1 + s.t * 11;
      const dx = player.pos[0] - s.pos[0], dz = player.pos[2] - s.pos[2];
      const dh = Math.hypot(dx, dz), dy = Math.abs(player.pos[1] - s.pos[1]);
      if (!s.hit && Math.abs(dh - s.r) < 1.2 && dy < 2.3) { s.hit = true; hurtPlayer(1); }
    } else {
      s.pos[0] += s.vel[0] * dt;
      s.pos[1] += s.vel[1] * dt;
      s.pos[2] += s.vel[2] * dt;
      if (dist3(s.pos, player.pos) < 0.7 + s.r + 0.5) { hurtPlayer(1); s.t = s.life; }
    }
    if (s.t >= s.life || Math.abs(s.pos[0]) > HALF || Math.abs(s.pos[2]) > HALF || s.pos[1] > WATER_Y + 1) {
      shots.splice(i, 1);
    }
  }
}

function updateFishes(dt) {
  for (const f of fishes) {
    f.t += dt * f.speed;
    const a = f.t + f.phase;
    f.pos = [
      f.anchor[0] + Math.cos(a) * f.radius,
      f.anchor[1] + Math.sin(a * 0.7) * 1.2,
      f.anchor[2] + Math.sin(a) * f.radius,
    ];
    /* скорость по касательной (−sin a, 0, cos a) → yaw = atan2(vx, vz) = −a */
    f.yaw = -a;
  }
}

function dist3(a, b) { return Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]); }

/* ── камера и рендер ─────────────────────────────────────────── */
function render() {
  if (!ok3D || !gl) return; // сообщение «НЕТ WEBGL» рисует drawHUD (renderFallback)

  const L = LEVELS[game.level];
  const fogCol = hex3(L ? L.fog : '#004488');

  /* камера: сзади и сверху героя (на титуле — облёт рифа) */
  let target, eye;
  if (game.state === 'title') {
    const a = titleT * 0.15;
    eye = [Math.cos(a) * 30, 12 + Math.sin(a * 0.7) * 4, Math.sin(a) * 30];
    target = [0, 8, 0];
  } else {
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    eye = [
      player.pos[0] - fx * 7.5,
      player.pos[1] + 3.2,
      player.pos[2] - fz * 7.5,
    ];
    eye[1] = Math.max(1.2, Math.min(WATER_Y - 0.8, eye[1]));
    target = [player.pos[0] + fx * 2, player.pos[1] + 0.6, player.pos[2] + fz * 2];
  }
  camPos = eye;
  viewM = mLookAt(eye, target, [0, 1, 0]);

  gl.viewport(0, 0, W, H);
  gl.clearColor(fogCol[0], fogCol[1], fogCol[2], 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform3f(loc.uCam, eye[0], eye[1], eye[2]);
  gl.uniform3f(loc.uFog, fogCol[0], fogCol[1], fogCol[2]);
  gl.uniform1f(loc.uDensity, FOG_DENSITY);

  /* статический мир */
  if (staticMesh) draw(staticMesh, mIdent(), null);

  /* столбы света с поверхности: три вложенных слоя дают мягкий ступенчатый край */
  for (const r of rays) {
    const sway = Math.sin(game.time * 0.25 + r.ph);
    const a0 = r.a * (0.7 + 0.3 * Math.sin(game.time * 0.6 + r.ph));
    for (let layer = 0; layer < 3; layer++) {
      const wk = [1, 0.55, 0.25][layer];
      const ak = [0.28, 0.45, 0.65][layer];
      const rm = mMul(mTrans(r.x + sway * (1.4 - layer * 0.3), 0, r.z),
        mMul(mRotY(r.rot + sway * 0.12), mMul(mRotZ(r.tilt + sway * 0.04), mScale(r.w * wk, WATER_Y + 0.5, 1))));
      draw(M.ray, rm, RGB.cyan, a0 * ak);
    }
  }

  /* корабль (уровень 5) */
  for (const s of shipwreck) draw(s.mesh, s.mtx, s.col);

  /* маячки над сундуками: луч вверх и пульсирующее кольцо — видно издалека */
  for (const tr of treasures) {
    if (tr.taken) continue;
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 2.4 + tr.bob);
    const bh = 8 + 2 * pulse;
    draw(M.cyl, mMul(mTrans(tr.pos[0], tr.pos[1] + bh / 2, tr.pos[2]), mScale(1.0, bh, 1.0)),
      RGB.yel, 0.09 + 0.06 * pulse);
    draw(M.ring, mMul(mTrans(tr.pos[0], tr.pos[1] + 0.05, tr.pos[2]), mScale(2.4 + pulse * 0.9, 1, 2.4 + pulse * 0.9)),
      RGB.yel, 0.3 + 0.35 * pulse);
  }

  /* сундуки */
  for (const tr of treasures) {
    if (tr.taken) continue;
    const bob = Math.sin(game.time * 2 + tr.bob) * 0.12;
    const m = mMul(mTrans(tr.pos[0], tr.pos[1] + bob, tr.pos[2]), mRotY(game.time + tr.bob));
    drawParts([
      { mesh: M.box, pos: [0, 0, 0], scale: [1.1, 0.7, 0.7], col: RGB.brown },
      { mesh: M.box, pos: [0, 0.42, 0], scale: [1.15, 0.22, 0.75], col: RGB.dbrown },
      { mesh: M.box, pos: [0, 0.1, 0], scale: [1.14, 0.12, 0.74], col: RGB.yel },
      { mesh: M.sphere, pos: [0, 1.1, 0], scale: [0.3, 0.3, 0.3], col: RGB.yel },
    ], m);
  }
  /* монетки */
  for (const c of coins) {
    if (c.taken) continue;
    const m = mMul(mTrans(c.pos[0], c.pos[1], c.pos[2]), mMul(mRotX(Math.PI / 2), mRotY(c.spin)));
    draw(M.cyl, mMul(m, mScale(0.7, 0.1, 0.7)), RGB.yel);
  }

  /* декоративные рыбы */
  for (const f of fishes) {
    if (!f.pos) continue;
    const m = mMul(mTrans(f.pos[0], f.pos[1], f.pos[2]), mRotY(f.yaw));
    drawParts(modelFish(game.time + f.phase, f.col, f.size), m);
  }

  /* враги */
  for (const e of enemies) {
    const flash = e.hitT > 0;
    const col = flash ? RGB.white : e.col;
    const m = mMul(mTrans(e.pos[0], e.pos[1], e.pos[2]), mRotY(e.yaw));
    if (e.type === 'shark') drawParts(modelShark(e.t, col, e.size), m);
    else if (e.type === 'jelly') drawParts(modelJelly(e.t, col, e.size), m);
    else if (e.type === 'barracuda') drawParts(modelFish(e.t, col, e.size * 1.4), m);
    else drawParts(modelAngler(e.t, col, e.size, RGB.yel), m);
  }

  /* босс (перед залпом мигает жёлтым — предупреждение игроку) */
  if (boss) {
    let col = boss.hitT > 0 ? RGB.white : boss.col;
    if (boss.tele > 0 && ((game.time * 22) | 0) % 2 === 0) col = RGB.yel;
    const m = mMul(mTrans(boss.pos[0], boss.pos[1], boss.pos[2]), mRotY(boss.yaw));
    switch (boss.kind) {
      case 'shark': drawParts(modelShark(boss.t, col, boss.size), m); break;
      case 'octopus': drawParts(modelOctopus(boss.t, col, boss.size), m); break;
      case 'eel': drawParts(modelEel(boss.t, col, boss.size * 0.8), m); break;
      case 'crab': drawParts(modelCrab(boss.t, col, boss.size), m); break;
      case 'puffer': drawParts(modelPuffer(boss.t, col, boss.size), m); break;
      case 'jelly': drawParts(modelJelly(boss.t, col, boss.size), m); break;
      case 'squid': drawParts(modelSquid(boss.t, col, boss.size), m); break;
      case 'angler': drawParts(modelAngler(boss.t, col, boss.size, RGB.yel), m); break;
    }
  }

  /* снаряды боссов */
  for (const s of shots) {
    if (s.kind === 'ring') {
      const k = s.t / s.life;
      draw(M.ring, mMul(mTrans(s.pos[0], s.pos[1], s.pos[2]), mScale(s.r, 1, s.r)), s.col, 0.8 * (1 - k));
    } else {
      const pulse = 1 + Math.sin(s.t * 16) * 0.12;
      draw(M.sphere, mMul(mTrans(s.pos[0], s.pos[1], s.pos[2]), mScale(s.r * 2 * pulse, s.r * 2 * pulse, s.r * 2 * pulse)), s.col);
      draw(M.sphere, mMul(mTrans(s.pos[0], s.pos[1] + s.r * 0.2, s.pos[2]), mScale(s.r * 0.9, s.r * 0.9, s.r * 0.9)), RGB.white);
    }
  }

  /* русалка (мерцает при неуязвимости) */
  const visible = player.inv <= 0 || ((game.time * 12) | 0) % 2 === 0;
  if (visible && game.state !== 'title') {
    const swing = player.swingT > 0 ? Math.min(1, player.swingT / 0.35) : 0;
    const speedNow = Math.hypot(player.vel[0], player.vel[1], player.vel[2]);
    const move = Math.min(1, speedNow / 6);     // сила анимации хвоста и волос
    const pitch = -player.vel[1] * 0.035;       // всплывает — корпус чуть откидывается назад
    const roll = (player.bank || 0) * 0.3;      // кренится в поворот
    const bob = Math.sin(game.time * 1.9) * 0.07 * (1 - move * 0.6); // мягкое покачивание на месте
    const m = mMul(mTrans(player.pos[0], player.pos[1] + bob, player.pos[2]),
      mMul(mRotY(player.yaw), mMul(mRotX(pitch), mRotZ(roll))));
    drawParts(modelMermaid(game.time, swing, move), m);
    /* волна удара меча */
    if (slashWave) {
      const k = slashWave.t / 0.25;
      const wm = mMul(mTrans(slashWave.pos[0], slashWave.pos[1], slashWave.pos[2]), mScale(1 + k * 3, 1, 1 + k * 3));
      draw(M.ring, wm, RGB.white, 0.5 * (1 - k));
    }
  }

  /* пузыри: окружающие и след героини */
  for (const b of bubbles) {
    draw(M.sphere, mMul(mTrans(b.pos[0], b.pos[1], b.pos[2]), mScale(b.s, b.s, b.s)), RGB.white, 0.5);
  }
  for (const b of trail) {
    const a = Math.min(1, b.t * 1.4) * 0.6;
    draw(M.sphere, mMul(mTrans(b.pos[0], b.pos[1], b.pos[2]), mScale(b.s, b.s, b.s)), RGB.cyan, a);
  }
  /* частицы */
  for (const p of particles) {
    const s = 0.15 + p.t * 0.2;
    draw(M.sphere, mMul(mTrans(p.pos[0], p.pos[1], p.pos[2]), mScale(s, s, s)), p.col);
  }

  /* поверхность воды (снизу) */
  const wm = mMul(mTrans(0, WATER_Y, 0), mScale(HALF * 2.4, 1, HALF * 2.4));
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  draw(M.quad, wm, hex3('#66ccff'), 0.4);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
}

function renderFallback() {
  hcx.fillStyle = '#001144';
  hcx.fillRect(0, 0, W, H);
  drawTextC('НЕТ WEBGL', H / 2 - 20, P.red, 2);
  drawTextC('ОБНОВИТЕ БРАУЗЕР', H / 2 + 4, P.white, 1);
}

/* ── HUD и экраны ────────────────────────────────────────────── */
function drawHUD() {
  hcx.clearRect(0, 0, W, H);
  if (!ok3D || !gl) { renderFallback(); return; }

  if (game.state === 'title') { drawTitle(); return; }
  if (game.state === 'gameover') { drawGameOver(); return; }
  if (game.state === 'victory') { drawVictory(); return; }

  /* полоса HUD */
  hcx.fillStyle = 'rgba(0,0,20,0.72)';
  hcx.fillRect(0, 0, W, HUD_H);
  hcx.fillStyle = P.cyan;
  hcx.fillRect(0, HUD_H, W, 1);

  /* сердца (не больше пяти — выше лимит жизней всё равно не поднимается) */
  const hpShow = Math.min(game.lives, 5);
  for (let i = 0; i < hpShow; i++) {
    drawText('♥', 4 + i * 9, 4, P.red, 1);
  }
  const L = LEVELS[game.level];
  drawText('ГЛ.' + (game.level + 1) + ' ' + L.name, 4 + Math.max(hpShow, 3) * 9 + 6, 5, P.cyan, 1);
  const s = String(game.score).padStart(6, '0');
  drawText(s, W - textWidth(s, 1) - 4, 5, P.yel, 1);

  /* сокровища */
  if (!game.bossActive) {
    const t = 'СОКРОВИЩА ' + game.treasuresGot + '/' + game.treasuresTotal;
    drawText(t, 4, H - 12, P.yel, 1);
  } else if (boss) {
    /* полоса здоровья босса */
    drawTextC(boss.name, HUD_H + 6, P.red, 1);
    const bw = 160, bx = (W - bw) / 2, by = HUD_H + 16;
    hcx.fillStyle = P.black; hcx.fillRect(bx - 1, by - 1, bw + 2, 7);
    hcx.fillStyle = P.dred; hcx.fillRect(bx, by, bw, 5);
    hcx.fillStyle = P.red; hcx.fillRect(bx, by, Math.max(0, bw * boss.hp / boss.maxHp), 5);
  }

  /* компас на ближайшее сокровище (или на босса) */
  if (game.state === 'play') drawCompass();

  /* сообщение по центру */
  if (msg) {
    drawTextC(msg.text, H / 2 - 30, msg.col, 1);
  }

  if (game.state === 'intro') {
    hcx.fillStyle = 'rgba(0,0,30,0.62)';
    hcx.fillRect(0, 0, W, H);
    drawTextC('ГЛАВА ' + (game.level + 1), 48, P.lgrey, 1);
    drawTextC(L.name, 64, P.cyan, 2);
    drawTextC('СОБЕРИ ' + L.treasures + ' СОКРОВИЩ', 94, P.yel, 1);
    drawTextC('БОСС: ' + L.bossName, 108, P.red, 1);
    drawTextC('КОМПАС ВНИЗУ СПРАВА — К БЛИЖАЙШЕМУ СУНДУКУ', 124, P.lgrey, 1);
    if (((game.time * 2) | 0) % 2 === 0) {
      drawTextC(IS_TOUCH ? 'КАСАНИЕ — НАЧАТЬ' : 'ПРОБЕЛ / A — НАЧАТЬ', 146, P.white, 1);
    }
  }
  if (game.state === 'pause') {
    hcx.fillStyle = 'rgba(0,0,30,0.6)';
    hcx.fillRect(0, 0, W, H);
    drawTextC('ПАУЗА', 80, P.white, 2);
    drawTextC(IS_TOUCH ? 'II — ПРОДОЛЖИТЬ' : 'P / START — ПРОДОЛЖИТЬ', 104, P.lgrey, 1);
    drawTextC(muted ? 'M — ЗВУК ВКЛ' : 'M — ЗВУК ВЫКЛ', 120, P.lgrey, 1);
  }
  if (game.state === 'cleared') {
    hcx.fillStyle = 'rgba(0,20,40,0.55)';
    hcx.fillRect(0, 0, W, H);
    drawTextC('ГЛАВА ПРОЙДЕНА!', 70, P.green, 2);
    drawTextC('+' + 1000, 96, P.yel, 1);
  }

  /* красная вспышка при ранении */
  if (hurtFlash > 0 && game.state === 'play') {
    const a = hurtFlash / 0.45;
    hcx.fillStyle = 'rgba(255,0,0,' + (0.16 * a).toFixed(3) + ')';
    hcx.fillRect(0, 0, W, H);
    hcx.strokeStyle = 'rgba(255,60,60,' + (0.85 * a).toFixed(3) + ')';
    hcx.lineWidth = 4;
    hcx.strokeRect(2, 2, W - 4, H - 4);
  }
}

/* ближайшая цель: босс, если он на арене, иначе нетронутый сундук */
function nearestObjective() {
  if (boss) return { pos: boss.pos, col: P.red, boss: true };
  let best = null, bd = Infinity;
  for (const tr of treasures) {
    if (tr.taken) continue;
    const d = dist3(player.pos, tr.pos);
    if (d < bd) { bd = d; best = tr; }
  }
  return best ? { pos: best.pos, col: P.yel, boss: false } : null;
}

/* компас в правом нижнем углу: стрелка смотрит на цель относительно курса */
function drawCompass() {
  const obj = nearestObjective();
  if (!obj) return;
  const cx = W - 18, cy = H - 18;
  const dx = obj.pos[0] - player.pos[0], dz = obj.pos[2] - player.pos[2];
  const dist = Math.round(Math.hypot(dx, dz, obj.pos[1] - player.pos[1]));
  /* циферблат */
  hcx.fillStyle = 'rgba(0,0,20,0.72)';
  hcx.beginPath(); hcx.arc(cx, cy, 12, 0, Math.PI * 2); hcx.fill();
  hcx.strokeStyle = P.dcyan; hcx.lineWidth = 1;
  hcx.beginPath(); hcx.arc(cx, cy, 12, 0, Math.PI * 2); hcx.stroke();
  /* стрелка: rot = 0 — цель прямо по курсу */
  const rot = player.yaw - Math.atan2(dx, dz);
  hcx.save();
  hcx.translate(cx, cy); hcx.rotate(rot);
  hcx.fillStyle = obj.col;
  hcx.beginPath();
  hcx.moveTo(0, -9); hcx.lineTo(6, 6); hcx.lineTo(0, 3); hcx.lineTo(-6, 6);
  hcx.closePath(); hcx.fill();
  if (obj.boss) {
    hcx.fillStyle = P.white;
    hcx.beginPath(); hcx.arc(0, 0, 2, 0, Math.PI * 2); hcx.fill();
  }
  hcx.restore();
  /* дистанция до цели */
  const txt = String(dist);
  const tw = textWidth(txt, 1);
  hcx.fillStyle = 'rgba(0,0,20,0.62)';
  hcx.fillRect(cx - 16 - tw, H - 23, tw + 5, 10);
  drawText(txt, cx - 14 - tw, H - 21, obj.col, 1);
}

function drawTitle() {
  /* мягкие затемнения сверху и снизу — текст читается на любом фоне рифа */
  const topGrad = hcx.createLinearGradient(0, 0, 0, 122);
  topGrad.addColorStop(0, 'rgba(0,0,25,0.78)');
  topGrad.addColorStop(0.7, 'rgba(0,0,25,0.42)');
  topGrad.addColorStop(1, 'rgba(0,0,25,0)');
  hcx.fillStyle = topGrad;
  hcx.fillRect(0, 0, W, 122);
  const botGrad = hcx.createLinearGradient(0, 116, 0, H);
  botGrad.addColorStop(0, 'rgba(0,0,25,0)');
  botGrad.addColorStop(0.28, 'rgba(0,0,25,0.62)');
  botGrad.addColorStop(1, 'rgba(0,0,25,0.86)');
  hcx.fillStyle = botGrad;
  hcx.fillRect(0, 116, W, H - 116);
  /* радужный заголовок с тенью */
  const cols = [P.red, P.yel, P.green, P.cyan, P.mag, P.white];
  const t1 = 'ПОДВОДНЫЙ';
  const t2 = 'МИР';
  let x1 = Math.round((W - textWidth(t1, 3)) / 2);
  for (let i = 0; i < t1.length; i++) {
    const yy = 28 + Math.sin(titleT * 3 + i * 0.5) * 4;
    drawText(t1[i], x1 + 2, yy + 3, P.black, 3);
    drawText(t1[i], x1, yy, cols[i % cols.length], 3);
    x1 += 18;
  }
  let x2 = Math.round((W - textWidth(t2, 3)) / 2);
  for (let i = 0; i < t2.length; i++) {
    const yy = 60 + Math.sin(titleT * 3 + i * 0.5 + 1) * 4;
    drawText(t2[i], x2 + 2, yy + 3, P.black, 3);
    drawText(t2[i], x2, yy, cols[(i + 3) % cols.length], 3);
    x2 += 18;
  }
  drawTextC('8 ГЛАВ · КОРАЛЛЫ · СОКРОВИЩА · 8 БОССОВ', 98, P.cyan, 1);
  if (record > 0) drawTextC('РЕКОРД ' + String(record).padStart(6, '0'), 110, P.yel, 1);
  if (((titleT * 2) | 0) % 2 === 0) drawTextC(IS_TOUCH ? 'КАСАНИЕ — СТАРТ' : 'ПРОБЕЛ / A / КЛИК — СТАРТ', 126, P.white, 1);
  if (IS_TOUCH) {
    drawTextC('КРЕСТОВИНА — ПЛЫТЬ И ПОВОРОТ', 142, P.lgrey, 1);
    drawTextC('A — МЕЧ · B/Y — ВВЕРХ/ВНИЗ · II — ПАУЗА', 154, P.lgrey, 1);
  } else {
    drawTextC('W/S — ХОД · A/D — ПОВОРОТ · ПРОБЕЛ — МЕЧ', 142, P.lgrey, 1);
    drawTextC('SHIFT/CTRL — ГЛУБИНА · M — ЗВУК ' + (muted ? 'ВЫКЛ' : 'ВКЛ'), 154, P.lgrey, 1);
  }
  drawTextC('ГЕЙМПАД: СТИК — ПЛАВАТЬ · A — МЕЧ', 168, P.lgrey, 1);
  drawTextC('RT/LT — ГЛУБИНА · START — ПАУЗА', 180, P.lgrey, 1);
  /* рыбки на титуле — пикселями на HUD-канвасе */
  for (let i = 0; i < 5; i++) {
    const a = titleT * (0.5 + i * 0.2) + i * 1.3;
    const x = W / 2 + Math.cos(a) * (60 + i * 12);
    const y = 118 + Math.sin(a * 1.3) * 8 + i * 4;
    hcx.fillStyle = P[c2name(fishColsTitle[i % fishColsTitle.length])];
    hcx.fillRect(x, y, 6, 3);
    hcx.fillRect(x + 6, y + 1, 2, 1);
  }
}
const fishColsTitle = [RGB.cyan, RGB.yel, RGB.mag, RGB.green, RGB.pink];
function c2name(rgb) {
  for (const k in RGB) if (RGB[k] === rgb) return k;
  return 'white';
}

function drawGameOver() {
  hcx.fillStyle = 'rgba(40,0,0,0.64)';
  hcx.fillRect(0, 0, W, H);
  drawTextC('ИГРА ОКОНЧЕНА', 62, P.red, 2);
  const s = String(game.score).padStart(6, '0');
  drawTextC('ОЧКИ ' + s, 90, P.yel, 1);
  if (newRecord) {
    drawTextC('НОВЫЙ РЕКОРД!', 106, ((game.time * 4) | 0) % 2 === 0 ? P.green : P.yel, 1);
  } else {
    drawTextC('РЕКОРД ' + String(record).padStart(6, '0'), 106, P.cyan, 1);
  }
  if (((game.time * 2) | 0) % 2 === 0) drawTextC(IS_TOUCH ? 'КАСАНИЕ — В МЕНЮ' : 'ПРОБЕЛ / КЛИК / A — В МЕНЮ', 136, P.white, 1);
}

function drawVictory() {
  hcx.fillStyle = 'rgba(0,20,40,0.66)';
  hcx.fillRect(0, 0, W, H);
  const cols = [P.yel, P.green, P.cyan, P.mag];
  drawTextC('ПОДВОДНЫЙ МИР', 48, P.cyan, 2);
  drawTextC('ПРОЙДЕН!', 70, cols[((game.time * 3) | 0) % cols.length], 2);
  const s = String(game.score).padStart(6, '0');
  drawTextC('ОЧКИ ' + s, 96, P.yel, 1);
  if (newRecord) {
    drawTextC('НОВЫЙ РЕКОРД!', 110, ((game.time * 4) | 0) % 2 === 0 ? P.green : P.yel, 1);
  } else {
    drawTextC('РЕКОРД ' + String(record).padStart(6, '0'), 110, P.cyan, 1);
  }
  drawTextC('ВЛАДЫКА ГЛУБИН ПОВЕРЖЕН', 126, P.green, 1);
  if (((game.time * 2) | 0) % 2 === 0) drawTextC(IS_TOUCH ? 'КАСАНИЕ — В МЕНЮ' : 'ПРОБЕЛ / КЛИК / A — В МЕНЮ', 148, P.white, 1);
}

/* ── главный цикл ────────────────────────────────────────────── */
let lastT = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  update(dt);
  render();
  drawHUD();
  requestAnimationFrame(loop);
}

/* стартовый мир для титульного экрана */
initTitleScene();

requestAnimationFrame(loop);

/* ── тестовые хуки (для e2e) ─────────────────────────────────── */
const __errors = [];
window.addEventListener('error', e => __errors.push(String(e.message || e)));

window.__test = {
  errors: __errors,
  font: FONT,
  state() {
    return {
      state: game.state, level: game.level, lives: game.lives, score: game.score,
      treasuresGot: game.treasuresGot, treasuresTotal: game.treasuresTotal,
      bossActive: game.bossActive,
      bossName: boss ? boss.name : null,
      bossHp: boss ? boss.hp : null,
      enemies: enemies.length,
      fishes: fishes.length,
      shipwreck: shipwreck.length,
      shots: shots.length,
      trail: trail.length,
      rays: rays.length,
      record, newRecord, muted,
      playerPos: player.pos.slice(),
      yaw: player.yaw,
      swing: player.swingT,
      attackCD: player.attackCD,
      webgl: ok3D,
      levels: LEVELS.length,
      staticVerts: staticMesh ? staticMesh.count : 0,
    };
  },
  start() { primaryAction(); },
  pressKey(code, down) { keys[code] = down; },
  hurt() { player.inv = 0; hurtPlayer(1); },
  setLives(n) { game.lives = n; },
  collectAll() {
    for (const tr of treasures) if (!tr.taken) { tr.taken = true; game.treasuresGot++; }
    if (game.treasuresGot >= game.treasuresTotal && !game.bossActive) spawnBoss();
  },
  killBoss() { if (boss) { boss.hp = 0; bossDefeated(); } },
  /* ставит героя в 2.5 юнитах от босса лицом к нему — для проверки боя мечом */
  warpToBoss() {
    if (!boss) return false;
    const dx = player.pos[0] - boss.pos[0], dz = player.pos[2] - boss.pos[2];
    const d = Math.hypot(dx, dz) || 1;
    player.pos[0] = boss.pos[0] + dx / d * 2.5;
    player.pos[1] = boss.pos[1];
    player.pos[2] = boss.pos[2] + dz / d * 2.5;
    player.yaw = Math.atan2(boss.pos[0] - player.pos[0], boss.pos[2] - player.pos[2]);
    return true;
  },
  /* ставит героя в 2.5 юнитах от врага № i лицом к нему — для проверки «враг погибает» */
  warpToEnemy(i) {
    const e = enemies[i];
    if (!e) return false;
    const dx = player.pos[0] - e.pos[0], dz = player.pos[2] - e.pos[2];
    const d = Math.hypot(dx, dz) || 1;
    player.pos[0] = e.pos[0] + dx / d * 2.5;
    player.pos[1] = e.pos[1];
    player.pos[2] = e.pos[2] + dz / d * 2.5;
    player.yaw = Math.atan2(e.pos[0] - player.pos[0], e.pos[2] - player.pos[2]);
    return true;
  },
  setLevel(n) { startLevel(n); game.state = 'play'; },
};