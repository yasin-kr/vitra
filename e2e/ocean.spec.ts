import { expect, test, type Page } from '@playwright/test'
import { collection, levelFor, oceanCollection, type LevelSpec } from '../src/domain/level'
import { makeGame, place, rotate, turnsNeeded } from '../src/domain/game'
import { atlantisNeighbours } from '../src/domain/atlantis'

test.use({ reducedMotion: 'reduce' })

const ocean = 'okyanusun-kalbi'
const room = (url: URL) =>
  url.searchParams.get('sayfa') === 'isik-odasi' && url.searchParams.get('koleksiyon') === ocean
const panes = ['denizanasi', 'mercan', 'kaplumbaga', 'ahtapot', 'balina', 'ejder']

// Only use a fixture to prepare the earlier moves. Win, unlock, replay and reload in the UI.
function oneGlassLeft({ mode, id, modes }: LevelSpec) {
  let game = makeGame(mode)
  for (const piece of modes[mode]!.deck.slice(0, -1)) {
    for (let left = turnsNeeded(game, piece); left > 0; left--) game = rotate(game, piece)
    game = place(game, piece, piece)
  }
  return { name: 'vitra.' + id + '.v1', value: JSON.stringify(game) }
}

function badge({ id }: LevelSpec) {
  return { name: 'vitra.' + id + '.v1.completed', value: '1' }
}

async function placeGlass(page: Page, art: LevelSpec, id: number, pointer = false) {
  const tile = page.locator('#p' + id)
  await tile.focus()
  const turns = turnsNeeded(makeGame(art.mode), id)
  for (let i = 0; i < turns; i++) await tile.press('Enter')
  const socket = page.locator('#s' + id)
  if (pointer) await socket.click()
  else await socket.press('Enter')
  await expect(page.locator('#g' + id)).toBeVisible()
}

test('Katalogdan altı su altı vitrayına gidilir, oda ve ana sayfa ilerlemeyi korur', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.goto('./')
  await page.locator('#collections').click()
  await expect(page.locator('#catalog')).toBeVisible()
  await page.locator('#catalog-ocean').click()
  await expect(page).toHaveURL((url) => url.searchParams.get('koleksiyon') === ocean)
  await expect(page.locator('#collection h1')).toHaveText('Okyanusun Kalbi')
  await expect(page.locator('#collection .exhibit')).toHaveCount(6)
  expect(oceanCollection.map((art) => art.slug)).toEqual(panes)

  for (const art of oceanCollection) {
    await page.locator('#open-' + art.slug).click()
    await expect(page.locator('#app h1')).toHaveText(art.title)
    await expect(page.locator('.socket')).toHaveCount(art.mode)
    await expect(page.locator('#hint')).toHaveAttribute('data-count', '3')
    await expect(page.locator('#recall')).toHaveCount(0)
    if (art.slug === 'denizanasi') {
      await page.locator('#hint').click()
      await expect(page.locator('.piece.guided')).toHaveId('p0')
      await expect(page.locator('.track.lit')).toHaveAttribute('d', art.pieces[0].d)
    }
    await placeGlass(page, art, 0, true)
    await page.locator('#artwork').click()
    await expect(page.locator('#open-' + art.slug)).toContainText('1 / ' + art.mode)
  }

  await page.locator('.room-jump').click()
  await expect(page).toHaveURL(room)
  await page.reload()
  await expect(page.locator('#iris')).toBeDisabled()
  await expect(page.locator('#light-room')).toHaveAttribute('data-lit', '0')
  await page.locator('#room-back').click()
  await expect(page.locator('#collection h1')).toHaveText('Okyanusun Kalbi')
  await page.goto('./')
  await page.locator('#home #resume').click()
  await expect(page).toHaveURL(/eser=ejder/)
  await expect(page.locator('#g0')).toBeVisible()
  await page.goto('./?eser=denizanasi')
  await expect(page.locator('#hint')).toHaveAttribute('data-count', '2')
  await expect(page.locator('#g0')).toBeVisible()
})

test.describe('Okyanusun Kalbi · Altı ışık', () => {
  test.use({
    storageState: async ({ baseURL }, provide) => {
      const localStorage = oceanCollection.map(oneGlassLeft)
      await provide({ cookies: [], origins: [{ origin: new URL(baseURL!).origin, localStorage }] })
    },
  })

  test('Her eserde bir kabuk yanar, altıncıda Atlantis açılır ve iki ortak ipucu bir kez verilir', async ({
    page,
  }) => {
    test.setTimeout(75_000)
    await page.goto('./?sayfa=koleksiyonlar')
    await page.locator('#catalog-room-ocean').click()
    const iris = page.locator('#iris')
    for (const [index, art] of oceanCollection.entries()) {
      await expect(page).toHaveURL(room)
      await expect(iris).toBeDisabled()
      await expect(page.locator('#iris img')).toHaveCount(0)
      await page.locator('#pane-' + art.slug).click()
      await expect(page.locator('.socket')).toHaveCount(1)
      await placeGlass(page, art, art.modes[art.mode]!.deck.at(-1)!)
      await expect(page.locator('#end')).toBeVisible()
      if (index === 5) await expect(page.locator('.collection-reward')).toContainText('+2 ipucu')
      else await expect(page.locator('.collection-reward')).toHaveCount(0)
      await page.locator('#room-win').click()
      await expect(page.locator('#light-room')).toHaveAttribute('data-lit', String(index + 1))
      await expect(page.locator('.oyster-seal[data-lit=true]')).toHaveCount(index + 1)
      await expect(page.locator('.porthole[data-lit=true]')).toHaveCount(index + 1)
    }

    await expect(iris).toBeEnabled()
    await expect(page.locator('#iris img')).toHaveAttribute('src', /atlantis/)
    await page.locator('#show-light').click()
    await page.reload()
    await iris.click()
    await expect(page.locator('#app h1')).toHaveText('Kayıp Atlantis')
    await page.locator('#skip-preview').click()
    const board = page.locator('#board')
    const seams = board.locator('.seam')
    await expect(page.locator('.socket')).toHaveCount(22)
    await expect(seams).toHaveCount(0)
    await expect(page.locator('#hint, #undo')).toHaveCount(0)
    const secret = levelFor(22)
    const [first, ...rest] = secret.modes[22]!.deck
    await expect(page.locator('#recall')).toBeEnabled()
    await placeGlass(page, secret, first, true)
    const neighbours = [...atlantisNeighbours([first])].sort((a, b) => a - b)
    expect(neighbours.length).toBeGreaterThan(0)
    await expect
      .poll(() =>
        seams.evaluateAll((els) =>
          els.map((el) => Number(el.getAttribute('data-piece'))).sort((a, b) => a - b),
        ),
      )
      .toEqual(neighbours)
    await page.reload()
    await expect(board).toHaveAttribute('data-phase', 'play')
    await expect(page.locator('#g' + first)).toBeVisible()
    await expect(seams).toHaveCount(neighbours.length)
    await expect(page.locator('#recall')).toBeEnabled()
    for (const id of rest) await placeGlass(page, secret, id)
    await expect(board).toHaveAttribute('data-phase', 'won')
    await page.locator('#bigger').click()
    await expect(page.locator('#personal-gallery .exhibit')).toHaveCount(7)
    await page.locator('#view-atlantis').click()
    await expect(page.locator('#viewer h1')).toHaveText('Kayıp Atlantis')

    await page.goto('./?eser=hayat')
    await expect(page.locator('#iris')).toBeDisabled()
    await expect(page.locator('#pane-kelebek')).toHaveAttribute('data-lit', 'false')
    await page.goto('./?eser=koi')
    await expect(page.locator('#hint')).toHaveAttribute('data-count', '5')
    await page.reload()
    await expect(page.locator('#hint')).toHaveAttribute('data-count', '5')
  })
})

test.describe('İki bağımsız gizli vitray', () => {
  test.use({
    storageState: async ({ baseURL }, provide) => {
      const localStorage = collection.map(badge)
      await provide({ cookies: [], origins: [{ origin: new URL(baseURL!).origin, localStorage }] })
    },
  })

  test('Eski koleksiyon Atlantis kilidini açmaz, iki ödül birikir ve Hatırla hakları ayrıdır', async ({
    page,
  }) => {
    test.setTimeout(50_000)
    await page.goto('./?eser=atlantis')
    await expect(page).toHaveURL(room)
    await expect(page.locator('#iris')).toBeDisabled()
    await expect(page.locator('#board')).toHaveCount(0)
    await expect(page.locator('#light-room')).toHaveAttribute('data-lit', '0')
    await page.evaluate((badges) => {
      for (const { name, value } of badges) localStorage.setItem(name, value)
    }, oceanCollection.map(badge))
    await page.goto('./?eser=atlantis')
    const board = page.locator('#board')
    const recall = page.locator('#recall')
    await expect(board).toHaveAttribute('data-phase', 'preview')
    await page.locator('#skip-preview').click()
    for (const count of [3, 2, 1]) {
      await expect(recall).toHaveAttribute('data-count', String(count))
      await recall.click()
      await expect(board).toHaveAttribute('data-phase', 'recall')
      await expect(board).toHaveAttribute('data-phase', 'play')
    }
    await page.reload()
    await expect(board).toHaveAttribute('data-phase', 'play')
    await expect(recall).toHaveAttribute('data-count', '0')
    await expect(recall).toBeDisabled()
    await page.goto('./?eser=hayat')
    await page.locator('#skip-preview').click()
    await expect(recall).toHaveAttribute('data-count', '3')
    await page.goto('./?eser=mercan')
    await expect(page.locator('#hint')).toHaveAttribute('data-count', '7')
  })
})
