'use strict';

const CACHE_NAAM = 'voor-vandaag-v3';
const BRONNEN = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './data/voor-vandaag.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/icon-180.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAAM).then((cache) => cache.addAll(BRONNEN))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(
        namen.filter((n) => n !== CACHE_NAAM).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((gecachet) => {
      if (gecachet) return gecachet;
      return fetch(event.request).then((antwoord) => {
        if (antwoord.ok && new URL(event.request.url).origin === self.location.origin) {
          const kopie = antwoord.clone();
          caches.open(CACHE_NAAM).then((cache) => cache.put(event.request, kopie));
        }
        return antwoord;
      });
    })
  );
});
