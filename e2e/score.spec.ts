import { test, expect } from '@playwright/test'
import { build } from 'vite'
import type { Score, ScoreMix } from '../src/audio/Score'

declare const VitraAudio: { Score: typeof Score }

test('Dört zamanın bas notaları farklı, ortam sesi ve Uyanış kırpılmadan duyuluyor', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'phone', 'Masaüstü projesi aynı Chromium ses motorunu ölçüyor.')
  // Compile the same source in memory, without adding test hooks to the app
  // or relying on hashed asset names in the production preview.
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      lib: { entry: 'src/audio/Score.ts', formats: ['iife'], name: 'VitraAudio' },
      write: false,
    },
  })
  const bundle = Array.isArray(output) ? output[0] : output
  if (!('output' in bundle)) throw new Error('Ses modülü derlenemedi')
  await page.addScriptTag({ content: bundle.output[0].code })

  const results = await page.evaluate(async () => {
    const rate = 44100
    const times = ['morning', 'day', 'evening', 'night'] as const
    const measure = async (time: ScoreMix['time'], mode: 'home' | 'wind' | 'room') => {
      const audio = new OfflineAudioContext(2, rate * (mode === 'room' ? 5 : 1), rate)
      // Offline contexts are "suspended" until startRendering. Let the real
      // engine schedule its first chord before the offline clock starts.
      const context = new Proxy(audio, {
        get(target, key) {
          if (key === 'state') return 'running'
          const value = Reflect.get(target, key, target)
          return typeof value === 'function' ? value.bind(target) : value
        },
      })
      const score = new VitraAudio.Score(context as unknown as AudioContext)
      score.update({
        time,
        page: mode === 'room' ? 'room' : 'home',
        progress: 0,
        masterpiece: false,
        music: mode === 'wind' ? 0 : 1,
        ambience: mode === 'home' ? 0 : 1,
      })
      if (mode === 'room') score.reveal()
      const buffer = await audio.startRendering()
      score.dispose()
      const samples = buffer.getChannelData(0)
      let peak = 0
      let energy = 0
      for (let c = 0; c < 2; c++) {
        for (const sample of buffer.getChannelData(c)) {
          peak = Math.max(peak, Math.abs(sample))
          energy += sample * sample
        }
      }
      // Measure the fundamental during the opening chord, before the next
      // eighth note, independently of the device and real-time timer jitter.
      const bass = [42, 47, 39, 44]
        .map((key) => {
          const step = (2 * Math.PI * (440 * 2 ** ((key - 69) / 12))) / rate
          let re = 0
          let im = 0
          for (let i = 0; i < rate * 0.35; i++) {
            re += samples[i] * Math.cos(i * step)
            im += samples[i] * Math.sin(i * step)
          }
          return { key, energy: re * re + im * im }
        })
        .sort((a, b) => b.energy - a.energy)[0].key
      return { mode, time, bass, peak, rms: Math.sqrt(energy / (2 * samples.length)) }
    }
    const measures = []
    for (const time of times) measures.push(await measure(time, 'home'))
    measures.push(await measure('morning', 'wind'), await measure('day', 'room'))
    return measures
  })
  await info.attach('Web Audio', { contentType: 'application/json', body: JSON.stringify(results) })
  expect(results.slice(0, 4).map((r) => r.bass)).toEqual([42, 47, 39, 44])
  for (const result of results) {
    expect(result.rms).toBeGreaterThan(0.001)
    expect(result.peak).toBeLessThan(0.99)
  }
})
