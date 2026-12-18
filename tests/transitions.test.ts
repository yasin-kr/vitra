import { afterEach, expect, it, vi } from 'vitest'
import { levelFor } from '../src/domain'
import type { Screen } from '../src/game/screens'
import { beginTransition, settleTransition } from '../src/game/transitions'

const game: Screen = { page: 'game', source: 'collection', art: levelFor(12) }
const viewer: Screen = { page: 'viewer', source: 'gallery', art: game.art }

function screenFixture() {
  const motion = Object.assign(new EventTarget(), { matches: false })
  const browser = Object.assign(new EventTarget(), { matchMedia: () => motion })
  const dataset = { quality: 'high' }
  const frame = { setAttribute: vi.fn(), removeAttribute: vi.fn(), getAnimations: () => [] }
  const cancel = vi.fn()
  const animate = vi.fn(() => ({ cancel, finished: new Promise<void>(() => {}) }))
  const piece = (left: number, width: number) => ({
    closest: () => frame,
    animate,
    getBoundingClientRect: () => ({
      left,
      width,
      top: 50,
      height: width,
      bottom: 50 + width,
      right: left + width,
    }),
  })
  const root = { animate: vi.fn(animate), querySelectorAll: () => [] }
  const nodes = new Map<string, unknown>([['#app, #album, #lobby, #catalog, #light-room', root]])
  const doc = Object.assign(new EventTarget(), {
    documentElement: { dataset, animate },
    querySelector: (selector: string) => nodes.get(selector),
  })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', browser)
  vi.stubGlobal('innerWidth', 390)
  vi.stubGlobal('innerHeight', 844)
  return { browser, motion, dataset, nodes, piece, frame, animate, cancel, root }
}

afterEach(() => {
  window.dispatchEvent(new Event('pagehide'))
  vi.unstubAllGlobals()
})

it('seçilen karttan oyun camına gider, ilk dokunuş hareketi hemen bitirir', () => {
  const scene = screenFixture()
  scene.nodes.set('#open-koi .glass-disk', scene.piece(200, 100))
  beginTransition({ page: 'collection' }, game, 'kelebek')
  scene.nodes.set('#medallion', scene.piece(20, 300))
  settleTransition()
  settleTransition()
  expect(scene.animate).toHaveBeenCalledTimes(1)
  expect(scene.animate).toHaveBeenCalledWith(
    [{ transform: 'translate(80px,-100px) scale(' + 1 / 3 + ')' }, expect.anything()],
    expect.objectContaining({ duration: 700 }),
  )
  window.dispatchEvent(new Event('pointerdown'))
  expect(scene.cancel).toHaveBeenCalledOnce()
  expect(scene.frame.removeAttribute).toHaveBeenCalledWith('data-flight')
})

it('kazanılan vitray kendi penceresine oturur, yarım kalan oyun doğrudan menüye döner', () => {
  const scene = screenFixture()
  scene.nodes.set('#medallion', scene.piece(20, 300))
  scene.nodes.set('#pane-koi .room-glass', scene.piece(200, 100))
  scene.nodes.set('#app.won #room-win', true)
  beginTransition(game, { page: 'room' }, '')
  settleTransition()
  expect(scene.animate).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ duration: 1020 }),
  )
  scene.nodes.delete('#app.won #room-win')
  beginTransition(game, { page: 'room' }, '')
  expect(scene.cancel).toHaveBeenCalledOnce()
  settleTransition()
  expect(scene.root.animate).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ duration: 210 }),
  )
})

it('galeriden büyütür, hareket tercihi değişince durur ve düşük kalitede yeni geçiş başlatmaz', () => {
  const scene = screenFixture()
  scene.nodes.set('#view-koi .glass-disk', scene.piece(200, 100))
  scene.nodes.set('#viewer .view-print', scene.piece(20, 300))
  beginTransition({ page: 'gallery' }, viewer, '')
  settleTransition()
  expect(scene.frame.setAttribute).toHaveBeenCalledWith('data-flight', 'open')
  scene.motion.matches = true
  scene.motion.dispatchEvent(new Event('change'))
  expect(scene.cancel).toHaveBeenCalledOnce()
  beginTransition(viewer, { page: 'gallery' }, '')
  settleTransition()
  scene.motion.matches = false
  scene.dataset.quality = 'low'
  beginTransition(viewer, { page: 'gallery' }, '')
  settleTransition()
  expect(scene.animate).toHaveBeenCalledTimes(1)
})
