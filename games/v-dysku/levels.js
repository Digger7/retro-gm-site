/* ═══════════════════════════════════════════════════════════════
    «Баскетбол Деда Мороза» — соперники Деда Мороза и геометрия площадки.

    Чистые данные: шесть соперников с характерами (кто-то возит на
    скорости, кто-то таскает мяч из рук, кто-то стоит щитом), их
    реплики, темы площадок и правила матчей. Никакого DOM — файл
    можно требовать из Node (tests/v-dysku/levels.test.mjs).
    ═══════════════════════════════════════════════════════════════ */
(function (root, factory) {
  const mod = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  if (root) root.VD_LEVELS = mod;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  /* Логический экран и площадка. Кольцо — сверху по центру; всё поле
     (половина площадки) видно целиком, камера не бегает. */
  const GEO = {
    W: 320, H: 240, HUD: 30,
    hoopX: 160, hoopY: 56,          // щит/кольцо
    rimX: 160, rimY: 66, rimRx: 11, rimRy: 4.5,
    x0: 30, x1: 290, y0: 58, y1: 232,
    d3r: 104,                        // радиус дуги «троёчек» от кольца
    depthK: 0.72,                    // y-дистанция «весит» меньше длины
  };

  /* Бросковая математика (общая для игрока и ИИ, меняется только мастерство). */
  const SHOT = {
    T0: 0.55, TSPAN: 0.0075,         // время полёта = T0 + dist*TSPAN
    LIFT0: 26, LIFTSPAN: 0.2,        // высота дуги
    IDEAL0: 0.24, IDEALSPAN: 0.0046, // идеальная сила = IDEAL0 + dist*IDEALSPAN
    IDEAL_CAP: 0.95,
    TOL: 0.2,                        // ширина «сладкой» зоны шкалы
    TOL_HOT: 0.34,                   // в «Жаре» зона шире
    CONTEST_R: 30,                   // ближе — соперник мешает броску
    STEAL_R: 17,                     // дистанция перехвата
    BLOCK_R: 22,                     // дистанция блока (мяч ещё в руке/на взлёте)
    PULL_R: 26,                      // мяч на подборе «притягивается»
    GRAB_R: 13,                      // подбор/подбор катящегося мяча
  };

  /* Соперники. Поля:
     spd — скорость, acc — база попадания, range — любимая дистанция броска,
     three — охота стрелять из-за дуги, drive — любовь к проходам под кольцо,
     steal — агрессия в перехватах, fake — финты, reb — цепкость на подборе,
     scale — рост спрайта (большой — мешает больше), clock — секунды на атаку,
     target — сколько очков нужно до победы, track — музыка главы. */
  const OPPONENTS = [
    {
      id: 'snezhok', name: 'СНЕГОВИК-НЕУМЁХА', short: 'СНЕГ',
      kind: 'snowman', palette: { main: '#eef4ff', trim: '#ff7b54', hat: '#d8383b', eye: '#141c3c' },
      target: 5, clock: 18, track: 'game1',
      stats: { spd: 46, acc: 0.42, range: 52, three: 0.06, drive: 0.15, steal: 0.05, fake: 0.05, reb: 0.25, scale: 1.02 },
      taunt: 'Я лепился три часа и уже таю от волнения!',
      about: 'Медленный, мажет издали, почти не ворует мяч. Учись заряжать бросок в зелёной зоне.',
      theme: { sky: ['#070b26', '#101a4a'], aurora: ['#0e5a52', '#1d8a6a'], light: '#b9d7ff', floor: '#232c52', floor2: '#1b2244', fence: '#33406e', crowd: '#111a3c' },
      sfxPitch: 1.5,
    },
    {
      id: 'zayac', name: 'ЗАЙЧИШКА-ХВАСТУН', short: 'ЗАЯЦ',
      kind: 'hare', palette: { main: '#cdd6e8', trim: '#ffd94a', hat: '#7c4dff', eye: '#ff3b6b' },
      target: 7, clock: 17, track: 'game1',
      stats: { spd: 108, acc: 0.5, range: 40, three: 0.12, drive: 0.45, steal: 0.12, fake: 0.4, reb: 0.2, scale: 0.72 },
      taunt: 'Быстрее меня в лесе никого — и в дыску я быстрее!',
      about: 'Ноги вихрь: обгоняет и лезет под кольцо, финтит. Встречай его на пути — мелкому тяжело лететь через деда.',
      theme: { sky: ['#0a0a24', '#182052'], aurora: ['#274ab0', '#2aa6a0'], light: '#cfe2ff', floor: '#28305c', floor2: '#202648', fence: '#3d4c86', crowd: '#141d44' },
      sfxPitch: 1.9,
    },
    {
      id: 'volk', name: 'ВОЛК-ПЕРЕХВАТЧИК', short: 'ВОЛК',
      kind: 'wolf', palette: { main: '#6f7890', trim: '#ff4444', hat: '#2b3350', eye: '#ffd24a' },
      target: 9, clock: 16, track: 'game2',
      stats: { spd: 92, acc: 0.56, range: 62, three: 0.3, drive: 0.2, steal: 0.55, fake: 0.25, reb: 0.35, scale: 0.92 },
      taunt: 'Лапы цепкие, дедушка. Не выпускай мяч из виду...',
      about: 'Ворует мяч у любого, кто подпустит близко. Держи дистанцию и уходи финтом (F).',
      theme: { sky: ['#05081e', '#121a44'], aurora: ['#4a2a8c', '#2a6ab0'], light: '#c9c2ff', floor: '#241f4c', floor2: '#1c1940', fence: '#41366e', crowd: '#161234' },
      sfxPitch: 1.0,
    },
    {
      id: 'leshii', name: 'ЛЕШИЙ-СНАЙПЕР', short: 'ЛЕШ',
      kind: 'leshy', palette: { main: '#4d5a3a', trim: '#ffb44a', hat: '#7a5a2a', eye: '#b6ff5c' },
      target: 11, clock: 15, track: 'game2',
      stats: { spd: 66, acc: 0.75, range: 108, three: 0.9, drive: 0.08, steal: 0.18, fake: 0.5, reb: 0.3, scale: 1.1 },
      taunt: 'Трехочки сею, как лес — семена. Медленно, но всюду.',
      about: 'Заседает за дугой и долбит трёхи. Не дай ему прицелиться: выбегай и мешай, он неповоротлив.',
      theme: { sky: ['#060a18', '#123122'], aurora: ['#1d7a4a', '#2fb0a0'], light: '#c8ffd9', floor: '#22314a', floor2: '#1a2740', fence: '#31504a', crowd: '#10241e' },
      sfxPitch: 0.85,
    },
    {
      id: 'medved', name: 'МЕДВЕДЬ-ЩИТ', short: 'МЕД',
      kind: 'bear', palette: { main: '#8a5a34', trim: '#7ecbff', hat: '#3a5aa0', eye: '#ffe6a0' },
      target: 13, clock: 15, track: 'game3',
      stats: { spd: 56, acc: 0.7, range: 44, three: 0.05, drive: 0.7, steal: 0.5, fake: 0.1, reb: 1.0, scale: 1.45 },
      taunt: 'Под кольцом я стою насмерть. Лес помнит.',
      about: 'Гора под кольцом: блокирует и выгрызает подборы. Бей из-за дуги и выманивай в сторону.',
      theme: { sky: ['#0a0616', '#1e1440'], aurora: ['#7a3a9a', '#3a5ac0'], light: '#e2cfff', floor: '#33244a', floor2: '#281c3c', fence: '#54386e', crowd: '#1d1034' },
      sfxPitch: 0.65,
    },
    {
      id: 'santa', name: 'САНТА-КЛАУС', short: 'САНТ',
      kind: 'santa', palette: { main: '#e02d3c', trim: '#ffffff', hat: '#b01828', eye: '#9adfff' },
      target: 15, clock: 14, track: 'boss',
      stats: { spd: 104, acc: 0.8, range: 78, three: 0.55, drive: 0.45, steal: 0.45, fake: 0.45, reb: 0.75, scale: 1.15 },
      taunt: 'Ho ho ho, Ded! This court is mine. Ho ho... lose!',
      about: 'Финал: умеет всё понемногу и не прощает ошибок. Держи «Жар» и бей серии в дыску.',
      theme: { sky: ['#100418', '#3a0a28'], aurora: ['#c02a5a', '#7a3ad0'], light: '#ffd6e8', floor: '#3c1a3c', floor2: '#2c1230', fence: '#6e2a50', crowd: '#2a0a24' },
      sfxPitch: 1.2,
    },
  ];

  /* ── валидация для автотестов ─────────────────────────────── */
  /* «угроза» — свёрнутый уровень силы соперника; обязана расти от главы
     к главе. Отдельные статы при этом могут и падать (лесной снайпер
     метче медведя, но медведь — щит и вор). */
  function threat(o) {
    return o.stats.acc * 3 + o.stats.spd / 60 + o.stats.three + o.stats.steal * 2 +
      o.stats.reb + o.stats.scale;
  }

  function validateOpponents() {
    const out = [];
    if (OPPONENTS.length < 4) out.push('слишком мало соперников');
    let prevTarget = 0;
    const kinds = new Set();
    for (let i = 0; i < OPPONENTS.length; i++) {
      const o = OPPONENTS[i];
      const tag = `#${i} ${o.id}`;
      for (const f of ['id', 'name', 'short', 'kind', 'taunt', 'about', 'track', 'target', 'clock'])
        if (o[f] === undefined || o[f] === null || o[f] === '') out.push(`${tag}: пусто ${f}`);
      if (!/^[a-z0-9-]+$/.test(o.id || '')) out.push(`${tag}: id не slug`);
      if (kinds.has(o.kind)) out.push(`${tag}: kind ${o.kind} повторяется`);
      kinds.add(o.kind);
      if (o.target <= prevTarget) out.push(`${tag}: цель ${o.target} не растёт`);
      prevTarget = o.target;
      if (o.clock > 18 || o.clock < 12) out.push(`${tag}: clock ${o.clock} вне 12..18`);
      for (const s of ['spd', 'acc', 'range', 'three', 'drive', 'steal', 'fake', 'reb', 'scale']) {
        if (typeof o.stats[s] !== 'number' || !isFinite(o.stats[s])) out.push(`${tag}: stat ${s} не число`);
      }
      if (o.stats.acc < 0 || o.stats.acc > 1 || o.stats.three < 0 || o.stats.three > 1 ||
          o.stats.drive < 0 || o.stats.drive > 1 || o.stats.steal < 0 || o.stats.steal > 1 ||
          o.stats.fake < 0 || o.stats.fake > 1 || o.stats.reb < 0 || o.stats.reb > 1)
        out.push(`${tag}: вероятность вне 0..1`);
      if (o.stats.spd < 40 || o.stats.spd > 130) out.push(`${tag}: spd ${o.stats.spd} вне 40..130`);
      if (o.stats.scale < 0.6 || o.stats.scale > 1.6) out.push(`${tag}: scale ${o.stats.scale} вне 0.6..1.6`);
      for (const c of ['sky', 'aurora', 'light', 'floor', 'floor2', 'fence', 'crowd'])
        if (!o.theme[c]) out.push(`${tag}: тема без ${c}`);
      if (typeof o.sfxPitch !== 'number' || o.sfxPitch < 0.5 || o.sfxPitch > 2.2)
        out.push(`${tag}: sfxPitch ${o.sfxPitch} вне 0.5..2.2`);
    }
    for (let i = 1; i < OPPONENTS.length; i++)
      if (threat(OPPONENTS[i]) <= threat(OPPONENTS[i - 1]) * 1.02)
        out.push(`#${i}: угроза не выше, чем у #${i - 1} (${threat(OPPONENTS[i]).toFixed(2)} vs ${threat(OPPONENTS[i - 1]).toFixed(2)})`);
    return out;
  }

  /* Дуга «троёчек»: множество точек с hoopDist == d3r (проекция глубины).
     По центру она выгибается вниз, к боковым — поднимается к кольцу. */
  function arcPoints(n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = -1 + (2 * i) / n;
      const dx = t * GEO.d3r;
      const dy = Math.sqrt(Math.max(0, GEO.d3r * GEO.d3r - dx * dx)) / GEO.depthK;
      pts.push({ x: GEO.hoopX + dx, y: GEO.rimY + dy });
    }
    return pts;
  }

  function hoopDist(x, y) {
    const dx = x - GEO.rimX, dy = (y - GEO.rimY) * GEO.depthK;
    return Math.hypot(dx, dy);
  }

  const OPP = {
    GEO, SHOT, OPPONENTS, validateOpponents, hoopDist, arcPoints, threat,
    byId: (id) => OPPONENTS.find((o) => o.id === id) || null,
  };
  return OPP;
});
