/* RETRO//ARCADE — регистрация service worker (офлайн + установка на домашний экран).
   Путь относительный: SW лежит рядом с корнем сайта — работает и в корне
   домена, и на подпути GitHub Pages (owner.github.io/repo/). */
(() => {
  'use strict';

  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {
      /* нет SW (file://, старый браузер) — сайт работает и так */
    });
  });
})();