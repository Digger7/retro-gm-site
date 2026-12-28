/* RETRO//ARCADE — рекламные блоки (монетизация).
 *
 * Конфигурация — web/ads.json (распоряжается только администратор сайта):
 *   enabled — общий выключатель: false полностью отключает рекламу
 *             (блоки скрываются).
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
 *               ТОЛЬКО когда реклама реально показывается (согласие дано);
 *               объявления расставляет Яндекс сам по контенту. Пока
 *               автопозиционирование активно, слоты-заглушки (без html)
 *               не рендерятся — боковые колонки скрываются.
 *
 * Посетитель не может выключить рекламу: кнопки «РЕКЛАМА» в шапке и
 * параметров URL нет — включает и выключает рекламу только администратор
 * через ads.json.
 *
 * Согласие на cookie (js/consent.js): реклама показывается только после
 * «СОГЛАСЕН» («retro-arcade-consent» = 'granted'). До выбора и при отказе
 * ('denied') блоки скрыты — без согласия рекламные сети не показываем. */
(() => {
  'use strict';

  const CONSENT_KEY = 'retro-arcade-consent'; // выбор cookie-баннера (js/consent.js)
  const $ = (sel) => document.querySelector(sel);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const state = {
    configEnabled: true, // выключатель из ads.json
    slots: [],           // слоты из ads.json
    showing: false,      // показывать ли рекламу прямо сейчас
    autoplacement: null, // pageId Яндекс.Автопозиционирования (или null)
    apLoaded: false,     // скрипты РСЯ уже вставлены на страницу
  };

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

  /* Согласие на cookie (js/consent.js): без 'granted' рекламные сети
     не показываем — это требование баннера и политики, а не настройка
     посетителя (выключить рекламу он не может). */
  function consentState() {
    try {
      const v = localStorage.getItem(CONSENT_KEY);
      return v === 'granted' || v === 'denied' ? v : null; // null — выбора ещё нет
    } catch { return null; }
  }

  /* Яндекс.Автопозиционирование: два скрипта РСЯ вставляются один раз —
     только когда реклама реально показывается (согласие дано, enabled
     в ads.json). До согласия скрипты не грузятся: куки рекламной сети не
     устанавливаются (требование cookie-баннера и политики). Уже загруженные
     скрипты выгрузить нельзя: если администратор выключит рекламу в
     ads.json, уже расставленные Яндексом объявления останутся до
     перезагрузки страницы. */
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
    state.showing = state.configEnabled && consentState() === 'granted';
    renderRails();
    if (state.showing) loadAutoplacement();
  }

  /* ---------- события и загрузка ---------- */

  /* Выбор в cookie-баннере (js/consent.js) — перерисовать рекламные
     колонки: «СОГЛАСЕН» включает показ, «ТОЛЬКО НЕОБХОДИМОЕ» скрывает блоки. */
  window.addEventListener('consent:changed', apply);

  async function boot() {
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
    apply();
  }

  boot();
})();
