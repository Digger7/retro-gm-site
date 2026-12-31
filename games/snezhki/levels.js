/* ═══════════════════════════════════════════════════════════════
    «СНЕЖКИ! БИТВА ЗА ПОДАРКИ» — генератор уровней (вид сверху).

    Файл чистый, без DOM: работает в браузере и в Node (тесты).

    Мир — тайловая сетка cols × rows, тайл 16 px, камера следует за
    Дедом Морозом. Восемь глав, у каждой своя тема (палитра и
    ландшафт), свой набор врагов и свой босс. Сложность растёт:
    поля шире, норма подарков больше,
    врагов больше и они злее.

    Символы рельефа:
      '.' — снег (ходьба)
      'i' — лёд (ходьба, скользко)
      '#' — препятствие темы (ёлки, сугробы, скалы, кристаллы, прилавки)
      'w' — вода / полынья ( непроходимо)
      'h' — изба (непроходимо, снежок тонет)
      'f' — забор (Дед Мороз не пройдёт, снежок перелетает)

    Подарки, норы, собиратели и ёлка хранятся списками координат,
    а не символами сетки — рельеф остаётся «чистым».
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

const TILE = 16;

/* Проходимые символы рельефа */
const WALK = { '.': 1, 'i': 1 };
/* Непроходимые */
const SOLID = { '#': 1, 'w': 1, 'h': 1, 'f': 1 };
/* Снежок перелетает только через забор */
const BULLET_STOP = { '#': 1, 'w': 1, 'h': 1 };

/* ── ГСЧ с сидом: уровень детерминирован ─────────────────────── */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61, t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── темы глав: палитра и вид ландшафта ────────────────────────
   obKind — чем рисуются препятствия; house/water есть не везде.
   dark — пещера (виньетка), aurora — северное сияние,
   blizzard — белая мгла (круг обзора), wind — порывы сносят. */
const THEMES = {
  village: {
    g1: '#233a6e', g2: '#2f4c8c', trail: '#3d5f9e',
    ob: '#0e1a38', obBody: '#7fa8e8', obLit: '#d6e8ff',
    fence: '#8a5a2b', house: '#b5462f', houseRoof: '#e8f2ff',
    water: '#12224f', ice: '#4f7fd0', accent: '#ffc35c',
    obKind: 'drift', snow: 26, aurora: false, dark: false, blizzard: false,
    lantern: true, hud: '#ffce6b',
  },
  pine: {
    g1: '#1b2f57', g2: '#26406f', trail: '#325689',
    ob: '#08251c', obBody: '#1c6b46', obLit: '#bfe8d2',
    fence: '#6d4a24', house: '#9c3f2c', houseRoof: '#dfeeff',
    water: '#0f1f46', ice: '#4773bd', accent: '#7dffb0',
    obKind: 'pine', snow: 34, aurora: false, dark: false, blizzard: false,
    lantern: false, hud: '#7dffb0',
  },
  river: {
    g1: '#1d3b63', g2: '#2a4f7f', trail: '#3a6a9c',
    ob: '#123055', obBody: '#63b0e8', obLit: '#e6f7ff',
    fence: '#5f7f9c', house: '#7f4a3a', houseRoof: '#dceeff',
    water: '#07183c', ice: '#69c8f8', accent: '#9fe8ff',
    obKind: 'ice', snow: 22, aurora: false, dark: false, blizzard: false,
    lantern: false, hud: '#9fe8ff',
  },
  cave: {
    g1: '#161d4a', g2: '#1f2a63', trail: '#2b3a7d',
    ob: '#0a0f2c', obBody: '#5c5cff', obLit: '#b9c4ff',
    fence: '#4a4a8c', house: '#5a3a7a', houseRoof: '#c8b8ff',
    water: '#05081f', ice: '#7a86ff', accent: '#b9c4ff',
    obKind: 'crystal', snow: 12, aurora: false, dark: true, blizzard: false,
    lantern: true, hud: '#b9c4ff',
  },
  tundra: {
    g1: '#123055', g2: '#1c4670', trail: '#276088',
    ob: '#0b2038', obBody: '#8fd6c8', obLit: '#e8fff8',
    fence: '#5c7a70', house: '#8a5a3c', houseRoof: '#e0f6ff',
    water: '#061c38', ice: '#78e0d8', accent: '#5cffb0',
    obKind: 'rock', snow: 40, aurora: true, dark: false, blizzard: false,
    lantern: false, hud: '#5cffb0',
  },
  fair: {
    g1: '#2b1c50', g2: '#3a2769', trail: '#4b3485',
    ob: '#160e30', obBody: '#c8503c', obLit: '#ffd98a',
    fence: '#c8a04b', house: '#d0603c', houseRoof: '#ffe6a8',
    water: '#120a2c', ice: '#8f7fd8', accent: '#ffdc3c',
    obKind: 'stall', snow: 20, aurora: false, dark: false, blizzard: false,
    lantern: true, hud: '#ffdc3c',
  },
  blizzard: {
    g1: '#33507f', g2: '#48689c', trail: '#5f83b5',
    ob: '#1b3050', obBody: '#a8c8e8', obLit: '#ffffff',
    fence: '#7a8fa8', house: '#9a5a48', houseRoof: '#ffffff',
    water: '#14304f', ice: '#a8d8f8', accent: '#e8f4ff',
    obKind: 'spruce', snow: 130, aurora: false, dark: false, blizzard: true,
    lantern: false, hud: '#e8f4ff',
  },
  peak: {
    g1: '#141a44', g2: '#1e2760', trail: '#2b3a7a',
    ob: '#080c26', obBody: '#8fa8ff', obLit: '#e8ecff',
    fence: '#5c5c8c', house: '#6a4a8c', houseRoof: '#d0d8ff',
    water: '#04071c', ice: '#9fb8ff', accent: '#ff8ce8',
    obKind: 'peak', snow: 60, aurora: true, dark: false, blizzard: false,
    lantern: false, hud: '#ff8ce8',
  },
};

/* ── враги: появляются по главам, как и просилась классика ──────
   hp — снежки до смерти; dmg — урон Деду; r — радиус тела.
   steal — лисы воруют подарки; shoot — метает; pack — стая. */
const KINDS = {
  wolf:   { name: 'ВОЛК',            hp: 3,  spd: 74,  dmg: 1, r: 9,  score: 60,  first: 0 },
  fox:    { name: 'ЛИСА',            hp: 2,  spd: 96,  dmg: 1, r: 8,  score: 90,  first: 1, steal: true },
  pup:    { name: 'ВОЛЧОНОК',        hp: 1,  spd: 112, dmg: 1, r: 6,  score: 40,  first: 3 },
  troll:  { name: 'ЗЛОЙ ТРОЛЛЬ',     hp: 7,  spd: 42,  dmg: 1, r: 12, score: 160, first: 3, shoot: 'rock' },
  frost:  { name: 'ТРОЛЛЬ-ЛЕДОРУБ',  hp: 9,  spd: 48,  dmg: 2, r: 12, score: 240, first: 5, shoot: 'shard' },
  vixen:  { name: 'ЛИСА-ПЛУТОВКА',   hp: 4,  spd: 118, dmg: 1, r: 9,  score: 280, first: 6, steal: true, ghost: true },
  shaman: { name: 'ТРОЛЛЬ-ВЕДУН',    hp: 11, spd: 44,  dmg: 2, r: 13, score: 380, first: 7, shoot: 'star', heals: true },
  decoy:  { name: 'ОБМАНКА',         hp: 1,  spd: 66,  dmg: 0, r: 9,  score: 10,  first: 99, ghost: true },
};
const ENEMY_ORDER = ['wolf', 'fox', 'pup', 'troll', 'frost', 'vixen', 'shaman'];

/* ── боссы: восемь, каждый со своим поведением ────────────────── */
const BOSSES = [
  { name: 'ВОЛК-ВОЖАК',        kind: 'alpha',    hp: 22, taunt: 'ВОЙ! ПОДАРКИ НАШИ!',        w: 46, h: 34, color: '#a8c8ff' , scale: 1.55},
  { name: 'ЛИСА-РАЗБОЙНИЦА',   kind: 'thief',    hp: 26, taunt: 'ХЭ-ХЭ! МЕШОК ПОПУЛЯЦИОННЕЕ!', w: 40, h: 30, color: '#ff9a3c' , scale: 1.5},
  { name: 'ТРОЛЛЬ-КОЛОМЫЧЕК',  kind: 'mason',    hp: 34, taunt: 'Я ТОБОЙ КРОШЕВО СДЕЛАЮ!', w: 44, h: 46, color: '#9ce8b0' , scale: 1.65},
  { name: 'ВОЛК-ХЛАДНОЗУБ',    kind: 'fang',     hp: 40, taunt: 'ДЫХНУ — И ТЫ КУСОК ЛЬДА!', w: 50, h: 36, color: '#c8f0ff' , scale: 1.6},
  { name: 'ЛИСА-КРИВОЗЕРКА',   kind: 'mirror',   hp: 46, taunt: 'КАКАЯ Я ИЗ ТРЁХ? УГАДАЙ!', w: 40, h: 32, color: '#ffb0e0' , scale: 1.5},
  { name: 'ТРОЛЛЬ-КАМЕНОЛОМ',  kind: 'crusher',  hp: 54, taunt: 'ГОРЫ ПОД НИМИ ДРОГНУТ!', w: 48, h: 50, color: '#8fe0d0' , scale: 1.7},
  { name: 'ТРОЛЛЬ-ВЕДУН',      kind: 'shamanb',  hp: 62, taunt: 'БУРАН, МОЙ СТАРЫЙ ДРУГ!', w: 46, h: 48, color: '#c58fff', scale: 1.7 },
  { name: 'ВЛАДЫКА БУРАНОВ',   kind: 'lord',     hp: 78, taunt: 'Я — САМА ЗИМА, ДЕД.', w: 62, h: 56, color: '#e8ecff' , scale: 1.95},
];

/* ── восемь глав ─────────────────────────────────────────────── */
const LEVELS = [
  {
    name: 'ЗАСТЕНКА', sub: 'Деревня под ёлками. Первые волки — самые голодные.',
    theme: 'village', cols: 38, rows: 28, seed: 4801,
    quota: 5, giftTotal: 10, density: 0.075, blob: 2, houses: 4, fences: 5, ice: 0.05, dens: 3,
    kinds: ['wolf'], spawn: { every: 5.2, cap: 3 }, pack: 0, wind: 0, river: false, bridges: 0,
    pickups: ['heart', 'mitts', 'boots'], track: 'snow', bpm: 128,
  },
  {
    name: 'ЁЛОЧНЫЙ БОР', sub: 'Елок много — волков тоже. Появились лисы: воруют подарки.',
    theme: 'pine', cols: 42, rows: 30, seed: 4802,
    quota: 7, giftTotal: 13, density: 0.115, blob: 3, houses: 1, fences: 3, ice: 0.04, dens: 4,
    kinds: ['wolf', 'fox'], spawn: { every: 4.6, cap: 4 }, pack: 22, wind: 0, river: false, bridges: 0,
    pickups: ['heart', 'sack', 'star'], track: 'snow', bpm: 134,
  },
  {
    name: 'Ледяная река', sub: 'Река встала, лёд блестит и скользит. Мостов всего два.',
    theme: 'river', cols: 46, rows: 30, seed: 4803,
    quota: 8, giftTotal: 15, density: 0.09, blob: 3, houses: 2, fences: 2, ice: 0.3, dens: 4,
    kinds: ['wolf', 'fox'], spawn: { every: 4.2, cap: 5 }, pack: 20, wind: 0, river: true, bridges: 2,
    pickups: ['boots', 'mitts', 'heart', 'sack'], track: 'hunt', bpm: 140,
  },
  {
    name: 'ЛЕДЯНЫЕ ПЕЩЕРЫ', sub: 'Тёмный лёд и кристаллы. Из-под земли вылезли тролли.',
    theme: 'cave', cols: 46, rows: 32, seed: 4804,
    quota: 9, giftTotal: 17, density: 0.13, blob: 4, houses: 0, fences: 0, ice: 0.22, dens: 5,
    kinds: ['wolf', 'fox', 'troll', 'pup'], spawn: { every: 3.9, cap: 6 }, pack: 18, wind: 0, river: false, bridges: 0,
    pickups: ['heart', 'sneg', 'mitts', 'star'], track: 'hunt', bpm: 144,
  },
  {
    name: 'ТУНДРА', sub: 'Полночное сияние и ветер, что сносит с валенок. Стаи ходят кругами.',
    theme: 'tundra', cols: 50, rows: 32, seed: 4805,
    quota: 10, giftTotal: 19, density: 0.1, blob: 3, houses: 0, fences: 0, ice: 0.14, dens: 5,
    kinds: ['wolf', 'fox', 'troll', 'pup'], spawn: { every: 3.6, cap: 7 }, pack: 16, wind: 46, river: false, bridges: 0,
    pickups: ['heart', 'boots', 'sack', 'sneg'], track: 'hunt', bpm: 150,
  },
  {
    name: 'ЯРМАРКА ИГРУШЕК', sub: 'Прилавки да гирлянды. Кто-то явно пришёл их грабить.',
    theme: 'fair', cols: 52, rows: 34, seed: 4806,
    quota: 11, giftTotal: 21, density: 0.105, blob: 3, houses: 5, fences: 6, ice: 0.08, dens: 5,
    kinds: ['wolf', 'fox', 'troll', 'pup', 'frost'], spawn: { every: 3.4, cap: 8 }, pack: 15, wind: 0, river: false, bridges: 0,
    pickups: ['heart', 'mitts', 'star', 'sneg'], track: 'chase', bpm: 156,
  },
  {
    name: 'БОР В БУРАН', sub: 'Белая мгла: видно на три шага. Плутовки крадут мешок из-под носа.',
    theme: 'blizzard', cols: 54, rows: 34, seed: 4807,
    quota: 12, giftTotal: 23, density: 0.12, blob: 4, houses: 1, fences: 3, ice: 0.1, dens: 6,
    kinds: ['wolf', 'fox', 'troll', 'pup', 'frost', 'vixen'], spawn: { every: 3.2, cap: 9 }, pack: 13, wind: 60, river: false, bridges: 0,
    pickups: ['heart', 'boots', 'mitts', 'sack', 'sneg'], track: 'chase', bpm: 162,
  },
  {
    name: 'ВЕРШИНА ВЬЮГ', sub: 'Крыша зимы. Владыка Буранов не отдаст ни одного подарка.',
    theme: 'peak', cols: 56, rows: 36, seed: 4808,
    quota: 14, giftTotal: 26, density: 0.125, blob: 4, houses: 0, fences: 0, ice: 0.3, dens: 6,
    kinds: ['wolf', 'fox', 'pup', 'troll', 'frost', 'vixen', 'shaman'], spawn: { every: 3.0, cap: 10 }, pack: 12, wind: 70, river: true, bridges: 3,
    pickups: ['heart', 'star', 'sneg', 'mitts', 'sack'], track: 'chase', bpm: 168,
  },
];

const ARENA_W = 15, ARENA_H = 12;   // арена босса в тайлах

/* ── вспомогательное ─────────────────────────────────────────── */
function cellIn(g, c, r) { return r > 0 && c > 0 && r < g.length - 1 && c < g[0].length - 1; }
function walkChar(g, c, r) { return cellIn(g, c, r) && !!WALK[g[r][c]]; }
function walk(g, c, r) { return cellIn(g, c, r) && !!WALK[g[r][c]]; }

/* обход в ширину по проходимым клеткам */
function bfsFrom(g, sc, sr) {
  const rows = g.length, cols = g[0].length;
  const dist = [];
  for (let r = 0; r < rows; r++) dist.push(new Array(cols).fill(-1));
  if (!walk(g, sc, sr)) return dist;
  const q = [[sc, sr]];
  dist[sr][sc] = 0;
  while (q.length) {
    const it = q.shift(), c = it[0], r = it[1], d = dist[r][c];
    const nb = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
    for (let i = 0; i < 4; i++) {
      const nc = nb[i][0], nr = nb[i][1];
      if (walk(g, nc, nr) && dist[nr][nc] < 0) { dist[nr][nc] = d + 1; q.push([nc, nr]); }
    }
  }
  return dist;
}

/* коридор «уголком»: пробивает всё непроходимое, кроме рамки мира */
function carve(g, c0, r0, c1, r1) {
  const rows = g.length, cols = g[0].length;
  const step = function (c, r) {
    if (c > 0 && r > 0 && c < cols - 1 && r < rows - 1) g[r][c] = '.';
  };
  const dc = c1 >= c0 ? 1 : -1, dr = r1 >= r0 ? 1 : -1;
  for (let c = c0; c !== c1 + dc; c += dc) step(c, r0);
  for (let r = r0; r !== r1 + dr; r += dr) step(c1, r);
  /* коридор шириной в 2 — иначе в упор к забору не пройти */
  for (let c = c0; c !== c1 + dc; c += dc) step(c + (dr > 0 ? 1 : -1), r0);
  for (let r = r0; r !== r1 + dr; r += dr) step(c1, r + (dc > 0 ? 1 : -1));
}

function d2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

/* ── генерация одной главы ───────────────────────────────────── */
function genLevel(li) {
  const cfg = LEVELS[li];
  const rnd = mulberry32(cfg.seed + li * 7919);
  const cols = cfg.cols, rows = cfg.rows;
  const R = function (a, b) { return a + Math.floor(rnd() * (b - a + 1)); };

  const g = [];
  for (let r = 0; r < rows; r++) g.push(new Array(cols).fill('.'));
  for (let c = 0; c < cols; c++) { g[0][c] = '#'; g[rows - 1][c] = '#'; }
  for (let r = 0; r < rows; r++) { g[r][0] = '#'; g[r][cols - 1] = '#'; }

  /* ёлка-сборщик — почти в центре */
  const tree = { c: Math.floor(cols * 0.45) + R(-2, 2), r: Math.floor(rows * 0.5) + R(-2, 2) };
  /* арена босса — один из углов, подальше от старта */
  const corners = [[cols - ARENA_W - 2, rows - ARENA_H - 2], [cols - ARENA_W - 2, 2], [2, rows - ARENA_H - 2], [2, 2]];
  const ac = corners[R(0, corners.length - 1)];
  const arena = { c0: ac[0], r0: ac[1], c1: ac[0] + ARENA_W - 1, r1: ac[1] + ARENA_H - 1 };
  arena.cc = Math.floor((arena.c0 + arena.c1) / 2);
  arena.cr = Math.floor((arena.r0 + arena.r1) / 2);
  /* старт — с противоположной от арены стороны */
  const start = {
    c: arena.c0 > cols / 2 ? R(3, Math.max(4, Math.floor(cols * 0.22))) : R(cols - 1 - Math.floor(cols * 0.22), cols - 4),
    r: arena.r0 > rows / 2 ? R(3, Math.max(4, Math.floor(rows * 0.22))) : R(rows - 1 - Math.floor(rows * 0.22), rows - 4),
  };

  const inArena = function (c, r, pad) {
    pad = pad || 0;
    return c >= arena.c0 - pad && c <= arena.c1 + pad && r >= arena.r0 - pad && r <= arena.r1 + pad;
  };
  const nearKey = function (c, r) {
    return d2(c, r, tree.c, tree.r) < 16 || d2(c, r, start.c, start.r) < 16 || inArena(c, r, 1);
  };

  /* река с мостами */
  const bridges = [];
  let riverY = null;
  if (cfg.river) {
    const base = Math.floor(rows * (li === 7 ? 0.34 : 0.42));
    const ph = rnd() * 6.283, amp = Math.min(3, rows * 0.08);
    riverY = [];
    for (let c = 0; c < cols; c++) riverY[c] = Math.round(base + Math.sin(c / 5 + ph) * amp);
    for (let c = 1; c < cols - 1; c++) {
      const y = riverY[c];
      for (let k = -2; k <= 2; k++) {
        const r = y + k;
        if (!cellIn(g, c, r)) continue;
        if (Math.abs(k) <= 1) g[r][c] = 'w';
        else if (g[r][c] === '.') g[r][c] = 'i';
      }
    }
    let tries = 0;
    while (bridges.length < cfg.bridges && tries < 200) {
      tries++;
      const c = R(4, cols - 5);
      if (bridges.some(function (b) { return Math.abs(b - c) < 6; })) continue;
      if (Math.abs(c - arena.cc) < 3) continue;
      bridges.push(c);
      for (let r = riverY[c] - 3; r <= riverY[c] + 3; r++) {
        if (cellIn(g, c, r)) g[r][c] = '.';
        if (cellIn(g, c + 1, r) && g[r][c + 1] !== 'h') g[r][c + 1] = g[r][c + 1] === 'w' ? '.' : g[r][c + 1];
      }
    }
  }

  /* пятна льда (скользко) */
  if (cfg.ice > 0) {
    const n = Math.round(cols * rows * cfg.ice / 6);
    for (let i = 0; i < n; i++) {
      let c = R(2, cols - 3), r = R(2, rows - 3);
      const len = R(2, 5);
      for (let k = 0; k < len; k++) {
        if (cellIn(g, c, r) && g[r][c] === '.' && !nearKey(c, r)) g[r][c] = 'i';
        c += R(-1, 1); r += R(-1, 1);
      }
    }
  }

  /* препятствия темы: кляксы случайных блужданий */
  const blobs = Math.round(cols * rows * cfg.density / 3);
  for (let i = 0; i < blobs; i++) {
    let c = R(2, cols - 3), r = R(2, rows - 3);
    if (nearKey(c, r)) continue;
    const len = R(2, 1 + cfg.blob);
    for (let k = 0; k < len; k++) {
      if (cellIn(g, c, r) && g[r][c] === '.' && !nearKey(c, r)) g[r][c] = '#';
      c += R(-1, 1); r += R(-1, 1);
    }
  }

  /* избы и заборы (деревня, лес, ярмарка) */
  for (let i = 0; i < cfg.houses; i++) {
    let placed = 0;
    for (let tries = 0; tries < 80 && !placed; tries++) {
      const c = R(3, cols - 6), r = R(3, rows - 5), w = R(2, 3), h = 2;
      if (inArena(c - 1, r - 1, 2) || inArena(c + w, r + h, 2)) continue;
      if (d2(c, r, tree.c, tree.r) < 49 || d2(c, r, start.c, start.r) < 49) continue;
      let clean = true;
      for (let rr = r - 1; rr <= r + h && clean; rr++) {
        for (let cc = c - 1; cc <= c + w && clean; cc++) {
          if (!cellIn(g, cc, rr) || g[rr][cc] !== '.') clean = false;
        }
      }
      if (!clean) continue;
      for (let rr = r; rr <= r + h - 1; rr++) for (let cc = c; cc <= c + w - 1; cc++) g[rr][cc] = 'h';
      placed = 1;
    }
  }
  for (let i = 0; i < cfg.fences; i++) {
    const horiz = rnd() < 0.5;
    let c = R(3, cols - 4), r = R(3, rows - 4);
    const len = R(3, 7);
    for (let k = 0; k < len; k++) {
      /* всегда оставляем проёмы — забор это укрытие, а не стена */
      if (cellIn(g, c, r) && g[r][c] === '.' && !nearKey(c, r) && k % 4 !== 3) g[r][c] = 'f';
      if (horiz) c++; else r++;
      if (!cellIn(g, c, r)) break;
    }
  }

  /* арена: чистый круг бой — без препятствий */
  for (let r = arena.r0; r <= arena.r1; r++) {
    for (let c = arena.c0; c <= arena.c1; c++) {
      if (cellIn(g, c, r)) g[r][c] = '.';
    }
  }
  /* площадка ёлки тоже чистая */
  for (let r = tree.r - 1; r <= tree.r + 1; r++) {
    for (let c = tree.c - 1; c <= tree.c + 1; c++) if (cellIn(g, c, r) && g[r][c] !== '.') g[r][c] = '.';
  }

  /* связность: старт → ёлка → арена */
  g[start.r][start.c] = '.';
  carve(g, start.c, start.r, tree.c, tree.r);
  carve(g, tree.c, tree.r, arena.cc, arena.cr);

  /* норы, откуда выбегают враги */
  const dens = [];
  let guard = 0;
  while (dens.length < cfg.dens && guard < 400) {
    guard++;
    const c = R(2, cols - 3), r = R(2, rows - 3);
    if (!walk(g, c, r) || inArena(c, r, 2) || d2(c, r, start.c, start.r) < 49) continue;
    if (dens.some(function (d) { return d2(c, r, d.c, d.r) < 49; })) continue;
    dens.push({ c: c, r: r });
  }

  /* подарки: разбросаны по всей карте, с запасом сверх нормы */
  const gifts = [];
  let cells = [];
  for (let r = 2; r < rows - 2; r++) for (let c = 2; c < cols - 2; c++) if (walk(g, c, r)) cells.push([c, r]);
  /* перемешать детерминированно */
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = cells[i]; cells[i] = cells[j]; cells[j] = t; }
  const dist0 = bfsFrom(g, start.c, start.r);
  guard = 0;
  while (gifts.length < cfg.giftTotal && guard < cells.length) {
    const it = cells[guard]; guard++;
    const c = it[0], r = it[1];
    if (dist0[r][c] < 0) continue;
    if (inArena(c, r, 1) || d2(c, r, tree.c, tree.r) < 16 || d2(c, r, start.c, start.r) < 16) continue;
    let far = true;
    for (let k = 0; k < gifts.length; k++) if (d2(c, r, gifts[k].c, gifts[k].r) < 25) { far = false; break; }
    if (!far) continue;
    /* замёрзший подарок и жирный с бантом — разнообразие сбора */
    let kind = 'gift';
    const p = rnd();
    if (p < 0.14 && gifts.length > 2) kind = 'frozen';
    else if (p > 0.9) kind = 'big';
    gifts.push({ c: c, r: r, kind: kind });
  }

  /* гарантируем разнообразие: один большой подарок и (со второй главы)
     один замёрзший — иначе редкие типы выпадают не во всех сидах */
  if (gifts.length && !gifts.some(function (g) { return g.kind === 'big'; })) {
    let far = gifts[0], fd = -1;
    for (const g of gifts) { const d = d2(g.c, g.r, start.c, start.r); if (d > fd) { fd = d; far = g; } }
    far.kind = 'big';
  }
  if (li > 0 && gifts.length > 3 && !gifts.some(function (g) { return g.kind === 'frozen'; })) {
    gifts[Math.floor(gifts.length / 2)].kind = 'frozen';
  }

  /* бонусы */
  const pickups = [];
  guard = 0;
  while (pickups.length < cfg.pickups.length && guard < cells.length) {
    const it = cells[guard]; guard++;
    const c = it[0], r = it[1];
    if (dist0[r][c] < 0 || inArena(c, r, 1) || d2(c, r, tree.c, tree.r) < 16) continue;
    let far = true;
    for (let k = 0; k < pickups.length; k++) if (d2(c, r, pickups[k].c, pickups[k].r) < 64) { far = false; break; }
    for (let k = 0; k < gifts.length && far; k++) if (d2(c, r, gifts[k].c, gifts[k].r) < 16) far = false;
    if (!far) continue;
    pickups.push({ c: c, r: r, kind: cfg.pickups[pickups.length] });
  }

  /* последние коридоры: подарок/нора обязан быть виден со старта */
  const dist1 = bfsFrom(g, start.c, start.r);
  for (let i = 0; i < gifts.length; i++) {
    if (dist1[gifts[i].r][gifts[i].c] < 0) carve(g, start.c, start.r, gifts[i].c, gifts[i].r);
  }
  for (let i = 0; i < pickups.length; i++) {
    if (dist1[pickups[i].r][pickups[i].c] < 0) carve(g, start.c, start.r, pickups[i].c, pickups[i].r);
  }
  for (let i = 0; i < dens.length; i++) {
    if (dist1[dens[i].r][dens[i].c] < 0) carve(g, tree.c, tree.r, dens[i].c, dens[i].r);
  }
  /* ёлка и арена — ещё раз проверяем после последних коридоров */
  for (let r = arena.r0; r <= arena.r1; r++) {
    for (let c = arena.c0; c <= arena.c1; c++) if (cellIn(g, c, r) && !WALK[g[r][c]]) g[r][c] = '.';
  }
  for (let r = tree.r - 1; r <= tree.r + 1; r++) {
    for (let c = tree.c - 1; c <= tree.c + 1; c++) if (cellIn(g, c, r) && !WALK[g[r][c]]) g[r][c] = '.';
  }

  const lv = {
    li: li, cfg: cfg, name: cfg.name, sub: cfg.sub, theme: cfg.theme,
    cols: cols, rows: rows, grid: g, px: cols * TILE, py: rows * TILE,
    start: start, tree: tree, arena: arena, dens: dens, gifts: gifts,
    pickups: pickups, bridges: bridges,
    world: { x0: TILE, y0: TILE, x1: (cols - 1) * TILE, y1: (rows - 1) * TILE },
  };
  return lv;
}

/* ── проверка главы (её же прогоняют тесты) ──────────────────── */
function validateLevel(li) {
  const errors = [];
  let level;
  try { level = genLevel(li); } catch (e) { return ['У' + (li + 1) + ': исключение ' + e.message]; }
  const cfg = level.cfg, tag = 'У' + (li + 1) + ' «' + cfg.name + '»';
  const g = level.grid;

  if (!THEMES[cfg.theme]) errors.push(tag + ': нет темы ' + cfg.theme);
  if (g.length !== cfg.rows) errors.push(tag + ': строк ' + g.length + ' ≠ ' + cfg.rows);
  for (let r = 0; r < g.length; r++) {
    if (g[r].length !== cfg.cols) errors.push(tag + ': строка ' + r + ' шире всех');
    for (let c = 0; c < g[r].length; c++) {
      const ch = g[r][c];
      if ('.i#whf'.indexOf(ch) < 0) errors.push(tag + ': символ «' + ch + '» на ' + c + ',' + r);
    }
  }
  /* рамка */
  for (let c = 0; c < cfg.cols; c++) if (g[0][c] !== '#' || g[cfg.rows - 1][c] !== '#') { errors.push(tag + ': дыра в верхней/нижней границе'); break; }
  for (let r = 0; r < cfg.rows; r++) if (g[r][0] !== '#' || g[r][cfg.cols - 1] !== '#') { errors.push(tag + ': дыра в боковой границе'); break; }

  /* арена целиком проходима и достаточно велика */
  const a = level.arena;
  if (a.c1 - a.c0 + 1 < 12 || a.r1 - a.r0 + 1 < 10) errors.push(tag + ': арена мала ' + (a.c1 - a.c0 + 1) + '×' + (a.r1 - a.r0 + 1));
  for (let r = a.r0; r <= a.r1; r++) {
    for (let c = a.c0; c <= a.c1; c++) if (!WALK[g[r][c]]) { errors.push(tag + ': на арене препятствие ' + c + ',' + r); break; }
  }
  /* старт и ёлка */
  if (!walk(g, level.start.c, level.start.r)) errors.push(tag + ': старт в препятствии');
  if (!walk(g, level.tree.c, level.tree.r)) errors.push(tag + ': ёлка в препятствии');
  for (let r = level.tree.r - 1; r <= level.tree.r + 1; r++) {
    for (let c = level.tree.c - 1; c <= level.tree.c + 1; c++) if (!WALK[g[r][c]]) { errors.push(tag + ': ёлка впритык к препятствию'); break; }
  }

  /* связность всего значимого со старта */
  const dist = bfsFrom(g, level.start.c, level.start.r);
  const reach = function (n, arr) {
    let bad = 0;
    for (let i = 0; i < arr.length; i++) if (dist[arr[i].r][arr[i].c] < 0) bad++;
    if (bad) errors.push(tag + ': ' + n + ' недостижимо: ' + bad + ' шт');
  };
  if (dist[level.tree.r][level.tree.c] < 0) errors.push(tag + ': ёлка недостижима');
  if (dist[a.cr][a.cc] < 0) errors.push(tag + ': арена недостижима');
  reach('подарки', level.gifts);
  reach('бонусы', level.pickups);
  reach('норы', level.dens);

  /* хватит ли подарков на норму главы */
  if (level.gifts.length < cfg.quota) errors.push(tag + ': подарков ' + level.gifts.length + ' < нормы ' + cfg.quota);
  if (level.dens.length < 2) errors.push(tag + ': нор меньше двух');
  for (let i = 0; i < level.gifts.length; i++) {
    if (level.gifts[i].c === level.tree.c && level.gifts[i].r === level.tree.r) errors.push(tag + ': подарок на ёлке');
  }

  /* враги и музыка */
  if (!cfg.kinds.length) errors.push(tag + ': нет врагов');
  for (const k of cfg.kinds) if (!KINDS[k]) errors.push(tag + ': неизвестный враг ' + k);
  if (!BOSSES[li]) errors.push(tag + ': нет босса');
  if (li > 0 && cfg.quota <= LEVELS[li - 1].quota) errors.push(tag + ': норма подарков не растёт');
  if (li > 0 && cfg.cols * cfg.rows <= LEVELS[li - 1].cols * LEVELS[li - 1].rows) errors.push(tag + ': поле не растёт');

  return errors;
}

function validateAllLevels() {
  const report = [];
  for (let li = 0; li < LEVELS.length; li++) {
    const e = validateLevel(li);
    for (const x of e) report.push(x);
  }
  return report;
}

/* ── экспорт: браузер + Node ─────────────────────────────────── */
const API = {
  TILE: TILE, WALK: WALK, SOLID: SOLID, BULLET_STOP: BULLET_STOP,
  THEMES: THEMES, KINDS: KINDS, ENEMY_ORDER: ENEMY_ORDER, BOSSES: BOSSES,
  LEVELS: LEVELS, ARENA_W: ARENA_W, ARENA_H: ARENA_H,
  mulberry32: mulberry32, genLevel: genLevel, validateLevel: validateLevel,
  validateAllLevels: validateAllLevels, bfsFrom: bfsFrom, walk: walk,
};
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else window.SN_LEVELS = API;
})();
