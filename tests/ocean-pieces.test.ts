import { describe, expect, it } from 'vitest'
import { oceanPieces } from '../src/domain/ocean'
import { distance, middle } from '../src/game/geometry'

describe('Okyanusun Kalbi glass cuts', () => {
  it('assigns every cut its own outline', () => {
    const paths = Object.values(oceanPieces)
      .flat()
      .map((piece) => piece.d)
    expect(new Set(paths).size).toBe(paths.length)
  })

  for (const [slug, pieces] of Object.entries(oceanPieces)) {
    it(slug + ' keeps every socket center clear of nearby targets on a narrow board', () => {
      const scale = 294 / 1000
      for (const [index, piece] of pieces.entries()) {
        const center = middle(piece)
        for (const other of pieces.slice(0, index)) {
          expect(distance(center, middle(other)) * scale).toBeGreaterThanOrEqual(28)
        }
      }
    })
  }
})
