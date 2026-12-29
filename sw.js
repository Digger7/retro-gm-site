/* RETRO//ARCADE — service worker: сайт и уже посещённые игры работают офлайн.
   Стратегия: кэш в приоритете — оболочка отдаётся мгновенно, даже если канал
   до CDN нестабилен и соединения виснут; свежая версия подтягивается в фоне
   и подставится при следующем открытии. Первый визит (кэш пуст) — сеть с
   таймаутом: лучше быстрый отказ/кэш, чем вечное зависание.
   Расположен в корне сайта — его область охвата (scope) покрывает весь сайт,
   включая лендинги /game/<id>/ и файлы /games/. */
'use strict';

const CACHE = 'retro-arcade-v6';

/* Таймаут сетевого запроса: канал бывает нестабильным — соединения могут
   висеть минутами. Вместо вечного ожидания берём кэш (или быстрый отказ). */
const NET_TIMEOUT_MS = 4000;

/* Оболочка сайта — кэшируется при установке, чтобы главная открывалась офлайн.
   Пути относительные: SW работает и в корне домена, и на подпути (Pages). */
const SHELL = [
  './',
  'index.html',
  'privacy.html',
  'css/style.css',
  'fonts/fonts.css',
  'js/app.js',
  'js/ads.js',
  'js/consent.js',
  'js/support.js',
  'js/gamepad.js',
  'js/touchpad.js',
  'js/pwa.js',
  'manifest.webmanifest',
  'favicon.svg',
  'sections.json',
];

self.addEventListener('install', (event) => {
  /* Нестабильный канал: кладём в кэш по одному, КАЖДОМУ файлу — с таймаутом
     (cache.add без таймаута может виснуть и заблокировать установку),
     недоступность файла не считаем фатальной. */
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(SHELL.map((p) => precacheFile(cache, p)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  // убираем кэши прошлых версий
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Сетевой запрос с таймаутом: прерываем висющие соединения, чтобы не
   блокировать страницу навсегда. */
function fetchWithTimeout(req) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), NET_TIMEOUT_MS);
  return fetch(req, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

/* Один файл в прекэш: с таймаутом, ошибка не фатальна. */
function precacheFile(cache, path) {
  return fetchWithTimeout(new Request(path))
    .then((res) => (res && res.ok ? cache.put(new Request(path), res) : null))
    .catch(() => null);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch { return; }
  if (url.origin !== self.location.origin) return; // внешние ресурсы не трогаем

  /* Stale-while-revalidate: отдаём кэш немедленно, а в фоне обновляем его.
     Нестабильный канал больше не блокирует страницу — она грузится из кэша
     за миллисекунды, а свежая версия применится при следующем открытии. */
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const refresh = fetchWithTimeout(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => null);

      if (hit) {
        // кэш есть — отвечаем им сразу, сеть обновляем в фоне
        event.waitUntil(refresh.then(() => undefined));
        return hit;
      }
      // кэша нет (первый визит или офлайн) — ждём сеть (с таймаутом)
      return refresh.then((res) => {
        if (res) return res;
        // сеть недоступна и кэша нет: для навигации — оболочка, иначе — ошибка
        if (req.mode === 'navigate') {
          return caches.match('index.html', { ignoreSearch: true })
            .then((shell) => shell || Response.error());
        }
        return Response.error();
      });
    })
  );
});