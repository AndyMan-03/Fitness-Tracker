// Offline support: pages are network-first (so updates arrive), assets are cache-first.
const CACHE = 'repwise-v1';
// Exercise photos are too big to precache; they're cached as you view them and kept across updates.
const PHOTO_CACHE = 'repwise-photos';
const scope = self.registration.scope;
const PRECACHE = [];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([scope, ...PRECACHE.map((f) => scope + f)])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PHOTO_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((res) => { caches.open(CACHE).then((c) => c.put(scope, res.clone())); return res; })
        .catch(() => caches.match(scope)),
    );
    return;
  }
  const cache = request.url.includes('/library/photos/') ? PHOTO_CACHE : CACHE;
  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(cache).then((c) => c.put(request, copy)); }
      return res;
    })),
  );
});

// Workout reminders sent by the send-reminders edge function.
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(data.title || 'Fitness Tracker', { body: data.body || '', icon: scope + 'logo192.png', badge: scope + 'logo192.png' }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow(scope))));
});
