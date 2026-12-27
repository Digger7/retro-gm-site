/* ═══════════════════════════════════════════════════════════════
   «ЧЕРЕПАШКА: НОВОГОДНИЙ ПОХОД» — генерация уровней и валидация.
   Файл чистый (без DOM): работает в браузере и в Node для тестов.

   Мир вдвое меньше игры «Дед Мороз»: тайл 8px (там 16), герой
   11×19 (там 22×38), комната 32×22 тайла = то же поле 256×176.
   Все прыжки/проходы проверены под новые константы:
     прыжок ≈30px (3.75 тайла), бег 47.5px/с, гравитация 600.

   Геометрия комнаты (ряд 0 — потолок, ряд 21 — пол):
     ряды 1..7   — верхняя зона (полка B на ряде 8, если есть)
     ряд 8       — полка B (=)
     ряд 10      — ступенька-односторонка (-) к полке B (+16px ×2)
     ряд 12      — полка A (=)
     ряд 15      — ступенька (-) к полке A (+24px)
     ряд 18      — ступенька (-) к полке A (+24px от пола 184)
     ряд 21      — пол (#), верх пола y=184
   Колонки 1 и 30 — входные коридоры (переходы между комнатами):
   там нет полок и стен, снизу 8 свободных рядов (13..20).

   Символы ASCII-комнаты (для отладки/тестов):
     #  — кирпич (сплошной)      =  — лёд (сплошной)
     -  — односторонняя платформа
     .  — пусто
     P  — появление черепашки     W  — снеговик-разбойник
     s  — точка сброса подарка    x  — сугроб (сплошная преграда)
     C  — ёлочный шар    K — снежинка (бонус)    B — пингвин-помощник
     Q  — белочка (декорация)     O  — босс       E  — выход
   ═══════════════════════════════════════════════════════════════ */
/* Всё обёрнуто в IIFE, чтобы глобальные константы не конфликтовали
   с game.js (оба файла — обычные скрипты в общей глобальной области). */
(function () {
'use strict';

const MW = 32, MH = 22, TILE = 8;

/* ── ГСЧ с сидом (mulberry32) ────────────────────────────────── */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── генерация комнаты ───────────────────────────────────────── */
/* cfg: { snowmen, balls, flakes, penguins, squirrels, gifts, drifts,
          shelves: 0|1|2, walls: 0|1, seed }
   role: 'first' | 'mid' | 'last' */
function genRoom(cfg, role) {
  const rnd = mulberry32(cfg.seed);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

  const grid = [];
  for (let r = 0; r < MH; r++) {
    const row = [];
    for (let c = 0; c < MW; c++) {
      if (r === 0 || r === MH - 1) row.push('#');                   // потолок и пол
      else if ((c === 0 || c === MW - 1) && r <= 12) row.push('#'); // верх боковых стен
      else row.push('.');                                           // ряды 13..20 открыты: переходы
    }
    grid.push(row);
  }

  /* Полка A на ряде 12 (верх y=112). Подъём от пола (184) — двумя ступеньками
     по 24px (прыжок черепашки ≈30px, подъём 24px — с запасом):
       ступенька S1 (ряд 18, верх 160): пол → +24px;
       ступенька S2 (ряд 15, верх 136): S1 → +24px;
       полка A (ряд 12, верх 112):      S2 → +24px.
     S2 стоит ВПРИТЫК к левому торцу полки A (колонки c0-2..c0-1, под самой
     полкой): прыжок с S2 на полку — подъём 24px, бокового зазора нет,
     герой запрыгивает на край полки. Над S2 (ряды 13..14) — воздух: голове
     (19px) есть где разместиться при прыжке с S1 (верх S1=160, низ S2=144).
     S1 — в 2 колонках левее S2 (колонки c0-5..c0-4): прыжок S1→S2 подъём 24px
     с зазором 1 колонка... проверено физикой (physics.mjs): проходит.
     Ступеньки не заходят на входные колонки 1 и 30. */
  const SHELF_MAX = role === 'last' ? 20 : 26;
  let shelfA = null, shelfB = null, stepB = null;
  if (cfg.shelves >= 1) {
    const w = ri(5, 9);
    const c0 = ri(6, SHELF_MAX - w);       // c0 ≥ 6: под ступеньки S1/S2 есть место
    for (let c = c0; c < c0 + w; c++) grid[12][c] = '=';
    shelfA = { r: 12, c0, c1: c0 + w - 1 };
    /* Ступеньки к полке A — как в оригинале: СНАРУЖИ колонок полки, впритык
       к торцу (зазор 1 колонка = 8px; при прыжке 30px и подъёме 24px герой
       переносит 20px хода за 0.42 с — 8px берёт с запасом):
       S1 (ряд 18, верх 144): колонки c0-3..c0-2; пол (168) → +24px.
       S2 (ряд 15, верх 120): колонки c0-2..c0-1;  S1 → +24px (зазор 0,
       колонка c0-2 общая — прыжок вверх-вправо).
       Полка A (ряд 12, верх 96):                   S2 → +24px (зазор 1 кол.).
       Под полкой A (колонки c0..) ступенек нет: над ступенькой под полкой
       остаётся 16px воздуха при росте героя 19px — на неё не встать
       (та же ловушка, что в оригинале: 32px воздуха при росте 38px). */
    grid[18][c0 - 3] = '-'; grid[18][c0 - 2] = '-';
    grid[15][c0 - 2] = '-'; grid[15][c0 - 1] = '-';
  }

  /* Полка B на ряде 8 (верх 64). Цепочка подъёма: пол (168) → S1 (144) →
     S2 (120) → полка A (96) → ступенька B (ряд 10, верх 80) → полка B (64):
     каждый подъём 24 или 16px ≤ 30px прыжка.
     Ступенька B (ряд 10) стоит ВПРИТЫК к торцу полки A (зазор 1 колонка):
     с полки A герой запрыгивает на неё прыжком 16px подъёма и 8px хода
     ( ORIG: зазор 1 кол. при 60px прыжка — та же схема, проверена физикой ).
     Ступенька НЕ под колонками полки B (иначе 16px воздуха < рост 19px —
     не встать) и не ближе GAP колонок к полке A. Без полки A полка B
     не ставится (недостижима). */
  if (cfg.shelves >= 2 && shelfA) {
    const GAP = 2;
    const opts = [];
    for (const side of [1, -1]) {
      for (let width = 3; width <= 4; width++) {
        let scB, c0B;
        if (side === 1) {
          scB = shelfA.c1 + 2;                 // колонки c1+2..c1+3, зазор 1 (кол. c1+1)
          c0B = scB + 2;                       // полка B примыкает справа к ступеньке
        } else {
          scB = shelfA.c0 - 3;                 // колонки c0-3..c0-2, зазор 1 (кол. c0-1)
          c0B = scB - width;                   // полка B примыкает слева к ступеньке
        }
        if (scB < 1 || scB + 1 > SHELF_MAX) continue;
        if (c0B < 1 || c0B + width - 1 > SHELF_MAX) continue;
        /* над ступенькой — воздух (голова 19px встала бы на ряд 9: ряды 7..9) */
        if (![7, 8, 9].every(r => grid[r][scB] === '.' && grid[r][scB + 1] === '.')) continue;
        /* над полкой B — воздух для предметов (ряды 5..7) */
        if (![5, 6, 7].every(r => { for (let c = c0B; c < c0B + width; c++) if (grid[r][c] !== '.') return false; return true; })) continue;
        opts.push([c0B, width, scB]);
      }
    }
    if (opts.length) {
      const [c0B, bw, scB] = opts[ri(0, opts.length - 1)];
      for (let c = c0B; c < c0B + bw; c++) grid[8][c] = '=';
      shelfB = { r: 8, c0: c0B, c1: c0B + bw - 1 };
      grid[10][scB] = '-'; grid[10][scB + 1] = '-';
      stepB = { r: 10, c0: scB, c1: scB + 1 };
    }
  }

  /* Стена-сугроб (лабиринт): ряды 19..20, герой перепрыгивает её
     (подъём 16px ≤ 30px прыжка). Не пересекает полки и ступеньки,
     не встаёт в входные колонки. */
  let wallCol = -1;
  if (cfg.walls === 1 && role !== 'last') {
    const f = new Set();
    if (shelfA) { for (let c = shelfA.c0 - 6; c <= shelfA.c1 + 2; c++) f.add(c); }
    if (shelfB) { for (let c = shelfB.c0 - 2; c <= shelfB.c1 + 2; c++) f.add(c); }
    const cand = [];
    for (let c = 4; c <= MW - 5; c++) if (!f.has(c)) cand.push(c);
    if (cand.length) {
      wallCol = cand[ri(0, cand.length - 1)];
      for (let r = 19; r <= 20; r++) grid[r][wallCol] = '#';
    }
  }

  /* В последней комнате зона босса и двери свободна: очищаем правую часть
     ДО размещения сущностей, чтобы они не попадали в неё. */
  let bossPos = null, exitPos = null;
  if (role === 'last') {
    for (let r = 6; r <= 17; r++) for (let c = 20; c <= 27; c++) grid[r][c] = '.';
    bossPos = { c: 23, r: 12 };
    exitPos = { c: 30, r: 20 };
  }

  /* Слоты для сущностей */
  const freeHead2 = (c, r) => {
    const a = grid[r - 1][c], b = grid[r - 2][c];
    return a !== '#' && a !== '=' && b !== '#' && b !== '=';
  };
  const floorSlots = [];
  for (let c = 1; c <= MW - 2; c++) {
    if (grid[20][c] !== '.' || !freeHead2(c, 20)) continue;
    /* Ступенька ряда 18 (или в соседней колонке — герой шириной 11px занимает
       одну-две) не даёт опуститься на пол: приземление на неё происходит раньше. */
    if (grid[18][c] === '-' || grid[18][c - 1] === '-' || grid[18][c + 1] === '-') continue;
    floorSlots.push({ c, r: 20 });
  }
  const shelfASlots = [];
  if (shelfA) for (let c = shelfA.c0; c <= shelfA.c1; c++) {
    if (grid[12][c] === '=' && grid[11][c] === '.' && freeHead2(c, 11)) shelfASlots.push({ c, r: 11 });
  }
  const shelfBSlots = [];
  if (shelfB) for (let c = shelfB.c0; c <= shelfB.c1; c++) {
    if (grid[8][c] === '=' && grid[7][c] === '.' && freeHead2(c, 7)) shelfBSlots.push({ c, r: 7 });
  }
  const allSlots = [...floorSlots, ...shelfASlots, ...shelfBSlots];
  /* Слоты для снеговиков: 3 свободных тайла подряд в воздухе (рост ~26px) */
  const airSlots = [];
  for (let r = 6; r <= 17; r++) {
    for (let c = 1; c <= MW - 2; c++) {
      if (grid[r][c] === '.' && grid[r - 1][c] === '.' && grid[r - 2][c] === '.') {
        airSlots.push({ c, r });
      }
    }
  }

  const rndPick = (arr) => arr.length ? arr[ri(0, arr.length - 1)] : null;
  const take = (arr) => {
    const i = ri(0, arr.length - 1);
    return arr.splice(i, 1)[0];
  };

  const spawns = { player: null, snowman: [], giftSpot: [], drift: [], ball: [], flake: [], penguin: [], squirrel: [], boss: null, exit: null };
  const used = new Set();
  const occupy = (s) => { if (s) used.add(s.c + ',' + s.r); };
  const isFree = (s) => s && !used.has(s.c + ',' + s.r);

  if (role === 'first') {
    // точка появления: левая часть пола, подальше от снеговиков
    let p = null;
    for (const s of floorSlots) { if (s.c <= 10 && isFree(s)) { p = s; break; } }
    if (!p) p = floorSlots.find(isFree) || null;
    spawns.player = p; occupy(p);
  }

  for (let i = 0; i < cfg.snowmen; i++) {
    const a = airSlots.filter(isFree);
    const s = rndPick(a); if (s) { spawns.snowman.push(s); occupy(s); }
  }
  /* Сугробы (x) размещаются ПЕРВЫМИ из напольных предметов: разрешённых
     колонок у них мало, и после шаров/снежинок/пингвинов они вымирали.
     Только пол, подальше от точки появления и от входных колонок.
     НЕ под полкой A (ряд 12) и НЕ в 2 колонках справа от её правого края:
     герой (11px) прижат к сугробу нависает на 1-2 колонки; если под край
     полки A попадает его голова (19px), прыжок обрывается — путь запирается. */
  for (let i = 0; i < cfg.drifts; i++) {
    let s = floorSlots.filter(isFree).filter(t => t.c >= 5 && t.c <= 25);
    if (shelfA) s = s.filter(t => t.c < shelfA.c0 || t.c > shelfA.c1 + 2);
    if (spawns.player) s = s.filter(t => Math.abs(t.c - spawns.player.c) > 3);
    const t = take(s);
    if (t) { spawns.drift.push(t); occupy(t); }
  }
  for (let i = 0; i < cfg.balls; i++) {
    const pool = allSlots.filter(isFree);
    // половина шаров — на полках
    const high = pool.filter(s => s.r !== 20);
    const s = (high.length && rnd() < 0.45) ? take(high) : take(pool);
    if (s) { spawns.ball.push(s); occupy(s); }
  }
  for (let i = 0; i < cfg.flakes; i++) {
    const s = floorSlots.filter(isFree); const t = take(s);
    if (t) { spawns.flake.push(t); occupy(t); }
  }
  for (let i = 0; i < cfg.penguins; i++) {
    const s = floorSlots.filter(isFree); const t = take(s);
    if (t) { spawns.penguin.push(t); occupy(t); }
  }
  for (let i = 0; i < cfg.squirrels; i++) {
    const pool = allSlots.filter(isFree);
    const high = pool.filter(s => s.r !== 20);
    const s = (high.length && rnd() < 0.5) ? take(high) : take(pool);
    if (s) { spawns.squirrel.push(s); occupy(s); }
  }
  for (let i = 0; i < cfg.gifts; i++) {
    // места подарков — не на входных колонках (1..2, 29..30), чтобы не запирать переходы
    const s = floorSlots.filter(isFree).filter(t => t.c >= 5 && t.c <= 26);
    const t = take(s);
    if (t) { spawns.giftSpot.push(t); occupy(t); }
  }

  if (role === 'last') {
    spawns.boss = bossPos;
    spawns.exit = exitPos;
  }

  return { grid, spawns };
}

/* ── боссы: отдельные анимированные SVG-файлы ────────────────── */
const BOSSES = [
  { name: 'СНЕЖНАЯ КОРОЛЕВА', file: 'assets/bosses/boss1.svg', taunt: 'Мой вьюгой всё замёрзнет!' },
  { name: 'ЛОДЯНОЙ ТРОЛЛЬ',   file: 'assets/bosses/boss2.svg', taunt: 'Разомну твою черепашку!' },
  { name: 'ВОЛШЕБНИК-ИНОК',   file: 'assets/bosses/boss3.svg', taunt: 'Стужа скроет ваш след!' },
  { name: 'ЛИВЕНЬ-ЗМЕЙ',      file: 'assets/bosses/boss4.svg', taunt: 'Булю-булю, черепашка!' },
  { name: 'БУРАН-9000',       file: 'assets/bosses/boss5.svg', taunt: 'Тррр! Заморожу ваш поход!' },
  { name: 'ХОЗЯИН МЕТЕЛИ',    file: 'assets/bosses/boss6.svg', taunt: 'Красивее меня не сыщешь!' },
  { name: 'МОРОЗ-ВОЕВОДА',    file: 'assets/bosses/boss7.svg', taunt: 'Секира стужи не остынет!' },
  { name: 'ВЛАДЫКА СТУЖИ',    file: 'assets/bosses/boss8.svg', taunt: 'Новый год станет вечной ночью!' },
];

/* ── конфигурация уровней ────────────────────────────────────── */
const LEVELS = [
  { name: 'СУГОБЫ НА ТРОПЕ',   boss: 0, rooms: [
    { snowmen: 1, balls: 4, flakes: 1, penguins: 1, squirrels: 1, gifts: 1, drifts: 0, shelves: 1, walls: 0 },
    { snowmen: 1, balls: 4, flakes: 1, penguins: 1, squirrels: 1, gifts: 1, drifts: 1, shelves: 1, walls: 1 },
    { snowmen: 1, balls: 3, flakes: 1, penguins: 1, squirrels: 1, gifts: 1, drifts: 1, shelves: 1, walls: 0 },
  ]},
  { name: 'ЛЕДЯНЫЕ ПЕРЕПРАВЫ', boss: 1, rooms: [
    { snowmen: 1, balls: 5, flakes: 2, penguins: 1, squirrels: 1, gifts: 2, drifts: 1, shelves: 1, walls: 0 },
    { snowmen: 2, balls: 5, flakes: 2, penguins: 1, squirrels: 2, gifts: 2, drifts: 1, shelves: 2, walls: 1 },
    { snowmen: 2, balls: 4, flakes: 2, penguins: 1, squirrels: 1, gifts: 2, drifts: 1, shelves: 2, walls: 0 },
  ]},
  { name: 'ЗЕРКАЛЬНАЯ ТЬМА',   boss: 2, rooms: [
    { snowmen: 2, balls: 5, flakes: 2, penguins: 1, squirrels: 1, gifts: 2, drifts: 2, shelves: 1, walls: 0 },
    { snowmen: 2, balls: 5, flakes: 2, penguins: 2, squirrels: 2, gifts: 2, drifts: 2, shelves: 2, walls: 1 },
    { snowmen: 2, balls: 4, flakes: 2, penguins: 1, squirrels: 1, gifts: 2, drifts: 2, shelves: 2, walls: 0 },
  ]},
  { name: 'ХРУСТАЛЬНЫЕ ЛОМКИ', boss: 3, rooms: [
    { snowmen: 2, balls: 6, flakes: 2, penguins: 1, squirrels: 2, gifts: 2, drifts: 2, shelves: 2, walls: 0 },
    { snowmen: 3, balls: 6, flakes: 2, penguins: 2, squirrels: 2, gifts: 2, drifts: 2, shelves: 2, walls: 1 },
    { snowmen: 3, balls: 5, flakes: 2, penguins: 1, squirrels: 1, gifts: 2, drifts: 2, shelves: 2, walls: 0 },
  ]},
  { name: 'ВЬЮГА ПУСТЫНИ',     boss: 4, rooms: [
    { snowmen: 3, balls: 6, flakes: 3, penguins: 1, squirrels: 2, gifts: 3, drifts: 2, shelves: 2, walls: 0 },
    { snowmen: 3, balls: 6, flakes: 3, penguins: 2, squirrels: 2, gifts: 3, drifts: 3, shelves: 2, walls: 1 },
    { snowmen: 3, balls: 5, flakes: 3, penguins: 1, squirrels: 1, gifts: 3, drifts: 3, shelves: 2, walls: 0 },
  ]},
  { name: 'СТУЖА ЯСНЕЙ ПАДИ',  boss: 5, rooms: [
    { snowmen: 3, balls: 7, flakes: 3, penguins: 1, squirrels: 2, gifts: 3, drifts: 3, shelves: 2, walls: 0 },
    { snowmen: 4, balls: 7, flakes: 3, penguins: 2, squirrels: 2, gifts: 3, drifts: 3, shelves: 2, walls: 1 },
    { snowmen: 4, balls: 6, flakes: 3, penguins: 1, squirrels: 1, gifts: 3, drifts: 3, shelves: 2, walls: 0 },
  ]},
  { name: 'ЦЕПИ ЛЕДЯНОГО ТРОЛЛЯ', boss: 6, rooms: [
    { snowmen: 4, balls: 7, flakes: 3, penguins: 1, squirrels: 2, gifts: 3, drifts: 3, shelves: 2, walls: 1 },
    { snowmen: 4, balls: 7, flakes: 3, penguins: 2, squirrels: 2, gifts: 4, drifts: 3, shelves: 2, walls: 1 },
    { snowmen: 4, balls: 6, flakes: 3, penguins: 1, squirrels: 1, gifts: 4, drifts: 3, shelves: 2, walls: 0 },
  ]},
  { name: 'ПОСЛЕДНЯЯ СТУЖА',   boss: 7, rooms: [
    { snowmen: 4, balls: 8, flakes: 3, penguins: 2, squirrels: 2, gifts: 4, drifts: 3, shelves: 2, walls: 1 },
    { snowmen: 5, balls: 8, flakes: 3, penguins: 2, squirrels: 2, gifts: 4, drifts: 4, shelves: 2, walls: 1 },
    { snowmen: 5, balls: 7, flakes: 3, penguins: 1, squirrels: 1, gifts: 4, drifts: 4, shelves: 2, walls: 0 },
  ]},
];

/* ── парсер ASCII-комнаты (для отладки/тестов) ───────────────── */
function parseRoom(rows) {
  if (!rows || rows.length !== MH) throw new Error('комната должна быть ' + MH + ' строк');
  const grid = [];
  const spawns = { player: null, snowman: [], giftSpot: [], drift: [], ball: [], flake: [], penguin: [], squirrel: [], boss: null, exit: null };
  for (let r = 0; r < MH; r++) {
    const line = rows[r];
    if (typeof line !== 'string' || line.length !== MW) {
      throw new Error(`строка ${r}: длина ${line ? line.length : 0}, нужно ${MW}`);
    }
    const row = [];
    for (let c = 0; c < MW; c++) {
      const ch = line[c];
      if (ch === '#' || ch === '=' || ch === '-' || ch === '.') { row.push(ch); continue; }
      row.push('.');
      switch (ch) {
        case 'P': spawns.player = { c, r }; break;
        case 'W': spawns.snowman.push({ c, r }); break;
        case 's': spawns.giftSpot.push({ c, r }); break;
        case 'x': spawns.drift.push({ c, r }); break;
        case 'C': spawns.ball.push({ c, r }); break;
        case 'K': spawns.flake.push({ c, r }); break;
        case 'B': spawns.penguin.push({ c, r }); break;
        case 'Q': spawns.squirrel.push({ c, r }); break;
        case 'O': spawns.boss = { c, r }; break;
        case 'E': spawns.exit = { c, r }; break;
        default: throw new Error(`неизвестный символ «${ch}» (строка ${r}, столбец ${c})`);
      }
    }
    grid.push(row);
  }
  return { grid, spawns };
}

/* ── валидация достижимости ──────────────────────────────────── */
/* Черепашка: w=11, h=19. Прыжок: подъём ≤ 3 тайлов (24px при взлёте ~30px),
   в ширину ≤ 3 тайлов. Проверяем:
   1) сущности стоят на опоре, над головой 2 свободных тайла (рост 19px);
   2) выход, шары, снежинки, пингвины, белочки, места подарков достижимы
      из входов (точка появления + боковые коридоры рядов 13..20);
   3) сугробы (x) НЕ запечатывают критический путь — повторная
      проверка с ними как со сплошными тайлами;
   4) боссу и снеговикам — 3 тайла воздуха; последняя комната содержит O и E. */

function solidAt(grid, c, r, driftOn) {
  if (c < 0 || c >= MW || r < 0 || r >= MH) return true;
  const ch = grid[r][c];
  if (ch === '#' || ch === '=') return true;
  if (ch === 'x') return !!driftOn;
  return false; // '.' и '-' не сплошные ('-' — односторонняя опора, снизу проходит)
}

function validateRoom(room, opts = {}) {
  const { spawns } = room;
  const driftOn = !!opts.withDrift;
  const errors = [];

  // Спавны «x» в сетке не остаются (parseRoom/genRoom заменяют их на '.'),
  // поэтому при проверке «с сугробами» возвращаем их в сетку как сплошные
  // тайлы — иначе solidAt никогда их не видит.
  let grid = room.grid;
  if (driftOn && spawns.drift.length) {
    grid = room.grid.map(r => r.slice());
    for (const s of spawns.drift) {
      if (grid[s.r] && grid[s.r][s.c] === '.') grid[s.r][s.c] = 'x';
    }
  }

  // опора: ячейка (c,r) свободна, (c,r+1) — сплошная или '-', над головой 2 тайла
  const standable = (c, r) => {
    if (r < 1 || r + 1 >= MH) return false;
    if (solidAt(grid, c, r, driftOn)) return false;
    const below = grid[r + 1][c];
    const support = below === '#' || below === '=' || below === '-' || (driftOn && below === 'x');
    if (!support) return false;
    for (let k = 1; k <= 2; k++) if (solidAt(grid, c, r - k, driftOn)) return false;
    return true;
  };

  // BFS достижимости от заданных точек входа
  const bfs = (entries) => {
    const reach = new Set();
    const q = [];
    for (const e of entries) {
      for (let r = MH - 2; r >= 1; r--) {
        if (standable(e.c, r)) {
          const key = e.c + ',' + r;
          if (!reach.has(key)) { reach.add(key); q.push([e.c, r]); }
          break;
        }
      }
    }
    while (q.length) {
      const [c, r] = q.shift();
      for (const dc of [-1, 1]) {
        const nc = c + dc;
        if (nc < 0 || nc >= MW) continue;
        // ходьба и падение: ближайшая опора в соседнем столбце на уровне или ниже
        for (let nr = r; nr < MH - 1; nr++) {
          if (standable(nc, nr)) {
            const key = nc + ',' + nr;
            if (!reach.has(key)) { reach.add(key); q.push([nc, nr]); }
            break;
          }
          if (solidAt(grid, nc, nr, driftOn) && nr > r) break;
        }
        // ступенька на 1 тайл вверх
        if (r - 1 >= 1 && standable(nc, r - 1)) {
          const key = nc + ',' + (r - 1);
          if (!reach.has(key)) { reach.add(key); q.push([nc, r - 1]); }
        }
      }
      // прыжок: до 3 тайлов вверх, до 3 в ширину, промежуточные столбцы не выше
      for (let dr = 1; dr <= 3; dr++) {
        const nr = r - dr;
        if (nr < 1) continue;
        for (let d = 1; d <= 3; d++) {
          for (const s of [-1, 1]) {
            const tc = c + s * d;
            if (tc < 0 || tc >= MW || !standable(tc, nr)) continue;
            let blocked = false;
            const lo = Math.min(c, tc), hi = Math.max(c, tc);
            for (let cc = lo + 1; cc < hi; cc++) {
              if (solidAt(grid, cc, nr, driftOn) || solidAt(grid, cc, nr - 1, driftOn)) { blocked = true; break; }
            }
            if (blocked) continue;
            const key = tc + ',' + nr;
            if (!reach.has(key)) { reach.add(key); q.push([tc, nr]); }
          }
        }
      }
    }
    return reach;
  };

  const entry = [];
  if (spawns.player) entry.push(spawns.player);
  for (let r = 13; r <= 20; r++) { entry.push({ c: 1, r }); entry.push({ c: MW - 2, r }); }
  const reach = bfs(entry);

  const needReach = (list, label) => {
    for (const e of list) {
      if (!standable(e.c, e.r)) { errors.push(`${label} (${e.c},${e.r}) — нет опоры`); continue; }
      if (!reach.has(e.c + ',' + e.r)) errors.push(`${label} (${e.c},${e.r}) — недостижим`);
    }
  };
  needReach(spawns.ball, 'шар C');
  needReach(spawns.flake, 'снежинка K');
  needReach(spawns.penguin, 'пингвин B');
  needReach(spawns.squirrel, 'белочка Q');
  needReach(spawns.giftSpot, 'место подарка s');

  if (spawns.exit) {
    if (!standable(spawns.exit.c, spawns.exit.r)) errors.push(`выход E (${spawns.exit.c},${spawns.exit.r}) — нет опоры`);
    else {
      let near = false;
      for (let dc = -2; dc <= 2 && !near; dc++) {
        for (let dr = -1; dr <= 0; dr++) {
          if (reach.has((spawns.exit.c + dc) + ',' + (spawns.exit.r + dr))) { near = true; break; }
        }
      }
      if (!near) errors.push('выход E недостижим');
    }
  }

  // Критический путь — слева направо: игрок входит в комнату слева (enterRoom
  // в game.js) и должен суметь дойти до правого края, иначе уровень не пройти.
  {
    const leftEntry = [];
    if (spawns.player) leftEntry.push(spawns.player);
    for (let r = 13; r <= 20; r++) leftEntry.push({ c: 1, r });
    const leftReach = bfs(leftEntry);
    let canGoRight = false;
    for (let r = 13; r <= 20; r++) if (leftReach.has((MW - 2) + ',' + r)) { canGoRight = true; break; }
    if (!canGoRight) {
      errors.push(driftOn
        ? 'сугробы запечатывают критический путь: слева направо не пройти'
        : 'слева направо не пройти (тупик в геометрии комнаты)');
    }
  }

  // Зазор между полками: верхняя полка (ряд 8), начинающаяся в одной колонке
  // от края нижней (ряд 12), клинит героя на торце. См. комментарий в genRoom.
  const runsOf = (r) => {
    const out = [];
    let s = -1;
    for (let c = 0; c <= MW; c++) {
      const solid = c < MW && grid[r][c] === '=';
      if (solid && s < 0) s = c;
      if (!solid && s >= 0) { out.push({ c0: s, c1: c - 1 }); s = -1; }
    }
    return out;
  };
  for (const b of runsOf(8)) for (const a of runsOf(12)) {
    if (b.c0 > a.c1 || b.c1 < a.c0) {
      const gap = b.c0 > a.c1 ? b.c0 - a.c1 - 1 : a.c0 - b.c1 - 1;
      if (gap < 2) errors.push(`между полками A (ряд 12, кол.${a.c0}..${a.c1}) и B (ряд 8, кол.${b.c0}..${b.c1}) зазор ${gap} — герой клинит на торце полки`);
    } else {
      errors.push(`полка B (ряд 8, кол.${b.c0}..${b.c1}) нависает над полкой A (ряд 12, кол.${a.c0}..${a.c1})`);
    }
  }

  // Стена-сугроб (ряды 19..20) должна быть перепрыгиваема слева — это
  // направление критического пути. Справа от стены полка допустима:
  // обратно герой уходит пешком, под полкой проходит.
  for (let c = 1; c < MW - 1; c++) {
    if (!(grid[19][c] === '#' && grid[20][c] === '#')) continue;
    const air = (cc) => cc >= 0 && cc < MW && [18, 17, 16].every(r => !solidAt(grid, cc, r, driftOn));
    if (!air(c - 1) || !air(c - 2)) errors.push(`стена (кол.${c}) не перепрыгнуть слева: над кол.${c - 2}..${c - 1} нет воздуха`);
  }

  // боссу и снеговикам — 3 тайла воздуха (летают)
  const airCheck = (e, label) => {
    for (let k = 0; k < 3; k++) {
      if (solidAt(grid, e.c, e.r - k, driftOn)) { errors.push(`${label} (${e.c},${e.r}) — нет воздуха`); return; }
    }
  };
  if (spawns.boss) airCheck(spawns.boss, 'босс O');
  for (const w of spawns.snowman) airCheck(w, 'снеговик W');

  return { ok: errors.length === 0, errors };
}

/* ── сборка уровня и полная проверка ─────────────────────────── */
function buildLevel(li) {
  const lv = LEVELS[li];
  return lv.rooms.map((cfg, ri) => {
    const role = ri === 0 ? 'first' : (ri === lv.rooms.length - 1 ? 'last' : 'mid');
    return genRoom({ ...cfg, seed: (li + 1) * 1000 + ri * 97 + 13 }, role);
  });
}

function validateAllLevels() {
  const report = [];
  LEVELS.forEach((lv, li) => {
    const rooms = buildLevel(li);
    rooms.forEach((room, ri) => {
      const last = ri === rooms.length - 1;
      for (const withDrift of [false, true]) {
        const res = validateRoom(room, { withDrift });
        if (!res.ok) report.push(`У${li + 1} комната ${ri + 1}${withDrift ? ' (с сугробами x)' : ''}: ${res.errors.join('; ')}`);
      }
      if (last && (!room.spawns.boss || !room.spawns.exit)) report.push(`У${li + 1} комната ${ri + 1}: нет босса O или выхода E`);
      if (!last && room.spawns.boss) report.push(`У${li + 1} комната ${ri + 1}: босс только в последней комнате`);
      if (ri === 0 && !room.spawns.player) report.push(`У${li + 1} комната 1: нет точки появления P`);
    });
  });
  return report;
}

/* ── экспорт: браузер + Node ─────────────────────────────────── */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MW, MH, TILE, mulberry32, genRoom, parseRoom, validateRoom, validateAllLevels, buildLevel, BOSSES, LEVELS };
} else {
  window.TQ_LEVELS = { MW, MH, TILE, mulberry32, genRoom, parseRoom, validateRoom, validateAllLevels, buildLevel, BOSSES, LEVELS };
}
})();