/* ═══════════════════════════════════════════════════════════════
   «ДЕД МОРОЗ: НОВОГОДНИЙ ЛАБИРИНТ» — генерация уровней и валидация.
   Файл чистый (без DOM): работает в браузере и в Node для тестов.

   Сетка комнаты: 16 столбцов × 11 строк, тайл 16px (поле 256×176).
   Уровни генерируются детерминированно (сид = номер уровня), поэтому
   каждый запуск даёт одни и те же уровни — их можно протестировать.

   Геометрия (герой 22×38px, прыжок ~60px, бег ~95px/с):
     ряд 0  — потолок (#)
     ряды 1..5 — верхняя зона (полка B на ряде 4, если есть)
     ряд 6  — полка A (=), под ней 3-тайловый проход (ряды 7..9 = 48px)
     ряд 7  — ступенька-односторонка (-) к полке B (пол → 48px → ступенька → 48px)
     ряд 8  — ступеньки-односторонки (-) к полке A (подъём 32px × 2)
     ряд 9  — пол (верх ряда 10)
     ряд 10 — пол (#)
   Колонки 1 и 14 — входные коридоры (переходы между комнатами):
   там нет полок и стен, снизу 3 свободных ряда.

   Символы ASCII-комнаты (для отладки/тестов):
     #  — кирпич (сплошной)      =  — лёд (сплошной)
     -  — односторонняя платформа
     .  — пусто
     P  — появление Деда Мороза   W  — ведьма
     s  — точка сброса мешка      x  — проклятый мешок
     C  — шишка    K — ребёнок    B — зайчик    Q — белочка
     O  — босс     E — выход
   ═══════════════════════════════════════════════════════════════ */
/* Всё обёрнуто в IIFE, чтобы глобальные константы не конфликтовали
   с game.js (оба файла — обычные скрипты в общей глобальной области). */
(function () {
'use strict';

const MW = 16, MH = 11, TILE = 16;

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
/* cfg: { witches, cones, kids, bunnies, squirrels, sacks, cursed,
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
      else if ((c === 0 || c === MW - 1) && r <= 6) row.push('#');  // верх боковых стен
      else row.push('.');                                           // ряды 7..9 открыты: переходы
    }
    grid.push(row);
  }

  /* Полка A на ряде 6: подъём к ней — ступеньками (- на ряде 8).
     Не заходит на входные колонки 1 и 14.
     Правый край — кол. 12: полка, доведённая до кол. 13, не оставляет щели,
     чтобы с неё спрыгнуть в правый коридор (кол. 15 кирпичный на рядах ≤6),
     и комната заканчивается тупиком у стены.
     В последней комнате справа арена босса (колонки 9..13, ряды 3..8) и
     дверь (кол.14) — ниже этого не уходить нельзя, иначе очистка зоны
     изрежет полки и ступеньки до недостижимых огрызков. */
  const SHELF_MAX = role === 'last' ? 8 : 12;
  let shelfA = null, shelfB = null, steps = [];
  if (cfg.shelves >= 1) {
    const w = ri(3, 5);
    /* Ступенька к A (ряд 8) обязана стоять СНАРУЖИ полок: над ступенькой,
       поставленной под полку, остаётся 32px воздуха при росте героя 38px —
       на неё не встать. Без ступеньки полка ряда 6 недостижима вовсе
       (подъём 64px > 60px). Поэтому пару «полка + ступенька» перебираем
       целиком, а не сдвигаем sc клампом (прежний Math.min(...) ставил
       ступеньку под саму полку). */
    const pairs = [];
    for (let c = 2; c <= SHELF_MAX - w + 1; c++)
      for (const s of [c - 2, c + w + 1])
        if (s >= 1 && s + 1 <= SHELF_MAX) pairs.push([c, s]);
    if (pairs.length) {
      const [c0, sc] = pairs[ri(0, pairs.length - 1)];
      for (let c = c0; c < c0 + w; c++) grid[6][c] = '=';
      shelfA = { r: 6, c0, c1: c0 + w - 1 };
      grid[8][sc] = '-'; grid[8][sc + 1] = '-';
      steps.push({ r: 8, c0: sc, c1: sc + 1 });
    }
  }
  /* Свободные столбцы под стену-колонну при данных полке B и её ступеньке.
     Запретная зона полки: её собственные столбцы (на них герою негде встать:
     над стеной 32px воздуха при росте 38px) плюс 2 колонки СПРАВА. Прижавшись
     к стене слева, герой (22px) стоит на столбцах wc-2..wc-1, и для прыжка
     через стену (верх ряда 7 = 128) нужны чистые ряды 4..6 над обоими. Стена
     ближе чем через 2 колонки от края полки оставляет под полкой 10px воздуха —
     оторваться нельзя, коридор запиран. */
  const wallSlots = (b, stepB) => {
    const f = new Set();
    const block = (from, to) => { for (let c = from; c <= to; c++) f.add(c); };
    if (shelfA) block(shelfA.c0, shelfA.c1 + 2);
    if (b) block(b.c0, b.c1 + 2);
    for (const s of steps) block(s.c0, s.c1);
    if (stepB) block(stepB.c0, stepB.c1);
    const out = [];
    for (let c = 3; c <= MW - 4; c++) if (!f.has(c)) out.push(c);
    return out;
  };
  /* Полка B на ряде 4. Между полками обязателен зазор в 2 колонки:
     при зазоре в 1 колонку герой (22px) на краю полки A упирается в торец
     полки B (столбец c0, ряд 4) и не может идти вправо, а подъём обрезан
     потолком — голова упирается в ряд 0 на y=32, запас всего 42px вместо
     60px. На проскакивание вперёд остаётся ~0.17 с (16px хода): подъём
     превращается в тайминговый трюк, а правый край полки B у стены — в тупик.
     Поэтому B ставится не ближе 2 колонок к A и только вместе со ступенькой
     ряда 7 (пол → ступенька 48px → полка 48px); без места под ступеньку
     полка B убирается совсем, чтобы на ней не повисли недостижимые предметы. */
  if (cfg.shelves >= 2 && shelfA) {
    const GAP = 2;
    /* Перебор всех допустимых «полка B + ступенька к ней»: B не ближе GAP+1
       колонок к полке A, а ступенька ряда 7 стоит у её торца (иначе с пола
       на B не запрыгнуть: окно подъёма 48px — всего ~0.28 с, ~27px хода).
       Если пары нет — полку B не ставим совсем. */
    const opts = [];
    for (let width = 4; width >= 2; width--) {
      for (let c = 1; c + width - 1 <= SHELF_MAX; c++) {
        if (c <= shelfA.c1 + GAP && c + width - 1 >= shelfA.c0 - GAP) continue;
        for (const sc of [c - 2, c + width + 1]) {
          if (sc >= 1 && sc + 1 <= SHELF_MAX &&
              [7, 6, 5, 4].every(r => grid[r][sc] === '.' && grid[r][sc + 1] === '.')) {
            opts.push([c, width, sc]);
          }
        }
      }
    }
    if (opts.length) {
      /* Если в комнате предусмотрена ещё и стена — берём то размещение полки B,
         при котором под неё остаётся столбец; иначе комната теряет преграду. */
      let pool = opts.map((_, i) => i);
      if (cfg.walls === 1 && role !== 'last') {
        const fit = pool.filter((i) => {
          const [c, width, sc] = opts[i];
          return wallSlots({ c0: c, c1: c + width - 1 }, { c0: sc, c1: sc + 1 }).length > 0;
        });
        if (fit.length) pool = fit;
      }
      const [c0, bw, scB] = opts[pool[ri(0, pool.length - 1)]];
      for (let c = c0; c < c0 + bw; c++) grid[4][c] = '=';
      shelfB = { r: 4, c0, c1: c0 + bw - 1 };
      grid[7][scB] = '-'; grid[7][scB + 1] = '-';
      steps.push({ r: 7, c0: scB, c1: scB + 1 });
    }
  }

  /* Стена-колонна (лабиринт): ряды 7..9, герой перепрыгивает её
     (подъём 48px ≤ 60px прыжка). Не пересекает полки и ступеньки. */
  if (cfg.walls === 1 && role !== 'last') {
    let cand = wallSlots(shelfB, null);
    if (!cand.length && shelfB) {
      /* Стена нужнее второй полки: иначе комната превращается в пустой
         коридор без единой преграды. Полку B с её ступенькой убираем. */
      for (let c = shelfB.c0; c <= shelfB.c1; c++) grid[4][c] = '.';
      const bi = steps.findIndex((s) => s.r === 7);
      if (bi >= 0) {
        const s = steps[bi];
        grid[7][s.c0] = '.'; grid[7][s.c1] = '.';
        steps.splice(bi, 1);
      }
      shelfB = null;
      cand = wallSlots(null, null);
    }
    if (cand.length) {
      const wc = cand[ri(0, cand.length - 1)];
      for (let r = 7; r <= 9; r++) grid[r][wc] = '#';
    }
  }

  /* В последней комнате зона босса и двери свободна: очищаем правую часть
     ДО размещения сущностей, чтобы они не попадали в неё. */
  let bossPos = null, exitPos = null;
  if (role === 'last') {
    for (let r = 3; r <= 8; r++) for (let c = 9; c <= 13; c++) {
      grid[r][c] = '.';
    }
    bossPos = { c: 11, r: 6 };
    exitPos = { c: 14, r: 9 };
  }

  /* Слоты для сущностей */
  const freeHead2 = (c, r) => {
    const a = grid[r - 1][c], b = grid[r - 2][c];
    return a !== '#' && a !== '=' && b !== '#' && b !== '=';
  };
  const floorSlots = [];
  for (let c = 1; c <= MW - 2; c++) {
    if (grid[9][c] !== '.' || !freeHead2(c, 9)) continue;
    /* Ступенька ряда 8 (или в соседней колонке — герой шириной 22px занимает
       две) не даёт опуститься на пол: приземление на неё происходит раньше,
       и клетки пола под ней становятся недостижимыми. */
    if (grid[8][c] === '-' || grid[8][c - 1] === '-' || grid[8][c + 1] === '-') continue;
    floorSlots.push({ c, r: 9 });
  }
  const shelfASlots = [];
  if (shelfA) for (let c = shelfA.c0; c <= shelfA.c1; c++) {
    // полка A (ряд 6) должна остаться нетронутой очисткой зоны босса
    if (grid[6][c] === '=' && grid[5][c] === '.' && freeHead2(c, 5)) shelfASlots.push({ c, r: 5 });
  }
  const shelfBSlots = [];
  if (shelfB) for (let c = shelfB.c0; c <= shelfB.c1; c++) {
    // полка B (ряд 4) должна остаться нетронутой очисткой зоны босса
    if (grid[4][c] === '=' && grid[3][c] === '.' && freeHead2(c, 3)) shelfBSlots.push({ c, r: 3 });
  }
  const allSlots = [...floorSlots, ...shelfASlots, ...shelfBSlots];
  /* Слоты для ведьм: 3 свободных тайла подряд в воздухе (рост ведьмы ~30px) */
  const airSlots = [];
  for (let r = 3; r <= 8; r++) {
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

  const spawns = { player: null, witch: [], sackSpot: [], cursed: [], cone: [], kid: [], bunny: [], squirrel: [], boss: null, exit: null };
  const used = new Set();
  const occupy = (s) => { if (s) used.add(s.c + ',' + s.r); };
  const isFree = (s) => s && !used.has(s.c + ',' + s.r);

  if (role === 'first') {
    // точка появления: левая часть пола, подальше от ведьм
    let p = null;
    for (const s of floorSlots) { if (s.c <= 5 && isFree(s)) { p = s; break; } }
    if (!p) p = floorSlots.find(isFree) || null;
    spawns.player = p; occupy(p);
  }

  for (let i = 0; i < cfg.witches; i++) {
    const a = airSlots.filter(isFree);
    const s = rndPick(a); if (s) { spawns.witch.push(s); occupy(s); }
  }
  /* Проклятые мешки размещаются ПЕРВЫМИ из напольных предметов: разрешённых
     колонок у них мало (см. фильтры), и после шишек/детей/зайчиков они
     вымирали — в 24 комнатах оставался один мешок вместо тринадцати.
     Только пол, подальше от точки появления и от входных колонок.
     НЕ под полкой A (ряд 6) и НЕ в 2 колонках справа от её правого края:
     герой (22px) прижат к мешку нависает головой на 2 колонки влево; если под
     край полки A попадает его голова, прыжок обрывается на 10px (мешок 16px) —
     перепрыгнуть нельзя и путь запирается. Под полкой B (ряд 4, 42px воздуха) —
     перепрыгимо: герой запрыгивает на мешок и идёт дальше. */
  for (let i = 0; i < cfg.cursed; i++) {
    let s = floorSlots.filter(isFree).filter(t => t.c >= 3 && t.c <= 12);
    if (shelfA) s = s.filter(t => t.c < shelfA.c0 || t.c > shelfA.c1 + 2);
    if (spawns.player) s = s.filter(t => Math.abs(t.c - spawns.player.c) > 2);
    const t = take(s);
    if (t) { spawns.cursed.push(t); occupy(t); }
  }
  for (let i = 0; i < cfg.cones; i++) {
    const pool = allSlots.filter(isFree);
    // половина шишек — на полках
    const high = pool.filter(s => s.r !== 9);
    const s = (high.length && rnd() < 0.45) ? take(high) : take(pool);
    if (s) { spawns.cone.push(s); occupy(s); }
  }
  for (let i = 0; i < cfg.kids; i++) {
    const s = floorSlots.filter(isFree); const t = take(s);
    if (t) { spawns.kid.push(t); occupy(t); }
  }
  for (let i = 0; i < cfg.bunnies; i++) {
    const s = floorSlots.filter(isFree); const t = take(s);
    if (t) { spawns.bunny.push(t); occupy(t); }
  }
  for (let i = 0; i < cfg.squirrels; i++) {
    const pool = allSlots.filter(isFree);
    const high = pool.filter(s => s.r !== 9);
    const s = (high.length && rnd() < 0.5) ? take(high) : take(pool);
    if (s) { spawns.squirrel.push(s); occupy(s); }
  }
  for (let i = 0; i < cfg.sacks; i++) {
    // места мешков — не на входных колонках (1, 2, 13, 14), чтобы не запирать переходы
    const s = floorSlots.filter(isFree).filter(t => t.c >= 3 && t.c <= 12);
    const t = take(s);
    if (t) { spawns.sackSpot.push(t); occupy(t); }
  }

  if (role === 'last') {
    spawns.boss = bossPos;
    spawns.exit = exitPos;
  }

  return { grid, spawns };
}

/* ── боссы: отдельные анимированные SVG-файлы ────────────────── */
const BOSSES = [
  { name: 'МЕТЕЛИЦА',         file: 'assets/bosses/boss1.svg', taunt: 'Замету я все твои шишки!' },
  { name: 'ЛЕДЯНОЙ КОРОЛЬ',   file: 'assets/bosses/boss2.svg', taunt: 'Мой лёд вечен, а ты — нет!' },
  { name: 'БАБА-ЯГА-ТУРБО',   file: 'assets/bosses/boss3.svg', taunt: 'В ступе я быстрее тебя!' },
  { name: 'КИКИМОРА',         file: 'assets/bosses/boss4.svg', taunt: 'Булю-булю, Мороз-дурачок!' },
  { name: 'БУРАН-9000',       file: 'assets/bosses/boss5.svg', taunt: 'Тррр! Заметаю твои подарки!' },
  { name: 'СНЕЖНАЯ КОРОЛЕВА', file: 'assets/bosses/boss6.svg', taunt: 'Красивее меня не сыщешь!' },
  { name: 'МОРОЗ-ВОЕВОДА',    file: 'assets/bosses/boss7.svg', taunt: 'Секира мороза не остынет!' },
  { name: 'ВЛАДЫКА МЕТЕЛИ',   file: 'assets/bosses/boss8.svg', taunt: 'Новый год станет вечной ночью!' },
];

/* ── конфигурация уровней ────────────────────────────────────── */
const LEVELS = [
  { name: 'ЗАСТАВА МЕТЕЛИ',    boss: 0, rooms: [
    { witches: 1, cones: 4, kids: 1, bunnies: 1, squirrels: 1, sacks: 1, cursed: 0, shelves: 1, walls: 0 },
    { witches: 1, cones: 4, kids: 1, bunnies: 1, squirrels: 1, sacks: 1, cursed: 1, shelves: 1, walls: 1 },
    { witches: 1, cones: 3, kids: 1, bunnies: 1, squirrels: 1, sacks: 1, cursed: 1, shelves: 1, walls: 0 },
  ]},
  { name: 'СНЕЖНЫЕ ЛОВУШКИ',   boss: 1, rooms: [
    { witches: 1, cones: 5, kids: 2, bunnies: 1, squirrels: 1, sacks: 2, cursed: 1, shelves: 1, walls: 0 },
    { witches: 2, cones: 5, kids: 2, bunnies: 1, squirrels: 2, sacks: 2, cursed: 1, shelves: 2, walls: 1 },
    { witches: 2, cones: 4, kids: 2, bunnies: 1, squirrels: 1, sacks: 2, cursed: 1, shelves: 2, walls: 0 },
  ]},
  { name: 'МЕШКИ КОЛДУНЬИ',    boss: 2, rooms: [
    { witches: 2, cones: 5, kids: 2, bunnies: 1, squirrels: 1, sacks: 2, cursed: 2, shelves: 1, walls: 0 },
    { witches: 2, cones: 5, kids: 2, bunnies: 1, squirrels: 2, sacks: 2, cursed: 2, shelves: 2, walls: 1 },
    { witches: 2, cones: 4, kids: 2, bunnies: 1, squirrels: 1, sacks: 2, cursed: 2, shelves: 2, walls: 0 },
  ]},
  { name: 'ЛЕДЯНОЙ ПЕРЕПОЛОХ', boss: 3, rooms: [
    { witches: 2, cones: 6, kids: 2, bunnies: 1, squirrels: 2, sacks: 2, cursed: 2, shelves: 2, walls: 0 },
    { witches: 3, cones: 6, kids: 2, bunnies: 2, squirrels: 2, sacks: 3, cursed: 2, shelves: 2, walls: 1 },
    { witches: 3, cones: 5, kids: 2, bunnies: 1, squirrels: 1, sacks: 3, cursed: 2, shelves: 2, walls: 0 },
  ]},
  { name: 'БАЛ МЕТЕЛИЦ',       boss: 4, rooms: [
    { witches: 3, cones: 6, kids: 2, bunnies: 1, squirrels: 2, sacks: 3, cursed: 2, shelves: 2, walls: 0 },
    { witches: 3, cones: 6, kids: 3, bunnies: 2, squirrels: 2, sacks: 3, cursed: 3, shelves: 2, walls: 1 },
    { witches: 3, cones: 5, kids: 3, bunnies: 1, squirrels: 1, sacks: 3, cursed: 3, shelves: 2, walls: 0 },
  ]},
  { name: 'КРУГОВОРОТ ВЬЮГ',   boss: 5, rooms: [
    { witches: 3, cones: 7, kids: 3, bunnies: 1, squirrels: 2, sacks: 3, cursed: 3, shelves: 2, walls: 0 },
    { witches: 4, cones: 7, kids: 3, bunnies: 2, squirrels: 2, sacks: 3, cursed: 3, shelves: 2, walls: 1 },
    { witches: 4, cones: 6, kids: 3, bunnies: 1, squirrels: 1, sacks: 3, cursed: 3, shelves: 2, walls: 0 },
  ]},
  { name: 'ЦЕПИ КИКИМОРЫ',     boss: 6, rooms: [
    { witches: 4, cones: 7, kids: 3, bunnies: 1, squirrels: 2, sacks: 3, cursed: 3, shelves: 2, walls: 1 },
    { witches: 4, cones: 7, kids: 3, bunnies: 2, squirrels: 2, sacks: 4, cursed: 3, shelves: 2, walls: 1 },
    { witches: 4, cones: 6, kids: 3, bunnies: 1, squirrels: 1, sacks: 4, cursed: 3, shelves: 2, walls: 0 },
  ]},
  { name: 'ПОСЛЕДНЯЯ ВЬЮГА',   boss: 7, rooms: [
    { witches: 4, cones: 8, kids: 3, bunnies: 2, squirrels: 2, sacks: 4, cursed: 3, shelves: 2, walls: 1 },
    { witches: 5, cones: 8, kids: 3, bunnies: 2, squirrels: 2, sacks: 4, cursed: 4, shelves: 2, walls: 1 },
    { witches: 5, cones: 7, kids: 3, bunnies: 1, squirrels: 1, sacks: 4, cursed: 4, shelves: 2, walls: 0 },
  ]},
];

/* ── парсер ASCII-комнаты (для отладки/тестов) ───────────────── */
function parseRoom(rows) {
  if (!rows || rows.length !== MH) throw new Error('комната должна быть ' + MH + ' строк');
  const grid = [];
  const spawns = { player: null, witch: [], sackSpot: [], cursed: [], cone: [], kid: [], bunny: [], squirrel: [], boss: null, exit: null };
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
        case 'W': spawns.witch.push({ c, r }); break;
        case 's': spawns.sackSpot.push({ c, r }); break;
        case 'x': spawns.cursed.push({ c, r }); break;
        case 'C': spawns.cone.push({ c, r }); break;
        case 'K': spawns.kid.push({ c, r }); break;
        case 'B': spawns.bunny.push({ c, r }); break;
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
/* Дед Мороз: w=22, h=38. Прыжок: подъём ≤ 3 тайлов (48px при взлёте ~60px),
   в ширину ≤ 4 тайлов. Проверяем:
   1) сущности стоят на опоре, над головой 2 свободных тайла (рост 38px);
   2) выход, шишки, дети, зайчики, белочки, места мешков достижимы
      из входов (точка появления + боковые коридоры рядов 7..9);
   3) проклятые мешки (x) НЕ запечатывают критический путь — повторная
      проверка с ними как со сплошными тайлами;
   4) боссу и ведьмам — 3 тайла воздуха; последняя комната содержит O и E. */

function solidAt(grid, c, r, cursedOn) {
  if (c < 0 || c >= MW || r < 0 || r >= MH) return true;
  const ch = grid[r][c];
  if (ch === '#' || ch === '=') return true;
  if (ch === 'x') return !!cursedOn;
  return false; // '.' и '-' не сплошные ('-' — односторонняя опора, снизу проходит)
}

function validateRoom(room, opts = {}) {
  const { spawns } = room;
  const cursedOn = !!opts.withCursed;
  const errors = [];

  // Спавны «x» в сетке не остаются (parseRoom/genRoom заменяют их на '.'),
  // поэтому при проверке «с проклятыми мешками» возвращаем их в сетку
  // как сплошные тайлы — иначе solidAt никогда их не видит и проверка
  // «мешки не запечатывают путь» пуста (баг: Level 1 комната 3 была
  // непроходима, а тесты говорили «все валидны»).
  let grid = room.grid;
  if (cursedOn && spawns.cursed.length) {
    grid = room.grid.map(r => r.slice());
    for (const s of spawns.cursed) {
      if (grid[s.r] && grid[s.r][s.c] === '.') grid[s.r][s.c] = 'x';
    }
  }

  // опора: ячейка (c,r) свободна, (c,r+1) — сплошная или '-', над головой 2 тайла
  const standable = (c, r) => {
    if (r < 1 || r + 1 >= MH) return false;
    if (solidAt(grid, c, r, cursedOn)) return false;          // в самой ячейке не должно быть стены/мешка
    const below = grid[r + 1][c];
    const support = below === '#' || below === '=' || below === '-' || (cursedOn && below === 'x');
    if (!support) return false;
    for (let k = 1; k <= 2; k++) if (solidAt(grid, c, r - k, cursedOn)) return false;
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
          if (solidAt(grid, nc, nr, cursedOn) && nr > r) break; // стенка ниже уровня — не пройти
        }
        // ступенька на 1 тайл вверх
        if (r - 1 >= 1 && standable(nc, r - 1)) {
          const key = nc + ',' + (r - 1);
          if (!reach.has(key)) { reach.add(key); q.push([nc, r - 1]); }
        }
      }
      // прыжок: до 3 тайлов вверх, до 4 в ширину, промежуточные столбцы не выше
      for (let dr = 1; dr <= 3; dr++) {
        const nr = r - dr;
        if (nr < 1) continue;
        for (let d = 1; d <= 4; d++) {
          for (const s of [-1, 1]) {
            const tc = c + s * d;
            if (tc < 0 || tc >= MW || !standable(tc, nr)) continue;
            let blocked = false;
            const lo = Math.min(c, tc), hi = Math.max(c, tc);
            for (let cc = lo + 1; cc < hi; cc++) {
              if (solidAt(grid, cc, nr, cursedOn) || solidAt(grid, cc, nr - 1, cursedOn)) { blocked = true; break; }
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
  for (let r = 7; r <= 9; r++) { entry.push({ c: 1, r }); entry.push({ c: MW - 2, r }); }
  const reach = bfs(entry);

  const needReach = (list, label) => {
    for (const e of list) {
      if (!standable(e.c, e.r)) { errors.push(`${label} (${e.c},${e.r}) — нет опоры`); continue; }
      if (!reach.has(e.c + ',' + e.r)) errors.push(`${label} (${e.c},${e.r}) — недостижим`);
    }
  };
  needReach(spawns.cone, 'шишка C');
  needReach(spawns.kid, 'ребёнок K');
  needReach(spawns.bunny, 'зайчик B');
  needReach(spawns.squirrel, 'белочка Q');
  needReach(spawns.sackSpot, 'место мешка s');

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
  // Двусторонний BFS выше это маскирует: правый вход «обходит» участок,
  // запечатанный проклятым мешком (например, мешок под полкой — перепрыгнуть
  // его нельзя: под полкой всего 10px воздуха, нужно 16px). Тот же обход
  // маскирует и тупики самой геометрии, поэтому путь проверяется всегда.
  {
    const leftEntry = [];
    if (spawns.player) leftEntry.push(spawns.player);
    for (let r = 7; r <= 9; r++) leftEntry.push({ c: 1, r });
    const leftReach = bfs(leftEntry);
    let canGoRight = false;
    for (let r = 7; r <= 9; r++) if (leftReach.has((MW - 2) + ',' + r)) { canGoRight = true; break; }
    if (!canGoRight) {
      errors.push(cursedOn
        ? 'проклятые мешки запечатывают критический путь: слева направо не пройти'
        : 'слева направо не пройти (тупик в геометрии комнаты)');
    }
  }

  // Зазор между полками: верхняя полка (ряд 4), начинающаяся в одной колонке
  // от края нижней (ряд 6), намертво клинит героя на её торце — идти вправо
  // нельзя, а подъём обрезан потолком. См. комментарий в genRoom.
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
  for (const b of runsOf(4)) for (const a of runsOf(6)) {
    if (b.c0 > a.c1 || b.c1 < a.c0) {
      const gap = b.c0 > a.c1 ? b.c0 - a.c1 - 1 : a.c0 - b.c1 - 1;
      if (gap < 2) errors.push(`между полками A (ряд 6, кол.${a.c0}..${a.c1}) и B (ряд 4, кол.${b.c0}..${b.c1}) зазор ${gap} — герой клинит на торце полки`);
    } else {
      errors.push(`полка B (ряд 4, кол.${b.c0}..${b.c1}) нависает над полкой A (ряд 6, кол.${a.c0}..${a.c1})`);
    }
  }

  // Стена-колонна (ряды 7..9) должна быть перепрыгиваема слева — это
  // направление критического пути: прижавшись к ней, герой стоит на двух
  // столбцах рядом, и им нужны чистые ряды 4..6 (48px воздуха). Справа от
  // стены полка допустима: обратно герой уходит пешком, под полкой проходит.
  for (let c = 1; c < MW - 1; c++) {
    if (!(grid[7][c] === '#' && grid[8][c] === '#' && grid[9][c] === '#')) continue;
    const air = (cc) => cc >= 0 && cc < MW && [6, 5, 4].every(r => !solidAt(grid, cc, r, cursedOn));
    if (!air(c - 1) || !air(c - 2)) errors.push(`стена (кол.${c}) не перепрыгнуть слева: над кол.${c - 2}..${c - 1} нет 48px воздуха`);
  }

  // боссу и ведьмам — 3 тайла воздуха (летают)
  const airCheck = (e, label) => {
    for (let k = 0; k < 3; k++) {
      if (solidAt(grid, e.c, e.r - k, cursedOn)) { errors.push(`${label} (${e.c},${e.r}) — нет воздуха`); return; }
    }
  };
  if (spawns.boss) airCheck(spawns.boss, 'босс O');
  for (const w of spawns.witch) airCheck(w, 'ведьма W');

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
      for (const withCursed of [false, true]) {
        const res = validateRoom(room, { withCursed });
        if (!res.ok) report.push(`У${li + 1} комната ${ri + 1}${withCursed ? ' (с мешками x)' : ''}: ${res.errors.join('; ')}`);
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
  window.MQ_LEVELS = { MW, MH, TILE, mulberry32, genRoom, parseRoom, validateRoom, validateAllLevels, buildLevel, BOSSES, LEVELS };
}
})();