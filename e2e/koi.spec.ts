import { expect, test, type Page } from '@playwright/test'

async function seat(page: Page, id: number, turns: number) {
  const tile = page.locator('#p' + id)
  // Focus also selects glass that is already aligned, without adding a quarter turn.
  await tile.focus()
  for (let turn = 0; turn < turns; turn++) await tile.press('Enter')
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#s' + id).click()
  await expect(page.locator('#g' + id)).toBeVisible()
  await expect(tile).toBeHidden()
  await expect(page.locator('#s' + id)).toBeHidden()
}

test('Koi doğrudan açılır, on iki cam yerleşir ve aynı eser tekrar oynanır', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('./?eser=koi')
  await expect(page.locator('h1')).toContainText('Ay Işığında Koi')
  await expect(page.locator('.socket')).toHaveCount(12)
  const turns = [1, 2, 3, 2, 0, 1, 3, 1, 2, 3, 2, 1]
  for (const id of [0, 1, 2, 3, 4, 5, 9, 7, 11, 6, 10, 8]) {
    await seat(page, id, turns[id])
  }
  await expect(page.locator('#end h2')).toHaveText('Ay ışığı suya düştü')
  await expect(page.locator('.gem.filled')).toHaveCount(12)
  await page.locator('#replay').click()
  await expect(page.locator('.socket')).toHaveCount(12)
  await expect(page.locator('.gem.filled')).toHaveCount(0)
  await expect(page.locator('#p0')).toBeVisible()
  await expect(page.locator('#undo')).toBeDisabled()
})

test('Kelebek ve Koi arasında geçiş ve yenileme iki kaydı ayrı tutar', async ({ page }) => {
  await page.goto('./?eser=kelebek')
  await seat(page, 0, 0)
  await page.locator('#artwork').click()
  await page.locator('#open-koi').click()
  await expect(page).toHaveURL(/eser=koi/)
  await expect(page.locator('.socket')).toHaveCount(12)
  await seat(page, 1, 2)
  await page.reload()
  await expect(page.locator('#g1')).toBeVisible()
  await expect(page.locator('#s0')).toBeVisible()
  await expect(page.locator('#p3')).toBeVisible()
  await page.locator('#artwork').click()
  await page.locator('#open-kelebek').click()
  await expect(page).toHaveURL(/eser=kelebek/)
  await page.reload()
  await expect(page.locator('h1')).toContainText('Kelebek Bahçesi')
  await expect(page.locator('#g0')).toBeVisible()
  await expect(page.locator('#s1')).toBeVisible()
  await expect(page.locator('.socket')).toHaveCount(2)
  await page.locator('#artwork').click()
  await page.locator('#open-koi').click()
  await expect(page.locator('#g1')).toBeVisible()
  await expect(page.locator('.socket')).toHaveCount(11)
})

test('Yardımdan ses denemesi sessiz modu kapatır, yerleşen camı ve dönüşü korur', async ({
  page,
}) => {
  // Observe real Web Audio starts, leaving decoding and the output graph intact.
  type ObservedWindow = typeof window & { glassStarts: number }
  await page.addInitScript(() => {
    const observed = window as ObservedWindow
    observed.glassStarts = 0
    const decoded = new WeakSet<AudioBuffer>()
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = function (...args) {
      const result = decode.apply(this, args)
      void result.then(
        (buffer) => decoded.add(buffer),
        () => {},
      )
      return result
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args)
      if (this.buffer && decoded.has(this.buffer) && this.context.state === 'running')
        observed.glassStarts++
    }
  })
  await page.goto('./?eser=koi')
  const sound = page.locator('#sound')
  await page.locator('#settings').click()
  await sound.click()
  await page.locator('#close-settings').click()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await seat(page, 0, 1)
  await page.locator('#p1').press('Enter')
  await page.locator('#guide').click()
  const sample = page.locator('#sound-test')
  await expect(sample).toHaveText('Sesi aç ve dene')
  const starts = () => page.evaluate(() => (window as ObservedWindow).glassStarts)
  expect(await starts()).toBe(0)
  await sample.click()
  await expect.poll(starts).toBe(1)
  await expect(sample).toHaveText('Cam sesini dene')
  await page.locator('#continue').click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#g0')).toBeVisible()
  await expect(page.locator('#p1')).toHaveAttribute('aria-pressed', 'true')
  await seat(page, 1, 1)
  await expect(page.locator('.gem.filled')).toHaveCount(2)
})
