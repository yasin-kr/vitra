import { expect, test, type Locator, type Page } from '@playwright/test'
import { levelFor } from '../src/domain/level'

async function bounds(locator: Locator) {
  await expect(locator).toBeVisible()
  const box = await locator.boundingBox()
  if (!box) throw new Error('Öğe yerleşim sırasında kayboldu.')
  return box
}

// Start off centre and carry the same relative point to the matching slot.
async function drag(page: Page, id: number, target: number, offset = 0) {
  const tile = page.locator('#p' + id)
  await tile.click({ trial: true })
  const from = await bounds(tile)
  const to = await bounds(page.locator('#s' + target))
  await page.mouse.move(from.x + from.width * (0.5 + offset), from.y + from.height * 0.5)
  await page.mouse.down()
  try {
    await page.mouse.move(to.x + to.width * (0.5 + offset), to.y + to.height * 0.5, { steps: 24 })
  } finally {
    await page.mouse.up()
  }
}

async function checkPlaced(page: Page, id: number) {
  await expect(page.locator('#g' + id)).toBeVisible()
  await expect(page.locator('#p' + id)).toBeHidden()
  await expect(page.locator('#s' + id)).toBeHidden()
}

async function activateButton(locator: Locator, touch: boolean) {
  if (touch) await locator.tap()
  else await locator.press('Enter')
}

test.beforeEach(async ({ page }) => {
  await page.goto('./?eser=kelebek')
  await expect(page.locator('#p0')).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await expect(page.locator('#undo')).toBeDisabled()
})

test('Yanlış yuva ve yanlış açı parça tüketmez', async ({ page }) => {
  await drag(page, 0, 2)
  await expect(page.locator('#p0')).not.toHaveAttribute('data-held', 'settling')
  await expect(page.locator('#p0')).toBeVisible()
  await expect(page.locator('#g0')).toBeHidden()
  await expect(page.locator('#s2')).toBeVisible()
  await drag(page, 1, 1)
  await expect(page.locator('#p1')).not.toHaveAttribute('data-held', 'settling')
  await expect(page.locator('#s1')).toBeVisible()
  await expect(page.locator('#g1')).toBeHidden()
  await expect(page.locator('#p1')).toBeVisible()
  await expect(page.locator('#undo')).toBeDisabled()
})

test('Kenardan tutulan cam oturur, geri alınır ve yeniden yüklenir', async ({ page }) => {
  // The first tutorial highlight is free.
  await expect(page.locator('#hint')).toHaveAttribute('data-count', '3')
  await drag(page, 0, 0, -0.17)
  await checkPlaced(page, 0)
  await page.locator('#undo').click()
  await expect(page.locator('#p0')).toBeVisible()
  await expect(page.locator('#s0')).toBeVisible()
  await drag(page, 0, 0, 0.16)
  await checkPlaced(page, 0)
  await page.reload()
  await checkPlaced(page, 0)
  await expect(page.locator('#p1')).toBeVisible()
})

test('İpucu camı ve yuvasını birlikte aydınlatır, haklar esere göre korunur', async ({ page }) => {
  await page.locator('#artwork').click()
  await page.locator('#open-koi').click()
  const hint = page.locator('#hint')
  const guided = page.locator('.piece.guided')
  const target = page.locator('.track.lit')
  await expect(hint).toHaveAttribute('data-count', '3')
  await expect(page.locator('#recall')).toHaveCount(0)
  await expect(guided).toHaveCount(0)
  await expect(target).toHaveCount(0)

  // The guide stays on the same glass through selection changes, reloads and rotation.
  await page.locator('#p1').focus()
  await hint.click()
  const piece = levelFor(12).pieces[1]
  await expect(guided).toHaveId('p1')
  await expect(target).toHaveAttribute('d', piece.d)
  await expect(page.locator('#message')).not.toContainText(piece.name)
  await expect(page.locator('#message')).not.toContainText(/(?:bir|iki|üç|\d+) (?:kez|defa|kere)/i)
  await expect(hint).toBeDisabled()
  await page.keyboard.press('h')
  await page.locator('#p0').focus()
  await page.reload()
  await expect(guided).toHaveId('p1')
  await page.locator('#p1').press('Enter')
  await page.locator('#p1').press('Enter')
  await expect(target).toHaveAttribute('d', piece.d)
  await expect(hint).toHaveAttribute('data-count', '2')
  await page.locator('#s1').press('Enter')
  await checkPlaced(page, 1)
  await expect(guided).toHaveCount(0)
  await expect(target).toHaveCount(0)

  for (const id of [0, 2]) {
    const tile = page.locator('#p' + id)
    await tile.focus()
    await page.keyboard.press('h')
    await expect(guided).toHaveId('p' + id)
    for (let i = 0; i <= id; i++) await tile.press('Enter')
    await page.locator('#s' + id).press('Enter')
    await checkPlaced(page, id)
  }
  await page.reload()
  await expect(hint).toHaveAttribute('data-count', '0')
  await expect(hint).toBeDisabled()
  await page.keyboard.press('h')
  await expect(guided).toHaveCount(0)
  await expect(target).toHaveCount(0)
  await page.locator('#guide').click()
  await page.locator('#again').click()
  await expect(hint).toHaveAttribute('data-count', '0')
  await page.locator('#artwork').click()
  await page.locator('#open-sinek').click()
  await expect(hint).toHaveAttribute('data-count', '3')
})

test.describe('Dar ekran', () => {
  // Establish the viewport before navigation. A resize during a drag cancels the gesture.
  test.use({ viewport: { width: 390, height: 844 } })
  test('Son cam oturunca vitray yer değiştirmez', async ({ page }) => {
    const board = page.locator('#board')
    const initial = await bounds(board)
    for (const id of [0, 1, 2]) {
      for (let n = 0; n < id; n++) await page.locator('#p' + id).click()
      await drag(page, id, id, id === 0 ? 0.15 : 0)
      await checkPlaced(page, id)
    }
    await expect(page.locator('#replay')).toBeInViewport()
    const result = await bounds(board)
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(initial[key] - result[key]), key).toBeLessThanOrEqual(1)
    }
    await page.locator('#replay').click()
    await expect(page.locator('#p0')).toBeVisible()
    await expect(page.locator('#g0')).toBeHidden()
    await expect(page.locator('#replay')).toBeHidden()
  })
})

test('Dokunma veya klavye ile yuvaya yerleştirme ve dokuz parçaya geçiş', async ({
  page,
}, testInfo) => {
  const touch = testInfo.project.use.hasTouch === true
  for (const id of [0, 1, 2]) {
    for (let n = 0; n < id; n++) await activateButton(page.locator('#p' + id), touch)
    await activateButton(page.locator('#s' + id), touch)
    await checkPlaced(page, id)
  }
  await activateButton(page.locator('#bigger'), touch)
  for (const id of [0, 4, 8]) await expect(page.locator('#p' + id)).toBeVisible()
  await expect(page.locator('#s8')).toBeVisible()
  await activateButton(page.locator('#p0'), touch)
  await activateButton(page.locator('#s0'), touch)
  await checkPlaced(page, 0)
  await expect(page.locator('#p6')).toBeVisible()
  // The introductory three pieces alone do not earn a collection badge.
  await activateButton(page.locator('#artwork'), touch)
  await expect(page.locator('#collection-progress')).toContainText(/0\s*\/\s*6/)
  await page.locator('#open-kelebek').click()
  await expect(page.locator('.socket')).toHaveCount(8)
  await checkPlaced(page, 0)
})

test('Yardım oyuna döner ve ses tercihi yenilemeden sonra korunur', async ({ page }) => {
  const sound = page.locator('#sound')
  const wasOn = (await sound.getAttribute('aria-pressed')) === 'true'
  await page.locator('#settings').click()
  await sound.click()
  await page.locator('#close-settings').click()
  await expect(sound).toHaveAttribute('aria-pressed', String(!wasOn))
  await page.reload()
  await expect(sound).toHaveAttribute('aria-pressed', String(!wasOn))
  await page.locator('#guide').click()
  await expect(page.locator('#how')).toBeVisible()
  await page.locator('#continue').click()
  await expect(page.locator('#how')).toBeHidden()
  await page.locator('#s0').click()
  await checkPlaced(page, 0)
  await page.locator('#guide').click()
  await page.locator('#again').click()
  await expect(page.locator('#p0')).toBeVisible()
  await expect(page.locator('#g0')).toBeHidden()
})

test('Dokuz camın tamamı yerleşir ve tekrar oynanabilir', async ({ page }) => {
  test.setTimeout(60_000)
  async function fill(order: number[], rotations: number[]) {
    for (const id of order) {
      for (let k = 0; k < rotations[id]; k++) await page.locator('#p' + id).click()
      // A correctly oriented tile might not be selected after another slot refills.
      if ((await page.locator('#p' + id).getAttribute('aria-pressed')) === 'true') {
        await page.locator('#s' + id).click()
      } else {
        await drag(page, id, id)
      }
      await checkPlaced(page, id)
    }
  }
  await fill([0, 1, 2], [0, 1, 2])
  await page.locator('#bigger').click()
  await fill([0, 4, 8, 6, 1, 3, 7, 2, 5], [1, 3, 2, 0, 2, 3, 1, 2, 1])
  await expect(page.locator('#end')).toContainText('Dokuz cam da yerinde')
  await page.locator('#replay').click()
  await expect(page.locator('#s8')).toBeVisible()
})
