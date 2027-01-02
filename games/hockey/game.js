/* ═══════════════════════════════════════════════════════════════
    «ХОККЕЙ: ЛЕДОВАЯ БИТВА» — состояние матча, ввод, меню, звук,
    главный цикл и тестовый API (window.__test / window.__hockey).
    ═══════════════════════════════════════════════════════════════ */
'use strict';

const LS_REC = 'hockey_record_v1';
const LS_MUTE = 'hockey_mute_v1';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function defaultRecord() {
  return { wins: 0, losses: 0, streak: 0, bestStreak: 0, difficulty: 0, legendWin: false };
}

let G = (window.__hockey = {
  ready: false, errors: [],
  canvas: null, ctx: null, wrap: null, scan: null,
  view: { scale: 1, ox: 0, oy: 0, cw: W, ch: H },
  state: 'title', paused: false, frozen: false,
  diffIndex: 0, score: { red: 0, blue: 0 }, period: 0, clock: PHYS.periodLen, ot: false,
  faceoffT: 0, vsT: 0, goalT: 0, goalBy: null, goalScorer: null,
  breakT: 0, breakNext: null, breakTitle: '', breakSub: '',
  result: null, overT: 0,
  active: 0, charging: false, charge: 0, aim: 'mid',
  input: { x: 0, y: 0 },
  pickCd: { red: 0, blue: 0 }, postCd: 0, boardCd: 0, switchCd: 0,
  brain: { passCd: 1.4, shootCd: 0.6 },
  stats: null,
  red: [], blue: [], gk: { red: null, blue: null },
  puck: null,
  parts: [], pops: [], rings: [], flash: 0, shake: 0, hintT: 0,
  confAcc: 0,
  time: 0, uiT: 0,
  muted: false, audioReady: false, track: '', noSfx: false,
  aiOn: true, autoSwitch: true,
  record: defaultRecord(),
  rng: mulberry32(20260102),
  gp: { x: 0, y: 0, a: false, b: false, start: false, up: false, down: false, left: false, right: false },
});

/* ── звук ───────────────────────────────────────────────────── */
function playSfx(name, pitch) {
  if (G.noSfx || G.muted) return;
  try { SND.sfx(name, pitch); } catch (e) { /* звук не критичен */ }
}
function playMusic(name, force) {
  if (!name) { stopMusic(); return; }
  if (!force && G.track === name) return;
  G.track = name;
  if (G.noSfx || G.muted) return;
  try { SND.stop(); SND.play(name); } catch (e) {}
}
function stopMusic() {
  G.track = '';
  if (G.noSfx || G.muted) return;
  try { SND.stop(); } catch (e) {}
}
function playJingle(name) {
  G.track = '';
  if (G.noSfx || G.muted) return;
  try { SND.stop(); SND.play(name); } catch (e) {}
}
function syncMusic(force) {
  if (G.state === 'title' || G.state === 'help') playMusic('title', force);
  else if (G.state === 'vs') playMusic('vs', force);
  else if (G.state === 'play' || G.state === 'break') playMusic(G.ot ? 'overtime' : 'game', force);
  else if (G.state === 'goal') {
    if (force) { G.track = ''; playJingle('goal'); }
  }
}
function ensureAudio() {
  if (G.audioReady) return;
  try {
    SND.init();
    if (SND.ready) {
      G.audioReady = true;
      if (G.state === 'title' && !G.track) playMusic('title');
    }
  } catch (e) {}
}
function toggleMute() {
  G.muted = !G.muted;
  try { localStorage.setItem(LS_MUTE, G.muted ? '1' : '0'); } catch (e) {}
  try { SND.setMuted(G.muted); } catch (e) {}
  if (G.muted) {
    stopMusic();
    playSfx('select');
  } else {
    ensureAudio();
    if (G.paused) { /* на паузе музыка не играет */ }
    else if (G.state === 'over') {
      if (G.result === 'win') playJingle('win');
      else if (G.result === 'lose') playJingle('lose');
    } else syncMusic(true);
    playSfx('select');
  }
}

/* ── записи ─────────────────────────────────────────────────── */
function loadRecord() {
  const d = defaultRecord();
  try {
    const raw = localStorage.getItem(LS_REC);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        d.wins = Math.max(0, parseInt(o.wins, 10) || 0);
        d.losses = Math.max(0, parseInt(o.losses, 10) || 0);
        d.streak = Math.max(0, parseInt(o.streak, 10) || 0);
        d.bestStreak = Math.max(d.streak, parseInt(o.bestStreak, 10) || 0);
        d.difficulty = clamp(parseInt(o.difficulty, 10) || 0, 0, LEVELS.length - 1);
        d.legendWin = !!o.legendWin;
      }
    }
  } catch (e) {}
  G.record = d;
  G.diffIndex = d.difficulty;
}
function saveRecord() {
  try { localStorage.setItem(LS_REC, JSON.stringify(G.record)); } catch (e) {}
}
function updateRecord(result) {
  const rec = G.record;
  if (result === 'win') {
    rec.wins++; rec.streak++;
    if (rec.streak > rec.bestStreak) rec.bestStreak = rec.streak;
    if (G.diffIndex === 2) rec.legendWin = true;
  } else if (result === 'lose') {
    rec.losses++; rec.streak = 0;
  }
  rec.difficulty = G.diffIndex;
  saveRecord();
}

/* ── частицы и эффекты ──────────────────────────────────────── */
function shake(n) { G.shake = Math.max(G.shake || 0, n); }
function addRing(x, y, col, r0, life) {
  G.rings.push({ x, y, col, r0, life, max: life });
  if (G.rings.length > 40) G.rings.shift();
}
function addSpray(x, y, ang, n, col) {
  for (let i = 0; i < n; i++) {
    const a = ang + (rnd() * 2 - 1) * 0.85, sp = 50 + rnd() * 150;
    G.parts.push({ type: 'spark', x: x + (rnd() * 2 - 1) * 6, y: y + (rnd() * 2 - 1) * 6,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.22 + rnd() * 0.22, max: 0.44,
      size: 1.4 + rnd() * 1.8, col });
  }
  trimParts();
}
function addStars(x, y, col, n) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, sp = 60 + rnd() * 190;
    G.parts.push({ type: 'star', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.38 + rnd() * 0.32, max: 0.7, size: 4 + rnd() * 5, rot: rnd() * 6, vr: (rnd() * 2 - 1) * 7, col });
  }
  trimParts();
}
function addPop(text, x, y, col, life) {
  life = life || 0.95;
  G.pops.push({ text, x: clamp(x, 70, W - 70), y: clamp(y, 70, H - 80), col: col || '#ffffff', life, max: life });
  if (G.pops.length > 8) G.pops.shift();
}
function spawnConfetti(n, x0, x1) {
  if (G.parts.length > 430) n = Math.min(n, 10);
  for (let i = 0; i < n; i++) {
    const life = 1.5 + rnd() * 1.6;
    G.parts.push({ type: 'confetti', x: x0 + rnd() * (x1 - x0), y: -12 + rnd() * 34,
      vx: (rnd() * 2 - 1) * 80, vy: 40 + rnd() * 120, life, max: life,
      w: 4 + rnd() * 5, h: 6 + rnd() * 6, rot: rnd() * 6, vr: (rnd() * 2 - 1) * 9,
      flut: rnd() * 6, col: CONFETTI_COLS[Math.floor(rnd() * CONFETTI_COLS.length)] });
  }
  trimParts();
}
function trimParts() {
  if (G.parts.length > 480) G.parts.splice(0, G.parts.length - 480);
}
function updateFx(dt) {
  for (let i = G.rings.length - 1; i >= 0; i--) {
    const r = G.rings[i]; r.life -= dt;
    if (r.life <= 0) G.rings.splice(i, 1);
  }
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    p.life -= dt;
    if (p.life <= 0) { G.parts.splice(i, 1); continue; }
    if (p.type === 'confetti') {
      p.vy += 85 * dt; p.vx *= Math.max(0, 1 - 0.7 * dt);
      p.vx += Math.sin(p.flut) * 46 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt; p.flut += dt * (5 + p.vr * 0.4);
    } else if (p.type === 'star') {
      p.vy += 240 * dt; p.vx *= Math.max(0, 1 - 1.6 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    } else {
      p.vx *= Math.max(0, 1 - 4.5 * dt); p.vy *= Math.max(0, 1 - 4.5 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  for (let i = G.pops.length - 1; i >= 0; i--) {
    const p = G.pops[i]; p.life -= dt;
    if (p.life <= 0) G.pops.splice(i, 1);
  }
  G.flash = Math.max(0, G.flash - dt * 1.9);
  G.shake = Math.max(0, G.shake - dt * 30);
}

/* ── ввод: клавиатура, геймпад, указатель ───────────────────── */
const keys = new Set();
const MOVE_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
const HANDLED = new Set(MOVE_KEYS.concat(['Space', 'Enter', 'KeyF', 'KeyX', 'KeyP', 'Escape', 'KeyQ', 'KeyH', 'KeyM', 'KeyP', 'Digit1', 'Digit2', 'Digit3']));
const gpPrev = { a: false, b: false, start: false, up: false, down: false, left: false, right: false };

function readMove() {
  let x = 0, y = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
  x += G.gp.x; y += G.gp.y;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  G.input = { x, y };
  return { x, y };
}
function readAim() {
  let y = 0;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
  if (Math.abs(G.gp.y) > 0.5) y += Math.sign(G.gp.y);
  return y < 0 ? 'up' : y > 0 ? 'down' : 'mid';
}

function pollGamepad() {
  let pad = null;
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      if (!pad) pad = p;
      const active = (p.buttons || []).some((b) => b && (b.pressed || b.value > 0.35));
      const axes = p.axes || [];
      if (active || Math.abs(axes[0] || 0) > 0.25 || Math.abs(axes[1] || 0) > 0.25) { pad = p; break; }
    }
  } catch (e) { pad = null; }
  const st = { x: 0, y: 0, a: false, b: false, start: false, up: false, down: false, left: false, right: false };
  if (pad) {
    const ax = pad.axes || [], bt = pad.buttons || [];
    const press = (i) => !!(bt[i] && (bt[i].pressed || bt[i].value > 0.35));
    st.x = Math.abs(ax[0] || 0) > 0.24 ? ax[0] : 0;
    st.y = Math.abs(ax[1] || 0) > 0.24 ? ax[1] : 0;
    if (press(14)) st.left = true;
    if (press(15)) st.right = true;
    if (press(12)) st.up = true;
    if (press(13)) st.down = true;
    if (st.left) st.x = -1; else if (st.right) st.x = 1;
    if (st.up) st.y = -1; else if (st.down) st.y = 1;
    st.a = press(0); st.b = press(1); st.start = press(9);
  }
  G.gp = st;
  const edge = {};
  const relA = gpPrev.a && !st.a;
  for (const k of Object.keys(gpPrev)) {
    edge[k] = st[k] && !gpPrev[k];
    gpPrev[k] = st[k];
  }
  if (edge.start) { ensureAudio(); if (G.paused) resumeGame(); else togglePause(); }
  if (edge.a) actionADown();
  else if (relA) actionAUp();
  if (edge.b) actionB();
  if (G.state === 'title' && !G.paused) {
    if (edge.left) cycleDifficulty(-1);
    if (edge.right) cycleDifficulty(1);
  } else if (G.paused) {
    if (edge.up || edge.down) { /* кнопки не переключаются — только клик/клавиши */ }
  }
  return st;
}

/* ── действия игрока ────────────────────────────────────────── */
function playerShootDown() {
  const p = G.puck, sk = G.red[G.active];
  if (G.faceoffT > 0 || G.state !== 'play') return false;
  if (sk.stunT > 0) return false;
  if (p.mode === 'held' && p.owner === sk) {
    if (!G.charging) {
      G.charging = true; G.charge = 0.06;
      G.aim = readAim();
      playSfx('charge', 0.9 + rnd() * 0.15);
    }
    return true;
  }
  return playerCheck();
}
function releasePlayerShot() {
  if (!G.charging) return false;
  G.charging = false;
  const p = G.puck, sk = G.red[G.active];
  const power = clamp(G.charge, 0.14, 1);
  const aim = readAim();
  G.aim = aim;
  G.charge = 0;
  if (G.state === 'play' && p.mode === 'held' && p.owner === sk && sk.stunT <= 0) {
    shootPuck(sk, power, aim, {});
    return true;
  }
  return false;
}
function manualSwitch(dir) {
  const p = G.puck;
  let best = -1, bd = 1e9;
  for (const s of G.red) {
    if (s.idx === G.active || s.stunT > 0) continue;
    const d = dist(s.x, s.y, p.x, p.y);
    if (d < bd) { bd = d; best = s.idx; }
  }
  if (best >= 0) {
    switchActive(best, false, false);
    G.switchCd = 0.5;
    G.charging = false; G.charge = 0;
    return true;
  }
  return false;
}
function playerPassOrSwitch() {
  const p = G.puck;
  if (p.mode === 'held' && p.owner && p.owner.team === 'red' && !p.owner.gk) {
    const from = p.owner;
    const m = bestMate(from);
    if (!m) return false;
    if (from.idx === G.active) { G.charging = false; G.charge = 0; }
    const ok = passPuck(from, m, {
      speed: clamp(350 + dist(from.x, from.y, m.x, m.y) * 0.7, 360, 560),
      lead: 0.55, err: 0,
    });
    if (ok) {
      G.charging = false; G.charge = 0;
      switchActive(m.idx, true, false);
      G.switchCd = 0.35;
    }
    return ok;
  }
  return manualSwitch();
}

function actionADown() {
  ensureAudio();
  if (G.state === 'title') { startMatch(); return; }
  if (G.state === 'help') { backToTitle(); return; }
  if (G.paused) { if (G.state !== 'over') resumeGame(); return; }
  if (G.state === 'vs') { skipVs(); return; }
  if (G.state === 'play') { playerShootDown(); return; }
  if (G.state === 'goal') { skipGoal(); return; }
  if (G.state === 'break') { skipBreak(); return; }
  if (G.state === 'over') { startMatch(); return; }
}
function actionAUp() {
  if (G.state === 'play' && !G.paused) releasePlayerShot();
}
function actionB() {
  ensureAudio();
  if (G.state === 'title') { cycleDifficulty(1); return; }
  if (G.state === 'help') { backToTitle(); return; }
  if (G.paused) { toTitleFromPause(); return; }
  if (G.state === 'vs') { skipVs(); return; }
  if (G.state === 'play') { playerPassOrSwitch(); return; }
  if (G.state === 'goal') { skipGoal(); return; }
  if (G.state === 'break') { skipBreak(); return; }
  if (G.state === 'over') { toTitle(); return; }
}

function onKeyDown(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const code = e.code;
  if (!HANDLED.has(code)) return;
  if (e.preventDefault) e.preventDefault();
  ensureAudio();
  if (e.repeat) return;
  keys.add(code);
  switch (code) {
    case 'Space': actionADown(); break;
    case 'Enter':
      if (G.state === 'title') startMatch();
      else if (G.state === 'help') backToTitle();
      else if (G.paused) resumeGame();
      else if (G.state === 'vs') skipVs();
      else if (G.state === 'goal') skipGoal();
      else if (G.state === 'break') skipBreak();
      else if (G.state === 'over') startMatch();
      break;
    case 'KeyF': case 'KeyX': actionB(); break;
    case 'KeyP':
      if (G.paused) resumeGame(); else togglePause();
      break;
    case 'Escape':
      if (G.paused) resumeGame();
      else if (G.state === 'help') backToTitle();
      else if (G.state === 'over') toTitle();
      else if (G.state === 'play' || G.state === 'vs' || G.state === 'break' || G.state === 'goal') togglePause();
      break;
    case 'KeyQ':
      if (G.paused) toTitleFromPause();
      else if (G.state === 'over') toTitle();
      break;
    case 'KeyH':
      if (G.state === 'title') enterHelp(); else if (G.state === 'help') backToTitle();
      break;
    case 'KeyM': toggleMute(); break;
    case 'Digit1': if (G.state === 'title') setDifficulty(0); break;
    case 'Digit2': if (G.state === 'title') setDifficulty(1); break;
    case 'Digit3': if (G.state === 'title') setDifficulty(2); break;
    case 'ArrowLeft': case 'KeyA':
      if (G.state === 'title' && !G.paused) cycleDifficulty(-1);
      break;
    case 'ArrowRight': case 'KeyD':
      if (G.state === 'title' && !G.paused) cycleDifficulty(1);
      break;
    case 'ArrowUp':
      if (G.state === 'help') backToTitle();
      break;
    case 'ArrowDown':
      if (G.state === 'title') enterHelp();
      break;
  }
}
function onKeyUp(e) {
  const code = e.code;
  keys.delete(code);
  if (code === 'Space') actionAUp();
}

function canvasPoint(e) {
  const r = G.canvas.getBoundingClientRect();
  const sx = r.width || 1, sy = r.height || 1;
  return { x: (e.clientX - r.left) * W / sx, y: (e.clientY - r.top) * H / sy };
}
let pointerAct = false;
function onPointerDown(e) {
  if (e.preventDefault) e.preventDefault();
  ensureAudio();
  const pt = canvasPoint(e);
  if (G.state === 'title') {
    if (inRect(pt, UI.titleDiffL)) { cycleDifficulty(-1); return; }
    if (inRect(pt, UI.titleDiffR)) { cycleDifficulty(1); return; }
    if (inRect(pt, UI.titleHelp)) { enterHelp(); return; }
    startMatch(); return;
  }
  if (G.state === 'help') { backToTitle(); return; }
  if (G.paused) {
    if (inRect(pt, UI.pauseResume)) resumeGame();
    else if (inRect(pt, UI.pauseMenu)) toTitleFromPause();
    return;
  }
  if (G.state === 'vs') { skipVs(); return; }
  if (G.state === 'goal') { skipGoal(); return; }
  if (G.state === 'break') { skipBreak(); return; }
  if (G.state === 'over') {
    if (inRect(pt, UI.overRematch)) startMatch();
    else if (inRect(pt, UI.overMenu)) toTitle();
    return;
  }
  if (G.state === 'play') {
    pointerAct = true;
    playerShootDown();
  }
}
function onPointerUp(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (pointerAct) { pointerAct = false; actionAUp(); }
}

/* ── переходы между экранами ────────────────────────────────── */
function setDifficulty(i) {
  i = clamp(i | 0, 0, LEVELS.length - 1);
  if (i === G.diffIndex) return;
  G.diffIndex = i;
  G.record.difficulty = i;
  applyDifficultyToBlueGk();
  saveRecord();
  playSfx('select');
}
function cycleDifficulty(dir) {
  const n = LEVELS.length;
  const ni = (G.diffIndex + (dir < 0 ? -1 : 1) + n) % n;
  if (ni === G.diffIndex) { playSfx('select'); return; }
  G.diffIndex = ni;
  G.record.difficulty = ni;
  applyDifficultyToBlueGk();
  saveRecord();
  playSfx('select');
}
function enterHelp() {
  keys.clear();
  G.state = 'help';
  playSfx('select');
}
function backToTitle() {
  keys.clear();
  G.state = 'title';
  playSfx('select');
}
function toTitle() {
  keys.clear();
  pointerAct = false;
  G.state = 'title'; G.paused = false;
  G.charging = false; G.charge = 0; G.aim = 'mid';
  G.result = null; G.goalBy = null; G.goalT = 0; G.breakT = 0; G.breakNext = null;
  G.overT = 0; G.flash = 0; G.shake = 0; G.hintT = 0;
  G.parts = []; G.pops = []; G.rings = [];
  G.score = { red: 0, blue: 0 }; G.period = 0; G.clock = PHYS.periodLen; G.ot = false;
  G.faceoffT = 0; G.vsT = 0; G.time = 0;
  resetFaceoff(0); G.state = 'title';
  G.track = '';
  playMusic('title', true);
}
function toTitleFromPause() {
  G.paused = false;
  toTitle();
}
function startMatch(diff) {
  if (Number.isFinite(diff)) {
    G.diffIndex = clamp(diff | 0, 0, LEVELS.length - 1);
    if (G.record.difficulty !== G.diffIndex) { G.record.difficulty = G.diffIndex; saveRecord(); }
  }
  keys.clear();
  pointerAct = false;
  G.paused = false;
  G.score = { red: 0, blue: 0 };
  G.period = 0; G.clock = PHYS.periodLen; G.ot = false;
  G.result = null; G.goalBy = null; G.goalScorer = null; G.goalT = 0;
  G.overT = 0; G.breakT = 0; G.breakNext = null; G.breakTitle = ''; G.breakSub = '';
  G.stats = { shots: { red: 0, blue: 0 }, saves: { red: 0, blue: 0 }, hits: { red: 0, blue: 0 }, passes: { red: 0, blue: 0 } };
  G.parts = []; G.pops = []; G.rings = [];
  G.flash = 0; G.shake = 0; G.hintT = 0; G.time = 0;
  G.charging = false; G.charge = 0; G.aim = 'mid';
  if (!G.aiOn) G.aiOn = true;
  resetFaceoff(PHYS.faceoffT);
  G.state = 'vs'; G.vsT = PHYS.vsTime;
  G.track = '';
  playSfx('start');
  playMusic('vs', true);
}
function beginPlay() {
  G.state = 'play';
  G.paused = false;
  resetFaceoff(PHYS.faceoffT);
  G.hintT = G.period === 0 && !G.ot ? 8 : (G.ot ? 4 : 0);
  playSfx('whistle');
  if (G.ot) playMusic('overtime', true); else playMusic('game', true);
}
function skipVs() {
  if (G.state !== 'vs') return;
  /* защита от случайного пропуска: первые 0.18с карточка не пропускается */
  if (PHYS.vsTime - G.vsT > 0.18) beginPlay();
}
function skipGoal() {
  if (G.state !== 'goal') return;
  const elapsed = PHYS.goalTime - G.goalT;
  if (elapsed > 0.35) G.goalT = 0;
}
function skipBreak() {
  if (G.state !== 'break') return;
  if (PHYS.breakTime - G.breakT > 0.22) G.breakT = 0;
}

function togglePause() {
  if (G.state !== 'play' && G.state !== 'vs' && G.state !== 'break' && G.state !== 'goal') return;
  if (G.paused) { resumeGame(); return; }
  G.paused = true;
  if (G.charging) { G.charging = false; G.charge = 0; }
  try { SND.stop(); } catch (e) {}
  G.track = '';
  playSfx('select');
}
function resumeGame() {
  if (!G.paused) return;
  G.paused = false;
  playSfx('select');
  if (G.state !== 'over') syncMusic(true);
}

/* ── матч: шаги симуляции ───────────────────────────────────── */
function handleClockZero() {
  G.clock = 0;
  G.charging = false; G.charge = 0;
  if (G.period < PHYS.periods - 1) {
    G.period++;
    G.clock = PHYS.periodLen;
    G.state = 'break'; G.breakT = PHYS.breakTime; G.breakNext = 'period';
    G.breakTitle = 'ПЕРЕРЫВ';
    G.breakSub = 'ВПЕРЕДИ ' + (G.period + 1) + '-Й ПЕРИОД · КОМАНДЫ ПЕРЕВОДЯТ ДУХ';
    G.hintT = 0;
    playSfx('buzzer');
    return;
  }
  if (!G.ot) {
    if (G.score.red === G.score.blue) {
      G.ot = true;
      G.clock = PHYS.otLen;
      G.state = 'break'; G.breakT = PHYS.breakTime + 0.35; G.breakNext = 'ot';
      G.breakTitle = 'ОВЕРТАЙМ!';
      G.breakSub = 'ЗОЛОТАЯ ШАЙБА — КТО ЗАБЬЁТ, ТОТ И ПОБЕДИТ';
      G.hintT = 0;
      playSfx('buzzer');
      playMusic('overtime', true);
      return;
    }
    finishMatch(G.score.red > G.score.blue ? 'win' : 'lose');
    return;
  }
  finishMatch(G.score.red === G.score.blue ? 'draw' : (G.score.red > G.score.blue ? 'win' : 'lose'));
}

function goalScored(team) {
  if (G.state !== 'play') return false;
  if (team !== 'red' && team !== 'blue') return false;
  G.score[team]++;
  G.goalBy = team;
  const p = G.puck;
  releaseOwner(p.owner || G.red[G.active]);
  G.charging = false; G.charge = 0;
  p.mode = 'dead'; p.owner = null; p.vx = 0; p.vy = 0;
  p.isShot = false; p.isPass = false; p.passTo = null; p.trail = [];
  p.x = team === 'red' ? RINK.GR + RINK.netDepth * 0.5 : RINK.GL - RINK.netDepth * 0.5;
  p.y = CY + (rnd() * 2 - 1) * 16;
  const T = TEAMS[team];
  for (const t of ['red', 'blue']) {
    const arr = G[t];
    for (const s of arr) s.celebrate = t === team ? 1 : 0;
    G.gk[t].celebrate = t === team ? 1 : 0;
    if (t !== team) { G.gk[t].stunT = 0; }
  }
  G.goalT = PHYS.goalTime;
  G.state = 'goal';
  G.hintT = 0;
  G.flash = 0.62; G.shake = 11;
  G.confAcc = 0;
  addRing(p.x, p.y, T.trim, 64, 0.6);
  addRing(p.x, p.y, '#ffffff', 32, 0.4);
  addStars(p.x, p.y, T.trim, 12);
  addPop('ГОЛ!', p.x, p.y - 34, T.trim, 1.25);
  spawnConfetti(44, 90, W - 90);
  playSfx('goal', 1);
  playSfx('goalhorn', 1);
  playJingle('goal');
  return true;
}

function resolveAfterGoal() {
  G.charging = false; G.charge = 0;
  for (const t of ['red', 'blue']) {
    for (const s of G[t]) s.celebrate = 0;
    G.gk[t].celebrate = 0;
  }
  if (G.ot) {
    finishMatch(G.score.red > G.score.blue ? 'win' : 'lose');
    return;
  }
  if (G.clock <= 0.0001) {
    handleClockZero();
    return;
  }
  resetFaceoff(PHYS.faceoffT);
  G.state = 'play';
  G.hintT = 0;
  playSfx('whistle');
  syncMusic(false);
}

function stepPlay(dt) {
  const p = G.puck;
  if (G.hintT > 0) G.hintT = Math.max(0, G.hintT - dt);
  updateFx(dt);
  if (G.faceoffT > 0) {
    G.faceoffT -= dt;
    tickSkaterTimers(dt);
    readMove();
    G.aim = readAim();
    updatePlayerSkater(dt, G.input);
    updateRedMatesAI(dt);
    updateBlueAI(dt);
    updateGoalie(G.gk.red, dt);
    updateGoalie(G.gk.blue, dt);
    integrateSkaters(dt);
    skaterCollisions();
    if (G.faceoffT <= 0) {
      G.faceoffT = 0;
      dropPuck();
    }
    return;
  }
  /* часы идут только после вбрасывания */
  G.clock -= dt;
  if (G.clock <= 0) { handleClockZero(); return; }
  if (G.charging) {
    const sk = G.red[G.active];
    if (p.mode !== 'held' || p.owner !== sk || sk.stunT > 0) {
      G.charging = false; G.charge = 0;
    } else {
      G.charge = Math.min(1, G.charge + dt / PHYS.chargeTime);
    }
  }
  G.aim = readAim();
  tickSkaterTimers(dt);
  readMove();
  updatePlayerSkater(dt, G.input);
  updateRedMatesAI(dt);
  updateBlueAI(dt);
  updateGoalie(G.gk.red, dt);
  updateGoalie(G.gk.blue, dt);
  integrateSkaters(dt);
  skaterCollisions();
  resolveChecks();
  pickupPuck();
  if (G.state !== 'play') return;
  updatePuck(dt);
  if (G.state !== 'play') return;
  syncHeldPuck();
  autoSwitchUpdate(dt);
}

function stepGoal(dt) {
  G.goalT -= dt;
  G.confAcc += dt * 62;
  while (G.confAcc >= 1) {
    G.confAcc -= 1;
    if (G.parts.length < 420) spawnConfetti(1, 70, W - 70);
  }
  updateFx(dt);
  if (G.goalT <= 0) { G.goalT = 0; resolveAfterGoal(); }
}

function stepBreak(dt) {
  G.breakT -= dt;
  updateFx(dt);
  if (G.breakT <= 0) {
    G.breakT = 0;
    const next = G.breakNext;
    G.breakNext = null;
    if (next === 'ot') G.clock = PHYS.otLen;
    else G.clock = PHYS.periodLen;
    resetFaceoff(PHYS.faceoffT);
    G.state = 'play';
    G.hintT = G.period === 0 ? 4 : 0;
    G.parts = []; G.pops = []; G.rings = [];
    playSfx('whistle');
    syncMusic(false);
  }
}

function stepOver(dt) {
  G.overT += dt;
  updateFx(dt);
  if (G.result === 'win' && G.overT < 4.5) {
    G.confAcc += dt * 30;
    while (G.confAcc >= 1) {
      G.confAcc -= 1;
      if (G.parts.length < 380) spawnConfetti(1, 70, W - 70);
    }
  }
}

function stepGame(dt) {
  switch (G.state) {
    case 'vs':
      G.vsT -= dt;
      updateFx(dt);
      if (G.vsT <= 0) { G.vsT = 0; beginPlay(); }
      break;
    case 'play': stepPlay(dt); break;
    case 'goal': stepGoal(dt); break;
    case 'break': stepBreak(dt); break;
    case 'over': stepOver(dt); break;
  }
}

function step(dt) {
  G.uiT += dt;
  if (G.paused || G.frozen) return;
  if (G.state === 'title' || G.state === 'help') return;
  G.time += dt;
  stepGame(dt);
}

function finishMatch(result) {
  if (G.state === 'over') return false;
  if (result !== 'win' && result !== 'lose' && result !== 'draw') {
    result = G.score.red > G.score.blue ? 'win' : G.score.red < G.score.blue ? 'lose' : 'draw';
  }
  G.state = 'over'; G.paused = false; G.result = result; G.overT = 0; G.confAcc = 0;
  G.charging = false; G.charge = 0; G.hintT = 0;
  G.breakNext = null; G.breakT = 0;
  G.clock = Math.max(0, G.clock);
  releaseOwner(G.puck.owner || G.red[G.active]);
  G.puck.mode = 'dead'; G.puck.owner = null; G.puck.vx = 0; G.puck.vy = 0; G.puck.trail = [];
  updateRecord(result);
  for (const t of ['red', 'blue']) {
    const win = (t === 'red' && result === 'win') || (t === 'blue' && result === 'lose');
    for (const s of G[t]) s.celebrate = win ? 1 : 0;
    G.gk[t].celebrate = win ? 1 : 0;
  }
  if (result === 'win') {
    spawnConfetti(80, 90, W - 90);
    addPop('ПОБЕДА!', 400, 250, '#ffd84a', 1.6);
    playJingle('win');
    playSfx('win', 1);
  } else if (result === 'lose') {
    playJingle('lose');
    playSfx('lose', 1);
  } else {
    G.track = '';
    if (!G.noSfx && !G.muted) { try { SND.stop(); } catch (e) {} }
    playSfx('buzzer', 1);
  }
  return true;
}

/* ── окно и отрисовка ───────────────────────────────────────── */
function resize() {
  if (!G.wrap || !G.canvas) return;
  const aw = G.wrap.clientWidth || window.innerWidth || W;
  const ah = G.wrap.clientHeight || window.innerHeight || H;
  const sc = Math.min(aw / W, ah / H) || 1;
  const cw = Math.max(1, Math.floor(W * sc)), ch = Math.max(1, Math.floor(H * sc));
  const ox = Math.floor((aw - cw) / 2), oy = Math.floor((ah - ch) / 2);
  G.canvas.style.width = cw + 'px'; G.canvas.style.height = ch + 'px';
  G.canvas.style.left = ox + 'px'; G.canvas.style.top = oy + 'px';
  if (G.scan) {
    G.scan.style.left = ox + 'px'; G.scan.style.top = oy + 'px';
    G.scan.style.width = cw + 'px'; G.scan.style.height = ch + 'px';
  }
  G.view = { scale: sc, ox, oy, cw, ch };
  return G.view;
}

let drawErrLogged = false;
function draw() {
  if (!G.ctx) return;
  try {
    drawGame(G, G.ctx);
  } catch (e) {
    if (G.errors.length < 30) G.errors.push('draw: ' + (e && e.message ? e.message : String(e)));
    if (!drawErrLogged) { drawErrLogged = true; try { console.error(e); } catch (e2) {} }
  }
}

let lastTs = 0;
function frame(ts) {
  if (!G.ready) return;
  requestAnimationFrame(frame);
  const dt = lastTs ? clamp((ts - lastTs) / 1000, 0, 0.05) : 0;
  lastTs = ts;
  G.frames = (G.frames || 0) + 1;
  pollGamepad();
  try {
    step(dt);
  } catch (e) {
    if (G.errors.length < 30) G.errors.push('step: ' + (e && e.message ? e.message : String(e)));
    if (!drawErrLogged) { drawErrLogged = true; try { console.error(e); } catch (e2) {} }
  }
  draw();
}

/* ── снимок состояния для тестов ────────────────────────────── */
function r2(n) { return Math.round((n || 0) * 100) / 100; }
function r3(n) { return Math.round((n || 0) * 1000) / 1000; }
function skaterSnap(s) {
  return {
    team: s.team, idx: s.idx, gk: !!s.gk, x: r2(s.x), y: r2(s.y),
    vx: r2(s.vx), vy: r2(s.vy), dir: r3(s.dir), stun: r2(s.stunT),
    checkT: r2(s.checkT), checkCd: r2(s.checkCd), windup: r2(s.windup),
    shotAnim: r2(s.shotAnim),
  };
}
function stateSnap() {
  const p = G.puck || {};
  return {
    state: G.state, paused: G.paused, frozen: G.frozen,
    diffIndex: G.diffIndex, difficulty: LEVELS[G.diffIndex].id,
    difficultyName: LEVELS[G.diffIndex].name,
    score: { red: G.score.red, blue: G.score.blue },
    period: G.period, clock: r3(G.clock), ot: G.ot,
    faceoffT: r3(G.faceoffT), vsT: r3(G.vsT), goalT: r3(G.goalT), breakT: r3(G.breakT),
    breakNext: G.breakNext, breakTitle: G.breakTitle, breakSub: G.breakSub, overResult: G.result, overT: r2(G.overT),
    active: G.active, charging: G.charging, charge: r3(G.charge), aim: G.aim,
    puck: {
      mode: p.mode || 'dead', x: r2(p.x), y: r2(p.y), vx: r2(p.vx), vy: r2(p.vy),
      isShot: !!p.isShot, isPass: !!p.isPass, noPickT: r2(p.noPickT),
      ownerTeam: p.owner ? p.owner.team : null,
      ownerIdx: p.owner ? p.owner.idx : null,
      ownerGk: !!(p.owner && p.owner.gk),
      passTo: p.passTo ? p.passTo.idx : null,
    },
    red: G.red.map(skaterSnap),
    blue: G.blue.map(skaterSnap),
    gk: {
      red: { x: r2(G.gk.red.x), y: r2(G.gk.red.y), holdT: r2(G.gk.red.holdT) },
      blue: { x: r2(G.gk.blue.x), y: r2(G.gk.blue.y), holdT: r2(G.gk.blue.holdT) },
    },
    stats: {
      shots: { red: G.stats.shots.red, blue: G.stats.shots.blue },
      saves: { red: G.stats.saves.red, blue: G.stats.saves.blue },
      hits: { red: G.stats.hits.red, blue: G.stats.hits.blue },
      passes: { red: G.stats.passes.red, blue: G.stats.passes.blue },
    },
    record: {
      wins: G.record.wins, losses: G.record.losses, streak: G.record.streak,
      bestStreak: G.record.bestStreak, difficulty: G.record.difficulty, legendWin: G.record.legendWin,
    },
    muted: G.muted, track: G.track, aiOn: G.aiOn, autoSwitch: G.autoSwitch,
    hintT: r2(G.hintT), time: r2(G.time), goalBy: G.goalBy,
    parts: G.parts.length, errors: G.errors.slice(),
  };
}

/* ── тестовый API ───────────────────────────────────────────── */
function normResult(result) {
  if (result === true || result === 'red' || result === 'w' || result === 'win') return 'win';
  if (result === false || result === 'blue' || result === 'l' || result === 'lose') return 'lose';
  if (result === 'draw' || result === 'd') return 'draw';
  if (result === undefined) {
    return G.score.red > G.score.blue ? 'win' : G.score.red < G.score.blue ? 'lose' : 'draw';
  }
  return null;
}

window.__test = {
  start(diff) {
    startMatch(diff);
    G.vsT = 0;
    beginPlay();
    return G.state;
  },
  menu() { G.paused = false; toTitle(); return G.state; },
  state() { return stateSnap(); },
  press(code) {
    onKeyDown({ code, metaKey: false, ctrlKey: false, altKey: false, repeat: false, preventDefault() {} });
  },
  release(code) {
    onKeyUp({ code, preventDefault() {} });
  },
  tap(code) { this.press(code); this.release(code); },
  sim(seconds, dt) {
    dt = dt || 1 / 60;
    if (!(seconds > 0) || !(dt > 0)) return 0;
    if (G.paused || G.frozen) return 0;
    const oldNoSfx = G.noSfx;
    G.noSfx = true;
    let t = 0, steps = 0;
    try {
      while (t < seconds - 1e-9 && steps < 400000) {
        const d = Math.min(dt, seconds - t);
        G.uiT += d;
        if (G.state === 'title' || G.state === 'help') { t += d; steps++; if (steps > 20) break; continue; }
        G.time += d;
        stepGame(d);
        t += d; steps++;
      }
    } finally {
      G.noSfx = oldNoSfx;
    }
    return t;
  },
  freeze(on) { G.frozen = !!on; return G.frozen; },
  seed(n) { G.rng = mulberry32((n >>> 0) || 1); return n; },
  toggleMute() { toggleMute(); return G.muted; },
  place(team, idx, x, y) {
    if (team !== 'red' && team !== 'blue') return false;
    if (!(idx >= 0 && idx <= 3)) return false;
    const s = idx === 3 ? G.gk[team] : G[team][idx | 0];
    s.x = Number(x); s.y = Number(y);
    s.vx = 0; s.vy = 0;
    if (s.gk) { s.y = clamp(s.y, RINK.IT + 20, RINK.IB - 20); }
    else { clampSkater(s); }
    if (s === G.puck.owner) syncHeldPuck();
    return { x: s.x, y: s.y };
  },
  givePuck(team, idx) {
    if (G.state !== 'play') return false;
    if (team !== 'red' && team !== 'blue') return false;
    if (!(idx >= 0 && idx <= 3)) return false;
    const sk = idx === 3 ? G.gk[team] : G[team][idx | 0];
    const p = G.puck;
    G.faceoffT = 0;
    G.charging = false; G.charge = 0;
    p.mode = 'held'; p.owner = sk; p.isShot = false; p.isPass = false; p.passTo = null;
    p.noPickT = 0; p.vx = 0; p.vy = 0; p.trail = [];
    p.lastTouch = team; p.lastShooter = null;
    G.pickCd[team] = 0; G.pickCd[team === 'red' ? 'blue' : 'red'] = 0;
    if (sk.gk) { sk.holdT = sk.clearDelay || 0.5; sk.holdCd = 0.1; }
    else if (team === 'red') { G.active = sk.idx; sk.windup = 0; }
    else { G.brain.passCd = Math.max(G.brain.passCd, 0.8); G.brain.shootCd = Math.max(G.brain.shootCd, 0.45); }
    syncHeldPuck();
    return true;
  },
  setAI(on) {
    G.aiOn = !!on;
    if (!G.aiOn) {
      for (const s of G.blue) { s.windup = 0; s.checkT = 0; s.checkTryT = 0; }
      G.charging = false; G.charge = 0;
    }
    return G.aiOn;
  },
  setAutoSwitch(on) { G.autoSwitch = !!on; return G.autoSwitch; },
  setScore(red, blue) {
    if (red && typeof red === 'object') { blue = red.blue; red = red.red; }
    G.score = { red: Math.max(0, Math.floor(Number(red) || 0)), blue: Math.max(0, Math.floor(Number(blue) || 0)) };
    return { red: G.score.red, blue: G.score.blue };
  },
  setPeriod(p, opts) {
    G.period = clamp(Math.floor(Number(p) || 0), 0, PHYS.periods - 1);
    if (opts && typeof opts === 'object') {
      if (opts.ot !== undefined) G.ot = !!opts.ot;
      if (opts.clock !== undefined) G.clock = Number(opts.clock) || 0;
    }
    return { period: G.period, ot: G.ot, clock: G.clock };
  },
  setClock(sec) { G.clock = Number(sec) || 0; return G.clock; },
  forceGoal(team) { return goalScored(team); },
  forceEnd(result) {
    if (G.state === 'over') return false;
    const res = normResult(result);
    if (!res) return false;
    return finishMatch(res);
  },
  poke(obj) { if (obj && typeof obj === 'object') Object.assign(G, obj); return true; },
  pollGamepad() { return pollGamepad(); },
  errors() { return G.errors.slice(); },
  resize() { return resize(); },
};

/* ── запуск ─────────────────────────────────────────────────── */
function initGame() {
  G.canvas = document.getElementById('c');
  G.wrap = document.getElementById('wrap');
  G.scan = document.getElementById('scan');
  if (!G.canvas) return;
  G.canvas.width = W; G.canvas.height = H;
  G.ctx = G.canvas.getContext('2d');
  if (G.ctx) G.ctx.imageSmoothingEnabled = false;

  window.addEventListener('error', (e) => {
    if (G.errors.length < 30) G.errors.push(String((e && e.message) || 'error'));
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e && e.reason;
    if (G.errors.length < 30) G.errors.push(String((r && r.message) || r || 'rejection'));
  });

  G.red = [0, 1, 2].map((i) => makeSkater('red', i, ['C', 'W', 'D'][i]));
  G.blue = [0, 1, 2].map((i) => makeSkater('blue', i, ['C', 'W', 'D'][i]));
  G.gk.red = makeGoalie('red');
  G.gk.blue = makeGoalie('blue');
  G.puck = { mode: 'dead', owner: null, x: CX, y: CY, vx: 0, vy: 0, isShot: false, isPass: false, passTo: null, noPickT: 0, lastShooter: null, lastTouch: null, trail: [], power: 0, originX: CX, originY: CY, shotT: 0, toX: CX, toY: CY };
  G.stats = { shots: { red: 0, blue: 0 }, saves: { red: 0, blue: 0 }, hits: { red: 0, blue: 0 }, passes: { red: 0, blue: 0 } };

  loadRecord();
  try { G.muted = localStorage.getItem(LS_MUTE) === '1'; } catch (e) { G.muted = false; }
  try { SND.setMuted(G.muted); } catch (e) {}
  resetFaceoff(0);
  G.state = 'title'; G.active = 0; G.track = '';

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    if (G.charging) { keys.clear(); actionAUp(); } else keys.clear();
  });
  G.canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  G.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 80));
  if (typeof ResizeObserver !== 'undefined' && G.wrap) {
    try { new ResizeObserver(() => resize()).observe(G.wrap); } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) keys.clear();
  });

  resize();
  G.ready = true;
  requestAnimationFrame(frame);
}

initGame();
