/* RETRO//ARCADE — согласие на cookie (152-ФЗ).
 *
 * Баннер появляется ТОЛЬКО когда реклама включена (ads.json: enabled !== false):
 * рекламные блоки и код рекламной сети устанавливают cookie и обрабатывают
 * данные — это обработка персональных данных, для которой нужно согласие.
 * Когда реклама выключена глобально, cookie у рекламных сетей нет — баннер не
 * показываем (иначе текст был бы неправдой).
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
        <a href="privacy.html">в политике конфиденциальности</a>.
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
    /* Реклама выключена глобально? Тогда cookie у рекламных сетей не
       устанавливаются — баннер не нужен. Конфиг недоступен — тоже не
       показываем (не можем судить). */
    let adsEnabled = false;
    try {
      const res = await fetch('ads.json', { cache: 'no-store' });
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
