/* ═══════════════════════════════════════════════════════════════
    «СНЕЖКИ! БИТВА ЗА ПОДАРКИ» — движок.

    Вид сверху: Дед Мороз бегает по большой карте, собирает подарки,
    носит их к ёлке-сборщику и отстреливается снежками от волков,
    лис и злых троллей. Восемь глав, в конце каждой — босс. Иногда
    прибегает Снегурочка и прикрывает сверху. После восьмого босса —
    финальная заставка: Дед Мороз раздаёт подарки детям.

    Управление: стрелки/WASD — восемь направлений, Пробел/ЛКМ — снежки,
    F/Shift — «Метель» (когда заряжена), P/Esc — пауза, M — звук.
    Геймпад: стик/D-pad — ходьба, A — огонь, B/X — метель, Start — пауза;
    снежки сами целятся в ближнего врага, правый стик — ручной прицел.
    Телефон: единый геймпад каталога (web/js/touchpad.js).
    ═══════════════════════════════════════════════════════════════ */
'use strict';

const LV = window.SN_LEVELS;
const SPR = window.SPR, SND = window.SND, BOSSAI = window.BOSSAI;
const TILE = LV.TILE;

const W = 320, H = 240, HUD = 26;          // поле боя 320×214
const FIRE_CD = 0.21, FIRE_CD_FAST = 0.115;
const SHOT_SPD = 205, SHOT_LIFE = 1.05;
const HERO_SPD = 98, HERO_R = 6;
const START_HEARTS = 4, START_LIVES = 3;
const CAP_BASE = 6, CHARGE_MAX = 100;
const INVULN = 1.6, SNEG_LIFE = 14;

const cv = document.getElementById('c');
const cx = cv.getContext('2d');
cv.width = W; cv.height = H;
cx.imageSmoothingEnabled = false;
SPR.bind(cx);

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

/* ── состояние ───────────────────────────────────────────────── */
const game = {
  state: 'title',          // title | intro | play | clear | over | finale
  paused: false, frozen: false, menu: 0,
  level: 0, score: 0, best: 0, lives: START_LIVES, hearts: START_HEARTS,
  carry: 0, cap: CAP_BASE, banked: 0, quota: 0,
  hero: null, lv: null, terrain: null,
  enemies: [], shots: [], eshots: [], gifts: [], pickups: [], parts: [], rings: [],
  sneg: null, snegMeter: 0, boss: null,
  camX: 0, camY: 0, shake: 0, t: 0, dt: 0,
  spawnT: 0, packT: 0, warnT: 0, clearT: 0, introT: 0, finaleT: 0,
  giftT: 0, overT: 0, blizzardT: 0, slowT: 0, mittsT: 0, bootsT: 0,
  msg: null, flash: 0, clearBonus: 0, bossWarn: null, bossPending: null, newKind: null,
  combo: 0, comboT: 0, kills: 0, totalGifts: 0, bestCombo: 0,
  track: '',
};

try { game.best = +localStorage.getItem('snezhki-best') || 0; } catch (e) { game.best = 0; }

/* ── ввод: клавиатура, мышь, геймпад, сенсорный пульт каталога ── */
const keys = {};
const mouse = { active: false, x: W / 2, y: H / 2, down: false };
const IS_TOUCH = (() => {
  const q = /[?&]touch=(1|0)/.exec(location.search);
  if (q) return q[1] === '1';
  return (window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints || 0) > 0;
})();

let gp = { up: false, down: false, left: false, right: false, fire: false, special: false, start: false,
  ax: 0, ay: 0, aimx: 0, aimy: 0, prev: {} };
const GP_DEAD = 0.3;

function pollGamepad() {
  if (!document.hasFocus()) { clearPad(); return; }
  const pads = (navigator.getGamepads && navigator.getGamepads()) || [];
  let pad = null;
  for (const p of pads) if (p && p.connected) { pad = p; break; }
  if (!pad) { clearPad(); return; }
  const b = (i) => pad.buttons.length > i && pad.buttons[i].pressed;
  const ax = pad.axes || [], a0 = ax[0] || 0, a1 = ax[1] || 0, a2 = ax[2] || 0, a3 = ax[3] || 0;
  const cur = {
    left: a0 < -GP_DEAD || b(14), right: a0 > GP_DEAD || b(15),
    up: a1 < -GP_DEAD || b(12), down: a1 > GP_DEAD || b(13),
    fire: b(0) || b(2) || b(7), special: b(1) || b(3) || b(6), start: b(9),
    ax: Math.abs(a0) > GP_DEAD ? a0 : 0, ay: Math.abs(a1) > GP_DEAD ? a1 : 0,
    aimx: Math.abs(a2) > GP_DEAD ? a2 : 0, aimy: Math.abs(a3) > GP_DEAD ? a3 : 0,
  };
  /* геймпад проснулся — прицел от мыши больше не хозяин: иначе снежки
     летели бы туда, где лежит курсор-стрелка, который стиком не покрутить */
  if (cur.left || cur.right || cur.up || cur.down || cur.fire || cur.special ||
      cur.ax || cur.ay || cur.aimx || cur.aimy) mouse.active = false;
  if (cur.start && !gp.prev.start) onConfirm();
  if (cur.special && !gp.prev.special) useBlizzard();
  gp = { ...cur, prev: cur };
}
function clearPad() {
  gp = { up: false, down: false, left: false, right: false, fire: false, special: false, start: false,
    ax: 0, ay: 0, aimx: 0, aimy: 0, prev: {} };
}

function input() {
  const held = (list) => list.some((c) => keys[c]);
  let mx = (held(['KeyD', 'ArrowRight']) || gp.right ? 1 : 0) - (held(['KeyA', 'ArrowLeft']) || gp.left ? 1 : 0);
  let my = (held(['KeyS', 'ArrowDown']) || gp.down ? 1 : 0) - (held(['KeyW', 'ArrowUp']) || gp.up ? 1 : 0);
  if (gp.ax || gp.ay) { mx = gp.ax; my = gp.ay; }
  return {
    mx, my,
    fire: held(['Space', 'KeyJ', 'KeyK']) || mouse.down || gp.fire,
    aim: mx || my || gp.aimx || gp.aimy,
  };
}

function releaseKeys() { for (const k in keys) keys[k] = false; mouse.down = false; clearPad(); }

addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyF' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') useBlizzard();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'Enter' || e.code === 'Space') onConfirm();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', releaseKeys);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  releaseKeys();
  if (game.state === 'play' && !game.paused) togglePause();
});
/* Жест пользователя будит WebAudio: синтетический keydown с сенсорного
   пульта каталога жестом не считается, поэтому слушаем pointerdown. */
document.addEventListener('pointerdown', () => { unlockAudio(); }, { passive: true });
cv.addEventListener('pointerdown', (e) => {
  unlockAudio();
  /* мышь — это ещё и прицел: клик стреляет в сторону курсора.
     Палец по картинке не стреляет: на телефоне играет единый пульт каталога. */
  if (e.pointerType === 'mouse' && !IS_TOUCH) { mouse.down = true; mouse.active = true; updateMouse(e); }
  onConfirm();
});
addEventListener('pointerup', () => { mouse.down = false; });
addEventListener('mousemove', (e) => { mouse.active = true; updateMouse(e); });
function updateMouse(e) {
  const r = cv.getBoundingClientRect();
  mouse.x = clamp((e.clientX - r.left) / r.width * W, 0, W);
  mouse.y = clamp((e.clientY - r.top) / r.height * H, 0, H);
}

function unlockAudio() {
  SND.init();
  if (game.state === 'title' && game.track !== 'title') setTrack('title');
}
function setTrack(name, opts) {
  if (game.track === name) return;
  game.track = name;
  SND.play(name, opts);
}
function toggleMute() {
  SND.setMuted(!SND.isMuted());
  game.msg = { text: SND.isMuted() ? 'ЗВУК ВЫКЛ (M)' : 'ЗВУК ВКЛ', t: 1.4 };
}
function togglePause() {
  if (game.state !== 'play') return;
  game.paused = !game.paused;
  SND.sfx('pause');
  SND.setMuted(game.paused);
}
function onConfirm() {
  if (game.state === 'title') {
    if (game.menu === 1) { SND.setMuted(!SND.isMuted()); SND.sfx('select'); return; }
    startRun();
  } else if (game.state === 'intro') { game.introT = 999; }
  else if (game.state === 'over') { game.state = 'title'; game.menu = 0; setTrack('title'); }
  else if (game.state === 'finale' && game.finaleT > 6) { backToTitle(); }
}

/* ── рельеф ──────────────────────────────────────────────────── */
function tileAtPx(x, y) {
  const lv = game.lv;
  if (!lv) return '#';
  const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  if (r < 0 || c < 0 || r >= lv.rows || c >= lv.cols) return '#';
  return lv.grid[r][c];
}
function blocked(x, y) { return !!LV.SOLID[tileAtPx(x, y)]; }
function blockedShot(x, y) {
  const ch = tileAtPx(x, y);
  return !!LV.BULLET_STOP[ch];
}
/* круг vs тайлы:Resolve по осям, «застрева» не даёт */
function moveBody(o, vx, vy, r) {
  if (vx) {
    const nx = o.x + vx;
    if (!blocked(nx + Math.sign(vx) * r, o.y - r * 0.6) && !blocked(nx + Math.sign(vx) * r, o.y + r * 0.6) &&
        !blocked(nx + Math.sign(vx) * r, o.y)) o.x = nx;
  }
  if (vy) {
    const ny = o.y + vy;
    if (!blocked(o.x - r * 0.6, ny + Math.sign(vy) * r) && !blocked(o.x + r * 0.6, ny + Math.sign(vy) * r) &&
        !blocked(o.x, ny + Math.sign(vy) * r)) o.y = ny;
  }
  const lv = game.lv;
  if (lv) { o.x = clamp(o.x, TILE + r, lv.px - TILE - r); o.y = clamp(o.y, TILE + r, lv.py - TILE - r); }
}

/* ── частицы и эффекты ───────────────────────────────────────── */
function burst(x, y, n, color, spd) {
  spd = spd || 70;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283;
    game.parts.push({ x, y, vx: Math.cos(a) * rnd(spd * 0.2, spd), vy: Math.sin(a) * rnd(spd * 0.2, spd) * 0.7,
      life: rnd(0.25, 0.7), t: 0, c: color, s: Math.random() < 0.4 ? 2 : 1 });
  }
  if (game.parts.length > 320) game.parts.splice(0, game.parts.length - 320);
}
function ring(x, y, r, color) { game.rings.push({ x, y, r0: r * 0.2, r: r, t: 0, life: 0.45, c: color }); }
function shake(n) { game.shake = Math.min(11, game.shake + n); }
function msg(text, t) { game.msg = { text, t: t || 1.8 }; }

/* ── запуск забега и главы ───────────────────────────────────── */
function startRun() {
  game.score = 0; game.lives = START_LIVES; game.hearts = START_HEARTS;
  game.kills = 0; game.totalGifts = 0; game.bestCombo = 0;
  game.mittsT = 0; game.bootsT = 0; game.slowT = 0;
  SND.sfx('start');
  loadLevel(0);
}

function loadLevel(li) {
  const lv = LV.genLevel(li);
  game.level = li; game.lv = lv; game.quota = lv.cfg.quota; game.banked = 0;
  game.carry = 0; game.cap = CAP_BASE; game.combo = 0; game.comboT = 0;
  game.enemies.length = 0; game.shots.length = 0; game.eshots.length = 0;
  game.pickups.length = 0; game.parts.length = 0; game.rings.length = 0;
  game.boss = null; game.sneg = null; game.snegMeter = 0;
  game.spawnT = 2.2; game.packT = lv.cfg.pack ? lv.cfg.pack * 0.7 : 0;
  game.warnT = 0; game.blizzardT = 0; game.slowT = 0; game.giftT = 0; game.overT = 0;
  game.mittsT = 0; game.bootsT = 0; game.bossWarn = null; game.bossPending = null;
  game.newKind = newKindOf(li);

  game.gifts = lv.gifts.map((g, i) => ({
    id: i, x: g.c * TILE + 8, y: g.r * TILE + 14, kind: g.kind, frozen: g.kind === 'frozen' ? 2 : 0,
  }));
  game.pickups = lv.pickups.map((p) => ({ x: p.c * TILE + 8, y: p.r * TILE + 14, kind: p.kind }));
  game.hero = {
    x: lv.start.c * TILE + 8, y: lv.start.r * TILE + 14,
    vx: 0, vy: 0, face: 0, anim: 0, cool: 0, hurtT: 0, invT: 1,
    throwT: 0, charge: 0, stepT: 0,
  };
  game.terrain = window.SN_DRAW.bake(lv);
  centerCam(true);

  SND.stop(); game.track = '';
  game.state = 'intro'; game.introT = 0;
  setTrack('title');
}

/* какая новость главы: «появился новый враг» */
function newKindOf(li) {
  if (li === 0) return LV.KINDS.wolf;
  const prev = LV.LEVELS[li - 1].kinds;
  const k = LV.LEVELS[li].kinds.find((x) => prev.indexOf(x) < 0);
  return k ? LV.KINDS[k] : null;
}

function startPlayTrack() {
  const cfg = game.lv.cfg;
  const name = game.boss ? 'boss' : cfg.track;
  SND.play(name, { bpm: game.boss ? 168 : cfg.bpm });
  game.track = name;
}

/* ── камера ──────────────────────────────────────────────────── */
function centerCam(snap) {
  const lv = game.lv; if (!lv) return;
  const fx = W, fy = H - HUD;
  const tx = clamp(game.hero.x - fx / 2, 0, Math.max(0, lv.px - fx));
  const ty = clamp(game.hero.y - fy / 2, 0, Math.max(0, lv.py - fy));
  if (snap) { game.camX = tx; game.camY = ty; }
  else { game.camX += (tx - game.camX) * 0.16; game.camY += (ty - game.camY) * 0.16; }
}

/* ── враги ───────────────────────────────────────────────────── */
function spawnEnemy(kind, x, y, silent) {
  const K = LV.KINDS[kind]; if (!K) return null;
  const e = { kind, x, y, vx: 0, vy: 0, hp: K.hp, face: 0, anim: Math.random() * 4, hurtT: 0,
    t: Math.random() * 6, state: 'walk', timer: rnd(0.6, 1.6), frozenT: 0, carry: 0, alpha: 1,
    dmg: K.dmg, seed: Math.random() * 6.283, detourT: 0, detour: 1 };
  game.enemies.push(e);
  if (!silent) burst(x, y - 6, 6, '#c8e8ff', 60);
  return e;
}

function pickSpawnCell() {
  /* нора подальше от Деда; если все близко — любая проходima клетка у края обзора */
  const lv = game.lv, h = game.hero;
  const dens = lv.dens.filter((d) => dist(d.c * TILE, d.r * TILE, h.x, h.y) > 110);
  const pool = dens.length ? dens : lv.dens;
  const d = pool[Math.floor(Math.random() * pool.length)];
  return { x: d.c * TILE + 8, y: d.r * TILE + 14 };
}

function chooseKind() {
  const kinds = game.lv.cfg.kinds;
  /* чем дальше в главе, тем чаще злые тролли */
  const w = kinds.map((k, i) => 1 + i * (game.boss ? 0.5 : 0.25) + game.level * 0.05);
  let s = 0; for (const x of w) s += x;
  let r = Math.random() * s;
  for (let i = 0; i < kinds.length; i++) { r -= w[i]; if (r <= 0) return kinds[i]; }
  return kinds[0];
}

function updateEnemy(e, dt) {
  const K = LV.KINDS[e.kind], h = game.hero;
  e.t += dt; e.anim += dt * (1 + (e.vx ? 0.4 : 0));
  if (e.hurtT > 0) e.hurtT -= dt;
  if (e.frozenT > 0) { e.frozenT -= dt; return; }

  const d = dist(e.x, e.y, h.x, h.y);
  const spd = K.spd * (1 + game.level * 0.015);
  e.timer -= dt;

  switch (e.kind) {
    case 'wolf':
      if (e.state === 'walk') {
        chase(e, h.x, h.y, spd * 0.72, dt);
        if (d < 104 && e.timer <= 0) { e.state = 'creep'; e.timer = 0.42; }
      } else if (e.state === 'creep') {
        chase(e, h.x, h.y, spd * 0.12, dt);
        if (e.timer <= 0) {
          e.state = 'lunge'; e.timer = 0.38;
          const a = Math.atan2(h.y - e.y, h.x - e.x);
          e.lx = Math.cos(a) * spd * 3.1; e.ly = Math.sin(a) * spd * 3.1;
          SND.sfx('yip');
        }
      } else {
        moveBody(e, e.lx * dt, e.ly * dt, K.r * 0.6);
        if (e.timer <= 0) { e.state = 'walk'; e.timer = rnd(0.9, 1.8); }
      }
      break;
    case 'pup':
      chase(e, h.x, h.y, spd * (0.9 + Math.sin(e.t * 5) * 0.15), dt);
      break;
    case 'fox': case 'vixen': case 'decoy': {
      if (e.kind === 'decoy') {
        e.alpha = 0.5 + 0.3 * Math.sin(e.t * 7);
        const a = e.seed + e.t * 1.4;
        chase(e, h.x + Math.cos(a) * 60, h.y + Math.sin(a) * 60, spd * 0.8, dt);
        break;
      }
      if (e.carry > 0) {
        /* несёт украденное к норы */
        const dn = game.lv.dens[0];
        chase(e, dn.c * TILE, dn.r * TILE, spd * 1.05, dt);
        if (dist(e.x, e.y, dn.c * TILE, dn.r * TILE) < 22) {
          e.carry = 0; burst(e.x, e.y, 8, '#ff8ca0'); msg('ЛИСА УНЕСЛА ПОДАРОК!', 1.6); SND.sfx('steal');
        }
      } else {
        const g = nearestGift(e.x, e.y);
        if (g && dist(g.x, g.y, e.x, e.y) < 150 && !h.carry) chase(e, g.x, g.y, spd, dt);
        else if (h.carry > 0) chase(e, h.x, h.y, spd * 1.08, dt);   // чует полный мешок
        else chase(e, h.x, h.y, spd * 0.8, dt);
        if (e.kind === 'vixen') {
          e.alpha = e.timer % 2 < 0.35 ? 0.3 : 1;
          if (e.timer <= -2) { e.timer = 0; burst(e.x, e.y - 8, 6, '#ffe0f0'); }
        }
      }
      break;
    }
    case 'troll': case 'frost': case 'shaman': {
      const want = e.kind === 'shaman' ? 92 : 74;
      if (d > want + 22) chase(e, h.x, h.y, spd, dt);
      else if (d < want - 22) chase(e, h.x, h.y, -spd * 0.8, dt);
      else chase(e, h.x, h.y, 0, dt);
      if (e.timer <= 0) {
        e.timer = e.kind === 'shaman' ? 2.0 : 2.6 - game.level * 0.06;
        e.throwT = 1;
        const a = Math.atan2(h.y - e.y, h.x - e.x);
        const n = e.kind === 'frost' ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const aa = a + (i - (n - 1) / 2) * 0.28;
          eshoot(e.x, e.y - 16, Math.cos(aa) * 128, Math.sin(aa) * 128, K.shoot);
        }
        SND.sfx(e.kind === 'shaman' ? 'shoot' : 'grunt');
        if (K.heals) for (const o of game.enemies) {
          if (o !== e && o.hp > 0 && dist(o.x, o.y, e.x, e.y) < 70) { o.hp = Math.min(LV.KINDS[o.kind].hp, o.hp + 1); burst(o.x, o.y - 10, 3, '#7dffb0', 40); }
        }
      }
      if (e.throwT > 0) e.throwT -= dt * 3;
      break;
    }
  }

  /* касание Деда */
  if (e.kind !== 'decoy' && K.dmg > 0 && d < K.r + HERO_R) hitHero(e);
  else if (e.kind === 'decoy' && d < K.r + HERO_R) { /* обманка просто кружит */ }
}

function chase(e, tx, ty, spd, dt) {
  let a = Math.atan2(ty - e.y, tx - e.x);
  if (e.detourT > 0) { e.detourT -= dt; a += e.detour * 1.25; }   // идём в обход
  const vx = Math.cos(a) * spd, vy = Math.sin(a) * spd;
  const ox = e.x, oy = e.y;
  moveBody(e, vx * dt, vy * dt, LV.KINDS[e.kind].r * 0.6);
  e.vx = vx; e.vy = vy;
  e.face = faceOf(Math.cos(a), Math.sin(a), e.face);
  /* упёрся в стену/забор: сворачиваем в обход, каждый раз в другую
     сторону — иначе враг вечно стоит столбом у препятствия */
  if (e.detourT <= 0 && Math.hypot(e.x - ox, e.y - oy) < Math.abs(spd) * dt * 0.35) {
    e.detourT = 0.85;
    e.detour = e.detour > 0 ? -1 : 1;
  }
}

function faceOf(dx, dy, prev) {
  if (!dx && !dy) return prev;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy > 0 ? 0 : 2;
}

function nearestGift(x, y) {
  let best = null, bd = 1e9;
  for (const g of game.gifts) {
    const d = (g.x - x) ** 2 + (g.y - y) ** 2;
    if (d < bd) { bd = d; best = g; }
  }
  return best;
}

function eshoot(x, y, vx, vy, kind) {
  game.eshots.push({ x, y, vx, vy, kind: kind || 'shard', t: 0, life: 4 });
}

/* ── Дед Мороз ───────────────────────────────────────────────── */
/* ── автоприцел (геймпад): ближний враг или босс, до которого долетит
   снежок и к которому не стоит стена. Возвращает [ax, ay] или null. ── */
const AIM_RANGE = 150;
function autoAim(h) {
  const sx = h.x, sy = h.y - 10;
  let best = null, bd = AIM_RANGE * AIM_RANGE;
  const look = (tx, ty) => {
    const dx = tx - sx, dy = ty - sy, d2 = dx * dx + dy * dy;
    if (d2 < 1 || d2 > bd) return;
    /* снежок всё равно разобьётся о стену — такую цель пропускаем */
    const d = Math.sqrt(d2), st = Math.max(1, Math.ceil(d / 12));
    for (let i = 1; i <= st; i++) {
      if (blockedShot(sx + dx * i / st, sy + dy * i / st)) return;
    }
    bd = d2; best = [dx / d, dy / d];
  };
  for (const e of game.enemies) look(e.x, e.y - 6);
  if (game.boss && game.boss.alive) {
    const b = game.boss;
    look(b.x, b.y - (b.def.h || 30) * 0.45);
  }
  return best;
}

function updateHero(dt) {
  const h = game.hero, inp = input();
  const lv = game.lv;
  let mx = inp.mx, my = inp.my;
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  const onIce = tileAtPx(h.x, h.y) === 'i';
  let spd = HERO_SPD * (game.slowT > 0 ? 0.55 : 1) * (game.bootsT > 0 ? 1.28 : 1);
  const tvx = mx * spd, tvy = my * spd;
  const grip = onIce ? 3.2 : 24;
  h.vx += (tvx - h.vx) * Math.min(1, grip * dt);
  h.vy += (tvy - h.vy) * Math.min(1, grip * dt);
  if (lv.cfg.wind) {
    const w = Math.sin(game.t * 0.7) * 0.6 + 0.4;
    h.vx += lv.cfg.wind * w * dt; h.vy += lv.cfg.wind * w * 0.35 * dt;
  }
  moveBody(h, h.vx * dt, h.vy * dt, HERO_R);
  if (m > 0.1) { h.face = faceOf(mx, my, h.face); h.anim += dt * (1 + Math.abs(h.vx) / 90); }
  h.stepT += dt * Math.abs(h.vx + h.vy) * 0.02;
  if (h.stepT > 1) { h.stepT = 0; burst(h.x, h.y, 1, '#e8f4ff', 14); }

  if (h.cool > 0) h.cool -= dt;
  if (h.hurtT > 0) h.hurtT -= dt;
  if (h.invT > 0) h.invT -= dt;
  if (h.throwT > 0) h.throwT -= dt * 5;
  if (game.comboT > 0) { game.comboT -= dt; if (game.comboT <= 0) game.combo = 0; }
  if (game.slowT > 0) game.slowT -= dt;
  if (game.blizzardT > 0) game.blizzardT -= dt;
  if (game.bootsT > 0) game.bootsT -= dt;
  if (game.mittsT > 0) game.mittsT -= dt;

  /* прицел: правый стик — ручной; на геймпаде — автоприцел на ближнего
     врага; мышь над полем — курсор; иначе — сторона движения */
  let ax = 0, ay = 0, lock = false;
  if (gp.aimx || gp.aimy) {
    const n = Math.hypot(gp.aimx, gp.aimy);
    ax = gp.aimx / n; ay = gp.aimy / n;
  } else if (gp.fire || gp.ax || gp.ay || gp.left || gp.right || gp.up || gp.down) {
    const t = autoAim(h);
    if (t) { ax = t[0]; ay = t[1]; lock = true; }
  } else if (mouse.active && !IS_TOUCH) {
    const wx = mouse.x + game.camX, wy = mouse.y - HUD + game.camY;
    const d = dist(wx, wy, h.x, h.y);
    if (d > 8) { ax = (wx - h.x) / d; ay = (wy - h.y) / d; }
  }
  if (!ax && !ay) {
    if (mx || my) { const n = Math.hypot(mx, my); ax = mx / n; ay = my / n; }
    else { ax = [0, 1, 0, -1][h.face]; ay = h.face === 0 ? 1 : h.face === 2 ? -1 : 0; }
  }
  h.aimx = ax; h.aimy = ay; h.aimLock = lock;
  if (inp.fire && h.cool <= 0) fire(ax, ay);
}

function fire(ax, ay) {
  const h = game.hero;
  h.cool = game.mittsT > 0 ? FIRE_CD_FAST : FIRE_CD;
  h.throwT = 1;
  game.shots.push({ x: h.x + ax * 8, y: h.y - 12 + ay * 6, vx: ax * SHOT_SPD, vy: ay * SHOT_SPD, t: 0 });
  h.charge = Math.min(CHARGE_MAX, h.charge + 1.5);
  SND.sfx('shoot');
}

function useBlizzard() {
  const h = game.hero;
  if (game.state !== 'play' || h.charge < CHARGE_MAX) return;
  h.charge = 0;
  SND.sfx('blizzard');
  game.flash = 0.6; shake(4);
  ring(h.x, h.y - 10, 150, '#c8f0ff');
  let hit = 0;
  for (const e of game.enemies) {
    if (dist(e.x, e.y, h.x, h.y) < 190) { e.frozenT = 2.6; hurtEnemy(e, 2, 0, 0); hit++; }
  }
  if (game.boss && dist(game.boss.x, game.boss.y, h.x, h.y) < 200) hurtBoss(4);
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * 6.283;
    game.parts.push({ x: h.x + Math.cos(a) * 12, y: h.y - 10 + Math.sin(a) * 8, vx: Math.cos(a) * 190, vy: Math.sin(a) * 130,
      life: rnd(0.4, 0.9), t: 0, c: '#eafcff', s: 2 });
  }
  if (hit) msg('МЕТЕЛЬ! ' + hit + ' В МОРОЗЕ', 1.5);
}

function hitHero(src) {
  const h = game.hero;
  if (h.invT > 0 || game.pacified || game.state !== 'play') return;
  const K = LV.KINDS[src.kind] || { dmg: 1 };
  game.hearts -= (K.dmg || 1);
  h.invT = INVULN; h.hurtT = 0.7;
  game.combo = 0; game.comboT = 0;
  const a = Math.atan2(h.y - (src.y || h.y), h.x - (src.x || h.x));
  h.vx = Math.cos(a) * 190; h.vy = Math.sin(a) * 190;
  SND.sfx('hurt'); shake(6); game.flash = 0.35;
  burst(h.x, h.y - 10, 10, '#ff5c5c', 90);
  /* из мешка высыпается до двух подарков — их можно вернуть.
     Что сверх мешка — сыплется всё: перегруз наказуем, но подбор
     подарка никогда не блокируется */
  const over = Math.max(0, game.carry - game.cap);
  const drop = Math.min(game.carry, 2 + over);
  for (let i = 0; i < drop; i++) {
    dropGift(h.x + rnd(-18, 18), h.y + rnd(-14, 14), 'gift');
  }
  game.carry -= drop;
  if (drop) msg('ПОДАРКИ РАССЫПАЛИСЬ!', 1.4);
  if (game.hearts <= 0) loseLife();
}

function loseLife() {
  game.lives--;
  game.hearts = START_HEARTS;
  SND.sfx('over');
  if (game.lives < 0) {
    game.state = 'over';
    game.ended = true;
    if (game.score > game.best) { game.best = game.score; try { localStorage.setItem('snezhki-best', String(game.best)); } catch (e) {} }
    SND.play('over'); game.track = 'over';
    return;
  }
  const h = game.hero;
  h.x = game.lv.start.c * TILE + 8; h.y = game.lv.start.r * TILE + 14;
  h.vx = h.vy = 0; h.invT = 2.4; h.charge = 0;
  game.carry = 0;
  for (const e of game.enemies) e.frozenT = Math.max(e.frozenT, 1.6);
  msg('МИНУС ЖИЗНЬ! ОСТАЛОСЬ ' + game.lives, 2);
  centerCam(true);
}

/* ── бой ─────────────────────────────────────────────────────── */
function hurtEnemy(e, dmg, kx, ky) {
  e.hp -= dmg;
  e.hurtT = 0.14;
  if (kx || ky) moveBody(e, kx, ky, LV.KINDS[e.kind].r * 0.6);
  const h = game.hero;
  h.charge = Math.min(CHARGE_MAX, h.charge + 3);
  game.snegMeter = Math.min(100, game.snegMeter + 2);
  SND.sfx('hit');
  burst(e.x, e.y - 8, 4, '#eaf4ff', 70);
  if (e.hp <= 0) killEnemy(e);
}

function killEnemy(e) {
  const K = LV.KINDS[e.kind];
  const i = game.enemies.indexOf(e);
  if (i >= 0) game.enemies.splice(i, 1);
  if (e.kind === 'decoy') { burst(e.x, e.y - 8, 10, '#ffd0f0', 80); SND.sfx('unfreeze'); return; }
  game.combo++; game.comboT = 2.6;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  const mult = Math.min(5, 1 + Math.floor(game.combo / 4));
  game.score += K.score * mult;
  game.kills++;
  game.hero.charge = Math.min(CHARGE_MAX, game.hero.charge + 14);
  game.snegMeter = Math.min(100, game.snegMeter + 9);
  burst(e.x, e.y - 8, 16, '#ffffff', 120);
  ring(e.x, e.y - 8, 26, '#c8e8ff');
  SND.sfx('kill');
  if (mult > 1) msg('x' + mult + ' КОМБО', 0.9);
  /* лиса роняет украденное */
  if (e.carry) {
    for (let k = 0; k < e.carry; k++) {
      dropGift(e.x + rnd(-12, 12), e.y + rnd(-8, 10), 'gift');
    }
    e.carry = 0;
    msg('ПОДАРОК ВЫПАЛ!', 1.3);
  }
}

function updateShots(dt) {
  const h = game.hero;
  for (let i = game.shots.length - 1; i >= 0; i--) {
    const s = game.shots[i];
    s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.t > SHOT_LIFE || blockedShot(s.x, s.y)) {
      burst(s.x, s.y, 4, '#d6e8ff', 50);
      game.shots.splice(i, 1); continue;
    }
    /* разбить замёрзший подарок — освободится */
    let ate = false;
    for (const g of game.gifts) {
      if (g.frozen > 0 && dist(g.x, g.y, s.x, s.y) < 12) {
        g.frozen--; ate = true;
        burst(s.x, s.y, 8, '#bfe8ff', 90);
        SND.sfx(g.frozen > 0 ? 'hit' : 'unfreeze');
        if (g.frozen <= 0) g.kind = 'gift';
        break;
      }
    }
    if (ate) { game.shots.splice(i, 1); continue; }
    for (const e of game.enemies) {
      if (dist(e.x, e.y - 6, s.x, s.y) < LV.KINDS[e.kind].r + 3) {
        const a = Math.atan2(s.vy, s.vx);
        if (e.kind === 'decoy') { hurtEnemy(e, 99, 0, 0); }
        else hurtEnemy(e, 1, Math.cos(a) * 4, Math.sin(a) * 4);
        game.shots.splice(i, 1); ate = true; break;
      }
    }
    if (ate) continue;
    if (game.boss && game.boss.alive) {
      const b = game.boss;
      const rr = (b.def.w || 40) * 0.42 * (b.def.scale || 1.5);
      if (dist(b.x, b.y - (b.def.h || 30) * 0.45, s.x, s.y) < rr + 4) {
        hurtBoss(1);
        game.shots.splice(i, 1);
      }
    }
  }

  for (let i = game.eshots.length - 1; i >= 0; i--) {
    const s = game.eshots[i];
    s.t += dt;
    if (s.kind === 'icicle') {
      const a = Math.atan2(h.y - s.y, h.x - s.x);
      s.vx += Math.cos(a) * 220 * dt; s.vy += Math.sin(a) * 220 * dt;
      const sp = Math.hypot(s.vx, s.vy); if (sp > 150) { s.vx = s.vx / sp * 150; s.vy = s.vy / sp * 150; }
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.t > s.life || blocked(s.x, s.y)) {
      burst(s.x, s.y, 5, '#9fe8ff', 60);
      game.eshots.splice(i, 1); continue;
    }
    if (dist(s.x, s.y, h.x, h.y - 10) < 9) {
      game.eshots.splice(i, 1);
      if (s.kind === 'shard' || s.kind === 'icicle') game.slowT = Math.max(game.slowT, 1.6);
      hitHero({ x: s.x, y: s.y, kind: 'frost' });
    }
  }
}

function hurtBoss(dmg) {
  const b = game.boss; if (!b || !b.alive) return;
  b.hp -= dmg; b.hurtT = 0.16;
  game.hero.charge = Math.min(CHARGE_MAX, game.hero.charge + 2);
  SND.sfx('bosshit');
  burst(b.x + rnd(-10, 10), b.y - 16, 6, '#ffffff', 90);
  if (b.hp <= 0) {
    b.alive = false; b.dieT = 1.6;
    SND.sfx('bossdie'); shake(10); game.flash = 0.8;
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * 6.283;
      game.parts.push({ x: b.x + Math.cos(a) * 6, y: b.y - 18 + Math.sin(a) * 6, vx: Math.cos(a) * rnd(40, 200),
        vy: Math.sin(a) * rnd(30, 150), life: rnd(0.5, 1.4), t: 0, c: i % 3 ? '#eafcff' : '#ffd98a', s: 2 });
    }
    game.score += 400 + 200 * (game.level + 1);
    game.eshots.length = 0;
    /* босс отдаёт всё, что украл */
    for (let i = 0; i < (b.stole || 0); i++) {
      dropGift(b.x + rnd(-30, 30), b.y + rnd(-20, 20), 'gift');
    }
  }
}

/* ── Снегурочка ──────────────────────────────────────────────── */
function callSnegurochka() {
  if (game.sneg) return;
  const h = game.hero;
  const a = Math.random() * 6.283;
  game.sneg = { x: h.x + Math.cos(a) * 70, y: h.y + Math.sin(a) * 70, t: SNEG_LIFE, cool: 0, face: 0, anim: 0 };
  game.snegMeter = 0;
  SND.sfx('snegcome'); SND.play('sneg');
  msg('СНЕГУРОЧКА ПРИБЕЖАЛА!', 2.2);
  burst(game.sneg.x, game.sneg.y - 10, 20, '#7ff0ff', 110);
}

function updateSneg(dt) {
  const s = game.sneg; if (!s) return;
  const h = game.hero;
  s.t -= dt; s.anim += dt;
  /* держится рядом и чуть сзади */
  const tx = h.x - (h.aimx || 0) * 24, ty = h.y - (h.aimy || 0) * 16 + 10;
  const a = Math.atan2(ty - s.y, tx - s.x);
  const d = dist(s.x, s.y, tx, ty);
  if (d > 10) moveBody(s, Math.cos(a) * 118 * dt, Math.sin(a) * 118 * dt, 6);
  s.face = faceOf(Math.cos(a), Math.sin(a), s.face);
  s.cool -= dt;
  if (s.cool <= 0) {
    let best = null, bd = 1e9;
    for (const e of game.enemies) { const dd = dist(e.x, e.y, s.x, s.y); if (dd < bd && e.kind !== 'decoy') { bd = dd; best = e; } }
    if (game.boss && game.boss.alive) { const dd = dist(game.boss.x, game.boss.y, s.x, s.y); if (dd < bd) { bd = dd; best = game.boss; } }
    if (best && bd < 150) {
      s.cool = 0.32;
      const aa = Math.atan2(best.y - 10 - (s.y - 12), best.x - s.x);
      game.shots.push({ x: s.x, y: s.y - 12, vx: Math.cos(aa) * 240, vy: Math.sin(aa) * 240, t: 0, sneg: 1 });
      SND.sfx('shoot');
      s.face = faceOf(Math.cos(aa), Math.sin(aa), s.face);
    } else s.cool = 0.2;
  }
  if (s.t <= 0) {
    burst(s.x, s.y - 10, 16, '#eafcff', 90);
    game.sneg = null;
    game.score += 150;
    msg('СПАСИБО, СНЕГУРОЧКА!', 1.8);
  }
}

/* ── подарки, ёлка, прогресс главы ───────────────────────────── */

/* Подарок, высыпавшийся из мешка или выпавший из лисы, падает туда,
   куда Дед физически дойдёт: тайл проходим, иначе вещь застревает в
   ёлке/воде навсегда и ещё держит счётчик пополнения (left < 2) —
   вот она, «иногда некоторые подарки не собираются». */
function openSpot(x, y) {
  const lv = game.lv;
  const c0 = clamp(Math.floor(x / TILE), 1, lv.cols - 2);
  const r0 = clamp(Math.floor(y / TILE), 1, lv.rows - 2);
  for (let rad = 0; rad <= 4; rad++) {
    let best = null, bd = 1e9;
    for (let dc = -rad; dc <= rad; dc++) {
      for (let dr = -rad; dr <= rad; dr++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== rad) continue;
        const c = c0 + dc, r = r0 + dr;
        if (c < 1 || r < 1 || c >= lv.cols - 1 || r >= lv.rows - 1) continue;
        if (!LV.WALK[lv.grid[r][c]]) continue;
        const d = (c * TILE + 8 - x) ** 2 + (r * TILE + 14 - y) ** 2;
        if (d < bd) { bd = d; best = { x: c * TILE + 8, y: r * TILE + 14 }; }
      }
    }
    if (best) return best;
  }
  return { x: lv.start.c * TILE + 8, y: lv.start.r * TILE + 14 };
}

function dropGift(x, y, kind) {
  const s = openSpot(x, y);
  game.gifts.push({ id: Math.random(), x: s.x, y: s.y, kind: kind || 'gift', frozen: 0, loose: 1 });
}

function updateLoot(dt) {
  const h = game.hero, lv = game.lv;
  if (game.overT > 0) game.overT -= dt;

  for (let i = game.gifts.length - 1; i >= 0; i--) {
    const g = game.gifts[i];
    if (g.frozen > 0) continue;
    /* Мешок — не стена: подарок берётся всегда. Раньше при carry >= cap
       подбор молча игнорировался, и со стороны это выглядело как
       «подарок не собирается». Перегруз наказывается не отказом, а
       тем, что при ударе сыплется больше (см. hitHero). */
    const near = dist(g.x, g.y - 6, h.x, h.y - 8) < 13;
    if (near) {
      game.gifts.splice(i, 1);
      game.carry++;
      game.totalGifts++;
      h.charge = Math.min(CHARGE_MAX, h.charge + 5);
      burst(g.x, g.y - 6, 10, '#ffd98a', 80);
      SND.sfx(g.kind === 'big' ? 'biggift' : 'gift');
      if (g.kind === 'big') { game.score += 60; msg('+БОЛЬШОЙ ПОДАРОК', 1.1); }
      if (game.carry === game.cap + 1 && game.overT <= 0) {
        game.overT = 6;
        msg('ПЕРЕГРУЗ! НЕСИ В ЁЛКУ — В БОЮ РАССЫПЕТСЯ!', 2);
      }
      continue;
    }
    /* лиса может выхватить подарок с земли */
    for (const e of game.enemies) {
      if (!LV.KINDS[e.kind].steal || e.carry > 2) continue;
      if (dist(g.x, g.y - 6, e.x, e.y - 6) < 12) {
        game.gifts.splice(i, 1); e.carry++;
        burst(g.x, g.y - 6, 8, '#ff8ca0'); SND.sfx('steal');
        msg('ЛИСА УХВАТИЛА ПОДАРОК!', 1.4);
        break;
      }
    }
  }

  /* ёлка-сборщик */
  const tx = lv.tree.c * TILE + 8, ty = lv.tree.r * TILE + 14;
  const dt2 = dist(h.x, h.y, tx, ty);
  if (game.carry > 0 && dt2 < 26) {
    const n = game.carry;
    game.banked += n; game.carry = 0; game.totalGifts += 0;
    const mult = Math.min(5, 1 + Math.floor(n / 3));
    game.score += n * 80 * mult;
    h.charge = Math.min(CHARGE_MAX, h.charge + n * 9);
    game.hearts = Math.min(START_HEARTS + 2, game.hearts + (n >= 5 ? 1 : 0));
    SND.sfx('bank'); SND.play('bank');
    ring(tx, ty - 20, 40, '#ffe89a');
    burst(tx, ty - 20, 22, '#ffe89a', 110);
    msg('В ЁЛКУ: +' + n + ' (' + game.banked + '/' + game.quota + ')', 1.9);
    game.flash = 0.25;
    if (game.banked >= game.quota && !game.boss && game.warnT <= 0) summonBoss();
  }

  for (let i = game.pickups.length - 1; i >= 0; i--) {
    const p = game.pickups[i];
    if (dist(p.x, p.y - 6, h.x, h.y - 8) < 13) {
      game.pickups.splice(i, 1);
      takePickup(p.kind);
    }
  }

  /* если подарков на карте не осталось, а норма не собрана — новый прилетает */
  if (game.banked + game.carry < game.quota) {
    game.giftT -= dt;
    const left = game.gifts.filter((g) => g.frozen <= 0).length;
    if (game.giftT <= 0 && left < 2) {
      game.giftT = 7;
      const cell = freeCell(h.x, h.y, 120);
      if (cell) {
        game.gifts.push({ id: Math.random(), x: cell.c * TILE + 8, y: cell.r * TILE + 14, kind: 'gift', frozen: 0, loose: 1 });
        burst(cell.c * TILE + 8, cell.r * TILE + 6, 8, '#9fe8ff', 60);
        msg('ГДЕ-ТО ВЫПАЛ ПОДАРОК!', 1.4);
      }
    }
  }
}

function freeCell(awayX, awayY, minD) {
  const lv = game.lv;
  for (let i = 0; i < 200; i++) {
    const c = 2 + Math.floor(Math.random() * (lv.cols - 4));
    const r = 2 + Math.floor(Math.random() * (lv.rows - 4));
    if (!LV.WALK[lv.grid[r][c]]) continue;
    if (dist(c * TILE, r * TILE, awayX, awayY) < minD) continue;
    return { c, r };
  }
  return null;
}

function takePickup(kind) {
  SND.sfx('pickup');
  const h = game.hero;
  switch (kind) {
    case 'heart': game.hearts = Math.min(START_HEARTS + 2, game.hearts + 1); msg('+ЖИЗНЬ ♥', 1.4); SND.sfx('life'); break;
    case 'mitts': game.mittsT = 14; msg('ВАРЕЖКИ: СНЕЖКИ СКОРЕЕ!', 1.8); break;
    case 'boots': game.bootsT = 14; msg('ВАЛЕНКИ: БЫСТРЫЙ ХОД', 1.8); break;
    case 'sack': game.cap += 3; msg('МЕШОК ВМЕЩАЕТ +3', 1.8); break;
    case 'star': h.charge = CHARGE_MAX; msg('МЕТЕЛЬ ЗАРЯЖЕНА (F)', 1.8); break;
    case 'sneg': callSnegurochka(); break;
    default: break;
  }
  game.score += 40;
  burst(h.x, h.y - 14, 10, '#ffd98a', 80);
}

/* ── босс ────────────────────────────────────────────────────── */
function summonBoss() {
  const def = LV.BOSSES[game.level];
  const a = game.lv.arena;
  game.warnT = 2.4;
  game.bossWarn = { name: def.name, taunt: def.taunt };
  SND.sfx('bossroar');
  shake(6);
  game.bossPending = def;
}

function makeBoss(def) {
  const a = game.lv.arena;
  const cx0 = (a.c0 + a.c1) / 2 * TILE + 8, cy0 = (a.r0 + a.r1) / 2 * TILE + 14;
  return {
    def, kind: def.kind, name: def.name, hp: def.hp, maxHp: def.hp, alive: true,
    x: cx0, y: cy0, vx: 0, vy: 0, face: 0, anim: 0, t: 0, timer: 1.4, spiral: 0.6, phase: 1,
    state: 'circle', hurtT: 0, throwT: 0, stole: 0, packs: 0, seed: Math.random() * 6.283,
    ghostT: 0, alpha: 1, hop: 0, breath: 0, flash: 0, dieT: 0, lost: 0,
  };
}

function updateBoss(dt) {
  const b = game.boss; if (!b) return;
  b.t += dt; b.anim += dt;
  if (b.hurtT > 0) b.hurtT -= dt;
  if (b.ghostT > 0) b.ghostT -= dt;
  if (b.flash > 0) b.flash -= dt * 2;
  if (!b.alive) {
    b.dieT -= dt;
    burst(b.x + rnd(-14, 14), b.y - rnd(4, 26), 2, '#ffe89a', 90);
    if (b.dieT <= 0) levelClear();
    return;
  }
  const ai = BOSSAI[b.kind] || BOSSAI.alpha;
  const a = game.lv.arena;
  const ctx = {
    dt, t: b.t, hero: game.hero,
    arena: { x0: a.c0 * TILE + 12, y0: a.r0 * TILE + 12, x1: a.c1 * TILE + 4, y1: a.r1 * TILE + 6 },
    move(bb, vx, vy) {
      bb.vx = vx; bb.vy = vy;
      bb.x = clamp(bb.x + vx * dt, this.arena.x0, this.arena.x1);
      bb.y = clamp(bb.y + vy * dt, this.arena.y0, this.arena.y1);
    },
    face(bb, x, y) { bb.face = faceOf(x - bb.x, y - bb.y, bb.face); },
    shoot: eshoot,
    spawn(kind, x, y) { if (game.enemies.length < 14) spawnEnemy(kind, clamp(x, 16, game.lv.px - 16), clamp(y, 16, game.lv.py - 16)); },
    burst, shake, sfx: (n) => SND.sfx(n),
    slowHero: (s) => { game.slowT = Math.max(game.slowT, s); },
    blizzard: (s) => { game.blizzardT = Math.max(game.blizzardT, s); },
    giftsNear: () => game.gifts.filter((g) => g.frozen <= 0),
    takeGift(g) { const i = game.gifts.indexOf(g); if (i < 0) return false; game.gifts.splice(i, 1); return true; },
    lost(n) { b.lost += n; msg('ЛИСА УНЕСЛА ' + n + ' В ЛЕС', 1.6); game.giftT = 0; },
    rnd: Math.random,
  };
  ai(b, ctx);
  b.x = clamp(b.x, ctx.arena.x0, ctx.arena.x1);
  b.y = clamp(b.y, ctx.arena.y0, ctx.arena.y1);

  /* касание босса = урон, плюс прыжок на голову не работает */
  const br = b.def.w * 0.3 * (b.def.scale || 1.5);
  if (dist(b.x, b.y - 8, game.hero.x, game.hero.y - 8) < br + HERO_R) hitHero({ x: b.x, y: b.y, kind: 'troll' });
  startBossTrackIfNeeded();
}

let bossTrackT = 0;
function startBossTrackIfNeeded() {
  if (game.track === 'boss') return;
  bossTrackT++;
  if (bossTrackT > 2) { SND.play('boss', { bpm: 168 }); game.track = 'boss'; }
}

function levelClear() {
  game.state = 'clear'; game.clearT = 0;
  game.boss = null; game.enemies.length = 0; game.eshots.length = 0;
  const bonus = 300 + 120 * game.banked + 90 * game.lives;
  game.score += bonus;
  game.clearBonus = bonus;
  SND.play('clear'); game.track = 'clear';
  if (game.score > game.best) { game.best = game.score; try { localStorage.setItem('snezhki-best', String(game.best)); } catch (e) {} }
}

function backToTitle() {
  game.state = 'title'; game.menu = 0; game.finaleT = 0;
  SND.play('title'); game.track = 'title';
}

/* ── главный цикл обновления ─────────────────────────────────── */
function update(dt) {
  game.t += dt;
  if (game.flash > 0) game.flash -= dt * 2.4;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 22);
  if (game.msg && (game.msg.t -= dt) <= 0) game.msg = null;

  if (game.state === 'intro') {
    game.introT += dt;
    if (game.introT > 3.1) { game.state = 'play'; startPlayTrack(); }
    return;
  }
  if (game.state === 'clear') {
    game.clearT += dt;
    updateParts(dt);
    if (game.clearT > 3.4) {
      if (game.level >= LV.LEVELS.length - 1) { game.state = 'finale'; game.finaleT = 0; SND.play('win'); }
      else { loadLevel(game.level + 1); }
    }
    return;
  }
  if (game.state === 'finale') { game.finaleT += dt; window.SN_DRAW.finaleTick(game, dt); return; }
  if (game.state !== 'play') { updateParts(dt); return; }

  if (game.warnT > 0) {
    game.warnT -= dt;
    if (game.warnT <= 0) { game.boss = makeBoss(game.bossPending); game.bossPending = null; bossTrackT = 0; }
  }

  updateHero(dt);
  for (const e of game.enemies) updateEnemy(e, dt);
  updateShots(dt);
  updateSneg(dt);
  updateLoot(dt);
  if (game.boss) updateBoss(dt);
  updateSpawns(dt);
  updateParts(dt);
  centerCam(false);

  /* метель по кнопке с геймпада/пульта тоже ловится здесь */
  if (keys.KeyX) useBlizzard();

  if (game.snegMeter >= 100 && !game.sneg) callSnegurochka();
}

function updateSpawns(dt) {
  const cfg = game.lv.cfg;
  game.spawnT -= dt;
  if (game.spawnT <= 0 && game.enemies.length < cfg.spawn.cap + (game.boss ? 4 : 0)) {
    game.spawnT = cfg.spawn.every * (game.boss ? 1.5 : 1);
    const cell = pickSpawnCell();
    spawnEnemy(chooseKind(), cell.x, cell.y);
  }
  if (cfg.pack) {
    game.packT -= dt;
    if (game.packT <= 0 && !game.boss) {
      game.packT = cfg.pack;
      const cell = pickSpawnCell();
      SND.sfx('howl'); msg('ВОТ СТАЯ!', 1.4);
      const n = 2 + Math.floor(game.level / 2);
      for (let i = 0; i < n; i++) spawnEnemy(Math.random() < 0.6 ? 'wolf' : 'pup', cell.x + rnd(-16, 16), cell.y + rnd(-12, 12));
    }
  }
}

function updateParts(dt) {
  for (let i = game.parts.length - 1; i >= 0; i--) {
    const p = game.parts[i];
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 90 * dt; p.vx *= 0.96;
    if (p.t > p.life) game.parts.splice(i, 1);
  }
  for (let i = game.rings.length - 1; i >= 0; i--) {
    const r = game.rings[i];
    r.t += dt; if (r.t > r.life) game.rings.splice(i, 1);
  }
}

/* ── загрузка/масштаб ────────────────────────────────────────── */
function resize() {
  const aw = window.innerWidth || W, ah = window.innerHeight || H;
  const portrait = ah >= aw;
  const reserve = (IS_TOUCH && portrait) ? ((window.__retroPad && window.__retroPad.height) || 0) : 0;
  document.body.style.paddingBottom = reserve ? reserve + 'px' : '';
  const scale = Math.max(0.25, Math.min(aw / W, (ah - reserve) / H));
  cv.style.width = Math.round(W * scale) + 'px';
  cv.style.height = Math.round(H * scale) + 'px';
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 150));

/* ── меню титула: листается и стрелками, и ←/→ (на телефоне левый пульт) ── */
let menuPrev = { up: false, down: false, left: false, right: false };
function titleTick(dt) {
  game.t += dt;
  updateParts(dt);
  const held = (list) => list.some((c) => keys[c]);
  const cur = {
    up: held(['ArrowUp', 'KeyW']), down: held(['ArrowDown', 'KeyS']),
    left: held(['ArrowLeft', 'KeyA']), right: held(['ArrowRight', 'KeyD']),
  };
  const step = (d) => { game.menu = (game.menu + d + 2) % 2; SND.sfx('select'); };
  if ((cur.down && !menuPrev.down) || (cur.right && !menuPrev.right)) step(1);
  if ((cur.up && !menuPrev.up) || (cur.left && !menuPrev.left)) step(-1);
  menuPrev = cur;
}

/* ── кадры ───────────────────────────────────────────────────── */
let last = 0;
function frame(ts) {
  const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016);
  last = ts;
  pollGamepad();
  /* frozen — кадр для скриншотов: мир стоит, рисование идёт */
  if (!game.paused && !game.frozen && game.state !== 'title') update(dt);
  else if (game.state === 'title') titleTick(dt);
  window.SN_DRAW.frame(game, cx, W, H, HUD);
  requestAnimationFrame(frame);
}

function keyEvent(type, code) {
  dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
}

/* сам движок — для скриншотов и отладки в консоли браузера */
window.__snezhki = game;

/* ── тестовый API (E2E) ──────────────────────────────────────── */
window.__test = {
  state: () => ({
    state: game.state, paused: game.paused, menu: game.menu, level: game.level, score: game.score, best: game.best,
    lives: game.lives, hearts: game.hearts, carry: game.carry, cap: game.cap,
    banked: game.banked, quota: game.quota, t: game.t, kills: game.kills,
    heroX: game.hero ? game.hero.x : 0, heroY: game.hero ? game.hero.y : 0,
    aim: game.hero ? [game.hero.aimx || 0, game.hero.aimy || 0] : [0, 0],
    enemies: game.enemies.map((e) => ({ kind: e.kind, x: e.x, y: e.y, hp: e.hp, carry: e.carry, frozen: e.frozenT > 0 })),
    gifts: game.gifts.length, looseGifts: game.gifts.filter((g) => g.frozen > 0).length,
    pickups: game.pickups.map((p) => p.kind),
    shots: game.shots.length, eshots: game.eshots.length, particles: game.parts.length,
    sneg: game.sneg ? { t: game.sneg.t, x: game.sneg.x, y: game.sneg.y } : null,
    snegMeter: game.snegMeter,
    charge: game.hero ? Math.round(game.hero.charge) : 0,
    boss: game.boss ? { name: game.boss.name, kind: game.boss.kind, hp: game.boss.hp, maxHp: game.boss.maxHp, alive: game.boss.alive, x: game.boss.x, y: game.boss.y, stole: game.boss.stole } : null,
    warn: game.warnT, track: game.track, finaleT: game.finaleT,
    camX: game.camX, camY: game.camY, flash: game.flash,
    combo: game.combo, bestCombo: game.bestCombo, totalGifts: game.totalGifts,
  }),
  start: () => startRun(),
  setLevel: (li) => { loadLevel(clamp(li | 0, 0, 7)); game.state = 'play'; },
  setHero: (x, y) => { game.hero.x = x; game.hero.y = y; game.hero.vx = 0; game.hero.vy = 0; centerCam(true); },
  /* пишем прямо в keys и рассылаем настоящее событие: часть действий
     (старт, пауза, метель) живёт в обработчике keydown — как у игрока */
  press: (code) => { keys[code] = true; keyEvent('keydown', code); },
  release: (code) => { keys[code] = false; keyEvent('keyup', code); },
  tap: (code) => { window.__test.press(code); setTimeout(() => window.__test.release(code), 60); },
  freeze: (on) => { game.frozen = !!on; },
  /* помочь тестам: мгновенно собрать/подарить/убить */
  giveGifts: (n) => { game.carry += n | 0; },
  bankAll: () => {
    game.hero.x = game.lv.tree.c * TILE + 8; game.hero.y = game.lv.tree.r * TILE + 14;
    updateLoot(0.016);
  },
  spawnEnemyAt: (kind, x, y) => spawnEnemy(kind, x, y, true),
  giftPos: () => {
    const g = game.gifts.find((x) => x.frozen <= 0) || game.gifts[0];
    return g ? { x: g.x, y: g.y, kind: g.kind, frozen: g.frozen } : null;
  },
  callSneg: () => callSnegurochka(),
  chargeBlizzard: () => { game.hero.charge = CHARGE_MAX; },
  summonBoss: () => { game.banked = game.quota; summonBoss(); },
  killBoss: () => { if (game.boss) hurtBoss(9999); },
  hurtHero: () => { game.hero.invT = 0; hitHero({ x: game.hero.x + 20, y: game.hero.y, kind: 'wolf' }); },
  goFinale: () => { game.level = 7; game.state = 'finale'; game.finaleT = 0; SND.play('win'); game.track = 'win'; },
  clearEnemies: () => { game.enemies.length = 0; game.eshots.length = 0; },
  /* произвольная правка состояния — для кадров скриншотов и отладки */
  poke: (o) => Object.assign(game, o),
  at: (x, y, face) => { game.hero.x = x; game.hero.y = y; if (face !== undefined) game.hero.face = face; centerCam(true); },
  clearShots: () => { game.shots.length = 0; },
  pacify: (on) => { game.pacified = !!on; },
  errors: [],
};
window.addEventListener('error', (e) => { window.__test.errors.push(String(e.message)); });

/* ── старт ───────────────────────────────────────────────────── */
game.lv = LV.genLevel(0);
game.terrain = window.SN_DRAW.bake(game.lv);
game.hero = { x: game.lv.start.c * TILE + 8, y: game.lv.start.r * TILE + 14, vx: 0, vy: 0, face: 0, anim: 0,
  cool: 0, hurtT: 0, invT: 0, throwT: 0, charge: 0, aimx: 0, aimy: 1, stepT: 0 };
game.gifts = game.lv.gifts.map((g, i) => ({ id: i, x: g.c * TILE + 8, y: g.r * TILE + 14, kind: g.kind, frozen: g.kind === 'frozen' ? 2 : 0 }));
game.pickups = [];
game.quota = game.lv.cfg.quota;
centerCam(true);
resize();
requestAnimationFrame(frame);
