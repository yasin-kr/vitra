import type { Screen } from './screens'

type Page = Screen['page']
type Journey = { to: Page; slug: string; origin?: DOMRect; arrival: boolean }

let pending: Journey | undefined
let interrupt: (() => void) | undefined

function canAnimate() {
  return (
    !document.hidden &&
    typeof document.documentElement.animate === 'function' &&
    document.documentElement.dataset.quality !== 'low' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

// Only the visual layer moves. The board, its sockets and the room buttons
// keep their final hit boxes even when a player acts during the first frame.
function glass(page: Page, slug: string) {
  const selector = {
    weekly: '#week-clock',
    home: '#home .glass-disk',
    collections: '#catalog',
    collection: '#open-' + slug + ' .glass-disk',
    gallery: '#view-' + slug + ' .glass-disk',
    viewer: '#viewer .view-print',
    room:
      slug === 'hayat' || slug === 'atlantis' || slug === 'geyik'
        ? '#iris .sun-gate'
        : '#pane-' + slug + ' .room-glass',
    game: '#medallion',
  }
  return document.querySelector(selector[page])
}

function visible(rect: DOMRect | undefined): rect is DOMRect {
  return (
    !!rect &&
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.left < innerWidth &&
    rect.top < innerHeight
  )
}

/** Read the old screen before React replaces it. Never keep its SVG or bitmap. */
export function beginTransition(from: Screen, to: Screen, slug: string): void {
  interrupt?.()
  pending = undefined
  if (!canAnimate()) return

  const art = 'art' in to ? to.art.slug : 'art' in from ? from.art.slug : slug
  const arrival = from.page === 'game' && !!document.querySelector('#app.won #room-win')
  const opening = (to.page === 'game' || to.page === 'viewer') && from.page !== to.page
  const returning =
    (from.page === 'viewer' || arrival) && (to.page === 'gallery' || to.page === 'room')
  const origin = opening || returning ? glass(from.page, art)?.getBoundingClientRect() : undefined
  pending = { to: to.page, slug: art, origin, arrival }
}

/** Run from the new screen's layout effect, before the first paint. */
export function settleTransition(): void {
  const journey = pending
  pending = undefined
  if (!journey || !canAnimate()) return
  const { origin, to, slug, arrival } = journey
  const root = document.querySelector(
    to === 'weekly' ? '#weekly' : '#app, #album, #lobby, #catalog, #light-room',
  )
  if (!root) return

  const target = visible(origin) ? glass(to, slug) : null
  const frame = target?.closest('#board, .view-print, .exhibit, .porthole, #iris')
  // Resolve existing CSS entrances before measuring the final position.
  for (const animation of frame?.getAnimations?.() ?? []) {
    if (
      'animationName' in animation &&
      (animation.animationName === 'float-in' || animation.animationName === 'glass-entry')
    )
      animation.finish()
  }
  const end = target?.getBoundingClientRect()
  const animations: Animation[] = []
  const events = new AbortController()
  function cancel() {
    events.abort()
    for (const animation of animations) animation.cancel()
    frame?.removeAttribute('data-flight')
    if (interrupt === cancel) interrupt = undefined
  }
  interrupt = cancel
  try {
    const options = { capture: true, passive: true, signal: events.signal }
    for (const event of ['pointerdown', 'keydown', 'wheel', 'resize', 'pagehide'])
      window.addEventListener(event, cancel, options)
    document.addEventListener('visibilitychange', cancel, options)
    window
      .matchMedia('(prefers-reduced-motion: reduce)')
      .addEventListener('change', cancel, options)

    if (target && visible(origin) && visible(end)) {
      // FLIP the actual destination. A resumed masterpiece thus only ever
      // shows its existing seams and pieces, never a solved preview.
      const x = origin.left + origin.width / 2 - end.left - end.width / 2
      const y = origin.top + origin.height / 2 - end.top - end.height / 2
      const start = 'translate(' + x + 'px,' + y + 'px) scale(' + origin.width / end.width + ')'
      const triumph = arrival && to === 'room'
      const duration = triumph ? 1020 : to === 'game' ? 700 : 510
      frame?.setAttribute('data-flight', triumph ? 'arrival' : 'open')
      animations.push(
        target.animate([{ transform: start }, { transform: 'translate(0,0) scale(1)' }], {
          duration,
          easing: 'cubic-bezier(.32,0,.1,1)',
        }),
      )
      if (to === 'game') {
        for (const controls of root.querySelectorAll('header, .controls > *')) {
          animations.push(
            controls.animate([{ opacity: 0 }, { opacity: 1 }], {
              delay: 130,
              duration: 350,
              easing: 'ease-out',
              fill: 'backwards',
            }),
          )
        }
      }
    } else {
      animations.push(
        root.animate([{ opacity: 0.22 }, { opacity: 1 }], { duration: 210, easing: 'ease-out' }),
      )
    }
    // Only the longest animation owns cleanup. A stale microtask must never
    // remove a subsequent navigation's decoration on a reused React node.
    const finish = () => {
      if (interrupt === cancel) cancel()
    }
    void animations[0].finished.then(finish, finish)
  } catch {
    // A partial Web Animations implementation must never block navigation.
    cancel()
  }
}
