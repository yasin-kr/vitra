import { expect, test } from '@playwright/test'
import { levelFor } from '../src/domain/level'

test.use({ reducedMotion: 'reduce' })

test('Ana sayfa öğreticiyi başlatır ve son hamleyi korur, eğitim galeride eser sayılmaz', async ({
  page,
}) => {
  await page.goto('./')
  const home = page.locator('#home')
  await expect(home).toBeVisible()
  await page.locator('#my-gallery').click()
  await expect(page).toHaveURL((url) => url.searchParams.get('sayfa') === 'galerim')
  await expect(page.locator('#gallery-empty')).toBeVisible()
  await page.locator('#back-home').click()
  await expect(home).toBeVisible()
  await home.locator('#resume').click()
  await expect(page).toHaveURL(/eser=kelebek/)
  await expect(page.locator('.socket')).toHaveCount(3)
  await page.locator('#s0').click()
  await expect(page.locator('#g0')).toBeVisible()
  await page.locator('#artwork').click()
  await expect(home).toBeVisible()
  await page.reload()
  await expect(home.locator('#resume')).toContainText('Kaldığın yerden devam et')
  await home.locator('#resume').click()
  await expect(page.locator('#g0')).toBeVisible()
  await expect(page.locator('.socket')).toHaveCount(2)
  for (const id of [1, 2]) {
    for (let k = 0; k < id; k++) await page.locator('#p' + id).press('Enter')
    await page.locator('#s' + id).press('Enter')
    await expect(page.locator('#g' + id)).toBeVisible()
  }
  await expect(page.locator('#end')).toBeVisible()
  await page.locator('#artwork').click()
  await expect(home).toBeVisible()
  await page.locator('#my-gallery').click()
  await expect(page.locator('#gallery-empty')).toBeVisible()
  await expect(page.locator('#personal-gallery [id^="view-"]')).toHaveCount(0)
})

test('Altı eser serbestçe açılır ve son vitray koleksiyon yenilenince devam eder', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.goto('./')
  await page.locator('#collections').click()
  await expect(page).toHaveURL((url) => url.searchParams.get('sayfa') === 'koleksiyonlar')
  await page.locator('#catalog-garden').click()
  const gallery = page.locator('#collection')
  await expect(gallery).toBeVisible()
  await expect(gallery.locator('h1')).toContainText('Işığın İzinde')
  await expect(gallery.locator('[id^="open-"]')).toHaveCount(6)
  await expect(page.locator('#collection-progress')).toContainText(/0\s*\/\s*6/)
  await page.locator('#settings').click()
  await page.locator('#sound').click()
  await page.locator('#close-settings').click()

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

test('Galeride biten eseri görmek tekrar oyununu ve son oynanan vitrayı değiştirmez', async ({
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
  await page.locator('#p0').press('Enter')
  await page.locator('#s0').press('Enter')
  await expect(page.locator('#g0')).toBeVisible()
  await page.locator('#artwork').click()
  await expect(page.locator('#collection')).toBeVisible()
  await page.reload()
  await expect(page.locator('#open-tavus')).toHaveAttribute('data-completed', 'true')
  await expect(page.locator('#collection-progress')).toContainText(/1\s*\/\s*6/)

  // The latest unfinished puzzle differs from the artwork being viewed.
  await page.locator('#open-koi').click()
  await page.locator('#p0').press('Enter')
  await page.locator('#s0').press('Enter')
  await expect(page.locator('#g0')).toBeVisible()
  await page.locator('#artwork').click()
  await page.locator('#back-home').click()
  await page.locator('#catalog-back').click()
  await page.locator('#my-gallery').click()
  await expect(page.locator('#personal-gallery [id^="view-"]')).toHaveCount(1)
  await expect(page.locator('#gallery-empty')).toBeHidden()
  await page.locator('#view-tavus').click()
  await expect(page.locator('#viewer')).toBeVisible()
  await page.locator('#close-viewer').click()
  await expect(page.locator('#viewer')).toBeHidden()
  await page.locator('#back-home').click()
  await expect(page.locator('#home')).toBeVisible()
  await page.reload()
  await page.locator('#home #resume').click()
  await expect(page).toHaveURL(/eser=koi/)
  await expect(page.locator('#g0')).toBeVisible()
  await expect(page.locator('.socket')).toHaveCount(11)
  await page.locator('#artwork').click()
  await page.locator('#collections').click()
  await page.locator('#catalog-garden').click()
  await page.locator('#open-tavus').click()
  await expect(page.locator('#g0')).toBeVisible()
  await expect(page.locator('.socket')).toHaveCount(17)
})

test('Galeride iki tamamlanmış eser arasında geçilir ve tarayıcının geri tuşu albüme döner', async ({
  page,
}) => {
  test.setTimeout(70_000)
  await page.goto('./?eser=sinek')
  for (const mode of [10, 12] as const) {
    const { deck, rotation } = levelFor(mode).modes[mode]!
    for (const id of deck) {
      const tile = page.locator('#p' + id)
      await tile.focus()
      for (let k = 0; k < (4 - (rotation[id] % 4)) % 4; k++) await tile.press('Enter')
      await page.locator('#s' + id).press('Enter')
      await expect(page.locator('#g' + id)).toBeVisible()
    }
    await page.locator('#bigger').click()
    await expect(page.locator('#personal-gallery')).toBeVisible()
    if (mode === 10) {
      await page.getByRole('button', { name: 'Koleksiyonlara git' }).click()
      await page.locator('#catalog-garden').click()
      await page.locator('#open-koi').click()
    }
  }
  await page.locator('#view-sinek').click()
  await expect(page.locator('#viewer h1')).toHaveText('Sinek Kuşu')
  await page.getByRole('button', { name: 'Sonraki vitray' }).click()
  await expect(page.locator('#viewer h1')).toHaveText('Ay Işığında Koi')
  await page.reload()
  await expect(page.locator('#viewer h1')).toHaveText('Ay Işığında Koi')
  await page.goBack()
  await expect(page.locator('#personal-gallery .exhibit')).toHaveCount(2)
  await page.goto('./?sayfa=galerim&vitray=baykus')
  await expect(page.locator('#personal-gallery .exhibit')).toHaveCount(2)
  await expect(page.locator('#viewer')).toHaveCount(0)
})
