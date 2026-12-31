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

/* ── БОССЫ ───────────────────────────────────────────────────────
   Рисуются арт-пикселями (S экранных точек на клетку) и только
   целыми прямоугольниками: раньше босс проходил через cx.scale(),
   границы смазывались, а силуэт оставался кирпичом с оторванными от
   тела планками. Сетка: gx — вперёд по направлению взгляда, gy —
   вверх от земли (0 = линия валенок). */

const BOSS_ART = {
  alpha:   { S: 2, w: 34, h: 26 },
  thief:   { S: 2, w: 32, h: 27 },
  mason:   { S: 2, w: 28, h: 29 },
  fang:    { S: 2, w: 36, h: 27 },
  mirror:  { S: 2, w: 32, h: 27 },
  crusher: { S: 2, w: 29, h: 32 },
  shamanb: { S: 2, w: 27, h: 31 },
  lord:    { S: 3, w: 26, h: 31 },
};
function bossBox(kind) {
  const a = BOSS_ART[kind] || BOSS_ART.alpha;
  return { w: a.w * a.S, h: a.h * a.S };
}

/* кадр арт-сетки: put — прямоугольник, ell — «скруглённый» блок
   строками, spike — ступенчатый треугольник остриём вверх */
function artFrame(x, y, S, dir) {
  const X = Math.round(x), GY = Math.round(y);
  let Y = GY;
  const A = {
    S: S, dir: dir,
    lift: function (dy) { Y += dy; },
    put: function (gx, gy, gw, gh, c) {
      const l = dir > 0 ? X + gx * S : X - (gx + gw) * S;
      cx.fillStyle = c;
      cx.fillRect(l, Y + gy * S, gw * S, gh * S);
    },
    ell: function (gx, gy, rx, ry, c) {
      for (let j = -ry; j < ry; j++) {
        const k = 1 - (j * j) / (ry * ry);
        const hw = Math.round(rx * (k > 0 ? Math.sqrt(k) : 0));
        if (hw > 0) A.put(gx - hw, gy + j, hw * 2, 1, c);
      }
    },
    spike: function (gx, gy, w, h, c) {
      for (let j = 0; j < h; j++) {
        let hw = Math.round((w / 2) * (1 - j / h));
        if (hw < 1) hw = 1;
        A.put(gx - hw, gy - j - 1, hw * 2, 1, c);
      }
    },
    /* та же ступенька, но с обводкой: деталь не сливается с соседней */
    spikeO: function (gx, gy, w, h, c, ink) {
      A.spike(gx, gy + 1, w + 2, h + 1, ink);
      A.spike(gx, gy, w, h, c);
    },
    shadow: function (rx) {
      cx.fillStyle = 'rgba(0,0,0,.32)';
      cx.beginPath();
      cx.ellipse(X, GY + 1, rx * S, Math.max(3, S * 1.6), 0, 0, 6.283);
      cx.fill();
    },
  };
  return A;
}

/* удар снежка выбеливает шкуру, но глаза и металл остаются своими */
const WASH = {
  body: '#eef4ff', shade: '#c4d2ec', light: '#ffffff', belly: '#ffffff', head: '#eef4ff',
  ear: '#c4d2ec', earIn: '#a8bcd8', nose: '#8c9cc0', skin: '#eef4ff', dark: '#c4d2ec',
  fur: '#ffffff', mane: '#ffffff', jaw: '#ffffff', tailTip: '#ffffff', brow: '#c4d2ec',
  mouth: '#8c9cc0', coat: '#eef4ff', cloak: '#dce8fa', plate: '#ffffff', wood: '#e8d8bc',
};
function pal(o, hurt) {
  if (!hurt) return o;
  const r = {};
  for (const k in o) r[k] = WASH[k] || o[k];
  return r;
}

/* пёс: зад, спина, грудь, шея, голова с мордой и ушами, хвосты.
   Опции: ruff — грива под головой, spikes — гребень по холке,
   tails — сколько хвостов (веером), tusks — клыки вниз из морды. */
function canine(A, p) {
  const L = p.len, R = p.ry, leg = p.leg;
  const HW = p.headR || 4, HH = p.headH || 4;
  const HA = p.haunch || 5, HB = p.haunchH || (R - 1);
  const LW = p.legW || 3;
  const by = -(leg + R);
  const step = (Math.floor((p.anim || 0) * 8) % 2) ? 1 : 0;
  const ink = p.ink || '#161c30';
  A.shadow(L + 2);
  /* лапа: столбик в обводке + светлая ступня */
  function leg4(gx, h, c) {
    A.put(gx - 1, -leg - 1, LW + 2, h + 2, ink);
    A.put(gx, -leg, LW, h, c);
    A.put(gx, -leg + h, LW + 1, 1, p.light);
  }
  /* хвосты: сначала общий контур, потом заливка — иначе бусы */
  const tn = p.tail || 0, fan = p.tails || 1;
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < fan; k++) {
      const off = (k - (fan - 1) / 2) * 2;
      for (let i = 0; i < tn; i++) {
        const f = i / Math.max(1, tn - 1);
        const rr = Math.max(1, Math.round((p.tailW || 3) * (1 - f * 0.45)));
        const gx = -L - i, gy = by - 2 - Math.round(f * f * (p.tailRise || 4)) + off;
        if (pass === 0) A.ell(gx, gy, rr + 1, rr + 1, ink);
        else A.ell(gx, gy, rr, rr, i > tn - 2 ? (p.tailTip || p.light) : (i > tn - 4 ? p.light : p.body));
      }
    }
  }
  leg4(-L + 1, leg - step, p.shade);
  leg4(L - 4, leg - 1 - step, p.shade);
  /* корпус: контур одним проходом, затем слои заливки */
  A.ell(-L + 2, by + 1, HA + 1, HB + 1, ink);
  A.ell(L - 2, by + 1, HA + 1, HB + 1, ink);
  A.ell(0, by, L + 1, R + 1, ink);
  A.ell(-L + 2, by + 1, HA, HB, p.body);
  A.ell(L - 2, by + 1, HA, HB, p.body);
  A.ell(0, by, L, R, p.body);
  A.ell(0, by + R - 2, L - 3, 2, p.belly);
  A.ell(-1, by - R + 2, L - 3, 1, p.light);
  for (let i = 0; i < (p.spikes || 0); i++) {
    A.spikeO(-L + 3 + i * 2, by - R + 2, 3, 3 - (i % 2), p.light, ink);
  }
  /* грива — раньше головы, иначе съест череп */
  const nx = L + 1, hy = by - (p.headLift || 7);
  const ny = hy + 4;
  if (p.ruff) {
    A.ell(nx - 1, ny - 1, 6, 5, ink);
    A.ell(nx - 1, ny - 1, 5, 4, p.ruff);
    for (let i = 0; i < 4; i++) A.spikeO(nx - 5 + i * 3, ny - 3, 3, 3, p.ruff, ink);
  }
  A.ell(nx, ny, 5, 5, ink);
  A.ell(nx, ny, 4, 4, p.body);
  /* голова и морда */
  const hx = L + 5;
  A.ell(hx, hy, HW + 1, HH + 1, ink);
  A.ell(hx, hy, HW, HH, p.head || p.body);
  const sn = p.snout || 4;
  /* морда — сужающийся к носу клин, а не брусок */
  const mx = hx + HW - 1 + (sn >> 1), rx = (sn >> 1) + 1;
  A.ell(mx, hy, rx + 1, 3, ink);
  A.ell(mx, hy, rx, 2, p.head || p.body);
  A.put(mx - 1, hy + 1, rx, 1, p.jaw || p.belly);
  A.put(mx + rx, hy - 1, 1, 1, p.nose);
  /* уши ступенькой; у вожака одно с зарубиной. Основание — на ряд
     ниже макушки: верхняя строка эллипса пустая, иначе уши «висят» */
  A.spikeO(hx - 2, hy - HH + 1, 3, p.earH || 5, p.ear, ink);
  A.spikeO(hx + 1, hy - HH + 1, 3, (p.earH || 5) - (p.torn ? 2 : 0), p.ear, ink);
  A.put(hx - 2, hy - HH, 1, 2, p.earIn || p.shade);
  A.put(hx + 1, hy - 1, 2, 1, p.eye);
  if (p.eyeGlow) A.put(hx + 1, hy - 2, 2, 1, p.eyeGlow);
  for (let i = 0; i < (p.tusks || 0); i++) {
    A.put(hx + 2 + i * 2, hy + HH - 1, 1, 2 + (i % 2), p.fangCol || '#ffffff');
  }
  leg4(-L + 3, leg - 1 - step, p.body);
  leg4(L - 6, leg - step, p.body);
  return { L: L, R: R, leg: leg, by: by, nx: nx, ny: ny, hx: hx, hy: hy, sn: sn, ink: ink, HW: HW, HH: HH };
}

/* горбун-тролль: колоды-ноги, тяжёлый корпус, голова между плеч */
function giant(A, p) {
  const TW = p.tw, TR = p.tr, leg = p.leg;
  const by = -(leg + TR);
  const step = (Math.floor((p.anim || 0) * 6) % 2) ? 1 : 0;
  const ink = p.ink || '#141a2c';
  A.shadow(TW + 1);
  /* ноги-колоды */
  A.put(-TW + 2, -leg - 1, 6, leg + 1, ink);
  A.put(TW - 8, -leg - 1, 6, leg + 1, ink);
  A.put(-TW + 3, -leg, 4, leg - step, p.dark);
  A.put(TW - 7, -leg, 4, leg - 1 - step, p.dark);
  A.put(-TW + 3, -1 - step, 5, 1, p.skin);
  A.put(TW - 7, -1 - (1 - step), 5, 1, p.skin);
  /* корпус горбом: спина выше груди */
  A.ell(0, by, TW + 1, TR + 1, ink);
  A.ell(-TW + 2, by - TR + 2, 6, 5, ink);
  A.ell(TW - 2, by - TR + 2, 6, 5, ink);
  A.ell(0, by, TW, TR, p.skin);
  A.ell(-TW + 2, by - TR + 2, 5, 4, p.skin);
  A.ell(TW - 2, by - TR + 2, 5, 4, p.skin);
  A.ell(2, by + TR - 4, TW - 5, 2, p.belly);
  A.ell(-1, by - TR + 2, TW - 3, 2, p.light);
  /* голова — после плеч, но с обводкой: иначе утонет в горбе */
  const hx = 1, hy = by - TR - 2;
  A.ell(hx, hy, (p.hr || 5) + 1, (p.hr || 5) + 1, ink);
  A.ell(hx, hy, p.hr || 5, p.hr || 5, p.skin);
  A.put(hx - 4, hy - 2, 9, 1, p.brow || p.dark);
  A.put(hx - 3, hy - 1, 2, 1, p.eye);
  A.put(hx + 2, hy - 1, 2, 1, p.eye);
  A.put(hx - 3, hy + 2, 7, 1, p.mouth || '#161a2c');
  A.put(hx - 4, hy, 1, 3, '#ffffff');
  A.put(hx + 4, hy, 1, 3, '#ffffff');
  /* руки: дальняя свисает сзади, ближняя держит снаряд */
  const th = p.throw ? -4 : 0;
  A.put(-TW - 3, by - TR + 3, 6, 10, ink);
  A.put(-TW - 2, by - TR + 4, 4, 8, p.dark);
  A.put(-TW - 4, by + 1, 7, 7, ink);
  A.put(-TW - 3, by + 2, 5, 5, p.dark);
  A.put(TW - 2, by - TR + 2 + th, 6, 10, ink);
  A.put(TW - 1, by - TR + 3 + th, 4, 8, p.skin);
  A.put(TW - 1, by + th, 8, 8, ink);
  A.put(TW, by + 1 + th, 6, 6, p.skin);
  A.put(TW, by + 4 + th, 6, 3, p.dark);
  return { TW: TW, TR: TR, leg: leg, by: by, hx: hx, hy: hy, ink: ink };
}

function boss(x, y, kind, b) {
  const art = BOSS_ART[kind] || BOSS_ART.alpha;
  const dir = b.face === 3 ? -1 : 1;
  const A = artFrame(x, y, art.S, dir);
  const hurt = b.hurtT > 0 && (Math.floor(b.hurtT * 18) % 2 === 0);
  const t = b.t;
  A.lift(Math.sin(t * 2.1) > 0 ? -1 : 0);      // дыхание корпуса
  const anim = b.anim;

  if (kind === 'alpha') {
    /* ВОЛК-ВОЖАК: серый, в клочьях гривы, с ошейником и зарубиной на ухе */
    const p = pal({
      anim: anim, len: 8, ry: 5, leg: 5, snout: 5, earH: 5, torn: 1, headLift: 8,
      headR: 5, headH: 4, legW: 4, haunch: 4, haunchH: 4,
      body: '#55668a', shade: '#38466a', light: '#8ea3c8', belly: '#a3b8d6',
      head: '#5f7296', ear: '#2c3752', earIn: '#8a6272', nose: '#12161f',
      eye: '#ffd24a', tail: 6, tailW: 3, tailRise: 3, tailTip: '#2a3554',
      ruff: '#3d4c70', ink: '#141a2c',
    }, hurt);
    const g = canine(A, p);
    /* клочья шерсти на холке — силуэт не овальный кирпич */
    for (let i = 0; i < 3; i++) A.spikeO(-4 + i * 3, g.by - g.R + 1, 3, 3, p.ruff, g.ink);
    /* ошейник вожака: полоса поперёк шеи и бляха */
    A.put(g.nx - 3, g.hy + g.HH - 1, 7, 3, hurt ? '#e8d8bc' : '#8c1f2c');
    A.put(g.nx - 3, g.hy + g.HH - 1, 7, 1, hurt ? '#ffffff' : '#b83a48');
    A.put(g.nx, g.hy + g.HH, 2, 2, '#ffd98a');
    /* шрам через морду */
    A.put(g.hx + 3, g.hy - 3, 1, 4, hurt ? '#c4d2ec' : '#c8d8f0');
    return;
  }

  if (kind === 'thief') {
    /* ЛИСА-РАЗБОЙНИЦА: маска, веер рыжих хвостов и мешок украденного */
    const p = pal({
      anim: anim, len: 7, ry: 5, leg: 5, snout: 4, earH: 4, headLift: 7,
      headR: 4, headH: 4, legW: 3, haunch: 4, haunchH: 4,
      body: '#e07a24', shade: '#a4501a', light: '#ffb45c', belly: '#ffd9a0',
      head: '#ea862e', ear: '#2f2038', earIn: '#ffb0d8', nose: '#2a1820',
      eye: '#ffe89a', tail: 8, tailW: 5, tailRise: 6, tailTip: '#fff6e0',
      ink: '#2a1408',
    }, hurt);
    const g = canine(A, p);
    /* чёрная маска через глаза */
    A.put(g.hx - 3, g.hy - 2, 7, 2, hurt ? '#c4d2ec' : '#241826');
    A.put(g.hx + 1, g.hy - 1, 2, 1, p.eye);
    /* мешок за спиной — растёт по мере кражи */
    const n = Math.min(3, b.stole || 0);
    A.ell(-1, g.by - g.R - 2 - n, 5 + n, 4 + n, g.ink);
    A.ell(-1, g.by - g.R - 2 - n, 4 + n, 3 + n, hurt ? '#eef4ff' : '#2f57a8');
    A.ell(-1, g.by - g.R - 3 - n, 3 + n, 2, hurt ? '#ffffff' : '#4a7bd0');
    for (let i = 0; i <= n; i++) {
      A.put(-3 + i * 2, g.by - g.R - 6 - n, 1, 2, '#ffd98a');
      A.put(-4 + i * 2, g.by - g.R - 7 - n, 3, 1, i % 2 ? '#ff8ca0' : '#7dffb0');
    }
    return;
  }

  if (kind === 'fang') {
    /* ВОЛК-ХЛАДНОЗУБ: ледяной зверь с гребнем, сосульками-клыками и выдохом */
    const p = pal({
      anim: anim, len: 9, ry: 5, leg: 5, snout: 5, earH: 5, headLift: 8,
      headR: 5, headH: 4, legW: 4, haunch: 5, haunchH: 4,
      body: '#9db8dd', shade: '#6a89bd', light: '#dceeff', belly: '#c8ddf5',
      head: '#aec9ea', ear: '#5d7fae', earIn: '#9fe8ff', nose: '#1f3050',
      eye: '#7ff0ff', eyeGlow: '#ffffff', tail: 8, tailW: 4, tailRise: 5,
      tailTip: '#ffffff', spikes: 5, tusks: 3, fangCol: '#d6f4ff', ruff: '#c8e4ff',
      ink: '#1b2c4a',
    }, hurt);
    const g = canine(A, p);
    /* иней на боках — тёмные полосы, иначе туша читается белой плашкой */
    for (let i = 0; i < 3; i++) A.put(-5 + i * 4, g.by + 1, 2, 2, p.shade);
    /* выдох морозом из пасти */
    if (b.breath > 0) {
      for (let i = 0; i < 5; i++) {
        A.put(g.hx + 3 + g.sn + i * 2, g.hy + Math.round(Math.sin(t * 9 + i) * 1.5), 2 + i, 1,
          i % 2 ? '#eafcff' : '#9fe8ff');
      }
    }
    return;
  }

  if (kind === 'mirror') {
    /* ЛИСА-КРИВОЗЕРКА: три хвоста, зеркальные полосы, третий глаз-осколок */
    const p = pal({
      anim: anim, len: 7, ry: 5, leg: 5, snout: 4, earH: 4, headLift: 7, tails: 3,
      headR: 4, headH: 4, legW: 3, haunch: 4, haunchH: 4,
      body: '#f07ab4', shade: '#b44a86', light: '#ffc4e4', belly: '#ffe0f0',
      head: '#f88cc0', ear: '#8c2f60', earIn: '#ffd0f0', nose: '#3a1830',
      eye: '#9fe8ff', tail: 8, tailW: 4, tailRise: 5, tailTip: '#fff0f8',
      ink: '#31122e',
    }, hurt);
    const g = canine(A, p);
    /* зеркальные полосы на боку */
    for (let i = 0; i < 3; i++) A.put(-4 + i * 3, g.by + i - 1, 2, 3, hurt ? '#ffffff' : '#ffe0f8');
    /* белая метина на лбу */
    A.put(g.hx - 1, g.hy - 2, 2, 2, '#fff0f8');
    /* осколки-обманки кружатся вокруг */
    for (let i = 0; i < 3; i++) {
      const a = t * 1.8 + i * 2.1;
      A.put(Math.round(Math.cos(a) * 11) - 1, g.by - 7 + Math.round(Math.sin(a) * 4), 2, 2,
        i % 2 ? '#eafcff' : '#ffd0f0');
    }
    return;
  }

  if (kind === 'mason') {
    /* ТРОЛЛЬ-КОЛОМЫЧЕК: горбун в каменной шапке, с дубиной */
    const p = pal({
      anim: anim, tw: 9, tr: 7, leg: 5, hr: 5, throw: b.throwT > 0 ? 1 : 0,
      skin: '#5f8f52', dark: '#33592c', light: '#93c47c', belly: '#7fb069',
      eye: '#ffd98a', brow: '#2a4420', mouth: '#1e2c14', ink: '#14260f',
    }, hurt);
    const g = giant(A, p);
    /* каменная шапка-колода с ушами */
    A.put(g.hx - 7, g.hy - 8, 15, 5, g.ink);
    A.put(g.hx - 6, g.hy - 7, 13, 3, hurt ? '#ffffff' : '#6f7f9c');
    A.put(g.hx - 6, g.hy - 7, 13, 1, hurt ? '#ffffff' : '#9fb0cc');
    A.put(g.hx - 8, g.hy - 5, 3, 5, g.ink);
    A.put(g.hx - 7, g.hy - 5, 2, 4, hurt ? '#c4d2ec' : '#5b6a86');
    A.put(g.hx + 6, g.hy - 5, 2, 4, hurt ? '#c4d2ec' : '#5b6a86');
    A.put(g.hx + 7, g.hy - 5, 3, 5, g.ink);
    /* дубина: ручка из кулака, каменное ядро сверху */
    A.put(g.TW + 1, g.by - 12, 4, 13, g.ink);
    A.put(g.TW + 2, g.by - 11, 2, 12, hurt ? '#eef4ff' : '#6c4a24');
    A.put(g.TW + 2, g.by - 11, 1, 12, hurt ? '#ffffff' : '#8c6a3c');
    A.ell(g.TW + 3, g.by - 14, 5, 4, g.ink);
    A.ell(g.TW + 3, g.by - 14, 4, 3, hurt ? '#ffffff' : '#8c98b4');
    A.ell(g.TW + 3, g.by - 15, 3, 2, hurt ? '#ffffff' : '#b4c0dc');
    A.put(g.TW + 2, g.by - 14, 1, 1, '#5b6a86');
    return;
  }

  if (kind === 'crusher') {
    /* ТРОЛЛЬ-КАМЕНОЛОМ: ледяной богатырь в панцире из льдин */
    const p = pal({
      anim: anim, tw: 10, tr: 8, leg: 5, hr: 5, throw: b.throwT > 0 ? 1 : 0,
      skin: '#5f96d8', dark: '#2f5c9c', light: '#bfe8ff', belly: '#8fc4ea',
      eye: '#ffffff', brow: '#1e3f6c', mouth: '#16304f', ink: '#12294a',
    }, hurt);
    const g = giant(A, p);
    /* наплечники — углами, нагрудная плита со сколами */
    A.spikeO(-g.TW + 2, g.by - g.TR + 3, 8, 4, p.light, g.ink);
    A.spikeO(g.TW - 2, g.by - g.TR + 3, 8, 4, p.light, g.ink);
    A.ell(1, g.by, 6, 5, p.light);
    A.ell(1, g.by, 5, 4, p.belly);
    A.put(-1, g.by - 2, 1, 5, p.dark);
    A.put(4, g.by - 1, 1, 4, p.dark);
    /* гребень сосулек на макушке */
    for (let i = 0; i < 3; i++) A.spikeO(g.hx - 3 + i * 3, g.hy - 4, 2, 3 + (i === 1 ? 2 : 0), '#bfe8ff', g.ink);
    return;
  }

  if (kind === 'shamanb') {
    /* ТРОЛЛЬ-ВЕДУН: сутулый колдун в капюшоне, с посохом и костями */
    const p = pal({
      anim: anim, tw: 8, tr: 7, leg: 6, hr: 5, throw: b.throwT > 0 ? 1 : 0,
      skin: '#6c4aa8', dark: '#3c2560', light: '#c58fff', belly: '#a878e0',
      eye: '#ffd98a', brow: '#2a1848', mouth: '#2a1848', ink: '#1b0f30',
    }, hurt);
    const g = giant(A, p);
    /* капюшон надвинут низко: лицо — тёмная ниша с двумя огоньками */
    A.ell(g.hx, g.hy - 2, 8, 7, g.ink);
    A.ell(g.hx, g.hy - 2, 7, 6, hurt ? '#eef4ff' : '#42296c');
    A.ell(g.hx, g.hy - 3, 6, 4, hurt ? '#ffffff' : '#5a3a90');
    A.ell(g.hx, g.hy + 1, 4, 3, hurt ? '#c4d2ec' : '#180d2c');
    A.put(g.hx - 3, g.hy, 2, 2, p.eye);
    A.put(g.hx + 2, g.hy, 2, 2, p.eye);
    A.put(g.hx - 7, g.hy - 5, 15, 1, '#ffd98a');
    /* ожерелье из костей */
    for (let i = 0; i < 4; i++) A.put(g.hx - 4 + i * 3, g.hy + 5, 2, 2, '#e8ecff');
    /* посох с ледяным навершием */
    A.put(g.TW, g.by - 15, 4, 17, g.ink);
    A.put(g.TW + 1, g.by - 14, 2, 16, hurt ? '#eef4ff' : '#6c4a24');
    A.ell(g.TW + 2, g.by - 17, 4, 4, g.ink);
    A.ell(g.TW + 2, g.by - 17, 3, 3, '#9fe8ff');
    A.ell(g.TW + 2, g.by - 18, 2, 2, '#ffffff');
    return;
  }

  /* ВЛАДЫКА БУРАНОВ: самый крупный — плащ, борода, корона из сосулек */
  const ph = b.phase || 1;
  const p = pal({
    anim: anim, tw: 9, tr: 7, leg: 5, hr: 6, throw: b.throwT > 0 ? 1 : 0,
    skin: '#8fb4e8', dark: '#3f68ac', light: '#dff0ff', belly: '#7fa8d8',
    eye: '#9fe8ff', brow: '#2c4f88', mouth: '#2c4f88', ink: '#101f3c',
  }, hurt);
  const ink = p.ink;
  const by = -(p.leg + p.tr);
  /* плащ за спиной — рисуется до тела, иначе съест руки */
  A.ell(-1, by + 2, p.tw + 4, p.tr + 1, ink);
  A.ell(-1, by + 2, p.tw + 3, p.tr, hurt ? '#eef4ff' : '#2f5288');
  A.ell(-1, by + 4, p.tw + 1, p.tr - 2, hurt ? '#ffffff' : '#3f68ac');
  const g = giant(A, p);
  /* воротник с меховой опушкой */
  A.ell(g.hx, g.by - g.TR + 3, g.TW, 3, hurt ? '#ffffff' : '#dce8fa');
  A.ell(g.hx, g.by - g.TR + 2, g.TW - 2, 2, p.skin);
  /* лицо: брови и глаза — поверх всего, борода свисает за подбородок */
  A.put(g.hx - 4, g.hy - 3, 9, 1, hurt ? '#c4d2ec' : '#2c4f88');
  A.put(g.hx - 3, g.hy - 1, 2, 2, ph >= 3 ? '#ffffff' : p.eye);
  A.put(g.hx + 2, g.hy - 1, 2, 2, ph >= 3 ? '#ffffff' : p.eye);
  A.ell(g.hx, g.hy + 6, 4, 4, ink);
  A.ell(g.hx, g.hy + 6, 3, 3, hurt ? '#ffffff' : '#eaf4ff');
  A.put(g.hx - 1, g.hy + 9, 2, 2, hurt ? '#ffffff' : '#d6e6ff');
  A.put(g.hx - 3, g.hy + 2, 7, 1, hurt ? '#ffffff' : '#eaf4ff');
  /* корона из сосулек: ободок на макушке, иглы растут из него */
  A.put(g.hx - 7, g.hy - 4, 15, 2, '#ffd98a');
  A.put(g.hx - 7, g.hy - 4, 15, 1, '#fff6d0');
  for (let i = 0; i < 5; i++) {
    A.spikeO(g.hx - 6 + i * 3, g.hy - 4, 2, 3 + (i === 2 ? 2 : (i % 2 ? 1 : 0)), '#bfe8ff', ink);
  }
  /* вихрь снега — чем злее, тем плотнее */
  for (let i = 0; i < 4 + ph; i++) {
    const a = t * 1.6 + i * (6.283 / (4 + ph));
    const rx = Math.round(Math.cos(a) * (g.TW + 4));
    const ry = Math.round(Math.sin(a) * 4);
    A.put(rx - 1, g.by + ry - 2, 2, 2, i % 2 ? '#eafcff' : '#9fe8ff');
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
  troll: troll, gift: gift, pickup: pickup, tree: tree, den: den, boss: boss, bossBox: bossBox,
  ground: ground, iceTile: iceTile, waterTile: waterTile, obstacle: obstacle,
  house: house, fence: fence, hash: hash,
};
})();
