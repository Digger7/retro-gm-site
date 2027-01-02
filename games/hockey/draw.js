/* ═══════════════════════════════════════════════════════════════
    «ХОККЕЙ: ЛЕДОВАЯ БИТВА» — рисование: арена, каток, хоккеисты,
    шайба, эффекты, HUD, меню и заставки. Логический кадр 800×520.
    ═══════════════════════════════════════════════════════════════ */
'use strict';

const FONT = 'ui-monospace,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace';
const CONFETTI_COLS = ['#ff3d52', '#2f8cff', '#ffd84a', '#ffffff', '#8df3ff', '#ff8a5c', '#7dffb2', '#ff7ad9'];

/* ── примитивы ──────────────────────────────────────────────── */
function rrPath(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}
function notchPath(g, x, y, w, h, c) {
  c = Math.min(c, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c);
  g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h);
  g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c);
  g.closePath();
}
function fillRR(g, x, y, w, h, r, fill, stroke, lw) {
  rrPath(g, x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1.5; g.stroke(); }
}
function fillNotch(g, x, y, w, h, c, fill, stroke, lw) {
  notchPath(g, x, y, w, h, c);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1.5; g.stroke(); }
}
function txt(g, s, x, y, size, col, align, weight, stroke, sw) {
  g.font = `${weight || 700} ${size}px ${FONT}`;
  g.textAlign = align || 'left'; g.textBaseline = 'middle';
  if (stroke) { g.lineJoin = 'round'; g.strokeStyle = stroke; g.lineWidth = sw || 4; g.strokeText(s, x, y); }
  g.fillStyle = col; g.fillText(s, x, y);
}
function starPath(g, x, y, r, n, inner) {
  n = n || 5; inner = inner === undefined ? 0.45 : inner;
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * inner : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
}
function pixelsStar(g, x, y, r, col) { // «пиксельная» звезда из квадратиков
  g.fillStyle = col;
  const u = Math.max(1, Math.round(r / 3));
  const cells = [[0, -3], [-1, -2], [0, -2], [1, -2], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1],
    [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1],
    [-1, 2], [0, 2], [1, 2], [0, 3], [-3, 0], [-4, 0], [3, 0], [4, 0]];
  for (const c of cells) g.fillRect(Math.round(x + c[0] * u), Math.round(y + c[1] * u), u, u);
}

/* ── статичный фон: трибуны, каток, борта, ворота ────────────── */
let bgCanvas = null;
function seededRand(seed) {
  let s = seed >>> 0;
  return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

function drawCrowd(g) {
  /* трибуны вокруг катка */
  g.fillStyle = '#080d22'; g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#0d1432'); gr.addColorStop(0.5, '#0a1028'); gr.addColorStop(1, '#070b1e');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const rand = seededRand(9917);
  const pal = ['#e6d7b8', '#d46a6a', '#5d8fe0', '#e0b84f', '#6fd3b0', '#b56ee0', '#f0f3ff', '#e08a4a', '#5fb4e6', '#c85a8e'];
  const innerL = RINK.L - 3, innerR = RINK.R + 3, innerT = RINK.T - 3, innerB = RINK.B + 3;
  /* ряды кресел: точки-болельщики */
  for (let y = 4; y <= H - 2; y += 5) {
    for (let x = 4; x <= W - 4; x += 6) {
      const ox = ((y - 4) / 5) % 2 ? 3 : 0;
      const px = x + ox;
      if (px < 2 || px > W - 5) continue;
      if (px > innerL && px < innerR && y > innerT && y < innerB) continue;
      if (px > innerL + 60 && px < innerR - 60 && y < 54 && (px + y) % 2 === 0) { /* верхняя трибуна под табло */ }
      const r = rand();
      if (r < 0.13) { g.fillStyle = '#060a1a'; g.fillRect(px, y, 4, 3); continue; }
      const c = pal[Math.floor(rand() * pal.length)];
      g.globalAlpha = 0.35 + rand() * 0.5;
      g.fillStyle = c; g.fillRect(px, y, 3, 3);
      if (rand() < 0.28) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(px, y, 3, 1); }
    }
  }
  g.globalAlpha = 1;
  /* проходы */
  g.fillStyle = 'rgba(3,6,16,.55)';
  for (let x = 84; x < W; x += 96) { g.fillRect(x, 0, 4, RINK.T - 6); g.fillRect(x, RINK.B + 6, 4, H - RINK.B); }
  g.fillRect(2, 0, 4, H); g.fillRect(W - 6, 0, 4, H);
  /* тёмная виньетка по углам */
  const vg = g.createRadialGradient(CX, CY, 180, CX, CY, 560);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

function boardAd(g, x, y, w, h, col, text, dark) {
  g.fillStyle = col; g.fillRect(x, y, w, h);
  g.fillStyle = dark || 'rgba(0,0,0,.22)'; g.fillRect(x, y + h - 2, w, 2);
  if (text) txt(g, text, x + w / 2, y + h / 2 + 0.5, Math.min(10, h - 2), '#ffffff', 'center', 'bold');
}
function vBoardAd(g, x, y, w, h, col, text) {
  g.fillStyle = col; g.fillRect(x, y, w, h);
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-Math.PI / 2);
  txt(g, text, 0, 0.5, 10, '#ffffff', 'center', 'bold');
  g.restore();
}

function drawNet(g, team, xLine) {
  const T = TEAMS[team], s = team === 'red' ? 1 : -1; // red defends left: net слева от линии
  const m = RINK.mouth, dep = RINK.netDepth, y0 = CY - m, y1 = CY + m;
  const xb = xLine - s * dep;
  g.save();
  /* каркас сетки */
  g.beginPath();
  g.moveTo(xLine, y0);
  g.lineTo(xb + s * 10, y0);
  g.quadraticCurveTo(xb, y0, xb, y0 + 12);
  g.lineTo(xb, y1 - 12);
  g.quadraticCurveTo(xb, y1, xb + s * 10, y1);
  g.lineTo(xLine, y1);
  g.closePath();
  g.fillStyle = 'rgba(6,16,38,.36)'; g.fill();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(214,236,255,.5)'; g.lineWidth = 1;
  for (let x = xb - 2; x <= xLine + 2; x += 6) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
  for (let y = y0; y <= y1; y += 6) { g.beginPath(); g.moveTo(xb, y); g.lineTo(xLine, y); g.stroke(); }
  g.restore();
  g.strokeStyle = T.net; g.lineWidth = 3; g.stroke();
  /* лицевая рамка ворот */
  g.strokeStyle = T.main; g.lineWidth = 4.5;
  g.beginPath(); g.moveTo(xLine, y0); g.lineTo(xLine, y1); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(xLine + s * 1.4, y0 + 2); g.lineTo(xLine + s * 1.4, y1 - 2); g.stroke();
  /* штанги */
  for (const y of [y0, y1]) {
    g.beginPath(); g.arc(xLine, y, RINK.postR, 0, Math.PI * 2);
    g.fillStyle = '#fff6f6'; g.fill(); g.strokeStyle = T.dark; g.lineWidth = 1.5; g.stroke();
  }
  g.restore();
}

function buildBackground() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  drawCrowd(g);

  /* борта (внешний скруглённый прямоугольник) */
  g.save();
  g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  rrPath(g, RINK.L, RINK.T, RINK.R - RINK.L, RINK.B - RINK.T, RINK.radius);
  const bg = g.createLinearGradient(0, RINK.T, 0, RINK.B);
  bg.addColorStop(0, '#f7f9ff'); bg.addColorStop(0.5, '#e2eaf7'); bg.addColorStop(1, '#c4d2e8');
  g.fillStyle = bg; g.fill();
  g.restore();
  rrPath(g, RINK.L, RINK.T, RINK.R - RINK.L, RINK.B - RINK.T, RINK.radius);
  g.strokeStyle = '#070c1c'; g.lineWidth = 3; g.stroke();

  /* реклама на бортах */
  const TY = RINK.T + 2, BH = 13;
  boardAd(g, 110, TY, 86, BH, '#c92a3d', 'ХОККЕЙ');
  boardAd(g, 202, TY, 62, BH, '#2857b8', 'ЛЁД-48');
  boardAd(g, 270, TY, 104, BH, '#1a2340', 'RETRO//ARCADE');
  boardAd(g, 380, TY, 62, BH, '#d99a1f', 'АРЕНА');
  boardAd(g, 448, TY, 86, BH, '#1c7a78', 'ЛЕДОВАЯ');
  boardAd(g, 540, TY, 70, BH, '#8e2440', 'БИТВА');
  boardAd(g, 616, TY, 76, BH, '#1a2340', '2026');
  const BY = RINK.B - BH - 2;
  boardAd(g, 108, BY, 78, BH, '#2857b8', 'СЕКТОР А');
  boardAd(g, 192, BY, 92, BH, '#c92a3d', 'КРАСНЫЕ');
  boardAd(g, 290, BY, 92, BH, '#1a2340', 'RETRO//ARCADE');
  boardAd(g, 388, BY, 92, BH, '#1c7a78', 'СКОРОСТЬ');
  boardAd(g, 486, BY, 92, BH, '#2857b8', 'СИНИЕ');
  boardAd(g, 584, BY, 108, BH, '#d99a1f', 'ЗОЛОТАЯ ШАЙБА');
  vBoardAd(g, RINK.L + 3, 150, 11, 100, '#c92a3d', 'ЛЕДОВАЯ БИТВА');
  vBoardAd(g, RINK.L + 3, 300, 11, 96, '#1a2340', 'RETRO');
  vBoardAd(g, RINK.R - 14, 150, 11, 100, '#2857b8', 'ХОККЕЙ 2026');
  vBoardAd(g, RINK.R - 14, 300, 11, 96, '#1c7a78', 'АРЕНА');

  /* лёд */
  rrPath(g, RINK.IL, RINK.IT, RINK.IR - RINK.IL, RINK.IB - RINK.IT, RINK.rc);
  const ig = g.createLinearGradient(0, RINK.IT, 0, RINK.IB);
  ig.addColorStop(0, '#f4fbff'); ig.addColorStop(0.45, '#dff0fd'); ig.addColorStop(1, '#c7e1f7');
  g.fillStyle = ig; g.fill();
  g.save();
  rrPath(g, RINK.IL, RINK.IT, RINK.IR - RINK.IL, RINK.IB - RINK.IT, RINK.rc);
  g.clip();
  /* диагональный блик прожекторов */
  const sh = g.createLinearGradient(RINK.IL, RINK.IT, RINK.IR, RINK.IB);
  sh.addColorStop(0, 'rgba(255,255,255,.34)'); sh.addColorStop(0.28, 'rgba(255,255,255,0)');
  sh.addColorStop(0.55, 'rgba(255,255,255,.16)'); sh.addColorStop(0.72, 'rgba(255,255,255,0)');
  sh.addColorStop(1, 'rgba(110,170,230,.22)');
  g.fillStyle = sh; g.fillRect(RINK.IL, RINK.IT, RINK.IR - RINK.IL, RINK.IB - RINK.IT);
  /* лёгкая пиксельная «снежная» текстура */
  const rand = seededRand(1337);
  for (let i = 0; i < 520; i++) {
    const x = RINK.IL + Math.floor(rand() * (RINK.IR - RINK.IL)), y = RINK.IT + Math.floor(rand() * (RINK.IB - RINK.IT));
    g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(120,165,215,.22)';
    g.fillRect(x, y, 2, 2);
  }
  /* царапины коньков */
  for (let i = 0; i < 60; i++) {
    const x = RINK.IL + rand() * (RINK.IR - RINK.IL), y = RINK.IT + rand() * (RINK.IB - RINK.IT);
    const a = rand() * Math.PI * 2, len = 16 + rand() * 58;
    g.strokeStyle = `rgba(90,140,200,${0.08 + rand() * 0.12})`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rand() - 0.5) * 14, y + Math.sin(a) * len * 0.5 + (rand() - 0.5) * 14,
      x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  /* лёгкая тонировка зон */
  g.fillStyle = 'rgba(255,90,110,.05)'; g.fillRect(RINK.IL, RINK.IT, RINK.blueL - RINK.IL, RINK.IB - RINK.IT);
  g.fillStyle = 'rgba(70,130,255,.055)'; g.fillRect(RINK.blueR, RINK.IT, RINK.IR - RINK.blueR, RINK.IB - RINK.IT);

  /* линии */
  g.fillStyle = '#e0485a'; g.fillRect(CX - 3.5, RINK.IT, 7, RINK.IB - RINK.IT);
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(CX - 1, RINK.IT, 1.5, RINK.IB - RINK.IT);
  for (const bx of [RINK.blueL, RINK.blueR]) {
    g.fillStyle = '#2f6fdd'; g.fillRect(bx - 4.5, RINK.IT, 9, RINK.IB - RINK.IT);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(bx - 4.5, RINK.IT, 2, RINK.IB - RINK.IT);
  }
  /* линии ворот */
  for (const gx of [RINK.GL, RINK.GR]) {
    g.strokeStyle = 'rgba(214,64,82,.72)'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(gx, RINK.IT); g.lineTo(gx, RINK.IB); g.stroke();
  }
  /* круг вбрасывания в центре */
  g.beginPath(); g.arc(CX, CY, 56, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,.36)'; g.fill();
  g.strokeStyle = '#e0485a'; g.lineWidth = 2.6; g.stroke();
  g.beginPath(); g.arc(CX, CY, 39, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(47,111,221,.6)'; g.lineWidth = 1.6; g.stroke();
  txt(g, 'RETRO', CX, CY - 8, 14, '#7695c4', 'center', 'bold');
  txt(g, 'ARCADE', CX, CY + 8, 12, '#7695c4', 'center', 'bold');
  g.fillStyle = '#e0485a'; g.beginPath(); g.arc(CX, CY, 4.5, 0, Math.PI * 2); g.fill();
  /* круги розыгрыша */
  for (const [fx, fy] of RINK.faceoffs) {
    g.beginPath(); g.arc(fx, fy, RINK.faceoffR, 0, Math.PI * 2);
    g.strokeStyle = '#e0485a'; g.lineWidth = 2.2; g.stroke();
    g.beginPath(); g.arc(fx, fy, 4.6, 0, Math.PI * 2); g.fillStyle = '#e0485a'; g.fill();
    g.beginPath(); g.arc(fx, fy, 1.8, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  }
  /* вратарские зоны */
  g.beginPath(); g.arc(RINK.GL, CY, 35, -Math.PI / 2, Math.PI / 2); g.closePath();
  g.fillStyle = 'rgba(70,150,255,.26)'; g.fill(); g.strokeStyle = '#df4a5c'; g.lineWidth = 2.2; g.stroke();
  g.beginPath(); g.arc(RINK.GR, CY, 35, Math.PI / 2, Math.PI * 1.5); g.closePath();
  g.fillStyle = 'rgba(255,80,100,.15)'; g.fill(); g.strokeStyle = '#2f78df'; g.lineWidth = 2.2; g.stroke();
  g.restore();

  /* жёлтый борт у льда */
  rrPath(g, RINK.IL, RINK.IT, RINK.IR - RINK.IL, RINK.IB - RINK.IT, RINK.rc);
  g.strokeStyle = '#ffcf4a'; g.lineWidth = 2.6; g.stroke();
  rrPath(g, RINK.IL + 1.5, RINK.IT + 1.5, RINK.IR - RINK.IL - 3, RINK.IB - RINK.IT - 3, RINK.rc - 1.5);
  g.strokeStyle = 'rgba(20,40,80,.35)'; g.lineWidth = 1.2; g.stroke();

  /* ворота и сетки */
  drawNet(g, 'red', RINK.GL);
  drawNet(g, 'blue', RINK.GR);

  /* блик на бортах */
  rrPath(g, RINK.L + 1.5, RINK.T + 1.5, RINK.R - RINK.L - 3, RINK.B - RINK.T - 3, RINK.radius - 1.5);
  g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1.2; g.stroke();

  return c;
}

/* ── хоккеисты ──────────────────────────────────────────────── */
function drawSkaterBody(g, sk, T) {
  /* коньки */
  g.fillStyle = '#0e1730'; g.fillRect(-11, -9.5, 9, 4); g.fillRect(-11, 5.5, 9, 4);
  g.fillStyle = '#dbe8ff'; g.fillRect(-12, -9.5, 2, 4); g.fillRect(-12, 5.5, 2, 4);
  /* клюшка: замах/бросок/приём */
  const sw = sk.shotAnim > 0 ? Math.sin((1 - sk.shotAnim / 0.2) * Math.PI) : 0;
  const ca = sk.checkT > 0 ? Math.sin((1 - sk.checkT / PHYS.checkWindow) * Math.PI) : 0;
  g.save();
  g.translate(3, 6.5); g.rotate(-sw * 0.75 + ca * 0.3);
  g.lineCap = 'round';
  g.strokeStyle = '#e2b877'; g.lineWidth = 2.7;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(15 + sw * 4, -1); g.stroke();
  g.strokeStyle = '#fbe6b8'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(15 + sw * 4, -1); g.lineTo(18 + sw * 4, 5.5); g.stroke();
  g.restore();
  /* корпус */
  g.beginPath(); g.ellipse(0, 0, 10, 8.6, 0, 0, Math.PI * 2);
  g.fillStyle = T.main; g.fill(); g.strokeStyle = T.deeper; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.ellipse(-3.5, 0, 4.4, 6.5, 0, 0, Math.PI * 2);
  g.fillStyle = T.dark; g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1;
  /* плечи */
  g.fillStyle = T.dark;
  g.beginPath(); g.arc(2.5, -8, 3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(2.5, 8, 3, 0, Math.PI * 2); g.fill();
  /* номер */
  txt(g, String(7 + sk.idx * 3 + (sk.team === 'blue' ? 1 : 0)), 0.5, 0.8, 7.5, T.light, 'center', 'bold');
  /* шлем */
  g.beginPath(); g.arc(5, 0, 5.1, 0, Math.PI * 2);
  g.fillStyle = T.dark; g.fill(); g.strokeStyle = '#070d1e'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = T.trim; g.fillRect(6.8, -2.6, 3.2, 5.2);
  g.beginPath(); g.arc(3.4, -2, 1.7, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.38)'; g.fill();
}

function drawGoalieBody(g, sk, T) {
  /* щитки */
  fillRR(g, -1, -15.5, 12, 7.4, 3.2, T.light, T.dark, 1.6);
  fillRR(g, -1, 8.1, 12, 7.4, 3.2, T.light, T.dark, 1.6);
  g.fillStyle = T.main; g.fillRect(2, -14, 3, 4.4); g.fillRect(2, 9.6, 3, 4.4);
  /* клюшка вратаря */
  g.lineCap = 'round';
  g.strokeStyle = '#e2b877'; g.lineWidth = 3.2;
  g.beginPath(); g.moveTo(3, 5.5); g.lineTo(14, 1); g.stroke();
  g.strokeStyle = '#fbe6b8'; g.lineWidth = 3.8;
  g.beginPath(); g.moveTo(14, 1); g.lineTo(15.5, -10); g.stroke();
  /* блин и ловушка */
  fillRR(g, 1.5, -16, 7.5, 6.5, 2, T.trim, T.dark, 1.4);
  g.beginPath(); g.arc(6, 10.5, 4.3, 0, Math.PI * 2); g.fillStyle = T.light; g.fill(); g.strokeStyle = T.dark; g.lineWidth = 1.4; g.stroke();
  /* корпус */
  g.beginPath(); g.ellipse(-1.5, 0, 10.5, 11.2, 0, 0, Math.PI * 2);
  g.fillStyle = T.main; g.fill(); g.strokeStyle = T.deeper; g.lineWidth = 2; g.stroke();
  g.fillStyle = T.trim; g.fillRect(-6.5, -3, 5.5, 6);
  txt(g, '1', -3.8, 0.5, 7, T.dark, 'center', 'bold');
  /* маска */
  g.beginPath(); g.arc(3, 0, 5.7, 0, Math.PI * 2); g.fillStyle = T.dark; g.fill(); g.strokeStyle = '#070d1e'; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = T.light; g.lineWidth = 1;
  g.beginPath(); g.moveTo(6.2, -3.6); g.lineTo(6.2, 3.6); g.moveTo(8.3, -2.4); g.lineTo(8.3, 2.4); g.stroke();
  g.beginPath(); g.arc(2.4, -2, 1.7, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.32)'; g.fill();
}

function drawSkater(g, sk, G) {
  const T = TEAMS[sk.team];
  const t = G.time || 0, ut = G.uiT || 0;
  const x = sk.x, y = sk.y;
  const playing = G.state === 'play';
  const active = sk.team === 'red' && !sk.gk && sk.idx === G.active && (playing || G.state === 'vs' || G.state === 'break');
  /* тень */
  g.fillStyle = 'rgba(8,22,52,.28)';
  g.beginPath(); g.ellipse(x + 3, y + 5, sk.gk ? 15 : 12, sk.gk ? 11 : 8.5, 0, 0, Math.PI * 2); g.fill();
  /* кольцо активного игрока */
  if (active) {
    const pul = 0.5 + 0.5 * Math.sin(ut * 5.5);
    g.strokeStyle = `rgba(255,224,90,${0.55 + pul * 0.4})`; g.lineWidth = 2.6;
    g.beginPath(); g.ellipse(x, y + 3, 21 + pul * 2.5, 16 + pul * 2, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,224,90,.25)'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(x, y + 3, 21 + pul * 2.5, 16 + pul * 2, 0, 0, Math.PI * 2); g.stroke();
  }
  /* след конька */
  const spd = Math.hypot(sk.vx, sk.vy);
  if (spd > 170 && playing) {
    const a = Math.atan2(sk.vy, sk.vx);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2;
    for (const off of [-6, 5]) {
      const px = x - Math.cos(a) * 10 - Math.sin(a) * off, py = y - Math.sin(a) * 10 + Math.cos(a) * off;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px - Math.cos(a) * 9, py - Math.sin(a) * 9); g.stroke();
    }
  }
  let bounce = 0;
  if (sk.celebrate === 1) bounce = -Math.abs(Math.sin(t * 9 + sk.idx * 1.3)) * 5;
  g.save();
  g.translate(x, y + bounce);
  if (sk.stunT > 0) g.rotate(Math.sin(t * 26 + sk.idx) * 0.15);
  g.rotate(sk.dir || 0);
  if (sk.gk) drawGoalieBody(g, sk, T); else drawSkaterBody(g, sk, T);
  g.restore();
  /* искры над оглушённым */
  if (sk.stunT > 0) {
    for (let i = 0; i < 3; i++) {
      const a = t * 7 + i * 2.094;
      pixelsStar(g, x + Math.cos(a) * 12, y - 18 + Math.sin(a) * 4, 3.6, i === 0 ? '#fff3a0' : '#8df3ff');
    }
  }
  /* замах синего — предупреждение */
  if (!sk.gk && sk.team === 'blue' && sk.windup > 0 && G.aiOn && playing) {
    const b = 0.5 + 0.5 * Math.sin(ut * 22);
    fillNotch(g, x - 10, y - 42, 20, 19, 4, b > 0.5 ? '#ffb347' : '#ff7a3c', '#3a1700', 2);
    txt(g, '!', x, y - 32, 15, '#2a1200', 'center', 'bold');
  }
  /* индикатор замаха игрока */
  if (active && G.charging && playing) {
    const w = 58, h = 9;
    const bx = clamp(x - w / 2, RINK.IL - 8, RINK.IR - w + 8), by = y - 45;
    fillNotch(g, bx - 3, by - 3, w + 24, h + 6, 3, 'rgba(5,10,26,.9)', '#ffe15a', 1.5);
    const c = clamp(G.charge || 0, 0, 1);
    g.fillStyle = c < 0.45 ? '#8df3ff' : c < 0.78 ? '#ffe15a' : '#ff6b3d';
    g.fillRect(bx, by, Math.max(2, w * c), h);
    g.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 1; i < 4; i++) g.fillRect(Math.round(bx + w * i / 4), by, 1, h);
    const ax = bx + w + 11, ay = by + h / 2;
    if (G.aim === 'up' || G.aim === 'down') {
      const s = G.aim === 'up' ? -1 : 1;
      g.fillStyle = '#ffe15a';
      g.beginPath(); g.moveTo(ax, ay + s * 6); g.lineTo(ax - 5.5, ay - s * 3); g.lineTo(ax + 5.5, ay - s * 3); g.closePath(); g.fill();
      txt(g, G.aim === 'up' ? 'В' : 'Н', ax, ay + s * 12, 9, '#ffe15a', 'center', 'bold');
    } else txt(g, '•', ax, ay - 1, 15, '#9fb8de', 'center', 'bold');
  }
  /* стрелка над активным */
  if (active && playing) {
    const pul = 0.5 + 0.5 * Math.sin(ut * 5.5);
    const ay = y - 30 - pul * 3;
    g.fillStyle = '#ffe15a'; g.strokeStyle = '#4a3000'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x, ay + 9); g.lineTo(x - 7, ay); g.lineTo(x + 7, ay); g.closePath(); g.fill(); g.stroke();
  }
}

function drawPuck(g, p, G) {
  const t = G.uiT || 0;
  if (p.mode === 'dead' && G.state === 'play') {
    const r = 13 + Math.sin(t * 6) * 2.5;
    g.strokeStyle = 'rgba(255,225,90,.85)'; g.lineWidth = 2;
    g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
    g.beginPath(); g.arc(p.x, p.y, r + 5, 0, Math.PI * 2); g.stroke();
  }
  /* след шайбы */
  if (p.mode === 'loose' && p.trail && p.trail.length > 1) {
    const n = p.trail.length;
    for (let i = 0; i < n; i++) {
      const q = p.trail[i], k = (i + 1) / n;
      g.fillStyle = `rgba(24,52,120,${0.035 + 0.13 * k})`;
      g.beginPath(); g.arc(q.x, q.y, 2 + 4.6 * k, 0, Math.PI * 2); g.fill();
    }
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 320) {
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(p.trail[0].x, p.trail[0].y); g.lineTo(p.x, p.y); g.stroke();
    }
  }
  /* тень */
  g.fillStyle = 'rgba(6,18,44,.32)';
  g.beginPath(); g.ellipse(p.x + 2, p.y + 3, PHYS.puckR + 1, PHYS.puckR - 1, 0, 0, Math.PI * 2); g.fill();
  /* шайба */
  g.beginPath(); g.arc(p.x, p.y, PHYS.puckR, 0, Math.PI * 2);
  g.fillStyle = '#141a2c'; g.fill(); g.strokeStyle = '#03060e'; g.lineWidth = 1.6; g.stroke();
  g.beginPath(); g.arc(p.x - 1.7, p.y - 1.8, 2.1, 0, Math.PI * 2); g.fillStyle = 'rgba(175,208,255,.58)'; g.fill();
  if (p.mode === 'loose' && p.isShot) {
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 420) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.4; g.beginPath(); g.arc(p.x, p.y, PHYS.puckR + 3.5, 0, Math.PI * 2); g.stroke(); }
  }
}

/* ── частицы, кольца, всплывающие надписи ───────────────────── */
function drawFx(g, G) {
  for (const r of G.rings) {
    const k = clamp(r.life / r.max, 0, 1);
    g.globalAlpha = k * 0.85;
    g.strokeStyle = r.col; g.lineWidth = 2.4;
    g.beginPath(); g.arc(r.x, r.y, 5 + (1 - k) * r.r0, 0, Math.PI * 2); g.stroke();
  }
  g.globalAlpha = 1;
  for (const p of G.parts) {
    const k = clamp(p.life / p.max, 0, 1);
    if (p.type === 'confetti') {
      g.save(); g.globalAlpha = Math.min(1, k * 2.2);
      g.translate(p.x, p.y); g.rotate(p.rot);
      const sq = 0.4 + 0.6 * Math.abs(Math.sin(p.flut));
      g.fillStyle = p.col; g.fillRect(-p.w / 2, -p.h * sq / 2, p.w, p.h * sq);
      g.restore();
    } else if (p.type === 'star') {
      g.globalAlpha = k;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      starPath(g, 0, 0, p.size * (0.6 + k * 0.6), 4, 0.42);
      g.fillStyle = p.col; g.fill(); g.restore();
    } else {
      g.globalAlpha = k * 0.9;
      g.fillStyle = p.col;
      const a = Math.atan2(p.vy, p.vx);
      g.save(); g.translate(p.x, p.y); g.rotate(a);
      g.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
      g.restore();
    }
  }
  g.globalAlpha = 1;
  for (const p of G.pops) {
    const k = clamp(p.life / p.max, 0, 1);
    const a = clamp(k * 2.4, 0, 1);
    g.globalAlpha = a;
    txt(g, p.text, p.x, p.y - (1 - k) * 24, 15, p.col, 'center', 'bold', 'rgba(4,8,22,.92)', 5);
    g.globalAlpha = 1;
  }
}

/* ── заставка: живые хоккеисты на льду ──────────────────────── */
function drawAttract(g, t) {
  const bez = { time: t, uiT: t, state: 'title', active: -1, charging: false, aiOn: false, gk: {} };
  /* прожекторы */
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    const sx = i ? W - 60 : 60, dx = CX + Math.sin(t * 0.4 + i * 2) * 130;
    const gr = g.createLinearGradient(sx, 0, dx, CY + 80);
    gr.addColorStop(0, 'rgba(130,190,255,.16)'); gr.addColorStop(1, 'rgba(130,190,255,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(sx, 20); g.lineTo(dx - 130, CY + 90); g.lineTo(dx + 130, CY + 90); g.closePath(); g.fill();
  }
  g.restore();
  /* вратари */
  for (const team of ['red', 'blue']) {
    drawSkater(g, { team, idx: 3, gk: true, x: team === 'red' ? RINK.GL + 22 : RINK.GR - 22, y: CY + Math.sin(t * 1.2 + (team === 'blue' ? 1.5 : 0)) * 12,
      vx: 0, vy: 0, dir: team === 'red' ? 0 : Math.PI, stunT: 0, checkT: 0, shotAnim: 0, celebrate: 0, windup: 0 }, bez);
  }
  /* полевые: красные и синие нарезают круги */
  const demo = [];
  for (let i = 0; i < 3; i++) {
    const a = t * 0.5 + i * 2.094;
    demo.push({ team: 'red', idx: i, gk: false,
      x: CX + Math.cos(a) * 185 - 20, y: CY + Math.sin(a) * 105,
      vx: -Math.sin(a) * 185, vy: Math.cos(a) * 105, dir: Math.atan2(Math.cos(a) * 105, -Math.sin(a) * 185),
      stunT: 0, checkT: 0, shotAnim: (i === 0 && Math.sin(t * 2.2) > 0.75) ? 0.12 : 0, celebrate: 0, windup: 0 });
    const b = t * 0.5 + i * 2.094 + Math.PI + 0.4;
    demo.push({ team: 'blue', idx: i, gk: false,
      x: CX + Math.cos(b) * 185 + 20, y: CY + Math.sin(b) * 105,
      vx: -Math.sin(b) * 185, vy: Math.cos(b) * 105, dir: Math.atan2(Math.cos(b) * 105, -Math.sin(b) * 185),
      stunT: 0, checkT: 0, shotAnim: (i === 1 && Math.sin(t * 2.2 + 1.5) > 0.72) ? 0.12 : 0, celebrate: 0, windup: 0 });
  }
  demo.sort((p, q) => p.y - q.y);
  for (const s of demo) drawSkater(g, s, bez);
  /* шайба с лёгким следом */
  const pa = t * 1.25;
  const px = CX + Math.cos(pa) * 96, py = CY + Math.sin(pa * 1.3) * 56;
  for (let i = 1; i <= 5; i++) {
    const q = pa - i * 0.05;
    g.fillStyle = `rgba(24,52,120,${0.05 + 0.03 * (5 - i)})`;
    g.beginPath(); g.arc(CX + Math.cos(q) * 96, CY + Math.sin(q * 1.3) * 56, 3 + i * 0.6, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = 'rgba(6,18,44,.3)'; g.beginPath(); g.ellipse(px + 2, py + 3, 7, 5.5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(px, py, PHYS.puckR, 0, Math.PI * 2); g.fillStyle = '#141a2c'; g.fill();
  g.strokeStyle = '#03060e'; g.lineWidth = 1.6; g.stroke();
  g.beginPath(); g.arc(px - 1.7, py - 1.8, 2, 0, Math.PI * 2); g.fillStyle = 'rgba(175,208,255,.58)'; g.fill();
}

/* ── вспышки трибун ─────────────────────────────────────────── */
const CROWD_FLASHES = (() => {
  const r = seededRand(771);
  const pts = [];
  for (let i = 0; i < 22; i++) {
    const side = i % 4;
    if (side === 0) pts.push([20 + r() * 760, 6 + r() * 44]);
    else if (side === 1) pts.push([20 + r() * 760, 488 + r() * 26]);
    else if (side === 2) pts.push([6 + r() * 28, 80 + r() * 380]);
    else pts.push([766 + r() * 26, 80 + r() * 380]);
  }
  return pts.map((p, i) => ({ x: p[0], y: p[1], ph: r() * 10, sp: 0.7 + r() * 1.4 }));
})();
function drawCrowdFlashes(g, t) {
  for (const f of CROWD_FLASHES) {
    const k = ((t * f.sp + f.ph) % 3.4);
    if (k < 0.11) {
      const a = k < 0.055 ? k / 0.055 : (0.11 - k) / 0.055;
      g.globalAlpha = a * 0.9;
      g.fillStyle = '#fff6cf'; g.fillRect(f.x - 2, f.y - 2, 4, 4);
      g.globalAlpha = a * 0.35; g.fillRect(f.x - 6, f.y - 1, 12, 2); g.fillRect(f.x - 1, f.y - 6, 2, 12);
    }
  }
  g.globalAlpha = 1;
}

function drawFlash(g, G, k) {
  const f = (G.flash || 0) * (k || 1);
  if (f > 0.01) { g.fillStyle = `rgba(255,255,255,${Math.min(0.8, f)})`; g.fillRect(0, 0, W, H); }
}

/* ── главный кадр ───────────────────────────────────────────── */
function drawGame(G, g) {
  if (!bgCanvas) bgCanvas = buildBackground();
  const t = G.uiT || 0;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#050916'; g.fillRect(0, 0, W, H);
  const sh = Math.min(G.shake || 0, 12);
  const ox = sh > 0.3 ? (Math.random() * 2 - 1) * sh : 0;
  const oy = sh > 0.3 ? (Math.random() * 2 - 1) * sh : 0;
  g.save(); g.translate(ox, oy);
  g.drawImage(bgCanvas, 0, 0);
  drawCrowdFlashes(g, t);

  if (G.state === 'title' || G.state === 'help') {
    drawAttract(g, t);
    g.restore();
    if (G.state === 'title') drawTitle(g, G); else drawHelp(g, G);
    drawFlash(g, G, 0.5);
    return;
  }

  /* сцена матча */
  if (G.state === 'play' && G.faceoffT > 0) {
    const pul = 0.5 + 0.5 * Math.sin(t * 9);
    g.strokeStyle = `rgba(255,225,90,${0.35 + pul * 0.45})`; g.lineWidth = 2;
    g.beginPath(); g.arc(CX, CY, 30 + pul * 6, 0, Math.PI * 2); g.stroke();
    txt(g, 'ВБРАСЫВАНИЕ', CX, CY - 96, 15, '#ffe15a', 'center', 'bold', 'rgba(4,9,24,.85)', 5);
  }
  const list = [G.gk.red, G.gk.blue].concat(G.red, G.blue);
  list.sort((a, b) => (a.y + (a.gk ? -2 : 0)) - (b.y + (b.gk ? -2 : 0)));
  for (const sk of list) drawSkater(g, sk, G);
  drawPuck(g, G.puck, G);
  drawFx(g, G);
  g.restore();

  if (G.state !== 'vs' && G.state !== 'over') drawHud(g, G);
  if (G.state === 'vs') drawVs(g, G);
  else if (G.state === 'goal') drawGoal(g, G);
  else if (G.state === 'break') drawBreak(g, G);
  else if (G.state === 'over') drawOver(g, G);
  if (G.paused && G.state !== 'over') drawPause(g, G);
  drawFlash(g, G, 0.8);
}

/* ── HUD матча ──────────────────────────────────────────────── */
function clockStr(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function drawHud(g, G) {
  const L = LEVELS[G.diffIndex];
  /* левая панель: сложность и статистика */
  fillNotch(g, 8, 8, 228, 40, 6, 'rgba(5,10,26,.86)', 'rgba(120,155,220,.4)', 1.5);
  txt(g, 'СЛОЖНОСТЬ: ' + L.name, 18, 21, 11, '#ffd84a', 'left', 'bold');
  for (let i = 0; i < 3; i++) pixelsStar(g, 206 + i * 9, 21, 3.2, i < L.stars ? '#ffd84a' : '#34425f');
  txt(g, `БРОСКИ ${G.stats.shots.red}–${G.stats.shots.blue}   СЕЙВЫ ${G.stats.saves.red}–${G.stats.saves.blue}`, 18, 37, 10.5, '#a9c4e8', 'left', 'bold');
  /* правая панель: звук и пауза */
  fillNotch(g, 564, 8, 228, 40, 6, 'rgba(5,10,26,.86)', 'rgba(120,155,220,.4)', 1.5);
  txt(g, G.muted ? 'ЗВУК: ВЫКЛ  [M]' : 'ЗВУК: ВКЛ  [M]', 782, 21, 11, G.muted ? '#ff9aa4' : '#8df3ff', 'right', 'bold');
  txt(g, 'ПАУЗА [P / ESC]', 782, 37, 10.5, '#a9c4e8', 'right', 'bold');
  /* табло */
  fillNotch(g, 246, 5, 308, 48, 8, 'rgba(4,8,22,.95)', 'rgba(160,200,255,.45)', 1.6);
  g.fillStyle = '#ff3d52'; g.fillRect(250, 10, 4, 38);
  g.fillStyle = '#2f8cff'; g.fillRect(546, 10, 4, 38);
  txt(g, 'КРАСНЫЕ', 300, 15, 9.5, '#ff9aa4', 'center', 'bold');
  txt(g, String(G.score.red), 300, 34, 26, '#ffffff', 'center', '900');
  txt(g, 'СИНИЕ', 500, 15, 9.5, '#9fd4ff', 'center', 'bold');
  txt(g, String(G.score.blue), 500, 34, 26, '#ffffff', 'center', '900');
  txt(g, clockStr(G.clock), 400, 25, 23, G.ot ? '#ffd84a' : '#ffffff', 'center', '900');
  txt(g, G.ot ? 'ОВЕРТАЙМ' : ((G.period + 1) + '-Й ПЕРИОД'), 400, 43, 9.5, G.ot ? '#ffb347' : '#ffd84a', 'center', 'bold');
  g.fillStyle = 'rgba(160,200,255,.22)'; g.fillRect(346, 12, 1, 34); g.fillRect(454, 12, 1, 34);
  /* подсказка в начале матча */
  if (G.hintT > 0 && (G.state === 'play' || G.state === 'break')) {
    g.globalAlpha = clamp(G.hintT / 1.2, 0, 1) * 0.94;
    fillNotch(g, 128, 489, 544, 24, 5, 'rgba(5,10,26,.84)', 'rgba(120,155,220,.3)', 1.2);
    txt(g, 'ПРОБЕЛ — БРОСОК / ПРИЁМ  ·  F — ПАС / СМЕНА  ·  P — ПАУЗА  ·  M — ЗВУК', 400, 501.5, 11, '#cfe4ff', 'center', 'bold');
    g.globalAlpha = 1;
  } else if (G.state === 'play' && G.faceoffT <= 0 && G.ot) {
    txt(g, 'ЗОЛОТАЯ ШАЙБА — ЗАБЕЙ И ПОБЕДИ!', 400, 501, 11, '#ffd84a', 'center', 'bold', 'rgba(4,8,22,.8)', 4);
  }
}

/* ── титульный экран ────────────────────────────────────────── */
function drawTitle(g, G) {
  const t = G.uiT || 0;
  const vg = g.createLinearGradient(0, 40, 0, H);
  vg.addColorStop(0, 'rgba(4,8,22,.30)'); vg.addColorStop(0.5, 'rgba(4,8,22,.72)'); vg.addColorStop(1, 'rgba(4,8,22,.9)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  txt(g, 'RETRO//ARCADE  ·  ПРЕДСТАВЛЯЕТ', 400, 31, 12, '#8fb4ff', 'center', 'bold', '#040916', 4);
  if (G.muted) txt(g, 'ЗВУК ВЫКЛ [M]', 786, 31, 11, '#ff9aa4', 'right', 'bold', '#040916', 4);
  /* большое название */
  const ty = 136;
  g.font = `900 78px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.fillStyle = '#040814'; g.fillText('ХОККЕЙ', 403, ty + 6);
  g.fillStyle = '#1c4fb4'; g.fillText('ХОККЕЙ', 396, ty + 3);
  g.fillStyle = '#d22b43'; g.fillText('ХОККЕЙ', 405, ty + 3);
  g.strokeStyle = '#050a18'; g.lineWidth = 13; g.strokeText('ХОККЕЙ', 400, ty);
  const tg = g.createLinearGradient(0, ty - 40, 0, ty + 40);
  tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.55, '#e2f3ff'); tg.addColorStop(1, '#9dd0ff');
  g.fillStyle = tg; g.fillText('ХОККЕЙ', 400, ty);
  txt(g, 'ЛЕДОВАЯ  БИТВА', 400, 194, 25, '#ffd84a', 'center', 'bold', '#3b1e00', 6);
  pixelsStar(g, 244, 194, 3.6, '#ffd84a'); pixelsStar(g, 556, 194, 3.6, '#ffd84a');
  pixelsStar(g, 274, 194, 2.4, '#ff8a5c'); pixelsStar(g, 526, 194, 2.4, '#5cc8ff');
  /* выбор сложности */
  const L = LEVELS[G.diffIndex];
  for (const r of [UI.titleDiffL, UI.titleDiffR]) {
    fillNotch(g, r.x, r.y, r.w, r.h, 6, 'rgba(10,18,44,.9)', '#7f9bd4', 1.8);
  }
  txt(g, '◀', UI.titleDiffL.x + UI.titleDiffL.w / 2, UI.titleDiffL.y + UI.titleDiffL.h / 2 + 1, 22, '#dfeaff', 'center', 'bold');
  txt(g, '▶', UI.titleDiffR.x + UI.titleDiffR.w / 2, UI.titleDiffR.y + UI.titleDiffR.h / 2 + 1, 22, '#dfeaff', 'center', 'bold');
  txt(g, 'СЛОЖНОСТЬ: ' + L.name, 400, 278, 21, '#ffffff', 'center', 'bold', '#040814', 5);
  for (let i = 0; i < 3; i++) {
    const sx = 400 + (i - 1) * 24, sy = 300;
    starPath(g, sx, sy, 9, 5, 0.45);
    g.fillStyle = i < L.stars ? '#ffd84a' : '#2c3a58'; g.fill();
    g.strokeStyle = i < L.stars ? '#7a5200' : '#4a5b80'; g.lineWidth = 1.4; g.stroke();
  }
  txt(g, L.desc, 400, 329, 12.5, '#bcd4f2', 'center', 'bold');
  /* кнопка «В матч» */
  const b = UI.titleStart, pul = 0.5 + 0.5 * Math.sin(t * 4.2);
  fillNotch(g, b.x - 4 - pul * 3, b.y - 4 - pul * 3, b.w + 8 + pul * 6, b.h + 8 + pul * 6, 11, `rgba(255,205,70,${0.10 + pul * 0.12})`);
  fillNotch(g, b.x, b.y, b.w, b.h, 8, '#ffcf4a', '#2c1a00', 2.6);
  const bg = g.createLinearGradient(0, b.y, 0, b.y + b.h);
  bg.addColorStop(0, '#ffe98e'); bg.addColorStop(0.5, '#ffc83f'); bg.addColorStop(1, '#ef8a1c');
  fillNotch(g, b.x + 3, b.y + 3, b.w - 6, b.h - 6, 6, bg);
  txt(g, '▶  В МАТЧ', 400, b.y + 22, 24, '#1b1206', 'center', '900');
  txt(g, 'ENTER · ПРОБЕЛ · A', 400, b.y + 41, 10.5, 'rgba(27,18,6,.82)', 'center', 'bold');
  /* кнопка помощи */
  const h = UI.titleHelp;
  fillNotch(g, h.x, h.y, h.w, h.h, 5, 'rgba(10,18,44,.88)', '#6f8cc9', 1.5);
  txt(g, 'КАК ИГРАТЬ  [H]', h.x + h.w / 2, h.y + h.h / 2 + 1, 12.5, '#dfeaff', 'center', 'bold');
  /* рекорды */
  const rec = G.record;
  fillNotch(g, 206, 462, 388, 24, 5, 'rgba(5,10,26,.9)', 'rgba(120,155,220,.38)', 1.2);
  txt(g, `ПОБЕД: ${rec.wins}   СЕРИЯ: ${rec.streak}   ЛУЧШАЯ: ${rec.bestStreak}   ЛЕГЕНДА: ${rec.legendWin ? '✓' : '—'}`,
    400, 474.5, 11.5, rec.wins ? '#ffd84a' : '#9fb8de', 'center', 'bold', '#040916', 3);
  txt(g, 'A / ПРОБЕЛ — бросок  ·  B / F — пас  ·  P — пауза  ·  M — звук', 400, 502, 11, '#8098c4', 'center', 'bold', '#040916', 4);
}

/* ── экран «Как играть» ─────────────────────────────────────── */
function drawHelp(g, G) {
  g.fillStyle = 'rgba(3,7,20,.8)'; g.fillRect(0, 0, W, H);
  fillNotch(g, 66, 28, 668, 466, 12, 'rgba(7,13,32,.97)', '#6f8cc9', 2);
  fillNotch(g, 71, 33, 658, 456, 10, null, 'rgba(255,216,74,.22)', 1.2);
  txt(g, 'КАК ИГРАТЬ', 400, 64, 28, '#ffd84a', 'center', '900', '#2a1800', 5);
  txt(g, 'ХОККЕЙ  ·  ЛЕДОВАЯ БИТВА', 400, 90, 12, '#8fb4ff', 'center', 'bold');
  g.fillStyle = 'rgba(120,155,220,.32)'; g.fillRect(98, 104, 604, 1.5);
  const rows = [
    ['ПРОБЕЛ / A', '#ffd84a', 'держать — замах, отпустить — бросок по воротам'],
    ['↑ / ↓', '#ffd84a', 'во время замаха — бросок в верхний или нижний угол'],
    ['F / X / B', '#8df3ff', 'с шайбой — пас партнёру (управление перейдёт к нему)'],
    ['ПРОБЕЛ / A', '#ff8a92', 'без шайбы — силовой приём: отбери шайбу у синего'],
    ['F / X / B', '#8df3ff', 'без шайбы — сменить активного хоккеиста'],
    ['WASD / СТРЕЛКИ', '#dfeaff', 'катание активного игрока'],
  ];
  let y = 130;
  for (const [key, col, text] of rows) {
    fillNotch(g, 92, y - 12, 150, 24, 4, 'rgba(12,22,52,.95)', col, 1.4);
    txt(g, key, 167, y + 0.5, key.length > 9 ? 10.5 : 12, col, 'center', 'bold');
    txt(g, text, 256, y + 0.5, 13.5, '#e8f2ff', 'left', 'bold');
    y += 32;
  }
  g.fillStyle = 'rgba(120,155,220,.28)'; g.fillRect(98, 316, 604, 1.5);
  txt(g, 'МАТЧ: 3 периода по 60 секунд. При равном счёте — овертайм до золотого гола.', 400, 338, 12.5, '#bcd4f2', 'center', 'bold');
  txt(g, 'Бросай из убойной зоны, пасуй партнёру и не давай синему выйти один на один.', 400, 360, 12.5, '#bcd4f2', 'center', 'bold');
  txt(g, 'Геймпад: стик / крестовина — катание, A — бросок или приём, B — пас или смена.', 400, 382, 11.5, '#8fb4ff', 'center', 'bold');
  txt(g, 'P / Esc — пауза везде  ·  M — звук  ·  на телефоне — экранный геймпад каталога', 400, 406, 11, '#7f9bd4', 'center', 'bold');
  const b = UI.helpBack;
  fillNotch(g, b.x, b.y, b.w, b.h, 7, '#ffcf4a', '#2c1a00', 2.4);
  const bg = g.createLinearGradient(0, b.y, 0, b.y + b.h);
  bg.addColorStop(0, '#ffe98e'); bg.addColorStop(1, '#ef8a1c');
  fillNotch(g, b.x + 3, b.y + 3, b.w - 6, b.h - 6, 5, bg);
  txt(g, 'ПОНЯТНО  [ENTER]', b.x + b.w / 2, b.y + b.h / 2 + 1, 15, '#1b1206', 'center', '900');
}

/* ── заставка перед матчем ──────────────────────────────────── */
function drawVs(g, G) {
  const p = 1 - clamp(G.vsT / PHYS.vsTime, 0, 1);
  const e = 1 - Math.pow(1 - p, 3);
  g.fillStyle = 'rgba(3,6,18,.6)'; g.fillRect(0, 0, W, H);
  const offL = (1 - e) * -380, offR = (1 - e) * 380;
  fillNotch(g, 38 + offL, 148, 300, 170, 14, 'rgba(143,15,36,.9)', '#ff5a6c', 2.5);
  fillNotch(g, 462 + offR, 148, 300, 170, 14, 'rgba(15,63,158,.9)', '#57a8ff', 2.5);
  txt(g, TEAMS.red.name, 188 + offL, 202, 30, '#ffffff', 'center', '900', '#3a0712', 6);
  txt(g, 'АТАКУЮТ ВПРАВО', 188 + offL, 238, 11, '#ffc4c9', 'center', 'bold');
  txt(g, 'ТЫ ИГРАЕШЬ', 188 + offL, 276, 14, '#ffd84a', 'center', 'bold', '#3a0712', 4);
  txt(g, TEAMS.blue.name, 612 + offR, 202, 30, '#ffffff', 'center', '900', '#04143a', 6);
  txt(g, 'АТАКУЮТ ВЛЕВО', 612 + offR, 238, 11, '#b8dcff', 'center', 'bold');
  txt(g, 'СОПЕРНИК · ИИ', 612 + offR, 276, 14, '#8df3ff', 'center', 'bold', '#04143a', 4);
  const s = 1 + 0.14 * Math.sin(Math.min(1, p * 1.6) * Math.PI * 2) * (1 - p);
  g.save(); g.translate(400, 232); g.scale(s, s);
  txt(g, 'VS', 0, 0, 64, '#ffd84a', 'center', '900', '#1a0e00', 10);
  g.restore();
  txt(g, 'МАТЧ НАЧИНАЕТСЯ', 400, 86, 22, '#ffffff', 'center', 'bold', '#040916', 6);
  txt(g, 'СЛОЖНОСТЬ: ' + LEVELS[G.diffIndex].name, 400, 118, 13, '#ffd84a', 'center', 'bold', '#040916', 4);
  txt(g, '3 ПЕРИОДА × 60 СЕКУНД  ·  ОВЕРТАЙМ ДО ЗОЛОТОГО ГОЛА', 400, 364, 12, '#cfe4ff', 'center', 'bold', '#040916', 4);
  const bw = 260, bx = 400 - bw / 2, by = 390;
  fillNotch(g, bx - 3, by - 3, bw + 6, 14, 4, 'rgba(5,10,26,.9)', '#6f8cc9', 1.4);
  g.fillStyle = '#ffd84a'; g.fillRect(bx, by, bw * p, 8);
  txt(g, 'ПРИГОТОВЬСЯ...', 400, 428, 14, '#ffffff', 'center', 'bold', '#040916', 4);
}

/* ── гол: празднование ──────────────────────────────────────── */
function drawGoal(g, G) {
  const T = TEAMS[G.goalBy] || TEAMS.red;
  const elapsed = PHYS.goalTime - G.goalT;
  const a = clamp(elapsed * 5, 0, 1);
  g.fillStyle = `rgba(3,6,18,${0.34 * a})`; g.fillRect(0, 0, W, H);
  const sc = 1 + 0.07 * Math.sin(elapsed * 12) * Math.max(0, 1 - elapsed / 1.5);
  g.save(); g.translate(400, 190); g.scale(sc, sc);
  g.font = `900 84px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#040814'; g.fillText('ГОООЛ!', 4, 5);
  g.lineJoin = 'round'; g.strokeStyle = '#050a18'; g.lineWidth = 16; g.strokeText('ГОООЛ!', 0, 0);
  const gr = g.createLinearGradient(0, -44, 0, 44);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, T.light); gr.addColorStop(1, T.main);
  g.fillStyle = gr; g.fillText('ГОООЛ!', 0, 0);
  g.restore();
  txt(g, G.goalBy === 'red' ? 'ЗАБИВАЮТ КРАСНЫЕ!' : 'ЗАБИВАЮТ СИНИЕ!', 400, 254, 22, T.trim, 'center', 'bold', '#040916', 6);
  txt(g, G.score.red + ' : ' + G.score.blue, 400, 304, 42, '#ffffff', 'center', '900', '#040916', 7);
  txt(g, G.ot ? 'ЗОЛОТАЯ ШАЙБА!' : 'СЧЁТ В МАТЧЕ', 400, 342, 12, '#cfe4ff', 'center', 'bold', '#040916', 4);
  if (elapsed > 0.9) {
    fillNotch(g, 270, 488, 260, 24, 5, 'rgba(5,10,26,.88)', 'rgba(255,216,74,.45)', 1.2);
    txt(g, 'ПРОБЕЛ / КЛИК — ПРОДОЛЖИТЬ', 400, 500.5, 11, '#ffe7a0', 'center', 'bold');
  }
}

/* ── перерыв между периодами ────────────────────────────────── */
function drawBreak(g, G) {
  const p = clamp(1 - G.breakT / PHYS.breakTime, 0, 1);
  g.fillStyle = 'rgba(3,6,18,.6)'; g.fillRect(0, 0, W, H);
  fillNotch(g, 180, 164, 440, 194, 12, 'rgba(7,13,32,.96)', '#ffd84a', 2.2);
  txt(g, G.breakTitle || 'ПЕРЕРЫВ', 400, 200, 25, '#ffd84a', 'center', '900', '#2a1800', 5);
  txt(g, `${TEAMS.red.name}  ${G.score.red} : ${G.score.blue}  ${TEAMS.blue.name}`, 400, 242, 21, '#ffffff', 'center', 'bold');
  txt(g, G.breakSub || 'КОМАНДЫ ПЕРЕВОДЯТ ДУХ', 400, 274, 11.5, '#b6cfee', 'center', 'bold');
  const bw = 200, bx = 400 - bw / 2, by = 298;
  fillNotch(g, bx - 3, by - 3, bw + 6, 14, 4, 'rgba(5,10,26,.9)', '#6f8cc9', 1.4);
  g.fillStyle = '#ffd84a'; g.fillRect(bx, by, bw * p, 8);
  txt(g, 'ВБРАСЫВАНИЕ СКОРО...', 400, 334, 11, '#8fb4ff', 'center', 'bold');
}

/* ── пауза ──────────────────────────────────────────────────── */
function drawPause(g, G) {
  g.fillStyle = 'rgba(2,5,16,.76)'; g.fillRect(0, 0, W, H);
  fillNotch(g, 190, 102, 420, 328, 12, 'rgba(7,13,32,.98)', '#ffd84a', 2.2);
  txt(g, 'ПАУЗА', 400, 148, 42, '#ffd84a', 'center', '900', '#2a1800', 6);
  txt(g, 'МАТЧ НА ПАУЗЕ  ·  ' + (G.muted ? 'ЗВУК ВЫКЛ' : 'ЗВУК ВКЛ'), 400, 184, 11, '#8fb4ff', 'center', 'bold');
  fillNotch(g, 224, 204, 352, 86, 6, 'rgba(10,18,44,.75)', 'rgba(120,155,220,.25)', 1);
  txt(g, 'WASD / стрелки — катание', 400, 222, 12.5, '#dfeaff', 'center', 'bold');
  txt(g, 'Пробел / A — бросок или силовой приём', 400, 242, 12.5, '#dfeaff', 'center', 'bold');
  txt(g, 'F / B — пас или смена игрока', 400, 262, 12.5, '#dfeaff', 'center', 'bold');
  const r = UI.pauseResume;
  fillNotch(g, r.x, r.y, r.w, r.h, 8, '#ffcf4a', '#2c1a00', 2.4);
  const bg = g.createLinearGradient(0, r.y, 0, r.y + r.h);
  bg.addColorStop(0, '#ffe98e'); bg.addColorStop(1, '#ef8a1c');
  fillNotch(g, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 6, bg);
  txt(g, 'ПРОДОЛЖИТЬ  [P / ENTER]', r.x + r.w / 2, r.y + r.h / 2 + 1, 15, '#1b1206', 'center', '900');
  const m = UI.pauseMenu;
  fillNotch(g, m.x, m.y, m.w, m.h, 5, 'rgba(10,18,44,.9)', '#6f8cc9', 1.5);
  txt(g, 'В МЕНЮ  [Q]', m.x + m.w / 2, m.y + m.h / 2 + 1, 13, '#dfeaff', 'center', 'bold');
}

/* ── итоги матча ────────────────────────────────────────────── */
function drawOver(g, G) {
  const r = G.result || 'lose';
  const accent = r === 'win' ? '#ffd84a' : r === 'lose' ? '#ff6b78' : '#9fb8de';
  g.fillStyle = 'rgba(3,6,18,.8)'; g.fillRect(0, 0, W, H);
  g.fillStyle = r === 'win' ? 'rgba(255,205,70,.08)' : r === 'lose' ? 'rgba(47,140,255,.08)' : 'rgba(160,180,220,.06)';
  g.fillRect(0, 0, W, H);
  fillNotch(g, 130, 22, 540, 478, 14, 'rgba(7,13,32,.97)', accent, 2.4);
  fillNotch(g, 135, 27, 530, 468, 11, null, 'rgba(255,255,255,.07)', 1);
  const title = r === 'win' ? 'ПОБЕДА!' : r === 'lose' ? 'ПОРАЖЕНИЕ' : 'НИЧЬЯ';
  const tcol = r === 'win' ? '#ffd84a' : r === 'lose' ? '#ff7e8a' : '#dbe8ff';
  txt(g, title, 400, 76, 46, tcol, 'center', '900', '#050a18', 8);
  const sub = r === 'win' ? 'КРАСНЫЕ ПОБЕЖДАЮТ' : r === 'lose' ? 'СИНИЕ ОКАЗАЛИСЬ СИЛЬНЕЕ' : 'БОЕВАЯ НИЧЬЯ НА ЛЬДУ';
  txt(g, sub, 400, 112, 12, '#a9c4e8', 'center', 'bold');
  /* счёт */
  txt(g, 'КРАСНЫЕ', 238, 156, 13, '#ff9aa4', 'center', 'bold');
  txt(g, String(G.score.red), 334, 157, 36, '#ffffff', 'center', '900', '#050a18', 5);
  txt(g, ':', 400, 155, 32, '#8fb4ff', 'center', '900');
  txt(g, String(G.score.blue), 466, 157, 36, '#ffffff', 'center', '900', '#050a18', 5);
  txt(g, 'СИНИЕ', 562, 156, 13, '#9fd4ff', 'center', 'bold');
  /* сложность */
  const L = LEVELS[G.diffIndex];
  const dl = 'СЛОЖНОСТЬ: ' + L.name;
  g.font = `bold 12px ${FONT}`;
  const tw = g.measureText(dl).width;
  const sx0 = 400 - (tw + 8 + 3 * 12) / 2;
  txt(g, dl, sx0, 196, 12, '#ffd84a', 'left', 'bold');
  for (let i = 0; i < 3; i++) pixelsStar(g, sx0 + tw + 14 + i * 12, 196, 3.2, i < L.stars ? '#ffd84a' : '#34425f');
  /* статистика */
  g.fillStyle = 'rgba(120,155,220,.28)'; g.fillRect(166, 216, 468, 1.5);
  txt(g, 'КРАС', 250, 232, 10, '#ff9aa4', 'center', 'bold');
  txt(g, 'СТАТИСТИКА МАТЧА', 400, 232, 11, '#8fb4ff', 'center', 'bold');
  txt(g, 'СИН', 550, 232, 10, '#9fd4ff', 'center', 'bold');
  const rows = [
    ['БРОСКИ', G.stats.shots.red, G.stats.shots.blue],
    ['СЕЙВЫ', G.stats.saves.red, G.stats.saves.blue],
    ['СИЛОВЫЕ ПРИЁМЫ', G.stats.hits.red, G.stats.hits.blue],
    ['ПАСЫ', G.stats.passes.red, G.stats.passes.blue],
  ];
  let y = 252;
  for (const [label, rv, bv] of rows) {
    txt(g, String(rv), 250, y, 18, rv >= bv ? '#ffffff' : '#b8cbe6', 'center', '900');
    txt(g, label, 400, y, 12, '#a9c4e8', 'center', 'bold');
    txt(g, String(bv), 550, y, 18, bv >= rv ? '#ffffff' : '#b8cbe6', 'center', '900');
    y += 24;
  }
  /* рекорд */
  const rec = G.record;
  txt(g, `ПОБЕДЫ: ${rec.wins}  ·  СЕРИЯ: ${rec.streak}  ·  ЛУЧШАЯ СЕРИЯ: ${rec.bestStreak}`, 400, 351, 12.5,
    rec.wins ? '#ffd84a' : '#9fb8de', 'center', 'bold');
  if (rec.legendWin) txt(g, '★ ЛЕГЕНДА ПОВЕРЖЕНА ★', 400, 371, 10.5, '#ffd84a', 'center', 'bold');
  /* кнопки */
  const rb = UI.overRematch;
  fillNotch(g, rb.x, rb.y, rb.w, rb.h, 8, '#ffcf4a', '#2c1a00', 2.4);
  const bg = g.createLinearGradient(0, rb.y, 0, rb.y + rb.h);
  bg.addColorStop(0, '#ffe98e'); bg.addColorStop(1, '#ef8a1c');
  fillNotch(g, rb.x + 3, rb.y + 3, rb.w - 6, rb.h - 6, 6, bg);
  txt(g, 'РЕВАНШ  [ENTER / A]', rb.x + rb.w / 2, rb.y + rb.h / 2 + 1, 17, '#1b1206', 'center', '900');
  const mb = UI.overMenu;
  fillNotch(g, mb.x, mb.y, mb.w, mb.h, 5, 'rgba(10,18,44,.9)', '#6f8cc9', 1.5);
  txt(g, 'В МЕНЮ  [ESC / B]', mb.x + mb.w / 2, mb.y + mb.h / 2 + 1, 12, '#dfeaff', 'center', 'bold');
}
