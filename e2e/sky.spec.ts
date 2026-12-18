import { expect, test, type Page } from '@playwright/test'
import { makeGame, place, rotate, turnsNeeded } from '../src/domain/game'
import { geyikNeighbours } from '../src/domain/geyik'
import { levelFor, skyCollection, type LevelSpec } from '../src/domain/level'

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' })

const sky = 'gokyuzu-atlasi'
const skyRoom = (url: URL) =>
  url.searchParams.get('sayfa') === 'isik-odasi' && url.searchParams.get('koleksiyon') === sky

function observeEngine(page: Page) {
  const requests: string[] = []
  page.on('request', (request) => {
    if (/\/assets\/armillary-engine-[^/]+\.js$/.test(request.url())) requests.push(request.url())
  })
  return requests
}

// Exercise the same persisted states that the player earns, without scripting 95 setup moves.
function lastGlass({ mode, id, modes }: LevelSpec) {
  let game = makeGame(mode)
  for (const piece of modes[mode]!.deck.slice(0, -1)) {
    for (let left = turnsNeeded(game, piece); left > 0; left--) game = rotate(game, piece)
    game = place(game, piece, piece)
  }
  return { name: 'vitra.' + id + '.v1', value: JSON.stringify(game) }
}

async function fit(page: Page, art: LevelSpec, piece: number) {
  const tile = page.locator('#p' + piece)
  await tile.focus()
  for (let left = turnsNeeded(makeGame(art.mode), piece); left > 0; left--)
    await tile.press('Enter')
  await page.locator('#s' + piece).press('Enter')
  await expect(page.locator('#g' + piece)).toBeVisible()
}

test('Gökyüzü Atlası gerçek parça sayılarını gösterir, aynı boyuttaki kayıtlar karışmaz', async ({
  page,
}) => {
  test.setTimeout(60_000)
  const engine = observeEngine(page)
  await page.goto('./')
  await page.locator('#collections').click()
  await page.locator('#catalog-sky').click()
  await expect(page).toHaveURL((url) => url.searchParams.get('koleksiyon') === sky)
  await expect(page.locator('#collection h1')).toHaveText('Gökyüzü Atlası')
  await expect(page.locator('#collection .exhibit')).toHaveCount(6)
  const counts = [10, 13, 15, 17, 19, 21]
  for (const [index, art] of skyCollection.entries()) {
    const card = page.locator('#open-' + art.slug)
    const count = counts[index]
    await expect(card).toContainText(count + ' parça')
    await card.click()
    await expect(page.locator('#app h1')).toHaveText(art.title)
    await expect(page.locator('.socket')).toHaveCount(count)
    await expect(page.locator('.progress .gem')).toHaveCount(count)
    await expect(page.locator('#hint')).toHaveAttribute('data-count', '3')
    const first = art.modes[art.mode]!.deck[0]
    if (index === 0) {
      await page.locator('#hint').click()
      await expect(page.locator('.piece.guided')).toHaveId('p' + first)
      await expect(page.locator('.track.lit')).toHaveAttribute('d', art.pieces[first].d)
    }
    await fit(page, art, first)
    await page.locator('#artwork').click()
    await expect(card).toContainText('1 / ' + count)
  }
  await page.goto('./')
  await page.locator('#home #resume').click()
  await expect(page).toHaveURL(/eser=tutulma/)
  await expect(page.locator('.socket')).toHaveCount(20)
  for (const art of [levelFor(10), levelFor(13)]) {
    await page.goto('./?eser=' + art.slug)
    await expect(page.locator('.socket')).toHaveCount(art.pieces.length)
    await expect(page.locator('#hint')).toHaveAttribute('data-count', '3')
  }
  await page.goto('./?eser=balon')
  await expect(page.locator('.socket')).toHaveCount(9)
  await expect(page.locator('#hint')).toHaveAttribute('data-count', '2')
  expect(engine).toHaveLength(0)
})

test.describe('Yıldız Rasathanesi · Altı mücevher', () => {
  test.use({
    storageState: async ({ baseURL }, provide) => {
      const localStorage = skyCollection.map(lastGlass)
      await provide({ cookies: [], origins: [{ origin: new URL(baseURL!).origin, localStorage }] })
    },
  })

  test('WebGL olmadan altı vitray küreyi açar, iki ortak ipucu yalnızca bir kez verilir', async ({
    page,
  }) => {
    test.setTimeout(75_000)
    const engine = observeEngine(page)
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
        apply(target, canvas, args) {
          if (args[0] === 'webgl2') return null
          return Reflect.apply(target, canvas, args)
        },
      })
    })
    await page.goto('./?eser=geyik')
    await expect(page).toHaveURL(skyRoom)
    await expect(page.locator('#iris')).toBeDisabled()
    await expect(page.locator('#board')).toHaveCount(0)
    await expect(page.locator('.armillary')).toHaveAttribute('data-renderer', 'fallback')
    const poster = page.locator('img.armillary-fallback')
    await expect(poster).toBeVisible()
    await expect
      .poll(() => poster.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0)
    await page.goto('./?sayfa=koleksiyonlar')
    await page.locator('#catalog-room-sky').click()
    const room = page.locator('#light-room')
    for (const [index, art] of skyCollection.entries()) {
      await expect(page).toHaveURL(skyRoom)
      await expect(room).toHaveAttribute('data-lit', String(index))
      await expect(page.locator('#iris')).toBeDisabled()
      await expect(page.locator('#iris img[src*=geyik]')).toHaveCount(0)
      if (index === 5) await expect(room).toContainText('Son bir ışık')
      await page.locator('#pane-' + art.slug).click()
      await expect(page.locator('.socket')).toHaveCount(1)
      await fit(page, art, art.modes[art.mode]!.deck.at(-1)!)
      await expect(page.locator('#end')).toBeVisible()
      if (index === 5) await expect(page.locator('.collection-reward')).toContainText('+2 ipucu')
      else await expect(page.locator('.collection-reward')).toHaveCount(0)
      await page.locator('#room-win').click()
      await expect(room.locator('.porthole[data-lit=true]')).toHaveCount(index + 1)
      await expect(room.locator('.room-panes .stellar-jewel[data-lit=true]')).toHaveCount(index + 1)
    }
    await expect(room).toHaveAttribute('data-lit', '6')
    await expect(room).toHaveAttribute('data-reveal', 'false')
    await expect(page.locator('#iris')).toBeEnabled()
    await expect(page.locator('#iris img[src*=geyik]')).toHaveCount(1)
    expect(engine).toHaveLength(0)
    await page.goto('./?eser=atlantis')
    await expect(page.locator('#iris')).toBeDisabled()
    await page.goto('./?eser=koi')
    await expect(page.locator('#hint')).toHaveAttribute('data-count', '5')
    await page.reload()
    await expect(page.locator('#hint')).toHaveAttribute('data-count', '5')
  })
})

test.describe('Kozmik Geyik · Açılmış koleksiyon', () => {
  test.use({
    storageState: async ({ baseURL }, provide) => {
      const localStorage = skyCollection.map(({ id }) => ({
        name: 'vitra.' + id + '.v1.completed',
        value: '1',
      }))
      await provide({ cookies: [], origins: [{ origin: new URL(baseURL!).origin, localStorage }] })
    },
  })

  test('Yıldızlardan komşu çizgilerine, Hatırla kullanımından 26 camlı galeriye', async ({
    page,
  }) => {
    test.setTimeout(80_000)
    await page.goto('./?eser=geyik')
    const board = page.locator('#board')
    const recall = page.locator('#recall')
    await expect(board).toHaveAttribute('data-phase', 'preview', { timeout: 10_000 })
    await page.locator('#skip-preview').click()
    await expect(page.locator('.socket')).toHaveCount(26)
    await expect(board.locator('.constellation')).toHaveCount(1)
    expect(await board.locator('.constellation-star').count()).toBeGreaterThan(0)
    const seams = board.locator('.seam[data-piece]')
    await expect(seams).toHaveCount(0)
    await expect(page.locator('#hint, #undo')).toHaveCount(0)
    await expect(recall).toHaveAttribute('data-count', '3')
    const deer = levelFor(26)
    const [first, ...rest] = deer.modes[26]!.deck
    await fit(page, deer, first)
    const expected = [...geyikNeighbours([first])].sort((a, b) => a - b)
    expect(expected.length).toBeGreaterThan(0)
    await expect
      .poll(() =>
        seams.evaluateAll((els) =>
          els.map((el) => Number(el.getAttribute('data-piece'))).sort((a, b) => a - b),
        ),
      )
      .toEqual(expected)
    await recall.click()
    await expect(board).toHaveAttribute('data-phase', 'recall')
    await expect(board).toHaveAttribute('data-phase', 'play')
    await page.reload()
    await expect(board).toHaveAttribute('data-phase', 'play')
    await expect(recall).toHaveAttribute('data-count', '2')
    await expect(seams).toHaveCount(expected.length)
    await expect(page.locator('#g' + first)).toBeVisible()
    for (const id of rest) await fit(page, deer, id)
    await expect(board).toHaveAttribute('data-phase', 'won')
    await page.locator('#bigger').click()
    await expect(page.locator('#personal-gallery .exhibit')).toHaveCount(7)
    await page.locator('#view-geyik').click()
    await expect(page.locator('#viewer h1')).toHaveText('Kozmik Geyik')
  })

  test('Üç boyutlu mekanizma odayla yüklenir, ışık gösterisi yeniden oynatılır ve geçilir', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const engine = observeEngine(page)
    await page.goto('./?sayfa=koleksiyonlar&koleksiyon=' + sky)
    await expect(page.locator('#collection h1')).toHaveText('Gökyüzü Atlası')
    expect(engine).toHaveLength(0)
    const webgl = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2', {
        alpha: true,
        antialias: document.documentElement.dataset.quality !== 'low',
        powerPreference: 'low-power',
        preserveDrawingBuffer: false,
        stencil: false,
      })
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      return !!gl
    })
    await page.locator('.room-jump').click()
    await expect(page).toHaveURL(skyRoom)
    const room = page.locator('#light-room')
    await expect(room).toHaveAttribute('data-reveal', 'true')
    const sphere = room.locator('.armillary')
    await expect(sphere).toHaveAttribute('data-renderer', webgl ? 'three' : 'fallback', {
      timeout: 20_000,
    })
    if (webgl) {
      expect(engine.length).toBeGreaterThan(0)
      await expect(sphere.locator('canvas')).toHaveCount(1)
      const pixels = await sphere.locator('canvas').evaluate((c: HTMLCanvasElement) => c.width)
      expect(pixels).toBeGreaterThan(0)
      expect(pixels).toBeLessThanOrEqual(840)
    }
    await expect(room).toHaveAttribute('data-reveal', 'false', { timeout: 20_000 })
    await page.locator('#show-light').click()
    await expect(room).toHaveAttribute('data-reveal', 'true')
    await expect(room.locator('.star-beams path[d]')).toHaveCount(6)
    await page.locator('#show-light').click()
    await expect(room).toHaveAttribute('data-reveal', 'false')
    await page.locator('#iris').click()
    await expect(page).toHaveURL(/eser=geyik/)
    await expect(page.locator('#board')).toHaveAttribute('data-phase', 'preview', {
      timeout: 10_000,
    })
    await expect(page.locator('.armillary')).toHaveCount(0)
  })
})
