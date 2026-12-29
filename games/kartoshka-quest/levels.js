/* ═══════════════════════════════════════════════════════════════
    «НОВОГОДНЯЯ КАРТОШКА» — генерация уровней и валидация.
    Классический платформер с прокруткой: мир целиком из сорняков,
    восемь уровней, на каждом — босс-насекомое. Помидоры швыряются
    червяками. Фиолетовая палитра, герой-картошка 40×48 (25% экрана).

    Файл чистый (без DOM): работает в браузере и в Node для тестов.

    Сетка уровня: width столбцов × 11 строк, тайл 16px.
    Ряд 0 — потолок (сорняковый кирпич), ряд 10 — пол, ряды 1..9 —
    воздух (144px). Герой 48px ростом занимает 3 ряда, прыжок ~85px
    (≈5 тайлов), бег 115px/с — полный прыжок в длину ≈83px (≈5 тайлов).

    Символы сетки (терраин):
      #  — сорняковый кирпич (сплошной)
      =  — сорняковая платформа (односторонняя, проходима снизу)
      .  — пусто
    Точки спавна хранятся отдельным списком spawns (не в сетке).

    Геометрия арены босса: последние 16 столбцов — ровный пол,
    две односторонние платформы, выход-дверь у правой стены.
    Провалы в полу — ямы шириной 1..3 тайла (перепрыгиваемые).
    Чекпойнт-флажок ставится на сплошной пол, над ним 3 ряда воздуха.
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

const MH = 11, TILE = 16;
const ARENA_W = 16;                 // ширина арены босса в тайлах
const MAX_GAP = 3;                  // максимальная ширина ямы (тайлы)

/* ── ГСЧ с сидом (mulberry32) ────────────────────────────────── */
const clampInt = (v, a, b) => (v < a ? a : (v > b ? b : v));
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── боссы: 8 разных насекомых ─────────────────────────────────
   hp — сколько топтанов (STOMP_DMG=2) нужно; рост плавный, иначе
   восьмой босс требовал бы десятка точных прыжков на 3 жизнях. */
const BOSSES = [
  { name: 'КУЗНЕЧИК',        taunt: 'ХРУСТЬ-ХРУСТЬ! ПРЫГАЙ, КАРТОШКА!', hp: 8,  kind: 'hopper' },
  { name: 'БОЖЬЯ КОРОВКА',   taunt: 'КРАСНЫЙ — ЗНАЧИТ Съедом!',          hp: 9,  kind: 'ladybug' },
  { name: 'ЖУК-НОСОРОГ',     taunt: 'МОЙ РОГ ЛОМАЕТ СОРНЯКИ!',           hp: 10, kind: 'beetle' },
  { name: 'СТРЕКОЗА',        taunt: 'БЫСТРЕЕ ВЕТРА, СЛАЩЕ КАРТОШКИ!',    hp: 11, kind: 'dragonfly' },
  { name: 'МОТЫЛЁК',         taunt: 'ТЬМА СКРОЕТ... И ТЕБЯ тоже!',       hp: 12, kind: 'moth' },
  { name: 'МУРАВЕЙ-ЛИСТОРЕЗ', taunt: 'РАБОТА НЕ ВОЛК! РЕВАНШ!',          hp: 13, kind: 'ant' },
  { name: 'СВЕТЛЯК',         taunt: 'МИГ — И ТЫ ОСЛЕПНЕШЬ!',             hp: 15, kind: 'firefly' },
  { name: 'КОМАР-КОРОЛЕВА',  taunt: 'Ж-Ж-Ж! МОЙ НОВОГОДНИЙ ПИР!',        hp: 16, kind: 'mosquito' },
];

/* ── уровни: ширина, сид, плотность помидоров ────────────────── */
const LEVELS = [
  { name: 'РЕПЕЙНИК',        cols: 36, seed: 1101, tomatoes: 4 },
  { name: 'ОДУВАНЧИК',       cols: 40, seed: 2202, tomatoes: 5 },
  { name: 'ПОЛЫНЬ',          cols: 44, seed: 3303, tomatoes: 6 },
  { name: 'КРАПИВА',         cols: 48, seed: 4404, tomatoes: 7 },
  { name: 'ЛОПУХ',           cols: 52, seed: 5505, tomatoes: 8 },
  { name: 'ТЫСЯЧЕЛИСТНИК',   cols: 56, seed: 6606, tomatoes: 9 },
  { name: 'ШЕЛКОПРЯД',       cols: 60, seed: 7707, tomatoes: 10 },
  { name: 'СОРНЯКОВЫЙ ТРОН', cols: 64, seed: 8808, tomatoes: 12 },
];

/* ── генерация уровня ────────────────────────────────────────── */
function genLevel(li) {
  const lv = LEVELS[li];
  const W = lv.cols;
  const rnd = mulberry32(lv.seed);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const A0 = W - ARENA_W;                       // начало арены

  const grid = [];
  for (let r = 0; r < MH; r++) {
    const row = [];
    for (let c = 0; c < W; c++) {
      if (r === 0 || r === MH - 1) row.push('#');            // потолок и пол
      else if (c === 0 || c === W - 1) row.push('#');        // боковые стены
      else row.push('.');
    }
    grid.push(row);
  }

  const spawns = {
    players: [], checkpoints: [], tomatoes: [],
    snowflakes: [], balls: [], boss: null, exit: null,
  };

  /* ── ямы в полу (кроме старта и подхода к арене) ── */
  const gaps = [];
  let c = 7;
  while (c < A0 - 4) {
    if (rnd() < 0.42) {
      const w = ri(1, Math.min(MAX_GAP, 1 + Math.floor(li / 3)));
      for (let k = 0; k < w; k++) grid[MH - 1][c + k] = '.';
      gaps.push({ c0: c, c1: c + w - 1 });
      c += w + ri(4, 7);
    } else c += ri(2, 4);
  }
  const gapOf = (col) => gaps.find(g => col >= g.c0 && col <= g.c1);
  const inGap = (col) => gaps.some(g => col >= g.c0 && col <= g.c1);

  /* ── чекпойнты: середина и (с 4-го уровня) 3/4 пути ──
     Точки выбираются ДО столбов и платформ: расчистка места под флаг после
     генерации сносила бы уже учтённую платформу (валидатор считал бы её
     стоящей) или засыпала яму, делая уровень легче. */
  const cpWanted = [Math.floor(A0 / 2)];
  if (li >= 3) cpWanted.push(Math.floor(A0 * 0.75));
  const cpCols = [];
  for (const ideal of cpWanted) {
    let col = -1;
    for (let d = 0; d <= 6 && col < 0; d++) {
      for (const cand of [ideal - d, ideal + d]) {
        if (cand < 7 || cand > A0 - 5) continue;
        if (cpCols.some(x => Math.abs(x - cand) < 5)) continue;
        if (gapOf(cand - 1) || gapOf(cand) || gapOf(cand + 1)) continue;  // яму не засыпаем
        col = cand; break;
      }
    }
    if (col < 0) col = clampInt(ideal, 7, A0 - 5);      // местность плотная — как есть
    cpCols.push(col);
    for (let k = col - 1; k <= col + 1; k++) {
      grid[MH - 1][k] = '#';
      for (let r = MH - 4; r <= MH - 2; r++) if (grid[r][k] === '#') grid[r][k] = '.';
    }
    spawns.checkpoints.push({ c: col, r: MH - 2 });
  }
  /* список ям пересобирается по сетке: он обязан совпадать с реальностью */
  gaps.length = 0;
  for (let cc = 1; cc < A0; cc++) {
    if (grid[MH - 1][cc] !== '.') continue;
    const c0 = cc;
    while (cc < A0 && grid[MH - 1][cc] === '.') cc++;
    gaps.push({ c0, c1: cc - 1 });
  }
  /* окно флага — 3 ряда воздуха; столбы и платформы низкого ряда (8)
     в него заходить не должны */
  const cpWindow = (col) => cpCols.some(x => Math.abs(x - col) <= 1);

  /* ── наземные препятствия из сорняков: башки 1..2 тайла ── */
  const pillars = [];
  c = 9;
  while (c < A0 - 3) {
    if (!inGap(c) && !cpWindow(c) && rnd() < 0.3) {
      const h = ri(1, 2);
      for (let k = 1; k <= h; k++) grid[MH - 1 - k][c] = '#';
      pillars.push({ c, h });
      c += ri(5, 9);
    } else c += ri(2, 4);
  }

  /* ── цепочка платформ-сорняков (гарантирует достижимость) ──
     Допустимые ряды: 3 (высокий), 6 (средний), 8 (низкий, над
     землёй). Переход между платформами подчиняется физике прыжка:
       подъём 1 ряд (16px)  — зазор ≤ 4 столбцов,
       подъём 2 ряда (32px) — зазор ≤ 3,
       подъём 3 ряда (48px) — зазор ≤ 3,
       спуск — любой зазор ≤ 5.
     С пола (apex 85px) достижим ряд 6 (подъём 64px, зазор ≤ 2);
     ряд 8 (подъём 32px) — зазор ≤ 3. */
  const platforms = [];
  const platCount = 4 + Math.floor(li / 2) + ri(0, 2);
  let pc = ri(5, 8);
  /* первая платформа — ряд 6: с пола подъём 64px < apex 85px.
     Повторяем, пока место не найдётся (столбы/ямы). */
  for (let attempt = 0; attempt < 10 && !platforms.length; attempt++) {
    const len = ri(3, 5);
    let ok = pc + len < A0 - 1;
    for (let k = 0; k < len && ok; k++) {
      if (inGap(pc + k) || grid[6][pc + k] !== '.') ok = false;
    }
    for (const pl of pillars) if (ok && pc <= pl.c + 2 && pc + len - 1 >= pl.c - 2 && 6 >= MH - 1 - pl.h) ok = false;
    if (ok) {
      for (let k = 0; k < len; k++) grid[6][pc + k] = '=';
      platforms.push({ r: 6, c0: pc, c1: pc + len - 1 });
      pc += len + ri(1, 4);
    } else pc = Math.min(pc + 2, A0 - 6);
  }
  /* Каждая следующая платформа отсчитывается ОТ ПРЕДЫДУЩЕЙ (prev.c1 + 1 + gap),
    чтобы зазор всегда подчинялся jump-правилам — как в валидаторе. */
  for (let i = 1; i < platCount; i++) {
    const prev = platforms[platforms.length - 1];
    if (!prev) break;                           // первая платформа не встала — цепочки нет
    if (prev.c1 + 1 >= A0 - 5) break;           // у арены — цепочку закончили
    /* кандидаты: ряды 3/6/8 с подъёмом ≤ 3 ряда, в случайном порядке */
    const rows = [3, 6, 8].filter(r => prev.r - r <= 3);
    for (let k = rows.length - 1; k > 0; k--) {          // Fisher–Yates
      const j = ri(0, k);
      const t = rows[k]; rows[k] = rows[j]; rows[j] = t;
    }
    let placed = false;
    for (const nr of rows) {
      const rise = prev.r - nr;
      const maxGap = rise <= 0 ? 5 : (rise === 1 ? 4 : 3);
      const len = ri(3, 5);
      for (let attempt = 0; attempt < 6 && !placed; attempt++) {
        const gap = ri(1, maxGap);
        const pc2 = prev.c1 + 1 + gap;
        if (pc2 + len >= A0 - 1) break;
        let ok = true;
        for (let k2 = 0; k2 < len; k2++) {
          if (inGap(pc2 + k2) && nr === 8) ok = false;   // ряд 8 — не над ямой
          if (nr >= MH - 4 && cpWindow(pc2 + k2)) ok = false;   // и не под флагом
          if (grid[nr][pc2 + k2] !== '.') ok = false;
        }
        for (const p of platforms) {
          if (pc2 <= p.c1 + 1 && pc2 + len - 1 >= p.c0 - 1 && nr === p.r) ok = false;
        }
        for (const pl of pillars) {
          if (pc2 <= pl.c + 2 && pc2 + len - 1 >= pl.c - 2 && nr >= MH - 1 - pl.h) ok = false;
        }
        if (!ok) continue;
        for (let k2 = 0; k2 < len; k2++) grid[nr][pc2 + k2] = '=';
        platforms.push({ r: nr, c0: pc2, c1: pc2 + len - 1 });
        placed = true;
      }
      if (placed) break;
    }
    if (!placed) break;                         // ни один ряд не встал — цепочку закончили
  }

  /* ── снежинки: над платформами и над ямами (награда за риск) ── */
  for (const p of platforms) {
    for (let k = p.c0; k <= p.c1; k++) {
      if (rnd() < 0.55) spawns.snowflakes.push({ c: k, r: p.r - 1 });
    }
  }
  for (const g of gaps) {
    const mid = Math.floor((g.c0 + g.c1) / 2);
    spawns.snowflakes.push({ c: mid, r: 7 });
    if (li >= 2) spawns.snowflakes.push({ c: mid, r: 5 });
  }
  /* несколько снежинок на земле */
  for (let i = 0; i < 3 + li; i++) {
    const col = ri(6, A0 - 3);
    if (!inGap(col) && grid[MH - 2][col] === '.') spawns.snowflakes.push({ c: col, r: MH - 2 });
  }

  /* ── помидоры: на сплошном полу, вне ям и зоны спавна ──
     радиус патруля помидора ±3 колонки (48 px), поэтому не ближе 6
     к любой колонке спавна игроков (иначе ходит на спавн) */
  /* колонки спавна игроков (см. ниже): 2 и 3 */
  const farFromSpawn = (col) =>
    Math.abs(2 - col) >= 6 && Math.abs(3 - col) >= 6;
  let placed = 0;
  /* плотность набираем в два прохода: сначала с зазором в 3 колонки,
     если мест не хватило — с зазором в 2 (радиус патруля ужимается ниже) */
  for (const minSpace of [3, 2]) {
    let guard = 0;
    while (placed < lv.tomatoes && guard++ < 200) {
      const col = ri(8, A0 - 2);
      if (inGap(col) || grid[MH - 2][col] !== '.' || !farFromSpawn(col)) continue;
      if (spawns.tomatoes.some(t => Math.abs(t.c - col) < minSpace)) continue;
      spawns.tomatoes.push({ c: col, r: MH - 2 });
      placed++;
    }
  }
  /* пара помидоров на высоких платформах с поздних уровней */
  if (li >= 3) {
    const highs = platforms.filter(p => p.r <= 5);
    for (const p of highs.slice(0, 2)) {
      const col = Math.floor((p.c0 + p.c1) / 2);
      if (rnd() < 0.6 && farFromSpawn(col)) spawns.tomatoes.push({ c: col, r: p.r - 1 });
    }
  }
  /* радиус патруля: сосед на той же высоте не должен ходить сквозь него */
  for (let i = 0; i < spawns.tomatoes.length; i++) {
    const a = spawns.tomatoes[i];
    let near = 99;
    for (let j = 0; j < spawns.tomatoes.length; j++) {
      if (j === i) continue;
      const b = spawns.tomatoes[j];
      if (Math.abs(b.r - a.r) <= 1) near = Math.min(near, Math.abs(b.c - a.c));
    }
    a.range = near >= 4 ? 48 : Math.max(16, Math.round((near * 16 - 24) / 2));
  }

  /* ── ёлочный шар (+1 жизнь): на самой высокой платформе ── */
  const top = platforms.filter(p => p.r <= 4).sort((a, b) => a.r - b.r)[0]
    || platforms.filter(p => p.r <= 6).sort((a, b) => a.r - b.r)[0];
  if (top) {
    spawns.balls.push({ c: Math.floor((top.c0 + top.c1) / 2), r: top.r - 1 });
  } else {
    /* запасной вариант: над ямой */
    const g = gaps[0];
    if (g) spawns.balls.push({ c: Math.floor((g.c0 + g.c1) / 2), r: 6 });
  }

  /* ── арена босса: платформы, босс, выход ── */
  grid[6][A0 + 3] = '='; grid[6][A0 + 4] = '='; grid[6][A0 + 5] = '=';
  grid[6][A0 + 10] = '='; grid[6][A0 + 11] = '='; grid[6][A0 + 12] = '=';
  grid[3][A0 + 6] = '='; grid[3][A0 + 7] = '='; grid[3][A0 + 8] = '=';
  spawns.boss = { c: A0 + 4, r: 4 };
  spawns.exit = { c: W - 2, r: 8 };

  /* ── спавн игроков: левая безопасная зона ── */
  for (let k = 1; k <= 4; k++) {
    grid[MH - 1][k] = '#';
    for (let r = 1; r <= MH - 2; r++) grid[r][k] = grid[r][k] === '=' ? '=' : '.';
  }
  spawns.players.push({ c: 2, r: MH - 2 });
  spawns.players.push({ c: 3, r: MH - 2 });

  return { grid, spawns, width: W, arenaStart: A0, gaps, platforms };
}

/* ── валидация ───────────────────────────────────────────────── */
function isSolid(grid, c, r) {
  if (r < 0 || r >= MH) return true;
  if (c < 0 || c >= grid[0].length) return true;
  return grid[r][c] === '#';
}
function isOneWay(grid, c, r) {
  if (r < 0 || r >= MH || c < 0 || c >= grid[0].length) return false;
  return grid[r][c] === '=';
}

/* Достижимость платформ — фиксированная точка (правила того же,
   что и у генератора, выведены из физики прыжка: v0=470, g=1300,
   бег 115px/с):
     с пола (apex 85px): только ряд 6 (подъём 64px), зазор ≤ 2;
     подъём 1 ряд (16px): зазор ≤ 4 столбцов;
     подъём 2 ряда (32px): зазор ≤ 3;
     подъём 3 ряда (48px): зазор ≤ 3;
     горизонт/спуск (rise ≤ 0): зазор ≤ 5 столбцов. */
function platformReachable(level, p) {
  const W = level.width;
  const plats = level.platforms;
  const reach = new Set();
  let changed = true;
  while (changed) {
    changed = false;
    for (const q of plats) {
      if (reach.has(q)) continue;
      let ok = false;
      if (q.r === 6) {
        for (let c = q.c0 - 2; c <= q.c1 + 2 && !ok; c++) {
          if (c >= 0 && c < W && isSolid(level.grid, c, MH - 1)) ok = true;
        }
      }
      if (!ok) {
        for (const q2 of plats) {
          if (!reach.has(q2) || q2 === q) continue;
          const rise = q2.r - q.r;            // >0 — вверх, ≤0 — горизонт/спуск
          if (rise > 3) continue;
          const gap = Math.max(q.c0 - (q2.c1 + 1), q2.c0 - (q.c1 + 1), 0);
          const maxGap = rise >= 1 ? (rise === 1 ? 4 : 3) : 5;
          if (gap <= maxGap) { ok = true; break; }
        }
      }
      if (ok) { reach.add(q); changed = true; }
    }
  }
  return reach.has(p);
}

function validateLevel(li) {
  const level = genLevel(li);
  const errors = [];
  const { grid, spawns, width: W, arenaStart: A0 } = level;
  const tag = `У${li + 1}`;

  if (grid.length !== MH) errors.push(`${tag}: ${grid.length} строк, нужно ${MH}`);
  grid.forEach((row, r) => {
    if (row.length !== W) errors.push(`${tag} строка ${r}: длина ${row.length}, нужно ${W}`);
  });

  /* потолок сплошной */
  for (let c = 0; c < W; c++) if (grid[0][c] !== '#') { errors.push(`${tag}: потолок не сплошной на кол. ${c}`); break; }
  /* боковые стены */
  for (let r = 1; r < MH - 1; r++) {
    if (grid[r][0] !== '#') { errors.push(`${tag}: левая стена не сплошная на ряд ${r}`); break; }
    if (grid[r][W - 1] !== '#') { errors.push(`${tag}: правая стена не сплошная на ряд ${r}`); break; }
  }
  /* ямы: ширина ≤ MAX_GAP, не у старта и не у арены */
  for (const g of level.gaps) {
    const w = g.c1 - g.c0 + 1;
    if (w > MAX_GAP) errors.push(`${tag}: яма ${g.c0}..${g.c1} шире ${MAX_GAP} тайлов`);
    if (g.c0 <= 5) errors.push(`${tag}: яма ${g.c0} в стартовой зоне`);
    if (g.c1 >= A0 - 3) errors.push(`${tag}: яма ${g.c1} у арены`);
  }
  /* пол вне ям сплошной */
  for (let c = 0; c < W; c++) {
    const inGap = level.gaps.some(g => c >= g.c0 && c <= g.c1);
    if (!inGap && grid[MH - 1][c] !== '#') { errors.push(`${tag}: дыра в полу на кол. ${c}`); break; }
  }
  /* платформы: ряды 3/6/8 и достижимость */
  for (const p of level.platforms) {
    if (![3, 6, 8].includes(p.r)) errors.push(`${tag}: платформа на ряду ${p.r} (нужен 3/6/8)`);
    if (!platformReachable(level, p)) errors.push(`${tag}: платформа ${p.c0}..${p.c1} ряд ${p.r} недостижима`);
  }
  /* арена: пол сплошной, вход открыт */
  for (let c = A0; c < W - 1; c++) {
    if (grid[MH - 1][c] !== '#') { errors.push(`${tag}:arena пол не сплошной на кол. ${c}`); break; }
  }
  /* спавны */
  if (!spawns.players.length) errors.push(`${tag}: нет точки появления игроков`);
  for (const pl of spawns.players) {
    if (!isSolid(grid, pl.c, MH - 1)) errors.push(`${tag}: игрок на яме (кол. ${pl.c})`);
    for (let r = MH - 4; r <= MH - 2; r++) {
      if (isSolid(grid, pl.c, r) || isOneWay(grid, pl.c, r)) { errors.push(`${tag}: над игроком кол. ${pl.c} ряд ${r} заняt`); break; }
    }
  }
  if (!spawns.boss || !spawns.exit) errors.push(`${tag}: нет босса или выхода`);
  else {
    if (spawns.boss.c < A0 || spawns.exit.c < A0) errors.push(`${tag}: босс/выход вне арены`);
  }
  for (const cp of spawns.checkpoints) {
    if (!isSolid(grid, cp.c, MH - 1)) { errors.push(`${tag}: чекпойнт на яме (кол. ${cp.c})`); continue; }
    let air = true;
    for (let r = MH - 4; r <= MH - 2; r++) if (isSolid(grid, cp.c, r) || isOneWay(grid, cp.c, r)) air = false;
    if (!air) errors.push(`${tag}: над чекпойнтом кол. ${cp.c} нет 3 рядов воздуха`);
  }
  for (const t of spawns.tomatoes) {
    if (!isSolid(grid, t.c, MH - 1) && t.r === MH - 2) errors.push(`${tag}: помидор на яме (кол. ${t.c})`);
  }
  for (const b of spawns.balls) {
    if (b.r < 1) errors.push(`${tag}: шар вне поля`);
  }
  return errors;
}

function validateAllLevels() {
  const report = [];
  LEVELS.forEach((lv, li) => {
    for (const e of validateLevel(li)) report.push(e);
  });
  return report;
}

/* ── экспорт: браузер + Node ─────────────────────────────────── */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MH, TILE, ARENA_W, MAX_GAP, mulberry32, genLevel, validateLevel, validateAllLevels, BOSSES, LEVELS };
} else {
  window.KQ_LEVELS = { MH, TILE, ARENA_W, MAX_GAP, mulberry32, genLevel, validateLevel, validateAllLevels, BOSSES, LEVELS };
}
})();