// Fa aprire l'app anche senza rete. I dati li tiene l'app stessa (src/lib/offline.ts).
const CACHE = 'countdown-esami-v1'
const PAGE = new URL('./', self.location).href
const ICONS = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].map((f) => PAGE + f)
const ASSETS = PAGE + 'assets/'

/** Salva la pagina insieme ai suoi file (prima i file: una pagina salvata deve funzionare). */
async function savePage(res) {
  const cache = await caches.open(CACHE)
  const html = await res.clone().text()
  const files = [...html.matchAll(/(?:src|href)="([^"]*assets\/[^"]+)"/g)].map((m) => new URL(m[1], PAGE).href)
  for (const file of files) if (!(await cache.match(file))) await cache.add(file)
  await cache.put(PAGE, res)
  for (const old of await cache.keys()) {
    if (old.url.startsWith(ASSETS) && !files.includes(old.url)) await cache.delete(old)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(ICONS)
      await savePage(await fetch(PAGE, { cache: 'no-cache' }))
      self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name)
      await self.clients.claim()
    })(),
  )
})

/** Pagina: prima la rete (così si è aggiornati), la copia se manca o è troppo lenta. */
function page(event) {
  const network = fetch(PAGE, { cache: 'no-cache' })
  event.waitUntil(network.then((res) => (res.ok ? savePage(res.clone()) : null)).catch(() => {}))
  const copy = async () => (await caches.open(CACHE)).match(PAGE)
  return new Promise((resolve, reject) => {
    const slow = setTimeout(async () => {
      const saved = await copy()
      if (saved) resolve(saved)
    }, 4000)
    network
      .then(async (res) => resolve(res.ok ? res : (await copy()) ?? res))
      .catch(async (error) => {
        const saved = await copy()
        if (saved) resolve(saved)
        else reject(error)
      })
      .finally(() => clearTimeout(slow))
  })
}

/** File con l'impronta nel nome (e le icone): se ci sono già, non cambiano. */
async function file(request) {
  const cache = await caches.open(CACHE)
  const saved = await cache.match(request.url)
  if (saved) return saved
  const res = await fetch(request.url)
  if (res.ok) await cache.put(request.url, res.clone())
  return res
}

// Notifiche spedite da supabase/functions/notifiche
self.addEventListener('push', (event) => {
  // Il messaggio fa da titolo: sotto, iPhone scrive già "from Esami"
  const { body, tag } = event.data.json()
  event.waitUntil(self.registration.showNotification(body, { tag, icon: PAGE + 'icon-192.png' }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const app = open.find((c) => c.url.startsWith(PAGE))
      return app ? app.focus() : self.clients.openWindow(PAGE)
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = request.url.split(/[?#]/)[0]
  if (request.mode === 'navigate' && (url === PAGE || url === PAGE + 'index.html')) {
    event.respondWith(page(event))
  } else if (url.startsWith(ASSETS) || ICONS.includes(url)) {
    event.respondWith(file(request))
  }
  // tutto il resto (database, controllo aggiornamenti, novità) va in rete come sempre
})
