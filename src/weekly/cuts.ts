type Box = readonly [x: number, y: number, width: number, height: number]
export type Cut = { id: number; d: string; box: Box }
export type Section = { outline: string; box: Box; pieces: readonly Cut[] }

type Point = readonly [number, number]
type Cubic = readonly [Point, Point, Point, Point]
// Two vertices denote an exact clockwise arc on the perimeter.
type Edge = Cubic | readonly [Point, Point]
const radius = 493
const polar = (r: number, deg: number): Point => [
  500 + r * Math.sin((deg * Math.PI) / 180),
  500 - r * Math.cos((deg * Math.PI) / 180),
]
const reverse = ([a, b, c, d]: Cubic): Cubic => [d, c, b, a]
const back = (chain: readonly Cubic[]) => [...chain].reverse().map(reverse)

function point([a, b, c, d]: Cubic, t: number): Point {
  const u = 1 - t
  const coord = (j: number) => u ** 3 * a[j] + 3 * u * t * (u * b[j] + t * c[j]) + t ** 3 * d[j]
  return [coord(0), coord(1)]
}

// Preserve both tangent and contour when cutting a curved copper strip at a T joint.
function subcurve(curve: Cubic, t0: number, t1: number): Cubic {
  const [a, b, c, d] = curve
  function handle(at: Point, t: number, span: number): Point {
    const f = (j: number) =>
      at[j] +
      span *
        ((1 - t) ** 2 * (b[j] - a[j]) + 2 * t * (1 - t) * (c[j] - b[j]) + t ** 2 * (d[j] - c[j]))
    return [f(0), f(1)]
  }
  const start = point(curve, t0),
    end = point(curve, t1)
  return [start, handle(start, t0, t1 - t0), handle(end, t1, t0 - t1), end]
}

// The same seams appear backwards in adjoining panes. Snap only when serializing.
function shape(edges: readonly Edge[]) {
  const print = (p: Point) => p.map((v) => +v.toFixed(6)).join(',')
  let d = 'M' + print(edges[0][0])
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity
  const add = ([x, y]: Point) => {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  for (const edge of edges) {
    add(edge[0])
    if (edge.length === 2) {
      d += `A${radius} ${radius} 0 0 1 ${print(edge[1])}`
      // All rim arcs span at most 60 degrees. Include each crossed cardinal axis.
      for (let j = 0; j < 2; j++) {
        if ((edge[0][j] - 500) * (edge[1][j] - 500) >= 0) continue
        const side = 500 + radius * Math.sign(edge[0][1 - j] - 500)
        add(j === 0 ? [500, side] : [side, 500])
      }
    } else {
      d += 'C' + edge.slice(1).map(print).join(' ')
      // Tight boxes for tray rotation and tap targets use actual Bézier extrema.
      for (let j = 0; j < 2; j++) {
        const [x, y, z, w] = edge.map((p) => p[j])
        const a = w - 3 * z + 3 * y - x,
          b = 2 * (z - 2 * y + x),
          c = y - x
        const q = Math.sqrt(b * b - 4 * a * c)
        for (const t of Math.abs(a) < 1e-9 ? [-c / b] : [(-b + q) / (2 * a), (-b - q) / (2 * a)]) {
          if (t > 0 && t < 1) add(point(edge, t))
        }
      }
    }
  }
  const left = Math.floor(minX),
    top = Math.floor(minY)
  const box: Box = [left, top, Math.ceil(maxX) - left, Math.ceil(maxY) - top]
  return { d: d + 'Z', box }
}

function section(border: Edge[], panes: Edge[][]): Section {
  const { d, box } = shape(border)
  return { outline: d, box, pieces: panes.map((edges, id) => ({ id, ...shape(edges) })) }
}

// Offsets along the three curved bands. The staggered joins, including their
// order, are part of the save format. Nothing here depends on the current date.
const divisions = [
  [[0.44], [0.58], [0.43]],
  [[0.5], [0.41], [0.57]],
  [[0.48], [0.57], [0.32, 0.66]],
  [[0.45], [0.54], [0.31, 0.69]],
  [[0.49], [0.35, 0.7], [0.26, 0.62]],
  [[0.51], [0.31, 0.65], [0.38, 0.73]],
]
const tips = divisions.map((_, i) => i * 60 - 30)
const spokes = tips.map((angle): Cubic => [
  polar(166, angle - 12),
  polar(305, angle - 26),
  polar(338, angle + 20),
  polar(radius, angle),
])
const stops = [0, 0.42, 0.755, 1]
const ribs = spokes.map((c) => stops.slice(1).map((t, i) => subcurve(c, stops[i], t)))

// Control point offsets are fractions of the chord length, normal to a → b.
function join(a: Point, b: Point, bend: number, curl: number): Cubic {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const offset = (t: number, k: number): Point => [a[0] + dx * t - dy * k, a[1] + dy * t + dx * k]
  return [a, offset(0.33, bend), offset(0.67, curl), b]
}

// Divide a ring at every intersecting seam on either side. A long edge
// touching two short neighbours then contains their exact reversed curves.
const rims = divisions.map((cuts, day) =>
  ribs[day].map((edge, row) => {
    const end = ribs[(day + 1) % 6][row][0]
    const wave = [0.07, -0.09, 0.1, -0.065, 0.09, -0.08][day]
    const curve =
      row === 0
        ? join(edge[0], end, -0.55, -0.32)
        : join(edge[0], end, -0.175 + wave, -0.175 - wave)
    const marks = [0, ...(cuts[row - 1] ?? []), ...cuts[row], 1].sort((a, b) => a - b)
    const parts = marks.slice(1).map((t, i) => subcurve(curve, marks[i], t))
    return { curve, span: (a = 0, b = 1) => parts.slice(marks.indexOf(a), marks.indexOf(b)) }
  }),
)

function petal(cuts: number[][], day: number) {
  const left = ribs[day],
    right = ribs[(day + 1) % 6],
    bands = rims[day]
  const outer = (t: number) => polar(radius, tips[day] + 60 * t)
  const panes: Edge[][] = []
  for (const [row, splits] of cuts.entries()) {
    const bottom = bands[row],
      top = bands[row + 1]
    const at = (t: number) => (top ? point(top.curve, t) : outer(t))
    const seams = [
      left[row],
      ...splits.map((t, i) => {
        const bend = (row + day + i) % 2 === 0 ? 0.3 : -0.32
        return join(point(bottom.curve, t), at(t), bend, day % 3 === row ? -bend : bend * 0.41)
      }),
      right[row],
    ]
    const ts = [0, ...splits, 1]
    for (let j = 0; j < seams.length - 1; j++) {
      const start = ts[j],
        end = ts[j + 1]
      const rim: Edge[] = top ? top.span(start, end) : [[outer(start), outer(end)]]
      panes.push([seams[j], ...rim, reverse(seams[j + 1]), ...back(bottom.span(start, end))])
    }
  }
  return section([...left, [outer(0), outer(1)], ...back(right), ...back(bands[0].span())], panes)
}

function heart() {
  const border = rims.map((r) => r[0].span())
  const core = tips.map((a, i) => polar([82, 96, 69, 103, 84, 93][i], a - 5))
  const curls = core.map((p, i) => join(p, core[(i + 1) % 6], -0.35, 0.14))
  const spokes = core.map((p, i) => join(p, ribs[i][0][0], -0.27, 0.03))
  const petals = border.map((arc, i) => [
    spokes[i],
    ...arc,
    reverse(spokes[(i + 1) % 6]),
    reverse(curls[i]),
  ])
  return section(border.flat(), [...petals, curls])
}

export const sections: readonly Section[] = [...divisions.map(petal), heart()]
