import { statSync, readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { allArtworks } from '../src/domain/level'

it('Tüm eserler kart, önizleme ve tahta için ayrı ve sınırlı WebP dosyaları sunar', () => {
  const sizes = [
    ['-thumb', 75_000],
    ['-small', 185_000],
    ['', 750_000],
  ] as const
  for (const art of allArtworks) {
    for (const [suffix, limit] of sizes) {
      const file = 'public/assets/' + art.slug + suffix + '.webp'
      const data = readFileSync(file)
      expect(data.toString('ascii', 8, 12), file).toBe('WEBP')
      expect(data.length, file).toBeLessThan(limit)
    }
  }
  const fontBytes = ['Atelier', 'Jost'].reduce(
    (total, name) => total + statSync('public/assets/' + name + '.woff2').size,
    0,
  )
  expect(fontBytes).toBeLessThan(110000)
})
