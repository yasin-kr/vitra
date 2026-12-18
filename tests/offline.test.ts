import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

const script = readFileSync(new URL('../sw.js', import.meta.url), 'utf8')
const scope = 'https://example.test/vitra/'

function environment() {
  const stores = new Map<string, Map<string, Response>>()
  const caches = {
    keys: async () => [...stores.keys()],
    has: async (name: string) => stores.has(name),
    delete: async (name: string) => stores.delete(name),
    match: async (url: string, { cacheName }: { cacheName: string }) =>
      stores.get(cacheName)?.get(url)?.clone(),
    open: async (name: string) => {
      const entries = stores.get(name) ?? new Map<string, Response>()
      stores.set(name, entries)
      return {
        keys: async () => [...entries.keys()].map((url) => ({ url })),
        put: async (url: string, response: Response) => entries.set(url, response),
      }
    },
  }
  const online = vi.fn(async (url: string) => new Response(url))
  function worker(version: string, shell?: string) {
    type Event = { waitUntil: (p: Promise<void>) => void }
    const hooks: Record<string, (event: Event) => void> = {}
    const self = {
      registration: { scope },
      VITRA_PACK: {
        id: 'isigin-izinde',
        version,
        shell,
        files: [
          { path: 'assets/music.wav', integrity: 'same', bytes: 20 },
          { path: 'index.html', integrity: version, bytes: 10 },
        ],
      },
      addEventListener: (type: string, hook: (event: Event) => void) => (hooks[type] = hook),
      clients: { claim: vi.fn() },
      skipWaiting: vi.fn(),
    }
    runInNewContext(script, { self, caches, URL, Response, Headers, fetch: online, AbortSignal })
    function dispatch(type: string, props = {}) {
      return new Promise<void>((resolve, reject) => {
        hooks[type]({ ...props, waitUntil: (p) => p.then(resolve, reject) })
      })
    }
    return {
      install: () => dispatch('install'),
      activate: () => dispatch('activate'),
      message: async (action: string) => {
        const postMessage = vi.fn()
        await dispatch('message', {
          data: { type: 'vitra-pack', action },
          ports: [{ postMessage, close: vi.fn() }],
        })
        return postMessage.mock.calls.map(([reply]) => reply)
      },
      fetch: (url: string, mode = 'navigate', headers = {}) => {
        let response: Promise<Response> | undefined
        const event = {
          request: { url, mode, method: 'GET', headers: new Headers(headers) },
          respondWith: (r: Promise<Response>) => {
            response = r
          },
        }
        hooks.fetch({ ...event, waitUntil: vi.fn() })
        return response
      },
    }
  }
  return { caches, online, worker }
}

it('downloads only on request, supports query links and media offline and isolates app caches', async () => {
  const { caches, worker, online } = environment()
  const unrelated = [
    'vitra:/other/:pack:isigin-izinde:1',
    'vitra:/vitra/:pack:another:2',
    'other-app',
  ]
  for (const key of unrelated) await caches.open(key)
  const app = worker('1')
  await app.install()
  await app.activate()
  expect(online).not.toHaveBeenCalled()
  expect((await app.message('status'))[0].downloaded).toBe(false)
  const progress = await app.message('download')
  expect(progress.map((item) => item.loadedBytes)).toEqual([20, 30, 30])
  expect(progress.at(-1)).toMatchObject({ status: 'downloaded', totalBytes: 30 })
  online.mockRejectedValue(new Error('offline'))
  expect(await (await app.fetch(scope + '?eser=koi'))?.text()).toBe(scope + 'index.html')
  const audio = await app.fetch(scope + 'assets/music.wav', 'cors', { Range: 'bytes=0-2' })
  expect(audio?.status).toBe(206)
  expect(await audio?.text()).toBe('htt')
  expect(app.fetch(scope + 'another-app/')).toBeUndefined()
  expect(app.fetch('https://other.test/vitra/')).toBeUndefined()
  await app.message('remove')
  expect(await caches.keys()).toEqual(unrelated)
})

it('cleans failed downloads and retries without losing the previous pack during a failed update', async () => {
  const { caches, worker, online } = environment()
  const first = worker('1')
  const partial = await caches.open('vitra:/vitra/:pack:isigin-izinde:1')
  await partial.put(scope + 'assets/music.wav', new Response('interrupted'))
  expect((await first.message('status'))[0].downloaded).toBe(false)
  expect(await caches.keys()).toEqual([])
  online
    .mockResolvedValueOnce(new Response('ok'))
    .mockRejectedValueOnce(new DOMException('', 'QuotaExceededError'))
  expect((await first.message('download')).at(-1)).toMatchObject({
    status: 'error',
    downloaded: false,
    error: expect.stringContaining('yetersiz'),
  })
  expect(await caches.keys()).toEqual([])
  await first.message('download')
  const previous = await caches.keys()
  online.mockRejectedValueOnce(new Error('offline'))
  await expect(worker('2').install()).rejects.toThrow('offline')
  expect(await caches.keys()).toEqual(previous)
  const next = worker('2')
  online.mockClear()
  await next.install()
  expect(online).toHaveBeenCalledTimes(1)
  expect(online.mock.calls[0][0]).toBe(scope + 'index.html')
  await next.activate()
  expect((await next.message('status'))[0].downloaded).toBe(true)
  expect(await caches.keys()).toEqual(['vitra:/vitra/:pack:isigin-izinde:2'])
})

it('uses the build HTML offline without caching host-injected markup', async () => {
  const { online, worker } = environment()
  const app = worker('a', '<html lang="tr">VİTRA</html>')
  await app.install()
  await app.activate()
  await app.message('download')
  expect(online).toHaveBeenCalledTimes(1)
  online.mockRejectedValue(new Error('offline'))
  const response = await app.fetch(scope + '?sayfa=isik-odasi')
  expect(response?.headers.get('content-type')).toContain('text/html')
  expect(await response?.text()).toContain('VİTRA')
})
