import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

test('İsteğe bağlı indirme çevrimdışı bulmacayı açar, paketi kaldırmak ilerlemeyi silmez', async ({
  page,
  context,
}, info) => {
  test.skip(
    info.project.name !== 'desktop',
    'Service worker ağ kesintisi Chromium masaüstünde sınanır.',
  )
  test.setTimeout(60_000)
  await page.goto('./')
  await page.locator('#settings').click()
  const pack = page.locator('[data-offline]')
  await expect(pack).toHaveAttribute('data-offline', 'available', { timeout: 15_000 })
  await page.locator('#download-pack').click()
  await expect(pack).toHaveAttribute('data-offline', 'downloaded', { timeout: 30_000 })
  await context.setOffline(true)
  try {
    const response = await page.goto('./?eser=koi')
    expect(response?.fromServiceWorker()).toBe(true)
    await expect(page.locator('#p0')).toBeVisible()
    await page.locator('#p0').press('Enter')
    await page.locator('#s0').click()
    await expect(page.locator('#g0')).toBeVisible()
    const imageWidth = await page.evaluate(async () => {
      const img = new Image()
      img.src = './assets/hayat.webp'
      await img.decode()
      return img.naturalWidth
    })
    expect(imageWidth).toBeGreaterThan(0)
    // A direct room visit while disconnected must still resolve both the lazy
    // engine and the six windows from the optional pack.
    const room = await page.goto('./?sayfa=isik-odasi&koleksiyon=gokyuzu-atlasi')
    expect(room?.fromServiceWorker()).toBe(true)
    await expect(page.locator('.armillary')).toHaveAttribute(
      'data-renderer',
      /^(three|fallback)$/,
      { timeout: 15000 },
    )
    await expect(page.locator('.room-panes .porthole')).toHaveCount(6)
    await page.locator('#pane-tutulma').click()
    await expect(page.locator('.socket')).toHaveCount(21)
    await expect(page.locator('#p0')).toBeVisible()
  } finally {
    await context.setOffline(false)
  }
  await page.goto('./')
  await page.locator('#settings').click()
  await page.locator('#remove-pack').click()
  await page.locator('#confirm-remove').click()
  await expect(pack).toHaveAttribute('data-offline', 'available')
  await page.goto('./?eser=koi')
  await expect(page.locator('#g0')).toBeVisible()
})
