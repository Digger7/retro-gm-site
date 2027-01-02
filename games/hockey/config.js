/* ═══════════════════════════════════════════════════════════════
    «ХОККЕЙ: ЛЕДОВАЯ БИТВА» — константы, геометрия катка, уровни.
    Логический кадр 800×520, вид сверху, ворота слева (красные)
    и справа (синие). Красные атакуют правые ворота.
    ═══════════════════════════════════════════════════════════════ */
'use strict';

const W = 800, H = 520;
const CX = 400, CY = 270;

const RINK = {
  W, H, cx: CX, cy: CY,
  L: 40, R: 760, T: 58, B: 482, radius: 62, boards: 16,
  IL: 62, IR: 738, IT: 76, IB: 464, rc: 44,
  GL: 128, GR: 672, mouth: 43, netDepth: 34, postR: 4.6, crease: 35,
  blueL: 282, blueR: 518,
  faceoffR: 40,
  faceoffs: [[206, 178], [206, 362], [594, 178], [594, 362]],
};

const PHYS = {
  skR: 11, puckR: 6.2, grabR: 20, goalieR: 13,
  playerSpeed: 244, mateSpeed: 222, skAcc: 1500,
  puckFric: 0.52, puckLin: 18, puckRest: 0.84, postRest: 0.86,
  holdDist: 16, maxPuckSpd: 1020,
  chargeTime: 0.75, aimY: 35, mouthAim: 30,
  checkWindow: 0.24, checkReach: 36, checkStun: 0.58, checkCd: 0.66,
  gkDepth: 8, gkRed: { speed: 185, react: 0.06, reach: 12, clearDelay: 0.5 },
  gkBlueDefault: { speed: 156, react: 0.09, reach: 10, clearDelay: 0.55 },
  gkRedTrack: 0.42, gkBlueTrack: 0.78,
  faceoffT: 0.75, vsTime: 1.35, goalTime: 2.7, breakTime: 1.9,
  periodLen: 60, otLen: 40, periods: 3,
};

/* Уровни сложности: скорость и хитрость синих, реакция их вратаря. */
const LEVELS = [
  {
    id: 'rookie', name: 'НОВИЧОК', stars: 1, tag: 'РАЗМИНКА НА ЛЬДУ',
    desc: 'Синие катаются неспешно, вратарь часто опаздывает. Учись бросать в угол!',
    aiSpeed: 198, aiAcc: 1200, react: 0.46, passCd: [1.6, 2.6], passErr: 0.11, passLead: 0.5,
    shootDist: 100, windup: 0.46, shotSpeed: 540, shotSpread: 0.10, shootCd: [1.7, 2.9],
    checkCd: [2.6, 3.6], checkProb: 0.3, press2: false, cycle: 0.3,
    gk: { speed: 126, react: 0.18, reach: 8.5, clearDelay: 0.6 },
  },
  {
    id: 'pro', name: 'ПРОФИ', stars: 2, tag: 'БОЕВОЙ МАТЧ',
    desc: 'Синие разыгрывают шайбу в пас и бьют по углам. Вратарь ловит не всё.',
    aiSpeed: 218, aiAcc: 1380, react: 0.26, passCd: [1.0, 1.8], passErr: 0.05, passLead: 0.62,
    shootDist: 115, windup: 0.33, shotSpeed: 635, shotSpread: 0.052, shootCd: [1.05, 1.95],
    checkCd: [1.9, 2.8], checkProb: 0.48, press2: false, cycle: 0.55,
    gk: { speed: 156, react: 0.09, reach: 10, clearDelay: 0.5 },
  },
  {
    id: 'legend', name: 'ЛЕГЕНДА', stars: 3, tag: 'ЗОЛОТОЙ ФИНАЛ',
    desc: 'Быстрые, злые и точные синие. Прессингуют вдвоём, вратарь — стена.',
    aiSpeed: 236, aiAcc: 1560, react: 0.15, passCd: [0.7, 1.3], passErr: 0.022, passLead: 0.72,
    shootDist: 130, windup: 0.24, shotSpeed: 720, shotSpread: 0.028, shootCd: [0.72, 1.3],
    checkCd: [1.4, 2.1], checkProb: 0.66, press2: true, cycle: 0.9,
    gk: { speed: 180, react: 0.02, reach: 11.5, clearDelay: 0.42 },
  },
];

const TEAMS = {
  red: {
    key: 'red', name: 'КРАСНЫЕ', short: 'КРАС', letter: 'К',
    main: '#ff3d52', dark: '#8f0f24', deeper: '#4a0714', light: '#ffe1dc',
    trim: '#ffd84a', glow: '#ff8a5c', net: '#ff5a6c',
  },
  blue: {
    key: 'blue', name: 'СИНИЕ', short: 'СИН', letter: 'С',
    main: '#2f8cff', dark: '#0f3f9e', deeper: '#061a48', light: '#d8ecff',
    trim: '#8df3ff', glow: '#5cc8ff', net: '#57a8ff',
  },
};

const UI = {
  titleStart: { x: 252, y: 362, w: 296, h: 54 },
  titleDiffL: { x: 200, y: 268, w: 46, h: 46 },
  titleDiffR: { x: 554, y: 268, w: 46, h: 46 },
  titleHelp: { x: 322, y: 428, w: 156, h: 30 },
  helpBack: { x: 300, y: 436, w: 200, h: 42 },
  pauseResume: { x: 250, y: 312, w: 300, h: 48 },
  pauseMenu: { x: 250, y: 372, w: 300, h: 42 },
  overRematch: { x: 236, y: 387, w: 328, h: 48 },
  overMenu: { x: 286, y: 448, w: 228, h: 30 },
};

/* ── мелкие помощники ───────────────────────────────────────── */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
function rnd() { return G.rng(); }
function rndRange(a, b) { return a + (b - a) * rnd(); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; }
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
function ptSeg(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}
