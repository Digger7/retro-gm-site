/* RETRO//ARCADE — единый сенсорный геймпад для всех игр каталога.

   Один модуль задаёт раскладку, размеры и отклик: крестовина слева,
   ромб A/B/X/Y справа, по центру — Select (⌂) и Start (II). В каждой игре
   выглядят и лежат одинаково; различаются только подписи и то, какой
   клавише соответствует кнопка.

   Игра подключает его двумя строками в своём html (перед своими скриптами):

     <script>
       window.RETRO_PAD = {
         accent: '#00ffff',
         p1: { dpad: { w: ['ArrowLeft'], e: ['ArrowRight'] },
               ab:   { a: { codes: ['Space'], label: '▲' },
                       b: { codes: ['KeyF'],  label: '✦' } } },
         start:  { codes: ['KeyP'] },
         select: { codes: ['Enter'] },        // короткое нажатие (необязательно)
         players: 1,                          // 2 — второй пульт (кооператив)
         fullCanvas: false,                   // true — канвас на весь экран
       };
     </script>
     <script src="../../js/touchpad.js"></script>

   Кнопки «нажимают» клавиши игры: модуль рассылает настоящие keydown/keyup
   с нужным KeyboardEvent.code, поэтому игровой ввод не меняется и работают
   те же пути, что на клавиатуре. Отправка идёт синхронно внутри обработчика
   pointerdown — на телефоне этого хватает, чтобы игра успела разбудить
   WebAudio (жест пользователя ещё активен).

   Высота, которую геймпад занимает в портретной ориентации, доступна играм
   как window.__retroPad.height (в CSS — переменная --rp-h), а в ландшафте у
   игр с канвасом на весь экран — window.__retroPad.side (--rp-side): на эти
   величины игра отодвигает картинку. После изменения модуль сам рассылает
   window resize.

   Отладка на компьютере: ?touch=1 включает геймпад, ?touch=0 выключает. */
(function () {
  'use strict';

  var cfg = window.RETRO_PAD || {};
  var HOLD_MS = 800;      // удержание Select — выход в каталог (как Share на геймпаде)
  var MIN_HOLD = 70;      // мс: тап короче одного-двух кадров игра не заметит
  var DEAD = 0.4;         // мёртвая зона крестовины, в долях ячейки
  var ARMS = ['n', 'e', 's', 'w'];
  var ARM_GLYPH = { n: '▲', e: '►', s: '▼', w: '◄' };
  var ARM_ARIA = { n: 'Вверх', e: 'Вправо', s: 'Вниз', w: 'Влево' };
  var AB = ['a', 'b', 'x', 'y'];
  var AB_CELL = { a: '3/2', b: '2/3', x: '2/1', y: '1/2' };   // ромб: «строка/колонка»
  var AB_SIZE = { a: 1.16, b: 1.0, x: 0.9, y: 0.9 };

  var q = /[?&]touch=(1|0)/.exec(location.search);
  var isTouch = q ? q[1] === '1'
    : !!((window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
      (navigator.maxTouchPoints || 0) > 0);

  var api = {
    active: false, height: 0, side: 0, players: 1,
    press: function () {}, release: function () {}, setPlayers: function () {},
  };
  window.__retroPad = api;
  if (!isTouch) return;

  /* ── стили: одни на весь каталог ─────────────────────────────── */
  var CSS = [
    '#tc.rp{position:fixed;inset:0;z-index:30;pointer-events:none;',
    '  font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;',
    '  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;',
    '  -webkit-tap-highlight-color:transparent;',
    '  --rp-u:56px;--rp-accent:#00ffff;',
    '  --rp-el:calc(10px + env(safe-area-inset-left,0px));',
    '  --rp-er:calc(10px + env(safe-area-inset-right,0px));',
    '  --rp-eb:calc(10px + env(safe-area-inset-bottom,0px));',
    '  --rp-et:calc(8px + env(safe-area-inset-top,0px))}',
    '#tc.rp.hidden{display:none}',
    '.rp-row{position:absolute;left:0;right:0;bottom:var(--rp-eb);display:flex;',
    '  justify-content:space-between;align-items:flex-end;',
    '  padding:0 var(--rp-er) 0 var(--rp-el)}',
    '.rp-group{display:flex;align-items:flex-end;gap:calc(var(--rp-u)*.14)}',
    '.rp-el{box-sizing:border-box;border:2px solid var(--rp-accent);color:var(--rp-accent);',
    '  background:rgba(4,4,12,.5);opacity:.86;box-shadow:0 2px 10px rgba(0,0,0,.55)}',
    '.rp-el.on{opacity:1;background:var(--rp-accent);color:#04040c;',
    '  box-shadow:0 0 14px var(--rp-accent)}',
    /* крестовина */
    '.rp-dpad{display:grid;gap:calc(var(--rp-u)*.05);pointer-events:auto;touch-action:none;',
    '  grid-template:repeat(3,calc(var(--rp-u)*.9)) / repeat(3,calc(var(--rp-u)*.9))}',
    '.rp-dpad .rp-el{border-radius:calc(var(--rp-u)*.16);display:flex;align-items:center;',
    '  justify-content:center;font-size:calc(var(--rp-u)*.4);font-weight:bold;line-height:1}',
    '.rp-dpad .rp-off{pointer-events:none}',
    '.rp-n{grid-area:1/2}.rp-w{grid-area:2/1}.rp-hub{grid-area:2/2}.rp-e{grid-area:2/3}.rp-s{grid-area:3/2}',
    '.rp-hub{border-radius:calc(var(--rp-u)*.16);border-color:rgba(255,255,255,.16);box-shadow:none}',
    '.rp-off{opacity:.24!important;border-color:rgba(255,255,255,.3)!important;',
    '  color:rgba(255,255,255,.5)!important}',
    /* ромб кнопок: пустые ячейки схлопываются, поэтому кластер не занимает лишнего */
    '.rp-ab{display:grid;gap:calc(var(--rp-u)*.1);pointer-events:none;align-items:end;',
    '  grid-template-columns:repeat(3,auto);grid-template-rows:repeat(3,auto)}',
    '.rp-ab .rp-el{border-radius:50%;pointer-events:auto;touch-action:none;display:flex;',
    '  flex-direction:column;align-items:center;justify-content:center;gap:1px}',
    '.rp-ab b{font-size:calc(var(--rp-u)*.4);line-height:1;font-weight:bold}',
    '.rp-ab i{font-style:normal;font-size:calc(var(--rp-u)*.26);line-height:1;opacity:.85}',
    /* правый верхний угол: пауза и выход — там, где у игры обычно пусто
       (в портрете это чёрная полоса над картинкой, в ландшафте — боковое поле) */
    '.rp-mid{position:absolute;right:var(--rp-er);top:var(--rp-et);',
    '  display:flex;align-items:center;gap:calc(var(--rp-u)*.2);pointer-events:none}',
    '.rp-mini{pointer-events:auto;touch-action:none;border-radius:999px;display:flex;',
    '  align-items:center;justify-content:center;font-size:calc(var(--rp-u)*.28);',
    '  font-weight:bold;letter-spacing:-.5px;width:calc(var(--rp-u)*1);height:calc(var(--rp-u)*.7)}',
    '.rp-hint{position:absolute;right:var(--rp-er);top:calc(var(--rp-et) + var(--rp-u)*.88);',
    '  pointer-events:none;opacity:0;transition:opacity .12s;white-space:nowrap;font-size:11px;',
    '  color:#fff;background:rgba(0,0,0,.78);border:1px solid var(--rp-accent);',
    '  border-radius:8px;padding:4px 8px 5px}',
    '.rp-hint.on{opacity:1}',
    '.rp-hint u{display:block;height:3px;margin-top:3px;background:var(--rp-accent);',
    '  border-radius:2px;width:0}',
  ].join('\n');

  /* ── разбор конфигурации ──────────────────────────────────────── */
  /* Кнопку описывают: строка ('ArrowLeft'), массив кодов или объект
     { codes, label, aria }. label — что нарисовано на кнопке: для
     крестовины это сама стрелка, для ромба — подпись под буквой. */
  function norm(def, dfltLabel) {
    if (!def) return null;
    var o = (typeof def === 'object' && !Array.isArray(def)) ? def : { codes: def };
    var codes = [].concat(o.codes || o).filter(Boolean).map(String);
    if (!codes.length) return null;
    return { codes: codes, label: o.label || dfltLabel || '', aria: o.aria || '' };
  }

  function padSpec(p) {
    p = p || {};
    var dpad = {}, ab = {}, k, s;
    for (k = 0; k < ARMS.length; k++) {
      s = norm((p.dpad || {})[ARMS[k]], ARM_GLYPH[ARMS[k]]);
      if (s) dpad[ARMS[k]] = s;
    }
    for (k = 0; k < AB.length; k++) {
      s = norm((p.ab || {})[AB[k]]);
      if (s) ab[AB[k]] = s;
    }
    return { dpad: dpad, ab: ab };
  }

  var P1 = padSpec(cfg.p1 || cfg);           // разрешено и плоское описание p1 прямо в cfg
  var P2 = padSpec(cfg.p2);
  var START = norm(cfg.start, 'II');
  var SELECT = norm(cfg.select, '⌂');

  /* ── шина ввода: слот → клавиши ───────────────────────────────── */
  var slots = {};       // key -> {codes, ptrs:Set, el}
  var codeHeld = {};    // code -> число удерживающих его слотов

  function send(code, down) {
    var n = codeHeld[code] || 0;
    if (down) {
      codeHeld[code] = n + 1;
      if (n) return;                       // клавиша уже удержана другим слотом
    } else {
      if (!n) return;
      codeHeld[code] = n - 1;
      if (codeHeld[code]) return;
    }
    var target = document.body || window;
    var ev = new KeyboardEvent(down ? 'keydown' : 'keyup', {
      code: code, key: keyName(code), bubbles: true, cancelable: true,
    });
    target.dispatchEvent(ev);
  }

  function keyName(code) {
    if (code === 'Space') return ' ';
    if (code === 'Enter') return 'Enter';
    if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
    if (code === 'ControlLeft' || code === 'ControlRight') return 'Control';
    if (code === 'Escape') return 'Escape';
    if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
    return code;
  }

  function register(key, def, node) {
    if (!def) return;
    slots[key] = { codes: def.codes, ptrs: [], el: node, timer: 0, downAt: 0 };
  }

  function slotDown(key, pid) {
    var s = slots[key];
    if (!s) return;
    if (s.timer) { clearTimeout(s.timer); s.timer = 0; }
    var first = s.ptrs.length === 0;
    if (s.ptrs.indexOf(pid) < 0) s.ptrs.push(pid);
    if (first) { s.downAt = performance.now(); s.el.classList.add('on'); sendCodes(s, true); buzz(); }
  }

  /* Слишком быстрый тап игра бы не увидела: keydown и keyup попали бы в один
     кадр. Держим клавишу минимум MIN_HOLD мс — нажатие не теряется. */
  function slotUp(key, pid) {
    var s = slots[key];
    if (!s) return;
    var i = s.ptrs.indexOf(pid);
    if (i >= 0) s.ptrs.splice(i, 1);
    if (s.ptrs.length) return;
    if (s.timer) clearTimeout(s.timer);
    var wait = MIN_HOLD - (performance.now() - (s.downAt || 0));
    if (wait > 0) s.timer = setTimeout(function () { s.timer = 0; off(s); }, wait);
    else off(s);
  }

  function off(s) {
    s.el.classList.remove('on');
    sendCodes(s, false);
  }

  function sendCodes(s, down) {
    for (var i = 0; i < s.codes.length; i++) send(s.codes[i], down);
  }

  function releaseAll() {
    for (var k in slots) {
      var s = slots[k];
      if (s.timer) { clearTimeout(s.timer); s.timer = 0; }
      s.ptrs.length = 0;
      off(s);
    }
    codeHeld = {};
  }

  var buzzOn = cfg.haptics !== false;
  function buzz() {
    if (!buzzOn) return;
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* нет вибровызова — не беда */ }
  }

  /* ── построение DOM ──────────────────────────────────────────── */
  var layer = null, row = null, hintBar = null;
  var pointerSlot = {};   // pointerId -> { kind, key, node, x, y }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function buildDpad(spec, prefix) {
    var d = el('div', 'rp-dpad');
    d.setAttribute('aria-label', 'Крестовина');
    var hub = el('i', 'rp-el rp-hub');
    for (var i = 0; i < ARMS.length; i++) {
      var a = ARMS[i];
      var on = !!spec.dpad[a];
      var arm = el('i', 'rp-el rp-' + a + (on ? '' : ' rp-off'), on ? spec.dpad[a].label : ARM_GLYPH[a]);
      arm.setAttribute('data-rp', prefix + a);
      if (on) arm.setAttribute('aria-label', spec.dpad[a].aria || ARM_ARIA[a]);
      register(prefix + a, spec.dpad[a], arm);
      d.appendChild(arm);
    }
    d.appendChild(hub);
    if (Object.keys(spec.dpad).length) bindDpad(d, spec.dpad, prefix);
    return d;
  }

  function buildAb(spec, prefix) {
    var box = el('div', 'rp-ab');
    for (var i = 0; i < AB.length; i++) {
      var s = AB[i];
      var def = spec.ab[s];
      if (!def) continue;
      var b = el('div', 'rp-el rp-btn');
      b.setAttribute('data-rp', prefix + s);
      b.setAttribute('role', 'button');
      b.setAttribute('aria-label', def.aria || (s.toUpperCase() + (def.label ? ' — ' + def.label : '')));
      var size = AB_SIZE[s];
      b.style.width = 'calc(var(--rp-u)*' + size + ')';
      b.style.height = 'calc(var(--rp-u)*' + size + ')';
      b.style.gridArea = AB_CELL[s];
      b.appendChild(el('b', null, s.toUpperCase()));
      if (def.label) b.appendChild(el('i', null, def.label));
      register(prefix + s, def, b);
      bindButton(b);
      box.appendChild(b);
    }
    /* Пустая ячейка B: тогда A стоит на одном и том же месте и в играх с
       одной кнопкой действия, и в играх с двумя — палец не ищет заново. */
    if (!spec.ab.b && api.players === 1) {
      var ph = el('div', 'rp-ph');
      ph.style.gridArea = AB_CELL.b;
      ph.style.width = 'calc(var(--rp-u)*' + AB_SIZE.b + ')';
      ph.style.height = 'calc(var(--rp-u)*' + AB_SIZE.b + ')';
      box.appendChild(ph);
    }
    return box;
  }

  /* Крестовина: направление считается от центра, палец можно вести
     по ней, не отрывая — как на настоящем D-pad. */
  function bindDpad(node, dirs, prefix) {
    node.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { node.setPointerCapture(e.pointerId); } catch (err) {}
      pointerSlot[e.pointerId] = { kind: 'dpad', node: node, prefix: prefix };
      dpadMove(e, node, dirs, prefix);
    }, { passive: false });
    node.addEventListener('pointermove', function (e) {
      if (pointerSlot[e.pointerId]) dpadMove(e, node, dirs, prefix);
    }, { passive: false });
    var drop = function (e) {
      var st = pointerSlot[e.pointerId];
      if (!st) return;
      delete pointerSlot[e.pointerId];
      for (var k in dirs) slotUp(prefix + k, e.pointerId);
    };
    node.addEventListener('pointerup', drop);
    node.addEventListener('pointercancel', drop);
    node.addEventListener('lostpointercapture', drop);
    node.addEventListener('contextmenu', prevent);
  }

  function dpadMove(e, node, dirs, prefix) {
    var r = node.getBoundingClientRect();
    var cell = r.width / 3;
    var dx = (e.clientX - (r.left + r.width / 2)) / cell;
    var dy = (e.clientY - (r.top + r.height / 2)) / cell;
    var hit = {};
    if (dirs.w && dx <= -DEAD) hit.w = 1;
    if (dirs.e && dx >= DEAD) hit.e = 1;
    if (dirs.n && dy <= -DEAD) hit.n = 1;
    if (dirs.s && dy >= DEAD) hit.s = 1;
    for (var k in dirs) {
      if (hit[k]) slotDown(prefix + k, e.pointerId);
      else slotUp(prefix + k, e.pointerId);
    }
  }

  /* Кнопка: нажатие + срыв, если палец ушёл далеко (чтобы не залипало). */
  function bindButton(node) {
    var key = node.getAttribute('data-rp');
    node.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { node.setPointerCapture(e.pointerId); } catch (err) {}
      var r = node.getBoundingClientRect();
      pointerSlot[e.pointerId] = { key: key, x: r.left + r.width / 2, y: r.top + r.height / 2,
        rad: r.width * 0.95 };
      slotDown(key, e.pointerId);
    }, { passive: false });
    node.addEventListener('pointermove', function (e) {
      var st = pointerSlot[e.pointerId];
      if (!st || st.key !== key) return;
      // палец ушёл — отпускаем, вернулся — снова держим (кнопка не «залипает»)
      if (Math.hypot(e.clientX - st.x, e.clientY - st.y) > st.rad) slotUp(key, e.pointerId);
      else slotDown(key, e.pointerId);
    }, { passive: false });
    var drop = function (e) {
      if (pointerSlot[e.pointerId]) delete pointerSlot[e.pointerId];
      slotUp(key, e.pointerId);
    };
    node.addEventListener('pointerup', drop);
    node.addEventListener('pointercancel', drop);
    node.addEventListener('lostpointercapture', drop);
    node.addEventListener('contextmenu', prevent);
  }

  function prevent(e) { e.preventDefault(); }

  /* Select: короткое нажатие — своя клавиша игры (если задана),
     удержание ~0.8 с — выход в каталог. Прогресс удержания показан полосой,
     как на геймпаде (Share/Back). */
  function bindSelect(node) {
    var pid = null, t0 = 0, raf = 0, hint = null;
    function tick() {
      if (pid === null) return;
      var p = Math.min(1, (performance.now() - t0) / HOLD_MS);
      if (hintBar) hintBar.style.width = (p * 100).toFixed(1) + '%';
      if (hint) hint.classList.add('on');
      if (p >= 1) {
        stop();
        exitToCatalog();
        return;
      }
      raf = requestAnimationFrame(tick);
    }
    function stop() {
      if (pid !== null) slotUp('select', pid);
      pid = null;
      cancelAnimationFrame(raf);
      if (hintBar) hintBar.style.width = '0';
      if (hint) hint.classList.remove('on');
    }
    node.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { node.setPointerCapture(e.pointerId); } catch (err) {}
      pid = e.pointerId; t0 = performance.now();
      hint = layer.querySelector('.rp-hint');
      slotDown('select', e.pointerId);
      raf = requestAnimationFrame(tick);
    }, { passive: false });
    var up = function (e) { if (pid === e.pointerId) stop(); };
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', stop);
    node.addEventListener('lostpointercapture', function (e) { if (pid === e.pointerId) stop(); });
    node.addEventListener('contextmenu', prevent);
  }

  function exitToCatalog() {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'retro-arcade:exit' }, '*');
        return;
      }
    } catch (e) { /* кросс-домен — падаем на history */ }
    try { history.back(); } catch (e) { /* ignore */ }
  }

  /* ── сборка/пересборка ───────────────────────────────────────── */
  function injectStyle() {
    if (document.getElementById('rp-style')) return;
    var st = document.createElement('style');
    st.id = 'rp-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function build(players) {
    injectStyle();
    releaseAll();
    slots = {};
    pointerSlot = {};
    if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    layer = el('div', 'rp');
    layer.id = 'tc';
    layer.setAttribute('aria-label', 'Сенсорный геймпад');
    api.players = players;          // нужен уже при сборке кластеров
    if (players > 1) layer.classList.add('rp-two');

    row = el('div', 'rp-row');
    var left = el('div', 'rp-group');
    var right = el('div', 'rp-group');
    left.appendChild(buildDpad(P1, ''));
    if (players > 1) {
      left.appendChild(buildAb(P1, ''));
      right.appendChild(buildAb(P2, 'p2-'));
      right.appendChild(buildDpad(P2, 'p2-'));
      /* второму игроку — свой цвет, чтобы на общем экране было видно «своё» */
      if (cfg.accent2) right.style.setProperty('--rp-accent', cfg.accent2);
    } else {
      right.appendChild(buildAb(P1, ''));
    }
    row.appendChild(left);
    row.appendChild(right);
    layer.appendChild(row);

    var midRow = el('div', 'rp-mid');
    var sel = el('div', 'rp-el rp-mini rp-select', (SELECT && SELECT.label) || '⌂');
    sel.setAttribute('data-rp', 'select');
    sel.setAttribute('role', 'button');
    sel.setAttribute('aria-label', 'Удерживайте — выход в каталог');
    register('select', SELECT, sel);
    bindSelect(sel);
    midRow.appendChild(sel);
    var st = el('div', 'rp-el rp-mini rp-start', (START && START.label) || 'II');
    st.setAttribute('data-rp', 'start');
    st.setAttribute('role', 'button');
    st.setAttribute('aria-label', 'Пауза');
    if (START) { register('start', START, st); bindButton(st); }
    else st.classList.add('rp-off');
    midRow.appendChild(st);
    layer.appendChild(midRow);

    var hint = el('div', 'rp-hint', '⌂ удерживайте — выход в каталог');
    hintBar = el('u');
    hint.appendChild(hintBar);
    layer.appendChild(hint);

    document.documentElement.appendChild(layer);
    document.documentElement.classList.add('tc-on');
    fit();
  }

  /* Размер кластеров — из экрана. Два режима:
     — обычный (картинка 4:3 по центру): кластеры встают в уже свободные
       боковые поля, полоса под кнопки нужна только в портрете;
     — fullCanvas (канвас на весь экран, например «Звёздный дозор»): геймпад
       сам отнимает место и сообщает игре ширину боковых полей (--rp-side),
       чтобы картинка не ушла под кнопки. */
  function fit() {
    var vw = window.innerWidth || 360, vh = window.innerHeight || 640;
    var players = api.players;
    var u, side = 0, portrait = vh > vw;
    if (portrait) {
      u = Math.min(vw * (players > 1 ? 0.112 : 0.152), vh * 0.175);
      u = Math.max(30, Math.min(u, players > 1 ? 50 : 62));
    } else if (cfg.fullCanvas) {
      u = Math.min(vh * 0.15, vw * 0.1);
      u = Math.max(30, Math.min(u, players > 1 ? 40 : 52));
    } else {
      var field = (vw - Math.min(vw, vh * 4 / 3)) / 2;
      u = Math.min(vh * 0.155, field * (players > 1 ? 0.24 : 0.3), vw * 0.1);
      u = Math.max(28, Math.min(u, players > 1 ? 46 : 58));
    }
    layer.style.setProperty('--rp-u', u.toFixed(1) + 'px');
    layer.style.setProperty('--rp-accent', cfg.accent || '#00ffff');

    var h = 0;
    if (portrait) {
      var r = row.getBoundingClientRect();
      h = Math.ceil((window.innerHeight || vh) - r.top);
    } else if (cfg.fullCanvas) {
      /* сколько игра должна освободить по бокам: фактическая ширина кластеров */
      var groups = row.children, gw = 0;
      for (var i = 0; i < groups.length; i++) gw = Math.max(gw, groups[i].getBoundingClientRect().width);
      side = Math.ceil(gw + 20);
    }
    if (h !== api.height || side !== api.side) {
      api.height = h;
      api.side = side;
      var root = document.documentElement;
      root.style.setProperty('--rp-h', h + 'px');
      root.style.setProperty('--rp-side', side + 'px');
      refit();
    }
  }

  /* Игра пересчитывает масштаб канваса по window resize; сообщаем ей
     об изменении полосы под геймпад (свой же флаг не зацикливает: h тот же). */
  var refitTimer = 0;
  function refit() {
    clearTimeout(refitTimer);
    refitTimer = setTimeout(function () {
      window.dispatchEvent(new Event('resize'));
    }, 0);
  }

  var resizeRaf = 0;
  window.addEventListener('resize', function () {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(function () {
      resizeRaf = 0;
      fit();
    });
  }, { passive: true });
  window.addEventListener('orientationchange', function () { setTimeout(fit, 120); }, { passive: true });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', function () { if (document.hidden) releaseAll(); });

  api.active = true;
  api.press = function (key) { slotDown(key, 'api'); };
  api.release = function (key) { slotUp(key, 'api'); };
  api.setPlayers = function (n) {
    n = n > 1 ? 2 : 1;
    if (n === api.players) return;
    build(n);
  };
  api.slots = function () { return Object.keys(slots); };

  build((cfg.players || 1) > 1 ? 2 : 1);
})();
