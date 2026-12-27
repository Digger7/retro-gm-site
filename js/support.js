/* RETRO//ARCADE — кнопка «поддержать проект» (донат) в шапке.
   Конфигурация — web/support.json: enabled, label, url.
   Пока url пуст или enabled=false — кнопка не показывается. */
(() => {
  'use strict';

  fetch('support.json', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((cfg) => {
      if (!cfg || cfg.enabled === false || !cfg.url) return;
      const link = document.getElementById('support-link');
      if (!link) return;
      link.href = cfg.url;
      if (cfg.label) link.textContent = cfg.label;
      link.hidden = false;
    })
    .catch(() => { /* support.json нет — кнопки нет, это нормально */ });
})();