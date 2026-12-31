/* ═══════════════════════════════════════════════════════════════
    «БАСКЕТБОЛ ДЕДА МОРОЗА» — движок.

    Дворовый баскетбол «один на один» на полплощадки с кольцом сверху.
    Дед Мороз (игрок) против шести соперников по порядку: Снеговик,
    Заяц, Волк, Леший, Медведь и Санта-Клаус. Победил — идём дальше,
    проиграли — мгновенный реванш. В финале — церемония чемпиона.

    Механика владения: на нападении A/Пробел держать — шкала броска
    (отпускают в зелёной зоне), F — финт-рывок; на защите A — поднять
    руки (мешает броску, открывает блок), F — перехват или блок летящего
    мяча. Забитое наполняет «Жар»: окно точности шире, мяч горит,
    броски +1 очко. После перехвата/подбора из-под коль — мяч надо
    вывести за дугу, иначе бросок не считается.

    Управление: стрелки/WASD — восемь направлений · A/Пробел — бросок/руки
    · F/X — перехват/блок/финт · Enter — старт · P/Esc — пауза · M — звук
    · геймпад: стик/D-pad — ходьба, A — главное действие, B — вторичное,
    Start — старт/пауза · телефон: единый геймпад каталога.
    ═══════════════════════════════════════════════════════════════ */
'use strict';

const LV = window.VD_LEVELS;
const GEO = LV.GEO, SHOT = LV.SHOT, OPPS = LV.OPPONENTS;
const W = GEO.W, H = GEO.H;

/* seeded RNG: игра и тесты видят одинаковые отскоки, если задан сид */
let R = Math.random;
function reseed(s) {
  if (s === null || s === undefined) { R = Math.random; return; }
  let x = (s | 0) || 1;
  R = function () { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rnd(a, b) { return a + R() * (b - a); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function lerp(a, b, u) { return a + (b - a) * u; }

const cv = document.getElementById('c');
const cx = cv.getContext('2d');
cv.width = W; cv.height = H;
cx.imageSmoothingEnabled = false;

/* ── состояние ───────────────────────────────────────────────── */
const game = {
  state: 'title',            // title | help | vs | play | victory | defeat | ceremony
  menu: 0, paused: false, frozen: false,
  level: 0, scoreP: 0, scoreA: 0, target: OPPS[0].target, foulsP: 0,
  off: 'p', clock: 0, checkT: 0, cleared: true,
  streakP: 0, bestStreak: 0, heat: 0, hotT: 0,
  total: 0, best: 0, losses: 0, champion: false, clean: true,
  hero: null, rival: null, ball: null, opp: OPPS[0],
  parts: [], pops: [], ringsFx: [], netT: 0, boardFlash: 0,
  t: 0, shake: 0, flash: 0, msg: null, endT: 0, vsT: 0, cerT: 0,
  hint: null, hintT: 0, whistleT: 0, tickAt: 9,
  track: '',
};

try { game.best = +localStorage.getItem('vdysku-best') || 0; } catch (e) { game.best = 0; }
try { game.champion = !!localStorage.getItem('vdysku-champion'); } catch (e) { game.champion = false; }

/* ── ввод ────────────────────────────────────────────────────── */
const keys = {};
const IS_TOUCH = (() => {
  const q = /[?&]touch=(1|0)/.exec(location.search);
  if (q) return q[1] === '1';
  return (window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints || 0) > 0;
})();

let gp = { up: false, down: false, left: false, right: false, act: false, act2: false, start: false, ax: 0, ay: 0, prev: {} };
const GP_DEAD = 0.35;

function pollGamepad() {
  if (!document.hasFocus()) { clearPad(); return; }
  const pads = (navigator.getGamepads && navigator.getGamepads()) || [];
  let pad = null;
  for (const p of pads) if (p && p.connected) { pad = p; break; }
  if (!pad) { clearPad(); return; }
  const b = (i) => pad.buttons.length > i && pad.buttons[i].pressed;
  const ax = pad.axes || [], a0 = ax[0] || 0, a1 = ax[1] || 0;
  const cur = {
    left: a0 < -GP_DEAD || b(14), right: a0 > GP_DEAD || b(15),
    up: a1 < -GP_DEAD || b(12), down: a1 > GP_DEAD || b(13),
    act: b(0) || b(2) || b(7), act2: b(1) || b(3) || b(6), start: b(9),
    ax: Math.abs(a0) > GP_DEAD ? a0 : 0, ay: Math.abs(a1) > GP_DEAD ? a1 : 0,
  };
  if ((cur.start && !gp.prev.start) || (cur.act && !gp.prev.act && game.state !== 'play')) onConfirm();
  if (cur.act2 && !gp.prev.act2) actionB();
  /* отпускание A на нападении — это бросок */
  if (game.state === 'play' && gp.prev.act && !cur.act && game.hero && game.hero.charge) releaseCharge();
  gp = { ...cur, prev: cur };
}
function clearPad() {
  gp = { up: false, down: false, left: false, right: false, act: false, act2: false, start: false, ax: 0, ay: 0, prev: {} };
}

function moveAxis() {
  const held = (list) => list.some((c) => keys[c]);
  let mx = (held(['KeyD', 'ArrowRight']) || gp.right ? 1 : 0) - (held(['KeyA', 'ArrowLeft']) || gp.left ? 1 : 0);
  let my = (held(['KeyS', 'ArrowDown']) || gp.down ? 1 : 0) - (held(['KeyW', 'ArrowUp']) || gp.up ? 1 : 0);
  if (gp.ax || gp.ay) { mx = gp.ax; my = gp.ay; }
  const l = Math.hypot(mx, my) || 1;
  return { x: mx / l, y: my / l, any: !!(mx || my) };
}
const shootHeld = () => keys.Space || keys.KeyJ || gp.act;

function releaseKeys() {
  for (const k in keys) keys[k] = false;
  clearPad();
  if (game.hero && game.hero.charge) cancelCharge(game.hero);
}

addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'Enter') onConfirm();
  if ((e.code === 'Space' || e.code === 'KeyJ') && game.state !== 'play') onConfirm();
  if (e.code === 'KeyF' || e.code === 'KeyX') actionB();
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if ((e.code === 'Space' || e.code === 'KeyJ') && game.hero && game.hero.charge) releaseCharge();
});
addEventListener('blur', releaseKeys);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  releaseKeys();
  if (game.state === 'play' && !game.paused) togglePause();
});
document.addEventListener('pointerdown', () => { SND.init(); });
cv.addEventListener('pointerdown', (e) => {
  SND.init();
  if (e.pointerType !== 'mouse' || IS_TOUCH) onConfirm();
});
addEventListener('contextmenu', (e) => e.preventDefault());

function toggleMute() {
  SND.setMuted(!SND.isMuted());
  game.msg = { text: SND.isMuted() ? 'ЗВУК ВЫКЛ (M)' : 'ЗВУК ВКЛ', t: 1.4 };
}
function togglePause() {
  if (game.state !== 'play') return;
  game.paused = !game.paused;
  if (game.hero && game.hero.charge) cancelCharge(game.hero);
  SND.sfx('select');
}
function onConfirm() {
  SND.init();
  if (game.state === 'title') {
    if (game.menu === 0) startRun();
    else { game.state = 'help'; SND.sfx('select'); }
  } else if (game.state === 'help') {
    game.state = 'title'; game.menu = 0; SND.sfx('select');
  } else if (game.state === 'vs') {
    beginPlay();
  } else if (game.state === 'victory') {
    if (game.endT > 0.9) nextLevel();
  } else if (game.state === 'defeat') {
    if (game.endT > 0.9) {
      if (game.defOpt === 1) backToTitle();
      else startMatch(game.level);
    }
  } else if (game.state === 'ceremony') {
    if (game.cerT > 1.2) backToTitle();
  }
}
let titlePrev = { up: false, down: false, left: false, right: false };
let defeatPrev = { up: false, down: false };
function titleNav(d) {
  game.menu = (game.menu + d + 2) % 2;
  SND.sfx('select');
}

/* ── персонажи и матчи ──────────────────────────────────────── */
function makeFighter(kind, isHero) {
  return {
    kind, hero: !!isHero, x: 160, y: 200, face: 1, anim: 0, moving: 0, scale: 1,
    armUp: false, dashT: 0, dashVX: 0, dashVY: 0, cdB: 0, pickCd: 0,
    charge: null, shootPose: 0, celebrate: 0, stumble: 0, jukeImmT: 0, stealImmT: 0,
    ai: null,
  };
}
function oppStats() { return game.opp.stats; }

function startRun() {
  game.total = 0; game.losses = 0; game.clean = true;
  reseed(null);
  startMatch(0);
  SND.sfx('start');
}

function startMatch(li) {
  game.level = clamp(li | 0, 0, OPPS.length - 1);
  game.opp = OPPS[game.level];
  game.target = game.opp.target;
  game.scoreP = 0; game.scoreA = 0; game.foulsP = 0;
  game.streakP = 0; game.bestStreak = 0; game.heat = 0; game.hotT = 0;
  game.hero = makeFighter('ded', true);
  game.rival = makeFighter(game.opp.kind, false);
  game.rival.scale = game.opp.stats.scale;
  game.rival.ai = { mode: 'idle', tx: 160, ty: 200, planT: 0, chargeT: 0, q: 0.5, stealT: rnd(0.6, 1.4), armT: 0 };
  game.ball = { mode: 'hold', x: 160, y: 200, z: 12, vx: 0, vy: 0, vz: 0, spin: 0, owner: 'p',
    flight: null, dribbleT: 0, trail: [], pickCdP: 0, pickCdA: 0 };
  game.pops.length = 0; game.parts.length = 0; game.ringsFx.length = 0;
  game.paused = false; game.frozen = false;
  game.defOpt = 0; game.forceSteal = false;
  game.state = 'vs'; game.vsT = 0;
  sideOut('p', 'start');
  setTrack('game1', true);
}

function beginPlay() {
  if (game.state !== 'vs') return;
  game.state = 'play';
  setTrack(game.opp.track);
}

function nextLevel() {
  if (game.level >= OPPS.length - 1) {
    game.state = 'ceremony'; game.cerT = 0;
    game.champion = true;
    saveBest();
    try { localStorage.setItem('vdysku-champion', '1'); } catch (e) {}
    SND.play('ceremony'); game.track = 'ceremony';
    SND.sfx('fanfare');
  } else {
    startMatch(game.level + 1);
  }
}

function backToTitle() {
  game.state = 'title'; game.menu = 0;
  saveBest();
  setTrack('title');
}

function saveBest() {
  if (game.total > game.best) {
    game.best = game.total;
    try { localStorage.setItem('vdysku-best', String(game.best)); } catch (e) {}
  }
}

function setTrack(name, force) {
  if (game.track === name && !force) return;
  game.track = name;
  SND.play(name);
}

function setHint(text, t) { if (text) { game.hint = text; game.hintT = t || 3; } }
function pop(text, x, y, color, size) {
  game.pops.push({ text, x, y, t: 0, life: 1.35, color: color || '#fff', size: size || 8 });
}
function burst(x, y, n, color, spd, up) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), v = rnd(spd * 0.35, spd);
    game.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (up || 0), t: 0,
      life: rnd(0.35, 0.9), color, sz: rnd(1.5, 3.5) });
  }
}
function ring(x, y, color, r0, r1, life) {
  game.ringsFx.push({ x, y, t: 0, life: life || 0.45, r0: r0 || 2, r1: r1 || 26, color });
}
function whistle(n) { game.whistleT = 0.45; SND.sfx(n > 1 ? 'whistle' : 'whistle1'); }

/* ── владение ────────────────────────────────────────────────── */
function formation(to) {
  game.hero.x = 160 + rnd(-26, 26); game.hero.y = to === 'p' ? 216 : 104;
  game.rival.x = 160 + rnd(-20, 20); game.rival.y = to === 'p' ? 104 : 216;
}

/* «чек»: передаём мяч команде to и строимся заново */
function sideOut(to, reason) {
  game.off = to;
  game.clock = game.opp.clock;
  game.tickAt = 9;
  game.cleared = true;
  game.checkT = 0.85;
  game.hero.charge = null; game.rival.charge = null;
  game.hero.armUp = false; game.rival.armUp = false;
  game.hero.pickCd = 0; game.rival.pickCd = 0;
  game.rival.ai.mode = 'idle'; game.rival.ai.planT = 0;
  formation(to);
  game.ball.mode = 'hold'; game.ball.owner = to; game.ball.flight = null;
  game.ball.x = (to === 'p' ? game.hero : game.rival).x; game.ball.y = (to === 'p' ? game.hero : game.rival).y;
  game.ball.z = 12; game.ball.trail.length = 0;
  if (reason === 'violation' || reason === 'noclear') whistle(1);
}

/* смена владельца «на живую» (перехват/подбор) с правилом дуги */
function changePossession(to, reason) {
  const from = game.off;
  game.off = to;
  game.clock = game.opp.clock; game.tickAt = 9;
  const holder = to === 'p' ? game.hero : game.rival;
  game.cleared = LV.hoopDist(holder.x, holder.y) > GEO.d3r;
  game.ball.mode = 'hold'; game.ball.owner = to; game.ball.flight = null;
  game.ball.x = holder.x; game.ball.y = holder.y; game.ball.z = 12;
  game.ball.trail.length = 0;
  game.hero.charge = null; game.rival.charge = null;
  game.rival.ai.mode = 'idle'; game.rival.ai.planT = 0;
  holder.pickCd = 0.4;
  if (to === 'a') game.streakP = 0;
  if (reason === 'steal') {
    pop('ПЕРЕХВАТ!', holder.x, holder.y - 30, to === 'p' ? '#8dffb0' : '#ff8d8d', 9);
    SND.sfx('steal', to === 'p' ? 1.3 : 0.7);
    whistle(1);
  } else if (reason === 'rebound') {
    pop(to === 'p' ? 'ПОДБОР!' : 'ЩИТ!', holder.x, holder.y - 28, to === 'p' ? '#8dffb0' : '#ff8d8d', 8);
    SND.sfx('steal', 0.9);
  }
  if (!game.cleared) {
    setHint(to === 'p' ? 'ВЫВЕДИ МЯЧ ЗА ДУГУ!' : null, 2.2);
    SND.sfx('buzzer');
  }
  if (from === to) game.clock = Math.max(game.clock, 8);
}

/* ── бросковая математика ───────────────────────────────────── */
function idealFor(d) { return clamp(SHOT.IDEAL0 + d * SHOT.IDEALSPAN, 0.1, SHOT.IDEAL_CAP); }
function defenderOf(who) { return who === 'p' ? game.rival : game.hero; }
/* масштаб именно защитника: большой висит над кольцом сильнее */
function defScale(who) { return who === 'p' ? (game.rival.scale || 1) : 1; }

function contestLevel(who, ch) {
  const def = defenderOf(who);
  const reach = SHOT.CONTEST_R * (0.85 + 0.25 * defScale(who)) * (def.armUp ? 1.25 : 1);
  const dd = dist(def.x, def.y, ch.x, ch.y);
  if (dd > reach) return 0;
  const near = 1 - dd / reach;
  return clamp(near * (0.55 + 0.35 * defScale(who)) * (def.armUp ? 1.15 : 0.9), 0, 1);
}

function startCharge(ch) {
  if (ch.charge) return;
  const d = LV.hoopDist(ch.x, ch.y);
  ch.charge = { t: 0, power: 0, dir: 1, need: idealFor(d), d, is3: d > GEO.d3r,
    tol: game.hotT > 0 && ch === game.hero ? SHOT.TOL_HOT : SHOT.TOL };
  SND.sfx('charge', ch === game.hero ? 1 : 0.8);
}
function updateCharge(ch, dt) {
  const c = ch.charge;
  if (!c) return;
  c.t += dt;
  const spd = 1.5;
  c.power += c.dir * spd * dt;
  if (c.power >= 1) { c.power = 1; c.dir = -1; }
  if (c.power <= 0) { c.power = 0; c.dir = 1; }
  ch.shootPose = Math.min(1, c.t * 4);
}
function cancelCharge(ch) { ch.charge = null; ch.shootPose = 0; }

function releaseCharge() {
  const ch = game.hero;
  if (!ch.charge) return;
  resolveShot('p', ch.charge.power, ch.charge.d);
}

function resolveShot(who, power, d) {
  const ch = who === 'p' ? game.hero : game.rival;
  const ball = game.ball;
  if (game.state !== 'play' || game.checkT > 0) return false;
  if (ball.mode !== 'hold' || ball.owner !== who) return false;
  if (!game.cleared) {
    cancelCharge(ch);
    pop('НЕТ КЛИРЕНСА!', ch.x, ch.y - 28, '#ffd94a', 8);
    sideOut(who, 'noclear');
    return false;
  }
  const is3 = d > GEO.d3r - 2;
  const points = is3 ? 3 : 2;
  const dunk = d < 30 && power < idealFor(d) + 0.14;
  const q = who === 'p'
    ? 1 - clamp(Math.abs(power - idealFor(d)) / (ch.charge ? ch.charge.tol : SHOT.TOL), 0, 1)
    : game.rival.ai.q;
  const c = contestLevel(who, ch);
  const def = defenderOf(who);

  /* блок на-release: защитник поднял руки вплотную */
  const blockReach = SHOT.BLOCK_R * (0.8 + 0.35 * defScale(who)) * (def.armUp ? 1.2 : 1);
  const dd = dist(def.x, def.y, ch.x, ch.y);
  let blocked = false;
  if (dd < blockReach && def.armUp && !dunk) {
    const chance = (1 - dd / blockReach) * (who === 'p' ? 0.62 : 0.32) * (0.7 + 0.5 * defScale(who));
    if (R() < chance) blocked = true;
  }

  cancelCharge(ch);
  ch.shootPose = 1;

  if (blocked) {
    ball.mode = 'loose'; ball.flight = null; ball.owner = null;
    ball.x = ch.x + rnd(-4, 4); ball.y = ch.y - 16; ball.z = 26;
    ball.vx = rnd(-95, 95); ball.vy = rnd(-30, 55); ball.vz = rnd(90, 150);
    ball.pickCdP = 0.2; ball.pickCdA = 0.2;
    game.clock = game.opp.clock; game.tickAt = 9;
    whistle(1);
    SND.sfx('block');
    pop('БЛОК!', def.x, def.y - 34, who === 'p' ? '#ff8d8d' : '#8dffb0', 10);
    if (who === 'a') { game.heat = Math.min(100, game.heat + 20); game.total += 120; }
    if (who === 'p') { game.streakP = 0; game.heat = Math.max(0, game.heat - 12); }
    game.shake = 0.28;
    return true;
  }

  /* вероятность попадания */
  let pMake;
  if (dunk) {
    pMake = (who === 'p' ? 0.92 : 0.55 + 0.4 * oppStats().acc) * (1 - c * (0.55 + 0.45 * defScale(who)));
    if (who === 'p' && q > 0.9 && c < 0.45) pMake = 1;      // данк в такт — всегда
  } else if (who === 'p' && q > 0.93 && c < 0.32) {
    pMake = 1;                                              // идеальная зона — гарантированная «дыска»
  } else if (who === 'p') {
    pMake = clamp((0.1 + 0.92 * q) * (1 - 0.62 * c), 0.02, 0.97);
  } else {
    pMake = clamp((0.06 + 0.9 * q) * (1 - 0.5 * c), 0.02, 0.94);
  }
  const make = R() < pMake;
  const swish = make && q > 0.9 && !dunk;

  /* цель на кольце: попал — в центр, мазал — со смещением */
  const errMag = make ? rnd(0, 3) : rnd(8, 19);
  const errA = make ? rnd(0, 6.28) : (power > idealFor(d) ? rnd(-2.4, -0.7) : rnd(0.7, 2.4));
  ball.mode = 'fly';
  ball.owner = null;
  ball.flight = { who, t: 0, x0: ball.x, y0: ball.y - ball.z, T: SHOT.T0 + d * SHOT.TSPAN,
    tx: GEO.rimX + Math.cos(errA) * errMag * 0.7, ty: GEO.rimY + Math.sin(errA) * errMag * 0.35,
    lift: Math.max(10, SHOT.LIFT0 + d * SHOT.LIFTSPAN + (dunk ? -10 : 0)), make, swish, dunk, is3, points, q };
  ball.trail.length = 0;
  ball.pickCdP = 0.25; ball.pickCdA = 0.25;
  SND.sfx(dunk ? 'dash' : 'shoot', who === 'p' ? 1 : 0.75);
  return true;
}

/* ── исход полёта ───────────────────────────────────────────── */
function scoreThrow(f) {
  const who = f.who;
  const pts = f.points + (game.hotT > 0 && who === 'p' ? 1 : 0);
  if (who === 'p') {
    game.scoreP += pts;
    game.streakP++; game.bestStreak = Math.max(game.bestStreak, game.streakP);
    game.heat = Math.min(100, game.heat + (f.swish ? 46 : 32) + (f.is3 ? 10 : 0));
    if (game.heat >= 100) {
      game.heat = 0; game.hotT = 8;
      SND.sfx('heat');
      setHint('ЖАР! РУКИ ОГОНЬ: ЗОНА ШИРЕ, БРОСОК +1', 2.6);
      ring(GEO.rimX, GEO.rimY, '#ff9a3c', 6, 60, 0.7);
    }
    let gain = Math.round((f.is3 ? 160 : 100) * (f.swish ? 1.5 : 1) * (f.dunk ? 1.4 : 1) * (1 + (game.streakP - 1) * 0.25));
    game.total += gain;
    pop('+' + gain, GEO.rimX + 40, GEO.rimY + 16, '#ffd94a', 7);
    if (game.streakP >= 3) pop('×' + game.streakP + ' ОГОНЬ!', GEO.rimX - 44, GEO.rimY + 16, '#ff9a3c', 8);
  } else {
    game.scoreA += pts;
    game.streakP = 0;
    game.heat = Math.max(0, game.heat - 18);
  }
  game.netT = 0.5; game.boardFlash = 0.3;
  pop(f.dunk ? 'ДАНК!!' : f.swish ? 'В ДЫСКУ!!' : f.is3 ? 'ТРЁХА!' : 'ЕСТЬ!',
    GEO.rimX, GEO.rimY - 28, who === 'p' ? '#8dffb0' : '#ff8d8d', f.swish || f.dunk ? 11 : 9);
  SND.sfx(f.swish ? 'swish' : 'bank', who === 'p' ? 1.15 : 0.85);
  if (f.swish || f.dunk) { burst(GEO.rimX, GEO.rimY + 4, 16, who === 'p' ? '#ffd94a' : '#ff8d8d', 90, 30); game.shake = 0.2; }
  if (f.dunk) whistle(1);

  if (game.scoreP >= game.target || game.scoreA >= game.target) { endMatch(); return; }
  sideOut(who === 'p' ? 'a' : 'p', 'score');
}

function endMatch() {
  const win = game.scoreP > game.scoreA;
  ballDead();
  if (win) {
    game.total += 500 * (game.level + 1);
    saveBest();
    game.state = 'victory'; game.endT = 0;
    SND.play('win'); game.track = 'win';
    SND.sfx('win');
    for (let i = 0; i < 40; i++) burst(rnd(40, 280), rnd(60, 200), 1, ['#ffd94a', '#8dffb0', '#ff8d8d', '#7ecbff'][i % 4], 120, 40);
  } else {
    game.state = 'defeat'; game.endT = 0; game.losses++; game.clean = false;
    SND.sfx('buzzer'); SND.play('lose'); game.track = 'lose';
  }
}

function ballDead() {
  const ball = game.ball;
  ball.mode = 'dead'; ball.flight = null; ball.owner = null;
}

function missToRim(f) {
  const ball = game.ball;
  ball.mode = 'loose'; ball.flight = null; ball.owner = null;
  const side = ball.x <= GEO.rimX ? -1 : 1;
  ball.x = GEO.rimX + rnd(-5, 5); ball.y = GEO.rimY + 3; ball.z = 11;
  ball.vx = side * rnd(25, 85); ball.vy = rnd(18, 70); ball.vz = rnd(60, 130);
  ball.pickCdP = 0.15; ball.pickCdA = 0.15;
  if (f.who === 'p') { game.streakP = 0; game.heat = Math.max(0, game.heat - 12); }
  SND.sfx('rim', rnd(0.85, 1.15));
  setHint(f.who === 'p' ? 'МИМО — БОРИСЬ ЗА ПОДБОР!' : null, 1.8);
}

/* ── подбор ─────────────────────────────────────────────────── */
function grabCheck(ch, team, dt, r) {
  const ball = game.ball;
  if (ch.pickCd > 0) return false;
  if (ball.mode !== 'loose' || ball.z > 34) return false;
  const d = dist(ch.x, ch.y, ball.x, ball.y);
  if (d > (r || SHOT.GRAB_R)) return false;
  const wasOff = game.off;
  changePossession(team, wasOff === team ? 'keep' : 'rebound');
  return true;
}

/* ── кнопка F/X: финт · перехват · блок ────────────────────── */
function actionB() {
  const ch = game.hero;
  if (!ch) return;
  if (game.state !== 'play' || game.paused || game.checkT > 0) return;
  if (ch.cdB > 0) return;
  ch.cdB = 0.55;
  const ball = game.ball;
  const mv = moveAxis();

  /* нападении: финт-рывок */
  if (game.off === 'p' && ball.mode === 'hold' && ball.owner === 'p') {
    const dx = mv.any ? mv.x : (ch.face || 1), dy = mv.any ? mv.y : 0;
    ch.dashT = 0.18; ch.dashVX = dx * 240; ch.dashVY = dy * 190;
    ch.jukeImmT = 0.55;
    if (ch.charge) cancelCharge(ch);
    SND.sfx('dash');
    burst(ch.x, ch.y, 5, '#9fd8ff', 40);
    return;
  }
  /* блок летящего мяча соперника */
  if (ball.mode === 'fly' && ball.flight && ball.flight.who === 'a') {
    const f = ball.flight, u = f.t / f.T;
    const bx = lerp(f.x0, f.tx, u), by = lerp(f.y0, f.ty, u) - ball.z;
    if (u < 0.6 && dist(ch.x, ch.y, bx, by) < SHOT.BLOCK_R + 8) {
      blockShot();
      return;
    }
  }
  /* перехват у соперника с мячом */
  const rv = game.rival;
  if (game.off === 'a' && ball.mode === 'hold' && dist(ch.x, ch.y, rv.x, rv.y) < SHOT.STEAL_R + 5) {
    const charging = !!rv.charge;
    let p = (charging ? 0.62 : 0.3) - (rv.stealImmT > 0 ? 0.35 : 0) - oppStats().reb * 0.12;
    if ((R() < p) || game.forceSteal) {
      game.total += 80;
      game.heat = Math.min(100, game.heat + 16);
      changePossession('p', 'steal');
    } else if (R() < (charging ? 0.3 : 0.42)) {
      commitFoul('p');
    } else {
      ch.stumble = 0.3;
      SND.sfx('dash', 0.5);
    }
    return;
  }
  /* пустой замах */
  ch.stumble = 0.25;
  SND.sfx('dash', 0.4);
}

function blockShot() {
  const ball = game.ball, f = ball.flight;
  if (!f) return;
  const u = clamp(f.t / f.T, 0, 1);
  ball.mode = 'loose'; ball.flight = null; ball.owner = null;
  ball.x = lerp(f.x0, f.tx, u); ball.y = lerp(f.y0, f.ty, u); ball.z = 28;
  ball.vx = rnd(-110, 110); ball.vy = rnd(10, 70); ball.vz = rnd(80, 140);
  ball.pickCdP = 0.4; ball.pickCdA = 0.4;
  /* мяч живый: владение решит подбор, но после блока деда — преимущество у деда */
  game.off = 'p';
  game.clock = game.opp.clock; game.tickAt = 9;
  game.cleared = true;
  SND.sfx('block'); whistle(1);
  pop('БЛОК!!', game.hero.x, game.hero.y - 36, '#8dffb0', 11);
  burst(ball.x, ball.y - 10, 12, '#c8ecff', 90, 20);
  game.shake = 0.3;
  game.heat = Math.min(100, game.heat + 20);
  game.total += 120;
}

function commitFoul(by) {
  whistle(2);
  if (by === 'p') {
    game.foulsP++;
    pop('ФУЛ ДЕДА', 160, 122, '#ff8d8d', 9);
    if (game.foulsP >= 5) {
      game.foulsP = 0;
      game.scoreA += 1;
      setHint('5 ФУЛОВ! Штрафной: соперник +1', 2.4);
      SND.sfx('point', 0.7);
      if (game.scoreA >= game.target) endMatch();
      return;
    }
    game.clock = Math.max(game.clock, 8);
  } else {
    pop('ФУЛ СОПЕРНИКА', 160, 122, '#8dffb0', 9);
    game.clock = game.opp.clock; game.tickAt = 9;
  }
}

/* ── движение ───────────────────────────────────────────────── */
function clampPos(ch) {
  ch.x = clamp(ch.x, GEO.x0, GEO.x1);
  ch.y = clamp(ch.y, GEO.y0, GEO.y1);
}

function stepFighter(ch, dt, vx, vy, spd) {
  ch.x += vx * spd * dt; ch.y += vy * spd * dt;
  if (ch.dashT > 0) {
    ch.dashT -= dt;
    ch.x += ch.dashVX * dt; ch.y += ch.dashVY * dt;
  }
  clampPos(ch);
  ch.moving = (Math.abs(vx) + Math.abs(vy)) > 0.05 ? 1 : 0;
  if (vx !== 0) ch.face = vx > 0 ? 1 : -1;
  ch.anim += dt * (ch.moving ? 9 : 3.2);
  if (ch.cdB > 0) ch.cdB -= dt;
  if (ch.pickCd > 0) ch.pickCd -= dt;
  if (ch.stumble > 0) ch.stumble -= dt;
  if (ch.jukeImmT > 0) ch.jukeImmT -= dt;
  if (ch.stealImmT > 0) ch.stealImmT -= dt;
  if (ch.shootPose > 0 && !ch.charge) ch.shootPose = Math.max(0, ch.shootPose - dt * 3);
}

function separate() {
  const a = game.hero, b = game.rival;
  const min = 10 + 8 * (1 + (b.scale || 1)) * 0.5;
  const dx = b.x - a.x, dy = (b.y - a.y) * 1.4;
  const d = Math.hypot(dx, dy);
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const nx = dx / d, ny = dy / d;
    a.x -= nx * push; a.y -= ny * push * 0.72;
    b.x += nx * push; b.y += ny * push * 0.72;
    clampPos(a); clampPos(b);
  }
}

function moveTo(ch, tx, ty, spd, dt) {
  const dx = tx - ch.x, dy = ty - ch.y;
  const d = Math.hypot(dx, dy);
  if (d < 1.5) { stepFighter(ch, dt, 0, 0, spd); return; }
  const vx = dx / d, vy = dy / d;
  stepFighter(ch, dt, vx, vy, spd);
  if (Math.abs(vx) > 0.15) ch.face = vx > 0 ? 1 : -1;
}

/* ── ИИ соперника ───────────────────────────────────────────── */
function aiSpot() {
  const st = oppStats();
  const want3 = R() < st.three;
  const r = clamp(want3 ? GEO.d3r + rnd(6, 30) : st.range + rnd(-12, 16), 46, GEO.d3r + 40);
  const a = rnd(-1.05, 1.05);
  const dx = Math.sin(a) * r;
  const dy = Math.sqrt(Math.max(0, r * r - dx * dx)) / GEO.depthK;
  return { x: clamp(GEO.rimX + dx, GEO.x0 + 8, GEO.x1 - 8), y: clamp(GEO.rimY + dy, GEO.y0 + 4, GEO.y1 - 6) };
}

function jukeRival() {
  const rv = game.rival, st = oppStats();
  rv.dashT = 0.16; rv.dashVX = (R() < 0.5 ? -1 : 1) * 190 * clamp(st.spd / 90, 0.7, 1.4); rv.dashVY = rnd(-60, 20);
  rv.stealImmT = 0.5;
  SND.sfx('dash', 0.8);
}

function aiRelease(power) {
  const rv = game.rival;
  if (!rv.charge) return;
  resolveShot('a', clamp(power, 0, 1), rv.charge.d);
}

function aiUpdate(dt) {
  const st = oppStats(), ai = game.rival.ai, rv = game.rival, hero = game.hero, ball = game.ball;
  const onOff = game.off === 'a';
  ai.planT -= dt;

  /* общий случай: мяч в воздухе или лежит — оба борются */
  if (ball.mode === 'loose' || ball.mode === 'dead') {
    const pull = SHOT.PULL_R + st.reb * 30;
    if (dist(rv.x, rv.y, ball.x, ball.y) < pull) {
      moveTo(rv, ball.x, clamp(ball.y, GEO.y0, GEO.y1), st.spd * (0.95 + st.reb * 0.5), dt);
    } else {
      moveTo(rv, lerp(rv.x, GEO.rimX + (rv.x < GEO.rimX ? -30 : 30), 0.25), lerp(rv.y, GEO.rimY + 46, 0.25), st.spd * 0.55, dt);
    }
    rv.armUp = false;
    return;
  }
  if (ball.mode === 'net' || ball.mode === 'fly' && ball.flight && ball.flight.who === 'a') {
    /* бросил — идёт навязать подбор */
    if (ball.mode === 'fly') {
      moveTo(rv, GEO.rimX + (rv.x < GEO.rimX ? -17 : 17), GEO.rimY + 30, st.spd * 0.9, dt);
      rv.armUp = R() < 0.3;
    }
    return;
  }

  if (onOff && ball.mode === 'hold' && ball.owner === 'a') {
    /* ── нападении соперника ── */
    if (!game.cleared) {
      moveTo(rv, rv.x < 160 ? 90 : 230, GEO.y1 - 10, st.spd, dt);
      if (LV.hoopDist(rv.x, rv.y) > GEO.d3r) game.cleared = true;
      return;
    }
    if (rv.charge) {
      updateCharge(rv, dt);
      if (rv.charge.t >= ai.chargeT) {
        const need = rv.charge.need;
        const err = ai.q > 0.72 ? rnd(-0.06, 0.06) : (R() < 0.5 ? -1 : 1) * (0.3 + (1 - ai.q) * 0.5);
        aiRelease(need + err);
      }
      return;
    }
    if (ai.mode === 'drive') {
      moveTo(rv, GEO.rimX + rnd(-12, 12), GEO.rimY + 22, st.spd * 1.05, dt);
      const d = LV.hoopDist(rv.x, rv.y);
      const dh = dist(rv.x, rv.y, hero.x, hero.y);
      if (d < 31) {
        ai.q = clamp(st.acc + 0.15 + rnd(-0.18, 0.1), 0.05, 0.96);
        startCharge(rv);
        updateCharge(rv, dt);
        aiRelease(idealFor(d) * 0.92);
        return;
      }
      if (dh < 15 && R() < st.fake * 0.05) jukeRival();
      if (game.clock < 4) {
        /* время выходит — бьём что есть прямо отсюда, без зарядки */
        ai.q = clamp(st.acc + rnd(-0.2, 0.05), 0.05, 0.95);
        const d2 = LV.hoopDist(rv.x, rv.y);
        resolveShot('a', clamp(idealFor(d2) + rnd(-0.1, 0.1), 0, 1), d2);
      }
      return;
    }
    /* режим «встать и бросить» */
    if (ai.mode !== 'move' || ai.planT <= 0) {
      ai.planT = rnd(0.5, 0.9);
      if (R() < st.drive && LV.hoopDist(rv.x, rv.y) > 46) { ai.mode = 'drive'; }
      else { ai.mode = 'move'; const s = aiSpot(); ai.tx = s.x; ai.ty = s.y; }
    }
    if (ai.mode === 'move') {
      moveTo(rv, ai.tx, ai.ty, st.spd, dt);
      const d = LV.hoopDist(rv.x, rv.y);
      const dh = dist(rv.x, rv.y, hero.x, hero.y);
      const pref = st.three > 0.5 ? GEO.d3r + 12 : st.range;
      const open = dh > 13 + (1 - st.fake) * 9;
      const urgent = game.clock < 4.5;
      const inPlace = Math.abs(d - pref) < 16 || d < 34;
      if (urgent || (inPlace && (open || game.clock < 8))) {
        if (!open && !urgent && R() < st.fake * 0.55) { jukeRival(); return; }
        startCharge(rv);
        ai.chargeT = rnd(0.4, 0.85);
        ai.q = clamp(st.acc + rnd(-0.18, 0.12), 0.05, 0.97);
      }
    }
    return;
  }

  if (!onOff) {
    /* ── защите ── */
    if (ball.mode === 'fly' && ball.flight && ball.flight.who === 'p') {
      /* соперник бросил… то есть бросил игрок — идём под кольцо за подбором */
      moveTo(rv, GEO.rimX + (rv.x < GEO.rimX ? -20 : 20) + (ball.flight.q < 0.5 ? rnd(-26, 26) : 0),
        GEO.rimY + 34, st.spd * (0.9 + st.reb * 0.6), dt);
      rv.armUp = false;
      return;
    }
    const toHoopX = GEO.rimX - hero.x, toHoopY = GEO.rimY - hero.y;
    const tl = Math.hypot(toHoopX, toHoopY) || 1;
    const gap = 12 + (1 - st.steal) * 9;
    const tx = hero.x + (toHoopX / tl) * gap, ty = hero.y + (toHoopY / tl) * gap;
    const chase = (hero.charge ? 1.25 : 0.92) + st.spd / 130;
    moveTo(rv, tx, ty, clamp(st.spd * chase, 55, 128), dt);

    /* поднимает руки под бросок — успевает не всякий */
    ai.armT -= dt;
    if (hero.charge || (ball.mode === 'fly' && ball.flight && ball.flight.who === 'p')) {
      if (ai.armT <= 0) {
        ai.armT = rnd(0.3, 0.6);
        if (R() < clamp(st.acc + 0.2, 0, 0.96)) rv.armUp = true;
      }
    } else rv.armUp = false;

    /* попытка украсть мяч */
    ai.stealT -= dt;
    if (ai.stealT <= 0) {
      ai.stealT = rnd(0.8, 1.6);
      const dd = dist(rv.x, rv.y, hero.x, hero.y);
      const slow = !hero.moving || !!hero.charge;
      if (dd < SHOT.STEAL_R && hero.jukeImmT <= 0 && ball.mode === 'hold' && game.checkT <= 0 &&
          (st.steal > 0.02 || slow)) {
        /* у медленного/стоящего деда ворует даже неуклюжий; у бегающего — только умеющие */
        const p = Math.max(st.steal, slow ? 0.14 : 0) * (slow ? 0.5 : 0.22);
        if (R() < p) {
          if (R() < 0.25) {
            commitFoul('a');
          } else {
            game.heat = Math.max(0, game.heat - 10);
            changePossession('a', 'steal');
          }
        }
      }
    }
  }
}

/* ── мяч ────────────────────────────────────────────────────── */
function updateBall(dt) {
  const ball = game.ball, hero = game.hero, rv = game.rival, st = oppStats();
  if (ball.mode === 'hold') {
    const ch = ball.owner === 'p' ? hero : rv;
    ball.x = ch.x + (ch.face || 1) * 6; ball.y = ch.y + 2;
    const spd = ch.moving ? 6.2 : 3.4;
    ball.dribbleT += dt * spd;
    ball.z = ch.charge ? 22 + ch.shootPose * 6 : 8 + Math.abs(Math.sin(ball.dribbleT * Math.PI)) * (ch.moving ? 9 : 6);
    if (ball.dribbleT >= 1) {
      ball.dribbleT -= 1;
      SND.sfx('dribble', ball.owner === 'p' ? 1 : st.sfxPitch);
    }
    if (ch.charge) ball.y = ch.y - 6;
    return;
  }
  if (ball.mode === 'fly') {
    const f = ball.flight;
    f.t += dt;
    const u = clamp(f.t / f.T, 0, 1);
    ball.x = lerp(f.x0, f.tx, u);
    ball.y = lerp(f.y0, f.ty, u);
    ball.z = Math.sin(Math.PI * u) * f.lift + lerp(18, 5, u);
    ball.spin += dt * 14;
    if (game.hotT > 0 && f.who === 'p') ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, t: 0, life: 0.3 });
    for (let i = ball.trail.length - 1; i >= 0; i--) {
      ball.trail[i].t += dt;
      if (ball.trail[i].t > ball.trail[i].life) ball.trail.splice(i, 1);
    }
    if (u >= 1) {
      if (f.make) {
        ball.mode = 'net'; ball.netT = 0.4;
        ball.x = GEO.rimX; ball.y = GEO.rimY; ball.z = 4;
        scoreThrow(f);
      } else missToRim(f);
    }
    return;
  }
  if (ball.mode === 'net') {
    ball.netT -= dt;
    ball.z = Math.max(-4, ball.z - 44 * dt);
    ball.y += 20 * dt;
    ball.spin += dt * 20;
    return;
  }
  if (ball.mode !== 'loose') return;

  /* физика подбора */
  ball.vz -= 340 * dt;
  ball.z += ball.vz * dt;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  ball.spin += dt * (3 + Math.abs(ball.vx) * 0.06);
  if (ball.x < GEO.x0 - 6) { ball.x = GEO.x0 - 6; ball.vx = Math.abs(ball.vx) * 0.55; }
  if (ball.x > GEO.x1 + 6) { ball.x = GEO.x1 + 6; ball.vx = -Math.abs(ball.vx) * 0.55; }
  if (ball.y < GEO.y0 - 4) { ball.y = GEO.y0 - 4; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > GEO.y1 + 2) { ball.y = GEO.y1 + 2; ball.vy = -Math.abs(ball.vy) * 0.55; }
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -26) { ball.vz = -ball.vz * 0.46; ball.vx *= 0.72; ball.vy *= 0.72; SND.sfx('dribble', 0.8); }
    else { ball.vz = 0; ball.vx *= 0.92; ball.vy *= 0.92; }
  }
  const slow = Math.hypot(ball.vx, ball.vy);
  const settled = ball.z <= 1 && slow < 24;

  if (ball.pickCdA > 0) ball.pickCdA -= dt;
  if (ball.pickCdP > 0) ball.pickCdP -= dt;
  const grabR = SHOT.GRAB_R * (rv.kind === 'santa' ? 1.05 : 1) + (st.reb > 0.7 ? 6 : 0);
  const dRv = dist(rv.x, rv.y, ball.x, ball.y);
  const dHe = dist(hero.x, hero.y, ball.x, ball.y);
  if (dRv < grabR && ball.pickCdA <= 0 && !(game.off === 'a' && !settled && ball.z > 8 && R() < 0.6)) {
    if (grabCheck(rv, 'a', dt, grabR)) return;
  }
  if (dHe < SHOT.GRAB_R + 3 && ball.pickCdP <= 0) {
    if (grabCheck(hero, 'p', dt, SHOT.GRAB_R + 3)) return;
  }
  if (settled && (ball.pickCdA <= 0 || ball.pickCdP <= 0)) {
    if (dHe <= dRv * 1.25) grabCheck(hero, 'p', dt, 99);
    else grabCheck(rv, 'a', dt, 99);
  }
}

/* ── основной апдейт боя ────────────────────────────────────── */
function updatePlay(dt) {
  const hero = game.hero, ball = game.ball;
  game.t += dt;

  if (game.checkT > 0) {
    game.checkT -= dt;
    stepFighter(hero, dt, 0, 0, 0);
    stepFighter(game.rival, dt, 0, 0, 0);
    updateFx(dt);
    return;
  }

  /* игрок */
  const mv = moveAxis();
  const onOff = game.off === 'p' && ball.mode === 'hold' && ball.owner === 'p';
  hero.armUp = !onOff && shootHeld();
  if (onOff) {
    if (shootHeld() && !hero.charge) startCharge(hero);
    const slow = hero.charge ? 0.45 : 1;
    stepFighter(hero, dt, mv.x, mv.y, 96 * slow * (game.hotT > 0 ? 1.06 : 1));
    if (hero.charge) {
      updateCharge(hero, dt);
      hero.charge.d = LV.hoopDist(hero.x, hero.y);
      hero.charge.need = idealFor(hero.charge.d);
      hero.charge.is3 = hero.charge.d > GEO.d3r;
    }
  } else {
    stepFighter(hero, dt, mv.x, mv.y, 96);
  }

  aiUpdate(dt);
  separate();
  updateBall(dt);

  /* секунды на атаку */
  if (ball.mode === 'hold') {
    game.clock -= dt;
    if (game.clock <= 3.05 && game.tickAt > game.clock) {
      game.tickAt = Math.ceil(game.clock);
      if (game.tickAt > 0) SND.sfx('point', 1.6);
    }
    if (game.clock <= 0) {
      pop('СЕКУНДЫ!', 160, 140, '#ffd94a', 9);
      sideOut(game.off === 'p' ? 'a' : 'p', 'violation');
    }
  }

  if (game.hotT > 0) game.hotT -= dt;
  if (game.whistleT > 0) game.whistleT -= dt;
  if (game.netT > 0) game.netT -= dt;
  if (game.boardFlash > 0) game.boardFlash -= dt;
  if (game.hintT > 0) game.hintT -= dt;
  if (game.msg && (game.msg.t -= dt) <= 0) game.msg = null;
  updateFx(dt);
}

function updateFx(dt) {
  for (let i = game.pops.length - 1; i >= 0; i--) {
    const p = game.pops[i];
    p.t += dt;
    if (p.t > p.life) game.pops.splice(i, 1);
  }
  for (let i = game.parts.length - 1; i >= 0; i--) {
    const p = game.parts[i];
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
    if (p.t > p.life) game.parts.splice(i, 1);
  }
  for (let i = game.ringsFx.length - 1; i >= 0; i--) {
    const r = game.ringsFx[i];
    r.t += dt; if (r.t > r.life) game.ringsFx.splice(i, 1);
  }
  if (game.shake > 0) game.shake -= dt;
  if (game.flash > 0) game.flash -= dt;
}

/* ── прочие фазы ────────────────────────────────────────────── */
function updateOthers(dt) {
  game.t += dt;
  updateFx(dt);
  if (game.state === 'vs') { game.vsT += dt; if (game.vsT > 3.2) beginPlay(); }
  if (game.state === 'victory') { game.endT += dt; }
  if (game.state === 'defeat') {
    game.endT += dt;
    const held = { up: keys.ArrowUp || keys.KeyW, down: keys.ArrowDown || keys.KeyS };
    if ((held.up || held.down) && !(defeatPrev.up || defeatPrev.down)) { game.defOpt = game.defOpt ? 0 : 1; SND.sfx('select'); }
    defeatPrev = held;
  }
  if (game.state === 'ceremony') {
    game.cerT += dt;
    if (game.cerT > 1.5 && R() < 0.3) burst(rnd(30, 290), rnd(40, 130), 2, ['#ffd94a', '#ff8d8d', '#8dffb0'][Math.floor(R() * 3)], 110, 30);
    if (game.cerT > 13.5) backToTitle();
  }
  if (game.state === 'title') {
    const held = { up: keys.ArrowUp || keys.KeyW, down: keys.ArrowDown || keys.KeyS,
      left: keys.ArrowLeft || keys.KeyA, right: keys.ArrowRight || keys.KeyD };
    if ((held.down || held.right) && !(titlePrev.down || titlePrev.right)) titleNav(1);
    if ((held.up || held.left) && !(titlePrev.up || titlePrev.left)) titleNav(-1);
    titlePrev = held;
  }
}

/* ── кадр ───────────────────────────────────────────────────── */
let last = 0;
function frame(ts) {
  const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016);
  last = ts;
  pollGamepad();
  if (!game.paused && !game.frozen) {
    if (game.state === 'play') updatePlay(dt);
    else updateOthers(dt);
  }
  window.VD_DRAW.frame(game, cx, W, H);
  requestAnimationFrame(frame);
}

/* ── экран/масштаб ──────────────────────────────────────────── */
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

window.__vdysku = game;

/* ── тестовый API ───────────────────────────────────────────── */
function keyEvent(type, code) {
  dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
}

window.__test = {
  state: () => ({
    state: game.state, menu: game.menu, paused: game.paused, level: game.level,
    opp: game.opp.id, scoreP: game.scoreP, scoreA: game.scoreA, target: game.target, foulsP: game.foulsP,
    off: game.off, cleared: game.cleared, clock: +game.clock.toFixed(2), checkT: +game.checkT.toFixed(2),
    streakP: game.streakP, bestStreak: game.bestStreak, heat: Math.round(game.heat), hotT: +game.hotT.toFixed(2),
    total: game.total, best: game.best, losses: game.losses, champion: game.champion,
    ball: { mode: game.ball ? game.ball.mode : null, owner: game.ball ? game.ball.owner : null,
      x: game.ball ? +game.ball.x.toFixed(1) : 0, y: game.ball ? +game.ball.y.toFixed(1) : 0,
      z: game.ball ? +game.ball.z.toFixed(1) : 0, made: game.ball.flight ? game.ball.flight.make : undefined },
    hero: { x: +game.hero.x.toFixed(1), y: +game.hero.y.toFixed(1), charging: !!game.hero.charge,
      power: game.hero.charge ? +game.hero.charge.power.toFixed(2) : 0,
      need: game.hero.charge ? +game.hero.charge.need.toFixed(2) : 0,
      armUp: game.hero.armUp, juke: game.hero.jukeImmT > 0, face: game.hero.face },
    rival: { x: +game.rival.x.toFixed(1), y: +game.rival.y.toFixed(1), mode: game.rival.ai.mode,
      charging: !!game.rival.charge, armUp: game.rival.armUp },
    pops: game.pops.map((p) => p.text), parts: game.parts.length, rings: game.ringsFx.length,
    hint: game.hintT > 0 ? game.hint : null, track: game.track,
    endT: +game.endT.toFixed(2), cerT: +game.cerT.toFixed(2), vsT: +game.vsT.toFixed(2),
  }),
  start: () => startRun(),
  setLevel: (li) => { startMatch(clamp(li | 0, 0, OPPS.length - 1)); beginPlay(); },
  begin: () => beginPlay(),
  press: (code) => { keys[code] = true; keyEvent('keydown', code); },
  release: (code) => { keys[code] = false; keyEvent('keyup', code); },
  tap: (code) => { window.__test.press(code); setTimeout(() => window.__test.release(code), 60); },
  freeze: (on) => { game.frozen = !!on; },
  seed: (s) => reseed(s === null ? null : (+s || 7)),
  /* точный бросок деда: ставим, заряжаем, отпускаем с нужной силой */
  shootAt: (x, y, mode, forceCleared) => {
    game.state = 'play'; game.paused = false; game.frozen = false; game.checkT = 0;
    game.off = 'p'; if (forceCleared !== false) game.cleared = true;
    game.ball.mode = 'hold'; game.ball.owner = 'p'; game.ball.flight = null;
    game.hero.x = x; game.hero.y = y; game.hero.charge = null;
    startCharge(game.hero);
    const need = game.hero.charge.need;
    const power = mode === 'perfect' ? need : mode === 'bad' ? need + 0.62 : need + 0.11;
    const res = resolveShot('p', clamp(power, 0, 1), game.hero.charge.d);
    game.hero.charge = null;
    return { need, d: LV.hoopDist(x, y), ok: res, make: game.ball.flight ? game.ball.flight.make : null };
  },
  aiShoot: (mode) => {
    game.state = 'play'; game.checkT = 0;
    game.off = 'a'; game.cleared = true;
    game.ball.mode = 'hold'; game.ball.owner = 'a';
    game.rival.ai.q = mode === 'perfect' ? 1 : mode === 'bad' ? 0.1 : 0.55;
    game.rival.charge = null;
    startCharge(game.rival);
    resolveShot('a', game.rival.charge.need, game.rival.charge.d);
    game.rival.charge = null;
  },
  giveBall: (to) => sideOut(to, 'start'),
  placeHero: (x, y) => { game.hero.x = x; game.hero.y = y; },
  placeRival: (x, y) => { game.rival.x = x; game.rival.y = y; },
  setScore: (p, a) => { game.scoreP = p | 0; game.scoreA = a | 0; },
  forceEnd: (win) => {
    if (win) game.scoreP = game.target; else game.scoreA = game.target;
    endMatch();
  },
  foul: (by) => commitFoul(by),
  /* имитация полной победы кампании: сразу церемония (для тестов) */
  goCeremony: () => {
    game.level = OPPS.length - 1; game.state = 'ceremony'; game.cerT = 0;
    game.champion = true; saveBest();
    try { localStorage.setItem('vdysku-champion', '1'); } catch (e) {}
    SND.play('ceremony'); game.track = 'ceremony';
  },
  poke: (o) => Object.assign(game, o),
  setOpp: (id) => {
    const o = LV.OPPONENTS.find((x) => x.id === id);
    if (o) { game.opp = o; game.rival.kind = o.kind; game.rival.scale = o.stats.scale; game.target = o.target; }
  },
  oppList: () => LV.OPPONENTS.map((o) => o.id),
  errors: [],
};
window.addEventListener('error', (e) => { window.__test.errors.push(String(e.message)); });

/* ── старт ─────────────────────────────────────────────────── */
game.hero = makeFighter('ded', true);
game.rival = makeFighter('snowman', false);
game.rival.ai = { mode: 'idle', tx: 160, ty: 200, planT: 0, chargeT: 0, q: 0.5, stealT: 9, armT: 0 };
game.ball = { mode: 'dead', x: 160, y: 150, z: 12, vx: 0, vy: 0, vz: 0, spin: 0, owner: null,
  flight: null, dribbleT: 0, trail: [], pickCdP: 0, pickCdA: 0 };
resize();
requestAnimationFrame(frame);
