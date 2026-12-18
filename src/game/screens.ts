import { collection, type LevelSpec } from '../domain'

type Menu = 'home' | 'collection' | 'gallery'
export type Screen =
  | { page: Menu }
  | { page: 'game'; art: LevelSpec; source: Menu }
  | { page: 'viewer'; art: LevelSpec }

export function readScreen(): Screen {
  const params = new URLSearchParams(window.location.search)
  const art = collection.find((item) => item.slug === params.get('eser'))
  if (art) {
    const from = window.history.state?.vitraFrom
    return {
      page: 'game',
      art,
      source: from === 'home' || from === 'gallery' ? from : 'collection',
    }
  }
  if (params.get('sayfa') === 'galerim') {
    const viewed = collection.find((item) => item.slug === params.get('vitray'))
    return viewed ? { page: 'viewer', art: viewed } : { page: 'gallery' }
  }
  return { page: params.get('sayfa') === 'koleksiyonlar' ? 'collection' : 'home' }
}

export function writeScreen(screen: Screen, from: Screen, replace = false) {
  try {
    const url = new URL(window.location.href)
    const q = url.searchParams
    for (const key of ['eser', 'sayfa', 'vitray']) q.delete(key)
    if (screen.page === 'collection') q.set('sayfa', 'koleksiyonlar')
    if (screen.page === 'gallery' || screen.page === 'viewer') q.set('sayfa', 'galerim')
    if (screen.page === 'viewer') q.set('vitray', screen.art.slug)
    if (screen.page === 'game') q.set('eser', screen.art.slug)
    if (replace) {
      window.history.replaceState(screen.page === 'viewer' ? window.history.state : null, '', url)
    } else {
      window.history.pushState({ vitraFrom: from.page }, '', url)
    }
  } catch {
    // Navigation still works in embedded browsers that block the History API.
  }
}

export function returnThroughHistory(to: Menu) {
  try {
    if (
      window === window.top &&
      window.history.state?.vitraFrom === to &&
      window.history.length > 1
    ) {
      window.history.back()
      return true
    }
  } catch {
    // Fall through to in-memory navigation.
  }
  return false
}
