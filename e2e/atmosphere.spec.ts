import { expect, test } from '@playwright/test'

// Use the browser network for fault injection. The real service worker
// has its own online, offline and removal scenario in offline.spec.ts.
test.use({ serviceWorkers: 'block' })

test('Yerel saati izler, ses seviyelerini ve grafik tercihini yenilemede korur', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-18T08:15:00Z'))
  await page.goto('./')
  const root = page.locator('html')
  const hour = await page.evaluate(() => new Date().getHours())
  await expect(root).toHaveAttribute(
    'data-time',
    hour < 6 || hour >= 21 ? 'night' : hour < 10 ? 'morning' : hour < 17 ? 'day' : 'evening',
  )
  await page.locator('#settings').click()
  const panel = page.locator('#settings-dialog')
  await expect(panel).toBeVisible()
  await page.locator('#mix-music').press('Home')
  await page.locator('#mix-ambience').press('End')
  await page.locator('#mix-effects').press('Home')
  await page.locator('#quality-low').click()
  await expect(root).toHaveAttribute('data-quality', 'low')
  await page.locator('#sound').click()
  await expect(page.locator('#mix-music')).toBeDisabled()
  await page.locator('#sound').click()
  await page.locator('#close-settings').click()
  await page.reload()
  await page.locator('#settings').click()
  await expect(page.locator('#mix-music')).toHaveValue('0')
  await expect(page.locator('#mix-ambience')).toHaveValue('100')
  await expect(page.locator('#mix-effects')).toHaveValue('0')
  await expect(page.locator('#quality-low')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#try-glass').click()
  await expect(page.locator('#mix-effects')).toHaveValue('75')
  await page.locator('#quality-auto').click()
  await expect(page.locator('#quality-auto')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#close-settings').click()
  await expect(panel).toBeHidden()
})
test('Koleksiyon yalnızca kartları açar, büyük doku gecikirse oynanabilir önizleme kalır', async ({
  page,
}) => {
  const full: string[] = []
  page.on('request', (request) => {
    if (/\/(kelebek|baykus|koi|sinek|tavus|tilki|hayat)\.webp$/.test(request.url()))
      full.push(request.url())
  })
  let intercepted = 0
  await page.context().route('**/assets/koi.webp', async (route) => {
    intercepted++
    await route.fulfill({ status: 503, contentType: 'text/plain', body: 'Offline' })
  })
  await page.goto('./?sayfa=koleksiyonlar&koleksiyon=isigin-izinde')
  await expect(page.locator('#open-koi img')).toHaveAttribute('src', /koi-thumb.webp/)
  expect(full).toHaveLength(0)
  await page.locator('#open-koi').click()
  await expect.poll(() => intercepted).toBeGreaterThan(0)
  const atlas = page.locator('#atlas')
  await expect(atlas).toHaveAttribute('href', /koi-(thumb|small)\.webp/)
  await page.locator('#p0').press('Enter')
  await page.locator('#s0').click()
  await expect(page.locator('#g0')).toBeVisible()
  expect(full.some((url) => url.endsWith('koi.webp'))).toBe(true)
  await expect(atlas).toHaveAttribute('href', /koi-(thumb|small)\.webp/)
})
test('Son camın gösterisi geçilebilir ve yenilemede tekrarlanmaz', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => localStorage.setItem('vitra.quality.v1', 'medium'))
  await page.goto('./?eser=kelebek')
  for (let i = 0; i < 3; i++) {
    const tile = page.locator('#p' + i)
    for (let k = 0; k < i; k++) await tile.press('Enter')
    await page.locator('#s' + i).click()
    await expect(page.locator('#g' + i)).toBeVisible()
  }
  await page.locator('#skip-finale').click()
  await expect(page.locator('#end')).toBeVisible()
  await page.reload()
  await expect(page.locator('.socket')).toHaveCount(9)
  await expect(page.locator('#skip-finale')).toHaveCount(0)
})
