import { useSyncExternalStore } from 'react'

type Status =
  'checking' | 'available' | 'downloading' | 'downloaded' | 'removing' | 'unsupported' | 'error'
interface OfflineState {
  status: Status
  totalBytes: number
  loadedBytes: number
  downloaded: boolean
  error: string
  online: boolean
}
type Action = 'status' | 'download' | 'remove'

let state: OfflineState = {
  status: 'checking',
  totalBytes: 0,
  loadedBytes: 0,
  downloaded: false,
  error: '',
  online: true,
}
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function update(change: Partial<OfflineState>) {
  state = { ...state, ...change }
  listeners.forEach((listener) => listener())
}

let started = false
let pending: Promise<void> | undefined

async function activeWorker() {
  const scope = new URL('./', window.location.href).href
  const scriptURL = scope + 'sw.js'
  const workers = navigator.serviceWorker
  const registration = await workers.getRegistration(scope)
  // Reuse an installed worker even offline. Never replace a different app's
  // worker at the same scope (e.g. when VİTRA is embedded in another project).
  if (registration?.scope === scope) {
    const existing = [registration.active, registration.installing, registration.waiting]
    if (existing.some((worker) => worker && worker.scriptURL !== scriptURL)) {
      throw new Error('scope')
    }
    if (registration.active) return registration.active
  }
  const installed = await workers.register(scriptURL, { scope, updateViaCache: 'none' })
  const active = installed.active ?? (await workers.ready).active
  if (!active || active.scriptURL !== scriptURL) throw new Error('worker')
  return active
}

// Keep a single store even when the settings panel closes mid-download.
// A private port carries progress and completion for just this operation.
function request(worker: ServiceWorker, action: Action) {
  return new Promise<void>((resolve, reject) => {
    const { port1, port2 } = new MessageChannel()
    let timer: number
    function finish(error?: unknown) {
      window.clearTimeout(timer)
      port1.close()
      if (error) reject(error)
      else resolve()
    }
    function resetTimer() {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => finish(new Error('timeout')), 60_000)
    }
    port1.onmessage = ({ data }: MessageEvent<Omit<OfflineState, 'online'>>) => {
      update(data)
      if (data.status === 'downloading') resetTimer()
      else finish()
    }
    port1.onmessageerror = finish
    resetTimer()
    try {
      worker.postMessage({ type: 'vitra-pack', action }, [port2])
    } catch (error) {
      finish(error)
    }
  })
}

async function execute(action: Action) {
  if (action !== 'status')
    update({ status: action === 'remove' ? 'removing' : 'downloading', error: '' })
  let timer: number | undefined
  try {
    // workers.ready can remain pending indefinitely in restricted browser contexts.
    const timeout = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error('timeout')), 15_000)
    })
    const active = await Promise.race([activeWorker(), timeout])
    window.clearTimeout(timer)
    await request(active, action)
  } catch {
    update({
      status: 'error',
      error: 'Çevrimdışı depoya erişilemedi. Bağlantını ve tarayıcı izinlerini kontrol et.',
    })
  } finally {
    window.clearTimeout(timer)
  }
}

async function run(action: Action) {
  if (state.status === 'unsupported') return
  // Do not drop a user action while a foreground status check is in flight.
  if (pending && action === 'status') return
  const job = (pending ?? Promise.resolve()).then(() => execute(action))
  pending = job
  await job
  if (pending === job) pending = undefined
}

export function startOffline() {
  if (started) return
  started = true
  const connection = () => update({ online: navigator.onLine })
  connection()
  window.addEventListener('online', connection)
  window.addEventListener('offline', connection)
  if (
    !import.meta.env.PROD ||
    !window.isSecureContext ||
    !('serviceWorker' in navigator) ||
    !('caches' in window)
  ) {
    update({ status: 'unsupported' })
    return
  }
  const refresh = () => void run('status')
  try {
    navigator.serviceWorker.addEventListener('controllerchange', refresh)
  } catch {
    update({ status: 'unsupported' })
    return
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh()
  })
  // Avoid competing with first paint, fonts or the initial artwork.
  if (document.readyState === 'complete') refresh()
  else window.addEventListener('load', refresh, { once: true })
}

const download = () => run('download')
const remove = () => run('remove')
export function useOffline() {
  const snapshot = useSyncExternalStore(subscribe, () => state)
  return { ...snapshot, download, remove }
}
