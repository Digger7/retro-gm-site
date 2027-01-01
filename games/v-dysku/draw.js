/* ═══════════════════════════════════════════════════════════════
    «Баскетбол Деда Мороза» — отрисовка.

    Ночная площадка под прожекторами: тёмное небо, северное сияние,
    снегопад, силуэты трибун. Персонажи рисуются процедурно (пиксель
    за пикселем, без ассетов): Дед Мороз и шесть соперников — каждый
    со своим силуэтом и позой (ходьба, заряд, руки вверх, финт).
    Пиксельный шрифт 5×7 со всей кириллицей — тот же, что в «СНЕЖКАХ».
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

const LV = window.VD_LEVELS;
const GEO = LV.GEO;
let cx = null, W = GEO.W, H = GEO.H;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, u) { return a + (b - a) * u; }

/* ── пиксельный шрифт 5×7 (кириллица + латиница + знаки) ────── */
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
  '/':'00001 00010 00010 00100 01000 01000 10000','(' :'00010 00100 01000 01000 01000 00100 00010',
  ')' :'01000 00100 00010 00010 00010 00100 01000','=':'00000 00000 11111 00000 11111 00000 00000',
  'А':'01110 10001 10001 11111 10001 10001 10001','Б':'11111 10000 10000 11110 10001 10001 11110',
  'В':'11110 10001 10001 11110 10001 10001 11110','Г':'11111 10000 10000 10000 10000 10000 10000',
  'Д':'00100 01110 10101 10101 10101 11111 10001','Е':'11111 10000 10000 11110 10000 10000 11111',
  'Ё':'01010 00000 11111 10000 11110 10000 11111','Ж':'10101 10101 11111 01110 11111 10101 10101',
  'З':'01110 10001 00001 00110 00001 10001 01110','И':'10001 10001 10011 10101 11001 10001 10001',
  'Й':'01010 10001 10011 10101 11001 10001 10001','К':'10001 10010 10100 11000 10100 10010 10001',
  'Л':'00110 01010 01010 01010 01010 01010 10001','М':'10001 11011 10101 10101 10001 10001 10001',
  'Н':'10001 10001 10001 11111 10001 10001 10001','О':'01110 10001 10001 10001 10001 10001 01110',
  'П':'11111 10001 10001 10001 10001 10001 10001','Р':'11110 10001 10001 11110 10000 10000 10000',
  'С':'01110 10001 10000 10000 10000 10001 01110','Т':'11111 00100 00100 00100 00100 00100 00100',
  'У':'10001 10001 01010 00100 00100 01000 10000','Ф':'01010 11111 10101 10101 10101 11111 01010',
  'Х':'10001 10001 01010 00100 01010 10001 10001','Ц':'10001 10001 10001 10001 10001 11111 00001',
  'Ч':'10001 10001 10001 01111 00001 00001 00001','Ш':'10101 10101 10101 10101 10101 10101 11111',
  'Щ':'10101 10101 10101 10101 10101 11111 00001','Ъ':'11100 01000 01110 01001 01001 01001 01110',
  'Ы':'10001 10001 11101 10011 10011 11101 10001','Ь':'10000 10000 11110 10001 10001 10001 11110',
  'Э':'01110 10001 10001 01111 10001 10001 01110','Ю':'10010 10101 10101 11101 10101 10101 10010',
  'Я':'01111 10001 10001 01111 00101 01001 10001',
  '«':'00000 01010 01000 00100 00100 01000 01010','»':'00000 01010 00010 00100 00100 00010 01010',
  '—':'00000 00000 00000 11111 11111 00000 00000','·':'00000 00000 00000 01100 01100 00000 00000',
  '×':'00000 10001 01010 00100 01010 10001 00000',
  '>':'01000 00100 00010 00001 00010 00100 01000',
};

function text(str, x, y, col, scale, shadow) {
  scale = scale || 1;
  x = Math.round(x); y = Math.round(y);
  if (shadow) textRaw(str, x + scale, y + scale, shadow, scale);
  textRaw(str, x, y, col, scale);
}
function textRaw(str, x, y, col, scale) {
  cx.fillStyle = col;
  let px = x;
  for (const chRaw of String(str).toUpperCase()) {
    const rows = (FONT[chRaw] || FONT['?']).split(' ');
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (rows[r][c] === '1') cx.fillRect(px + c * scale, y + r * scale, scale, scale);
      }
    }
    px += 6 * scale;
  }
}
function tw(str, scale) { return String(str).length * 6 * (scale || 1) - (scale || 1); }
function textC(str, y, col, scale, shadow) { text(str, (W - tw(str, scale)) / 2, y, col, scale, shadow); }
/* перенос по словам: строка не длиннее maxChars (иначе текст
   центрируется и обрезается по краям экрана) */
function wrapStr(str, maxChars) {
  const lines = [];
  let cur = '';
  for (const w of String(str).split(' ')) {
    if (cur && cur.length + 1 + w.length > maxChars) { lines.push(cur); cur = w; }
    else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

function box(x, y, w, h, fill, border) {
  cx.fillStyle = fill; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  if (border) { cx.strokeStyle = border; cx.lineWidth = 1; cx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, Math.round(h) - 1); }
}
function pxr(x, y, w, h, c) { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

/* ── снегопад ───────────────────────────────────────────────── */
const SNOW = [];
for (let i = 0; i < 64; i++) SNOW.push({ x: Math.random() * W, y: Math.random() * H, v: 8 + Math.random() * 22, s: Math.random() < 0.3 ? 2 : 1, ph: Math.random() * 6.28 });
function drawSnow(t, ahead) {
  cx.fillStyle = ahead ? 'rgba(230,240,255,.85)' : 'rgba(200,220,255,.4)';
  for (const f of SNOW) {
    const y = (f.y + t * f.v) % H;
    const x = (f.x + Math.sin(t * 0.7 + f.ph) * 9 + W) % W;
    if ((f.s === 2) !== ahead) continue;
    cx.fillRect(Math.round(x), Math.round(y), f.s, f.s);
  }
}

/* ── площадка ───────────────────────────────────────────────── */
function depthS(y) { return 0.78 + 0.34 * (y - GEO.y0) / (GEO.y1 - GEO.y0); }

function drawSky(th, t) {
  const g = cx.createLinearGradient(0, 0, 0, GEO.y0 + 10);
  g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  cx.fillStyle = g; cx.fillRect(0, 0, W, GEO.y0 + 10);
  /* звёзды */
  cx.fillStyle = 'rgba(255,255,255,.5)';
  for (let i = 0; i < 26; i++) {
    const x = (i * 137 + 41) % W, y = (i * 71 + 13) % 46;
    if ((Math.floor(t * 2) + i) % 7) cx.fillRect(x, y, 1, 1);
  }
  /* северное сияние — две волнистые ленты */
  for (let band = 0; band < 2; band++) {
    cx.strokeStyle = th.aurora[band];
    cx.globalAlpha = 0.16 + band * 0.08;
    cx.lineWidth = 7 - band * 3;
    cx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = 16 + band * 10 + Math.sin(x * 0.045 + t * (0.5 + band * 0.3) + band * 2) * 7;
      if (x === 0) cx.moveTo(x, y); else cx.lineTo(x, y);
    }
    cx.stroke();
  }
  cx.globalAlpha = 1;
}

function drawStands(th, t) {
  /* забор дворовой площадки + головы зрителей + вспышки телефонов */
  pxr(0, 30, W, 28, 'rgba(4,6,18,0.88)');
  for (let i = 0; i < 24; i++) {
    const x = i * 14 + 4;
    const bob = Math.round(Math.sin(t * 2.2 + i) * 1.5);
    cx.fillStyle = th.crowd;
    cx.fillRect(x, 36 + bob, 9, 12);
    cx.fillRect(x + 2, 32 + bob, 5, 5);
  }
  cx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 4; i++) if ((Math.floor(t * 3) * 7 + i * 11) % 13 === 0) cx.fillRect((i * 97 + 23) % W, 34 + (i % 3) * 4, 2, 2);
  /* сетка-рабица поверх */
  cx.strokeStyle = th.fence; cx.globalAlpha = 0.5; cx.lineWidth = 1;
  for (let x = 0; x < W; x += 10) { cx.beginPath(); cx.moveTo(x + 0.5, 30); cx.lineTo(x + 0.5, 58); cx.stroke(); }
  for (let y = 32; y < 58; y += 6) { cx.beginPath(); cx.moveTo(0, y + 0.5); cx.lineTo(W, y + 0.5); cx.stroke(); }
  cx.globalAlpha = 1;
}

function drawFloor(th, t, cleared, off) {
  /* асфальт с лёгкой перспективой: чем ниже — тем шире «полоса» */
  const g = cx.createLinearGradient(0, GEO.y0, 0, H);
  g.addColorStop(0, th.floor2); g.addColorStop(1, th.floor);
  cx.fillStyle = g; cx.fillRect(0, GEO.y0, W, H - GEO.y0);
  cx.fillStyle = 'rgba(0,0,0,.14)';
  for (let y = GEO.y0 + 4; y < H; y += 8) cx.fillRect(0, y, W, 2);
  /* лужи света от прожекторов */
  for (const sx of [70, 250]) {
    const rg = cx.createRadialGradient(sx, 140, 6, sx, 140, 110);
    rg.addColorStop(0, 'rgba(255,250,220,.10)'); rg.addColorStop(1, 'rgba(255,250,220,0)');
    cx.fillStyle = rg; cx.fillRect(sx - 110, 30, 220, 210);
  }
  /* разметка */
  cx.strokeStyle = 'rgba(226,236,255,.5)'; cx.lineWidth = 1;
  cx.strokeRect(GEO.x0 + 0.5, GEO.y0 + 0.5, GEO.x1 - GEO.x0 - 1, GEO.y1 - GEO.y0 - 1);
  /* трёхсекундная зона */
  cx.strokeRect(GEO.hoopX - 42.5, GEO.y0 + 0.5, 85, 56);
  cx.beginPath(); cx.arc(GEO.hoopX, GEO.y0 + 56, 26, 0, Math.PI); cx.stroke();
  /* дуга: белая, а пока мяч не выведен — красная и мигает */
  const pts = LV.arcPoints(26);
  cx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].y > GEO.y1 - 1) continue;
    if (i === 0) cx.moveTo(pts[i].x, pts[i].y); else cx.lineTo(pts[i].x, pts[i].y);
  }
  const warn = !cleared && Math.floor(t * 8) % 2 === 0;
  cx.strokeStyle = cleared ? 'rgba(126,203,255,.65)' : warn ? '#ff5d5d' : 'rgba(255,120,120,.5)';
  cx.lineWidth = cleared ? 1 : 2;
  cx.stroke();
  cx.lineWidth = 1;
}

function drawHoopBack(game) {
  const th = game.opp.theme;
  /* стойка и щит */
  pxr(156, 8, 8, 26, '#0a0f26');
  pxr(138, 30, 44, 18, 'rgba(140,170,230,0.28)');
  cx.strokeStyle = th.light; cx.lineWidth = 1; cx.strokeRect(138.5, 30.5, 43, 17);
  pxr(150, 34, 20, 12, 'rgba(10,14,38,0)');
  cx.strokeRect(150.5, 34.5, 19, 11);
  if (game.boardFlash > 0) { cx.fillStyle = 'rgba(255,220,120,' + (game.boardFlash * 1.6) + ')'; cx.fillRect(138, 30, 44, 18); }
}

function drawHoopFront(game) {
  const hot = game.hotT > 0;
  /* дужка кольца: задняя половина уже нарисована вместе с сеткой ниже */
  const sway = game.netT > 0 ? Math.sin(game.t * 26) * 2 * game.netT : 0;
  cx.strokeStyle = hot ? '#ff9a3c' : '#ff6b2e';
  cx.lineWidth = 2;
  cx.beginPath(); cx.ellipse(GEO.rimX, GEO.rimY, GEO.rimRx, GEO.rimRy, 0, 0, 6.29); cx.stroke();
  cx.lineWidth = 1;
  /* сетка */
  cx.strokeStyle = 'rgba(235,242,255,.75)';
  for (let i = -2; i <= 2; i++) {
    cx.beginPath();
    cx.moveTo(GEO.rimX + i * 4.4, GEO.rimY + 2);
    cx.quadraticCurveTo(GEO.rimX + i * 3 + sway, GEO.rimY + 8, GEO.rimX + i * 2 + sway, GEO.rimY + 13);
    cx.stroke();
  }
}

/* ── мяч ────────────────────────────────────────────────────── */
function drawBall(b, hot, trail, noShadow) {
  for (const tr of trail || []) {
    const u = tr.t / tr.life;
    cx.globalAlpha = (1 - u) * 0.55;
    cx.fillStyle = u < 0.5 ? '#ffd94a' : '#ff7b2e';
    cx.fillRect(Math.round(tr.x) - 2, Math.round(tr.y - tr.z) - 2, 4, 4);
  }
  cx.globalAlpha = 1;
  const bx = Math.round(b.x), by = Math.round(b.y - b.z);
  /* тень */
  if (!noShadow) {
    cx.fillStyle = 'rgba(0,0,0,' + Math.max(0.12, 0.4 - b.z * 0.008) + ')';
    cx.beginPath(); cx.ellipse(b.x, b.y + 2, 4.5, 2, 0, 0, 6.29); cx.fill();
  }
  const r = 4.6 + (b.mode === 'fly' ? b.z * 0.012 : 0);
  cx.fillStyle = hot ? '#ff9a3c' : '#ff8c2e';
  cx.beginPath(); cx.arc(bx, by, r, 0, 6.29); cx.fill();
  cx.strokeStyle = '#7a2e10'; cx.lineWidth = 1;
  cx.save(); cx.translate(bx, by); cx.rotate(b.spin || 0);
  cx.beginPath(); cx.moveTo(-r, 0); cx.lineTo(r, 0); cx.stroke();
  cx.beginPath(); cx.moveTo(0, -r); cx.lineTo(0, r); cx.stroke();
  cx.restore();
  if (hot) {
    cx.fillStyle = 'rgba(255,220,90,.5)';
    cx.beginPath(); cx.arc(bx, by, r + 2.5, 0, 6.29); cx.fill();
  }
}

/* ── персонажи ──────────────────────────────────────────────── */
/* Все фигуры рисуются «на месте»: translate(x,y) + scale(s*face).
   Система координат: (0,0) — между стопами, вверх — отрицательный y. */
function limb(sx, sy, ang, len, wd, col) {
  cx.save(); cx.translate(sx, sy); cx.rotate(ang);
  cx.fillStyle = col; cx.fillRect(-wd / 2, 0, wd, len);
  cx.restore();
}

function drawFighter(ch, t, hot) {
  const s = depthS(ch.y) * (ch.scale || 1);
  /* тень */
  cx.fillStyle = 'rgba(0,0,0,.42)';
  cx.beginPath(); cx.ellipse(ch.x, ch.y + 2, 10 * s, 3.4 * s, 0, 0, 6.29); cx.fill();

  cx.save();
  cx.translate(Math.round(ch.x), Math.round(ch.y));
  cx.scale(s * (ch.face < 0 ? -1 : 1), s);
  if (ch.stumble > 0) cx.rotate(0.22);
  const walk = ch.moving ? Math.sin(ch.anim * 2) : 0;
  const bob = ch.moving ? Math.abs(Math.sin(ch.anim * 2)) * 1.4 : Math.sin(t * 2 + ch.x) * 0.5;
  const raise = ch.charge ? 0.6 + ch.charge.power * 0.5 : (ch.armUp || ch.celebrate > 0) ? 1 : ch.shootPose * 0.8;
  const crouch = ch.charge ? Math.min(3, ch.charge.t * 6) : 0;

  const P = (ch.kind === 'ded') ? { coat: '#2f63e8', coat2: '#1f47b0', trim: '#eef4ff', hat: '#2447c0', skin: '#ffd9b3', hair: '#eef4ff', boot: '#1a1030' } :
    ch.kind === 'santa' ? { coat: '#e02d3c', coat2: '#a81828', trim: '#ffffff', hat: '#b01828', skin: '#ffd9b3', hair: '#ffffff', boot: '#141414' } :
    ch.kind === 'snowman' ? { coat: '#e8f1ff', coat2: '#c2d4ea', trim: '#ffd94a', hat: '#8a5a34', skin: '#f4f9ff', hair: '#fff', boot: '#5c5c78' } :
    ch.kind === 'hare' ? { coat: '#c7d1e6', coat2: '#98a6c4', trim: '#ffd94a', hat: '#7c4dff', skin: '#e9edf8', hair: '#e9edf8', boot: '#4a4468' } :
    ch.kind === 'wolf' ? { coat: '#77809a', coat2: '#585f78', trim: '#ff4444', hat: '#2b3350', skin: '#8d95ad', hair: '#3a4158', boot: '#22263c' } :
    ch.kind === 'leshy' ? { coat: '#55623f', coat2: '#3c4830', trim: '#ffb44a', hat: '#7a5a2a', skin: '#7d8a62', hair: '#39422e', boot: '#2e2a1e' } :
    { coat: '#8a5a34', coat2: '#6a4226', trim: '#7ecbff', hat: '#3a5aa0', skin: '#a8784c', hair: '#5a3a22', boot: '#241a12' };

  const armA = -raise * 2.6;              // угол подъёма руки (0 — висит)
  const jersey = ch.kind !== 'ded' && ch.kind !== 'snowman' && ch.kind !== 'santa';

  /* — ноги/бёдра — */
  const legY = -12 + crouch * 0.5;
  if (ch.kind === 'snowman') {
    pxr(-7, -13, 14, 13, P.coat); pxr(-7, -13, 14, 3, P.coat2);
  } else if (ch.kind === 'bear') {
    pxr(-8, legY, 7, 12, P.coat2); pxr(1, legY, 7, 12, P.coat2);
    pxr(-9, -3, 8, 4, P.boot); pxr(1, -3, 8, 4, P.boot);
  } else {
    pxr(-6, legY, 5, 12, jersey ? '#20263e' : P.coat2); pxr(1, legY, 5, 12, jersey ? '#20263e' : P.coat2);
    pxr(-8, -3, 7, 4, P.boot); pxr(1, -3, 7, 4, P.boot);
  }
  /* — туловище — */
  if (ch.kind === 'snowman') {
    pxr(-9, -24 - bob, 18, 13, P.coat); pxr(-8, -22 - bob, 16, 3, P.coat2);
    pxr(-9, -33 - bob, 18, 11, P.coat);
    pxr(-2, -21 - bob, 2, 8, '#31405e');           // пуговицы-угольки
    cx.fillStyle = '#31405e'; cx.fillRect(-6, -19 - bob, 2, 2); cx.fillRect(4, -19 - bob, 2, 2);
  } else if (ch.kind === 'bear') {
    pxr(-11, -30 - bob, 22, 20, P.coat); pxr(-11, -30 - bob, 22, 4, P.coat2);
    pxr(-11, -14, 22, 4, P.trim);                  // резинка шорт
    pxr(-4, -26 - bob, 9, 12, '#f0d8b8');          // светлая грудь
  } else {
    pxr(-8, -26 - bob, 16, 15, P.coat);
    pxr(-8, -26 - bob, 16, 3, P.coat2);
    if (ch.kind === 'ded') { pxr(-1, -26 - bob, 2, 15, P.coat2); pxr(-8, -13, 16, 2, P.trim); pxr(-3, -24 - bob, 2, 2, '#9fd8ff'); pxr(3, -18 - bob, 2, 2, '#9fd8ff'); }
    if (ch.kind === 'santa') { pxr(-8, -17, 16, 3, '#141414'); pxr(-2, -18, 4, 5, '#ffd94a'); }
    if (jersey) { text(String(ch.kind === 'wolf' ? 13 : ch.kind === 'hare' ? 7 : 3), -4, -24 - bob, P.trim, 1); }
    if (ch.kind === 'leshy') { pxr(-8, -26 - bob, 16, 2, '#39422e'); pxr(-10, -28 - bob, 3, 4, P.hat); pxr(8, -28 - bob, 3, 5, P.hat); }
  }
  /* — руки — */
  const sh = ch.kind === 'bear' ? -27 - bob : -24 - bob;
  const aw = ch.kind === 'bear' ? 5 : 4;
  const alen = ch.kind === 'snowman' ? 12 : 11;
  limb(-9, sh, armA + 0.25, alen, aw, P.coat);
  limb(9, sh, armA - 0.25, alen, aw, P.coat);
  if (ch.kind === 'snowman') { cx.strokeStyle = '#6a4a2a'; cx.lineWidth = 1.4;
    cx.beginPath(); cx.moveTo(-9, sh); cx.lineTo(-9 - Math.sin(armA) * 12, sh + Math.cos(armA) * 12); cx.stroke();
    cx.beginPath(); cx.moveTo(9, sh); cx.lineTo(9 - Math.sin(armA - 0.4) * 12, sh + Math.cos(armA - 0.4) * 12); cx.stroke(); }
  if (raise > 0.55) {
    /* варежки/ладошки у больших рук */
    cx.fillStyle = ch.kind === 'ded' || ch.kind === 'santa' ? P.trim : P.skin;
    cx.fillRect(-11, sh - alen - 2, 4, 4); cx.fillRect(7, sh - alen - 2, 4, 4);
  }
  /* — голова — */
  const hy = ch.kind === 'bear' ? -42 - bob : ch.kind === 'snowman' ? -46 - bob : -38 - bob;
  const hw = ch.kind === 'bear' ? 12 : 11;
  if (ch.kind === 'bear') { pxr(-hw / 2 - 3, hy - 10, 5, 5, P.coat); pxr(hw / 2 - 2, hy - 10, 5, 5, P.coat); }
  if (ch.kind === 'hare') { pxr(-5, hy - 20, 3, 15, P.coat); pxr(2, hy - 20, 3, 15, P.coat); pxr(-4.5, hy - 18, 2, 11, '#ffb0c8'); pxr(2.5, hy - 18, 2, 11, '#ffb0c8'); }
  pxr(-hw / 2, hy, hw, 10, ch.kind === 'snowman' ? '#f4f9ff' : ch.kind === 'wolf' || ch.kind === 'bear' || ch.kind === 'leshy' ? P.skin : P.skin);
  /* морда/глаза/усы */
  cx.fillStyle = '#141c3c';
  if (ch.kind === 'wolf' || ch.kind === 'bear' || ch.kind === 'leshy' || ch.kind === 'hare') {
    pxr(2, hy + 4, 5, 4, ch.kind === 'leshy' ? P.skin : '#d8c8b0');       // нос-морда вбок
    cx.fillStyle = '#141414'; cx.fillRect(5, hy + 5, 2, 2);
    cx.fillStyle = ch.kind === 'leshy' ? '#b6ff5c' : ch.kind === 'wolf' ? '#ffd24a' : '#141c3c';
    cx.fillRect(-3, hy + 3, 2, 2); cx.fillRect(2, hy + 3, 2, 2);
  } else {
    cx.fillRect(-3, hy + 3, 2, 2); cx.fillRect(3, hy + 3, 2, 2);
  }
  if (ch.kind === 'snowman') { cx.fillStyle = '#ff7b54'; pxr(2, hy + 4, 6, 2, '#ff7b54'); cx.fillStyle = '#141c3c'; cx.fillRect(-3, hy + 3, 2, 2); cx.fillRect(3, hy + 3, 2, 2); }
  if (ch.kind === 'ded' || ch.kind === 'santa') {
    /* борода и усы */
    pxr(-6, hy + 5, 12, 9, P.hair); pxr(-4, hy + 8, 8, 5, ch.kind === 'santa' ? '#f4f4f8' : '#dbe6f5');
    pxr(-6, hy + 4, 12, 2, ch.kind === 'santa' ? '#ffffff' : '#eef4ff');
    cx.fillStyle = '#141c3c'; cx.fillRect(-3, hy + 3, 2, 2); cx.fillRect(3, hy + 3, 2, 2);
    if (ch.kind === 'santa') { pxr(-5, hy + 2, 10, 3, '#101418'); pxr(-4, hy + 2.5, 3, 2, '#5cd0ff'); }
  }
  /* — головной убор — */
  if (ch.kind === 'ded') {
    pxr(-6, hy - 7, 12, 7, P.hat); pxr(-6, hy - 1, 12, 2, P.trim);
    pxr(-2, hy - 11, 4, 5, P.hat); pxr(-1, hy - 13, 2, 3, P.trim);
  } else if (ch.kind === 'santa') {
    pxr(-6, hy - 6, 12, 6, P.hat); pxr(-7, hy - 1, 14, 2, '#ffffff');
    pxr(1, hy - 12, 7, 7, P.hat); pxr(6, hy - 12, 4, 4, '#ffffff');
  } else if (ch.kind === 'snowman') {
    pxr(-5, hy - 8, 10, 8, P.hat); pxr(-7, hy - 1, 14, 2, '#6a4426');
  } else if (ch.kind === 'wolf') {
    pxr(-5, hy - 8, 3, 5, P.hair); pxr(3, hy - 8, 3, 5, P.hair);
    pxr(-6, hy - 2, 12, 2, P.trim);
  } else if (ch.kind === 'bear') {
    /* шапка-бини */
    pxr(-6, hy - 5, 12, 5, P.hat); pxr(-6, hy - 1, 12, 2, P.trim);
  }
  cx.restore();

  /* шкала заряда над головой */
  if (ch.charge) {
    const c = ch.charge;
    const bw = 30, bh = 5;
    const bx = ch.x - bw / 2, by = ch.y - 56 * s;
    box(bx - 1, by - 1, bw + 2, bh + 2, 'rgba(6,8,24,0.85)', 'rgba(160,190,255,0.5)');
    const q = 1 - Math.min(1, Math.abs(c.power - c.need) / c.tol);
    /* зелёная зона «идеала» */
    const z0 = clamp(c.need - c.tol, 0, 1) * bw, z1 = clamp(c.need + c.tol, 0, 1) * bw;
    cx.fillStyle = 'rgba(80,220,120,0.5)'; cx.fillRect(bx + z0, by, z1 - z0, bh);
    /* заполнение */
    cx.fillStyle = q > 0.75 ? '#8dffb0' : q > 0.4 ? '#ffd94a' : '#ff8d5d';
    cx.fillRect(bx, by, c.power * bw, bh);
    /* маркер силы */
    pxr(bx + c.power * bw - 1, by - 2, 2, bh + 4, '#fff');
  }
}

/* ── HUD ────────────────────────────────────────────────────── */
function drawHUD(g) {
  const th = g.opp.theme;
  pxr(0, 0, W, GEO.HUD, 'rgba(4,6,20,0.92)');
  pxr(0, GEO.HUD - 1, W, 1, 'rgba(120,150,220,0.35)');
  text('РАУНД ' + (g.level + 1) + '/' + LV.OPPONENTS.length, 4, 3, '#8fa8d8', 1);
  text('СЧЁТ ' + g.total, W - tw('СЧЁТ ' + g.total, 1) - 4, 3, '#ffd94a', 1);
  /* счёт команд */
  const y = 13;
  text('ДЕД', 34, y, '#9fd8ff', 1);
  text(String(g.scoreP), 58, y - 2, '#e8f4ff', 2);
  text(':', 78, y - 2, '#8fa8d8', 2);
  text(String(g.scoreA), 90, y - 2, '#e8f4ff', 2);
  text(g.opp.short, 112, y, '#ff9db0', 1);
  text('ДО ' + g.target, 140, y, '#6f83b8', 1);
  /* секунды атаки */
  const cl = Math.max(0, Math.ceil(g.clock));
  const low = cl <= 3;
  box(212, y - 2, 24, 11, 'rgba(10,14,34,0.9)', low ? '#ff5d5d' : 'rgba(120,150,220,0.4)');
  text(String(cl), 219, y, low && Math.floor(g.t * 8) % 2 ? '#ff5d5d' : '#e8f4ff', 1);
  /* кто в нападении */
  text(g.off === 'p' ? '>ДЕД' : '>СОПЕРН', 244, y + 1, g.off === 'p' ? '#8dffb0' : '#ff8d8d', 1);
  /* жар */
  const hx = 4, hy = 22, hw = 76;
  box(hx - 1, hy, hw + 2, 5, 'rgba(10,14,34,0.9)', 'rgba(120,150,220,0.4)');
  const h = g.hotT > 0 ? 100 : g.heat;
  cx.fillStyle = g.hotT > 0 ? (Math.floor(g.t * 10) % 2 ? '#ff9a3c' : '#ffd94a') : '#ff8c2e';
  cx.fillRect(hx, hy + 1, (h / 100) * hw, 3);
  text(g.hotT > 0 ? 'ЖАР!' : 'ЖАР', hx + hw + 5, hy - 1, g.hotT > 0 ? '#ff9a3c' : '#6f83b8', 1);
  if (g.streakP >= 2) text('×' + g.streakP, hx + hw + 30, hy - 1, '#ffd94a', 1);
  /* серия подсказкой */
  if (g.foulsP > 0) text('ФУЛЫ ' + g.foulsP + '/5', 122, 22, g.foulsP >= 4 ? '#ff5d5d' : '#8fa8d8', 1);
}

/* ── эффекты ───────────────────────────────────────────────── */
function drawFx(g) {
  for (const p of g.parts) {
    cx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    pxr(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz, p.color);
  }
  cx.globalAlpha = 1;
  for (const r of g.ringsFx) {
    const u = r.t / r.life;
    cx.strokeStyle = r.color; cx.globalAlpha = 1 - u;
    cx.beginPath(); cx.ellipse(r.x, r.y, r.r0 + (r.r1 - r.r0) * u, (r.r0 + (r.r1 - r.r0) * u) * 0.45, 0, 0, 6.29); cx.stroke();
  }
  cx.globalAlpha = 1;
  for (const p of g.pops) {
    const u = p.t / p.life;
    const sc = p.size * (1 - u * 0.25);
    cx.globalAlpha = Math.min(1, 2.4 - u * 2.4);
    textCAt(p.text, p.x, p.y - u * 18, p.color, Math.max(1, Math.round(sc / 3)), p.size >= 9);
  }
  cx.globalAlpha = 1;
}
function textCAt(str, x, y, col, scale, outline) {
  const w = tw(str, scale);
  if (outline) {
    text(str, x - w / 2 - scale, y, 'rgba(4,6,20,0.8)', scale);
    text(str, x - w / 2 + scale, y, 'rgba(4,6,20,0.8)', scale);
  }
  text(str, x - w / 2, y, col, scale);
}

function drawHint(g) {
  /* подсказки — только во время боя: на финальных экранах они
     просвечивают сквозь затемнение и мешают чтению */
  if (g.state !== 'play' || g.hintT <= 0 || !g.hint) return;
  const a = Math.min(1, g.hintT * 2);
  cx.globalAlpha = a;
  const w = tw(g.hint, 1) + 10;
  box(W / 2 - w / 2, H - 16, w, 12, 'rgba(6,10,28,0.88)', 'rgba(255,217,74,0.6)');
  textC(g.hint, H - 13, '#ffe89a', 1);
  cx.globalAlpha = 1;
}

/* ── сцена боя целиком ──────────────────────────────────────── */
function drawCourt(g, noHud) {
  const th = g.opp.theme;
  drawSky(th, g.t);
  drawStands(th, g.t);
  drawSnow(g.t, false);
  drawFloor(th, g.t, g.cleared, g.off);
  drawHoopBack(g);

  /* персонажи: дальний первым */
  const order = g.hero.y <= g.rival.y ? [g.hero, g.rival] : [g.rival, g.hero];
  /* «вырезка» мяча под ногами игрока, который держит его */
  for (const ch of order) drawFighter(ch, g.t, g.hotT > 0 && ch === g.hero);
  drawHoopFront(g);

  const b = g.ball;
  if (b.mode === 'hold') {
    /* мяч в руках: поверх персонажей; тень — у стоп держащего */
    const holder = b.owner === 'p' ? g.hero : g.rival;
    const s = depthS(holder.y) * (holder.scale || 1);
    cx.fillStyle = 'rgba(0,0,0,.3)';
    cx.beginPath(); cx.ellipse(holder.x, holder.y + 2, 5, 1.8, 0, 0, 6.29); cx.fill();
    const bx = holder.x + (holder.face || 1) * 6 * s;
    const by = holder.charge ? holder.y - (22 + holder.shootPose * 6) * s : holder.y + 2 - b.z * s;
    drawBall({ x: bx, y: by, z: 0, spin: b.spin, mode: 'hold', trail: [] }, g.hotT > 0 && b.owner === 'p', null, true);
  } else if (b.mode !== 'dead') {
    drawBall(b, g.hotT > 0 && b.flight && b.flight.who === 'p', b.trail);
  }

  drawFx(g);
  drawSnow(g.t, true);
  /* до матча (карточка VS) HUD бессмысленен: счёт 0:0 и ЖАР пустые,
     а его строка счёта накладывается на заголовок карточки */
  if (!noHud) {
    drawHUD(g);
    drawHint(g);
  }

  /* свисток — белая вспышка сверху */
  if (g.whistleT > 0) {
    cx.globalAlpha = g.whistleT * 0.5;
    pxr(0, 0, W, H, '#cfe4ff');
    cx.globalAlpha = 1;
    textC('СВИСТОК!', 40, '#fff', 1);
  }
  /* дуга «выведи мяч» */
  if (!g.cleared && g.off === 'p' && g.state === 'play') {
    if (Math.floor(g.t * 6) % 2 === 0) textC('ВЫВЕДИ ЗА ДУГУ', H - 28, '#ff8d8d', 1, 'rgba(4,6,20,0.9)');
  }
}

/* ── титул ──────────────────────────────────────────────────── */
function drawTitle(g) {
  const th = LV.OPPONENTS[0].theme;
  drawSky(th, g.t);
  /* луна */
  cx.fillStyle = '#e8e4c8'; cx.beginPath(); cx.arc(272, 30, 14, 0, 6.29); cx.fill();
  cx.fillStyle = th.sky[0]; cx.beginPath(); cx.arc(266, 26, 12, 0, 6.29); cx.fill();
  drawStands(th, g.t);
  drawSnow(g.t, false);
  /* тёмный паркет без разметки — просто сцена */
  const fl = cx.createLinearGradient(0, GEO.y0, 0, H);
  fl.addColorStop(0, '#171d3e'); fl.addColorStop(1, '#232c52');
  cx.fillStyle = fl; cx.fillRect(0, GEO.y0, W, H - GEO.y0);
  drawHoopBack(g);

  /* постановка: Дед Мороз ведёт мяч и «забивает» по кругу.
    Действие — в правой колонке (стопы y=176, спрайт x ≥ 224): не
    наезжает ни на меню (x ≤ 219), ни на слоган, ни на строки
    турнита; мяч летит к кольцу позади логотипа. */
  const loop = g.t % 4.6;
  const hx = loop < 1.2 ? 236 : loop < 1.9 ? lerp(236, 268, (loop - 1.2) / 0.7) : 268;
  const hy = 176;
  const ch = { kind: 'ded', x: hx, y: hy, face: 1, anim: g.t * 9, moving: loop < 1.9 ? 1 : 0, scale: 1,
    charge: loop >= 1.2 && loop < 1.9 ? { t: loop - 1.2, power: clamp((loop - 1.2) / 0.5, 0, 1), need: 0.5, tol: 0.2, d: 40 } : null,
    shootPose: loop >= 1.9 ? Math.max(0, 1 - (loop - 1.9)) : 0, armUp: loop >= 1.9, stumble: 0, dashT: 0,
    jukeImmT: 0, stealImmT: 0, celebrate: loop > 2.4 ? 1 : 0 };
  ch.charge && (ch.charge.d = LV.hoopDist(ch.x, ch.y));
  const fakeBall = loop < 1.9
    ? { x: ch.x + 6, y: ch.y + 2, z: ch.charge ? 26 : 8 + Math.abs(Math.sin(g.t * 9)) * 10, spin: g.t * 10, mode: 'hold', trail: [] }
    : { x: lerp(ch.x, GEO.rimX, clamp((loop - 1.9) / 0.7, 0, 1)), y: lerp(ch.y - 26, GEO.rimY, clamp((loop - 1.9) / 0.7, 0, 1)),
        z: Math.sin(Math.PI * clamp((loop - 1.9) / 0.7, 0, 1)) * 34, spin: g.t * 16, mode: 'fly', trail: [] };
  drawFighter(ch, g.t, false);
  drawHoopFront({ t: g.t, netT: loop > 2.5 && loop < 3 ? 0.4 : 0, hotT: 0, rimX: GEO.rimX, rimY: GEO.rimY });
  drawBall(fakeBall, false);
  /* «В ДЫСКУ!» — в свободном правом столбце (x 222–316, y 104–117):
    ниже слогана, выше меню и выше головы Деда — ни с чем не пересекается */
  if (loop > 2.4 && loop < 3.4) {
    cx.globalAlpha = Math.max(0, 1 - (loop - 2.4));
    text('В ДЫСКУ!', GEO.rimX + 62, GEO.rimY + 38, '#8dffb0', 2);
    cx.globalAlpha = 1;
  }
  drawSnow(g.t, true);

  /* верхние «полосы загрузчика» — фирменный знак каталога */
  const bars = ['#ff0000', '#ff8000', '#ffff00', '#00ff00', '#00ffff', '#0080ff', '#ff00ff'];
  for (let i = 0; i < 7; i++) { cx.fillStyle = bars[i]; cx.globalAlpha = 0.55; cx.fillRect(i * (W / 7), 0, W / 7, 3); }
  cx.globalAlpha = 1;

  /* логотип */
  const wob = Math.sin(g.t * 3) * 1.5;
  textC('БАСКЕТБОЛ', 40 + wob, '#ff8c2e', 5, 'rgba(120,20,40,0.9)');
  textC('БАСКЕТБОЛ', 38 + wob, '#ffd94a', 5);
  textC('ДЕДА МОРОЗА', 78, '#9fd8ff', 2, 'rgba(4,6,20,0.9)');
  textC('6 СОПЕРНИКОВ · 1 ПЛОЩАДКА · 1 КУБОК', 92, '#6f83b8', 1);

  /* меню — ниже слогана и pop-текста «В ДЫСКУ!» */
  const items = ['ИГРАТЬ', 'КАК ИГРАТЬ'];
  for (let i = 0; i < 2; i++) {
    const sel = g.menu === i;
    const yy = 118 + i * 18;
    if (sel && Math.floor(g.t * 2) % 2 === 0) text('>', W / 2 - tw(items[i], 2) / 2 - 12, yy, '#ffd94a', 2);
    textC(items[i], yy, sel ? '#ffd94a' : '#7e93c8', 2);
  }
  if (Math.floor(g.t * 1.2) % 2 === 0) textC('ENTER / A — ВЫБОР', 158, '#54689c', 1);

  /* соперники — «собери всех»: имена под спрайтами, а не поверх голов */
  const ry = 216;
  textC('ТУРНИР ДВОРА:', 172, '#8fa8d8', 1);
  for (let i = 0; i < LV.OPPONENTS.length; i++) {
    const o = LV.OPPONENTS[i];
    const x = W / 2 - (LV.OPPONENTS.length * 44) / 2 + i * 44 + 22;
    const mini = { kind: o.kind, x, y: ry, face: 1, anim: g.t * 3 + i, moving: 0, scale: 0.62,
      charge: null, shootPose: 0, armUp: false, stumble: 0, dashT: 0, jukeImmT: 0, stealImmT: 0, celebrate: 0 };
    drawFighter(mini, g.t + i, false);
    text(o.short, x - tw(o.short, 1) / 2, ry + 6, '#5c74a8', 1);
  }
  /* рекорды + чемпион */
  text('РЕКОРД ' + g.best, 6, H - 10, '#ffd94a', 1);
  if (g.champion) text('* ЧЕМПИОН СЕВЕРА *', W - tw('* ЧЕМПИОН СЕВЕРА *', 1) - 6, H - 10, '#8dffb0', 1);
  text('RETRO//ARCADE', W / 2 - tw('RETRO//ARCADE', 1) / 2, H - 10, '#3d4f7e', 1);
}

/* ── карточка соперника ─────────────────────────────────────── */
function statBar(x, y, label, v, col) {
  text(label, x, y, '#8fa8d8', 1);
  /* колонка шкал правее самой длинной метки («ВОРОВАЛКА» = 53px),
     но левее руки соперника (у медведя она доходит до x≈205) */
  const bx = x + 58;
  box(bx - 1, y - 1, 36, 5, 'rgba(10,14,34,0.9)', 'rgba(120,150,220,0.4)');
  cx.fillStyle = col; cx.fillRect(bx, y, clamp(v, 0, 1) * 34, 3);
}

function drawVs(g) {
  drawCourt(g, true); /* без HUD: он просвечивал и лип к заголовку */
  cx.fillStyle = 'rgba(4,6,20,0.82)'; cx.fillRect(0, 0, W, H);
  const inU = Math.min(1, g.vsT * 3);
  textC('РАУНД ' + (g.level + 1) + ' ИЗ ' + LV.OPPONENTS.length, 14, '#8fa8d8', 1);
  textC('ДЕД МОРОЗА', 30, '#9fd8ff', 2);
  textC(g.opp.name, H - 44, '#ff9db0', 2);
  textC('ДО ' + g.target + ' ОЧКОВ', H - 30, '#ffd94a', 1);
  /* портреты въезжают с краёв и стоят симметрично центру (160±76),
     ниже заголовков: текст не накрывает героев, а шкалы статов
     не липнут к рукам соперника (кисть медведя до x≈205 при rx=236) */
  const lx = lerp(-40, 84, inU), rx = lerp(W + 40, 236, inU);
  const hero = { kind: 'ded', x: lx, y: 168, face: 1, anim: g.t * 4, moving: 0, scale: 1.5, charge: null,
    shootPose: 0, armUp: false, stumble: 0, dashT: 0, jukeImmT: 0, stealImmT: 0, celebrate: 0 };
  const rv = { kind: g.opp.kind, x: rx, y: 168, face: -1, anim: g.t * 4, moving: 0, scale: 1.5 * g.opp.stats.scale, charge: null,
    shootPose: 0, armUp: false, stumble: 0, dashT: 0, jukeImmT: 0, stealImmT: 0, celebrate: 0 };
  drawFighter(hero, g.t, false);
  drawFighter(rv, g.t, false);
  if (Math.floor(g.t * 6) % 2 === 0 || inU >= 1) textC('VS', 74, '#ff5d5d', 4, 'rgba(4,6,20,0.9)');
  /* характеристики соперника — по центру между портретами:
     старая правая колонка накрывала спрайт соперника
     (у медведя голова доходит до y≈56 при x 202–250) */
  const st = g.opp.stats;
  statBar(110, 128, 'НОГИ', (st.spd - 40) / 90, '#7ecbff');
  statBar(110, 139, 'БРОСОК', st.acc, '#8dffb0');
  statBar(110, 150, 'ТРЁХИ', st.three, '#ffd94a');
  statBar(110, 161, 'ВОРОВАЛКА', st.steal, '#ff8d8d');
  statBar(110, 172, 'ЩИТ', Math.max(st.reb, st.scale / 1.6), '#c8a0ff');
  if (g.vsT > 0.8) textC('«' + g.opp.taunt + '»', 186, '#e8d8a8', 1);
  if (g.vsT > 0.4 && Math.floor(g.t * 2) % 2 === 0) textC('ENTER — НА ПЛОЩАДКУ', H - 16, '#54689c', 1);
}

/* ── финальные экраны ───────────────────────────────────────── */
function drawVictory(g) {
  drawCourt(g);
  cx.fillStyle = 'rgba(4,6,20,0.7)'; cx.fillRect(0, 0, W, H);
  const bounce = Math.abs(Math.sin(g.t * 4)) * 3;
  textC('ПОБЕДА!', 52 - bounce, '#8dffb0', 4, 'rgba(20,60,30,0.9)');
  textC(g.scoreP + ' : ' + g.scoreA, 92, '#e8f4ff', 3);
  const isLast = g.level >= LV.OPPONENTS.length - 1;
  if (!isLast) {
    textC('СЛЕДУЮЩИЙ СОПЕРНИК: ' + LV.OPPONENTS[g.level + 1].name, 122, '#ff9db0', 1);
    textC('СЕРИЯ ' + g.bestStreak + ' · ОЧКОВ +' + 500 * (g.level + 1), 136, '#ffd94a', 1);
  } else {
    textC('ВСЕ ШЕСТЕРО ПОВЕРЖЕНЫ!', 122, '#ffd94a', 1);
  }
  textC('РЕКОРД: ' + g.best, 152, '#8fa8d8', 1);
  if (Math.floor(g.t * 2) % 2 === 0) textC(isLast ? 'ENTER — ЦЕРЕМОНИЯ' : 'ENTER — ДАЛЬШЕ', 176, '#7e93c8', 1);
  drawFx(g);
}

function drawDefeat(g) {
  drawCourt(g);
  cx.fillStyle = 'rgba(10,4,20,0.78)'; cx.fillRect(0, 0, W, H);
  textC('ПРОИГРАЛ', 60, '#ff8d8d', 4, 'rgba(60,10,20,0.9)');
  textC(g.scoreP + ' : ' + g.scoreA, 100, '#e8f4ff', 3);
  textC(g.opp.name + ' ОКАЗАЛСЯ КРЕПЧЕ', 126, '#ff9db0', 1);
  const opt = ['РЕВАНШ СРАЗУ', 'ВЫЙТИ В МЕНЮ'];
  for (let i = 0; i < 2; i++) {
    const sel = (g.defOpt || 0) === i;
    if (sel) text('>', W / 2 - tw(opt[i], 2) / 2 - 12, 150 + i * 16, '#ffd94a', 2);
    textC(opt[i], 150 + i * 16, sel ? '#ffd94a' : '#54689c', 2);
  }
  /* совет переносится на строки: одна длинная строка не влазила
     в 320 px и обрезалась по краям */
  const advice = wrapStr('СОВЕТ: ' + g.opp.about, Math.floor((W - 8) / 6));
  for (let i = 0; i < advice.length && i < 3; i++) textC(advice[i], H - 34 + i * 8, '#8fa8d8', 1);
}

function drawCeremony(g) {
  const th = LV.OPPONENTS[5].theme;
  drawSky(th, g.t);
  drawStands(th, g.t);
  drawSnow(g.t, false);
  drawFloor(th, g.t, true, 'p');
  drawHoopBack(g);
  drawHoopFront(g);
  /* прожекторы ходят */
  for (let i = 0; i < 3; i++) {
    const x = 160 + Math.sin(g.t * 0.8 + i * 2.1) * 120;
    const rg = cx.createRadialGradient(x, 60, 4, x, 60, 130);
    rg.addColorStop(0, 'rgba(255,240,180,.22)'); rg.addColorStop(1, 'rgba(255,240,180,0)');
    cx.fillStyle = rg; cx.fillRect(x - 130, 30, 260, 210);
  }
  /* соперники аплодируют в линию — ниже заголовков «ЧЕМПИОН/СЕВЕРА»
     (раньше головы, особенно у медведя, уходили под текст) */
  for (let i = 0; i < LV.OPPONENTS.length; i++) {
    const o = LV.OPPONENTS[i];
    const cl = { kind: o.kind, x: 34 + i * 46, y: 128 + (i % 2) * 6, face: 1, anim: g.t * 5 + i, moving: 0,
      scale: 0.66 * o.stats.scale, charge: null, shootPose: 0, armUp: Math.floor(g.t * 5 + i) % 2 === 0,
      stumble: 0, dashT: 0, jukeImmT: 0, stealImmT: 0, celebrate: 0 };
    drawFighter(cl, g.t + i, false);
  }
  /* Дед Мороз с кубком — золотым мячом */
  const hop = Math.abs(Math.sin(g.t * 3)) * 4;
  const hero = { kind: 'ded', x: 160, y: 176 - hop, face: 1, anim: g.t * 6, moving: 0, scale: 1.35, charge: null,
    shootPose: 0, armUp: true, stumble: 0, dashT: 0, jukeImmT: 0, stealImmT: 0, celebrate: 1 };
  drawFighter(hero, g.t, true);
  cx.fillStyle = '#ffd94a';
  cx.beginPath(); cx.arc(160, hero.y - 78, 7, 0, 6.29); cx.fill();
  cx.strokeStyle = '#a86a10'; cx.lineWidth = 1;
  cx.beginPath(); cx.moveTo(155.5, hero.y - 78); cx.lineTo(164.5, hero.y - 78); cx.stroke();
  cx.fillStyle = '#c8860a'; cx.fillRect(156, hero.y - 68, 8, 3);

  const wob = Math.sin(g.t * 3) * 1.5;
  textC('ЧЕМПИОН', 26 + wob, '#ffd94a', 4, 'rgba(120,20,40,0.9)');
  textC('СЕВЕРА', 52 - wob, '#ffd94a', 4, 'rgba(120,20,40,0.9)');
  textC('КУБОК У ДЕДА МОРОЗА!', 206, '#8dffb0', 1);
  textC('ИТОГО ОЧКОВ: ' + g.total + (g.losses === 0 ? '  БЕЗ ПОРАЖЕНИЙ!' : ''), 216, '#e8f4ff', 1);
  if (g.cerT > 1.2 && Math.floor(g.t * 2) % 2 === 0) textC('ENTER — В МЕНЮ', H - 12, '#54689c', 1);
  drawSnow(g.t, true);
  drawFx(g);
}

function drawHelp(g) {
  const th = LV.OPPONENTS[0].theme;
  drawSky(th, g.t);
  drawSnow(g.t, false);
  box(10, 12, W - 20, H - 24, 'rgba(6,10,28,0.92)', '#ffd94a');
  textC('КАК ИГРАТЬ', 20, '#ffd94a', 2);
  const L = [
    ['СТРЕЛКИ/WASD', 'ВОСЕМЬ НАПРАВЛЕНИЙ'],
    ['ПРОБЕЛ ДЕРЖАТЬ', 'ШКАЛА СИЛЫ БРОСКА'],
    ['ОТПУСТИТЬ В ЗЕЛЁНОМ', '— ТОЧНО В ДЫСКУ'],
    ['F — НА НАПАДЕНИИ', 'ФИНТ: РЫВОК, НЕ УКРАДУТ'],
    ['F — НА ЗАЩИТЕ', 'ПЕРЕХВАТ ИЛИ БЛОК'],
    ['ПРОБЕЛ НА ЗАЩИТЕ', 'ПОДНЯТЬ РУКИ: МЕШАЕТ'],
  ];
  let y = 36;
  for (const [a, b] of L) { text(a, 20, y, '#9fd8ff', 1); text(b, 148, y, '#e8f4ff', 1); y += 11; }
  const R = [
    'ПОПАЛ ИДЕАЛЬНО — В ДЫСКУ, СЕРИЯ ×',
    'ЗА 3 ОЧКА — ИЗ-ЗА ДУГИ, ЗА 2 — ИЗ-ПОД',
    'ПЕРЕХВАЛИЛ/ПОДОБРАЛ — ВЫВЕДИ ЗА ДУГУ',
    'СЕРИЯ НАПОЛНЯЕТ «ЖАР»: ТОЧНОСТЬ +',
    '5 ФУЛОВ — ШТРАФНОЙ. МЯЧ НЕ ДЕРЖИ —',
    'БИЙ! КАЖДЫЙ РАУНД — НОВЫЙ СОПЕРНИК.',
  ];
  y += 2;
  for (const r of R) { text('· ' + r, 20, y, '#8fa8d8', 1); y += 11; }
  /* большая иллюстрация: Дед с мячом */
  const ded = { kind: 'ded', x: 262, y: 172, face: -1, anim: g.t * 3, moving: 0, scale: 1.1, charge: null,
    shootPose: 0, armUp: true, stumble: 0, dashT: 0, jukeImmT: 0, stealImmT: 0, celebrate: 0 };
  drawFighter(ded, g.t, false);
  drawBall({ x: 272, y: 130, z: 0, spin: g.t * 2, mode: 'hold', trail: [] }, false);
  if (Math.floor(g.t * 2) % 2 === 0) textC('ENTER — НАЗАД', H - 26, '#ffd94a', 1);
}

/* ── диспетчер ──────────────────────────────────────────────── */
function frame(g, ctx, w, h) {
  cx = ctx; W = w; H = h;
  cx.save();
  if (g.shake > 0) cx.translate(Math.round(Math.sin(g.t * 60) * g.shake * 6), Math.round(Math.cos(g.t * 47) * g.shake * 4));
  cx.fillStyle = '#04061a'; cx.fillRect(-4, -4, W + 8, H + 8);

  if (g.state === 'title') drawTitle(g);
  else if (g.state === 'help') drawHelp(g);
  else if (g.state === 'vs') drawVs(g);
  else if (g.state === 'victory') drawVictory(g);
  else if (g.state === 'defeat') drawDefeat(g);
  else if (g.state === 'ceremony') drawCeremony(g);
  else {
    drawCourt(g);
    if (g.paused) {
      cx.fillStyle = 'rgba(4,6,20,0.72)'; cx.fillRect(0, 0, W, H);
      textC('ПАУЗА', 96, '#ffd94a', 4, 'rgba(4,6,20,0.9)');
      textC('P / ENTER — ПРОДОЛЖИТЬ', 130, '#7e93c8', 1);
      textC('M — ЗВУК', 144, '#54689c', 1);
    }
  }
  if (g.msg) { textC(g.msg.text, 60, '#fff', 1); }
  if (g.flash > 0) { cx.globalAlpha = g.flash; pxr(0, 0, W, H, '#fff'); cx.globalAlpha = 1; }
  cx.restore();
}

window.VD_DRAW = { frame, FONT, text, tw };
})();
