import { useEffect, useSyncExternalStore } from 'react'

export type PreviewSize = 'small' | 'thumb'
type Size = PreviewSize | 'full'
type Texture = { image: HTMLImageElement; size?: Size | 'missing'; active: boolean }
type Network = { onLine?: boolean; connection?: { saveData?: boolean; effectiveType?: string } }

export function canPrime(network: Network = navigator) {
  const connection = network.connection
  return (
    network.onLine !== false &&
    !connection?.saveData &&
    !['2g', 'slow-2g', '3g'].includes(connection?.effectiveType ?? '')
  )
}

export function artUrl(slug: string, size: Size = 'full') {
  return import.meta.env.BASE_URL + 'assets/' + slug + (size === 'full' ? '' : '-' + size) + '.webp'
}

// Only remember which preview the user saw. Never retain the entire grid's bitmaps.
const seen = new Map<string, PreviewSize>()
export function rememberPreview(slug: string, size: PreviewSize) {
  seen.set(slug, size)
}
export function previewFor(slug: string) {
  return seen.get(slug) ?? 'small'
}

// The mounted artwork and at most one nearby work. The browser owns its normal HTTP cache.
const textures = new Map<string, Texture>()
const listeners = new Set<() => void>()
const publish = () => listeners.forEach((notify) => notify())
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function release(slug: string) {
  const item = textures.get(slug)
  textures.delete(slug)
  if (item && !item.size) item.image.removeAttribute('src')
}

async function load(slug: string, item: Texture) {
  const first = previewFor(slug)
  const sizes: Size[] = ['full', first, first === 'small' ? 'thumb' : 'small']
  for (const size of sizes) {
    const image = item.image
    image.src = artUrl(slug, size)
    try {
      await image.decode()
    } catch {
      // Safari can reject decode even when a usable image finished loading.
    }
    if (textures.get(slug) !== item) return
    // A settled decoder alone is insufficient for a broken or cancelled request.
    if (!image.complete || !image.naturalWidth || !image.naturalHeight) {
      if (!item.active) {
        release(slug)
        return
      }
      continue
    }
    item.size = size
    publish()
    return
  }
  item.size = 'missing'
  publish()
}

function prepare(slug: string, active: boolean) {
  const existing = textures.get(slug)
  if (existing) {
    if (active) {
      existing.active = true
      existing.image.fetchPriority = 'high'
    }
    // Refresh recency when moving from a preview to play.
    textures.delete(slug)
    textures.set(slug, existing)
    return
  }
  if (textures.size >= 2) {
    const oldest = Array.from(textures).find(([, item]) => !item.active)
    if (!oldest) return
    release(oldest[0])
  }
  const image = new Image()
  image.decoding = 'async'
  image.fetchPriority = active ? 'high' : 'low'
  const item = { image, active }
  textures.set(slug, item)
  void load(slug, item)
}

export function primeArtwork(slug: string) {
  if (!document.hidden && canPrime()) prepare(slug, false)
}

export function retryArtwork(slug: string) {
  release(slug)
  prepare(slug, true)
  publish()
}

export function useTextureSize(slug?: string) {
  return useSyncExternalStore(subscribe, () => (slug ? textures.get(slug)?.size : undefined))
}

export function useTexture(slug?: string) {
  const size = useTextureSize(slug)
  useEffect(() => {
    if (!slug) return
    prepare(slug, true)
    const online = () => {
      const item = textures.get(slug)
      if (item?.size && item.size !== 'full') retryArtwork(slug)
    }
    window.addEventListener('online', online)
    return () => {
      window.removeEventListener('online', online)
      const item = textures.get(slug)
      if (!item) return
      item.active = false
      // Keep successfully decoded images for Back. Cancel pending reads after a rapid navigation.
      queueMicrotask(() => {
        if (!item.active && textures.get(slug) === item && item.size !== 'full') release(slug)
      })
    }
  }, [slug])
  return size
}

export function useNextArtwork(slug?: string) {
  useEffect(() => {
    if (!slug || !canPrime()) return
    const prime = () => primeArtwork(slug)
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prime, { timeout: 1800 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = window.setTimeout(prime, 480)
    return () => window.clearTimeout(timer)
  }, [slug])
}

// Match the chamber CSS breakpoint. Never prefetch both room sizes.
let chamber: HTMLImageElement | undefined
export function primeRoom(ocean = false, sky = false) {
  if (document.hidden || !canPrime()) return
  const file = sky
    ? 'rasathane.webp'
    : ocean
      ? 'deniz-oda.webp'
      : matchMedia('(max-aspect-ratio: 7/9)').matches
        ? 'oda-mobil.webp'
        : 'oda.webp'
  if (chamber?.src.endsWith('/' + file)) return
  const next = new Image()
  chamber = next
  next.decoding = 'async'
  next.fetchPriority = 'low'
  next.src = import.meta.env.BASE_URL + 'assets/' + file
  void next.decode().catch(() => {
    if (chamber === next) chamber = undefined
  })
}
export function useRoomPreview(ready: boolean, ocean = false, sky = false) {
  useEffect(() => {
    if (!ready || !canPrime()) return
    const timer = window.setTimeout(() => primeRoom(ocean, sky), 500)
    return () => window.clearTimeout(timer)
  }, [ready, ocean, sky])
}
