import { describe, expect, it } from 'vitest'
import { skyPieces } from '../src/domain/sky'

describe('Gökyüzü Atlası glass cuts', () => {
  it('preserves the six deck sizes with 95 individually drawn cuts', () => {
    const entries = Object.values(skyPieces)
    expect(entries.map((pieces) => pieces.length)).toEqual([10, 13, 15, 17, 19, 21])
    expect(new Set(entries.flat().map((piece) => piece.d)).size).toBe(95)
  })

  for (const [slug, pieces] of Object.entries(skyPieces)) {
    it(slug + ' has named cuts with distinct, reachable targets on a 294px board', () => {
      expect(new Set(pieces.map((piece) => piece.name)).size).toBe(pieces.length)
      for (const [index, piece] of pieces.entries()) {
        const [x, y, w, h] = piece.box
        expect(piece.id).toBe(index)
        expect(piece.flare).toMatch(/^#[a-f0-9]{6}$/)
        expect(piece.d).toMatch(/^M[0-9 LQC]+Z$/)
        expect(Math.min(w, h)).toBeGreaterThanOrEqual(50)
        expect(Math.max(x + w, y + h)).toBeLessThanOrEqual(1000)
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(0)
        const cx = x + w / 2
        const cy = y + h / 2
        expect(Math.hypot(cx - 499, cy - 496)).toBeLessThan(496)
        for (const {
          box: [left, top, width, height],
        } of pieces.slice(0, index)) {
          const separation = Math.hypot(cx - (left + width / 2), cy - (top + height / 2))
          expect((separation * 294) / 1000).toBeGreaterThanOrEqual(28)
        }
      }
    })
  }
})
