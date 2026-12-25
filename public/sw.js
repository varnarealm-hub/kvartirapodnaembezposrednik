// Пази черупката на сайта, за да се отваря и в асансьора. Обявите и съобщенията идват винаги пресни.
const V = 'vhod-b-5720362ac8'
const HOME = new URL('./', self.registration.scope).href
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.add(HOME)).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('vhod-b-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const r = e.request
  const u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin) return
  if (r.mode === 'navigate') return e.respondWith(fetch(r).then((x) => { if (x.ok && u.origin + u.pathname === HOME) { const copy = x.clone(); caches.open(V).then((c) => c.put(HOME, copy)) } return x }).catch(() => caches.match(HOME)))
  if (u.pathname.includes('/assets/')) e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((x) => { if (x.ok) { const copy = x.clone(); caches.open(V).then((c) => c.put(r, copy)) } return x })))
})
