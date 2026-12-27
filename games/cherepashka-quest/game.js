/* ═══════════════════════════════════════════════════════════════
   «ЧЕРЕПАШКА: НОВОГОДНИЙ ПОХОД» — движок игры.
   ретро-платформер в духе ZX Spectrum: 256×192, палитра Sinclair, чиптюн-музыка.
   Герой — новогодняя черепашка Тёша (11×19, вдвое меньше классического
   героя-платформера), весь мир вокруг него тоже вдвое меньше: тайл 8px,
   комната 32×22 тайла. Снежная Королева украла ёлку — Тёша возвращает
   её через 8 глав и 8 боссов. Снежинки вместо огненных шаров: снеговик
   «замерзает» и разлетается осколками ровно через 2 секунды; клик мыши
   даёт трёхзвёздный залп; пингвины-помощники кидают снежки.
   ═══════════════════════════════════════════════════════════════ */
'use strict';

const TQ = window.TQ_LEVELS;
const MW = TQ.MW, MH = TQ.MH, TILE = TQ.TILE;      // 32 × 22, тайл 8
const W = 256, H = 192, HUD = 16, PY = HUD;        // поле 256×176
const FLOOR_Y = PY + (MH - 1) * TILE;              // 184 — верх ряда пола (ряд 21)

/* ── палитра ZX Spectrum ─────────────────────────────────────── */
const P = {
  black: '#000000', blue: '#0044ff', red: '#ff0000', mag: '#ff00ff',
  green: '#00ff00', cyan: '#00ffff', yel: '#ffff00', white: '#ffffff',
  dblue: '#0000aa', dred: '#aa0000', dgreen: '#00aa00', dcyan: '#00aaaa',
  dyel: '#aaaa00', dmag: '#aa00aa', grey: '#555555', lgrey: '#aaaaaa',
  skin: '#ffcc88', brown: '#aa6622', dbrown: '#553311', pink: '#ff88aa',
  tgreen: '#22cc44', tshell: '#007722', tsand: '#88ddaa',
};
/* Рамка Spectrum меняется по уровню */
const BORDER_COLORS = [P.dgreen, P.blue, P.dred, P.dmag, P.dblue, P.dcyan, P.dyel, P.red];

const cv = document.getElementById('c');
const cx = cv.getContext('2d');
cv.width = W; cv.height = H;
cx.imageSmoothingEnabled = false;
const bossImg = document.getElementById('boss');   // DOM-оверлей для SMIL-анимации

/* ── ввод ────────────────────────────────────────────────────── */
const keys = {};
const mouse = { x: W / 2, y: H / 2 };
let mousePressed = false;                          // клик-выстрел (одноразовый)
let gpStartPrev = false, gpStartAPrev = false;

function keyDown(...codes) { return codes.some(c => keys[c]); }
function gpState() {
  const none = { mx: 0, jump: false, fire: false, start: false };
  if (!document.hasFocus()) return none;
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const p of gps) if (p && p.connected) { gp = p; break; }
  if (!gp) return none;
  const b = gp.buttons || [], ax = gp.axes || [];
  const pressed = i => !!(b[i] && b[i].pressed);
  const value = i => b[i] && typeof b[i].value === 'number' ? b[i].value : (pressed(i) ? 1 : 0);
  let mx = Math.abs(ax[0] || 0) > 0.3 ? ax[0] : 0;
  if (pressed(14)) mx = -1;
  if (pressed(15)) mx = 1;
  return {
    mx,
    jump: pressed(0),
    fire: pressed(2) || value(7) > 0.4,
    start: pressed(9),
  };
}

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function canvasToGame(clientX, clientY) {
  const r = cv.getBoundingClientRect();
  return { x: (clientX - r.left) / r.width * W, y: (clientY - r.top) / r.height * H };
}
cv.addEventListener('mousemove', e => {
  const p = canvasToGame(e.clientX, e.clientY);
  mouse.x = p.x; mouse.y = p.y;
});
cv.addEventListener('mousedown', e => {
  const p = canvasToGame(e.clientX, e.clientY);
  mouse.x = p.x; mouse.y = p.y;
  mousePressed = true;
  unlockAudio();
});
cv.addEventListener('touchstart', e => {
  const t = e.touches[0];
  const p = canvasToGame(t.clientX, t.clientY);
  mouse.x = p.x; mouse.y = p.y;
  mousePressed = true;
  unlockAudio();
  e.preventDefault();
}, { passive: false });

/* ── сенсорное управление (телефоны/планшеты) ────────────────── */
const IS_TOUCH = (() => {
  const q = /[?&]touch=(1|0)/.exec(location.search);
  if (q) return q[1] === '1';
  return (window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints || 0) > 0;
})();
const tc = { left: false, right: false, jump: false, fire: false };
let tcStart = false;                               // нажатие кнопки на титуле/финале
if (IS_TOUCH) {
  document.documentElement.classList.add('tc-on');
  const layer = document.getElementById('tc');
  if (layer) {
    for (const btn of layer.querySelectorAll('button[data-tc]')) {
      const name = btn.dataset.tc;
      const press = e => {
        e.preventDefault();
        if (name === 'pause') { togglePause(); return; }
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        tc[name] = true; btn.classList.add('on');
        tcStart = true;
        unlockAudio();
      };
      const release = () => {
        if (name === 'pause') return;
        tc[name] = false; btn.classList.remove('on');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      btn.addEventListener('contextmenu', e => e.preventDefault());
    }
  }
}

/* ── звук: WebAudio-чиптюн ───────────────────────────────────── */
let AC = null, musicGain = null, sfxGain = null;
let musicOn = true, musicTimer = null;

function unlockAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    musicGain = AC.createGain(); musicGain.gain.value = 0.16; musicGain.connect(AC.destination);
    sfxGain = AC.createGain(); sfxGain.gain.value = 0.22; sfxGain.connect(AC.destination);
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
  const n = AC.createBufferSource();
  const buf = AC.createBuffer(1, Math.max(1, (AC.sampleRate * dur) | 0), AC.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  n.buffer = buf;
  const g = AC.createGain();
  const t0 = AC.currentTime + (when || 0);
  g.gain.setValueAtTime(vol || 0.5, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  n.connect(g); g.connect(musicGain);
  n.start(t0);
}

/* Сокращённые названия нот → частоты (октавы 2..6) */
const NOTE = {};
(() => {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  for (let oct = 2; oct <= 6; oct++)
    for (let i = 0; i < 12; i++)
      NOTE[names[i] + oct] = 440 * Math.pow(2, (oct - 4) + (i - 9) / 12);
})();
const N = (s) => s === '.' ? 0 : (NOTE[s] || 0);

/* Мелодии: массив [нота, длительность в шагах] (шаг = 1/8 доли) */
const TRACKS = {
  /* Лёгкая походная тема для уровней (Am–F–C–G) */
  level: {
    bpm: 150,
    lead: 'A4 . C5 . E5 . C5 . A4 . G4 . E4 . G4 . A4 . . . ' +
          'E5 . D5 . C5 . D5 . E5 . G5 . E5 . D5 . C5 . . . ' +
          'A4 . C5 . E5 . G5 . E5 . C5 . A4 . C5 . . . . . ' +
          'D5 . C5 . B4 . C5 . D5 . E5 . D5 . C5 . B4 . A4 .',
    bass: 'A2 . . . E3 . . . A2 . . . E3 . . . F2 . . . C3 . . . F2 . . . C3 . . . ' +
          'C3 . . . G3 . . . C3 . . . G3 . . . G2 . . . D3 . . . G2 . . . D3 . . . ' +
          'A2 . . . E3 . . . A2 . . . E3 . . . F2 . . . C3 . . . F2 . . . C3 . . . ' +
          'G2 . . . D3 . . . G2 . . . D3 . . . C3 . . . G3 . . . C3 . . . G3 . . .',
    hat: 1,
  },
  /* Таинственная зимняя тема заглавного экрана (Dm) */
  title: {
    bpm: 108,
    lead: 'D5 . . . F5 . . . A5 . . . F5 . . . G5 . . . B5 . . . D6 . . . B5 . . . ' +
          'A5 . . . F5 . . . D5 . . . C5 . . . A4 . . . D5 . . .',
    bass: 'D3 . . . . . . . A2 . . . . . . . G2 . . . . . . . A2 . . . . . . . ' +
          'D3 . . . . . . . F3 . . . . . . . G2 . . . . . . . D3 . . . D3 . . .',
    hat: 0,
  },
  /* Напряжённая тема боя с боссом (Em) */
  boss: {
    bpm: 168,
    lead: 'E5 E5 . E5 G5 . F5 E5 D5 . . . E5 E5 . E5 B5 . A5 G5 F5 . . . ' +
          'E5 E5 . E5 G5 . F5 E5 D5 . . . B4 . . . B4 . . . C5 . . . D5 . . .',
    bass: 'E3 . E3 . E3 . E3 . G3 . G3 . E3 . E3 . E3 . E3 . E3 . E3 . ' +
          'E3 . E3 . E3 . E3 . G3 . G3 . E3 . E3 . A3 . A3 . A3 . A3 . A3 . A3 .',
    hat: 1,
  },
};

let currentTrack = null, trackStep = 0, trackNextTime = 0;
function playTrack(name) {
  if (currentTrack === name) return;
  currentTrack = name; trackStep = 0;
  if (AC) trackNextTime = AC.currentTime + 0.05;
}
function stopMusic() { currentTrack = null; }

function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!AC || !musicOn || !currentTrack) return;
    const tr = TRACKS[currentTrack];
    if (!tr) return;
    const stepDur = 60 / tr.bpm / 2;                 // 1/8 доли
    const lead = tr.lead.split(/\s+/), bass = tr.bass.split(/\s+/);
    while (trackNextTime < AC.currentTime + 0.2) {
      const w = trackNextTime - AC.currentTime;
      const li = lead[trackStep % lead.length];
      const f = N(li);
      if (f) tone(f, stepDur * 0.9, 'square', w, 0.9);
      const bi = bass[trackStep % bass.length];
      const bf = N(bi);
      if (bf) tone(bf, stepDur * 0.95, 'triangle', w, 1.0);
      if (tr.hat && trackStep % 2 === 1) noise(0.03, w, 0.12);
      trackNextTime += stepDur;
      trackStep++;
    }
  }, 60);
}

/* ── звуковые эффекты ────────────────────────────────────────── */
function sfxShoot()   { tone(988, 0.07, 'square', 0, 0.7, sfxGain); tone(1480, 0.05, 'square', 0.03, 0.5, sfxGain); }
function sfxHit()     { tone(247, 0.12, 'sawtooth', 0, 0.8, sfxGain); }
function sfxExplode() { noise(0.35, 0, 0.8); tone(123, 0.3, 'sawtooth', 0, 0.8, sfxGain); }
function sfxPickup()  { tone(1046, 0.06, 'square', 0, 0.6, sfxGain); tone(1568, 0.08, 'square', 0.05, 0.6, sfxGain); }
function sfxLife()    { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.1, 'square', i * 0.07, 0.6, sfxGain)); }
function sfxJump()    { tone(440, 0.07, 'square', 0, 0.4, sfxGain); }
function sfxHurt()    { tone(196, 0.2, 'sawtooth', 0, 0.8, sfxGain); tone(147, 0.25, 'sawtooth', 0.1, 0.8, sfxGain); }
function sfxDoor()    { [262, 330, 392, 523].forEach((f, i) => tone(f, 0.12, 'triangle', i * 0.09, 0.7, sfxGain)); }
function sfxBossHit() { tone(175, 0.1, 'square', 0, 0.8, sfxGain); noise(0.08, 0, 0.4); }
function sfxPenguin() { tone(1318, 0.05, 'square', 0, 0.5, sfxGain); tone(1760, 0.06, 'square', 0.04, 0.5, sfxGain); }

/* ── тайлы и фон ─────────────────────────────────────────────── */
function tileX(c) { return c * TILE; }
function tileY(r) { return PY + r * TILE; }

/* цвет кирпичей на каждой из 8 глав: основа и блик */
const BRICK_COLORS = [
  { base: P.dgreen, hi: P.green },   // 0 — зелёные
  { base: P.dblue,  hi: P.cyan },    // 1 — синие
  { base: P.dmag,   hi: P.mag },     // 2 — пурпурные
  { base: P.dcyan,  hi: P.cyan },    // 3 — бирюзовые
  { base: P.dyel,   hi: P.yel },     // 4 — жёлтые
  { base: P.dred,   hi: P.red },     // 5 — красные
  { base: P.brown,  hi: P.skin },    // 6 — оранжевые
  { base: P.grey,   hi: P.white },   // 7 — ледяные белые
];
function drawTileBrick(x, y, col) {
  cx.fillStyle = col.base; cx.fillRect(x, y, TILE, TILE);
  cx.fillStyle = P.black;
  cx.fillRect(x, y + 3, TILE, 1); cx.fillRect(x, y + 7, TILE, 1);
  cx.fillRect(x + 3, y, 1, 4); cx.fillRect(x + 6, y + 4, 1, 4); cx.fillRect(x + 1, y + 4, 1, 4);
  cx.fillStyle = col.hi;
  cx.fillRect(x, y, TILE, 1); cx.fillRect(x + 4, y + 4, 4, 1);
}
function drawTileIce(x, y) {
  cx.fillStyle = P.dcyan; cx.fillRect(x, y, TILE, TILE);
  cx.fillStyle = P.cyan;
  cx.fillRect(x + 1, y + 1, 3, 1); cx.fillRect(x + 4, y + 4, 3, 1);
  cx.fillStyle = P.black; cx.fillRect(x, y + 7, TILE, 1);
}
function drawTileStep(x, y) {
  cx.fillStyle = P.white; cx.fillRect(x, y, TILE, 3);
  cx.fillStyle = P.cyan; cx.fillRect(x, y + 2, TILE, 1);
  cx.fillStyle = P.lgrey; cx.fillRect(x + 1, y, 1, 1); cx.fillRect(x + 5, y, 1, 1);
}
function drawRoomTiles(room) {
  const g = room.grid;
  const brickCol = BRICK_COLORS[game.level % BRICK_COLORS.length];
  for (let r = 0; r < MH; r++) {
    for (let c = 0; c < MW; c++) {
      const ch = g[r][c];
      const x = tileX(c), y = tileY(r);
      if (ch === '#') drawTileBrick(x, y, brickCol);
      else if (ch === '=') drawTileIce(x, y);
      else if (ch === '-') drawTileStep(x, y);
    }
  }
}

/* Дверь-выход из последней комнаты (арка на полу). open=true — светится */
function drawExitDoor(x, y, open, t) {
  const gx = tileX(x), gy = tileY(y);           // левый верх тайла выхода (30, 20)
  cx.fillStyle = open ? P.yel : P.grey;
  cx.fillRect(gx, gy - 16, TILE, 24);
  cx.fillStyle = open ? P.dyel : P.black;
  cx.fillRect(gx + 1, gy - 14, TILE - 2, 22);
  if (open) {
    const pulse = (Math.sin(t * 6) + 1) / 2;
    cx.fillStyle = pulse > 0.5 ? P.white : P.yel;
    cx.fillRect(gx + 3, gy - 10, 2, 2);
    cx.fillStyle = P.green;
    cx.fillRect(gx + 2, gy - 2, 4, 2);
  } else {
    cx.fillStyle = P.red;
    cx.fillRect(gx + 3, gy - 6, 2, 4);          // замок
  }
}

/* ── спрайты (процедурный пиксель-арт) ───────────────────────── */
function px(x, y, w, h, col) { cx.fillStyle = col; cx.fillRect(x | 0, y | 0, w, h); }

/* Черепашка Тёша 11×19. x,y — левый верх. dir: 1 вправо, -1 влево.
   На голове — новогодний колпачок с помпоном. */
function drawHero(h, t) {
  const x = h.x, y = h.y;
  if (h.inv > 0 && ((t * 12) | 0) % 2 === 0) return;   // мигание при неуязвимости
  const step = h.onGround && Math.abs(h.vx) > 3 ? ((t * 8) | 0) % 2 : 0;
  const legOff = step ? 1 : -1;
  /* колпачок */
  px(x + 2, y, 7, 3, P.red);
  px(x + 5, y - 2, 3, 3, P.red);
  px(x + 6, y - 3, 2, 2, P.white);                     // помпон
  px(x + 2, y + 3, 7, 1, P.white);                     // мех колпачка
  /* голова */
  px(x + 3, y + 4, 6, 4, P.tgreen);
  px(x + (h.dir > 0 ? 6 : 4), y + 5, 1, 1, P.black);   // глаз
  px(x + (h.dir > 0 ? 8 : 3), y + 6, 1, 1, P.black);   // второй глаз/пасть
  /* панцирь */
  px(x + 1, y + 8, 9, 6, P.tshell);
  px(x + 3, y + 9, 5, 4, P.tgreen);                    // узор
  px(x + 4, y + 10, 3, 2, P.yel);
  px(x + 0, y + 9, 1, 4, P.tshell);
  px(x + 10, y + 9, 1, 4, P.tshell);
  /* туловище и лапы */
  px(x + 2, y + 14, 7, 2, P.tsand);
  px(x + 2, y + 16 + (step ? legOff : 0), 3, 3 - (step ? legOff : 0), P.tgreen);
  px(x + 6, y + 16 + (step ? -legOff : 0), 3, 3 + (step ? legOff : 0) - (step ? legOff : 0), P.tgreen);
  /* лапа-снежинка (指向 выстрела) */
  const armY = y + 10 + (step ? 1 : 0);
  if (h.dir > 0) px(x + 10, armY, 1, 2, P.tsand);
  else px(x, armY, 1, 2, P.tsand);
}

/* Снеговик-разбойник 10×13 (парит). fuse>0 — замерзает. */
function drawSnowman(w, t) {
  const x = w.x, y = w.y;
  const bob = ((t * 6) | 0) % 2;
  const frozen = w.fuse > 0;
  const body = frozen ? P.cyan : P.white;
  const mid = frozen ? P.dcyan : P.lgrey;
  /* ведро-шапка */
  px(x + 2, y, 6, 2, P.dbrown);
  px(x + 1, y + 2, 8, 1, P.dbrown);
  /* голова */
  px(x + 3, y + 3 + bob, 4, 3, body);
  px(x + 3, y + 4 + bob, 1, 1, P.black);               // глаза-угли
  px(x + 6, y + 4 + bob, 1, 1, P.black);
  px(x + (w.dir > 0 ? 7 : 2), y + 5 + bob, 1, 1, P.red); // нос-морковка
  /* туловище */
  px(x + 2, y + 6 + bob, 6, 4, body);
  px(x + 4, y + 7 + bob, 2, 2, mid);                   // пуговицы-угли
  px(x + 0, y + 6 - bob, 2, 3, P.brown);               // ветки-руки
  px(x + 8, y + 7 + bob, 2, 3, P.brown);
  px(x + 2, y + 10 + bob, 6, 3, body);
  if (frozen) {
    /* лёд: иней + таймер заморозки */
    const f = ((t * 14) | 0) % 3;
    px(x + 1, y - 1 - f, 1, 2 + f, P.cyan);
    px(x + 8, y - 2 - f, 1, 3 + f, P.cyan);
    px(x + 4, y - 3, 2, 2, P.white);
    const barW = Math.round(8 * (w.fuse / 2));
    px(x + 1, y - 6, 8, 2, P.black);
    px(x + 1, y - 6, barW, 2, P.cyan);
  }
}

/* Пингвин-помощник 8×8 */
function drawPenguin(b, t) {
  const x = b.x, y = b.y;
  const hop = b.onGround ? 0 : -1;
  px(x + 1, y + hop, 6, 6, P.black);                   // тело
  px(x + 2, y + 2 + hop, 4, 4, P.white);               // живот
  px(x + 2, y + 1 + hop, 1, 1, P.white);               // глаза
  px(x + 5, y + 1 + hop, 1, 1, P.white);
  px(x + (b.dir > 0 ? 6 : 1), y + 2 + hop, 1, 1, P.yel); // клюв
  px(x + 1, y + 6 + hop, 2, 2, P.yel);                 // лапы
  px(x + 5, y + 6 + hop, 2, 2, P.yel);
  px(x + 0, y + 3 + hop, 1, 3, P.black);               // крыло
  px(x + 7, y + 3 + hop, 1, 3, P.black);
  if (b.cool > 0 && b.cool < 0.2) px(x + (b.dir > 0 ? 7 : -1), y + 2, 2, 2, P.cyan); // вспышка
}

/* Белочка (декорация) 7×6 */
function drawSquirrel(s, t) {
  const x = s.x, y = s.y;
  const run = ((t * 8) | 0) % 2;
  px(x + 5, y - 2, 2, 5, P.brown);                     // хвост
  px(x + 1, y + 1, 5, 4, P.brown);                     // тело
  px(x + 0, y, 3, 3, P.brown);                         // голова
  px(x + 0, y - 1, 1, 2, P.brown);                     // ушко
  px(x + 0, y + 1, 1, 1, P.black);                     // глаз
  px(x + 1, y + 5, 2, 1 + run, P.dbrown);              // лапы
  px(x + 4, y + 5, 2, 1 + (1 - run), P.dbrown);
  px(x + 2, y + 2, 2, 1, P.yel);                       // орешек
}

/* Ёлочный шар — восстанавливает жизнь 6×6 */
function drawBall(b, t) {
  const x = b.x + 3, y = b.y + 3 + Math.sin(t * 4 + b.x) * 1;
  const r = 2.5 + Math.sin(t * 6) * 0.5;
  cx.fillStyle = P.dred;
  cx.beginPath(); cx.arc(x, y, r + 1, 0, 7); cx.fill();
  cx.fillStyle = P.red;
  cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  cx.fillStyle = P.white;
  cx.beginPath(); cx.arc(x - 1, y - 1, 1, 0, 7); cx.fill();
  px(x - 1, y - 4, 2, 2, P.yel);                       // крючок
}

/* Снежинка (бонус) 5×6 */
function drawFlake(f, t) {
  const x = f.x, y = f.y + Math.sin(t * 3 + f.x) * 1;
  const spin = ((t * 4) | 0) % 2;
  px(x + 2, y, 1, 6, P.white);
  px(x, y + 2 + (spin ? 1 : 0), 5, 1, P.white);
  px(x + (spin ? 0 : 1), y + (spin ? 1 : 0), 1, 1, P.cyan);
  px(x + 4 - (spin ? 0 : 1), y + (spin ? 4 : 5), 1, 1, P.cyan);
  px(x + 2, y + 2, 1, 1, P.cyan);
}

/* Место сброса подарка (собираемое) 7×7 */
function drawGiftSpot(s, t) {
  const x = s.x, y = s.y;
  const glow = ((t * 3) | 0) % 2;
  px(x, y + 2, 7, 5, glow ? P.green : P.dgreen);       // коробка
  px(x + 3, y + 2, 1, 5, P.yel);                       // лента
  px(x, y + 4, 7, 1, P.yel);
  px(x + 2, y, 3, 2, P.yel);                           // бант
  px(x + 1, y + 1, 1, 1, P.red);
  px(x + 5, y + 1, 1, 1, P.red);
}

/* Сугроб (сплошная преграда) 8×8 */
function drawDrift(d, t) {
  const x = d.x, y = d.y;
  px(x, y + 3, 8, 5, P.white);
  px(x + 1, y + 1, 6, 4, P.white);
  px(x + 2, y, 4, 3, P.white);
  px(x + 1, y + 6, 6, 2, P.lgrey);
  const glow = ((t * 2) | 0) % 2;
  px(x + 3, y + 2, 1, 1, glow ? P.cyan : P.white);     // искорка мороза
  px(x + 5, y + 4, 1, 1, glow ? P.white : P.cyan);
}

/* Снаряды */
function drawFlakeShot(f) {
  px(f.x - 2, f.y - 2, 4, 4, P.white);
  px(f.x - 1, f.y - 1, 2, 2, P.cyan);
  px(f.x - 2, f.y, 1, 1, P.cyan); px(f.x + 2, f.y, 1, 1, P.cyan);
}
function drawSnowball(f) {
  px(f.x - 1, f.y - 1, 3, 3, P.white);
  px(f.x, f.y, 1, 1, P.cyan);
}
function drawBossFire(f) {
  px(f.x - 3, f.y - 3, 6, 6, P.dmag);
  px(f.x - 1, f.y - 1, 3, 3, P.mag);
  px(f.x - 1, f.y - 3, 1, 1, P.white); px(f.x + 1, f.y + 2, 1, 1, P.white);
}

/* Частицы взрыва */
function drawParticles(list) {
  for (const p of list) px(p.x, p.y, p.s, p.s, p.col);
}

/* ── константы игры ──────────────────────────────────────────── */
const HERO_W = 11, HERO_H = 19;
const RUN = 47.5, JUMP_V = 190, GRAV = 600;          // прыжок ≈30px (3.75 тайла)
const FUSE = 2.0;                                    // снеговик замерзает ровно 2 секунды
const SHOT_CD = 0.25, SHOT_SPEED = 130;
const VOLLEY = 3;                                    // трёхзвёздный залп
const MAX_LIVES = 5, START_LIVES = 3;
const LEVEL_COUNT = TQ.LEVELS.length;

/* ── состояние игры ──────────────────────────────────────────── */
const game = {
  state: 'title',            // title | play | transition | gameover | victory
  paused: false,
  level: 0, room: 0,
  rooms: null,               // массив комнат текущего уровня
  collected: null,           // Set "ri:idx" — собранные предметы
  score: 0, lives: START_LIVES,
  hiScore: 0,
  t: 0,                      // общее время (сек)
  shake: 0,
  hero: { x: 0, y: 0, w: HERO_W, h: HERO_H, vx: 0, vy: 0, onGround: false, dir: 1, inv: 0, cool: 0 },
  entryX: 4,                 // точка появления при входе в комнату
  snowmen: [], flakes: [], giftSpots: [], penguins: [], squirrels: [],
  balls: [], drifts: [],
  shots: [], snowballs: [], bossShots: [], particles: [],
  boss: null, doorOpen: false,
  transition: null,          // { phase:'out'|'in', t, dir, targetRoom, targetLevel }
  msg: null, msgT: 0,        // всплывающее сообщение (таунт босса и т.п.)
  ballTimer: 0,
};
try { game.hiScore = parseInt(localStorage.getItem('tq-hi') || '0', 10) || 0; } catch (e) {}

/* ── тайлы: столкновения ─────────────────────────────────────── */
function solidTile(c, r) {
  if (r < 0 || r >= MH) return true;                        // потолок/пол всегда
  const last = game.rooms.length - 1;
  if (c < 0) return game.room === 0;                        // слева: проход, если не первая
  if (c >= MW) return game.room === last && !game.doorOpen; // справа: проход, кроме закрытой двери
  const g = game.rooms[game.room].grid;
  /* закрытая дверь занимает колонку выхода (ряды 18..20) — преграда */
  if (game.room === last && !game.doorOpen) {
    const ex = game.rooms[last].spawns.exit;
    if (ex && c === ex.c && r >= 18 && r <= 20) return true;
  }
  const ch = g[r][c];
  return ch === '#' || ch === '=';
}
/* сугробы — сплошные препятствия 8×8 */
function driftAt(x, y, w, h) {
  for (const d of game.drifts) {
    if (x < d.x + d.w && x + w > d.x && y < d.y + d.h && y + h > d.y) return d;
  }
  return null;
}

/* Движение с тайловыми столкновениями. e: {x,y,w,h,vx,vy,onGround}
   Мировые координаты y смещены на PY (ряд 0 начинается с y=PY),
   поэтому ряд сетки = floor((y - PY) / TILE). */
function moveBody(e, dt, oneWay) {
  const grid = game.rooms[game.room].grid;
  const rowOf = (y) => Math.floor((y - PY) / TILE);
  /* горизонталь */
  e.x += e.vx * dt;
  const r0 = clamp(rowOf(e.y), 0, MH - 1);
  const r1 = clamp(rowOf(e.y + e.h - 1), 0, MH - 1);
  if (e.vx > 0) {
    const c = Math.floor((e.x + e.w) / TILE);
    for (let r = r0; r <= r1; r++) {
      if (solidTile(c, r) || (oneWay && driftAt(e.x, e.y, e.w, e.h))) { e.x = c * TILE - e.w; e.vx = 0; break; }
    }
  } else if (e.vx < 0) {
    const c = Math.floor(e.x / TILE);
    for (let r = r0; r <= r1; r++) {
      if (solidTile(c, r) || (oneWay && driftAt(e.x, e.y, e.w, e.h))) { e.x = (c + 1) * TILE; e.vx = 0; break; }
    }
  }
  /* вертикаль */
  const prevBottom = e.y + e.h;
  e.y += e.vy * dt;
  e.onGround = false;
  if (e.vy >= 0) {
    const r = rowOf(e.y + e.h);
    for (let c = Math.floor(e.x / TILE); c <= Math.floor((e.x + e.w - 1) / TILE); c++) {
      if (solidTile(c, r)) { e.y = PY + r * TILE - e.h; e.vy = 0; e.onGround = true; break; }
      if (oneWay && r >= 0 && r < MH && grid[r][c] === '-' &&
          prevBottom <= PY + r * TILE + 2) { e.y = PY + r * TILE - e.h; e.vy = 0; e.onGround = true; break; }
    }
    /* сугробы: приземление сверху */
    if (oneWay) {
      for (const d of game.drifts) {
        if (e.x + e.w > d.x + 1 && e.x < d.x + d.w - 1 && prevBottom <= d.y + 2 &&
            e.y + e.h >= d.y && e.y + e.h <= d.y + 5) {
          e.y = d.y - e.h; e.vy = 0; e.onGround = true; break;
        }
      }
    }
  } else {
    const r = rowOf(e.y);
    for (let c = Math.floor(e.x / TILE); c <= Math.floor((e.x + e.w - 1) / TILE); c++) {
      if (solidTile(c, r)) { e.y = PY + (r + 1) * TILE; e.vy = 0; break; }
    }
  }
}

/* ── загрузка уровня / комнаты ───────────────────────────────── */
function loadLevel(li) {
  game.level = li;
  game.rooms = TQ.buildLevel(li);
  game.collected = new Set();
  game.doorOpen = false;
  game.boss = null;
  enterRoom(0, 'spawn');
  playTrack('level');
}

function enterRoom(ri, side) {
  game.room = ri;
  const room = game.rooms[ri];
  const sp = room.spawns;
  const h = game.hero;
  if (side === 'spawn' && sp.player) {
    h.x = tileX(sp.player.c) + 4 - HERO_W / 2;
    h.y = tileY(sp.player.r) + TILE - HERO_H;
  } else if (side === 'left') {                 // вход слева: колонка 1
    h.x = TILE + 2; h.y = FLOOR_Y - HERO_H;
  } else {                                      // вход справа: колонка 30
    h.x = tileX(MW - 2) + TILE - HERO_W - 2; h.y = FLOOR_Y - HERO_H;
  }
  h.vx = 0; h.vy = 0; h.inv = 1;
  game.entryX = h.x;
  spawnRoomEntities(room, ri);
  /* босс — только последняя комната */
  if (ri === game.rooms.length - 1 && sp.boss) {
    if (!game.boss) {
      game.boss = {
        x: tileX(sp.boss.c) - 12, y: tileY(sp.boss.r) - 12, w: 24, h: 24,
        hp: 4 + game.level, maxHp: 4 + game.level,
        alive: true, t: 0, shootT: 1.5, hitT: 0, baseY: tileY(sp.boss.r) - 12,
      };
      showBossImg();
      msg(TQ.BOSSES[game.level].name + ': «' + TQ.BOSSES[game.level].taunt + '»', 3);
      playTrack('boss');
    } else {
      placeBoss();
      showBossImg();
      playTrack('boss');
    }
  } else {
    game.boss = null;
    hideBossImg();
  }
  game.balls = game.balls.filter(b => b.room === ri);
  game.ballTimer = 0;
}

function spawnRoomEntities(room, ri) {
  const sp = room.spawns;
  game.snowmen = [];
  for (let i = 0; i < sp.snowman.length; i++) {
    if (game.collected.has(ri + ':w' + i)) continue;
    const s = sp.snowman[i];
    game.snowmen.push({
      x: tileX(s.c) - 1, y: tileY(s.r) - 13, w: 10, h: 13,
      vx: 0, vy: 0, dir: 1, fuse: 0, t: Math.random() * 6,
      homeX: tileX(s.c), homeY: tileY(s.r) - 13, dead: false,
    });
  }
  game.flakes = [];
  for (let i = 0; i < sp.flake.length; i++) {
    if (game.collected.has(ri + ':f' + i)) continue;
    const s = sp.flake[i];
    game.flakes.push({ x: tileX(s.c) + 1, y: tileY(s.r) + 1, w: 5, h: 6 });
  }
  game.giftSpots = [];
  for (let i = 0; i < sp.giftSpot.length; i++) {
    if (game.collected.has(ri + ':g' + i)) continue;
    const s = sp.giftSpot[i];
    game.giftSpots.push({ x: tileX(s.c) + 1, y: tileY(s.r) + 1, w: 7, h: 7 });
  }
  /* статические ёлочные шары из сетки (key — чтобы не респавнить подобранные) */
  for (let i = 0; i < sp.ball.length; i++) {
    const key = ri + ':b' + i;
    if (game.collected.has(key)) continue;
    const s = sp.ball[i];
    game.balls.push({ x: tileX(s.c) + 1, y: tileY(s.r) + 1, room: ri, t: 0, key });
  }
  game.penguins = [];
  for (let i = 0; i < sp.penguin.length; i++) {
    const s = sp.penguin[i];
    game.penguins.push({
      x: tileX(s.c), y: tileY(s.r) + TILE - 8, w: 8, h: 8,
      vx: 0, vy: 0, onGround: false, dir: 1, cool: 0, hopT: Math.random(),
    });
  }
  game.squirrels = [];
  for (let i = 0; i < sp.squirrel.length; i++) {
    const s = sp.squirrel[i];
    game.squirrels.push({
      x: tileX(s.c) + 1, y: tileY(s.r) + TILE - 6, w: 7, h: 6,
      vx: 12.5 * (i % 2 ? 1 : -1), homeX: tileX(s.c), dir: 1,
    });
  }
  game.drifts = [];
  for (const s of sp.drift) {
    game.drifts.push({ x: tileX(s.c), y: tileY(s.r), w: 8, h: 8 });
  }
  game.shots = []; game.snowballs = []; game.bossShots = [];
}

/* ── босс: DOM-оверлей (SMIL-анимация SVG) ───────────────────── */
let bossScale = 1;
function showBossImg() {
  if (!game.boss) return;
  bossImg.src = TQ.BOSSES[game.level].file;
  bossImg.style.display = 'block';
  bossImg.classList.remove('dying');
  positionBoss();
}
function hideBossImg() { bossImg.style.display = 'none'; }
function positionBoss() {
  if (!game.boss || game.boss.deadT > 0) return;
  const b = game.boss;
  bossImg.style.left = (b.x * bossScale) + 'px';
  bossImg.style.top = (b.y * bossScale) + 'px';
  bossImg.style.width = (b.w * bossScale) + 'px';
  bossImg.style.height = (b.h * bossScale) + 'px';
}
function placeBoss() {
  const sp = game.rooms[game.room].spawns;
  if (!game.boss || !sp.boss) return;
  game.boss.x = tileX(sp.boss.c) - 12;
  game.boss.y = game.boss.baseY;
  game.boss.alive = true;
}

function msg(text, sec) { game.msg = text; game.msgT = sec || 2; }

/* ── частицы ─────────────────────────────────────────────────── */
function burst(x, y, n, colors, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (speed || 60) * (0.4 + Math.random() * 0.8);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      s: 1 + ((Math.random() * 2) | 0),
      col: colors[(Math.random() * colors.length) | 0],
      life: 0.5 + Math.random() * 0.6,
    });
  }
}

/* ── вспомогательное ─────────────────────────────────────────── */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function heroRect() { const h = game.hero; return { x: h.x, y: h.y, w: HERO_W, h: HERO_H }; }

/* ── выстрел героя (мышь / клавиша F / геймпад) ────────────────
   Клик мышью — залп летит в точку прицела. Клавиша F и геймпад
   наводятся на ближайшего врага спереди, а не идут строго горизонтально:
   ствол находится на y = hero.y + 6, а снеговик (13px) и босс (24px)
   парят выше этой линии — горизонтальный выстрел не попал бы, и без
   мыши уровень было не пройти. Каждый выстрел — трёхзвёздный залп:
   три снежинки с малым разлётом ±14°. */
function shoot(useMouse) {
  const h = game.hero;
  const sx = h.x + HERO_W / 2, sy = h.y + 6;
  let dx = h.dir, dy = 0;
  if (useMouse) {
    dx = mouse.x - sx; dy = mouse.y - sy;
    const len = Math.hypot(dx, dy);
    if (len < 1) { dx = h.dir; dy = 0; } else { dx /= len; dy /= len; }
  } else {
    const t = aimTarget(sx, sy, h.dir);
    if (t) {
      dx = t.x - sx; dy = t.y - sy;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
    }
  }
  /* трёхзвёздный залп: центр + две снежинки под малым углом */
  const base = Math.atan2(dy, dx);
  for (let i = 0; i < VOLLEY; i++) {
    const a = base + (i - 1) * 0.24;                  // ±14°
    game.shots.push({
      x: sx, y: sy, vx: Math.cos(a) * SHOT_SPEED, vy: Math.sin(a) * SHOT_SPEED, life: 1.6,
    });
  }
  sfxShoot();
}

/* центр ближайшего живого врага впереди по направлению взгляда; null — бить прямо */
function aimTarget(sx, sy, dir) {
  let best = null, bestD = Infinity;
  const look = (x, y) => {
    if ((x - sx) * dir <= 0) return;
    const d = Math.hypot(x - sx, y - sy);
    if (d < bestD) { bestD = d; best = { x, y }; }
  };
  for (const w of game.snowmen) if (!w.dead) look(w.x + w.w / 2, w.y + w.h / 2);
  if (game.boss && game.boss.alive) look(game.boss.x + game.boss.w / 2, game.boss.y + game.boss.h / 2);
  return best;
}

/* ── урон герою ──────────────────────────────────────────────── */
function hurtHero() {
  const h = game.hero;
  if (h.inv > 0 || game.state !== 'play') return;
  game.lives--;
  sfxHurt();
  game.shake = 0.35;
  burst(h.x + HERO_W / 2, h.y + HERO_H / 2, 16, [P.red, P.white, P.cyan], 60);
  if (game.lives <= 0) { gameOver(); return; }
  h.inv = 2;
  h.x = game.entryX; h.y = FLOOR_Y - HERO_H; h.vx = 0; h.vy = 0;
}

function gameOver() {
  game.state = 'gameover';
  hideBossImg();
  stopMusic();
  if (game.score > game.hiScore) saveHi();
  tone(196, 0.4, 'sawtooth', 0, 0.8, sfxGain);
  tone(147, 0.5, 'sawtooth', 0.3, 0.8, sfxGain);
  tone(98, 0.8, 'sawtooth', 0.7, 0.8, sfxGain);
}
function saveHi() {
  game.hiScore = game.score;
  try { localStorage.setItem('tq-hi', String(game.hiScore)); } catch (e) {}
}

/* ── обновление героя ────────────────────────────────────────── */
let gpJumpPrev = false;
function updateHero(dt) {
  const h = game.hero;
  const gp = gpState();
  let mx = 0;
  if (keyDown('ArrowLeft', 'KeyA') || tc.left) mx -= 1;
  if (keyDown('ArrowRight', 'KeyD') || tc.right) mx += 1;
  if (gp.mx) mx = gp.mx;
  if (mx !== 0) h.dir = mx > 0 ? 1 : -1;
  h.vx = mx * RUN;

  const jumpNow = keyDown('ArrowUp', 'KeyW', 'Space') || gp.jump || tc.jump;
  if (jumpNow && !gpJumpPrev && h.onGround) { h.vy = -JUMP_V; sfxJump(); }
  gpJumpPrev = jumpNow;

  h.vy = Math.min(h.vy + GRAV * dt, 280);
  moveBody(h, dt, true);

  h.inv = Math.max(0, h.inv - dt);
  h.cool = Math.max(0, h.cool - dt);

  /* выстрел */
  const fireMouse = mousePressed;
  const fireNow = fireMouse || keyDown('KeyF') || gp.fire || tc.fire;
  if (fireNow && h.cool <= 0) { shoot(fireMouse); h.cool = SHOT_CD; }
  mousePressed = false;

  /* переходы между комнатами */
  const last = game.rooms.length - 1;
  if (game.room > 0 && h.x + HERO_W < 6) { startTransition(-1); return; }
  if (game.room < last && h.x > W - 6) { startTransition(1); return; }
  /* выход из последней комнаты: дверь открыта и герой дошёл */
  if (game.room === last && game.doorOpen) {
    const ex = game.rooms[last].spawns.exit;
    const door = { x: tileX(ex.c) - 2, y: tileY(ex.r) - 16, w: 10, h: 24 };
    if (overlap(heroRect(), door) || h.x + HERO_W > W - 2) { levelComplete(); return; }
  }

  /* подбор предметов */
  const hr = heroRect();
  for (let i = game.flakes.length - 1; i >= 0; i--) {
    const f = game.flakes[i];
    if (overlap(hr, f)) {
      game.flakes.splice(i, 1); game.score += 50; sfxPickup();
      burst(f.x, f.y, 6, [P.white, P.cyan], 40);
    }
  }
  for (let i = game.giftSpots.length - 1; i >= 0; i--) {
    if (overlap(hr, game.giftSpots[i])) {
      game.giftSpots.splice(i, 1); game.score += 100; sfxPickup(); sfxLife();
      msg('Подарок сброшен! +100', 1.5);
    }
  }
  for (let i = game.balls.length - 1; i >= 0; i--) {
    const b = game.balls[i];
    if (overlap(hr, { x: b.x, y: b.y, w: 6, h: 6 })) {
      game.balls.splice(i, 1);
      if (b.key) game.collected.add(b.key);
      if (game.lives < MAX_LIVES) { game.lives++; msg('Ёлочный шар! +1 жизнь', 2); }
      else { game.score += 200; msg('Шар: +200 очков', 1.5); }
      sfxLife();
    }
  }

  /* контакт со снеговиками */
  for (const w of game.snowmen) {
    if (!w.dead && overlap(hr, { x: w.x, y: w.y, w: w.w, h: w.h })) hurtHero();
  }
  /* контакт с боссом и его снарядами */
  if (game.boss && game.boss.alive && overlap(hr, game.boss)) hurtHero();
  for (let i = game.bossShots.length - 1; i >= 0; i--) {
    const s = game.bossShots[i];
    if (overlap(hr, { x: s.x - 3, y: s.y - 3, w: 6, h: 6 })) {
      game.bossShots.splice(i, 1); hurtHero();
    }
  }
}

/* ── переходы между комнатами ────────────────────────────────── */
function startTransition(dir) {
  game.state = 'transition';
  game.transition = { phase: 'out', t: 0, dir, targetRoom: game.room + dir, targetLevel: game.level };
  tone(523, 0.08, 'square', 0, 0.4, sfxGain);
}
function updateTransition(dt) {
  const tr = game.transition;
  tr.t += dt;
  if (tr.phase === 'out' && tr.t >= 0.3) {
    enterRoom(tr.targetRoom, tr.dir > 0 ? 'left' : 'right');
    tr.phase = 'in'; tr.t = 0;
  } else if (tr.phase === 'in' && tr.t >= 0.3) {
    game.state = 'play';
    game.transition = null;
  }
}

/* ── завершение уровня / игры ────────────────────────────────── */
function levelComplete() {
  game.score += 500 + game.level * 100;
  sfxDoor();
  hideBossImg();
  game.level++;
  if (game.level >= LEVEL_COUNT) { victory(); return; }
  msg('ГЛАВА ' + game.level + ' ПРОЙДЕНА! ЁЛКА БЛИЗКО!', 2);
  loadLevel(game.level);
  game.state = 'play';
}
function victory() {
  game.state = 'victory';
  stopMusic();
  if (game.score > game.hiScore) saveHi();
  [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.25, 'square', i * 0.15, 0.8, sfxGain));
}

/* ── снеговики-разбойники ────────────────────────────────────── */
function updateSnowmen(dt) {
  const h = game.hero;
  const speed = 15 + game.level * 3;
  for (const w of game.snowmen) {
    if (w.dead) continue;
    w.t += dt;
    /* замерзает? отсчёт ровно FUSE секунд */
    if (w.fuse > 0) {
      w.fuse -= dt;
      if (w.fuse <= 0) { explodeSnowman(w); continue; }
    }
    /* движение: патруль у дома + охота за героем вблизи */
    const dxh = (h.x + HERO_W / 2) - (w.x + w.w / 2);
    const dyh = (h.y + HERO_H / 2) - (w.y + w.h / 2);
    const near = Math.abs(dxh) < 45 && Math.abs(dyh) < 25;
    let tx, ty;
    if (near) { tx = h.x; ty = h.y - 3; }
    else {
      tx = w.homeX + Math.sin(w.t * 0.9) * 15;
      ty = w.homeY + Math.sin(w.t * 1.4) * 5;
    }
    const dx = tx - w.x, dy = ty - w.y;
    const dl = Math.hypot(dx, dy) || 1;
    w.vx = (dx / dl) * speed * (near ? 1.3 : 0.7);
    w.vy = (dy / dl) * speed * 0.8 + Math.sin(w.t * 3) * 3;
    w.dir = w.vx > 0 ? 1 : -1;
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    /* не влетать в тайлы: отталкивание */
    const c = Math.floor((w.x + w.w / 2) / TILE);
    const r = Math.floor((w.y + w.h / 2 - PY) / TILE);
    if (solidTile(c, r)) { w.x -= w.vx * dt * 2; w.y -= w.vy * dt * 2; }
    w.x = clamp(w.x, 2, W - w.w - 2);
    w.y = clamp(w.y, PY + 2, FLOOR_Y - w.h - 2);
  }
  game.snowmen = game.snowmen.filter(w => !w.dead);
}

function explodeSnowman(w) {
  w.dead = true;
  game.score += 150;
  sfxExplode();
  game.shake = 0.3;
  burst(w.x + w.w / 2, w.y + w.h / 2, 24, [P.white, P.cyan, P.lgrey, P.mag], 90);
  /* цепная реакция: соседние снеговики подмерзают */
  for (const o of game.snowmen) {
    if (!o.dead && Math.hypot(o.x - w.x, o.y - w.y) < 20) { if (o.fuse <= 0) o.fuse = FUSE; }
  }
  /* шанс уронить ёлочный шар */
  if (Math.random() < 0.35) spawnBall(w.x + 2, w.y + 4);
  /* урон боссу, если он рядом */
  if (game.boss && game.boss.alive) {
    const bx = game.boss.x + 12, by = game.boss.y + 12;
    if (Math.hypot(bx - (w.x + 5), by - (w.y + 6)) < 30) hitBoss();
  }
}

function spawnBall(x, y) {
  game.balls.push({ x: clamp(x, 4, W - 10), y: clamp(y, PY + 4, FLOOR_Y - 10), room: game.room, t: 0 });
}

/* ── пингвины-помощники ──────────────────────────────────────── */
function updatePenguins(dt) {
  for (const b of game.penguins) {
    b.cool = Math.max(0, b.cool - dt);
    b.hopT -= dt;
    if (b.onGround && b.hopT <= 0) {
      b.vy = -110;
      b.hopT = 1.2 + Math.random() * 1.5;
      b.dir = Math.random() < 0.5 ? -1 : 1;
      /* иногда целится в ближайшего снеговика */
      let target = null, best = 50;
      for (const w of game.snowmen) {
        if (w.dead) continue;
        const d = Math.hypot(w.x - b.x, w.y - b.y);
        if (d < best) { best = d; target = w; }
      }
      if (target && b.cool <= 0) {
        const dx = (target.x + 5) - (b.x + 4), dy = (target.y + 6) - (b.y + 4);
        const dl = Math.hypot(dx, dy) || 1;
        game.snowballs.push({ x: b.x + 4, y: b.y + 2, vx: dx / dl * 75, vy: dy / dl * 75, life: 1.2 });
        b.cool = 1.5;
        sfxPenguin();
      } else {
        b.vx = b.dir * 20;
      }
    }
    if (!b.onGround) b.vx = b.dir * 20;
    b.vy = Math.min(b.vy + GRAV * dt, 250);
    moveBody(b, dt, true);
    b.x = clamp(b.x, 2, W - b.w - 2);
  }
}

/* ── белочки (декорация) ─────────────────────────────────────── */
function updateSquirrels(dt) {
  for (const s of game.squirrels) {
    s.x += s.vx * dt;
    if (s.x < s.homeX - 12 || s.x > s.homeX + 12) { s.vx = -s.vx; }
    s.dir = s.vx > 0 ? 1 : -1;
  }
}

/* ── снаряды ─────────────────────────────────────────────────── */
function updateShots(dt) {
  /* снежинки героя */
  for (let i = game.shots.length - 1; i >= 0; i--) {
    const f = game.shots[i];
    f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt;
    const c = Math.floor(f.x / TILE), r = Math.floor((f.y - PY) / TILE);
    let hit = f.life <= 0 || f.x < 0 || f.x > W || f.y < PY || f.y > FLOOR_Y + TILE || solidTile(c, r);
    if (!hit) {
      for (const w of game.snowmen) {
        if (!w.dead && f.x > w.x - 1 && f.x < w.x + w.w + 1 && f.y > w.y - 1 && f.y < w.y + w.h + 1) {
          if (w.fuse <= 0) { w.fuse = FUSE; sfxHit(); msg('Снеговик замерзает! 2 секунды!', 1.2); }
          hit = true; break;
        }
      }
    }
    if (!hit && game.boss && game.boss.alive) {
      const b = game.boss;
      if (f.x > b.x && f.x < b.x + b.w && f.y > b.y && f.y < b.y + b.h) { hitBoss(); hit = true; }
    }
    if (hit) {
      burst(f.x, f.y, 5, [P.white, P.cyan], 40);
      game.shots.splice(i, 1);
    }
  }
  /* снежки пингвинов */
  for (let i = game.snowballs.length - 1; i >= 0; i--) {
    const f = game.snowballs[i];
    f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt;
    const c = Math.floor(f.x / TILE), r = Math.floor((f.y - PY) / TILE);
    let hit = f.life <= 0 || solidTile(c, r);
    if (!hit) {
      for (const w of game.snowmen) {
        if (!w.dead && f.x > w.x - 1 && f.x < w.x + w.w + 1 && f.y > w.y - 1 && f.y < w.y + w.h + 1) {
          w.dead = true; game.score += 100; sfxHit();
          burst(w.x + 5, w.y + 6, 14, [P.white, P.cyan], 60);
          hit = true; break;
        }
      }
    }
    if (hit) game.snowballs.splice(i, 1);
  }
  /* снаряды босса */
  for (let i = game.bossShots.length - 1; i >= 0; i--) {
    const s = game.bossShots[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    const c = Math.floor(s.x / TILE), r = Math.floor((s.y - PY) / TILE);
    if (s.life <= 0 || solidTile(c, r) || s.x < 0 || s.x > W) {
      burst(s.x, s.y, 4, [P.mag, P.dmag], 30);
      game.bossShots.splice(i, 1);
    }
  }
}

function hitBoss() {
  const b = game.boss;
  if (!b || !b.alive) return;
  b.hp--; b.hitT = 0.3;
  sfxBossHit();
  game.shake = 0.2;
  burst(b.x + 12, b.y + 12, 10, [P.mag, P.white], 60);
  if (b.hp <= 0) {
    b.alive = false;
    game.score += 800;
    game.doorOpen = true;
    sfxExplode(); sfxDoor();
    game.shake = 0.5;
    burst(b.x + 12, b.y + 12, 40, [P.red, P.yel, P.white, P.cyan, P.mag], 100);
    bossImg.classList.add('dying');
    setTimeout(hideBossImg, 900);
    playTrack('level');
    msg('БОСС ПОВЕРЖЕН! Дверь открыта!', 3);
    spawnBall(b.x + 9, b.y + 9);
  }
}

/* ── босс: движение и атаки ──────────────────────────────────── */
function updateBoss(dt) {
  const b = game.boss;
  if (!b) return;
  b.t += dt;
  b.hitT = Math.max(0, b.hitT - dt);
  if (!b.alive) { positionBoss(); return; }
  /* парение в зоне босса (колонки 20..27, ряды 6..17) */
  const x0 = tileX(20), x1 = tileX(27) - b.w;
  const y0 = tileY(6), y1 = tileY(17) - b.h;
  const h = game.hero;
  const tx = clamp(h.x - 12 + Math.sin(b.t * 1.3) * 15, x0, x1);
  const ty = clamp(b.baseY + Math.sin(b.t * 2.1) * 12, y0, y1);
  b.x += (tx - b.x) * Math.min(1, dt * 1.5);
  b.y += (ty - b.y) * Math.min(1, dt * 2.5);
  positionBoss();
  /* атаки: снаряды в сторону героя */
  b.shootT -= dt;
  if (b.shootT <= 0) {
    b.shootT = Math.max(1.0, 2.4 - game.level * 0.15);
    const sx = b.x + 12, sy = b.y + 20;
    const dx = (h.x + 5) - sx, dy = (h.y + 9) - sy;
    const dl = Math.hypot(dx, dy) || 1;
    const sp = 55 + game.level * 4;
    game.bossShots.push({ x: sx, y: sy, vx: dx / dl * sp, vy: dy / dl * sp, life: 3 });
    tone(330, 0.1, 'sawtooth', 0, 0.5, sfxGain);
  }
}

/* ── ёлочный шар и частицы ───────────────────────────────────── */
function updateBalls(dt) {
  game.ballTimer += dt;
  /* если жизней мало — иногда появляется шар */
  if (game.lives < START_LIVES && game.ballTimer > 12 && game.balls.length === 0) {
    game.ballTimer = 0;
    const c = 2 + ((Math.random() * (MW - 4)) | 0);
    if (!solidTile(c, 18) && !solidTile(c, 19)) spawnBall(tileX(c) + 1, tileY(18));
  }
  for (const b of game.balls) b.t += dt;
}
function updateParticles(dt) {
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 300 * dt;
    p.life -= dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }
  game.shake = Math.max(0, game.shake - dt);
  if (game.msgT > 0) { game.msgT -= dt; if (game.msgT <= 0) game.msg = null; }
}

/* ── пиксельный текст (5×7) ──────────────────────────────────── */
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
  /* кириллица А-Я */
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
  /* знаки из текстов */
  '«':'00000 01010 01000 00100 00100 01000 01010','»':'00000 01010 00010 00100 00100 00010 01010',
  '—':'00000 00000 00000 11111 11111 00000 00000',
};
function drawText(str, x, y, col, scale) {
  scale = scale || 1;
  cx.fillStyle = col;
  let cx0 = x;
  for (const chRaw of str.toUpperCase()) {
    const ch = FONT[chRaw] || FONT['?'];
    const rows = ch.split(' ');
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (rows[r][c] === '1') cx.fillRect(cx0 + c * scale, y + r * scale, scale, scale);
      }
    }
    cx0 += 6 * scale;
  }
}
function textWidth(str, scale) { return str.length * 6 * (scale || 1); }
function drawTextCentered(str, y, col, scale) {
  drawText(str, Math.round((W - textWidth(str, scale)) / 2), y, col, scale);
}

/* ── HUD ─────────────────────────────────────────────────────── */
function drawHUD() {
  cx.fillStyle = P.black;
  cx.fillRect(0, 0, W, HUD);
  /* жизни: мини-голова черепашки в колпачке */
  for (let i = 0; i < game.lives; i++) {
    const x = 4 + i * 11;
    px(x, 2, 5, 2, P.red);                       // колпачок
    px(x + 2, 1, 1, 1, P.white);                 // помпон
    px(x + 1, 4, 6, 5, P.tshell);                // панцирь
    px(x + 3, 5, 2, 2, P.tgreen);                // узор
    px(x + 6, 5, 1, 2, P.tgreen);                // голова
  }
  drawText('У:' + (game.level + 1), 64, 4, P.cyan, 1);
  /* game.level может выйти за диапазон после победы (victory);
     не даём крашу оборвать цикл кадров */
  const lev = TQ.LEVELS[game.level] || TQ.LEVELS[0];
  drawText(lev.name, 92, 4, P.lgrey, 1);
  const s = String(game.score).padStart(6, '0');
  drawText(s, W - textWidth(s, 1) - 4, 4, P.yel, 1);
}

/* ── заглавный экран ─────────────────────────────────────────── */
const titleSnow = [];
for (let i = 0; i < 60; i++) titleSnow.push({ x: Math.random() * W, y: Math.random() * H, v: 12 + Math.random() * 24 });
let titleT = 0;

function drawTitle(dt) {
  titleT += dt;
  cx.fillStyle = P.black; cx.fillRect(0, 0, W, H);
  /* мерцающие звёзды */
  for (let i = 0; i < 24; i++) {
    const sx = (i * 97) % W, sy = (i * 61) % (H - 40) + 4;
    if (((titleT * 2 + i) | 0) % 3 !== 0) px(sx, sy, 2, 2, i % 2 ? P.white : P.cyan);
  }
  /* снег */
  for (const s of titleSnow) {
    s.y += s.v * dt; if (s.y > H) { s.y = -2; s.x = Math.random() * W; }
    px(s.x, s.y, 2, 2, P.white);
  }
  /* радужный заголовок в стиле Spectrum */
  const cols = [P.red, P.yel, P.green, P.cyan, P.mag, P.white];
  const t1 = 'ЧЕРЕПАШКА';
  let x1 = Math.round((W - textWidth(t1, 3)) / 2);
  for (let i = 0; i < t1.length; i++) {
    const yy = 26 + Math.sin(titleT * 3 + i * 0.6) * 4;
    drawText(t1[i], x1, yy, cols[i % cols.length], 3);
    x1 += 6 * 3;
  }
  drawTextCentered('НОВОГОДНИЙ ПОХОД', 56, P.white, 1);
  /* большая черепашка (масштаб 2) */
  cx.save();
  cx.translate(W / 2 - 11, 76);
  cx.scale(2, 2);
  drawHero({ x: 0, y: 0, dir: 1, onGround: true, vx: 0, inv: 0 }, titleT);
  cx.restore();
  /* снеговики кружат вокруг */
  for (let i = 0; i < 3; i++) {
    const wx = W / 2 + Math.sin(titleT * 1.2 + i * 2.1) * 90 - 5;
    const wy = 92 + Math.cos(titleT * 1.7 + i * 2.1) * 20;
    drawSnowman({ x: wx, y: wy, dir: 1, fuse: 0 }, titleT);
  }
  if (((titleT * 2) | 0) % 2 === 0) drawTextCentered(IS_TOUCH ? 'КАСАНИЕ ЭКРАНА — НАЧАТЬ' : 'КЛИК / ПРОБЕЛ / A / START — НАЧАТЬ', 138, P.yel, 1);
  drawTextCentered('ЁЛКУ УКРАЛА СНЕЖНАЯ КОРОЛЕВА', 152, P.white, 1);
  drawTextCentered('8 ГЛАВ  8 БОССОВ  СНЕГОВИКИ И ПОДАРКИ', 164, P.lgrey, 1);
  if (game.hiScore > 0) drawTextCentered('РЕКОРД: ' + game.hiScore, 176, P.cyan, 1);
  /* рамка Spectrum */
  cx.fillStyle = BORDER_COLORS[0];
  cx.fillRect(0, 0, W, 3); cx.fillRect(0, H - 3, W, 3);
  cx.fillRect(0, 0, 3, H); cx.fillRect(W - 3, 0, 3, H);
}

/* ── игровой экран ───────────────────────────────────────────── */
function drawGame() {
  const t = game.t;
  cx.save();
  if (game.shake > 0) {
    cx.translate(((Math.random() * 4) | 0) - 2, ((Math.random() * 4) | 0) - 2);
  }
  /* фон: рамка уровня + чёрное поле */
  cx.fillStyle = P.black; cx.fillRect(0, PY, W, H - PY);
  const room = game.rooms[game.room];
  drawRoomTiles(room);
  for (const d of game.drifts) drawDrift(d, t);
  /* выход */
  const sp = room.spawns;
  if (sp.exit) drawExitDoor(sp.exit.c, sp.exit.r, game.doorOpen, t);
  /* предметы */
  for (const f of game.flakes) drawFlake(f, t);
  for (const g of game.giftSpots) drawGiftSpot(g, t);
  for (const b of game.balls) drawBall(b, t);
  for (const s of game.squirrels) drawSquirrel(s, t);
  for (const b of game.penguins) drawPenguin(b, t);
  for (const w of game.snowmen) drawSnowman(w, t);
  drawHero(game.hero, t);
  for (const f of game.shots) drawFlakeShot(f);
  for (const f of game.snowballs) drawSnowball(f);
  for (const s of game.bossShots) drawBossFire(s);
  drawParticles(game.particles);
  /* полоса здоровья босса */
  if (game.boss && game.boss.alive) {
    const b = game.boss;
    px(b.x, b.y - 6, b.w, 3, P.black);
    px(b.x + 1, b.y - 5, Math.round((b.w - 2) * b.hp / b.maxHp), 1, b.hitT > 0 ? P.white : P.red);
  }
  cx.restore();
  drawHUD();
  /* сообщение (с переносом на 2 строки) — в верхней полосе HUD,
     чтобы не перекрывать героя и поле боя */
  if (game.msg) {
    const words = String(game.msg).split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (textWidth(test, 1) > W - 8) {
        if (cur) { lines.push(cur); cur = w; } else { cur = w; }
      } else cur = test;
    }
    if (cur) lines.push(cur);
    while (lines.length > 2) lines.shift();
    cx.fillStyle = P.black;
    cx.fillRect(0, 0, W, HUD);
    let ly = lines.length === 1 ? 5 : 1;
    const lh = lines.length === 1 ? 0 : 8;
    for (const ln of lines) {
      drawText(ln, Math.round((W - textWidth(ln, 1)) / 2), ly, P.yel, 1);
      ly += lh;
    }
  }
  /* пауза */
  if (game.paused) {
    cx.fillStyle = 'rgba(0,0,0,0.6)';
    cx.fillRect(0, PY, W, H - PY);
    cx.fillStyle = '#000';
    cx.fillRect(36, 70, W - 72, 42);
    drawTextCentered('ПАУЗА', 80, P.white, 2);
    drawTextCentered(IS_TOUCH ? 'II — ПРОДОЛЖИТЬ' : 'P / START — ПРОДОЛЖИТЬ', 100, P.lgrey, 1);
  }
  /* переход между комнатами: затемнение */
  if (game.state === 'transition' && game.transition) {
    const a = game.transition.phase === 'out' ? game.transition.t / 0.3 : 1 - game.transition.t / 0.3;
    cx.fillStyle = 'rgba(0,0,0,' + clamp(a, 0, 1).toFixed(2) + ')';
    cx.fillRect(0, 0, W, H);
  }
  /* рамка Spectrum */
  cx.fillStyle = BORDER_COLORS[game.level % BORDER_COLORS.length];
  if (!game.msg) cx.fillRect(0, 0, W, 2);   // при сообщении верхняя полоса занята им
  cx.fillRect(0, H - 2, W, 2);
  cx.fillRect(0, 0, 2, H); cx.fillRect(W - 2, 0, 2, H);
}

/* ── экраны окончания ────────────────────────────────────────── */
function drawGameOver() {
  drawGame();
  cx.fillStyle = 'rgba(0,0,0,0.75)';
  cx.fillRect(0, PY, W, H - PY);
  drawTextCentered('ИГРА ОКОНЧЕНА', 60, P.red, 2);
  drawTextCentered('ОЧКИ: ' + game.score, 90, P.yel, 1);
  if (((game.t * 2) | 0) % 2 === 0) drawTextCentered(IS_TOUCH ? 'КАСАНИЕ ЭКРАНА — ЗАНОВО' : 'КЛИК / ПРОБЕЛ / A / START — ЗАНОВО', 120, P.white, 1);
}
function drawVictory() {
  cx.fillStyle = P.black; cx.fillRect(0, 0, W, H);
  /* фейерверк */
  if (Math.random() < 0.08) {
    burst(Math.random() * W, Math.random() * 100 + 20, 20,
      [P.red, P.yel, P.cyan, P.mag, P.white, P.green], 90);
  }
  updateParticles(1 / 60);
  drawParticles(game.particles);
  const cols = [P.red, P.yel, P.green, P.cyan, P.mag];
  const t1 = 'С НОВЫМ ГОДОМ!';
  let x1 = Math.round((W - textWidth(t1, 2)) / 2);
  for (let i = 0; i < t1.length; i++) {
    drawText(t1[i], x1, 40 + Math.sin(game.t * 3 + i) * 3, cols[i % cols.length], 2);
    x1 += 6 * 2;
  }
  /* ёлка возвращается */
  const tx = W / 2;
  for (let i = 0; i < 4; i++) {
    const w2 = 24 - i * 5;
    px(tx - w2 / 2, 78 + i * 10, w2, 8, P.dgreen);
    px(tx - w2 / 2 + 2, 80 + i * 10, w2 - 4, 4, P.green);
  }
  px(tx - 2, 118, 4, 6, P.dbrown);
  px(tx - 3, 74, 6, 4, P.yel);
  drawTextCentered('ЁЛКА ВЕРНУЛАСЬ! ПРАЗДНИК СПАСЁН!', 132, P.white, 1);
  drawTextCentered('ОЧКИ: ' + game.score, 148, P.yel, 1);
  drawTextCentered('РЕКОРД: ' + game.hiScore, 160, P.cyan, 1);
  if (((game.t * 2) | 0) % 2 === 0) drawTextCentered(IS_TOUCH ? 'КАСАНИЕ ЭКРАНА — ЗАНОВО' : 'КЛИК / ПРОБЕЛ / A / START — ЗАНОВО', 174, P.white, 1);
  cx.fillStyle = BORDER_COLORS[7];
  cx.fillRect(0, 0, W, 3); cx.fillRect(0, H - 3, W, 3);
  cx.fillRect(0, 0, 3, H); cx.fillRect(W - 3, 0, 3, H);
}

/* ── главный цикл ────────────────────────────────────────────── */
let lastT = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
  lastT = ts;
  game.t += dt;

  const gp = gpState();
  const gpStartNow = gp.start && !gpStartPrev;
  const gpAStartNow = gp.jump && !gpStartAPrev;   // A — как Пробел/клик на экранах старта
  const startNow = (mousePressed || tcStart || keyDown('Space', 'Enter') || gpStartNow || gpAStartNow);

  if (game.state === 'title') {
    if (startNow) {
      startGame();
    }
    mousePressed = false;
    drawTitle(dt);
  } else if (game.state === 'play') {
    if (gpStartNow) togglePause();
    if (!game.paused) {
      updateHero(dt);
      if (game.state === 'play') {         // мог смениться на transition/gameover
        updateSnowmen(dt);
        updatePenguins(dt);
        updateSquirrels(dt);
        updateBoss(dt);
        updateShots(dt);
        updateBalls(dt);
      }
    }
    updateParticles(dt);
    drawGame();
  } else if (game.state === 'transition') {
    updateTransition(dt);
    updateParticles(dt);
    drawGame();
  } else if (game.state === 'gameover') {
    if (startNow) { mousePressed = false; startGame(); }
    mousePressed = false;
    updateParticles(dt);
    drawGameOver();
  } else if (game.state === 'victory') {
    if (startNow) { mousePressed = false; startGame(); }
    mousePressed = false;
    drawVictory();
  }
  gpStartPrev = gp.start;
  gpStartAPrev = gp.jump;
  tcStart = false;
  requestAnimationFrame(frame);
}

function startGame() {
  unlockAudio();
  game.score = 0;
  game.lives = START_LIVES;
  game.particles = [];
  game.balls = [];
  game.paused = false;
  loadLevel(0);
  game.state = 'play';
  msg('ЁЛКУ УКРАЛА СНЕЖНАЯ КОРОЛЕВА! ВЕРНИ ЕЁ!', 3);
  tone(523, 0.1, 'square', 0, 0.6, sfxGain);
  tone(784, 0.15, 'square', 0.1, 0.6, sfxGain);
}

function togglePause() {
  if (game.state === 'play') game.paused = !game.paused;
}

/* ── масштабирование ─────────────────────────────────────────── */
function resize() {
  const aw = window.innerWidth || W, ah = window.innerHeight || H;
  const portrait = ah >= aw;
  /* на телефоне в портретной ориентации оставляем полосу под кнопки */
  const reserve = (IS_TOUCH && portrait) ? Math.min(110, Math.round(ah * 0.22)) : 0;
  document.body.style.paddingBottom = reserve ? reserve + 'px' : '';
  const scale = Math.max(0.25, Math.min(aw / W, (ah - reserve) / H));
  const cw = Math.round(W * scale), ch = Math.round(H * scale);
  cv.style.width = cw + 'px';
  cv.style.height = ch + 'px';
  bossScale = cw / W;
  const wrap = document.getElementById('wrap');
  if (wrap) { wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px'; }
  positionBoss();
}
window.addEventListener('resize', resize);

/* ── тестовый API (для E2E-тестов) ───────────────────────────── */
window.__test = {
  state: () => ({
    state: game.state, paused: game.paused,
    level: game.level, room: game.room,
    lives: game.lives, score: game.score,
    t: game.t,
    heroX: game.hero.x, heroY: game.hero.y,
    onGround: game.hero.onGround,
    snowmen: game.snowmen.map(w => ({ x: w.x, y: w.y, fuse: w.fuse, dead: w.dead })),
    balls: game.balls.length,
    boss: game.boss ? { hp: game.boss.hp, alive: game.boss.alive, x: game.boss.x, y: game.boss.y } : null,
    doorOpen: game.doorOpen,
    rooms: game.rooms ? game.rooms.length : 0,
    shots: game.shots.length,
    snowballs: game.snowballs.length,
    penguins: game.penguins.map(b => ({ x: b.x, y: b.y })),
    particles: game.particles.length,
  }),
  start: () => startGame(),
  setLives: (n) => { game.lives = n; },
  setScore: (n) => { game.score = n; },
  spawnSnowman: (x, y) => {
    game.snowmen.push({ x, y, w: 10, h: 13, vx: 0, vy: 0, dir: 1, fuse: 0, t: 0,
      homeX: x, homeY: y, dead: false });
    return game.snowmen.length - 1;
  },
  freezeSnowman: (i) => {
    const w = game.snowmen[i];
    if (w) { w.fuse = FUSE; return true; }
    return false;
  },
  spawnBall: (x, y) => { spawnBall(x, y); return game.balls.length; },
  killBoss: () => { if (game.boss) { game.boss.hp = 1; hitBoss(); } },
  /* нейтрализация врагов: тесты геометрии/проходимости не зависят от боя
     (бой снеговиков и босса покрыт отдельным E2E-набором) */
  pacify: () => {
    game.snowmen.length = 0;
    game.bossShots.length = 0;
    if (game.boss) { game.boss.alive = false; game.doorOpen = true; }
  },
  setHero: (x, y) => { game.hero.x = x; game.hero.y = y; game.hero.vx = 0; game.hero.vy = 0; },
  /* отладка геометрии: координаты героя, сугробов и сетка текущей комнаты */
  debug: () => ({
    hero: { x: game.hero.x, y: game.hero.y, w: HERO_W, h: HERO_H, vy: game.hero.vy, onGround: game.hero.onGround },
    drifts: game.drifts.map(d => ({ x: d.x, y: d.y, w: d.w, h: d.h })),
    grid: game.rooms[game.room].grid.map(r => r.join('')),
    room: game.room,
  }),
  /* x-координата со свободной парой колонок (16px шириной) и чистым полом */
  clearX: () => {
    const grid = game.rooms[game.room].grid;
    const colClear = (c) => {
      if (c < 1 || c > MW - 2) return false;
      for (let r = 18; r <= 20; r++) if (grid[r][c] !== '.') return false;
      return !game.drifts.some(d => d.x === c * TILE && d.y === tileY(20));
    };
    for (let c = 2; c <= MW - 3; c++) {
      if (colClear(c) && colClear(c + 1)) return c * TILE + 2;
    }
    return 60;
  },
  /* x-координата с чистым вертикальным shaft (ряды 1..20, две колонки):
     герой может свободно упасть/прыгнуть и приземлиться ИМЕННО на пол.
     Для тестов гравитации/прыжка, где clearX мало: над ним могут быть
     полки и ступеньки, и герой приземлится не на пол, а на них. */
  shaftX: () => {
    const grid = game.rooms[game.room].grid;
    const colClear = (c) => {
      if (c < 1 || c > MW - 2) return false;
      for (let r = 1; r <= 20; r++) if (grid[r][c] !== '.') return false;
      return !game.drifts.some(d => d.x === c * TILE);
    };
    for (let c = 2; c <= MW - 3; c++) {
      if (colClear(c) && colClear(c + 1)) return c * TILE + 1;
    }
    return -1;
  },
  goRoom: (ri) => { enterRoom(ri, 'left'); game.state = 'play'; game.transition = null; },
  setLevel: (li) => { loadLevel(li); game.state = 'play'; game.transition = null; },
  clickAt: (x, y) => { mouse.x = x; mouse.y = y; mousePressed = true; },
  errors: [],
};
window.addEventListener('error', e => { window.__test.errors.push(String(e.message)); });

/* ── старт ───────────────────────────────────────────────────── */
resize();
playTrack('title');
requestAnimationFrame(frame);