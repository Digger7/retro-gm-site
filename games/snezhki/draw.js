/* ═══════════════════════════════════════════════════════════════
    «СНЕЖКИ! БИТВА ЗА ПОДАРКИ» — отрисовка.

    Рельеф каждой главы печатается один раз в offscreen-канвас
    (bake), дальше за кадром толькоblit окна камеры, персонажи и
    эффекты. Пиксельный шрифт 5×7 со всей кириллицей — свой, без
    внешних файлов.
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

const SPR = window.SPR, SND = window.SND;
let cx = null;
let W = 320, H = 240, HUD = 22;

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
  '/':'00001 00010 00010 00100 01000 01000 10000',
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
  'Э':'01110 10001 10001 01111 10001 10001 01110','Ю':'00001 01101 10011 10001 10011 01101 00001',
  'Я':'01111 10001 10001 01111 00101 01001 10001',
  '«':'00000 01010 01000 00100 00100 01000 01010','»':'00000 01010 00010 00100 00100 00010 01010',
  '—':'00000 00000 00000 11111 11111 00000 00000','·':'00000 00000 00000 01100 01100 00000 00000',
  '×':'00000 10001 01010 00100 01010 10001 00000','«':'00000 01010 01000 00100 00100 01000 01010',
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
function tw(str, scale) { return String(str).length * 6 * (scale || 1); }
function textC(str, y, col, scale, shadow) { return text(str, (W - tw(str, scale)) / 2, y, col, scale, shadow); }

function box(x, y, w, h, fill, border) {
  cx.fillStyle = fill; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  if (border) { cx.strokeStyle = border; cx.lineWidth = 1; cx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, Math.round(h) - 1); }
}
/* «полосы загрузчика» — фирменная фишка каталога */
function loaderBars(y, hue) {
  for (let i = 0; i < 7; i++) {
    cx.fillStyle = i % 2 ? hue : '#0e1636';
    cx.fillRect(0, y + i * 2, W, 2);
  }
}

/* ── запекание рельефа главы ─────────────────────────────────── */
function bake(lv) {
  const th = lv.theme, T = (window.SN_LEVELS.THEMES)[th];
  const c = document.createElement('canvas');
  c.width = lv.px; c.height = lv.py;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  SPR.bind(g);

  for (let r = 0; r < lv.rows; r++) {
    for (let cc = 0; cc < lv.cols; cc++) {
      const ch = lv.grid[r][cc], sx = cc * 16, sy = r * 16;
      if (ch === 'i') SPR.iceTile(sx, sy, cc, r);
      else SPR.ground(sx, sy, th, cc, r, T);
      if (ch === '#') SPR.obstacle(sx, sy, T.obKind, th, cc, r);
      else if (ch === 'h') SPR.house(sx, sy, th, cc, r, 0);
      else if (ch === 'f') SPR.fence(sx, sy, lv.grid, cc, r, th);
      else if (ch === 'w') SPR.waterTile(sx, sy, cc, r, 0);
      /* мелкий декор на открытом снегу: ёлочки-кресты, следы, кусты */
      else if (ch === '.' || ch === 'i') {
        const h = SPR.hash(cc, r);
        if (h > 0.965) {
          g.fillStyle = T.ob; g.fillRect(sx + 7, sy + 8, 2, 5);
          g.fillStyle = T.obBody; g.fillRect(sx + 5, sy + 5, 6, 4); g.fillRect(sx + 7, sy + 2, 3, 4);
          g.fillStyle = T.obLit; g.fillRect(sx + 5, sy + 5, 6, 1);
        } else if (h < 0.018) {
          g.fillStyle = T.trail;
          g.fillRect(sx + 3, sy + 6, 2, 2); g.fillRect(sx + 8, sy + 9, 2, 2); g.fillRect(sx + 12, sy + 5, 2, 2);
        }
      }
    }
  }
  arenaFloor(g, lv, T);
  for (const d of lv.dens) SPR.den(d.c * 16 + 8, d.r * 16 + 12, 0, false);

  SPR.bind(document.getElementById('c').getContext('2d'));
  return c;
}

/* следы, притоптанный снег и метки по углам — арена читается как
   «поле боя», а не как наклеенная панель */
function arenaFloor(g, lv, T) {
  const a = lv.arena;
  const x = a.c0 * 16, y = a.r0 * 16, w = (a.c1 - a.c0 + 1) * 16, h = (a.r1 - a.r0 + 1) * 16;
  g.globalAlpha = 0.22; g.fillStyle = T.ob; g.fillRect(x, y, w, h);
  g.globalAlpha = 1;
  for (let r = 0; r < a.r1 - a.r0 + 1; r++) {
    for (let c = 0; c < a.c1 - a.c0 + 1; c++) {
      const hsh = SPR.hash(c + 40, r + 40);
      if (hsh > 0.72) { g.fillStyle = T.g2; g.fillRect(x + c * 16 + 3 + (hsh * 7 | 0), y + r * 16 + 5, 3, 2); }
      if (hsh < 0.1) { g.fillStyle = T.trail; g.fillRect(x + c * 16 + 6, y + r * 16 + 10, 2, 2); }
    }
  }
  /* угловые скобы */
  g.fillStyle = T.accent;
  const L = 9;
  [[x + 2, y + 2, 1, 1], [x + w - 2, y + 2, -1, 1], [x + 2, y + h - 2, 1, -1], [x + w - 2, y + h - 2, -1, -1]]
    .forEach((p) => { g.fillRect(p[0], p[1], p[2] * L, 2); g.fillRect(p[0], p[1], 2, p[3] * L); });
}

/* ── мир ─────────────────────────────────────────────────────── */
function world(g) {
  const lv = g.lv, th = window.SN_LEVELS.THEMES[lv.theme];
  const shx = g.shake ? Math.round((Math.random() - 0.5) * g.shake) : 0;
  const shy = g.shake ? Math.round((Math.random() - 0.5) * g.shake) : 0;
  const camX = Math.round(g.camX - shx), camY = Math.round(g.camY - shy);
  const top = HUD;

  cx.save();
  cx.beginPath(); cx.rect(0, top, W, H - top); cx.clip();

  cx.drawImage(g.terrain,
    Math.min(lv.px - W, Math.max(0, camX)), Math.min(lv.py - (H - top), Math.max(0, camY)),
    W, H - top, 0, top, W, H - top);

  /* вода дышит — поверх запечённого рельефа */
  const c0 = Math.floor(camX / 16), r0 = Math.floor(camY / 16);
  for (let r = r0; r <= r0 + 15; r++) {
    for (let c = c0; c <= c0 + 21; c++) {
      if (r < 0 || c < 0 || r >= lv.rows || c >= lv.cols) continue;
      if (lv.grid[r][c] !== 'w') continue;
      const s = Math.sin(g.t * 2 + c * 0.8 + r * 0.5);
      if (s > 0.55) { cx.fillStyle = '#7fbce8'; cx.fillRect(c * 16 - camX + 3, top + r * 16 - camY + 6, 6, 1); }
    }
  }

  const wx = (x) => x - camX, wy = (y) => top + y - camY;
  const drawables = [];
  for (const gf of g.gifts) drawables.push({ y: gf.y, f: () => SPR.gift(wx(gf.x), wy(gf.y), gf.kind, g.t) });
  for (const p of g.pickups) drawables.push({ y: p.y, f: () => SPR.pickup(wx(p.x), wy(p.y), p.kind, g.t) });
  const tr = { x: lv.tree.c * 16 + 8, y: lv.tree.r * 16 + 16 };
  drawables.push({ y: tr.y, f: () => SPR.tree(wx(tr.x), wy(tr.y), g.t, g.banked >= g.quota, g.banked >= g.quota) });
  for (const e of g.enemies) drawables.push({ y: e.y, f: () => enemy(wx(e.x), wy(e.y), e, th) });
  if (g.boss) drawables.push({ y: g.boss.y, f: () => bossDraw(wx(g.boss.x), wy(g.boss.y), g.boss) });
  if (g.sneg) drawables.push({ y: g.sneg.y, f: () => SPR.snegurochka(wx(g.sneg.x), wy(g.sneg.y), g.sneg.face, g.sneg.anim, g.t) });
  if (g.hero && g.state !== 'title') drawables.push({ y: g.hero.y, f: () => hero(wx(g.hero.x), wy(g.hero.y)) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  /* снежки: хвост из частиц */
  for (const s of g.shots) {
    cx.fillStyle = s.sneg ? '#7ff0ff' : '#eafcff';
    cx.fillRect(Math.round(wx(s.x)) - 2, Math.round(wy(s.y)) - 2, 4, 4);
    cx.fillStyle = 'rgba(200,232,255,.5)';
    cx.fillRect(Math.round(wx(s.x) - s.vx * 0.02) - 1, Math.round(wy(s.y) - s.vy * 0.02) - 1, 3, 3);
  }
  for (const s of g.eshots) {
    const x = Math.round(wx(s.x)), y = Math.round(wy(s.y));
    if (s.kind === 'rock') { cx.fillStyle = '#8c7c5c'; cx.fillRect(x - 4, y - 4, 8, 8); cx.fillStyle = '#c8b48a'; cx.fillRect(x - 3, y - 4, 4, 3); }
    else if (s.kind === 'star') { cx.fillStyle = '#c58fff'; cx.fillRect(x - 3, y - 1, 7, 3); cx.fillRect(x - 1, y - 3, 3, 7); }
    else if (s.kind === 'icicle') { cx.fillStyle = '#bfe8ff'; cx.fillRect(x - 2, y - 5, 4, 10); cx.fillStyle = '#ffffff'; cx.fillRect(x - 1, y - 5, 2, 4); }
    else { cx.fillStyle = '#9fe8ff'; cx.fillRect(x - 2, y - 2, 5, 5); cx.fillStyle = '#ffffff'; cx.fillRect(x - 1, y - 1, 2, 2); }
  }
  for (const p of g.parts) {
    const a = 1 - p.t / p.life;
    cx.globalAlpha = a < 1 ? a : 1;
    cx.fillStyle = p.c;
    cx.fillRect(Math.round(wx(p.x)), Math.round(wy(p.y)), p.s, p.s);
    cx.globalAlpha = 1;
  }
  for (const r of g.rings) {
    const k = r.t / r.life;
    cx.globalAlpha = (1 - k) * 0.8;
    cx.strokeStyle = r.c; cx.lineWidth = 2;
    cx.beginPath(); cx.arc(wx(r.x), wy(r.y) - 8, r.r0 + (r.r - r.r0) * k, 0, 6.283); cx.stroke();
    cx.globalAlpha = 1;
  }

  /* ёлка светится, когда норма собрана; указатель цели */
  compass(g, wx, wy);
  cx.restore();

  snow(g, th);
  if (th.aurora) aurora(g, camY);
  if (th.dark) fogOf(g, wx, wy, 104);
  if (th.blizzard || g.blizzardT > 0) {
    const r = th.blizzard ? 158 : 176;
    fogOf(g, wx, wy, r, 'rgba(214,234,255,.72)');
    /* косые полосы метели */
    cx.globalAlpha = 0.3;
    cx.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      const x = (i * 71 + g.t * 260) % (W + 60) - 30;
      cx.fillRect(x, HUD + ((i * 43 + g.t * 150) % (H - HUD)), 12, 1);
    }
    cx.globalAlpha = 1;
  }
}

function hero(x, y) {
  const h = game_ref.hero;
  if (h.invT > 0 && Math.floor(h.invT * 12) % 2 === 0) return;
  SPR.moroz(x, y, h.face, h.anim, {
    hurt: h.hurtT, throwT: h.throwT, carry: game_ref.carry, charge: h.charge, t: game_ref.t,
    ball: h.cool > 0.12, sackAlways: true,
  });
  /* стрелка прицела: куда полетит следующий снежок. Голубая пульсирует,
     когда автоприцел поймал врага; белая — ручной прицел/сторона движения */
  {
    const a = Math.atan2(h.aimy || 1, h.aimx || 0);
    const px = x + Math.cos(a) * 15, py = y - 12 + Math.sin(a) * 11;
    cx.globalAlpha = h.aimLock ? 0.6 + 0.3 * Math.sin(game_ref.t * 9) : 0.4;
    cx.fillStyle = h.aimLock ? '#9fe8ff' : '#eafcff';
    cx.beginPath();
    cx.moveTo(px + Math.cos(a) * 4, py + Math.sin(a) * 4);
    cx.lineTo(px - Math.cos(a) * 3 + Math.sin(a) * 3, py - Math.sin(a) * 3 - Math.cos(a) * 3);
    cx.lineTo(px - Math.cos(a) * 3 - Math.sin(a) * 3, py - Math.sin(a) * 3 + Math.cos(a) * 3);
    cx.closePath(); cx.fill();
    cx.globalAlpha = 1;
  }
  /* цепкий след метели, когда заряжена */
  if (h.charge >= 100 && Math.random() < 0.4) {
    cx.fillStyle = '#9fe8ff'; cx.fillRect(x + Math.round(rnd2(-6, 6)), y - 20 + Math.round(rnd2(0, 16)), 1, 1);
  }
}
function rnd2(a, b) { return a + Math.random() * (b - a); }

function enemy(x, y, e, th) {
  const frozen = e.frozenT > 0;
  const o = { hurt: e.hurtT, angry: true };
  if (e.kind === 'wolf') SPR.wolf(x, y, e.face, e.anim, o);
  else if (e.kind === 'pup') SPR.pup(x, y, e.face, e.anim, o);
  else if (e.kind === 'fox') SPR.fox(x, y, e.face, e.anim, Object.assign(o, { carry: e.carry }));
  else if (e.kind === 'vixen') SPR.vixen(x, y, e.face, e.anim, o, e.alpha);
  else if (e.kind === 'decoy') SPR.vixen(x, y, e.face, e.anim, o, 0.45);
  else SPR.troll(x, y, e.face, e.anim, e.kind === 'frost' ? 'frost' : e.kind === 'shaman' ? 'shaman' : 'troll', o);
  if (e.carry && e.kind !== 'fox') { cx.fillStyle = '#ff8ca0'; cx.fillRect(x + 6, y - 18, 6, 6); }
  if (frozen) {
    cx.globalAlpha = 0.5; cx.fillStyle = '#bfe8ff';
    cx.fillRect(x - 10, y - 22, 20, 22);
    cx.globalAlpha = 1; cx.fillStyle = '#ffffff'; cx.fillRect(x - 10, y - 22, 20, 1);
  }
  /* полоска здоровья — только если били */
  const max = window.SN_LEVELS.KINDS[e.kind].hp;
  if (e.hp < max && max > 1) {
    cx.fillStyle = '#0e1636'; cx.fillRect(x - 8, y - 26, 16, 2);
    cx.fillStyle = e.kind === 'decoy' ? '#ffd0f0' : '#ff5c5c';
    cx.fillRect(x - 8, y - 26, Math.round(16 * e.hp / max), 2);
  }
}

function bossDraw(x, y, b) {
  const box = SPR.bossBox(b.kind);
  const yy = y - (b.hop || 0) * 14;
  if (!b.alive) {
    cx.globalAlpha = Math.max(0, b.dieT / 1.6);
    SPR.boss(x, y, b.kind, b);
    cx.globalAlpha = 1;
    return;
  }
  /* ореол в цвет босса — вместо прежней светящейся планки в воздухе */
  cx.globalAlpha = 0.3 + 0.14 * Math.sin(b.t * 4);
  const gr = cx.createRadialGradient(x, yy - box.h * 0.5, 3, x, yy - box.h * 0.5, box.w * 0.68);
  gr.addColorStop(0, b.def.color);
  gr.addColorStop(1, b.def.color + '00');
  cx.fillStyle = gr;
  cx.fillRect(x - box.w * 0.7, yy - box.h - box.w * 0.2, box.w * 1.4, box.h + box.w * 0.4);
  cx.globalAlpha = 1;
  /* заготовка под прыжок/рык: белая вспышка-ореол, а не кирпич поперёк арены */
  if (b.flash > 0) {
    cx.globalAlpha = 0.35 + 0.3 * Math.sin(b.t * 30);
    cx.fillStyle = '#ffffff';
    cx.fillRect(Math.round(x - box.w / 2), Math.round(yy - box.h), box.w, box.h);
    cx.globalAlpha = 1;
  }
  if (b.alpha !== undefined) cx.globalAlpha = b.alpha;
  SPR.boss(x, yy, b.kind, b);
  cx.globalAlpha = 1;
}

/* снегопад темы — в экранных координатах, без состояния: позиция
   считается от времени, поэтому никакой размotta и утечек массивов */
function snow(g, th) {
  const n = th.snow || 0;
  if (!n) return;
  const wind = (g.lv.cfg.wind || 0) / 60;
  cx.fillStyle = 'rgba(232,244,255,.85)';
  for (let i = 0; i < n; i++) {
    const spd = 14 + (i % 5) * 7;
    const x = ((i * 97 + g.t * (12 + wind * 40) * (1 + (i % 3) * 0.4)) % (W + 20)) - 10;
    const y = HUD + ((i * 53 + g.t * spd) % (H - HUD));
    const s = i % 7 === 0 ? 2 : 1;
    cx.fillRect(Math.round(x + Math.sin(g.t * 1.4 + i) * 3), Math.round(y), s, s);
  }
}

function fogOf(g, wx, wy, radius, edge) {
  const h = g.hero; if (!h) return;
  const x = wx(h.x), y = wy(h.y - 10);
  const grd = cx.createRadialGradient(x, y, radius * 0.35, x, y, radius);
  grd.addColorStop(0, 'rgba(0,0,0,0)');
  grd.addColorStop(1, edge || 'rgba(2,4,16,.9)');
  cx.fillStyle = grd;
  cx.fillRect(0, HUD, W, H - HUD);
}

function aurora(g, camY) {
  cx.save();
  cx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const hue = ['#5cffb0', '#4fd8ff', '#ff8ce8'][i];
    cx.globalAlpha = 0.1;
    cx.fillStyle = hue;
    for (let x = 0; x < W; x += 8) {
      const y = HUD + 10 + i * 12 + Math.sin(x / 40 + g.t * 0.5 + i) * 8 - (camY * 0.02);
      cx.fillRect(x, y, 8, 10);
    }
  }
  cx.restore();
  cx.globalAlpha = 1;
}

/* стрелка-указатель: к ёлке, пока не собрано; к арене — когда босс вызван */
function compass(g, wx, wy) {
  const lv = g.lv, h = g.hero; if (!h) return;
  let tx, ty, col;
  if (g.boss && g.boss.alive) { tx = g.boss.x; ty = g.boss.y; col = '#ff5c5c'; }
  else if (g.banked >= g.quota || g.warnT > 0) {
    tx = (lv.arena.c0 + lv.arena.c1) / 2 * 16; ty = (lv.arena.r0 + lv.arena.r1) / 2 * 16; col = '#ff5c5c';
  } else if (g.carry >= g.cap) { tx = lv.tree.c * 16 + 8; ty = lv.tree.r * 16 + 12; col = '#ffe89a'; }
  else {
    let best = null, bd = 1e9;
    for (const gf of g.gifts) {
      const d = (gf.x - h.x) ** 2 + (gf.y - h.y) ** 2;
      if (d < bd) { bd = d; best = gf; }
    }
    if (!best) return;
    tx = best.x; ty = best.y; col = '#9fe8ff';
  }
  if (Math.hypot(tx - h.x, ty - h.y) < 60) return;
  const a = Math.atan2(ty - h.y, tx - h.x);
  const x = wx(h.x) + Math.cos(a) * 26, y = wy(h.y - 10) + Math.sin(a) * 20;
  cx.save();
  cx.translate(x, y); cx.rotate(a);
  cx.globalAlpha = 0.55 + 0.35 * Math.sin(g.t * 6);
  cx.fillStyle = col;
  cx.beginPath(); cx.moveTo(6, 0); cx.lineTo(-3, -4); cx.lineTo(-3, 4); cx.closePath(); cx.fill();
  cx.restore();
  cx.globalAlpha = 1;
}

/* ── HUD ─────────────────────────────────────────────────────── */
function hud(g, th) {
  box(0, 0, W, HUD, '#080e26');
  cx.fillStyle = th.hud || '#ffce6b'; cx.fillRect(0, HUD - 1, W, 1);

  /* ── строка 1: жизни, мешок, ёлка, счёт ── */
  for (let i = 0; i < 6; i++) heart(4 + i * 8, 3, i < g.hearts ? '#ff5c7c' : '#26305a');
  text('X' + Math.max(0, g.lives), 4, 13, '#e8f4ff', 1);

  /* мешок: ёмкость кремовым, что сверх ёмкости — красным (перегруз) */
  const over = Math.max(0, g.carry - g.cap);
  const full = over > 0 || g.carry >= g.cap;
  text('МЕШОК', 52, 3, over ? (Math.floor(g.t * 6) % 2 ? '#ff8a6b' : '#ffe89a')
    : (full ? '#ffe89a' : '#8fa8d8'), 1);
  const slots = Math.min(10, Math.max(g.cap, g.carry));
  for (let i = 0; i < slots; i++) {
    cx.fillStyle = i >= g.cap ? '#ff5c5c'
      : (i < g.carry ? (full ? '#ffe89a' : '#9fe8ff') : '#22305c');
    cx.fillRect(96 + i * 4, 4, 3, 5);
  }
  if (g.cap > 10) text('+' + (g.cap - 10), 98 + slots * 4, 3, '#8fa8d8', 1);

  text('ЁЛКА ' + g.banked + '/' + g.quota, 150, 3, '#ffe89a', 1);
  right(String(g.score).padStart(6, '0'), 4, 3, '#ffffff');

  /* ── строка 2: заряд метели, статус, глава ── */
  const ch = g.hero ? Math.round(g.hero.charge) : 0;
  text('МЕТЕЛЬ', 4, 14, ch >= 100 ? '#9fe8ff' : '#5c7caa', 1);
  box(42, 14, 30, 6, '#0e1636', '#3d5f9e');
  cx.fillStyle = ch >= 100 ? (Math.floor(g.t * 8) % 2 ? '#ffffff' : '#9fe8ff') : '#4f7fb0';
  cx.fillRect(43, 15, Math.round(28 * ch / 100), 4);

  let st = '';
  let col = '#8fa8d8';
  if (g.mittsT > 0) { st = 'ВАРЕЖКИ ' + Math.ceil(g.mittsT); col = '#ffd98a'; }
  else if (g.bootsT > 0) { st = 'ВАЛЕНКИ ' + Math.ceil(g.bootsT); col = '#c88a4b'; }
  else if (g.sneg) { st = 'СНЕГУРОЧКА ' + Math.ceil(g.sneg.t); col = '#7ff0ff'; }
  else if (g.combo > 1) { st = 'КОМБО X' + Math.min(5, 1 + Math.floor(g.combo / 4)); col = '#ff8ce8'; }
  else if (g.slowT > 0) { st = 'НОГИ ЛЬДОМ'; col = '#9fe8ff'; }
  const chip = 'ГЛ.' + (g.level + 1) + '/8 · ' + String(g.lv ? g.lv.name : '');
  /* статус лезет вправо только если не съедает плашку главы */
  if (st && 78 + tw(st, 1) + 8 < W - 4 - tw(chip, 1)) text(st, 78, 14, col, 1);
  right(chip, 4, 14, th.hud || '#ffce6b');

  /* ── полоса босса ── */
  if (g.boss && g.boss.alive) {
    const b = g.boss;
    const bw = W - 60;
    text(b.name, 30, H - 26, '#ffffff', 1, '#000000');
    box(30, H - 16, bw, 11, '#0e1636', b.def.color);
    const frac = Math.max(0, b.hp / b.maxHp);
    cx.fillStyle = frac > 0.5 ? b.def.color : frac > 0.22 ? '#ffd98a' : '#ff5c5c';
    cx.fillRect(31, H - 15, Math.round((bw - 2) * frac), 9);
    /* деления — сколько «ступеней» здоровья осталось */
    cx.fillStyle = 'rgba(4,6,26,.55)';
    for (let i = 1; i < 4; i++) cx.fillRect(31 + Math.round((bw - 2) * i / 4), H - 15, 1, 9);
  } else if (g.warnT > 0 && g.bossWarn) {
    const nm = '!! ' + g.bossWarn.name + ' !!';
    cx.globalAlpha = Math.min(1, g.warnT / 1.2);
    text(nm, (W - tw(nm, 2)) / 2, H / 2 - 10, '#ff5c5c', 2, '#300');
    cx.globalAlpha = 1;
  }

  /* ── сообщение: тёмная плашка, чтобы читалось на любом фоне ── */
  if (g.msg) {
    const a = Math.min(1, g.msg.t * 3);
    const w = tw(g.msg.text, 1) + 10;
    cx.globalAlpha = a * 0.85; box((W - w) / 2, HUD + 5, w, 12, '#050a20');
    cx.globalAlpha = a;
    text(g.msg.text, (W - tw(g.msg.text, 1)) / 2 + 2, HUD + 7, '#ffffff', 1);
    cx.globalAlpha = 1;
  }
}
function right(str, pad, y, col) { text(str, W - pad - tw(str, 1), y, col, 1); }
function heart(x, y, col) {
  cx.fillStyle = col;
  cx.fillRect(x + 1, y, 2, 1); cx.fillRect(x + 4, y, 2, 1);
  cx.fillRect(x, y + 1, 7, 2); cx.fillRect(x + 1, y + 3, 5, 1); cx.fillRect(x + 2, y + 4, 3, 1);
  cx.fillRect(x + 3, y + 5, 1, 1);
}

/* ── экраны ─────────────────────────────────────────────────── */
function titleScreen(g) {
  /* ночное небо с силуэтом деревни и снегопада */
  const grd = cx.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#070b22'); grd.addColorStop(0.55, '#152350'); grd.addColorStop(1, '#2b3f74');
  cx.fillStyle = grd; cx.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    const x = (i * 53) % W, y = (i * 31) % 110;
    cx.fillStyle = Math.floor(g.t * 2 + i) % 4 ? '#c8e8ff' : '#6f8cc0';
    cx.fillRect(x, y, 1, 1);
  }
  auroraT(g, '#5cffb0', 26); auroraT(g, '#4fd8ff', 40);
  /* ёлки и крыши silhouette */
  cx.fillStyle = '#0b1330';
  for (let x = 0; x < W; x += 18) {
    const h = 16 + ((x * 7) % 13);
    cx.beginPath(); cx.moveTo(x, 200); cx.lineTo(x + 8, 200 - h); cx.lineTo(x + 16, 200); cx.closePath(); cx.fill();
  }
  cx.fillStyle = '#081029'; cx.fillRect(0, 196, W, 44);
  cx.fillStyle = '#101a3c'; cx.fillRect(0, 196, W, 2);
  /* окна в избах */
  for (let i = 0; i < 9; i++) {
    const x = 12 + i * 34;
    cx.fillStyle = Math.floor(g.t * 1.5 + i) % 5 ? '#ffd98a' : '#8c6a2c';
    cx.fillRect(x, 206 + (i % 3) * 6, 4, 4);
  }
  loaderBars(190, '#ffce6b');

  /* Дед Мороз с мешком и волки внизу */
  SPR.moroz(34, 224, 0, g.t * 0.6, { carry: 6, sackAlways: true, t: g.t, ball: Math.floor(g.t * 2) % 4 === 0 });
  SPR.wolf(286, 226, 3, g.t * 1.2, { hurt: 0 });
  SPR.fox(250, 232, 3, g.t * 1.4, { hurt: 0, carry: 1 });
  SPR.snegurochka(58, 226, 0, g.t * 0.8, g.t);

  textC('СНЕЖКИ!', 24, '#eafcff', 5, '#1a4a8c');
  textC('БИТВА ЗА ПОДАРКИ', 60, '#ffce6b', 2, '#5c1f2c');
  textC('ДЕД МОРОЗ СОБИРАЕТ И ДАРИТ', 82, '#9fe8ff', 1);

  const items = ['НАЧАТЬ ПОХОД', 'ЗВУК: ' + (SND.isMuted() ? 'ВЫКЛ' : 'ВКЛ')];
  for (let i = 0; i < items.length; i++) {
    const sel = g.menu === i;
    const y = 104 + i * 15;
    if (sel && Math.floor(g.t * 4) % 2) text('>', (W - tw(items[i], 1)) / 2 - 10, y, '#ffce6b', 1);
    text(items[i], (W - tw(items[i], 1)) / 2, y, sel ? '#ffffff' : '#8fa8d8', 1);
  }
  textC('СТРЕЛКИ/WASD ИДТИ · ПРОБЕЛ ИЛИ ЛКМ — СНЕЖКИ', 140, '#c8e8ff', 1);
  textC('МЫШЬ — ПРИЦЕЛ · F — МЕТЕЛЬ · P — ПАУЗА · M — ЗВУК', 152, '#c8e8ff', 1);
  textC('ГАЕМПАД: СТИК — ХОДЬБА, СНЕЖКИ ЦЕЛЯТСЯ САМИ', 164, '#c8e8ff', 1);
  textC('РЕКОРД ' + String(g.best).padStart(6, '0'), 178, '#ffe89a', 1);
  if (Math.floor(g.t * 1.6) % 2) textC('НАЖМИТЕ ПРОБЕЛ', 190, '#ffffff', 1);
  textC('RETRO//ARCADE 2026', 232, '#5c7caa', 1);
}
function auroraT(g, col, y) {
  cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 0.13; cx.fillStyle = col;
  for (let x = 0; x < W; x += 6) cx.fillRect(x, y + Math.sin(x / 34 + g.t * 0.6) * 7, 6, 12);
  cx.restore(); cx.globalAlpha = 1;
}

function introCard(g) {
  dim(0.6);
  const cfg = g.lv.cfg, th = window.SN_LEVELS.THEMES[g.lv.theme];
  const slide = Math.min(1, g.introT * 4);
  const y = Math.round(H / 2 - 46 - (1 - slide) * 40);
  box(24, y, W - 48, 92, '#0a1030', th.hud);
  loaderBars(y + 2, th.hud);
  textC('ГЛАВА ' + (g.level + 1), y + 20, '#8fa8d8', 1);
  textC(cfg.name, y + 32, th.hud, 3, '#000018');
  wrapText(cfg.sub, 40, y + 58, '#c8e8ff', 1, W - 80);
  textC('СОБРАТЬ ' + cfg.quota + ' ПОДАРКОВ В ЁЛКУ', y + 74, '#ffe89a', 1);
  if (g.newKind) textC('НОВЫЙ ВРАГ: ' + g.newKind.name, y + 84, '#ff8ca0', 1);
  else textC('БОСС: ' + window.SN_LEVELS.BOSSES[g.level].name, y + 84, '#ff5c5c', 1);
  if (g.introT > 1.2 && Math.floor(g.t * 3) % 2) textC('ПРОБЕЛ — ПОШЛИ', 232, '#ffffff', 1);
}

function clearCard(g) {
  dim(0.55);
  const th = window.SN_LEVELS.THEMES[g.lv.theme];
  const y = Math.round(H / 2 - 40);
  box(32, y, W - 64, 80, '#0a1030', th.hud);
  textC('ГЛАВА ПРОЙДЕНА!', y + 12, '#ffffff', 2, '#1a4a8c');
  textC(g.lv.name, y + 32, th.hud, 1);
  textC('ПОДАРКОВ В ЁЛКЕ: ' + g.banked, y + 44, '#ffe89a', 1);
  textC('БОНУС +' + g.clearBonus, y + 56, '#7dffb0', 1);
  textC('СЛЕДУЮЩАЯ: ' + (g.level < 7 ? window.SN_LEVELS.LEVELS[g.level + 1].name : 'ФИНАЛ'), y + 66, '#9fe8ff', 1);
}

function overCard(g) {
  dim(0.7);
  const y = Math.round(H / 2 - 40);
  box(40, y, W - 80, 82, '#0a1030', '#ff5c5c');
  textC('ДЕД МОРОЗ УСТАЛ', y + 12, '#ff5c5c', 2, '#300');
  textC('СОБРАНО ПОДАРКОВ: ' + g.totalGifts, y + 34, '#ffe89a', 1);
  textC('ГЛАВ ПРОЙДЕНО: ' + g.level + '/8', y + 44, '#9fe8ff', 1);
  textC('СЧЁТ ' + g.score + ' · РЕКОРД ' + g.best, y + 56, '#ffffff', 1);
  if (Math.floor(g.t * 2) % 2) textC('ПРОБЕЛ — В МЕНЮ', y + 68, '#c8e8ff', 1);
}

function pauseCard(g) {
  dim(0.6);
  const y = Math.round(H / 2 - 22);
  box(60, y, W - 120, 44, '#0a1030', '#9fe8ff');
  textC('ПАУЗА', y + 10, '#ffffff', 2, '#1a4a8c');
  textC('P ИЛИ II — ПРОДОЛЖИТЬ', y + 28, '#9fe8ff', 1);
}

function dim(a) { cx.fillStyle = 'rgba(4,6,20,' + a + ')'; cx.fillRect(0, 0, W, H); }

function wrapText(str, x, y, col, scale, maxw) {
  const words = String(str).split(' ');
  let line = '', yy = y;
  const limit = maxw / (6 * scale);
  for (const wd of words) {
    if ((line + ' ' + wd).trim().length > limit) { text(line.trim(), x, yy, col, scale); line = wd; yy += 9 * scale; }
    else line += ' ' + wd;
  }
  text(line.trim(), x, yy, col, scale);
}

/* ── ФИНАЛЬНАЯ ЗАСТАВКА: Дед Мороз дарит подарки детям ───────── */
const KID_COL = [['#ff5c7c', '#ffd98a'], ['#4fd8ff', '#e8f4ff'], ['#7dffb0', '#ff8ca0'],
  ['#ffdc3c', '#c58fff'], ['#ff8ce8', '#9fe8ff'], ['#9fe8ff', '#ffdc3c']];

function finaleTick(g, dt) {
  g.parts = g.parts || [];
  const t = g.finaleT;
  /* салют после пятой секунды */
  if (t > 4.5 && Math.random() < dt * 3.4) {
    const x = 30 + Math.random() * (W - 60), y = 24 + Math.random() * 70;
    const col = ['#ffd98a', '#ff8ca0', '#9fe8ff', '#7dffb0', '#ff8ce8'][Math.floor(Math.random() * 5)];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.283;
      g.parts.push({ x, y, vx: Math.cos(a) * (30 + Math.random() * 50), vy: Math.sin(a) * (30 + Math.random() * 50) - 10,
        life: 0.9 + Math.random() * 0.6, t: 0, c: col, s: 1 });
    }
    if (Math.random() < 0.4) SND.sfx('firework');
  }
  for (let i = g.parts.length - 1; i >= 0; i--) {
    const p = g.parts[i];
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 26 * dt; p.vx *= 0.99;
    if (p.t > p.life) g.parts.splice(i, 1);
  }
}

function finale(g) {
  const t = g.finaleT;
  /* небо */
  const grd = cx.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#050a20'); grd.addColorStop(0.5, '#132454'); grd.addColorStop(1, '#3a5488');
  cx.fillStyle = grd; cx.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) {
    const x = (i * 71) % W, y = (i * 37) % 120;
    cx.fillStyle = Math.floor(t * 3 + i) % 5 ? '#c8e8ff' : '#6f8cc0';
    cx.fillRect(x, y, 1, 1);
  }
  auroraT(g, '#5cffb0', 20); auroraT(g, '#ff8ce8', 46); auroraT(g, '#4fd8ff', 66);

  /* дальняя деревня */
  for (let i = 0; i < 5; i++) {
    const x = 6 + i * 62, hh = 22 + (i % 3) * 8;
    cx.fillStyle = '#0b1330'; cx.fillRect(x, 150 - hh, 40, hh);
    cx.fillStyle = '#16224a'; cx.fillRect(x - 2, 150 - hh - 6, 44, 7);
    if (t > 2 + i * 0.4) { cx.fillStyle = '#ffd98a'; cx.fillRect(x + 10, 150 - hh + 8, 6, 6); cx.fillRect(x + 24, 150 - hh + 14, 6, 6); }
  }
  /* сугробы */
  cx.fillStyle = '#8fa8d8'; cx.fillRect(0, 148, W, 8);
  cx.fillStyle = '#c8e0ff'; cx.fillRect(0, 150, W, 90);
  cx.fillStyle = '#eaf4ff';
  for (let x = 0; x < W; x += 24) { cx.beginPath(); cx.arc(x + 12, 168, 14, Math.PI, 0); cx.fill(); }
  cx.fillStyle = '#d6e8ff'; cx.fillRect(0, 168, W, H - 168);
  for (let i = 0; i < 60; i++) {
    const x = (i * 53 + Math.floor(t * 20) * (i % 3 ? 1 : -1)) % W;
    cx.fillStyle = '#ffffff'; cx.fillRect((x + W) % W, (i * 29 + t * 26) % H, 1, 1);
  }

  /* большая ёлка и Дед Мороз с мешком */
  cx.save(); cx.translate(44, 198); cx.scale(2.0, 2.0);
  SPR.tree(0, 0, t, true, true);
  cx.restore();
  cx.save(); cx.translate(100, 198); cx.scale(2.1, 2.1);
  SPR.moroz(0, 0, 1, t * 0.5, { carry: 9, sackAlways: true, t: g.finaleT });
  cx.restore();

  /* дети выбегают и выстраиваются в ряд */
  const n = 6;
  for (let i = 0; i < n; i++) {
    const appear = 1.2 + i * 0.35;
    if (t < appear) continue;
    const from = 24;
    const targetX = 152 + i * 26;
    const ease = Math.min(1, (t - appear) * 1.6);
    const x = from === 0 ? targetX : Math.round(targetX - (1 - ease) * (targetX - 150));
    const joy = t > 5 + i * 1.25;
    kids(x, 202, i, t, joy);
    /* подарок летит от мешка к ребёнку по дуге */
    const tf = 5 + i * 1.25;
    if (t > tf && t < tf + 1.05) {
      const k = (t - tf) / 1.05;
      const gx = 116 + (x - 116) * k, gy = 184 + (198 - 184) * k - Math.sin(k * Math.PI) * 44;
      cx.save(); cx.translate(gx, gy); cx.scale(1.4, 1.4); cx.translate(-gx, -gy);
      SPR.gift(gx, gy, 'big', t);
      cx.restore();
      cx.globalAlpha = 0.5; cx.fillStyle = '#ffe89a';
      cx.fillRect(gx - 1, gy - 8, 3, 2); cx.globalAlpha = 1;
    } else if (t >= tf + 1.05) {
      /* подарком обзавелся — стоит у ног, ребёнок над ним подпрыгивает */
      SPR.gift(x + 10, 201, 'gift', t);
    }
  }

  /* салют и тексты поверх */
  for (const p of g.parts) {
    cx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    cx.fillStyle = p.c; cx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
  }
  cx.globalAlpha = 1;

  if (t > 2) textC('ВОСЕМЬ ГЛАВ, ' + g.totalGifts + ' ПОДАРКОВ', 34, '#c8e8ff', 1, '#04061a');
  if (t > 4.4) textC('И ВСЕ — ДОБРАЛИСЬ ДО ДЕТЕЙ', 46, '#9fe8ff', 1, '#04061a');
  if (t > 12) {
    const sc = Math.min(4, 1 + (t - 12) * 2);
    textC('С НОВЫМ', 60, '#ffffff', sc, '#1a4a8c');
    textC('ГОДОМ!', 60 + sc * 8 + 4, '#ffce6b', sc, '#5c1f2c');
  }
  if (t > 15) {
    box(34, 216, W - 68, 22, 'rgba(5,10,32,.92)', '#ffce6b');
    textC('СЧЁТ ' + g.score + ' · РЕКОРД ' + Math.max(g.best, g.score), 219, '#ffffff', 1);
    textC('КОМБО X' + Math.max(1, 1 + Math.floor(g.bestCombo / 4)) + ' · ПОДАРКОВ ' + g.totalGifts, 230, '#ff8ce8', 1);
  }
  if (t > 17 && Math.floor(t * 2) % 2) textC('ПРОБЕЛ — В МЕНЮ', 206, '#eafcff', 1);
}

function kids(x, y, i, t, joy) {
  const c1 = KID_COL[i % KID_COL.length][0], c2 = KID_COL[i % KID_COL.length][1];
  const hop = joy ? Math.abs(Math.sin(t * 6 + i)) * 4 : 0;
  const yy = y - hop;
  cx.fillStyle = 'rgba(0,0,0,.25)';
  cx.beginPath(); cx.ellipse(x, y + 1, 6, 2, 0, 0, 6.283); cx.fill();
  /* шубка, шапка, лицо */
  cx.fillStyle = c1; cx.fillRect(x - 4, yy - 12, 8, 9);
  cx.fillStyle = c2; cx.fillRect(x - 4, yy - 12, 8, 2); cx.fillRect(x - 4, yy - 4, 8, 1);
  cx.fillStyle = '#f6d4b4'; cx.fillRect(x - 3, yy - 17, 6, 5);
  cx.fillStyle = c1; cx.fillRect(x - 4, yy - 20, 8, 4);
  cx.fillStyle = c2; cx.fillRect(x - 4, yy - 17, 8, 1);
  cx.fillStyle = '#ffffff'; cx.fillRect(x, yy - 23, 2, 3);
  cx.fillStyle = '#1a1a2c'; cx.fillRect(x - 2, yy - 15, 1, 1); cx.fillRect(x + 1, yy - 15, 1, 1);
  cx.fillStyle = '#e88'; if (joy) cx.fillRect(x - 1, yy - 13, 3, 1);
  /* ноги и руки */
  cx.fillStyle = '#2a2a4a'; cx.fillRect(x - 3, yy - 3, 2, 3); cx.fillRect(x + 1, yy - 3, 2, 3);
  if (joy) { cx.fillStyle = c1; cx.fillRect(x - 6, yy - 16, 2, 4); cx.fillRect(x + 4, yy - 16, 2, 4); }
  else { cx.fillStyle = c1; cx.fillRect(x - 5, yy - 11, 1, 5); cx.fillRect(x + 4, yy - 11, 1, 5); }
}

/* ── общий кадр ──────────────────────────────────────────────── */
let game_ref = null;
function frame(g, ctx, w, h, hudH) {
  game_ref = g; cx = ctx; W = w; H = h; HUD = hudH;
  const th = g.lv ? window.SN_LEVELS.THEMES[g.lv.theme] : window.SN_LEVELS.THEMES.village;
  cx.imageSmoothingEnabled = false;

  if (g.state === 'title') { titleScreen(g); return; }
  if (g.state === 'finale') { finale(g); return; }

  cx.fillStyle = '#04061a'; cx.fillRect(0, 0, W, H);
  world(g);
  if (g.flash > 0) { cx.globalAlpha = Math.min(0.8, g.flash); cx.fillStyle = '#eafcff'; cx.fillRect(0, HUD, W, H - HUD); cx.globalAlpha = 1; }
  hudDraw(g, th);

  if (g.state === 'intro') introCard(g);
  else if (g.state === 'clear') clearCard(g);
  else if (g.state === 'over') overCard(g);
  if (g.paused && g.state === 'play') pauseCard(g);
}
function hudDraw(g, th) { hud(g, th); }

/* снег на весь экран поверх игры (в том числе в меню) */
window.SN_DRAW = { bake, frame, finaleTick, text, tw };
})();
