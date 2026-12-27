/* RETRO//ARCADE — согласие на cookie (152-ФЗ).
 *
 * Баннер появляется ТОЛЬКО когда реклама включена (ads.json: enabled !== false)
 * и выбор ещё не сделан: рекламные блоки и код рекламной сети устанавливают
 * cookie и обрабатывают данные — это обработка персональных данных, для
 * которой нужно согласие. Яндекс.Метрика триггером не является: счётчик
 * подключён для всех посетителей сразу (index/лендинги), баннер под него
 * не показываем. Когда реклама выключена глобально, баннера нет — куки у
 * рекламных сетей не появляется (иначе текст был бы неправдой).
 * Корень сайта берём из src скрипта — ads.json и ссылка на политику
 * резолвятся одинаково и на подпути.
 *
 * Выбор сохраняется в localStorage «retro-arcade-consent»:
 *   'granted' — согласие дано, реклама показывается (настройка «РЕКЛАМА»
 *               в шапке работает как раньше);
 *   'denied'  — отказ: рекламные блоки и кнопка «РЕКЛАМА» скрыты (см. js/ads.js).
 * После выбора баннер больше не показывается; ?consent=reset — сбросить
 * выбор и показать баннер заново (для отладки и для посетителя, который
 * хочет передумать).
 *
 * При выборе js/consent.js отправляет событие «consent:changed» —
 * js/ads.js перерисовывает рекламные колонки и кнопку в шапке. */
(() => {
  'use strict';

  const LS_KEY = 'retro-arcade-consent';

  /* Корень сайта из src самого скрипта: на главной это origin, на лендингах
     /game/<id>/ — тот же origin (+ префикс подпути). Нужно, чтобы резолвить
     ads.json и privacy.html одинаково с любой страницы. */
  const SITE_ROOT = (() => {
    try {
      const src = document.currentScript && document.currentScript.src;
      if (!src) return '';
      const i = src.lastIndexOf('/js/');
      return i >= 0 ? src.slice(0, i) : '';
    } catch { return ''; }
  })();

  const readLS = () => { try { return localStorage.getItem(LS_KEY); } catch { return null; } };
  const writeLS = (v) => { try { localStorage.setItem(LS_KEY, v); } catch { /* приватный режим — не страшно */ } };
  const clearLS = () => { try { localStorage.removeItem(LS_KEY); } catch { /* — */ } };

  /* ?consent=reset — разовый сброс выбора: убираем параметр из URL. */
  try {
    const p = new URLSearchParams(location.search).get('consent');
    if (p === 'reset') {
      clearLS();
      const url = new URL(location.href);
      url.searchParams.delete('consent');
      history.replaceState(null, '', url.toString());
    }
  } catch { /* file:// или старый браузер — не страшно */ }

  const notify = (consent) => {
    window.dispatchEvent(new CustomEvent('consent:changed', { detail: { consent } }));
  };

  function showBanner() {
    const bar = document.createElement('div');
    bar.className = 'cookie-banner';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Файлы cookie и реклама');
    bar.innerHTML = `
      <p class="cookie-text">
        Сайт использует файлы cookie: рекламная сеть устанавливает свои
        cookie для показа рекламы. Подробности —
        <a href="${SITE_ROOT}/privacy.html">в политике конфиденциальности</a>.
      </p>
      <div class="cookie-actions">
        <button class="btn" id="cookie-accept" type="button">СОГЛАСЕН</button>
        <button class="btn btn-ghost" id="cookie-decline" type="button">ТОЛЬКО НЕОБХОДИМОЕ</button>
      </div>`;
    document.body.appendChild(bar);

    bar.querySelector('#cookie-accept').addEventListener('click', () => {
      writeLS('granted');
      bar.remove();
      notify('granted');
    });
    bar.querySelector('#cookie-decline').addEventListener('click', () => {
      writeLS('denied');
      bar.remove();
      notify('denied');
    });
  }

  async function boot() {
    /* Реклама выключена глобально? Тогда куки у рекламных сетей не
       устанавливаются — баннер не нужен. Конфиг недоступен — тоже не
       показываем (не можем судить). */
    let adsEnabled = false;
    try {
      const res = await fetch(`${SITE_ROOT}/ads.json`, { cache: 'no-store' });
      if (res.ok) {
        const cfg = await res.json();
        adsEnabled = !!(cfg && typeof cfg === 'object' && cfg.enabled !== false);
      }
    } catch { return; }
    if (!adsEnabled) return;

    const saved = readLS();
    if (saved === 'granted' || saved === 'denied') return; // выбор уже есть
    showBanner();
  }

  boot();
})();
