/* ═══════════════════════════════════════════════════════════════
    «НОВОГОДНЯЯ КАРТОШКА» — пиксель-арт.
    Всё рисуется процедурно из прямоугольников по сетке 2px
    (ZX-дух: минимум полутонов, максимум контраста). Палитра —
    фиолетовая; фон — synthwave-закат с диско-луной и снегом.
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

const P = {
  black: '#000000', white: '#ffffff',
  mag: '#ff00ff', dmag: '#aa00aa', pink: '#ff88cc',
  vio: '#8844ee', dvio: '#5522aa', lvio: '#bb99ff', pvio: '#ddccff',
  cyan: '#00ffff', dcyan: '#00aaaa',
  yel: '#ffff00', dyel: '#aaaa00',
  red: '#ee2233', dred: '#991122', orange: '#ff8833',
  grey: '#555555', lgrey: '#aaaaaa',
  weed: '#2a0f45', weedD: '#1a0530', weedL: '#552288', weedM: '#7733bb',
  pot: '#d8a468', potD: '#a06838', potS: '#7a4a22', potL: '#e8c494',
  boot: '#331155',
};

/* хеш для детерминированной текстуры тайла */
function h2(a, b) {
  let x = (a * 374761393 + b * 668265263) ^ 0x5bf03635;
  x = (x ^ (x >> 13)) * 1274126177;
  return ((x ^ (x >> 16)) >>> 0) / 4294967296;
}

function px(ctx, x, y, w, hh, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, hh);
}

/* ── фон: synthwave-закат, звёзды, солнце-диско, холмы, луна ── */
function bg(ctx, camX, t) {
  const W = 256, H = 192;
  /* небо: градиент */
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d0118');
  g.addColorStop(0.45, '#2a0845');
  g.addColorStop(0.75, '#55127a');
  g.addColorStop(1, '#8a1f9e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  /* звёзды (параллакс 0.1) */
  for (let i = 0; i < 40; i++) {
    const sx = ((i * 61 + h2(i, 7) * 50 - camX * 0.1) % W + W) % W;
    const sy = h2(i, 13) * 90;
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
    px(ctx, sx, sy, 2, 2, tw > 0.6 ? P.pvio : P.lvio);
  }

  /* солнце synthwave: жёлто-малиновый диск с тёмными полосами */
  const sunX = ((180 - camX * 0.15) % (W + 200) + W + 200) % (W + 200) - 100;
  const sunY = 96, sunR = 44;
  for (let dy = -sunR; dy <= sunR; dy += 2) {
    const half = Math.sqrt(Math.max(0, sunR * sunR - dy * dy));
    const k = (dy + sunR) / (2 * sunR);
    const c = k < 0.5 ? P.yel : (k < 0.75 ? P.orange : P.mag);
    px(ctx, sunX - half, sunY + dy, half * 2, 2, c);
  }
  /* тёмные полосы по солнечу */
  for (let i = 0; i < 5; i++) {
    const sy2 = sunY + 6 + i * 8;
    const half = Math.sqrt(Math.max(0, sunR * sunR - (sy2 - sunY) * (sy2 - sunY)));
    px(ctx, sunX - half, sy2, half * 2, 2 + i * 0.6, '#2a0845');
  }

  /* диско-луна: мерцающая сфера с сеткой огней */
  const mx = ((40 - camX * 0.08) % (W + 120) + W + 120) % (W + 120) - 60;
  const my = 34, mr = 14;
  for (let dy = -mr; dy <= mr; dy += 2) {
    const half = Math.sqrt(Math.max(0, mr * mr - dy * dy));
    px(ctx, mx - half, my + dy, half * 2, 2, P.lgrey);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 0.8 + t;
    const sx = mx + Math.cos(a) * mr * 0.6, sy = my + Math.sin(a * 1.3) * mr * 0.6;
    px(ctx, sx, sy, 2, 2, (i + Math.floor(t * 4)) % 3 === 0 ? P.white : P.cyan);
  }

  /* холмы-сорняки: два слоя силуэтов (параллакс 0.3 / 0.5) */
  for (const [par, col, base, amp] of [[0.3, P.weedD, 128, 18], [0.5, P.weed, 142, 14]]) {
    const off = camX * par;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) {
      const wx = x + off;
      const y = base - Math.abs(Math.sin(wx * 0.02) * amp) - Math.sin(wx * 0.11) * 4;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }
}

/* снег: экранно-зависимые хлопья (рисуется поверх всего) */
function snow(ctx, t) {
  for (let i = 0; i < 26; i++) {
    const sx = ((i * 97 + t * (10 + (i % 3) * 6)) % 256 + 256) % 256;
    const sy = ((i * 53 + t * (24 + (i % 4) * 9)) % 192 + 192) % 192;
    px(ctx, sx, sy, 2, 2, i % 5 === 0 ? P.white : P.pvio);
  }
}

/* ── тайлы сорняков ─────────────────────────────────────────── */
function tileHash(ctx, c, r, x, y) {
  const v = h2(c, r);
  /* тёмный кирпич сорняка с прожилками */
  px(ctx, x, y, 16, 16, P.weed);
  px(ctx, x, y + 14, 16, 2, P.weedD);
  px(ctx, x + (v > 0.5 ? 10 : 4), y + 2, 2, 12, P.weedD);
  px(ctx, x + 2, y + 6 + Math.floor(v * 4) * 2, 6, 2, P.weedL);
  if (v > 0.7) px(ctx, x + 12, y + 10, 2, 2, P.weedM);
}
function tileSolid(ctx, c, r, x, y, covered) {
  tileHash(ctx, c, r, x, y);
  /* трава только по верхнему ребру: на кирпиче, вдавленном в толщу
     сорняков, она не нужна (и рисовалась бы поверх соседнего кирпича) */
  if (r > 0 && !covered) {
    px(ctx, x, y, 16, 2, P.weedL);
    for (let i = 0; i < 4; i++) {
      const v = h2(c * 4 + i, r);
      px(ctx, x + 1 + i * 4, y - 2 - Math.floor(v * 3), 2, 3, v > 0.5 ? P.weedM : P.weedL);
    }
  }
}
function tileOneWay(ctx, c, r, x, y) {
  /* платформа из сплетённых сорняков: верх — трава, низ — свисающие листья */
  px(ctx, x, y + 2, 16, 6, P.weedM);
  px(ctx, x, y + 2, 16, 2, P.weedL);
  for (let i = 0; i < 4; i++) {
    const v = h2(c * 4 + i, r);
    px(ctx, x + 1 + i * 4, y - Math.floor(v * 3), 2, 3, v > 0.5 ? P.weedL : P.weedM);
    px(ctx, x + 2 + i * 4, y + 8, 2, 3 + Math.floor(v * 3), P.weedD);
  }
}
function tiles(ctx, grid, camX) {
  const MH = grid.length, W = grid[0].length;
  /* отсечение невидимых колонок; холст уже сдвинут на -camX, поэтому
     тайлы рисуются в мировых координтах (без вычитания camX) */
  const c0 = Math.max(0, Math.floor(camX / 16) - 1);
  const c1 = Math.min(W - 1, Math.floor((camX + 256) / 16) + 1);
  for (let r = 0; r < MH; r++) {
    for (let c = c0; c <= c1; c++) {
      const ch = grid[r][c];
      if (ch === '.') continue;
      const x = c * 16, y = 16 + r * 16;
      if (ch === '#') tileSolid(ctx, c, r, x, y, r > 0 && grid[r - 1][c] === '#');
      else if (ch === '=') tileOneWay(ctx, c, r, x, y);
    }
  }
}

/* ── герой: новогодняя картошка 40×48 ─────────────────────────
   p: {x, y, vx, vy, onGround, face, anim, variant(1|2), hurtT} */
function hero(ctx, p) {
  const x = Math.round(p.x), y = Math.round(p.y) - 4;   // колпак лепится НАД
  const flip = p.face < 0;                              // боксом, ботинки — в пол
  ctx.save();
  if (flip) { ctx.translate(x + 40, y); ctx.scale(-1, 1); }
  else ctx.translate(x, y);

  const hat = p.variant === 2 ? P.cyan : P.mag;      // шапка P1/P2
  const hatD = p.variant === 2 ? P.dcyan : P.dmag;
  const body = p.variant === 2 ? '#e0b078' : P.pot;
  const hurt = p.hurtT > 0 && Math.floor(p.hurtT * 20) % 2 === 0;

  const walk = p.onGround && Math.abs(p.vx) > 10;
  const ph = walk ? Math.floor(p.anim * 8) % 2 : 0;
  const air = !p.onGround;

  if (hurt) ctx.globalAlpha = 0.45;

  /* ноги-валенок (анимация шага / поджимание в прыжке) */
  const l1 = air ? 6 : (ph ? 4 : 0);
  const l2 = air ? 10 : (ph ? 0 : 4);
  px(ctx, 8, 40 - l1 + 4, 10, 8, P.boot);
  px(ctx, 22, 40 - l2 + 4, 10, 8, P.boot);
  px(ctx, 8, 44 - l1 + 4, 10, 2, P.dvio);
  px(ctx, 22, 44 - l2 + 4, 10, 2, P.dvio);

  /* тело-картошина: овал из ступеней (rx, rw), по 4 px в высоту */
  const rows = [
    [12, 16], [8, 24], [6, 28], [4, 32], [4, 32], [4, 32],
    [6, 28], [8, 24], [12, 16],
  ];
  let ry = 10;
  for (const [rx, rw] of rows) {
    px(ctx, rx, ry, rw, 4, body);
    ry += 4;
  }
  /* тень справа и блик слева */
  px(ctx, 26, 14, 6, 24, P.potD);
  px(ctx, 28, 38, 4, 4, P.potD);
  px(ctx, 8, 14, 4, 16, P.potL);
  /* глазки-дырки (пятки картошины) */
  px(ctx, 7, 24, 2, 2, P.potS);
  px(ctx, 29, 18, 2, 2, P.potS);
  px(ctx, 8, 36, 2, 2, P.potS);

  /* глаза */
  px(ctx, 10, 18, 8, 8, P.white);
  px(ctx, 22, 18, 8, 8, P.white);
  const look = p.face < 0 ? 0 : (air ? 4 : 2);
  px(ctx, 12 + (flip ? 0 : look), 20, 4, 4, P.black);
  px(ctx, 24 + (flip ? 0 : look), 20, 4, 4, P.black);
  /* брови-эмоции */
  px(ctx, 10, 16, 8, 2, P.potS);
  px(ctx, 22, 16, 8, 2, P.potS);
  /* рот-улыбка */
  px(ctx, 15, 30, 10, 2, P.potS);
  px(ctx, 13, 28, 2, 2, P.potS);
  px(ctx, 25, 28, 2, 2, P.potS);

  /* шарф */
  px(ctx, 8, 40, 24, 4, P.red);
  px(ctx, 30, 42, 6, 8, P.red);
  px(ctx, 32, 48, 4, 4, P.dred);

  /* новогодняя шапка-колпак */
  px(ctx, 6, 8, 28, 6, P.white);                 // край
  px(ctx, 10, 2, 20, 6, hat);                    // конус
  px(ctx, 16, 0, 12, 4, hat);
  px(ctx, 22, 2, 6, 4, hatD);
  px(ctx, 28, 0, 6, 6, P.white);                 // помпон
  px(ctx, 30, 2, 2, 2, P.pvio);

  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ── помидор 28×24: злой, с листочками ─────────────────────── */
function tomato(ctx, e) {
  const x = Math.round(e.x), y = Math.round(e.y);
  const squash = e.throwT > 0 ? 2 : 0;           // приседает при броске
  const ph = e.onGround && Math.abs(e.vx) > 5 ? Math.floor(e.anim * 6) % 2 : 0;
  ctx.save();
  ctx.translate(x, y + squash);
  if (e.face < 0) { ctx.translate(28, 0); ctx.scale(-1, 1); }
  /* тело */
  px(ctx, 4, 4 - squash, 20, 16 + squash, P.red);
  px(ctx, 2, 8, 24, 8, P.red);
  px(ctx, 6, 2 - squash, 16, 4, P.red);
  px(ctx, 20, 8, 6, 10, P.dred);                 // тень
  px(ctx, 6, 6, 4, 4, '#ff6677');                // блик
  /* листочки и хвостик */
  px(ctx, 10, 0, 8, 4, '#33aa44');
  px(ctx, 6, 2, 6, 3, '#228833');
  px(ctx, 16, 2, 6, 3, '#228833');
  px(ctx, 13, -2, 2, 4, '#226633');
  /* глаза (злобные) */
  px(ctx, 7, 8, 6, 6, P.white);
  px(ctx, 16, 8, 6, 6, P.white);
  px(ctx, 9 + (e.face > 0 ? 2 : 0), 10, 3, 4, P.black);
  px(ctx, 18 + (e.face > 0 ? 2 : 0), 10, 3, 4, P.black);
  px(ctx, 7, 6, 6, 2, P.dred);
  px(ctx, 16, 6, 6, 2, P.dred);
  /* рот */
  px(ctx, 11, 16, 7, 2, P.dred);
  /* ножки-прыгунчики */
  px(ctx, 6, 20 - ph, 5, 4, P.dred);
  px(ctx, 17, 20 - (1 - ph), 5, 4, P.dred);
  ctx.restore();
}

/* ── червь-снаряд 14×8: розовый, извивается ────────────────── */
function worm(ctx, w) {
  const x = Math.round(w.x), y = Math.round(w.y);
  const ph = Math.floor(w.t * 10) % 2;
  px(ctx, x, y + 2, 14, 4, P.pink);
  px(ctx, x + 2, y + ph, 4, 4, P.pink);
  px(ctx, x + 8, y + 4 - ph, 4, 4, P.pink);
  px(ctx, x + 1, y + 3, 2, 2, P.dmag);           // колечки
  px(ctx, x + 5, y + 3, 2, 2, P.dmag);
  px(ctx, x + 9, y + 3, 2, 2, P.dmag);
  px(ctx, x + 11, y + 2, 3, 4, '#ffaadd');       // голова
  px(ctx, x + 12, y + 3, 1, 1, P.black);         // глаз
}

/* ── снежинка (очко) 12×12 ─────────────────────────────────── */
function snowflake(ctx, s, t) {
  const x = Math.round(s.x), y = Math.round(s.y + Math.sin(t * 3 + s.x) * 2);
  px(ctx, x + 5, y, 2, 12, P.cyan);
  px(ctx, x, y + 5, 12, 2, P.cyan);
  px(ctx, x + 2, y + 2, 2, 2, P.white);
  px(ctx, x + 8, y + 2, 2, 2, P.white);
  px(ctx, x + 2, y + 8, 2, 2, P.white);
  px(ctx, x + 8, y + 8, 2, 2, P.white);
  px(ctx, x + 4, y + 4, 4, 4, P.white);
  px(ctx, x + 5, y + 5, 2, 2, P.cyan);
}

/* ── ёлочный шар (+1 жизнь) 12×16 ──────────────────────────── */
function ball(ctx, b, t) {
  const x = Math.round(b.x), y = Math.round(b.y + Math.sin(t * 2.5) * 2);
  px(ctx, x + 4, y, 4, 3, P.dyel);               // колпачок
  px(ctx, x + 1, y + 3, 10, 10, P.mag);
  px(ctx, x + 2, y + 4, 8, 8, P.dmag);
  px(ctx, x + 3, y + 5, 3, 3, P.white);          // блик
  px(ctx, x + 2, y + 9, 8, 2, P.yel);            // узор
  px(ctx, x + 5, y + 13, 2, 2, P.dyel);
}

/* ── чекпойнт-флажок 10×36 ─────────────────────────────────── */
function flag(ctx, f, on, t) {
  const x = Math.round(f.x), y = Math.round(f.y);
  px(ctx, x + 2, y, 2, 36, P.lgrey);
  px(ctx, x + 1, y + 34, 4, 2, P.grey);
  const wave = on ? Math.sin(t * 6) * 2 : 0;
  px(ctx, x + 4, y + 2, 8 + wave, 8, on ? P.yel : P.vio);
  px(ctx, x + 4, y + 4, 8 + wave, 2, on ? P.dyel : P.dvio);
  if (on) px(ctx, x + 5, y + 1, 2, 2, P.white);
}

/* ── выход-дверь из сорняков 16×36 ─────────────────────────── */
function door(ctx, d, open, t) {
  const x = Math.round(d.x), y = Math.round(d.y);
  px(ctx, x - 2, y - 2, 20, 38, P.weedD);        // рама
  px(ctx, x, y, 16, 34, open ? P.weedM : P.weed);
  if (open) {
    /*портал: мерцающий фиолетовый vortex */
    for (let i = 0; i < 5; i++) {
      const a = t * 3 + i * 1.3;
      px(ctx, x + 6 + Math.cos(a) * 4, y + 14 + Math.sin(a) * 12, 4, 4,
        i % 2 ? P.mag : P.lvio);
    }
    px(ctx, x + 2, y + 2, 12, 30, 'rgba(255,0,255,0.25)');
  } else {
    px(ctx, x + 2, y + 2, 12, 30, P.weedD);
    px(ctx, x + 6, y + 14, 4, 6, P.yel);         // замочная скважина
  }
}

/* ── боссы-насекомые: 48×40, процедурно ──────────────────────
   b: {kind, x, y, face, anim, hitT, hp, ...} */
function boss(ctx, b) {
  const x = Math.round(b.x), y = Math.round(b.y);
  ctx.save();
  ctx.translate(x, y);
  if (b.face < 0) { ctx.translate(48, 0); ctx.scale(-1, 1); }
  const flash = b.hitT > 0 && Math.floor(b.hitT * 20) % 2 === 0;
  if (flash) ctx.globalAlpha = 0.5;
  const wing = Math.floor(b.anim * 12) % 2;
  const k = b.kind;

  if (k === 'hopper') {                          // жук-кузнецик
    px(ctx, 8, 12, 32, 22, '#442266');
    px(ctx, 10, 14, 28, 8, '#553388');
    px(ctx, 22, 12, 4, 22, P.red);               // шов надкрылий
    px(ctx, 12, 30, 10, 6, '#331155');
    px(ctx, 26, 30, 10, 6, '#331155');
    px(ctx, 6, 8, 14, 10, '#553388');            // голова
    px(ctx, 4, 6, 6, 4, P.orange);               // мандибулы
    px(ctx, 12, 6, 6, 4, P.orange);
    px(ctx, 8, 10, 4, 4, P.yel);                 // глаз
    px(ctx, 16, 10, 3, 3, P.yel);
    px(ctx, 14, 0, 2, 6, '#664499');             // усики
    px(ctx, 20, 0, 2, 6, '#664499');
  } else if (k === 'ladybug') {                  // божья коровка
    px(ctx, 8, 10, 32, 24, P.red);
    px(ctx, 10, 6, 28, 8, P.red);
    px(ctx, 22, 6, 4, 28, P.black);              // шов
    px(ctx, 12, 12, 6, 6, P.black);
    px(ctx, 30, 12, 6, 6, P.black);
    px(ctx, 12, 24, 6, 6, P.black);
    px(ctx, 30, 24, 6, 6, P.black);
    px(ctx, 14, 30, 8, 6, P.black);
    px(ctx, 26, 30, 8, 6, P.black);
    px(ctx, 6, 4, 12, 10, P.black);              // голова
    px(ctx, 8, 6, 4, 4, P.white);
    px(ctx, 14, 8, 3, 3, P.black);
    px(ctx, 4, 0, 2, 5, P.black);
    px(ctx, 10, 0, 2, 5, P.black);
  } else if (k === 'beetle') {                   // жук-носорог
    px(ctx, 10, 14, 30, 20, P.dvio);
    px(ctx, 12, 16, 26, 8, P.vio);
    px(ctx, 24, 14, 3, 20, P.dmag);
    px(ctx, 6, 8, 16, 12, P.dvio);               // голова
    px(ctx, 0, 2, 8, 6, P.vio);                  // рог!
    px(ctx, 2, 0, 8, 4, P.vio);
    px(ctx, 4, 6, 4, 4, P.dmag);
    px(ctx, 10, 10, 4, 4, P.yel);
    px(ctx, 16, 12, 3, 3, P.yel);
    px(ctx, 12, 34, 8, 6, P.dvio);
    px(ctx, 28, 34, 8, 6, P.dvio);
  } else if (k === 'dragonfly') {                // стрекочущая стрекоза
    px(ctx, 4, 16, 36, 8, P.dcyan);              // длинное тело
    px(ctx, 6, 17, 32, 3, P.cyan);
    for (let i = 0; i < 6; i++) px(ctx, 10 + i * 5, 20, 2, 4, P.dvio);
    px(ctx, 36, 12, 10, 12, P.cyan);             // голова
    px(ctx, 40, 14, 5, 5, P.black);
    px(ctx, 38, 13, 3, 3, P.yel);
    /* крылья: полупрозрачные, машут */
    ctx.globalAlpha = flash ? 0.3 : 0.6;
    px(ctx, 12, 8 - wing * 3, 20, 6, P.pvio);
    px(ctx, 16, 26 + wing * 3, 20, 6, P.pvio);
    ctx.globalAlpha = flash ? 0.5 : 1;
    px(ctx, 4, 18, 4, 4, P.dcyan);
  } else if (k === 'moth') {                     // мотылёк
    ctx.globalAlpha = flash ? 0.3 : 0.85;
    px(ctx, 2, 6 - wing * 2, 18, 14, '#886644'); // верхние крылья
    px(ctx, 28, 6 - wing * 2, 18, 14, '#886644');
    px(ctx, 6, 22 + wing * 2, 14, 12, '#664422');
    px(ctx, 28, 22 + wing * 2, 14, 12, '#664422');
    ctx.globalAlpha = flash ? 0.5 : 1;
    px(ctx, 8, 10, 6, 6, P.mag);                 // «глазки» на крыльях
    px(ctx, 34, 10, 6, 6, P.mag);
    px(ctx, 20, 12, 8, 20, '#aa8866');           // пушистое тело
    px(ctx, 21, 14, 6, 16, '#997755');
    px(ctx, 16, 4, 4, 8, '#aa8866');             // перистые усы
    px(ctx, 28, 4, 4, 8, '#aa8866');
    px(ctx, 21, 12, 3, 3, P.black);
    px(ctx, 25, 12, 3, 3, P.black);
  } else if (k === 'ant') {                      // муравей-листоед
    px(ctx, 4, 20, 12, 10, '#883322');           // брюшко
    px(ctx, 18, 18, 10, 12, '#994433');          // грудь
    px(ctx, 30, 16, 12, 12, '#aa5544');          // голова
    px(ctx, 34, 18, 4, 4, P.black);
    px(ctx, 40, 18, 3, 3, P.yel);
    px(ctx, 34, 8, 10, 8, '#33cc55');            // кусок листа!
    px(ctx, 36, 10, 6, 4, '#22aa44');
    px(ctx, 38, 4, 2, 6, '#883322');
    const st = Math.floor(b.anim * 8) % 2;
    px(ctx, 6, 30, 3, 8 + st * 2, '#883322');
    px(ctx, 14, 30, 3, 8, '#883322');
    px(ctx, 22, 30, 3, 8 + (1 - st) * 2, '#883322');
    px(ctx, 28, 30, 3, 8, '#883322');
    px(ctx, 28, 10, 2, 6, '#883322');            // усы
    px(ctx, 34, 8, 2, 6, '#883322');
  } else if (k === 'firefly') {                  // светляк
    px(ctx, 16, 10, 16, 14, '#332244');          // тело
    px(ctx, 18, 12, 12, 6, '#443355');
    px(ctx, 12, 6, 10, 8, '#221133');            // голова
    px(ctx, 14, 8, 4, 4, P.yel);
    const glow = 0.5 + 0.5 * Math.sin(b.anim * 10);
    ctx.globalAlpha = glow;
    px(ctx, 14, 24, 20, 12, P.yel);              // светящееся брюшко
    ctx.globalAlpha = flash ? 0.5 : 1;
    px(ctx, 18, 26, 12, 8, '#ffff88');
    ctx.globalAlpha = flash ? 0.3 : 0.55;
    px(ctx, 20, 2 - wing * 3, 16, 8, P.pvio);    // крылья
    px(ctx, 24, 24 + wing * 2, 14, 6, P.pvio);
    ctx.globalAlpha = flash ? 0.5 : 1;
  } else if (k === 'mosquito') {                 // комар-королева
    px(ctx, 10, 16, 24, 8, '#554466');           // тело
    px(ctx, 12, 17, 20, 3, '#665577');
    for (let i = 0; i < 4; i++) px(ctx, 14 + i * 5, 19, 2, 3, P.dvio);
    px(ctx, 32, 12, 10, 10, '#665577');          // голова
    px(ctx, 36, 14, 4, 4, P.red);                // глаза
    px(ctx, 40, 18, 8, 2, '#bbaacc');            // хоботок
    px(ctx, 42, 20, 4, 2, '#bbaacc');
    px(ctx, 32, 4, 12, 6, P.yel);                // корона!
    px(ctx, 34, 2, 2, 3, P.yel);
    px(ctx, 38, 2, 2, 3, P.yel);
    px(ctx, 42, 2, 2, 3, P.yel);
    px(ctx, 35, 6, 2, 2, P.mag);
    px(ctx, 39, 6, 2, 2, P.cyan);
    ctx.globalAlpha = flash ? 0.3 : 0.5;
    px(ctx, 8, 6 - wing * 4, 22, 7, P.pvio);     // крылья
    px(ctx, 12, 26 + wing * 4, 22, 7, P.pvio);
    ctx.globalAlpha = flash ? 0.5 : 1;
    px(ctx, 10, 24, 2, 10, '#554466');           // лапы
    px(ctx, 20, 24, 2, 12, '#554466');
    px(ctx, 30, 24, 2, 10, '#554466');
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ── частица: квадратик ─────────────────────────────────────── */
function particle(ctx, p) {
  ctx.globalAlpha = Math.max(0, p.life / p.max);
  px(ctx, p.x, p.y, p.s, p.s, p.c);
  ctx.globalAlpha = 1;
}

window.SPR = { P, bg, snow, tiles, hero, tomato, worm, snowflake, ball, flag, door, boss, particle };
})();