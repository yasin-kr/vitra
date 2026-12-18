import { describe, expect, it } from 'vitest'
import { geyikNeighbours, geyikOutline, geyikPieces, geyikStars } from '../src/domain/geyik'
import { levelFor } from '../src/domain/level'

// Verify the resulting SVG, independent of the stored control points.
function segments(d: string) {
  const [first, ...parts] = d.slice(1, -1).split(/(?=[CA])/)
  let start = first
  return parts.map((part) => {
    const chain = [start, ...part.slice(1).split(' ')]
    start = chain.at(-1)!
    return { arc: part.startsWith('A'), chain }
  })
}
function point(p: string) {
  return p.split(',').map(Number)
}
function angle(pointName: string) {
  const [x, y] = point(pointName)
  expect(Math.hypot(x - 499, y - 496)).toBeCloseTo(496, 4)
  return Math.atan2(y - 496, x - 499)
}
const circle = Math.PI * 2

function sample(d: string) {
  const points: number[][] = []
  for (const { arc, chain } of segments(d)) {
    if (arc) {
      const begin = angle(chain[0])
      const span = (angle(chain.at(-1)!) - begin + circle) % circle
      for (let n = 0; n < 60; n++) {
        const t = begin + (span * n) / 60
        points.push([499 + 496 * Math.cos(t), 496 + 496 * Math.sin(t)])
      }
    } else {
      const controls = chain.map(point)
      for (let i = 0; i < controls.length - 1; i += 3) {
        const [a, b, c, d] = controls.slice(i, i + 4)
        for (let n = 0; n < 40; n++) {
          const t = n / 40,
            u = 1 - t
          points.push(
            [0, 1].map(
              (j) =>
                u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * d[j],
            ),
          )
        }
      }
    }
  }
  return [...points, points[0]]
}

describe('Kozmik Geyik · stellar glass', () => {
  it('uses the actual copper joins for the stars and lights exactly the adjoining panes', () => {
    const stars = new Map<string, Set<number>>()
    const edges = new Map<string, number>()
    const neighbours = geyikPieces.map(() => new Set<number>())
    let span = 0
    for (const { id, d } of geyikPieces) {
      const path = segments(d)
      expect(path.at(-1)!.chain.at(-1)).toBe(path[0].chain[0])
      for (const { arc, chain } of path) {
        const from = chain[0],
          to = chain.at(-1)!
        if (!stars.has(from)) stars.set(from, new Set())
        stars.get(from)!.add(id)
        if (arc) {
          expect(chain.slice(1, -1)).toEqual(['496', '496', '0', '0', '1'])
          span += (angle(to) - angle(from) + circle) % circle
          continue
        }
        expect((chain.length - 1) % 3).toBe(0)
        const key = chain.join(' ')
        expect(edges.has(key)).toBe(false)
        edges.set(key, id)
        const mate = edges.get(chain.reverse().join(' '))
        if (mate !== undefined) {
          neighbours[id].add(mate)
          neighbours[mate].add(id)
        }
      }
    }
    expect(span).toBeCloseTo(circle, 8)
    for (const key of edges.keys()) expect(edges.has(key.split(' ').reverse().join(' '))).toBe(true)
    expect(geyikStars).toHaveLength(stars.size)
    for (const { x, y, panes } of geyikStars) expect(new Set(panes)).toEqual(stars.get(x + ',' + y))
    neighbours.forEach((linked, id) => expect(new Set(geyikNeighbours([id]))).toEqual(linked))
  })

  it('traces from a shared star and keeps that start when more neighbours arrive', () => {
    for (const { id, d } of geyikPieces) {
      const adjacent = geyikNeighbours([id])
      for (const contact of adjacent) {
        const path = geyikOutline(id, [contact])
        const origin = segments(path)[0].chain[0]
        const anchors = segments(geyikPieces[contact].d).map((s) => s.chain[0])
        expect(anchors).toContain(origin)
        expect(geyikOutline(id, [contact, ...adjacent])).toBe(path)
        const curves = (outline: string) =>
          segments(outline)
            .map((s) => s.chain.join(' '))
            .sort()
        expect(curves(path)).toEqual(curves(d))
      }
    }
  })

  it('tiles the disk without gaps or overlapping panes and keeps every tap centre inside', () => {
    const scanlines: [number, number][][] = Array.from({ length: 992 }, () => [])
    for (const {
      d,
      box: [x, y, w, h],
    } of geyikPieces) {
      const bounds = sample(d)
      const spans = scanlines.map(() => [] as number[])
      let inside = false
      for (let i = 1; i < bounds.length; i++) {
        const [a, b] = bounds[i - 1],
          [c, e] = bounds[i]
        const xAt = (row: number) => a + ((row - b) * (c - a)) / (e - b)
        const cy = y + h / 2
        if (b > cy !== e > cy && xAt(cy) > x + w / 2) inside = !inside
        for (let row = Math.ceil(Math.min(b, e) - 0.5); row + 0.5 < Math.max(b, e); row++) {
          spans[row].push(xAt(row + 0.5))
        }
      }
      expect(inside).toBe(true)
      for (const [axis, min, max] of [
        [0, x, x + w],
        [1, y, y + h],
      ]) {
        const values = bounds.map((p) => p[axis])
        expect(Math.abs(Math.min(...values) - min)).toBeLessThan(1.1)
        expect(Math.abs(Math.max(...values) - max)).toBeLessThan(1.1)
      }
      spans.forEach((hits, row) => {
        hits.sort((a, b) => a - b)
        if (hits.length % 2) throw Error('Unpaired cut on row ' + row)
        for (let i = 0; i < hits.length; i += 2) {
          if (hits[i + 1] - hits[i] > 1e-6) scanlines[row].push([hits[i], hits[i + 1]])
        }
      })
    }
    for (const spans of scanlines) {
      spans.sort((a, b) => a[0] - b[0])
      expect(spans.length).toBeGreaterThan(0)
      for (let i = 1; i < spans.length; i++) expect(spans[i][0]).toBeCloseTo(spans[i - 1][1], 5)
    }
  })

  it('deals a connected prefix at every step so there is always a visible match after the first move', () => {
    const { deck } = levelFor(26).modes[26]!
    expect(deck).toHaveLength(26)
    expect(geyikPieces[deck[0]].d).toContain('A')
    expect(geyikNeighbours([])).toEqual([])
    for (let i = 1; i < deck.length; i++) {
      const placed = deck.slice(0, i)
      const next = geyikNeighbours(placed)
      expect(next).toContain(deck[i])
      expect(next.every((id) => !placed.includes(id))).toBe(true)
      expect(new Set(next).size).toBe(next.length)
    }
    expect(geyikNeighbours(deck)).toEqual([])
  })
})
