import {
  allArtworks,
  albumFor,
  albums,
  albumKeys,
  isMasterpiece,
  type Album,
  type LevelSpec,
} from '../domain'

type RootMenu = 'home' | 'collections' | 'collection' | 'gallery'
export type Menu = RootMenu | 'room'
export type WeekRoute = {
  page: 'weekly'
  tab: 'current' | 'studio' | 'preview' | 'archive'
  day?: number
  week?: string
  source?: 'home' | 'gallery'
  album?: never
}
export type Screen =
  | WeekRoute
  | { page: RootMenu; album?: Album }
  | { page: 'room'; source?: RootMenu; album?: Album }
  | { page: 'game'; art: LevelSpec; source: Menu }
  | { page: 'viewer'; art: LevelSpec; source: 'gallery' | 'room' }

export function accessibleScreen(screen: Screen, isComplete: (id: string) => boolean): Screen {
  if ('art' in screen && isMasterpiece(screen.art.mode)) {
    const album = albumFor(screen.art)
    if (!albums[album].works.every((art) => isComplete(art.id))) return { page: 'room', album }
  }
  return screen
}

export function readScreen(): Screen {
  const params = new URLSearchParams(window.location.search)
  const from = window.history.state?.vitraFrom
  const album = albumKeys.find((key) => albums[key].id === params.get('koleksiyon'))
  const art = allArtworks.find((item) => item.slug === params.get('eser'))
  if (art) {
    const source: Menu =
      from === 'home' || from === 'gallery' || from === 'room' || from === 'collection'
        ? from
        : isMasterpiece(art.mode)
          ? 'room'
          : 'collection'
    return { page: 'game', art, source }
  }
  const which = params.get('sayfa')
  if (which === 'haftalik' || which === 'atolye' || which === 'haftalik-galeri') {
    const tab =
      which === 'atolye'
        ? params.get('prova') === '1'
          ? 'preview'
          : 'studio'
        : which === 'haftalik-galeri'
          ? 'archive'
          : 'current'
    const day = params.get('gun')
    const week = params.get('hafta')
    return {
      page: 'weekly',
      tab,
      source: window.history.state?.weekSource === 'gallery' ? 'gallery' : 'home',
      ...(tab === 'archive' && week ? { week } : {}),
      ...(day && /^[1-7]$/.test(day) && (tab === 'preview' || tab === 'current')
        ? { day: Number(day) - 1 }
        : {}),
    }
  }
  if (params.get('sayfa') === 'isik-odasi') {
    return {
      page: 'room',
      album: album ?? 'garden',
      source: from === 'gallery' || from === 'collection' || from === 'collections' ? from : 'home',
    }
  }
  if (params.get('sayfa') === 'galerim') {
    const viewed = allArtworks.find((item) => item.slug === params.get('vitray'))
    return viewed
      ? { page: 'viewer', art: viewed, source: from === 'room' ? 'room' : 'gallery' }
      : { page: 'gallery' }
  }
  if (params.get('sayfa') === 'koleksiyonlar')
    return album ? { page: 'collection', album } : { page: 'collections' }
  return { page: 'home' }
}

export function writeScreen(screen: Screen, from: Screen, replace = false) {
  try {
    const url = new URL(window.location.href)
    const q = url.searchParams
    for (const key of ['eser', 'sayfa', 'vitray', 'koleksiyon', 'gun', 'prova', 'hafta'])
      q.delete(key)
    if (screen.page === 'weekly') {
      q.set(
        'sayfa',
        screen.tab === 'current'
          ? 'haftalik'
          : screen.tab === 'archive'
            ? 'haftalik-galeri'
            : 'atolye',
      )
      if (screen.tab === 'preview') q.set('prova', '1')
      if (screen.day !== undefined) q.set('gun', String(screen.day + 1))
      if (screen.week) q.set('hafta', screen.week)
    }
    if (screen.page === 'collection' || screen.page === 'collections')
      q.set('sayfa', 'koleksiyonlar')
    if (screen.page === 'room') q.set('sayfa', 'isik-odasi')
    if (
      screen.page === 'collection' ||
      (screen.page === 'room' && screen.album && screen.album !== 'garden')
    )
      q.set('koleksiyon', albums[screen.album ?? 'garden'].id)
    if (screen.page === 'gallery' || screen.page === 'viewer') q.set('sayfa', 'galerim')
    if (screen.page === 'viewer') q.set('vitray', screen.art.slug)
    if (screen.page === 'game') q.set('eser', screen.art.slug)
    if (replace) {
      const keepSource =
        screen.page === 'viewer' ||
        (screen.page === 'room' && screen.source === window.history.state?.vitraFrom)
      window.history.replaceState(keepSource ? window.history.state : null, '', url)
    } else {
      window.history.pushState(
        screen.page === 'weekly'
          ? {
              vitraFrom: from.page,
              weekSource: screen.source,
              weekOverview:
                from.page === 'weekly' && from.tab === screen.tab && from.day === undefined,
            }
          : { vitraFrom: from.page },
        '',
        url,
      )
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
