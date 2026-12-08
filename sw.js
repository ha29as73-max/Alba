/* Alba service worker: كاش للواجهة + إشعارات (محلية و Web Push) */
const VER = 'alba-v2';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/badge-96.png', '/notif-image.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(VER).then(c => c.put('/index.html', cp)); return res; }).catch(() => caches.match('/index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(h => h || fetch(r).then(res => { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); return res; })));
});

function show(d) {
  d = d || {};
  const vib = d.vibrate === false ? [] : (d.call ? [500, 200, 500, 200, 500, 200, 500, 200, 500] : [150, 80, 150]);
  return self.registration.showNotification(d.title || 'Alba', {
    body: d.body || '', icon: '/icon-192.png', badge: '/badge-96.png',
    image: d.image || undefined, tag: d.tag || undefined, renotify: !!d.tag,
    vibrate: vib, requireInteraction: !!d.call, data: { url: d.url || '/' }, dir: 'rtl', lang: 'ar'
  });
}
self.addEventListener('message', e => { if (e.data && e.data.type === 'notify') e.waitUntil(show(e.data)); });
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { d = { body: e.data && e.data.text() }; }
  // إن كان التطبيق مفتوحاً أمام المستخدم لا نزعجه بإشعار (عدا المكالمات)
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    if (!d.call && cs.some(c => c.visibilityState === 'visible' && c.focused)) return;
    return show(d);
  }));
});
self.addEventListener('pushsubscriptionchange', e => { e.waitUntil(self.clients.matchAll({ includeUncontrolled: true }).then(cs => cs.forEach(c => c.postMessage({ type: 'resub' })))); });
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ('focus' in c) { c.postMessage({ type: 'open', url }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
