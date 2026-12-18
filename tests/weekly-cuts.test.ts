import { describe, expect, it } from 'vitest'
import { sections } from '../src/weekly/cuts'

const pair = (s: string) => s.split(',').map(Number)
const tau = 2 * Math.PI

// Read the actual SVG commands, independently of the geometry builder.
function sample(path: string) {
  const [start, ...edges] = path.slice(1, -1).split(/(?=[CA])/)
  const points = [pair(start)]
  for (const command of edges) {
    const a = points.at(-1)!
    if (command.startsWith('A')) {
      expect(command).toMatch(/^A493 493 0 0 1 /)
      const end = pair(command.split(' ').at(-1)!)
      const angle = ([x, y]: number[]) => {
        expect(Math.hypot(x - 500, y - 500)).toBeCloseTo(493, 5)
        return Math.atan2(y - 500, x - 500)
      }
      const begin = angle(a)
      const span = (angle(end) - begin + tau) % tau
      for (let i = 1; i < 300; i++) {
        const t = begin + (span * i) / 300
        points.push([500 + 493 * Math.cos(t), 500 + 493 * Math.sin(t)])
      }
      points.push(end)
    } else {
      const [b, c, d] = command.slice(1).split(' ').map(pair)
      for (let i = 1; i <= 64; i++) {
        const t = i / 64,
          u = 1 - t
        points.push(
          [0, 1].map(
            (j) => u ** 3 * a[j] + 3 * u ** 2 * t * b[j] + 3 * u * t ** 2 * c[j] + t ** 3 * d[j],
          ),
        )
      }
    }
  }
  expect(points.at(-1)).toEqual(points[0])
  return points
}

// For each pixel row, list all the intervals occupied by this polygon.
type Span = [number, number]
function slices(points: number[][]) {
  const hits: number[][] = Array.from({ length: 1000 }, () => [])
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [u, v] = points[i]
    for (let row = Math.ceil(Math.min(y, v) - 0.5); row + 0.5 < Math.max(y, v); row++) {
      hits[row].push(x + ((row + 0.5 - y) * (u - x)) / (v - y))
    }
  }
  return hits.map((row) => {
    if (row.length % 2) throw Error('Unpaired intersection')
    row.sort((a, b) => a - b)
    const spans: Span[] = []
    for (let j = 0; j < row.length; j += 2) spans.push([row[j], row[j + 1]])
    return spans
  })
}

function checkCoverage(parts: Span[][][], target: Span[][]) {
  target.forEach((expected, row) => {
    const spans = parts.flatMap((rows) => rows[row]).sort(([a], [b]) => a - b)
    const merged: Span[] = []
    for (const [x, end] of spans) {
      const last = merged.at(-1)
      if (!last || x > last[1] + 1e-5) merged.push([x, end])
      else if (x < last[1] - 1e-5) throw Error('Overlapping panes on row ' + row)
      else last[1] = end
    }
    // Rim approximation error is highest near the poles.
    if (
      merged.length !== expected.length ||
      merged.some(
        ([x, y], i) => Math.abs(x - expected[i][0]) > 0.05 || Math.abs(y - expected[i][1]) > 0.05,
      )
    ) {
      throw Error('Incomplete coverage on row ' + row)
    }
  })
}

describe('Weekly stained glass', () => {
  it('keeps the seven daily decks and their local save IDs stable', () => {
    expect(sections.map((s) => s.pieces.length)).toEqual([6, 6, 7, 7, 8, 8, 7])
    for (const { pieces } of sections)
      expect(pieces.map((p) => p.id)).toEqual(pieces.map((_, i) => i))
  })

  it('tiles each section exactly, then the entire disk without gaps or overlap', () => {
    const days = sections.map(({ outline, pieces }) => {
      const day = slices(sample(outline))
      checkCoverage(
        pieces.map((p) => slices(sample(p.d))),
        day,
      )
      return day
    })
    checkCoverage(
      days,
      Array.from({ length: 1000 }, (_, y) => {
        const r = Math.sqrt(493 ** 2 - (y + 0.5 - 500) ** 2)
        return r > 0 ? [[500 - r, 500 + r]] : []
      }),
    )
  })

  it('keeps tight bounds, usable touch centres and visibly asymmetric pieces', () => {
    for (const section of sections) {
      for (const shape of [section, ...section.pieces]) {
        const piece = 'd' in shape
        const points = sample(piece ? shape.d : shape.outline)
        const [x, y, w, h] = shape.box
        for (const [axis, left, right] of [
          [0, x, x + w],
          [1, y, y + h],
        ]) {
          const values = points.map((p) => p[axis])
          for (const margin of [Math.min(...values) - left, right - Math.max(...values)]) {
            expect(margin).toBeGreaterThanOrEqual(-1e-5)
            expect(margin).toBeLessThan(1.1)
          }
        }
        const coords = points.map(([a, b]) => [a - x - w / 2, b - y - h / 2])
        const crossings = coords.slice(1).filter(([a, b], i) => {
          const [u, v] = coords[i]
          return b > 0 !== v > 0 && (a * v - b * u) / (v - b) > 0
        })
        expect(crossings.length % 2).toBe(1)
        expect(Math.min(...coords.map(([a, b]) => Math.hypot(a, b)))).toBeGreaterThan(
          piece ? 25 : 100,
        )
        if (!piece) continue
        // Opposite extents must differ on some axis, ruling out a 180° or 90° match.
        const differences = Array.from({ length: 24 }, (_, i) => {
          const angle = (i * Math.PI) / 24
          const radii = coords.map(([u, v]) => u * Math.cos(angle) + v * Math.sin(angle))
          return Math.abs(Math.min(...radii) + Math.max(...radii))
        })
        expect(Math.max(...differences)).toBeGreaterThan(8)
      }
    }
  })
})
