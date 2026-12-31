/* ═══════════════════════════════════════════════════════════════
    «СНЕЖКИ! БИТВА ЗА ПОДАРКИ» — пиксельная графика, рисуется
    прямоугольниками прямо в канвас (без изображений и шрифтов).

    Всё рисуется в логических координатах 1 ед. = 1 пиксель:
    Дед Мороз 14×18, волк 20×14, тролль 20×22, ёлка-сборщик 24×34.
    Каждая глава красит рельеф своей темой: сугробы, ёлки, лёд,
    кристаллы, скалы, прилавки, пихты в буране, ледяные иглы.
    ═══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

let cx = null;

/* ── примитивы ───────────────────────────────────────────────── */
function R(x, y, w, h, c) { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), w, h); }
function dot(x, y, c) { R(x, y, 1, 1, c); }
function hash(c, r) {
  let h = (c * 374761393 + r * 668265263) | 0;
  h = (h ^ (h >> 13)) * 1274126177 | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
/* две ноги/два уха: симметрия с учётом направления взгляда */
function flip(face, x, w) { return face < 0 ? x - w : x; }

/* ── ДЕД МОРОЗ ───────────────────────────────────────────────
   face: 0 — к зрителю, 1 — вправо, 2 — от зрителя, 3 — влево
   anim — фаза шага; throwT — рука замахнулась (0..1); carry — подарки в мешке */
function moroz(x, y, face, anim, o) {
  o = o || {};
  const hurt = o.hurt > 0 && (Math.floor(o.hurt * 14) % 2 === 0);
  const coat = hurt ? '#ffffff' : '#d02c3c';
  const coatD = hurt ? '#dcdcdc' : '#9c1f2e';
  const fur = '#f2f6ff', furD = '#b9c8e8';
  const step = (Math.floor(anim * 6) % 2) ? 1 : 0;
  const side = (face === 1 || face === 3);
  const back = (face === 2);

  /* тень */
  cx.fillStyle = 'rgba(0,0,0,.28)'; cx.beginPath();
  cx.ellipse(Math.round(x), Math.round(y + 1), 8, 3, 0, 0, 6.283); cx.fill();

  /* валенки */
  R(x - 5, y - 3 + step, 4, 3, '#3c2a20');
  R(x + 1, y - 3 + (1 - step), 4, 3, '#3c2a20');
  R(x - 5, y - 1 + step, 4, 1, furD);
  R(x + 1, y - 1 + (1 - step), 4, 1, furD);

  /* шуба */
  R(x - 6, y - 13, 12, 10, coat);
  R(x - 6, y - 13, 12, 1, coatD);
  R(x - 6, y - 5, 12, 2, fur);                      // подол
  if (!back) R(x - 1, y - 12, 2, 8, fur);           // застёжка
  R(x - 6, y - 13, 1, 10, coatD); R(x + 5, y - 13, 1, 10, coatD);

  /* пояс */
  if (!back) R(x - 6, y - 9, 12, 1, '#2a4fa0');

  /* руки: правая держит посох/снежок, левая качается на ходу */
  const sw = side ? 0 : step;
  R(x - 7, y - 12 + sw, 2, 5, coat);
  R(x - 7, y - 8 + sw, 2, 2, '#2a4fa0');
  const th = o.throwT > 0 ? -2 : 0;
  if (side) {
    const d = face === 1 ? 1 : -1;
    R(x + 5 * d, y - 12 + th, 2, 5, coat);
    R(x + 7 * d, y - 12 + th, 2, 2, '#2a4fa0');
    if (o.ball) R(x + 8 * d, y - 13 + th, 3, 3, '#eaf4ff');
  } else {
    R(x + 5, y - 12 + th - step, 2, 5, coat);
    R(x + 5, y - 9 + th - step, 2, 2, '#2a4fa0');
    if (o.ball) R(x + 5, y - 14 + th, 3, 3, '#eaf4ff');
  }

  /* голова */
  R(x - 4, y - 18, 8, 5, '#f0c8a0');
  if (!back) {
    /* борода */
    R(x - 4, y - 14, 8, 4, fur);
    R(x - 3, y - 10, 6, 2, fur);
    R(x - 4, y - 14, 8, 1, furD);
    if (!side) { dot(x - 2, y - 16, '#1a1a2c'); dot(x + 1, y - 16, '#1a1a2c'); }
    else { dot(x + (face === 1 ? 1 : -2), y - 16, '#1a1a2c'); }
  } else {
    R(x - 4, y - 15, 8, 5, fur);
  }
  /* шапка */
  R(x - 5, y - 21, 10, 3, coat);
  R(x - 5, y - 19, 10, 2, fur);
  R(x - 3, y - 23, 6, 2, coat);
  dot(x, y - 24, fur);

  /* мешок за спиной — с подарками он толще */
  const n = o.carry || 0;
  const bx = back ? x - 1 : x + 4;
  if (n > 0 || o.sackAlways) {
    const bulge = Math.min(4, Math.ceil(n / 3));
    R(bx - 3, y - 15, 6 + bulge, 8, '#2f57a8');
    R(bx - 3, y - 15, 6 + bulge, 2, '#4a7bd0');
    R(bx, y - 17, 2, 3, '#c8a04b');
    for (let i = 0; i < Math.min(3, Math.ceil(n / 2)); i++) {
      dot(bx - 1 + i * 3, y - 12, i % 2 ? '#ffd98a' : '#ff8ca0');
    }
  }
  /* ореол заряженной метели */
  if (o.charge >= 100) {
    cx.globalAlpha = 0.5 + 0.3 * Math.sin((o.t || 0) * 9);
    R(x - 8, y - 22, 16, 1, '#9fe8ff'); R(x - 8, y + 1, 16, 1, '#9fe8ff');
    R(x - 8, y - 22, 1, 24, '#9fe8ff'); R(x + 7, y - 22, 1, 24, '#9fe8ff');
    cx.globalAlpha = 1;
  }
}

/* ── СНЕГУРОЧКА ────────────────────────────────────────────── */
function snegurochka(x, y, face, anim, t) {
  const step = (Math.floor(anim * 7) % 2) ? 1 : 0;
  cx.fillStyle = 'rgba(120,230,255,.25)'; cx.beginPath();
  cx.ellipse(Math.round(x), Math.round(y + 1), 8, 3, 0, 0, 6.283); cx.fill();

  R(x - 4, y - 3 + step, 3, 3, '#2f7fb8');
  R(x + 1, y - 3 + (1 - step), 3, 3, '#2f7fb8');
  /* шубка */
  R(x - 5, y - 13, 10, 10, '#3fd0e8');
  R(x - 5, y - 13, 10, 1, '#7ff0ff');
  R(x - 5, y - 5, 10, 2, '#eafcff');
  for (let i = 0; i < 3; i++) dot(x - 4 + i * 3, y - 9, '#ffffff');
  R(x - 6, y - 12, 2, 5, '#3fd0e8'); R(x + 4, y - 12, 2, 5, '#3fd0e8');
  R(x - 6, y - 8, 2, 2, '#eafcff'); R(x + 4, y - 8, 2, 2, '#eafcff');
  /* коса и лицо */
  R(x - 4, y - 18, 8, 5, '#f6d4b4');
  R(x - 4, y - 18, 8, 1, '#ffe89a');
  R(x - 5, y - 14, 2, 6, '#ffe89a');
  dot(x - 2, y - 16, '#1a1a2c'); dot(x + 1, y - 16, '#1a1a2c');
  R(x - 2, y - 14, 4, 1, '#e88');
  /* шапка-жемчуг */
  R(x - 4, y - 21, 8, 3, '#2f9fd8');
  R(x - 4, y - 22, 8, 1, '#eafcff');
  dot(x, y - 23, '#ffffff');
  /* искры */
  for (let i = 0; i < 3; i++) {
    const a = t * 2 + i * 2.1;
    dot(x + Math.cos(a) * 9, y - 10 + Math.sin(a * 1.3) * 8, i % 2 ? '#eafcff' : '#7ff0ff');
  }
}

/* ── ВОЛКИ И ЛИСЫ (четвероногие, вид сверху-сбоку) ──────────── */
function quadruped(x, y, face, w, h, body, belly, head, ear, anim, opts) {
  opts = opts || {};
  const dir = face === 3 ? -1 : 1;
  const step = (Math.floor(anim * 9) % 2) ? 1 : 0;
  cx.fillStyle = 'rgba(0,0,0,.26)'; cx.beginPath();
  cx.ellipse(Math.round(x), Math.round(y + 1), w * 0.45, 3, 0, 0, 6.283); cx.fill();

  const hurt = opts.hurt > 0 && (Math.floor(opts.hurt * 16) % 2 === 0);
  const bc = hurt ? '#ffffff' : body;

  /* лапы */
  R(x - w * 0.32, y - 4 + step, 3, 4, bc);
  R(x + w * 0.18, y - 4 + (1 - step), 3, 4, bc);
  /* корпус */
  R(x - w / 2, y - h, w, h - 3, bc);
  R(x - w / 2, y - 5, w, 2, belly);
  if (opts.fat) R(x - w / 2 - 1, y - h + 1, w + 2, 3, bc);
  /* хвост */
  const tw = opts.bushy ? 6 : 4;
  R(x - dir * (w / 2 + tw - 1), y - h + 1 - step, dir > 0 ? -tw : tw, 4, bc);
  if (opts.bushy) R(x - dir * (w / 2 + tw), y - h - 1 - step, dir > 0 ? -tw : tw, 3, belly);
  /* голова */
  const hx = x + dir * (w / 2 - 1);
  R(hx - (dir > 0 ? 0 : 8), y - h - 3, 8, 7, head || bc);
  R(hx + dir * 6 - (dir > 0 ? 2 : 0), y - h, 4, 3, head || bc);           // морда
  R(hx + dir * 8 - (dir > 0 ? 2 : 0), y - h + 1, 2, 2, '#1a1a2c');       // нос
  /* уши */
  R(hx - (dir > 0 ? 1 : 4), y - h - 6, 2, 3, ear || bc);
  R(hx + (dir > 0 ? 4 : -5), y - h - 6, 2, 3, ear || bc);
  /* глаз */
  dot(hx + dir * 2, y - h - 1, opts.angry ? '#ffd98a' : '#ff5c5c');
  if (opts.carry) { R(hx - dir * 1, y - h + 4, 5, 4, '#ff8ca0'); dot(hx + dir, y - h + 5, '#ffd98a'); }
  if (opts.crown) { R(hx - 3, y - h - 8, 7, 2, '#ffd98a'); dot(hx - 2, y - h - 10, '#ffd98a'); dot(hx + 2, y - h - 10, '#ffd98a'); }
  if (opts.shield) { R(x - dir * (w / 2), y - h - 2, dir > 0 ? 3 : -3, h, '#8fa8d8'); }
}

function wolf(x, y, face, anim, o) {
  quadruped(x, y, face, 20, 13, '#5c6c8c', '#9cb0d0', '#6c7c9c', '#3c4a68', anim, o);
}
function pup(x, y, face, anim, o) {
  quadruped(x, y, face, 13, 9, '#7284a4', '#b0c4e0', '#7f92b4', '#4a5a78', anim, o);
}
function fox(x, y, face, anim, o) {
  quadruped(x, y, face, 18, 11, '#e8791f', '#ffd9a8', '#f08a30', '#8c3c08', anim, o);
  /* белый кончик хвоста и тёмные «штанишки» */
  const dir = face === 3 ? -1 : 1;
  R(x - dir * 12, y - 10, dir > 0 ? -3 : 3, 3, '#fff6e0');
  R(x - 5, y - 4, 3, 4, '#5c3c18'); R(x + 3, y - 4, 3, 4, '#5c3c18');
}
function vixen(x, y, face, anim, o, alpha) {
  cx.globalAlpha = alpha === undefined ? 1 : alpha;
  quadruped(x, y, face, 19, 12, '#ffb0d8', '#fff0f8', '#ffc8e4', '#c8508c', anim, o);
  /* искры-обманки */
  dot(x + 6, y - 16, '#ffffff'); dot(x - 7, y - 14, '#ffe0f0');
  cx.globalAlpha = 1;
}

/* ── ТРОЛЛИ ────────────────────────────────────────────────────
   kind: troll — серо-зелёный; frost — ледяной; shaman — ведун в капюшоне */
function troll(x, y, face, anim, kind, o) {
  o = o || {};
  const dir = face === 3 ? -1 : 1;
  const pal = kind === 'frost'
    ? { b: '#4f8fd8', d: '#2f5f9c', l: '#bfe8ff', c: '#eafcff' }
    : kind === 'shaman'
      ? { b: '#6c4aa8', d: '#42296c', l: '#c58fff', c: '#ffd98a' }
      : { b: '#5c8c50', d: '#365c30', l: '#a8d88f', c: '#e0ffc8' };
  const hurt = o.hurt > 0 && (Math.floor(o.hurt * 16) % 2 === 0);
  const b = hurt ? '#ffffff' : pal.b, d = hurt ? '#cccccc' : pal.d;
  const step = (Math.floor(anim * 6) % 2) ? 1 : 0;

  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath();
  cx.ellipse(Math.round(x), Math.round(y + 1), 10, 3.5, 0, 0, 6.283); cx.fill();

  R(x - 7, y - 4 + step, 5, 4, d); R(x + 2, y - 4 + (1 - step), 5, 4, d);
  /* горбатое тело */
  R(x - 9, y - 17, 18, 13, b);
  R(x - 9, y - 17, 18, 2, pal.l);
  R(x - 9, y - 6, 18, 2, d);
  /* брюхо/панцирь изо льда */
  if (kind === 'frost') {
    R(x - 5, y - 13, 10, 7, pal.c);
    R(x - 5, y - 13, 10, 1, '#ffffff');
    R(x - 4, y - 11, 8, 3, pal.b);            // не белое пятно на полтуловища
    dot(x - 2, y - 10, '#eafcff'); dot(x + 2, y - 10, '#eafcff');
  }
  if (kind === 'shaman') { R(x - 9, y - 17, 18, 4, pal.d); R(x - 3, y - 13, 6, 9, '#3a2060'); }
  /* руки */
  const th = o.throwT > 0 ? -3 : 0;
  R(x - 11, y - 15 + th, 3, 8, b); R(x + 8, y - 15 - th, 3, 8, b);
  R(x - 12, y - 8 + th, 4, 4, d); R(x + 9, y - 8 - th, 4, 4, d);
  if (o.ball) R(x + dir * 10, y - 18 + th, 5, 5, kind === 'frost' ? '#bfe8ff' : '#8c7c5c');
  /* голова */
  R(x - 6, y - 24, 12, 8, b);
  R(x - 6, y - 24, 12, 2, pal.l);
  if (kind === 'shaman') {
    R(x - 7, y - 26, 14, 6, pal.d); R(x - 6, y - 21, 12, 2, pal.d);
    dot(x + dir * 2, y - 23, pal.c); dot(x + dir * 2 - 4, y - 23, pal.c);
    R(x - 8, y - 27, 16, 2, '#ffd98a');
  } else {
    R(x - 5, y - 22, 10, 4, kind === 'frost' ? '#16304f' : '#1a2410');
    R(x + dir * 2 - 1, y - 22, 3, 3, kind === 'frost' ? '#9fe8ff' : '#ffd98a');
    R(x + dir * 2 - 5, y - 22, 3, 3, kind === 'frost' ? '#9fe8ff' : '#ffd98a');
    dot(x + dir * 2, y - 21, '#ffffff'); dot(x + dir * 2 - 4, y - 21, '#ffffff');
    /* клыки */
    R(x - 3, y - 18, 2, 3, '#ffffff'); R(x + 2, y - 18, 2, 3, '#ffffff');
  }
  /* шапка-ушанка из камня/льда */
  if (kind !== 'shaman') { R(x - 6, y - 27, 12, 4, d); R(x - 7, y - 24, 2, 3, d); R(x + 5, y - 24, 2, 3, d); }
}

/* ── ПОДАРКИ И БОНУСЫ ────────────────────────────────────────── */
function gift(x, y, kind, t) {
  const bob = Math.round(Math.sin(t * 3 + x * 0.1) * 1.5);
  y += bob;
  const big = kind === 'big';
  const w = big ? 15 : 12, h = big ? 14 : 11;
  /* сияние */
  cx.globalAlpha = 0.18 + 0.08 * Math.sin(t * 4 + x);
  R(x - w / 2 - 3, y - h - 3, w + 6, h + 6, big ? '#ffd98a' : '#9fe8ff');
  cx.globalAlpha = 1;
  const box1 = big ? '#c8503c' : kind === 'frozen' ? '#6fa8d8' : '#2f8fd8';
  const box2 = big ? '#9c3c2c' : kind === 'frozen' ? '#4f7fb0' : '#2068a8';
  R(x - w / 2, y - h, w, h, box1);
  R(x - w / 2, y - h, w, 2, box2);
  R(x - 1, y - h, 2, h, '#ffe89a');
  R(x - w / 2, y - h / 2 - 1, w, 2, '#ffe89a');
  /* бант */
  R(x - 3, y - h - 3, 3, 3, '#ffe89a'); R(x + 1, y - h - 3, 3, 3, '#ffe89a');
  R(x - 1, y - h - 2, 2, 2, '#fff6d0');
  if (kind === 'frozen') {
    /* лёд: поверх — скорлупа, её разбивает снежок */
    cx.globalAlpha = 0.55;
    R(x - w / 2 - 2, y - h - 2, w + 4, h + 4, '#bfe8ff');
    cx.globalAlpha = 1;
    dot(x - w / 2 - 1, y - h - 1, '#ffffff'); dot(x + w / 2, y - 1, '#ffffff');
    R(x - w / 2, y - 1, w, 1, '#eafcff');
  }
}

const PK = {
  heart: ['#ff5c7c', '♥ жизнь'],
  mitts: ['#ffd98a', ' рукавицы'],
  boots: ['#c88a4b', 'валенки'],
  sack:  ['#4a7bd0', 'мешок'],
  star:  ['#9fe8ff', 'метель'],
  sneg:  ['#ffb0e0', 'снегурочка'],
};
function pickup(x, y, kind, t) {
  const bob = Math.round(Math.sin(t * 3.4 + y * 0.2) * 1.5);
  y += bob;
  cx.globalAlpha = 0.2 + 0.1 * Math.sin(t * 6);
  R(x - 9, y - 11, 18, 13, PK[kind] ? PK[kind][0] : '#ffffff');
  cx.globalAlpha = 1;
  R(x - 6, y - 9, 12, 11, '#0e1636');
  R(x - 6, y - 9, 12, 1, PK[kind] ? PK[kind][0] : '#ffffff');
  const c = PK[kind] ? PK[kind][0] : '#ffffff';
  switch (kind) {
    case 'heart':
      R(x - 4, y - 6, 3, 3, c); R(x + 1, y - 6, 3, 3, c);
      R(x - 5, y - 4, 10, 3, c); R(x - 4, y - 1, 8, 2, c); R(x - 2, y, 4, 1, c);
      break;
    case 'mitts':
      R(x - 5, y - 5, 4, 5, c); R(x + 1, y - 5, 4, 5, '#ff9a6b');
      R(x - 6, y - 3, 2, 2, c); R(x + 5, y - 3, 2, 2, '#ff9a6b');
      R(x - 5, y - 1, 4, 1, '#ffffff'); R(x + 1, y - 1, 4, 1, '#ffffff');
      break;
    case 'boots':
      R(x - 5, y - 6, 4, 6, c); R(x + 1, y - 6, 4, 6, c);
      R(x - 6, y - 1, 5, 2, '#3c2a20'); R(x + 1, y - 1, 5, 2, '#3c2a20');
      R(x - 5, y - 6, 4, 2, '#f2f6ff'); R(x + 1, y - 6, 4, 2, '#f2f6ff');
      break;
    case 'sack':
      R(x - 5, y - 5, 10, 7, c); R(x - 2, y - 7, 4, 2, '#c8a04b');
      dot(x - 2, y - 2, '#ffd98a'); dot(x + 2, y - 3, '#ff8ca0');
      break;
    case 'star':
      R(x - 1, y - 7, 2, 9, c); R(x - 5, y - 4, 10, 3, c);
      R(x - 3, y - 6, 6, 7, c); dot(x - 4, y - 6, '#ffffff'); dot(x + 3, y - 2, '#ffffff');
      break;
    case 'sneg':
      R(x - 2, y - 7, 4, 3, '#2f9fd8'); R(x - 4, y - 4, 8, 5, '#3fd0e8');
      R(x - 4, y - 4, 8, 1, '#eafcff'); dot(x - 2, y - 6, '#ffffff');
      break;
  }
}

/* ── ЁЛКА-СБОРЩИК (сюда относим подарки) ─────────────────────── */
function tree(x, y, t, lit, quotaMet) {
  /* ствол и тень */
  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath();
  cx.ellipse(Math.round(x), Math.round(y + 1), 13, 4, 0, 0, 6.283); cx.fill();
  R(x - 2, y - 8, 4, 8, '#5c3c18');
  /* лапы */
  const g = ['#0e5c34', '#147a44', '#1c9c56'];
  R(x - 12, y - 13, 24, 5, g[0]);
  R(x - 10, y - 19, 20, 6, g[1]);
  R(x - 7, y - 25, 14, 6, g[1]);
  R(x - 4, y - 31, 8, 6, g[2]);
  R(x - 1, y - 35, 2, 4, g[2]);
  /* снег на ветках */
  for (let i = 0; i < 5; i++) { R(x - 10 + i * 4, y - 14 - i * 3, 3, 1, '#eaf4ff'); }
  /* звезда на макушке: пятиконечная лесенкой, а не крест */
  const sc = lit ? '#ffe89a' : '#c8d4ec';
  R(x - 1, y - 47, 2, 2, sc);
  R(x - 3, y - 45, 6, 2, sc);
  R(x - 5, y - 43, 10, 2, sc);
  R(x - 3, y - 41, 6, 2, sc);
  R(x - 5, y - 39, 3, 2, sc); R(x + 2, y - 39, 3, 2, sc);
  if (lit) { dot(x - 7, y - 45, '#fff6d0'); dot(x + 6, y - 40, '#fff6d0'); }
  /* гирлянда: мигает, когда норма собрана */
  const cols = ['#ff5c5c', '#ffd98a', '#7dffb0', '#9fe8ff', '#ff8ce8'];
  for (let i = 0; i < 8; i++) {
    const on = lit || (Math.floor(t * 3 + i) % 3 === 0);
    const c = cols[i % cols.length];
    R(x - 9 + i * 2.5, y - 16 - (i % 4) * 4, 2, 2, on ? c : '#2a2a4a');
  }
  if (quotaMet || lit) {
    /* тёплый ореол: от центра кроны наружу, без углов */
    const gr = cx.createRadialGradient(x, y - 20, 4, x, y - 20, 40);
    const pulse = 0.34 + 0.16 * Math.sin(t * 5);
    gr.addColorStop(0, 'rgba(255,232,154,' + pulse.toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(255,232,154,0)');
    cx.fillStyle = gr;
    cx.fillRect(x - 40, y - 60, 80, 80);
  }
}

/* ── РЕЛЬЕФ ────────────────────────────────────────────────── */
function ground(sx, sy, th, c, r) {
  const T = THEMES_COLORS(th);
  R(sx, sy, 16, 16, T.g1);
  /* двухцветная шахматка — как атрибутный экран Spectrum */
  if (((c + r) & 1) === 0) { R(sx, sy, 16, 16, T.g2); }
  const h = hash(c, r);
  if (h > 0.86) { dot(sx + 3 + (h * 8 | 0), sy + 4, T.lit); dot(sx + 6 + (h * 6 | 0), sy + 11, T.lit); }
  if (h < 0.06) { R(sx + 4, sy + 7, 4, 1, T.trail); R(sx + 3, sy + 8, 6, 1, T.trail); }
  if (T.slip) { R(sx + 2, sy + 13, 7, 1, T.lit); }
}

function iceTile(sx, sy, c, r) {
  const h = hash(c, r);
  R(sx, sy, 16, 16, '#3a64b4');
  R(sx, sy, 16, 2, '#5c8cd0');
  R(sx, sy + 14, 16, 2, '#2f5288');
  /* блик — короткая косая, без «галочек», иначе лёд читается как буквы */
  if (h > 0.45) R(sx + 2, sy + 5, 8, 1, '#7fb0dc');
  if (h > 0.78) R(sx + 5, sy + 11, 6, 1, '#6fa0cc');
  /* вертикальные штрихи на льду читаются как буквы — только косые блики */
  if (h < 0.1) R(sx + 4, sy + 4, 6, 1, '#b8dcff');
  if (h > 0.95) { dot(sx + 4, sy + 9, '#dff0ff'); dot(sx + 12, sy + 3, '#dff0ff'); }
}

function waterTile(sx, sy, c, r, t) {
  R(sx, sy, 16, 16, '#061436');
  const w = Math.sin(t * 2 + c * 0.7 + r * 0.4);
  if (w > 0.2) R(sx + 2, sy + 4, 8, 1, '#2f5f9c');
  if (w < -0.4) R(sx + 5, sy + 10, 7, 1, '#2f5f9c');
  R(sx, sy, 16, 1, '#7fbce8'); R(sx, sy + 15, 16, 1, '#5c8fc8');
}

function obstacle(sx, sy, kind, th, c, r) {
  const T = THEMES_COLORS(th);
  const h = hash(c, r);
  const v = (h * 3) | 0;
  switch (kind) {
    case 'drift':
      R(sx, sy + 4, 16, 12, '#6f8cc0');
      R(sx + 1, sy + 2, 14, 10, '#a8c4e8');
      R(sx + 2, sy + 1, 11, 6, '#d6e8ff');
      R(sx + 3, sy, 7, 2, '#ffffff');
      dot(sx + 12, sy + 8, '#8fa8d0');
      break;
    case 'pine': case 'spruce': {
      const dk = kind === 'spruce' ? '#1c4a50' : '#0c3a24';
      const lt = kind === 'spruce' ? '#7fd0c8' : '#2f8f56';
      R(sx + 6, sy + 12, 4, 4, '#4a2c14');
      R(sx + 1, sy + 8, 14, 5, dk);
      R(sx + 3, sy + 4, 10, 5, dk);
      R(sx + 5, sy, 6, 5, dk);
      R(sx + 1, sy + 8, 14, 1, lt); R(sx + 3, sy + 4, 10, 1, lt); R(sx + 5, sy, 6, 1, lt);
      R(sx + 2, sy + 6, 4, 1, '#eaf4ff'); R(sx + 9, sy + 10, 5, 1, '#eaf4ff');
      if (kind === 'spruce') { R(sx + 4, sy + 1, 8, 3, '#c8e8f8'); }
      break;
    }
    case 'ice':
      R(sx + 1, sy + 3, 14, 13, '#4f8fd0');
      R(sx + 2, sy + 1, 10, 12, '#7fc0f0');
      R(sx + 3, sy, 5, 6, '#d6f4ff');
      R(sx + 11, sy + 5, 3, 8, '#a8dcff');
      break;
    case 'crystal':
      R(sx + 2, sy + 14, 12, 2, '#2a3a7c');
      R(sx + 4, sy + 2, 7, 13, '#5c6cff');
      R(sx + 5, sy, 4, 4, '#8f9cff');
      R(sx + 10, sy + 6, 4, 9, '#4a58c8');
      R(sx + 6, sy + 3, 2, 8, '#b9c4ff');
      dot(sx + 12, sy + 7, '#ffffff');
      break;
    case 'rock':
      R(sx + 1, sy + 5, 14, 11, '#3c5c78');
      R(sx + 2, sy + 3, 9, 9, '#54799c');
      R(sx + 2, sy + 1, 11, 4, '#d6e8ff');
      R(sx + 12, sy + 9, 3, 5, '#2f4a62');
      break;
    case 'stall':
      R(sx + 1, sy + 6, 14, 10, '#6c3c2c');
      R(sx + 1, sy + 6, 14, 2, '#c8a04b');
      for (let i = 0; i < 4; i++) R(sx + 1 + i * 4, sy + 1, 4, 5, i % 2 ? '#ffd98a' : '#c8503c');
      R(sx + 3, sy + 9, 3, 3, v ? '#ff8ca0' : '#7dffb0');
      R(sx + 9, sy + 9, 4, 3, '#9fe8ff');
      break;
    case 'peak':
      R(sx + 1, sy + 13, 14, 3, '#2a3a7c');
      R(sx + 3, sy + 2, 9, 12, '#5c7cd8');
      R(sx + 4, sy, 6, 4, '#c8d8ff');
      R(sx + 11, sy + 7, 4, 7, '#4a5fc0');
      R(sx + 5, sy + 3, 2, 8, '#e8ecff');
      break;
    default:
      R(sx, sy, 16, 16, T.ob);
  }
}

function house(sx, sy, th, c, r, t) {
  R(sx, sy + 2, 16, 14, '#7c4a2c');
  R(sx, sy, 16, 4, '#c8503c');
  R(sx, sy, 16, 1, '#eaf4ff');
  R(sx + 2, sy + 6, 5, 5, (Math.floor(t + c + r) % 4) ? '#ffd98a' : '#ffe8b8');
  R(sx + 3, sy + 6, 1, 5, '#8c6a2c'); R(sx + 2, sy + 8, 5, 1, '#8c6a2c');
  R(sx + 10, sy + 7, 4, 6, '#5c3c18');
  R(sx + 10, sy + 7, 4, 1, '#8c6a2c');
}

function fence(sx, sy, grid, c, r, th) {
  const T = THEMES_COLORS(th);
  const rows = grid.length, cols = grid[0].length;
  const at = function (cc, rr) { return rr >= 0 && cc >= 0 && rr < rows && cc < cols ? grid[rr][cc] : ''; };
  const horiz = at(c - 1, r) === 'f' || at(c + 1, r) === 'f';
  const vert = at(c, r - 1) === 'f' || at(c, r + 1) === 'f';
  /* одинокий столб не должен превращаться в asterisk: если соседей нет,
     рисуем короткий горизонтальный пролёт забора */
  if (!horiz && !vert) {
    R(sx - 2, sy + 6, 20, 2, T.fence);
    R(sx + 6, sy + 3, 4, 10, '#6c4a24');
    R(sx + 6, sy + 3, 4, 1, T.fence);
    return;
  }
  R(sx + 6, sy + 2, 4, 13, '#6c4a24');                 // столб
  R(sx + 6, sy + 2, 4, 1, T.fence);
  if (horiz) { R(sx, sy + 4, 16, 2, T.fence); R(sx, sy + 10, 16, 2, T.fence); }
  if (vert) { R(sx + 7, sy, 2, 16, T.fence); }
}

/* нора, из которой выбегают враги */
function den(x, y, t, hot) {
  /* снежный вал вокруг пасти, края скруглены */
  R(x - 10, y - 7, 20, 12, '#8fa8d8');
  R(x - 9, y - 8, 18, 3, '#d6e8ff');
  R(x - 11, y - 5, 1, 8, '#8fa8d8'); R(x + 10, y - 5, 1, 8, '#8fa8d8');
  dot(x - 10, y - 7, '#8fa8d8'); dot(x + 9, y - 7, '#8fa8d8');
  dot(x - 10, y + 4, '#8fa8d8'); dot(x + 9, y + 4, '#8fa8d8');
  R(x - 8, y - 5, 16, 9, '#0a1024');
  R(x - 6, y - 6, 12, 11, '#0a1024');
  R(x - 5, y - 4, 10, 7, '#04071a');
  /* блики по краю и когтистые следы */
  dot(x - 8, y - 6, '#ffffff'); dot(x + 7, y - 5, '#eaf4ff');
  R(x - 5, y + 4, 2, 2, '#6f8cc0'); R(x - 1, y + 5, 2, 2, '#6f8cc0'); R(x + 3, y + 4, 2, 2, '#6f8cc0');
  if (hot) {
    cx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 12);
    R(x - 11, y - 9, 22, 16, '#ff5c5c');
    cx.globalAlpha = 1;
  }
}

/* ── БОССЫ: крупные, каждый со своим силуэтом ───────────────── */
function boss(x, y, kind, b) {
  const o = { hurt: b.hurtT, angry: true, fat: true, crown: true };
  const face = b.face;
  switch (kind) {
    case 'alpha':
      quadruped(x, y, face, 34, 22, '#4a5a80', '#a8c0e0', '#5c6c94', '#2f3c5c', b.anim, o);
      R(x - 4, y - 30, 8, 4, '#8c1f2c');           // ошейник
      dot(x - 1, y - 31, '#ffd98a');
      break;
    case 'thief':
      quadruped(x, y, face, 30, 18, '#e8791f', '#ffe8c0', '#f08a30', '#8c3c08', b.anim,
        { hurt: b.hurtT, carry: b.stole > 0, bushy: true, angry: true });
      R(x - 6, y - 26, 12, 4, '#2a2a4a'); R(x - 6, y - 23, 12, 2, '#c8503c');  // маскировка
      break;
    case 'mason': case 'crusher':
      troll(x, y, face, b.anim, kind === 'crusher' ? 'frost' : 'troll', { hurt: b.hurtT, throwT: b.throwT });
      R(x - 14, y - 34, 28, 4, '#8c8ca8');
      R(x - 16, y - 40, 6, 8, '#a8a8c8'); R(x + 10, y - 40, 6, 8, '#a8a8c8');
      break;
    case 'fang':
      quadruped(x, y, face, 36, 24, '#8fa8d0', '#eaf4ff', '#a8c0e8', '#5c7caa', b.anim,
        { hurt: b.hurtT, angry: true, fat: true, shield: b.breath > 0 });
      for (let i = 0; i < 4; i++) R(x + (face === 3 ? -20 : 16), y - 18 + i * 3, 4, 2, '#eafcff');
      break;
    case 'mirror':
      vixen(x, y, face, b.anim, { hurt: b.hurtT, angry: true, crown: true }, 1);
      R(x - 8, y - 24, 16, 5, '#c850a8');
      R(x - 8, y - 24, 16, 1, '#ffd0f0');
      break;
    case 'shamanb':
      troll(x, y, face, b.anim, 'shaman', { hurt: b.hurtT, throwT: b.throwT });
      R(x - 10, y - 34, 20, 3, '#ffd98a');
      R(x - 13, y - 40, 3, 10, '#c8a04b');                 // посох
      R(x - 15, y - 44, 7, 5, '#9fe8ff');
      break;
    case 'lord': {
      /* Владыка Буранов: тролль в короне из сосулек, вихрь снега */
      troll(x, y, face, b.anim, 'frost', { hurt: b.hurtT, throwT: b.throwT });
      cx.globalAlpha = 0.35;
      for (let i = 0; i < 6; i++) {
        const a = b.t * 2 + i;
        R(x + Math.cos(a) * 26 - 1, y - 20 + Math.sin(a) * 14, 4, 4, '#eafcff');
      }
      cx.globalAlpha = 1;
      for (let i = 0; i < 5; i++) R(x - 14 + i * 6, y - 36 - (i % 2) * 4, 4, 8, '#bfe8ff');
      R(x - 15, y - 30, 30, 4, '#ffd98a');
      break;
    }
  }
}

/* ── палитры тем (копирайт-безопасная выжимка из levels.js) ─── */
let TH = null;
function THEMES_COLORS(name) {
  if (!TH) TH = window.SN_LEVELS ? window.SN_LEVELS.THEMES : {};
  const t = TH[name] || TH.village || {};
  return { g1: t.g1 || '#233a6e', g2: t.g2 || '#2f4c8c', trail: t.trail || '#3d5f9e',
    lit: t.obLit || '#d6e8ff', ob: t.ob || '#0e1a38', fence: t.fence || '#8a5a2b', slip: !!t.slip };
}

window.SPR = {
  bind(c) { cx = c; },
  moroz: moroz, snegurochka: snegurochka, wolf: wolf, pup: pup, fox: fox, vixen: vixen,
  troll: troll, gift: gift, pickup: pickup, tree: tree, den: den, boss: boss,
  ground: ground, iceTile: iceTile, waterTile: waterTile, obstacle: obstacle,
  house: house, fence: fence, hash: hash,
};
})();
