import { expect, test } from '@playwright/test'
import { levelFor } from '../src/domain/level'

test.use({ reducedMotion: 'reduce' })

test('Altı eser serbestçe açılır ve son vitray ana sayfa yenilenince devam eder', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.goto('./')
  const gallery = page.locator('#collection')
  await expect(gallery).toBeVisible()
  await expect(gallery.locator('h1')).toContainText('Işığın İzinde')
  await expect(gallery.locator('[id^="open-"]')).toHaveCount(6)
  await expect(page.locator('#collection-progress')).toContainText(/0\s*\/\s*6/)
  await page.locator('#sound').click()

  for (const mode of [3, 12, 10, 14, 16, 18] as const) {
    const { slug, title } = levelFor(mode)
    await page.locator('#open-' + slug).click()
    await expect(page).toHaveURL((url) => url.searchParams.get('eser') === slug)
    await expect(page.locator('h1')).toContainText(title)
    await expect(page.locator('.socket')).toHaveCount(mode)
    await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
    if (mode !== 3) await page.locator('#p0').click()
    await page.locator('#s0').click()
    await expect(page.locator('#g0')).toBeVisible()
    await page.locator('#artwork').click()
    await expect(gallery).toBeVisible()
    await expect(page).toHaveURL((url) => !url.searchParams.has('eser'))
  }

  await page.reload()
  await page.locator('#resume').click()
  await expect(page).toHaveURL(/eser=tavus/)
  await expect(page.locator('#g0')).toBeVisible()
  await expect(page.locator('.socket')).toHaveCount(17)
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
})

test('Tavus Kuşu klavyeyle tamamlanır, tekrar oynansa bile koleksiyon rozeti korunur', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.goto('./?eser=tavus')
  const { deck, rotation } = levelFor(18).modes[18]!
  for (const id of deck) {
    const tile = page.locator('#p' + id)
    await tile.focus()
    const turns = (4 - (rotation[id] % 4)) % 4
    for (let i = 0; i < turns; i++) await tile.press('Enter')
    await page.locator('#s' + id).press('Enter')
    await expect(page.locator('#g' + id)).toBeVisible()
  }
  await expect(page.locator('.gem.filled')).toHaveCount(18)
  await page.locator('#replay').click()
  await expect(page.locator('.socket')).toHaveCount(18)
  await page.locator('#artwork').click()
  await expect(page.locator('#collection')).toBeVisible()
  await page.reload()
  await expect(page.locator('#open-tavus')).toHaveAttribute('data-completed', 'true')
  await expect(page.locator('#collection-progress')).toContainText(/1\s*\/\s*6/)
})
