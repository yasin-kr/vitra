import { describe, expect, it } from 'vitest'
import { hayatPieces, neighbours, revealedNeighbours } from '../src/domain/hayat'
import { bonus } from '../src/domain/level'

describe('Hayat Ağacı partition', () => {
  it('pairs every internal seam in reverse and covers the frame exactly once', () => {
    // Check the actual SVG paths. Cancelling matched internal curves must
    // leave a single clockwise circle with no other residual boundaries.
    const internal = new Map<string, number>()
    const linked = hayatPieces.map(() => new Set<number>())
    let radians = 0
    const angle = (point: string) => {
      const [x, y] = point.split(',').map(Number)
      expect(Math.hypot(x - 499, y - 496)).toBeCloseTo(496, 4)
      return Math.atan2(y - 496, x - 499)
    }
    for (const { id, d } of hayatPieces) {
      const [first, ...segments] = d.slice(1, -1).split(/(?=[CA])/)
      let start = first
      for (const segment of segments) {
        const points = segment.slice(1).split(' ')
        const end = points.at(-1)!
        if (segment.startsWith('A')) {
          expect(segment).toBe('A496 496 0 0 1 ' + end)
          const delta = (angle(end) - angle(start) + 2 * Math.PI) % (2 * Math.PI)
          expect(delta).toBeLessThan(Math.PI)
          radians += delta
        } else {
          expect(points.length % 3).toBe(0)
          const chain = [start, ...points]
          const key = chain.join(' ')
          const reversed = chain.reverse().join(' ')
          const mate = internal.get(reversed)
          if (mate === undefined) {
            expect(internal.has(key)).toBe(false)
            internal.set(key, id)
          } else {
            internal.delete(reversed)
            linked[id].add(mate)
            linked[mate].add(id)
          }
        }
        start = end
      }
      expect(start).toBe(first)
    }
    expect(internal.size).toBe(0)
    expect(radians).toBeCloseTo(2 * Math.PI, 8)
    expect(linked).toEqual(neighbours.map((row) => new Set(row)))
  })

  it('reveals only empty edge neighbours, including a shared one only once', () => {
    expect(revealedNeighbours([])).toEqual([])
    expect(revealedNeighbours([0])).toEqual([1, 2, 11])
    // Pane 15 touches 0 at a point, but only shares a seam with 2.
    expect(revealedNeighbours([0, 2]).sort((a, b) => a - b)).toEqual([1, 6, 11, 13, 15])
    expect(revealedNeighbours(bonus.modes[20]!.deck)).toEqual([])
  })

  it('keeps at least one revealed piece in the tray after any first placement or refill', () => {
    // With three tray slots, every reachable position is a dealt prefix minus
    // at most three active panes. This also checks connectivity of the cuts.
    const { deck } = bonus.modes[20]!
    const inspect = (dealt: number, tray: number[]) => {
      const placed = deck.slice(0, dealt).filter((id) => !tray.includes(id))
      if (
        placed.length &&
        !tray.some((id) => neighbours[id].some((other) => placed.includes(other)))
      ) {
        throw new Error('No visible outline for tray ' + tray + ' after ' + placed)
      }
    }
    for (let count = 4; count <= deck.length; count++) {
      for (let i = 0; i < count; i++) {
        if (count === deck.length) inspect(count, [deck[i]])
        for (let j = i + 1; j < count; j++) {
          if (count === deck.length) inspect(count, [deck[i], deck[j]])
          for (let k = j + 1; k < count; k++) inspect(count, [deck[i], deck[j], deck[k]])
        }
      }
    }
  })
})
