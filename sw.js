/* global self, caches, URL, Response, Headers, fetch, AbortSignal */
// vite.config.ts prepends the manifest to this worker in the production build.
const { id, version, files } = self.VITRA_PACK
const scope = new URL(self.registration.scope)
const prefix = `vitra:${scope.pathname}:pack:${id}:`
const name = prefix + version
const marker = new URL('.vitra-ready', scope).href
const index = new URL('index.html', scope).href
const urls = new Set(files.map((file) => new URL(file.path, scope).href))
const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0)
let downloaded

async function packNames() {
  return (await caches.keys()).filter((key) => key.startsWith(prefix))
}

async function ready() {
  if (!(await caches.match(marker, { cacheName: name }))) return false
  const stored = await (await caches.open(name)).keys()
  return (
    stored.length === files.length + 1 && stored.every(({ url }) => url === marker || urls.has(url))
  )
}

async function savePack(progress, previous) {
  const cache = await caches.open(name)
  const old = previous && (await caches.match(marker, { cacheName: previous }))
  const known = old ? await old.json() : {}
  let loaded = 0
  async function store({ path, integrity, bytes }) {
    const url = new URL(path, scope).href
    let response = known[path] === integrity && (await caches.match(url, { cacheName: previous }))
    if (!response && path === 'index.html' && self.VITRA_PACK.shell) {
      response = new Response(self.VITRA_PACK.shell, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    }
    if (!response) {
      // Revalidate existing HTTP cache entries. Subresource integrity also
      // protects against a mixed build if the site changes mid-download.
      response = await fetch(url, {
        cache: 'no-cache',
        integrity,
        signal: AbortSignal.timeout?.(30_000),
      })
    }
    if (!response.ok) throw new Error(path)
    await cache.put(url, response)
    loaded += bytes
    progress(loaded)
  }
  try {
    // Bound network and in-memory responses on phones. Finish concurrent writes
    // before cleaning up a failed batch so an old write cannot outlive a retry.
    for (let i = 0; i < files.length; i += 3) {
      const batch = await Promise.allSettled(files.slice(i, i + 3).map(store))
      const failed = batch.find((result) => result.status === 'rejected')
      if (failed) throw failed.reason
    }
    // Removal from another tab while a newer worker was being installed wins.
    if (previous && !(await caches.match(marker, { cacheName: previous }))) {
      await caches.delete(name)
      return
    }
    const hashes = Object.fromEntries(files.map(({ path, integrity }) => [path, integrity]))
    await cache.put(marker, new Response(JSON.stringify(hashes)))
    downloaded = true
  } catch (error) {
    await caches.delete(name)
    throw error
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // The worker alone is automatic. Only migrate a pack the player chose to save.
      // Failed updates keep the previous active worker and its complete cache intact.
      if (!(await ready())) {
        for (const key of (await packNames()).reverse()) {
          if (key !== name && (await caches.match(marker, { cacheName: key }))) {
            await savePack(() => {}, key)
            break
          }
        }
      }
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      downloaded = await ready()
      for (const key of await packNames()) {
        if (key !== name || !downloaded) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})

async function handle(action, port) {
  const send = (status, loadedBytes = downloaded ? totalBytes : 0, error = '') =>
    port.postMessage({ status, totalBytes, loadedBytes, downloaded: !!downloaded, error })
  try {
    downloaded = await ready()
    // An OS kill may stop the worker between writes, before the failure handler
    // can run. No complete pack has this key, so discard any partial files.
    if (!downloaded && (await caches.has(name))) await caches.delete(name)
    if (action === 'remove') {
      for (const key of await packNames()) await caches.delete(key)
      downloaded = false
    } else if (action === 'download' && !downloaded) {
      await savePack((bytes) => send('downloading', bytes))
    }
    send(downloaded ? 'downloaded' : 'available')
  } catch (error) {
    const message =
      error.name === 'QuotaExceededError'
        ? 'Depolama alanı yetersiz. Biraz yer açıp yeniden dene.'
        : 'İşlem tamamlanamadı. Bağlantını kontrol edip yeniden dene.'
    send('error', downloaded ? totalBytes : 0, message)
  } finally {
    port.close()
  }
}

// Serialize actions from multiple tabs so removal cannot leave a partial download.
let pending = Promise.resolve()
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'vitra-pack' || !event.ports[0]) return
  const task = () => handle(event.data.action, event.ports[0])
  pending = pending.then(task, task)
  event.waitUntil(pending)
})

async function cached(url) {
  try {
    downloaded ??= await ready()
    if (downloaded) return await caches.match(url, { cacheName: name })
  } catch {
    // Private browsing or storage eviction must not break online play.
  }
}

async function navigate(request) {
  let response
  try {
    response = await fetch(request, { cache: 'no-cache' })
    if (response.status < 500) return response
  } catch {
    // A query string identifies a puzzle, not a different HTML file.
  }
  return (await cached(index)) || response || Response.error()
}

async function asset(request) {
  const response = await cached(request.url)
  if (!response) return fetch(request)
  const range = request.headers.get('Range')
  if (!range) return response
  // Safari requests byte ranges for media even when the entire file is local.
  const match = /^bytes=(\d+)-(\d*)$/.exec(range)
  if (!match) return fetch(request)
  const data = await response.arrayBuffer()
  const start = Number(match[1])
  const end = match[2] ? Math.min(Number(match[2]), data.byteLength - 1) : data.byteLength - 1
  if (start > end) return new Response(null, { status: 416 })
  const headers = new Headers(response.headers)
  headers.delete('Content-Encoding')
  headers.set('Content-Range', `bytes ${start}-${end}/${data.byteLength}`)
  headers.set('Content-Length', String(end - start + 1))
  headers.set('Accept-Ranges', 'bytes')
  return new Response(data.slice(start, end + 1), { status: 206, headers })
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || downloaded === false) return
  const url = new URL(request.url)
  if (url.origin !== scope.origin) return
  if (request.mode === 'navigate') {
    if (url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html') {
      event.respondWith(navigate(request))
    }
  } else if (urls.has(request.url)) {
    event.respondWith(asset(request))
  }
})
