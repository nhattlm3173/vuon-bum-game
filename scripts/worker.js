// version and files are inserted by precache.mjs after Vite finishes.
const scope = self.registration.scope
const prefix = 'vuon-bum-' + scope + '-'
const name = prefix + version
const paths = new Set(files.map((path) => new URL(path, scope).href))

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(name)
      .then((cache) => cache.addAll([...paths].map((url) => new Request(url, { cache: 'reload' })))),
  )
})

// Let a release finish its current sessions before switching bundles.
self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((key) => key.startsWith(prefix) && key !== name)
      await Promise.all(old.map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  const url = new URL(e.request.url)
  url.search = ''
  if (url.href === scope) url.pathname += 'index.html'
  if (paths.has(url.href)) {
    e.respondWith(
      caches.open(name).then(async (cache) => (await cache.match(url.href)) || fetch(e.request)),
    )
  }
})
