import { expect, test } from '@playwright/test'

type Sample = { decoded: boolean; energy: number; frames: number }
type AudioTestWindow = Window & { playedGlass?: Sample[] }

test('Dönüş ve yerleşme ayrı cam kayıtlarını çalar, sessiz mod ikisini de durdurur', async ({
  page,
}) => {
  // Observe the browser's real decoder and playback methods without stubbing either one.
  await page.addInitScript(() => {
    const decoded = new WeakSet<AudioBuffer>()
    const played: Sample[] = []
    ;(window as AudioTestWindow).playedGlass = played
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
      const buffer = this.buffer
      if (!buffer || !decoded.has(buffer)) return
      const energy = buffer.getChannelData(0).reduce((sum, n) => sum + n * n, 0)
      played.push({ decoded: decoded.has(buffer), energy, frames: buffer.length })
    }
  })

  await page.goto('./?eser=kelebek')
  const played = () => page.evaluate(() => (window as AudioTestWindow).playedGlass ?? [])
  const sound = page.locator('#sound')
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#p1').click()
  await expect.poll(played).toHaveLength(1)
  await page.locator('#s1').click()
  await expect(page.locator('#g1')).toBeVisible()
  await expect.poll(played).toHaveLength(2)

  const samples = await played()
  for (const sample of samples) {
    expect(sample.decoded).toBe(true)
    expect(sample.energy).toBeGreaterThan(0.001)
  }
  expect(samples[0]).not.toEqual(samples[1])

  await page.locator('#settings').click()
  await sound.click()
  await page.locator('#close-settings').click()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await page.locator('#p2').click()
  await page.locator('#p2').click()
  await page.locator('#s2').click()
  await expect(page.locator('#g2')).toBeVisible()
  await expect(page.locator('#undo')).toBeEnabled()
  expect(await played()).toEqual(samples)
})
