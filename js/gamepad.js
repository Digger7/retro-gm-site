/* RETRO//ARCADE — навигация по сайту игровым контроллером (Gamepad API).

   Работает на главной (фильтры разделов, карточки игр) и на странице игры
   (назад / полный экран). Браузер «видит» геймпад только после первого
   нажатия на нём, поэтому бейдж в шапке появляется, как только вы
   тронете контроллер.

   Управление (стандартная раскладка Gamepad API — DualShock 4 / Xbox):
     D-pad / левый стик — перемещение фокуса (удержание = повтор)
     Крестик — A (0, ✕ на DualShock 4 / A на Xbox) или X (2, □ на
               DualShock 4 / X на Xbox) — открыть раздел или игру; если
               фокус пуст, берётся первая карточка. На странице игры крестик
               сайтом не перехватывается — он принадлежит игре (пуск мяча,
               выстрел, старт меню)
     B (○ на DualShock 4 / круг)     — назад: из игры в каталог (когда фокус
                                       на самом сайте), с главной — снять фокус
     Select / Share (кнопка 8)       — удержание ~0.8 с: выход из игры в
                                       каталог, даже если фокус внутри окна
                                       игры; на главной — снять фокус
                                       (Back/View на Xbox-падах — тоже 8)
     Start / Options (кнопка 9)      — полный экран на странице игры (когда
                                       фокус на сайте, вне окна игры)

   Внутри окна игры (фокус в iframe) контроллер принадлежит игре, чтобы не
   мешать геймплею: сайт слушает только удержание Select/Back для выхода.
   Когда фокус на самом сайте, работают обычные кнопки сайта. */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);

  const state = {
    items: [],        // фокусируемые элементы текущего вида
    idx: -1,          // индекс фокуса (-1 — ничего не выбрано)
    zone: 'home',     // 'home' | 'game'
    lastGameId: null, // вернуть фокус на ту же карточку после выхода из игры
  };

  const prev = { buttons: [], dir: null }; // предыдущее состояние — для фронтов нажатий
  let repeatAt = 0;  // когда сработает следующий повтор при удержании направления
  let badgeId = null; // текущий бейдж (кэш, чтобы не дёргать DOM каждый кадр)

  // «крестик» — подтверждение/открытие: A (0) на PS/Xbox и X (2) на Xbox
  // (□ на PS). Обе кнопки ведут себя как «открыть», чтобы крестик работал
  // на любой раскладке контроллера.
  const CONFIRM = [0, 2];

  const DEAD = 0.35;        // мёртвая зона стика
  const REPEAT_DELAY = 420; // пауза перед первым повтором удержания
  const REPEAT_RATE = 170;  // интервал повторов при удержании
  const EXIT_HOLD_MS = 800; // удержание Select/Back — выход из игры в каталог
  const POLL_MS = 33;       // опрос ~30 Гц — навигации более чем достаточно

  // удержание Select/Back для выхода из игры (в том числе при фокусе в iframe)
  const hold = { start: 0, consumed: false };

  /* ---------- фокус ---------- */

  function collect() {
    const home = !$('#view-home').hidden;
    const zone = home ? 'home' : 'game';
    if (zone !== state.zone) { state.idx = -1; unfocus(); } // вид сменился — старый фокус не переносим
    state.zone = zone;
    // на странице игры в навигации кнопки НАЗАД и ⛶ (когда фокус на сайте)
    state.items = home
      ? [...document.querySelectorAll('#sections .pill'), ...document.querySelectorAll('#grid .card')]
      : [...document.querySelectorAll('#view-game .btn')];
    // если фокус уже стоит на одном из элементов (например, клик мышью по
    // кнопке), подхватываем его, чтобы крестик сразу активировал кнопку
    if (state.idx < 0) {
      const i = state.items.indexOf(document.activeElement);
      if (i >= 0) {
        state.idx = i;
        state.items[i].classList.add('gp-focus');
      }
    }
  }

  function focus(i) {
    if (!state.items.length) { unfocus(); return; }
    state.idx = Math.max(0, Math.min(i, state.items.length - 1));
    const el = state.items[state.idx];
    document.querySelectorAll('.gp-focus').forEach((n) => n.classList.remove('gp-focus'));
    el.classList.add('gp-focus');
    try { el.focus({ preventScroll: true }); } catch { /* старые браузеры — не страшно */ }
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function unfocus() {
    document.querySelectorAll('.gp-focus').forEach((n) => n.classList.remove('gp-focus'));
    // снимаем и DOM-фокус с элемента каталога, иначе collect() снова
    // подхватит его как активный и фокус «залипнет»
    const a = document.activeElement;
    if (a && state.items.includes(a) && a.blur) a.blur();
    state.idx = -1;
  }

  /* ---------- перемещение ---------- */

  /* Ближайшая карточка в строке выше/ниже (dir: -1 вверх, +1 вниз):
     сетка auto-fill, поэтому «строка» определяется геометрией, а не индексом. */
  function cardInDirection(dir) {
    const cards = state.items.filter((n) => n.classList.contains('card'));
    if (!cards.length) return null;
    const pillsCount = state.items.length - cards.length;
    const cur = cards[Math.max(0, state.idx - pillsCount)] || cards[0];
    const cr = cur.getBoundingClientRect();
    let best = null;
    let bestDist = Infinity;
    for (const c of cards) {
      if (c === cur) continue;
      const r = c.getBoundingClientRect();
      const dy = dir > 0 ? r.top - cr.bottom : cr.top - r.bottom;
      if (dy < -4) continue; // не в нужную сторону (допуск на субпиксели)
      const dx = Math.abs((r.left + r.right) / 2 - (cr.left + cr.right) / 2);
      const dist = dy * 2 + dx; // сначала ближе строка, затем горизонтальная близость
      if (dist < bestDist) { bestDist = dist; best = c; }
    }
    return best;
  }

  function move(dir) {
    if (!state.items.length) return;
    if (state.idx < 0) { focus(0); return; }

    if (state.zone === 'game') {
      // на странице игры две кнопки — ходим по ним в linear-порядке
      focus(state.idx + (dir === 'left' || dir === 'up' ? -1 : 1));
      return;
    }

    const el = state.items[state.idx];
    const isPill = el.classList.contains('pill');

    if (dir === 'left' || dir === 'right') {
      const next = state.idx + (dir === 'left' ? -1 : 1);
      if (next < 0 || next >= state.items.length) return; // у края — стоим
      if (isPill !== state.items[next].classList.contains('pill')) return; // не проваливаемся между строками
      focus(next);
      return;
    }

    if (isPill) {
      if (dir === 'down') {
        const firstCard = state.items.find((n) => n.classList.contains('card'));
        if (firstCard) focus(state.items.indexOf(firstCard));
      }
      return; // вверх от разделов — верх страницы
    }

    if (dir === 'down') {
      const target = cardInDirection(1);
      if (target) focus(state.items.indexOf(target));
      return;
    }

    // вверх от карточек
    const target = cardInDirection(-1);
    if (target) { focus(state.items.indexOf(target)); return; }
    // из первой строки — к разделам
    let lastPill = -1;
    state.items.forEach((n, i) => { if (n.classList.contains('pill')) lastPill = i; });
    if (lastPill >= 0) focus(lastPill);
  }

  /* ---------- действия ---------- */

  function activate() {
    if (state.idx < 0) {
      // фокус пуст — на главной берём первую карточку, чтобы крестик
      // сразу вёл к игре, а не к фильтру «ВСЕ»
      if (state.zone === 'home') {
        const i = state.items.findIndex((n) => n.classList.contains('card'));
        if (i >= 0) { focus(i); return; }
      }
      return;
    }
    const el = state.items[state.idx];
    if (!el) return;

    if (el.classList.contains('pill')) {
      const sect = el.dataset.section || '';
      el.click(); // фильтр применится синхронно, DOM перерисуется
      collect();  // список устарел — перечитываем
      const i = state.items.findIndex(
        (n) => n.classList.contains('pill') && (n.dataset.section || '') === sect
      );
      if (i >= 0) focus(i); // остаемся на том же разделе
      return;
    }
    if (el.classList.contains('card')) {
      state.lastGameId = el.dataset.id;
      el.click(); // тот же путь, что клик мыши: hash-роутер откроет игру
      return;
    }
    // Кнопки на странице игры (НАЗАД, ⛶): клик как у мыши.
    if (el.tagName === 'BUTTON') { el.click(); return; }
  }

  function goBack() {
    if (!$('#view-game').hidden) { location.hash = '#/'; return; } // из игры — в каталог
    unfocus(); // с главной — просто снять фокус
  }

  function toggleFullscreen() {
    if ($('#view-game').hidden) return;
    const frame = $('#game-frame');
    if (!frame) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (frame.requestFullscreen) frame.requestFullscreen();
  }

  /* ---------- источник состояния геймпада ---------- */

  function connectedPad() {
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) if (p && p.connected) return p;
    } catch { /* ignore */ }
    return null;
  }

  const isPressed = (b) => (typeof b === 'object' ? Boolean(b && (b.pressed || b.value > 0.5)) : b > 0.5);

  function btn(pad, i) {
    const b = pad.buttons[i];
    return b === undefined ? false : isPressed(b);
  }

  function axis(pad, i) {
    const a = pad.axes[i];
    return typeof a === 'number' && isFinite(a) ? a : 0;
  }

  /* Направление: левый стик (с мёртвой зоной) или D-pad (кнопки 12–15). */
  function direction(pad) {
    const ax = axis(pad, 0);
    const ay = axis(pad, 1);
    if (Math.abs(ax) > DEAD || Math.abs(ay) > DEAD) {
      // доминирующая ось — стик не «застревает» между направлениями
      if (Math.abs(ax) >= Math.abs(ay)) return ax > 0 ? 'right' : 'left';
      return ay > 0 ? 'down' : 'up';
    }
    if (btn(pad, 12)) return 'up';
    if (btn(pad, 13)) return 'down';
    if (btn(pad, 14)) return 'left';
    if (btn(pad, 15)) return 'right';
    return null;
  }

  /* ---------- бейдж в шапке ---------- */

  function updateBadge(padId) {
    if (padId === badgeId) return;
    badgeId = padId;
    const el = $('#gp-badge');
    if (!el) return;
    el.hidden = !padId;
    if (padId) el.title = padId;
  }

  /* ---------- опрос ---------- */

  function hideHoldHint() {
    const el = $('#gp-hold-hint');
    if (el) el.hidden = true;
  }

  function resetHold() {
    hold.start = 0;
    hold.consumed = false;
    hideHoldHint();
  }

  function showHoldHint(progress) {
    const el = $('#gp-hold-hint');
    if (!el) return;
    el.hidden = false;
    const bar = el.querySelector('.gp-hold-bar i');
    if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, progress)) * 100) + '%';
  }

  function poll() {
    const pad = connectedPad();
    updateBadge(pad ? pad.id : null);
    const inGame = !$('#view-game').hidden;
    const iframe = $('#game-iframe');
    const iframeHasFocus = Boolean(
      inGame && iframe && iframe.contentDocument && iframe.contentDocument.hasFocus &&
      iframe.contentDocument.hasFocus()
    );
    // вкладка не активна — не трогаем ни сайт, ни игру
    if (!pad || !(document.hasFocus() || iframeHasFocus)) {
      resetHold();
      prev.buttons = []; prev.dir = null;
      return;
    }

    const now = performance.now();

    // Select/Back (кнопка 8): удержание выводит из игры в каталог даже при
    // фокусе внутри iframe. Короткое нажатие остаётся игре (например, в
    // Lode Runner это справка).
    if (inGame) {
      if (btn(pad, 8)) {
        if (!hold.start) hold.start = now;
        if (!hold.consumed) {
          const progress = Math.min(1, (now - hold.start) / EXIT_HOLD_MS);
          showHoldHint(progress);
          if (progress >= 1) {
            hold.consumed = true;
            hideHoldHint();
            prev.buttons = pad.buttons.map(isPressed);
            prev.dir = null;
            goBack();
            return;
          }
        }
      } else {
        resetHold();
      }
    } else {
      resetHold();
    }

    const gameFocused = inGame && (document.activeElement === iframe || iframeHasFocus);
    if (gameFocused) {
      // Фокус внутри окна игры: остальные кнопки принадлежат игре.
      prev.buttons = pad.buttons.map(isPressed);
      prev.dir = null;
      return;
    }

    // список пересобираем каждый кадр: карточки могли перерендериться
    // (фильтр/поиск), а вид — смениться (роутер)
    collect();
    if (state.idx >= state.items.length) state.idx = state.items.length - 1;

    const dir = direction(pad);
    if (dir) {
      const held = prev.dir === dir;
      if (!held || now >= repeatAt) {
        move(dir);
        repeatAt = now + (held ? REPEAT_RATE : REPEAT_DELAY);
      }
      prev.dir = dir;
    } else {
      prev.dir = null;
    }

    const fired = (i) => btn(pad, i) && !prev.buttons[i];
    if (CONFIRM.some(fired)) activate(); // крестик (A/X) — открыть
    if (fired(1)) goBack();              // B (◯) — назад (фокус на сайте)
    if (!inGame && fired(8)) goBack();   // Select на главной — снять фокус
    if (fired(9)) toggleFullscreen();    // Start — полный экран (фокус на сайте)

    prev.buttons = pad.buttons.map(isPressed);
  }

  /* ---------- события и запуск ---------- */

  window.addEventListener('gamepadconnected', (e) => updateBadge(e.gamepad.id));
  window.addEventListener('gamepaddisconnected', () => updateBadge(null));

  // при возврате из игры — вернуть фокус на ту же карточку
  // (роутер из app.js отрисовал каталог синхронно до этого обработчика)
  window.addEventListener('hashchange', () => {
    state.idx = -1;
    resetHold();
    const m = location.hash.match(/^#\/game\/(.+)$/);
    if (m) {
      // запоминаем игру, открытую любым способом (геймпад, мышь, ссылка)
      try { state.lastGameId = decodeURIComponent(m[1]); } catch { state.lastGameId = m[1]; }
      return;
    }
    if (!state.lastGameId || $('#view-home').hidden) return;
    collect();
    const i = state.items.findIndex((n) => n.dataset && n.dataset.id === state.lastGameId);
    if (i >= 0) focus(i);
  });

  let last = 0;
  function loop(t) {
    if (t - last >= POLL_MS) {
      last = t;
      try { poll(); } catch { /* случайная ошибка не должна убивать цикл опроса */ }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();