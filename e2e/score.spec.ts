import { test, expect } from '@playwright/test'
import { build } from 'vite'
import type { Score, ScoreMix } from '../src/audio/Score'

declare const VitraAudio: { Score: typeof Score }

test('İki koleksiyonda dört zamanın bas notaları, ortam ve açılışlar kırpılmadan duyuluyor', async ({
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
    const measure = async (
      time: ScoreMix['time'],
      mode: 'music' | 'ambience' | 'room',
      ocean: boolean,
    ) => {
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
        ocean,
        page: mode === 'room' ? 'room' : ocean ? 'collection' : 'home',
        progress: 0,
        masterpiece: false,
        music: mode === 'ambience' ? 0 : 1,
        ambience: mode === 'music' ? 0 : 1,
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
      // The conch swells into its pitch, while the piano attacks immediately.
      // Inspect the opening chord before another bass note can be scheduled.
      const from = ocean ? rate * 0.2 : 0
      const to = rate * (ocean ? 0.75 : 0.35)
      const bass = [42, 47, 39, 44]
        .map((key) => {
          const step = (2 * Math.PI * (440 * 2 ** ((key - 69) / 12))) / rate
          let re = 0
          let im = 0
          for (let i = from; i < to; i++) {
            re += samples[i] * Math.cos(i * step)
            im += samples[i] * Math.sin(i * step)
          }
          return { key, energy: re * re + im * im }
        })
        .sort((a, b) => b.energy - a.energy)[0].key
      return { ocean, mode, time, bass, peak, rms: Math.sqrt(energy / (2 * samples.length)) }
    }
    const measures = []
    for (const ocean of [false, true]) {
      for (const time of times) measures.push(await measure(time, 'music', ocean))
      measures.push(
        await measure('morning', 'ambience', ocean),
        await measure('day', 'room', ocean),
      )
    }
    return measures
  })
  await info.attach('Web Audio', { contentType: 'application/json', body: JSON.stringify(results) })
  for (const ocean of [false, true]) {
    const music = results.filter((r) => r.ocean === ocean && r.mode === 'music')
    expect(music.map((r) => r.bass)).toEqual([42, 47, 39, 44])
  }
  for (const result of results) {
    expect(result.rms).toBeGreaterThan(0.001)
    expect(result.peak).toBeLessThan(0.99)
  }
})
