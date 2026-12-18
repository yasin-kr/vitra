import { describe, expect, it } from 'vitest'
import { atlantisPieces, atlantisNeighbours } from '../src/domain/atlantis'
import { levelFor } from '../src/domain/level'

type Point = [number, number]
const point = (value: string) => value.split(',').map(Number) as Point
const samples = Array.from({ length: 40 }, (_, index) => (index + 1) / 40)
function arcAngle([x, y]: Point) {
  expect(Math.hypot(x - 499, y - 496)).toBeCloseTo(496, 4)
  return Math.atan2(y - 496, x - 499)
}

// Sample the emitted SVG, not the source knots. This checks the actual tap masks too.
function outline(path: string) {
  const [start, ...edges] = path.slice(1, -1).split(/(?=[CA])/)
  const points = [point(start)]
  for (const edge of edges) {
    const a = points.at(-1)!
    if (edge.startsWith('A')) {
      const from = arcAngle(a)
      const span = (arcAngle(point(edge.split(' ').at(-1)!)) - from + 2 * Math.PI) % (2 * Math.PI)
      expect(span).toBeLessThan(Math.PI)
      for (const t of samples) {
        const angle = from + span * t
        points.push([499 + 496 * Math.cos(angle), 496 + 496 * Math.sin(angle)])
      }
    } else {
      const chain = [a, ...edge.slice(1).split(' ').map(point)]
      for (let i = 0; i < chain.length - 1; i += 3) {
        const [p, q, r, s] = chain.slice(i, i + 4)
        for (const t of samples) {
          const u = 1 - t
          const axis = (j: number) =>
            u ** 3 * p[j] + 3 * u ** 2 * t * q[j] + 3 * t ** 2 * u * r[j] + t ** 3 * s[j]
          points.push([axis(0), axis(1)])
        }
      }
    }
  }
  return points
}

describe('Kayıp Atlantis glass cuts', () => {
  it('pairs each interior curve with its exact reverse and traces one outer circle', () => {
    const edges = new Map<string, number>()
    const links = atlantisPieces.map(() => new Set<number>())
    let radians = 0
    for (const { d, id } of atlantisPieces) {
      const [first, ...segments] = d.slice(1, -1).split(/(?=[CA])/)
      let start = first
      for (const segment of segments) {
        const chain = [start, ...segment.slice(1).split(' ')]
        const end = chain.at(-1)!
        if (segment.startsWith('A')) {
          expect(segment).toBe('A496 496 0 0 1 ' + end)
          radians += (arcAngle(point(end)) - arcAngle(point(start)) + 2 * Math.PI) % (2 * Math.PI)
        } else {
          expect((chain.length - 1) % 3).toBe(0)
          const key = chain.join(' ')
          expect(edges.has(key)).toBe(false)
          edges.set(key, id)
          const mate = edges.get(chain.reverse().join(' '))
          if (mate !== undefined) {
            links[mate].add(id)
            links[id].add(mate)
          }
        }
        start = end
      }
      expect(start).toBe(first)
    }
    for (const edge of edges.keys())
      expect(edges.has(edge.split(' ').reverse().join(' '))).toBe(true)
    expect(radians).toBeCloseTo(2 * Math.PI, 8)
    links.forEach((neighbours, id) => expect(new Set(atlantisNeighbours([id]))).toEqual(neighbours))
  })

  it('keeps the drag targets centered inside the glass and the tap bounds tight', () => {
    for (const { d, box } of atlantisPieces) {
      const loop = outline(d)
      for (const axis of [0, 1]) {
        const values = loop.map((p) => p[axis])
        expect(Math.abs(Math.min(...values) - box[axis])).toBeLessThan(1.05)
        expect(Math.abs(Math.max(...values) - box[axis] - box[axis + 2])).toBeLessThan(1.05)
      }
      const x = box[0] + box[2] / 2,
        y = box[1] + box[3] / 2
      let inside = false
      for (let i = 1; i < loop.length; i++) {
        const [a, b] = loop[i - 1]
        const [c, e] = loop[i]
        const straddles = b > y !== e > y
        if (straddles && x < ((c - a) * (y - b)) / (e - b) + a) inside = !inside
      }
      expect(inside).toBe(true)
    }
  })

  it('fills the disk without gaps, overlaps or folded cuts', () => {
    // Opposite seams alone would not catch a curve crossing another cut.
    // Every horizontal slice must tile the circle from left to right.
    const rows: [number, number][][] = Array.from({ length: 992 }, () => [])
    for (const { d } of atlantisPieces) {
      const loop = outline(d)
      const hits: number[][] = rows.map(() => [])
      for (let i = 1; i < loop.length; i++) {
        const [x, y] = loop[i - 1]
        const [u, v] = loop[i]
        for (let j = Math.ceil(Math.min(y, v) - 0.5); j + 0.5 < Math.max(y, v); j++) {
          hits[j].push(x + ((u - x) * (j + 0.5 - y)) / (v - y))
        }
      }
      hits.forEach((points, row) => {
        points.sort((a, b) => a - b)
        if (points.length % 2) throw new Error('Unpaired crossing on row ' + row)
        for (let i = 0; i < points.length; i += 2) {
          // Tangency to the top of a curved seam creates a zero-width interval.
          if (points[i + 1] - points[i] > 1e-6) rows[row].push([points[i], points[i + 1]])
        }
      })
    }
    for (const row of rows) {
      row.sort(([a], [b]) => a - b)
      expect(row.length).toBeGreaterThan(0)
      for (let i = 1; i < row.length; i++) expect(row[i][0]).toBeCloseTo(row[i - 1][1], 5)
    }
  })

  it('always leaves at least one visible seam match in the tray after the first placement', () => {
    const { deck } = levelFor(22).modes[22]!
    expect(atlantisPieces).toHaveLength(22)
    expect(deck.slice(0, 3).some((id) => atlantisPieces[id].d.includes('A'))).toBe(true)
    expect(atlantisNeighbours([])).toEqual([])
    // Every dealt prefix is connected. Any division into a non-empty tray
    // and a non-empty fitted set must therefore share at least one edge.
    for (let count = 1; count < deck.length; count++) {
      const placed = deck.slice(0, count)
      const next = atlantisNeighbours(placed)
      expect(next).toContain(deck[count])
      expect(next.some((id) => placed.includes(id))).toBe(false)
      expect(new Set(next).size).toBe(next.length)
    }
    expect(atlantisNeighbours(deck)).toEqual([])
  })
})
