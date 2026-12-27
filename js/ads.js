/* RETRO//ARCADE — рекламные блоки (монетизация).
 *
 * Конфигурация — web/ads.json:
 *   enabled — общий выключатель: false полностью отключает рекламу
 *             (слоты и кнопку «РЕКЛАМА» в шапке скрываются).
 *   slots   — массив слотов:
 *     rail    — «left» или «right»: боковая колонка для слота;
 *     format  — размер заглушки, например «300x250», «300x600»;
 *     label   — надпись в центре заглушки (по умолчанию «РЕКЛАМА»);
 *     caption — подпись под надписью (по умолчанию — format);
 *     link    — необязательная ссылка заглушки;
 *     html    — если задано, слот рендерит этот HTML как есть:
 *               картинка баннера, iframe или код рекламной сети.
 *   autoplacement.pageId — Яндекс.Автопозиционирование (номер блока). Если
 *               задан, скрипты РСЯ (context.js + ap-loader.js) грузятся
 *               ТОЛЬКО когда реклама реально показывается (согласие дано и
 *               включатель ВКЛ); объявления расставляет Яндекс сам по
 *               контенту. Пока автопозиционирование активно, слоты-заглушки
 *               (без html) не рендерятся — боковые колонки скрываются.
 *
 * Настройка пользователя: кнопка «РЕКЛАМА: ВКЛ/ВЫКЛ» в шапке и параметр
 * ?ads=on|off в URL. Выбор сохраняется в localStorage («retro-arcade-ads»),
 * поэтому реклама остаётся выключенной после перезагрузки страницы.
 * Параметр URL применяется один раз: выбор пишется в localStorage,
 * а сам параметр убирается из адреса.
 *
 * Согласие на cookie (js/consent.js): реклама показывается только после
 * «СОГЛАСЕН» («retro-arcade-consent» = 'granted'). До выбора и при отказе
 * ('denied') блоки скрыты и кнопка «РЕКЛАМА» в шапке тоже — без согласия
 * рекламные сети не показываем, включатель отказ не отменяет. */
(() => {
  'use strict';

  const LS_KEY = 'retro-arcade-ads';
  const CONSENT_KEY = 'retro-arcade-consent'; // выбор cookie-баннера (js/consent.js)
  const $ = (sel) => document.querySelector(sel);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const state = {
    configEnabled: true, // выключатель из ads.json
    slots: [],           // слоты из ads.json
    userOn: true,        // желание пользователя (кнопка / URL / localStorage)
    showing: false,      // показывать ли рекламу прямо сейчас
    autoplacement: null, // pageId Яндекс.Автопозиционирования (или null)
    apLoaded: false,     // скрипты РСЯ уже вставлены на страницу
  };

  /* ---------- хранилище настройки ---------- */

  const readLS = () => { try { return localStorage.getItem(LS_KEY); } catch { return null; } };
  const writeLS = (v) => { try { localStorage.setItem(LS_KEY, v); } catch { /* приватный режим — не страшно */ } };

  function urlParam() {
    try {
      const v = new URLSearchParams(location.search).get('ads');
      return v === 'on' || v === 'off' ? v : null;
    } catch { return null; }
  }

  /* Приоритет: ?ads=… в URL (разово, см. boot) > сохранённый выбор в
      localStorage > default из ads.json */
  function resolveUserOn(configEnabled) {
    const fromLS = readLS();
    if (fromLS === 'on' || fromLS === 'off') return fromLS === 'on';
    return configEnabled;
  }

  /* ---------- рендер ---------- */

  function slotHTML(slot) {
    // Свой код рекламы (баннер, iframe, рекламная сеть) — вставляется как есть.
    if (slot && typeof slot.html === 'string' && slot.html.trim()) return slot.html;

    const format = String(slot?.format ?? '300x250');
    const [rawW, rawH] = format.split(/[x×]/i);
    const w = /^\d+$/.test(rawW) ? Number(rawW) : 300;
    const h = /^\d+$/.test(rawH) ? Number(rawH) : 250;
    const label = String(slot?.label ?? '').trim() || 'РЕКЛАМА';
    const caption = String(slot?.caption ?? '').trim() || `${w}×${h}`;
    const link = slot?.link
      ? ` href="${esc(slot.link)}" target="_blank" rel="noopener sponsored"`
      : '';
    const tag = slot?.link ? 'a' : 'div';
    return `
      <${tag} class="ad-slot"${link} style="--ad-h:${h}px" aria-label="${esc(label)}">
        <span class="ad-tag" aria-hidden="true">AD</span>
        <span class="ad-label">${esc(label)}</span>
        <span class="ad-caption">${esc(caption)}</span>
      </${tag}>`;
  }

  function renderRails() {
    const layout = $('.page-layout');
    const rails = { left: $('#ad-rail-left'), right: $('#ad-rail-right') };
    for (const rail of Object.values(rails)) {
      if (!rail) continue;
      rail.innerHTML = '';
      rail.hidden = true;
    }

    let leftCount = 0;
    let rightCount = 0;
    if (state.showing) {
      /* Заглушки (слот без html) скрываем, когда активно автопозиционирование:
         реальную рекламу расставляет Яндекс, пустые рамки «РЕКЛАМА» не нужны.
         Слоты со своим кодом (html) рендерятся всегда — их ставит владелец. */
      const hidePlaceholders = !!state.autoplacement;
      for (const slot of state.slots) {
        if (!slot || typeof slot !== 'object') continue;
        const hasHtml = typeof slot.html === 'string' && slot.html.trim();
        if (!hasHtml && hidePlaceholders) continue;
        const rail = slot.rail === 'right' ? rails.right : rails.left;
        if (!rail) continue;
        rail.insertAdjacentHTML('beforeend', slotHTML(slot));
        if (rail === rails.left) leftCount += 1; else rightCount += 1;
      }
    }
    if (rails.left && leftCount > 0) rails.left.hidden = false;
    if (rails.right && rightCount > 0) rails.right.hidden = false;

    /* Боковые треки сетки появляются только у колонок со слотами —
       иначе скрытая колонка всё равно резервирует 300px и верстка едет. */
    if (layout) {
      layout.classList.toggle('has-left', leftCount > 0);
      layout.classList.toggle('has-right', rightCount > 0);
    }
  }

  /* Согласие на cookie (js/consent.js) приоритетнее кнопки «РЕКЛАМА»:
     без 'granted' рекламные сети не показываем и включатель скрываем. */
  function consentState() {
    try {
      const v = localStorage.getItem(CONSENT_KEY);
      return v === 'granted' || v === 'denied' ? v : null; // null — выбора ещё нет
    } catch { return null; }
  }

  function renderToggle() {
    const btn = $('#ads-toggle');
    if (!btn) return;
    // Кнопки нет, если рекламой распорядился сайт (enabled: false в
    // ads.json) или согласия на cookie ещё нет/отказ — включать нельзя.
    btn.hidden = !state.configEnabled || consentState() !== 'granted';
    if (btn.hidden) return;
    btn.textContent = state.userOn ? '📺 РЕКЛАМА: ВКЛ' : '📺 РЕКЛАМА: ВЫКЛ';
    btn.setAttribute('aria-pressed', String(state.userOn));
    btn.title = state.userOn
      ? 'Реклама показывается — нажмите, чтобы отключить рекламные блоки'
      : 'Реклама отключена — нажмите, чтобы снова показывать рекламные блоки';
  }

  /* Яндекс.Автопозиционирование: два скрипта РСЯ вставляются один раз —
      только когда реклама реально показывается (согласие дано, включатель
      ВКЛ). До согласия скрипты не грузятся: куки рекламной сети не
      устанавливаются (требование cookie-баннера и политики). Уже загруженные
      скрипты выгрузить нельзя — «РЕКЛАМА: ВЫКЛ» скрывает слоты, но уже
      расставленные Яндексом объявления останутся до перезагрузки страницы. */
  function loadAutoplacement() {
    if (!state.autoplacement || state.apLoaded) return;
    state.apLoaded = true;
    const ctx = document.createElement('script');
    ctx.src = 'https://yandex.ru/ads/system/context.js';
    ctx.async = true;
    document.head.appendChild(ctx);
    const loader = document.createElement('script');
    loader.src = 'https://yandex.ru/ads/system/ap-loader.js';
    loader.async = true;
    loader.setAttribute('data-page-id', state.autoplacement);
    document.head.appendChild(loader);
  }

  function apply() {
    state.showing = state.configEnabled && state.userOn && consentState() === 'granted';
    renderToggle();
    renderRails();
    if (state.showing) loadAutoplacement();
  }

  /* ---------- события и загрузка ---------- */

  $('#ads-toggle')?.addEventListener('click', () => {
    state.userOn = !state.userOn;
    writeLS(state.userOn ? 'on' : 'off');
    apply();
  });

  /* Выбор в cookie-баннере (js/consent.js) — перерисовать рекламу и кнопку:
     «СОГЛАСЕН» включает показ, «ТОЛЬКО НЕОБХОДИМОЕ» скрывает блоки и кнопку. */
  window.addEventListener('consent:changed', () => {
    state.userOn = resolveUserOn(state.configEnabled);
    apply();
  });

  async function boot() {
    /* ?ads=on|off — разовое переопределение: сохраняем выбор в localStorage
       и убираем параметр из URL, чтобы перезагрузка не отменяла его. */
    const fromUrl = urlParam();
    if (fromUrl) {
      writeLS(fromUrl);
      try {
        const url = new URL(location.href);
        url.searchParams.delete('ads');
        history.replaceState(null, '', url.toString());
      } catch { /* file:// или старый браузер — не страшно */ }
    }

    try {
      const res = await fetch('ads.json', { cache: 'no-store' });
      if (res.ok) {
        const cfg = await res.json();
        if (cfg && typeof cfg === 'object') {
          state.configEnabled = cfg.enabled !== false; // без поля — реклама включена
          state.slots = Array.isArray(cfg.slots) ? cfg.slots : [];
          const ap = cfg.autoplacement;
          state.autoplacement = ap && ap.pageId != null && String(ap.pageId).trim()
            ? String(ap.pageId).trim()
            : null;
        }
      }
    } catch { /* конфига нет — реклама не показывается */ }
    state.userOn = resolveUserOn(state.configEnabled);
    apply();
  }

  boot();
})();
