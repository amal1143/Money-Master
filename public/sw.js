const CACHE_NAME = 'money-master-v3'
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/favicon-32x32.png',
]
const BUILD_ASSETS = []
const REQUIRED_ASSETS = Array.from(new Set(['/', '/index.html', ...BUILD_ASSETS]))
const OPTIONAL_ASSETS = CORE_ASSETS.filter((url) => !REQUIRED_ASSETS.includes(url))
const NETWORK_TIMEOUT_MS = 3500

const fetchWithTimeout = (request, timeoutMs = NETWORK_TIMEOUT_MS) => {
  const controller = new AbortController()
  const timerId = setTimeout(() => controller.abort(), timeoutMs)
  return fetch(request, { signal: controller.signal }).finally(() => {
    clearTimeout(timerId)
  })
}

const updateCacheInBackground = async (cacheKey, request) => {
  try {
    const response = await fetchWithTimeout(request)
    if (response && response.ok && response.type === 'basic') {
      const cache = await caches.open(CACHE_NAME)
      await cache.put(cacheKey, response.clone())
    }
    return response
  } catch {
    return null
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(REQUIRED_ASSETS)
        await Promise.allSettled(OPTIONAL_ASSETS.map((url) => cache.add(url)))
      })
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return

  let url
  try {
    url = new URL(event.request.url)
  } catch {
    return
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return
  if (url.origin !== self.location.origin) return
  if (url.pathname === '/sw.js') return

  // Instant local-first app shell on navigation (Stale-While-Revalidate with timeout)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('/index.html').then((cachedHtml) => {
        if (cachedHtml) {
          event.waitUntil(
            updateCacheInBackground('/index.html', new Request('/index.html'))
          )
          return cachedHtml
        }
        return fetchWithTimeout(event.request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const clone = response.clone()
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put('/index.html', clone))
            }
            return response
          })
          .catch(() =>
            caches.match('/').then(
              (rootCached) =>
                rootCached ||
                new Response(
                  '<!doctype html><html><body style="font-family:sans-serif;padding:24px;background:#0d1612;color:#ecf4ef"><h2>Money Master is offline</h2><p>Please reopen once when connected to finish caching the app.</p></body></html>',
                  {
                    status: 503,
                    headers: { 'Content-Type': 'text/html; charset=utf-8' },
                  }
                )
            )
          )
      })
    )
    return
  }

  // Manifest: serve cached immediately and refresh safely in background
  if (url.pathname === '/manifest.webmanifest') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) {
          event.waitUntil(updateCacheInBackground(event.request, event.request))
          return cached
        }
        return fetchWithTimeout(event.request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const clone = response.clone()
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(event.request, clone))
            }
            return response
          })
          .catch(() => Response.error())
      })
    )
    return
  }

  // Static app shell & hashed Vite bundles: Cache-First with timeout-protected fallback
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached
      return fetchWithTimeout(event.request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const clone = response.clone()
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(event.request, clone))
          }
          return response
        })
        .catch(() => Response.error())
    })
  )
})
