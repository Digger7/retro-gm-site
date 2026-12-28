/* ═══════════════════════════════════════════════════════════════
    «НОВОГОДНЯЯ КАРТОШКА» — движок игры.
    Классический платформер с прокруткой в фиолетовой палитре:
    256×192, герой-картошка 40×48 (25% рабочего экрана), мир из
    сорняков, помидоры швыряются червяками, 8 уровней и 8 боссов-
    насекомых. Кооператив на двоих: два геймпада (или клавиатура,
    или два сенсорных пульта). Оригинальный чиптюн и vaporwave-фон.
    ═══════════════════════════════════════════════════════════════ */
'use strict';

const KQ = window.KQ_LEVELS;
const SPR = window.SPR, SND = window.SND, BOSSAI = window.BOSSAI;
const MH = KQ.MH, TILE = KQ.TILE;
const W = 256, H = 192, HUD = 16, PY = HUD;        // поле 256×176
const FLOOR_Y = PY + (MH - 1) * TILE;              // 176 — верх ряда пола

/* ── константы игры ──────────────────────────────────────────── */
const HERO_W = 40, HERO_H = 48;                    // 25% рабочего экрана
const RUN = 115, JUMP_V = 470, JUMP_CUT = 190, GRAV = 1300, MAX_FALL = 520;
const COYOTE = 0.09, JBUF = 0.12;
const STOMP_DMG = 2;
const START_LIVES = 3;
const INVULN_T = 1.8;

const cv = document.getElementById('c');
const cx = cv.getContext('2d');
cv.width = W; cv.height = H;
cx.imageSmoothingEnabled = false;

/* ── состояние игры ──────────────────────────────────────────── */
const game = {
  state: 'title',            // title | intro | play | over | win
  mode: 0,                   // 0 — соло, 1 — кооператив
  menu: 0,                   // курсор меню
  level: 0, lives: START_LIVES, score: 0,
  lv: null,                  // {grid, spawns, width, arenaStart, ...}
  players: [], tomatoes: [], worms: [], shots: [],
  pickups: [], flags: [], particles: [],
  boss: null, bossIntro: 0, doorOpen: false, doorT: 0,
  camX: 0, shake: 0, t: 0,
  checkpoint: { x: 32, y: FLOOR_Y - HERO_H },
  msg: null, introT: 0, paused: false,
};

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function msg(text, t) { game.msg = { text, t: t || 2.2 }; }

/* ── ввод: клавиатура + два геймпада + сенсор ────────────────── */
const keys = {};
const touchKeys = {};
const IS_TOUCH = (() => {
  const q = /[?&]touch=(1|0)/.exec(location.search);
  if (q) return q[1] === '1';
  return (window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints || 0) > 0;
})();

/* клавиши игроков: P1 — WASD+Пробел (в соло ещё и стрелки),
   P2 — стрелки+Enter. В соло P1 управляет и стрелками тоже. */
const P1 = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['KeyW', 'Space', 'ArrowUp'] };
const P2 = { left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp', 'Enter'] };

let gp = { left: false, right: false, jump: false, start: false, jumpPrev: false, startPrev: false };
const gp2 = { left: false, right: false, jump: false, start: false };

const GP_DEAD = 0.3;
let gpCount = 0, gpPrev = [{}, {}];
function pollGamepads() {
  if (!document.hasFocus()) {
    /* фокус на сайте (вне игры) — контроллер принадлежит сайту */
    gp.left = gp.right = gp.jump = gp.start = false;
    gp2.left = gp2.right = gp2.jump = gp2.start = false;
    gpCount = 0; gpPrev = [{}, {}];
    return;
  }
  const pads = (navigator.getGamepads && navigator.getGamepads()) || [];
  const connected = [];
  for (const p of pads) if (p && p.connected) connected.push(p);
  gpCount = connected.length;
  for (let i = 0; i < connected.length && i < 2; i++) {
    const pad = connected[i], prev = gpPrev[i], cur = {};
    for (let b = 0; b < 16; b++) cur['b' + b] = pad.buttons.length > b && pad.buttons[b].pressed;
    const ax = pad.axes || [];
    const a0 = ax[0] || 0, a1 = ax[1] || 0, a9 = ax[9] || 0, a10 = ax[10] || 0;
    cur.up = a1 < -GP_DEAD || a10 < -GP_DEAD || cur.b12;
    cur.down = a1 > GP_DEAD || a10 > GP_DEAD || cur.b13;
    cur.left = a0 < -GP_DEAD || a9 < -GP_DEAD || cur.b14;
    cur.right = a0 > GP_DEAD || a9 > GP_DEAD || cur.b15;
    cur.jump = cur.b0 || cur.b3 || cur.up;             // A / Y / крестовина вверх
    cur.start = cur.b9;
    const target = i === 0 ? 0 : 1;
    if (target === 0) {
      gp.left = cur.left; gp.right = cur.right; gp.jump = cur.jump; gp.start = cur.start;
    } else {
      gp2.left = cur.left; gp2.right = cur.right; gp2.jump = cur.jump; gp2.start = cur.start;
    }
    gpPrev[i] = cur;
  }
  if (connected.length === 0) { gp.left = gp.right = gp.jump = gp.start = false; }
  if (connected.length < 2) { gp2.left = gp2.right = gp2.jump = gp2.start = false; }
}

function padInput(i) {
  /* клавиатура/сенсор + геймпад для игрока i */
  const m = i === 0 ? P1 : P2;
  let left = m.left.some(c => keys[c] || touchKeys[c]);
  let right = m.right.some(c => keys[c] || touchKeys[c]);
  let jump = m.jump.some(c => keys[c] || touchKeys[c]);
  const g = i === 0 ? gp : gp2;
  left = left || g.left; right = right || g.right; jump = jump || g.jump;
  return { left, right, jump };
}

/* клавиатура */
addEventListener('keydown', e => {
  if (e.repeat) return;
  keys[e.code] = true;
  unlockAudio();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('pointerdown', () => { unlockAudio(); menuConfirm(); });

/* сенсорные кнопки */
let tcLayer = null;
if (IS_TOUCH) {
  document.documentElement.classList.add('tc-on');
  const layer = document.getElementById('tc');
  if (layer) {
    for (const btn of layer.querySelectorAll('button[data-k]')) {
      const code = btn.dataset.k;
      const press = e => {
        e.preventDefault(); unlockAudio();
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        btn.classList.add('on'); touchKeys[code] = true;
      };
      const release = () => { touchKeys[code] = false; btn.classList.remove('on'); };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      btn.addEventListener('contextmenu', e => e.preventDefault());
    }
    const pb = layer.querySelector('button[data-tc="pause"]');
    if (pb) pb.addEventListener('pointerdown', e => { e.preventDefault(); togglePause(); });
    tcLayer = layer;
  }
}

function unlockAudio() {
  SND.init();
  if (game.state === 'title' && game.track !== 'title') setTrack('title');
}

function togglePause() {
  if (game.state !== 'play') return;
  game.paused = !game.paused;
  SND.sfx('pause');
}

/* ── создание игроков и уровня ───────────────────────────────── */
function makePlayer(variant) {
  return {
    x: 0, y: 0, w: HERO_W, h: HERO_H, vx: 0, vy: 0,
    onGround: false, face: 1, anim: 0, variant,
    jbuf: 0, coyote: 0, hurtT: 0, dead: false, respawnT: 0,
    inDoorT: 0, jumpPrev: false,
  };
}

function loadLevel(li) {
  game.level = li;
  game.lv = KQ.genLevel(li);
  game.camX = 0;
  game.doorOpen = false; game.doorT = 0;
  game.tomatoes = []; game.worms = []; game.shots = [];
  game.pickups = []; game.flags = []; game.particles = [];
  game.boss = null; game.bossIntro = 0;
  const sp = game.lv.spawns;
  for (const t of sp.tomatoes) {
    game.tomatoes.push({
      x: t.c * TILE + 2, y: PY + t.r * TILE + (TILE - 24), w: 24, h: 22,
      vx: 0, vy: 0, face: -1, anim: 0, throwT: 0, cool: 1 + Math.random() * 2,
      onGround: false, dead: false, homeX: t.c * TILE,
    });
  }
  for (const s of sp.snowflakes) {
    game.pickups.push({ kind: 'snow', x: s.c * TILE + 2, y: PY + s.r * TILE + 2, t: Math.random() * 6 });
  }
  for (const b of sp.balls) {
    game.pickups.push({ kind: 'ball', x: b.c * TILE + 2, y: PY + b.r * TILE, t: Math.random() * 6 });
  }
  for (const f of sp.checkpoints) {
    game.flags.push({ x: f.c * TILE + 3, y: FLOOR_Y - 36, on: false });
  }
  game.door = { x: sp.exit.c * TILE, y: FLOOR_Y - 36 };
  game.checkpoint = { x: sp.players[0].c * TILE, y: FLOOR_Y - HERO_H };
  placePlayers();
}

function placePlayers() {
  const sp = game.lv.spawns.players;
  game.players = [];
  const n = game.mode === 0 ? 1 : 2;
  for (let i = 0; i < n; i++) {
    const p = makePlayer(i + 1);
    p.x = sp[Math.min(i, sp.length - 1)].c * TILE - 4;
    p.y = FLOOR_Y - HERO_H;
    game.players.push(p);
  }
}

function startGame(mode) {
  game.mode = mode;
  if (tcLayer) tcLayer.classList.toggle('solo', mode === 0);
  game.lives = START_LIVES;
  game.score = 0;
  loadLevel(0);
  game.state = 'intro';
  game.introT = 2.6;
  setTrack('level');
  SND.sfx('start');
}

function setTrack(name) {
  if (game.track === name) return;
  game.track = name;
  SND.play(name);
}

/* ── столкновения с тайлами ──────────────────────────────────── */
function solidTile(c, r) {
  if (r < 0) return true;
  if (r >= MH) return false;                 // провал — падаем в пустоту
  if (c < 0 || c >= game.lv.width) return true;
  return game.lv.grid[r][c] === '#';
}
function oneWayTile(c, r) {
  if (r < 0 || r >= MH || c < 0 || c >= game.lv.width) return false;
  return game.lv.grid[r][c] === '=';
}

/* Движение с тайловыми столкновениями. Мир: y смещён на PY.
   односторонние платформы '=' цепляются только при падении. */
function moveBody(e, dt) {
  const rowOf = y => Math.floor((y - PY) / TILE);
  /* горизонталь */
  e.x += e.vx * dt;
  const r0 = clamp(rowOf(e.y), 0, MH - 1);
  const r1 = clamp(rowOf(e.y + e.h - 1), 0, MH - 1);
  if (e.vx > 0) {
    const c = Math.floor((e.x + e.w) / TILE);
    for (let r = r0; r <= r1; r++) {
      if (solidTile(c, r)) { e.x = c * TILE - e.w; e.vx = 0; break; }
    }
  } else if (e.vx < 0) {
    const c = Math.floor(e.x / TILE);
    for (let r = r0; r <= r1; r++) {
      if (solidTile(c, r)) { e.x = (c + 1) * TILE; e.vx = 0; break; }
    }
  }
  /* вертикаль */
  const prevBottom = e.y + e.h;
  e.y += e.vy * dt;
  e.onGround = false;
  if (e.vy > 0) {
    const r = Math.floor((e.y + e.h - PY) / TILE);
    const c0 = Math.floor(e.x / TILE), c1 = Math.floor((e.x + e.w - 1) / TILE);
    for (let c = c0; c <= c1; c++) {
      if (solidTile(c, r)) { e.y = PY + r * TILE - e.h; e.vy = 0; e.onGround = true; break; }
      if (oneWayTile(c, r) && prevBottom <= PY + r * TILE + 4) {
        e.y = PY + r * TILE - e.h; e.vy = 0; e.onGround = true; break;
      }
    }
  } else if (e.vy < 0) {
    const r = Math.floor((e.y - PY) / TILE);
    const c0 = Math.floor(e.x / TILE), c1 = Math.floor((e.x + e.w - 1) / TILE);
    for (let c = c0; c <= c1; c++) {
      if (solidTile(c, r)) { e.y = PY + (r + 1) * TILE; e.vy = 0; break; }
    }
  }
  /* границы мира */
  const Wpx = game.lv.width * TILE;
  e.x = clamp(e.x, 0, Wpx - e.w);
}

/* ── частицы ─────────────────────────────────────────────────── */
function burst(x, y, n, colors, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3,
      s: 2 + Math.floor(Math.random() * 3), life: 0.5 + Math.random() * 0.5,
      max: 1, c: colors[i % colors.length],
    });
  }
}
function updateParticles(dt) {
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.life -= dt;
    if (p.life <= 0) { game.particles.splice(i, 1); continue; }
    p.vy += 500 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
}

/* ── урон и респавн ──────────────────────────────────────────── */
function hurtPlayer(p, fromX) {
  if (p.dead || p.hurtT > 0) return;
  game.lives--;
  SND.sfx('hurt');
  game.shake = 0.3;
  burst(p.x + p.w / 2, p.y + p.h / 2, 14, [SPR.P.red, SPR.P.mag, SPR.P.white], 120);
  if (game.lives <= 0) {
    p.dead = true;
    game.state = 'over';
    setTrack('over');
    return;
  }
  p.dead = true;
  p.respawnT = 1.0;
  p.vx = (p.x + p.w / 2 < fromX ? -1 : 1) * 80;
  p.vy = -200;
  msg('МИНУС ЖИЗНЬ!', 1.5);
}

function updatePlayers(dt) {
  for (let i = 0; i < game.players.length; i++) {
    const p = game.players[i];
    if (p.dead) {
      if (game.state === 'play' && game.lives > 0) {
        p.respawnT -= dt;
        if (p.respawnT <= 0) {
          p.x = game.checkpoint.x + (p.variant === 2 ? 44 : 0);
          p.y = game.checkpoint.y;
          p.vx = 0; p.vy = 0; p.dead = false; p.hurtT = INVULN_T;
        }
      }
      continue;
    }
    if (p.hurtT > 0) p.hurtT -= dt;
    const inp = padInput(i);
    /* движение */
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (dir !== 0) { p.vx = dir * RUN; p.face = dir; }
    else p.vx *= Math.pow(0.0001, dt);          // быстрое трение
    if (Math.abs(p.vx) < 5) p.vx = 0;
    p.anim += Math.abs(p.vx) * dt * 0.02 + dt;
    /* прыжок: буфер + coyote + срез высоты */
    const jumpEdge = inp.jump && !p.jumpPrev;
    p.jumpPrev = inp.jump;
    if (jumpEdge) p.jbuf = JBUF;
    if (p.jbuf > 0) p.jbuf -= dt;
    if (p.onGround) p.coyote = COYOTE; else if (p.coyote > 0) p.coyote -= dt;
    if (p.jbuf > 0 && p.coyote > 0) {
      p.vy = -JUMP_V; p.jbuf = 0; p.coyote = 0;
      SND.sfx('jump');
      burst(p.x + p.w / 2, p.y + p.h, 4, [SPR.P.lvio, SPR.P.pvio], 60);
    }
    if (!inp.jump && p.vy < -JUMP_CUT) p.vy = -JUMP_CUT;
    p.vy += GRAV * dt;
    if (p.vy > MAX_FALL) p.vy = MAX_FALL;
    moveBody(p, dt);
    /* падение в провал */
    if (p.y > H + 24) { hurtPlayer(p, p.x); }
  }
}

/* ── помидоры и черви ────────────────────────────────────────── */
function groundAhead(t, dir) {
  const c = Math.floor((t.x + (dir > 0 ? t.w + 2 : -2)) / TILE);
  const r = Math.floor((t.y + t.h + 2 - PY) / TILE);
  return solidTile(c, r) || oneWayTile(c, r);
}

function updateTomatoes(dt) {
  const alive = game.players.filter(p => !p.dead);
  for (let i = game.tomatoes.length - 1; i >= 0; i--) {
    const t = game.tomatoes[i];
    if (t.dead) { game.tomatoes.splice(i, 1); continue; }
    t.anim += dt;
    if (t.cool > 0) t.cool -= dt;
    /* цель рядом? */
    let tgt = null, bd = 1e9;
    for (const p of alive) {
      const d = Math.abs(p.x + p.w / 2 - (t.x + t.w / 2));
      if (d < 110 && Math.abs(p.y - t.y) < 56 && d < bd) { bd = d; tgt = p; }
    }
    if (t.throwT > 0) {
      t.throwT -= dt;
      t.vx = 0;
      if (t.throwT <= 0 && tgt) {
        const dir = Math.sign(tgt.x - t.x) || t.face;
        t.face = dir;
        game.worms.push({ x: t.x + 12 + dir * 10, y: t.y + 2, vx: dir * 135, vy: -190, t: 0, life: 4 });
        SND.sfx('throw');
        t.cool = 2.4;
      }
    } else if (tgt && t.cool <= 0) {
      t.throwT = 0.45;
    } else {
      /* патруль: ходит вокруг дома, разворачивается у края/стены */
      if (t.vx === 0) t.face = -1;
      t.vx = t.face * 38;
      const off = Math.abs(t.x - t.homeX);
      if (off > 48 || !groundAhead(t, t.face > 0 ? 1 : -1)) t.face = -t.face;
    }
    t.vy += GRAV * dt;
    if (t.vy > MAX_FALL) t.vy = MAX_FALL;
    moveBody(t, dt);
    /* столкновение с игроками */
    for (const p of alive) {
      if (rectHit(p, t)) {
        if (p.vy > 60 && p.y + p.h - 14 <= t.y) {
          /* топтан! */
          t.dead = true;
          game.score += 100;
          SND.sfx('splat');
          burst(t.x + 12, t.y + 10, 16, [SPR.P.red, SPR.P.dred, '#ff6677', SPR.P.weedL], 130);
          p.vy = -320;
          game.shake = 0.15;
        } else {
          hurtPlayer(p, t.x + 12);
        }
      }
    }
  }
  /* черви */
  for (let i = game.worms.length - 1; i >= 0; i--) {
    const w = game.worms[i];
    w.t += dt; w.life -= dt;
    w.vy += 900 * dt;
    w.x += w.vx * dt; w.y += w.vy * dt;
    const c = Math.floor((w.x + 7) / TILE), r = Math.floor((w.y + 4 - PY) / TILE);
    let hit = w.life <= 0 || w.y > H + 16 || solidTile(c, r);
    for (const p of alive) {
      if (!hit && rectHit(p, { x: w.x, y: w.y, w: 14, h: 8 })) {
        hurtPlayer(p, w.x);
        hit = true;
      }
    }
    if (hit) {
      burst(w.x + 7, w.y + 4, 6, [SPR.P.pink, SPR.P.dmag], 80);
      game.worms.splice(i, 1);
    }
  }
}

function rectHit(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/* ── босс ────────────────────────────────────────────────────── */
function bossApi() {
  return {
    players: game.players.filter(p => !p.dead),
    bossX: game.boss ? game.boss.x + 24 : 0,
    arena: { x0: game.lv.arenaStart * TILE, x1: (game.lv.arenaStart + 16) * TILE },
    spawnShot(x, y, vx, vy, kind) {
      game.shots.push({ x, y, vx, vy, kind, life: 3.5 });
    },
    sfx: n => SND.sfx(n),
    burst: (x, y, n, c, s) => burst(x, y, n, c, s),
    t: game.t,
  };
}

function updateBoss(dt) {
  const b = game.boss;
  if (!b) return;
  if (game.bossIntro > 0) { game.bossIntro -= dt; return; }
  if (!b.alive) return;
  BOSSAI.update(b, dt, bossApi());
  /* топтан по боссу */
  for (const p of game.players) {
    if (p.dead) continue;
    if (rectHit(p, b)) {
      if (p.vy > 60 && p.y + p.h - 16 <= b.y) {
        b.hp -= STOMP_DMG;
        b.hitT = 0.35;
        p.vy = -340;
        game.shake = 0.25;
        SND.sfx('bosshit');
        burst(b.x + 24, b.y + 8, 10, [SPR.P.mag, SPR.P.white, SPR.P.yel], 110);
        if (b.hp <= 0) killBoss();
      } else if (p.hurtT <= 0) {
        hurtPlayer(p, b.x + 24);
      }
    }
  }
  /* снаряды босса */
  for (let i = game.shots.length - 1; i >= 0; i--) {
    const s = game.shots[i];
    if (s.kind === 'seed' || s.kind === 'leaf') s.vy += 800 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.life -= dt;
    const c = Math.floor((s.x + 4) / TILE), r = Math.floor((s.y + 4 - PY) / TILE);
    let hit = s.life <= 0 || s.y > H + 16 || solidTile(c, r);
    for (const p of game.players) {
      if (!p.dead && !hit && rectHit(p, { x: s.x, y: s.y, w: 8, h: 8 })) {
        hurtPlayer(p, s.x);
        hit = true;
      }
    }
    if (hit) {
      burst(s.x + 4, s.y + 4, 5, shotColors(s.kind), 70);
      game.shots.splice(i, 1);
    }
  }
}

function shotColors(kind) {
  return kind === 'seed' ? [SPR.P.dyel, '#33aa44']
    : kind === 'leaf' ? ['#33cc55', '#22aa44']
    : kind === 'beam' ? [SPR.P.yel, '#ffff88']
    : kind === 'sting' ? [SPR.P.pink, SPR.P.red]
    : [SPR.P.lvio, SPR.P.mag];
}

function killBoss() {
  const b = game.boss;
  b.alive = false;
  game.score += 800;
  game.doorOpen = true;
  game.shake = 0.5;
  SND.sfx('bossdie');
  burst(b.x + 24, b.y + 20, 40, [SPR.P.red, SPR.P.yel, SPR.P.white, SPR.P.cyan, SPR.P.mag], 160);
  msg('БОСС ПОВЕРЖЕН! ДВЕРЬ ОТКРЫТА →', 3);
  setTrack('level');
}

/* ── пикапы, флаги, дверь ────────────────────────────────────── */
function updatePickups(dt) {
  for (let i = game.pickups.length - 1; i >= 0; i--) {
    const pk = game.pickups[i];
    pk.t += dt;
    for (const p of game.players) {
      if (p.dead) continue;
      if (rectHit(p, { x: pk.x - 2, y: pk.y - 2, w: 16, h: 18 })) {
        if (pk.kind === 'snow') {
          game.score += 50;
          SND.sfx('pickup');
          burst(pk.x + 6, pk.y + 6, 8, [SPR.P.cyan, SPR.P.white], 90);
        } else {
          game.lives = Math.min(5, game.lives + 1);
          SND.sfx('oneUp');
          msg('+1 ЖИЗНЬ!', 1.5);
          burst(pk.x + 6, pk.y + 8, 14, [SPR.P.mag, SPR.P.white, SPR.P.yel], 110);
        }
        game.pickups.splice(i, 1);
        break;
      }
    }
  }
  /* чекпойнты */
  for (const f of game.flags) {
    if (f.on) continue;
    for (const p of game.players) {
      if (!p.dead && rectHit(p, { x: f.x, y: f.y, w: 12, h: 36 })) {
        f.on = true;
        game.checkpoint = { x: f.x - 4, y: FLOOR_Y - HERO_H };
        SND.sfx('select');
        msg('ЧЕКПОЙНТ!', 1.2);
        break;
      }
    }
  }
  /* дверь: все живые игроки должны войти */
  if (game.doorOpen) {
    const alive = game.players.filter(p => !p.dead);
    let all = alive.length > 0;
    for (const p of alive) {
      if (rectHit(p, { x: game.door.x, y: game.door.y, w: 16, h: 36 })) p.inDoorT += dt;
      else p.inDoorT = 0;
      if (p.inDoorT < 0.5) all = false;
    }
    if (all) {
      game.score += 200;
      SND.sfx('door');
      if (game.level >= KQ.LEVELS.length - 1) {
        game.state = 'win';
        setTrack('win');
      } else {
        loadLevel(game.level + 1);
        game.state = 'intro';
        game.introT = 2.6;
        setTrack('level');
      }
    }
  }
}

/* ── камера ──────────────────────────────────────────────────── */
function updateCamera(dt) {
  const Wpx = game.lv.width * TILE;
  let target;
  if (game.boss && game.boss.alive || game.bossIntro > 0) {
    target = game.lv.arenaStart * TILE;             // арена = ровно экран
  } else {
    const alive = game.players.filter(p => !p.dead);
    const cxp = alive.length ? alive.reduce((s, p) => s + p.x, 0) / alive.length : game.players[0].x;
    target = cxp - 128 + 20;
  }
  target = clamp(target, 0, Math.max(0, Wpx - W));
  game.camX += (target - game.camX) * Math.min(1, dt * 6);
  /* игроки не могут разойтись за экран */
  for (const p of game.players) {
    if (p.dead) continue;
    p.x = clamp(p.x, game.camX + 2, game.camX + W - p.w - 2);
  }
}

/* ── триггер босса ───────────────────────────────────────────── */
function checkBossTrigger() {
  if (game.boss || game.doorOpen) return;
  const triggerX = game.lv.arenaStart * TILE + 24;
  for (const p of game.players) {
    if (!p.dead && p.x + p.w > triggerX) {
      game.boss = BOSSAI.make(game.level, game.lv.spawns.boss);
      game.bossIntro = 2.6;
      setTrack('boss');
      msg(game.boss.name + ': «' + game.boss.taunt + '»', 2.6);
      break;
    }
  }
}

/* ── общий апдейт мира ───────────────────────────────────────── */
function updateWorld(dt) {
  if (game.shake > 0) game.shake -= dt;
  if (game.msg) { game.msg.t -= dt; if (game.msg.t <= 0) game.msg = null; }
  updatePlayers(dt);
  updateTomatoes(dt);
  updateBoss(dt);
  updatePickups(dt);
  checkBossTrigger();
  updateCamera(dt);
  updateParticles(dt);
}

/* ── HUD ─────────────────────────────────────────────────────── */
function drawHeart(x, y, on) {
  const c = on ? SPR.P.red : '#331122';
  cx.fillStyle = c;
  cx.fillRect(x + 1, y, 3, 2); cx.fillRect(x + 6, y, 3, 2);
  cx.fillRect(x, y + 2, 10, 3);
  cx.fillRect(x + 1, y + 5, 8, 2);
  cx.fillRect(x + 2, y + 7, 6, 2);
  cx.fillRect(x + 3, y + 9, 4, 1);
}

function text(str, x, y, col, size, align) {
  cx.font = 'bold ' + (size || 8) + 'px "Courier New",monospace';
  cx.textAlign = align || 'left';
  cx.textBaseline = 'top';
  cx.fillStyle = '#000000';
  cx.fillText(str, x + 1, y + 1);
  cx.fillStyle = col;
  cx.fillText(str, x, y);
}

function drawHUD() {
  cx.fillStyle = '#12041f';
  cx.fillRect(0, 0, W, HUD);
  cx.fillStyle = SPR.P.dmag;
  cx.fillRect(0, HUD - 1, W, 1);
  for (let i = 0; i < Math.max(3, game.lives); i++) drawHeart(4 + i * 13, 3, i < game.lives);
  text(String(game.score).padStart(6, '0'), W - 4, 4, SPR.P.cyan, 8, 'right');
  if (game.boss && game.boss.alive) {
    const b = game.boss;
    text(b.name, W / 2, 1, SPR.P.yel, 8, 'center');
    const bw = 120, bx = W / 2 - bw / 2;
    cx.fillStyle = '#331133'; cx.fillRect(bx, 9, bw, 5);
    cx.fillStyle = SPR.P.mag; cx.fillRect(bx, 9, Math.max(0, bw * b.hp / b.maxHp), 5);
    cx.fillStyle = SPR.P.white; cx.fillRect(bx, 9, Math.max(0, bw * b.hp / b.maxHp), 1);
  } else {
    text('У' + (game.level + 1) + ' ' + KQ.LEVELS[game.level].name, W / 2, 4, SPR.P.lvio, 8, 'center');
  }
}

/* ── рендер мира ─────────────────────────────────────────────── */
function drawWorld() {
  const shx = game.shake > 0 ? (Math.random() - 0.5) * 6 : 0;
  const shy = game.shake > 0 ? (Math.random() - 0.5) * 4 : 0;
  SPR.bg(cx, game.camX, game.t);
  cx.save();
  cx.translate(Math.round(-game.camX + shx), Math.round(shy));
  SPR.tiles(cx, game.lv.grid, game.camX);
  for (const f of game.flags) SPR.flag(cx, f, f.on, game.t);
  SPR.door(cx, game.door, game.doorOpen, game.t);
  for (const pk of game.pickups) {
    if (pk.kind === 'snow') SPR.snowflake(cx, pk, game.t);
    else SPR.ball(cx, pk, game.t);
  }
  for (const t of game.tomatoes) SPR.tomato(cx, t);
  for (const w of game.worms) SPR.worm(cx, w);
  if (game.boss) SPR.boss(cx, game.boss);
  for (const p of game.players) {
    if (p.dead) continue;
    SPR.hero(cx, p);
    if (game.mode === 1) {
      text('P' + p.variant, p.x + 14, p.y - 9, p.variant === 1 ? SPR.P.cyan : SPR.P.mag, 7);
    }
  }
  for (const s of game.shots) {
    const cols = shotColors(s.kind);
    cx.fillStyle = cols[0];
    cx.fillRect(Math.round(s.x), Math.round(s.y), 8, 8);
    cx.fillStyle = cols[1];
    cx.fillRect(Math.round(s.x) + 2, Math.round(s.y) + 2, 4, 4);
  }
  for (const p of game.particles) SPR.particle(cx, p);
  cx.restore();
  SPR.snow(cx, game.t);
  drawHUD();
  if (game.msg) {
    text(game.msg.text, W / 2, H - 14, SPR.P.yel, 8, 'center');
  }
  if (game.bossIntro > 0 && game.boss) {
    cx.fillStyle = 'rgba(10,1,24,0.55)';
    cx.fillRect(0, 60, W, 60);
    text('БОСС: ' + game.boss.name, W / 2, 70, SPR.P.mag, 12, 'center');
    text('«' + game.boss.taunt + '»', W / 2, 92, SPR.P.pvio, 8, 'center');
  }
  if (game.paused) {
    cx.fillStyle = 'rgba(10,1,24,0.7)';
    cx.fillRect(0, 0, W, H);
    text('ПАУЗА', W / 2, 70, SPR.P.cyan, 16, 'center');
    text('P / ESC — продолжить', W / 2, 100, SPR.P.lvio, 8, 'center');
  }
}

/* ── экраны: титул, интро, финалы ────────────────────────────── */
function drawTitle() {
  SPR.bg(cx, game.t * 20, game.t);
  /* герой крупным планом — слева внизу */
  cx.save();
  cx.translate(12, 96);
  cx.scale(2, 2);
  SPR.hero(cx, { x: 0, y: 0, vx: 0, vy: 0, onGround: true, face: 1, anim: game.t, variant: 1, hurtT: 0 });
  cx.restore();
  /* помидор — под заголовком */
  cx.save();
  cx.translate(112, 62);
  cx.scale(1.4, 1.4);
  SPR.tomato(cx, { x: 0, y: 0, vx: 30, vy: 0, face: -1, anim: game.t, throwT: 0, onGround: true });
  cx.restore();

  text('НОВОГОДНЯЯ', W / 2, 14, SPR.P.mag, 16, 'center');
  text('КАРТОШКА', W / 2, 32, SPR.P.yel, 16, 'center');
  text('СОРАНЯКОВЫЙ ПОХОД', W / 2, 52, SPR.P.cyan, 8, 'center');

  const items = ['ОДИН ИГРОК', 'КООПЕРАТИВ НА ДВОИХ'];
  for (let i = 0; i < 2; i++) {
    const sel = game.menu === i;
    text((sel ? '► ' : '   ') + items[i], W - 16, 118 + i * 14, sel ? SPR.P.white : SPR.P.lvio, 9, 'right');
  }
  text('←→ выбор · ПРЫЖОК/СТАРТ — начать', W - 16, 154, SPR.P.pvio, 7, 'right');
  text('P1: WASD+Пробел · P2: стрелки+Enter', W - 16, 166, SPR.P.dmag, 7, 'right');
  text('геймпад 1 → P1 · геймпад 2 → P2', W - 16, 178, SPR.P.lvio, 7, 'right');
  SPR.snow(cx, game.t);
}

function menuMove(dir) {
  game.menu = (game.menu + dir + 2) % 2;
  SND.sfx('select');
}
function menuConfirm() {
  if (game.state === 'title') { startGame(game.menu); return; }
  if (game.state === 'over' || game.state === 'win') { game.state = 'title'; game.track = ''; setTrack('title'); }
}

function drawIntro() {
  drawWorld();
  cx.fillStyle = 'rgba(10,1,24,0.75)';
  cx.fillRect(0, 0, W, H);
  text('УРОВЕНЬ ' + (game.level + 1), W / 2, 56, SPR.P.cyan, 12, 'center');
  text(KQ.LEVELS[game.level].name, W / 2, 76, SPR.P.yel, 14, 'center');
  text('БОСС: ' + KQ.BOSSES[game.level].name, W / 2, 100, SPR.P.mag, 9, 'center');
  text('ЖИЗНЕЙ: ' + game.lives, W / 2, 120, SPR.P.red, 8, 'center');
}

function drawOver() {
  SPR.bg(cx, game.camX, game.t);
  text('ИГРА ОКОНЧЕНА', W / 2, 60, SPR.P.red, 16, 'center');
  text('СОРНЯКИ ПОБЕДИЛИ...', W / 2, 86, SPR.P.lvio, 8, 'center');
  text('ОЧКИ: ' + game.score, W / 2, 106, SPR.P.cyan, 10, 'center');
  text('ПРЫЖОК / СТАРТ — в меню', W / 2, 140, SPR.P.pvio, 8, 'center');
  SPR.snow(cx, game.t);
}

function drawWin() {
  SPR.bg(cx, game.t * 30, game.t);
  if (Math.random() < 0.15) {
    burst(Math.random() * W, 40 + Math.random() * 80, 12,
      [SPR.P.mag, SPR.P.yel, SPR.P.cyan, SPR.P.white], 130);
  }
  text('ПОБЕДА!', W / 2, 44, SPR.P.yel, 20, 'center');
  text('КАРТОШКА СПАСЛА НОВЫЙ ГОД', W / 2, 74, SPR.P.mag, 9, 'center');
  text('Все 8 боссов повержены!', W / 2, 92, SPR.P.cyan, 8, 'center');
  text('ОЧКИ: ' + game.score, W / 2, 112, SPR.P.white, 10, 'center');
  for (const p of game.particles) SPR.particle(cx, p);
  text('ПРЫЖОК / СТАРТ — в меню', W / 2, 150, SPR.P.pvio, 8, 'center');
  SPR.snow(cx, game.t);
}

/* ── главный цикл ────────────────────────────────────────────── */
let lastT = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
  lastT = ts;
  pollGamepads();

  const gpStartEdge = gp.start && !gp.startPrev;
  const gp2StartEdge = gp2.start && !gp2.startPrev;
  const gpJumpEdge = gp.jump && !gp.jumpPrev;
  const gp2JumpEdge = gp2.jump && !gp2.jumpPrev;
  gp.startPrev = gp.start; gp.jumpPrev = gp.jump;

  if (game.state === 'title') {
    if (keys['ArrowLeft'] || gp.left) { if (!titleMovePrev) menuMove(-1); titleMovePrev = true; }
    else titleMovePrev = false;
    if (keys['ArrowRight'] || gp.right) { if (!titleMoveRPrev) menuMove(1); titleMoveRPrev = true; }
    else titleMoveRPrev = false;
    if ((keys['Space'] || keys['Enter'] || gpJumpEdge || gp2JumpEdge || gpStartEdge || gp2StartEdge) && !titleConfirmPrev) {
      titleConfirmPrev = true;
      menuConfirm();
    } else if (!(keys['Space'] || keys['Enter'] || gp.jump || gp2.jump || gp.start || gp2.start)) {
      titleConfirmPrev = false;
    }
    drawTitle();
  } else if (game.state === 'intro') {
    game.t += dt;
    game.introT -= dt;
    updateParticles(dt);
    if (game.introT <= 0) game.state = 'play';
    drawIntro();
  } else if (game.state === 'play') {
    if (gpStartEdge || gp2StartEdge || keys['KeyP'] && !pausePrev) togglePause();
    if (keys['Escape'] && !escPrev) togglePause();
    pausePrev = !!keys['KeyP']; escPrev = !!keys['Escape'];
    if (!game.paused) {
      updateWorld(dt);
      if (game.state !== 'play') { /* мог стать over/win */ }
    }
    drawWorld();
  } else if (game.state === 'over' || game.state === 'win') {
    updateParticles(dt);
    game.t += dt;
    if ((keys['Space'] || keys['Enter'] || gpJumpEdge || gp2JumpEdge || gpStartEdge || gp2StartEdge) && !endConfirmPrev) {
      endConfirmPrev = true;
      menuConfirm();
    } else if (!(keys['Space'] || keys['Enter'] || gp.jump || gp2.jump || gp.start || gp2.start)) {
      endConfirmPrev = false;
    }
    if (game.state === 'over') drawOver(); else drawWin();
  }
  requestAnimationFrame(frame);
}
let titleMovePrev = false, titleMoveRPrev = false, titleConfirmPrev = false, endConfirmPrev = false;
let pausePrev = false, escPrev = false;

/* ── масштабирование ─────────────────────────────────────────── */
function resize() {
  const aw = window.innerWidth || W, ah = window.innerHeight || H;
  const portrait = ah >= aw;
  const reserve = (IS_TOUCH && portrait) ? Math.min(120, Math.round(ah * 0.24)) : 0;
  document.body.style.paddingBottom = reserve ? reserve + 'px' : '';
  const scale = Math.max(0.25, Math.min(aw / W, (ah - reserve) / H));
  const cw = Math.round(W * scale), ch = Math.round(H * scale);
  cv.style.width = cw + 'px';
  cv.style.height = ch + 'px';
  const wrap = document.getElementById('wrap');
  if (wrap) { wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px'; }
}
window.addEventListener('resize', resize);

/* ── тестовый API ────────────────────────────────────────────── */
window.__kqGame = game;          // для e2e-тестов
window.__test = {
  state: () => ({
    state: game.state, paused: game.paused, mode: game.mode, menu: game.menu,
    level: game.level, lives: game.lives, score: game.score, t: game.t,
    camX: game.camX, doorOpen: game.doorOpen,
    players: game.players.map(p => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, dead: p.dead, variant: p.variant })),
    tomatoes: game.tomatoes.length, worms: game.worms.length,
    boss: game.boss ? { name: game.boss.name, hp: game.boss.hp, maxHp: game.boss.maxHp, alive: game.boss.alive, x: game.boss.x, y: game.boss.y } : null,
    particles: game.particles.length,
  }),
  start: (mode) => startGame(mode || 0),
  setLevel: (li) => { loadLevel(li); game.state = 'play'; },
  setHero: (x, y) => { const p = game.players[0]; p.x = x; p.y = y; p.vx = 0; p.vy = 0; },
  setHero2: (x, y) => { const p = game.players[1]; if (p) { p.x = x; p.y = y; p.vx = 0; p.vy = 0; } },
  killBoss: () => { if (game.boss) { game.boss.hp = 0; killBoss(); } },
  pacify: () => {
    game.tomatoes.length = 0; game.worms.length = 0; game.shots.length = 0;
    if (game.boss) { game.boss.alive = false; game.doorOpen = true; }
  },
  press: (code) => { keys[code] = true; },
  release: (code) => { keys[code] = false; },
  errors: [],
};
window.addEventListener('error', e => { window.__test.errors.push(String(e.message)); });

/* ── старт ───────────────────────────────────────────────────── */
resize();
game.lv = KQ.genLevel(0);          // фон титула показывает уровень 1
game.camX = 0;
requestAnimationFrame(frame);