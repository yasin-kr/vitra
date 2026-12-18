import { expect, test, type Page } from '@playwright/test'
import { collection, levelFor, type Mode } from '../src/domain/level'
import { makeGame, place, rotate, turnsNeeded } from '../src/domain/game'

test.use({ reducedMotion: 'reduce' })

// Seed the pre-room v1 save format once per context. Reloads then use the player's actual moves.
function savedBoard(mode: Mode, placements: number) {
  const art = levelFor(mode)
  let game = makeGame(mode)
  for (const id of art.modes[mode]!.deck.slice(0, placements)) {
    for (let left = turnsNeeded(game, id); left > 0; left--) game = rotate(game, id)
    game = place(game, id, id)
  }
  return { name: 'vitra.' + art.id + '.v1', value: JSON.stringify(game) }
}

async function fitGlass(page: Page, mode: Mode, id: number) {
  const tile = page.locator('#p' + id)
  await tile.focus()
  const rotation = levelFor(mode).modes[mode]!.rotation[id]
  for (let turn = 0; turn < (4 - (rotation % 4)) % 4; turn++) await tile.press('Enter')
  await page.locator('#s' + id).press('Enter')
  await expect(page.locator('#g' + id)).toBeVisible()
}

test('Boş pencereden başlayan eğitim odaya döner ve gizli pencereyi açmaz', async ({ page }) => {
  await page.goto('./')
  await page.locator('#room-link').click()
  await expect(page).toHaveURL((url) => url.searchParams.get('sayfa') === 'isik-odasi')
  const room = page.locator('#light-room')
  await expect(room).toBeVisible()
  await expect(room.locator('[id^="pane-"]')).toHaveCount(6)
  await expect(page.locator('#room-progress')).toContainText(/0\s*\/\s*6/)
  await expect(page.locator('#iris')).toBeDisabled()
  await page.locator('#pane-kelebek').click()
  await expect(page.locator('.socket')).toHaveCount(3)
  for (const id of [0, 1, 2]) await fitGlass(page, 3, id)
  await expect(page.locator('#end')).toBeVisible()
  await page.locator('#artwork').click()
  await expect(room).toBeVisible()
  await expect(room.locator('[id^="pane-"][data-lit="true"]')).toHaveCount(0)
  await expect(page.locator('#room-progress')).toContainText(/0\s*\/\s*6/)
  await page.locator('#room-back').click()
  await expect(page.locator('#home')).toBeVisible()
})

test.describe('Önceki sürümden kalan vitraylar', () => {
  test.use({
    storageState: async ({ baseURL }, provide) => {
      const localStorage = [
        savedBoard(9, 9), // A completed puzzle from before the introduction of badges.
        ...collection
          .slice(1, 5)
          .map(({ id }) => ({ name: 'vitra.' + id + '.v1.completed', value: '1' })),
        savedBoard(18, 17),
      ]
      await provide({ cookies: [], origins: [{ origin: new URL(baseURL!).origin, localStorage }] })
    },
  })

  test('Beş vitrayla doğrudan bağlantı kilitlidir, altıncı vitray bitince Hayat Ağacı açılır', async ({
    page,
  }) => {
    test.setTimeout(75_000)
    await page.goto('./?eser=hayat')
    await expect(page.locator('#light-room')).toBeVisible()
    await expect(page.locator('#board')).toHaveCount(0)
    await expect(page.locator('#room-progress')).toContainText(/5\s*\/\s*6/)
    await expect(page.locator('#pane-kelebek')).toHaveAttribute('data-lit', 'true')
    await expect(page.locator('[id^="pane-"][data-lit="true"]')).toHaveCount(5)
    await expect(page.locator('#iris')).toHaveAttribute('aria-disabled', 'true')
    await page.locator('#pane-tavus').click()
    await expect(page.locator('.socket')).toHaveCount(1)
    await fitGlass(page, 18, levelFor(18).modes[18]!.deck[17])
    await page.locator('#room-win').click()
    await expect(page.locator('#room-progress')).toContainText(/6\s*\/\s*6/)
    await expect(page.locator('[id^="pane-"][data-lit="true"]')).toHaveCount(6)
    const iris = page.locator('#iris')
    await expect(iris).toBeEnabled()
    await page.reload()
    await iris.click()
    await expect(page).toHaveURL((url) => url.searchParams.get('eser') === 'hayat')
    await expect(page.locator('h1')).toHaveText('Hayat Ağacı')
    await expect(page.locator('.socket')).toHaveCount(20)

    const [first, ...rest] = levelFor(20).modes[20]!.deck
    await fitGlass(page, 20, first)
    await page.locator('#artwork').click()
    await expect(page.locator('#light-room')).toBeVisible()
    await page.reload()
    await iris.click()
    await expect(page.locator('#g' + first)).toBeVisible()
    await expect(page.locator('.socket')).toHaveCount(19)
    for (const id of rest) await fitGlass(page, 20, id)
    await expect(page.locator('#end')).toBeVisible()

    await page.goto('./?sayfa=galerim')
    await expect(page.locator('#personal-gallery [id^="view-"]')).toHaveCount(7)
    await page.locator('#view-hayat').click()
    await expect(page.locator('#viewer h1')).toHaveText('Hayat Ağacı')
    await page.goto('./?sayfa=koleksiyonlar')
    await expect(page.locator('#collection-progress')).toContainText(/6\s*\/\s*6/)
    await expect(page.locator('#collection [id^="open-"]')).toHaveCount(6)
  })
})
