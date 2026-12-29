/* RETRO//ARCADE — фронтенд.
   Каталог берётся из двух источников (по порядку):
     1. games.json — статический каталог, который генерирует build.py
        (статик-хостинг: Cloudflare Pages, GitHub Pages и т.п.);
     2. /api/games — живой сканер server.py (локальная разработка: новая
        игра появляется сразу после добавления папки, без перезапуска). */
(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);

  const state = {
    games: [],
    sections: [],
    activeSection: null, // id раздела или null (= «все»)
    query: '',
    loaded: false,
  };

  /* ---------- утилиты ---------- */

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const norm = (s) => String(s ?? '').trim().toLowerCase();

  /* Загрузка JSON с повторными попытками. Канал до CDN бывает нестабильным:
     долгие передачи обрываются. Сетевую ошибку и 5xx ретраим (с паузой),
     4xx — не ретраим (смысла нет; например локальный фолбэк на /api/games). */
  async function fetchJSON(url, retries = 2) {
    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        // таймаут: канал бывает «рваным» — соединения виснут; лучше быстрый
        // отказ/ретрай, чем вечное зависание страницы
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4000);
        let res;
        try {
          res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
        } finally {
          clearTimeout(timer);
        }
        if (!res.ok) {
          const err = new Error(`HTTP ${res.status}`);
          err.httpStatus = res.status;
          throw err;
        }
        return res.json();
      } catch (e) {
        lastErr = e;
        if (e.httpStatus && e.httpStatus < 500) throw e;  // 4xx — сразу, без ретраев
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }
    }
    throw lastErr;
  }

  /* Раздел игры: поиск по id или названию (регистр не важен).
     Неизвестный раздел — динамический, с цветом по умолчанию. */
  function sectionOf(game) {
    const key = norm(game.section);
    const known = state.sections.find(
      (s) => norm(s.id) === key || norm(s.name) === key
    );
    return known || {
      id: key || 'other',
      name: game.section || 'Разное',
      icon: '★',
      color: '#ffffff',
    };
  }

  /* Разделы, в которых есть игры: сначала из sections.json, потом новые. */
  function sectionsWithGames() {
    const out = [];
    const seen = new Set();
    for (const s of state.sections) {
      const count = state.games.filter((g) => sectionOf(g).id === s.id).length;
      if (count > 0) { out.push({ ...s, count }); seen.add(s.id); }
    }
    for (const g of state.games) {
      const s = sectionOf(g);
      if (!seen.has(s.id)) {
        seen.add(s.id);
        out.push({ ...s, count: state.games.filter((x) => sectionOf(x).id === s.id).length });
      }
    }
    return out;
  }

  function filteredGames() {
    const q = norm(state.query);
    return state.games.filter((g) => {
      if (state.activeSection && sectionOf(g).id !== state.activeSection) return false;
      if (!q) return true;
      const hay = [g.title, g.description, g.author, g.section, ...(g.tags || [])]
        .map(norm).join(' ');
      return hay.includes(q);
    });
  }

  /* ---------- рендер ---------- */

  function renderSections() {
    const nav = $('#sections');
    const pills = [`
      <button type="button" class="pill ${state.activeSection === null ? 'active' : ''}"
              data-section="" style="--sc:#00ffff">
        ВСЕ <span class="count">${state.games.length}</span>
      </button>`];
    for (const s of sectionsWithGames()) {
      pills.push(`
      <button type="button" class="pill ${state.activeSection === s.id ? 'active' : ''}"
              data-section="${esc(s.id)}" style="--sc:${esc(s.color)}">
        <span aria-hidden="true">${esc(s.icon)}</span> ${esc(s.name)}
        <span class="count">${s.count}</span>
      </button>`);
    }
    nav.innerHTML = pills.join('');
  }

  function cardHTML(g) {
    const s = sectionOf(g);
    const initial = esc((g.title || '?').trim().charAt(0).toUpperCase());
    const art = g.cover
      ? `<img src="${esc(g.cover)}" alt="" loading="lazy">`
      : `<div class="ph" aria-hidden="true">
           <span class="ph-letter">${initial}</span>
           <span class="ph-48k">48K</span>
         </div>`;

    const meta = [];
    if (g.players) meta.push(`<span class="chip">${esc(g.players)} игрок(а)</span>`);
    for (const t of (g.tags || []).slice(0, 3)) meta.push(`<span class="chip">${esc(t)}</span>`);
    if (g.warning) {
      meta.push(`<span class="chip warn" title="${esc(g.warning)}">descr.json: ошибка</span>`);
    }

    return `
      <article class="card" style="--sc:${esc(s.color)}" data-id="${esc(g.id)}"
               tabindex="0" role="button" aria-label="Играть в ${esc(g.title)}">
        <div class="card-art">${art}</div>
        <div class="card-body">
          <div class="card-top">
            <h3>${esc(g.title)}</h3>
            ${g.year ? `<span class="year">${esc(g.year)}</span>` : ''}
          </div>
          ${g.description ? `<p class="card-desc">${esc(g.description)}</p>` : ''}
          <div class="card-meta">
            <span class="chip sect">${esc(s.icon)} ${esc(s.name)}</span>
            ${meta.join('')}
          </div>
          <div class="card-play">ИГРАТЬ ▶</div>
        </div>
      </article>`;
  }

  function renderGrid() {
    const grid = $('#grid');
    if (state.games.length === 0) {
      grid.innerHTML = `
        <div class="state">
          БИБЛИОТЕКА ПУСТА<span class="cursor blink" aria-hidden="true"></span>
          <span class="hint">Добавьте игру: папку в games/ с html-файлом и descr.json —
          и она появится здесь. Подробно — в README.md проекта.</span>
        </div>`;
      return;
    }
    const games = filteredGames();
    if (games.length === 0) {
      grid.innerHTML = `
        <div class="state">
          НИЧЕГО НЕ НАЙДЕНО<span class="cursor blink" aria-hidden="true"></span>
          <span class="hint">Попробуйте другой запрос или снимите фильтр раздела.</span>
        </div>`;
      return;
    }
    grid.innerHTML = games.map(cardHTML).join('');
  }

  function renderStats() {
    $('#stats').innerHTML =
      `ИГР: ${state.games.length} · РАЗДЕЛОВ: ${sectionsWithGames().length}` +
      `<span class="cursor blink" aria-hidden="true"></span>`;
  }

  /* ---------- страница игры ---------- */

  function showGame(id) {
    if (pseudoFs) setPseudoFs(false);
    $('#view-home').hidden = true;
    $('#view-game').hidden = false;
    window.scrollTo({ top: 0 });

    const g = state.games.find((x) => x.id === id);
    const iframe = $('#game-iframe');
    const info = $('#game-info');

    if (!g) {
      document.title = 'Игра не найдена — RETRO//ARCADE';
      $('#game-title').textContent = 'ИГРА НЕ НАЙДЕНА';
      iframe.removeAttribute('src');
      info.innerHTML = `
        <div class="info-box" style="grid-column: 1 / -1">
          <p>Игра «${esc(id)}» не найдена. Возможно, её папку удалили или переименовали.</p>
          <p><a href="#/">◄ Вернуться в каталог</a></p>
        </div>`;
      return;
    }

    const s = sectionOf(g);
    document.title = `${g.title} — RETRO//ARCADE`;
    $('#game-title').textContent = g.title;
    $('#game-frame').style.setProperty('--sc', s.color);
    if (iframe.getAttribute('src') !== g.html) iframe.setAttribute('src', g.html);

    const rows = [`<dt>РАЗДЕЛ</dt><dd>${esc(s.icon)} ${esc(s.name)}</dd>`];
    if (g.author) rows.push(`<dt>АВТОР</dt><dd>${esc(g.author)}</dd>`);
    if (g.year) rows.push(`<dt>ГОД</dt><dd>${esc(g.year)}</dd>`);
    if (g.players) rows.push(`<dt>ИГРОКОВ</dt><dd>${esc(g.players)}</dd>`);
    if ((g.tags || []).length) {
      rows.push(`<dt>ТЕГИ</dt><dd><span class="tags">${
        g.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')
      }</span></dd>`);
    }

    info.innerHTML = `
      <div class="info-box">
        <h4>ОПИСАНИЕ</h4>
        <p>${esc(g.description) || 'Описание не указано.'}</p>
        ${g.controls ? `<h4 style="margin-top:16px">УПРАВЛЕНИЕ</h4>
          <p class="controls">${esc(g.controls)}</p>` : ''}
        ${g.warning ? `<p style="color:#ff8080">⚠ ${esc(g.warning)}</p>` : ''}
      </div>
      <div class="info-box">
        <h4>ДЕТАЛИ</h4>
        <dl>${rows.join('')}</dl>
      </div>`;
  }

  function showHome() {
    if (pseudoFs) setPseudoFs(false);
    $('#view-game').hidden = true;
    $('#view-home').hidden = false;
    $('#game-iframe').removeAttribute('src'); // остановить игру и её звук
    document.title = 'RETRO//ARCADE — ретро-агрегатор игр';
    renderSections();
    renderGrid();
    renderStats();
  }

  /* ---------- маршрутизация (hash) ---------- */

  function route() {
    let m = null;
    try {
      m = location.hash.match(/^#\/game\/(.+)$/);
    } catch { /* некорректный hash — на главную */ }
    if (m) {
      let id;
      try { id = decodeURIComponent(m[1]); } catch { id = m[1]; }
      showGame(id);
    } else {
      showHome();
    }
  }

  window.addEventListener('hashchange', () => { if (state.loaded) route(); });

  /* ---------- события ---------- */

  // клик и Enter/Space на карточках
  const openCard = (e) => {
    const card = e.target.closest('.card');
    if (card) location.hash = `#/game/${encodeURIComponent(card.dataset.id)}`;
  };
  $('#grid').addEventListener('click', openCard);
  $('#grid').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(e); }
  });

  // фильтр по разделам
  $('#sections').addEventListener('click', (e) => {
    const pill = e.target.closest('.pill');
    if (!pill) return;
    state.activeSection = pill.dataset.section || null;
    renderSections();
    renderGrid();
  });

  // поиск
  $('#search').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderGrid();
  });

  // назад и полный экран
  $('#back-btn').addEventListener('click', () => { location.hash = '#/'; });

  // Разворот на весь экран — отдельная кнопка ⛶ в левом верхнем углу экрана игры
  // (геймпад может нажать её, когда фокус на сайте; внутри игры контроллер
  // принадлежит игре) или Start на геймпаде при фокусе на сайте.
  // На iPhone/iPad Safari у обычных элементов нет requestFullscreen —
  // для них есть полноэкранный CSS-режим (класс pseudo-fs поверх страницы).
  const fsBtn = $('#fs-btn');
  const frame = $('#game-frame');
  let pseudoFs = false;
  const fsOn = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement || pseudoFs);
  const setPseudoFs = (on) => {
    pseudoFs = on;
    frame.classList.toggle('pseudo-fs', on);
    document.documentElement.classList.toggle('fs-locked', on);
    syncFsBtn();
  };
  const syncFsBtn = () => {
    const on = fsOn();
    fsBtn.textContent = on ? '✕' : '⛶';
    fsBtn.title = on ? 'Выйти из полного экрана' : 'На весь экран';
    fsBtn.setAttribute('aria-label', on ? 'Выйти из полного экрана' : 'Развернуть на весь экран');
  };
  const exitFs = () => {
    if (pseudoFs) { setPseudoFs(false); return; }
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  };
  fsBtn.addEventListener('click', () => {
    if (fsOn()) { exitFs(); return; }
    const req = frame.requestFullscreen || frame.webkitRequestFullscreen;
    if (!req) { setPseudoFs(true); return; }
    try {
      const p = req.call(frame);
      if (p && typeof p.catch === 'function') p.catch(() => setPseudoFs(true));
    } catch {
      setPseudoFs(true);
    }
  });
  const onFsChange = () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (pseudoFs) { pseudoFs = false; frame.classList.remove('pseudo-fs'); document.documentElement.classList.remove('fs-locked'); }
    }
    syncFsBtn();
  };
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pseudoFs) { e.preventDefault(); setPseudoFs(false); }
  });
  syncFsBtn();

  // Клавиатура внутри iframe: по умолчанию фокус остаётся на родительской
  // странице, и клавиши игры «не работают». Забираем фокус при загрузке игры,
  // а клик внутри окна игры возвращает его ей же (даже если игра отменяет
  // событие own-обработчиком).
  const iframe = $('#game-iframe');
  iframe.addEventListener('load', () => {
    try {
      iframe.focus();
      const doc = iframe.contentDocument;
      if (doc && !doc.__retroFocusNet) {
        doc.__retroFocusNet = true;
        doc.addEventListener('pointerdown', () => { try { iframe.focus(); } catch { /* ignore */ } }, true);
      }
    } catch { /* iframe недоступен — не страшно */ }
  });

  // Удержание Select (⌂) на сенсорном геймпаде игры — выход в каталог.
  // Тот же жест, что Share/Back на контроллере (js/gamepad.js).
  window.addEventListener('message', (e) => {
    if (e.source !== iframe.contentWindow) return;
    if (e.data && e.data.type === 'retro-arcade:exit') location.hash = '#/';
  });

  /* ---------- загрузка ---------- */

  async function boot() {
    // анимация «полос загрузки», пока идёт запрос
    const dots = ['▒  ', '▒▒ ', '▒▒▒'];
    let i = 0;
    const dotTimer = setInterval(() => {
      const el = $('#load-dots');
      if (!el) return clearInterval(dotTimer);
      el.textContent = dots[i++ % dots.length];
    }, 350);

    try {
      const [sections, games] = await Promise.all([
        fetchJSON('sections.json'),
        // статик-хостинг: games.json из сборки; локально его нет → /api/games
        fetchJSON('games.json').catch(() => fetchJSON('/api/games')),
      ]);
      state.sections = Array.isArray(sections) ? sections : [];
      state.games = Array.isArray(games) ? games : [];
      state.loaded = true;
      route();
    } catch {
      state.loaded = true;
      $('#stats').textContent = 'ОШИБКА ЗАГРУЗКИ';
      $('#grid').innerHTML = `
        <div class="state error">
          СЕРВЕР НЕ ОТВЕЧАЕТ<span class="cursor blink" aria-hidden="true"></span>
          <span class="hint">Запустите сервер в папке сайта: <b>python3 server.py</b> —
          и откройте http://localhost:8000. Сайт не работает напрямую по file://,
          потому что браузер не может сканировать папку games/.</span>
        </div>`;
    } finally {
      clearInterval(dotTimer);
    }
  }

  boot();
})();