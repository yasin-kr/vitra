import { pieceCount, levelFor, type Piece, type GameState, type Mode } from '../domain'

export type Point = { x: number; y: number }
export type Rect = { left: number; top: number; width: number; height: number }
export type Pose = Point & { size: number }
export type Grip = { start: Point; origin: Pose; destination: Pose }

export function middle(piece: Piece): Point {
  const [left, top, w, h] = piece.box
  return { x: left + w / 2, y: top + h / 2 }
}
export function squareSize(piece: Piece) {
  return Math.max(piece.box[2], piece.box[3]) + 18
}
export function tileView(piece: Piece) {
  const c = middle(piece)
  const d = squareSize(piece)
  return [c.x - d / 2, c.y - d / 2, d, d].join(' ')
}
export function home(rect: Rect): Pose {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    size: Math.min(rect.width, rect.height),
  }
}
// Match the SVG's xMidYMid meet transform including any fractional CSS pixels.
export function destination(piece: Piece, board: Rect, n: Mode = 3): Pose {
  const [left, top, w, h] = levelFor(n).viewBox
  const scale = Math.min(board.width / w, board.height / h)
  const c = middle(piece)
  return {
    x: board.left + (board.width - w * scale) / 2 + (c.x - left) * scale,
    y: board.top + (board.height - h * scale) / 2 + (c.y - top) * scale,
    size: squareSize(piece) * scale,
  }
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
function ease(x: number) {
  const k = Math.min(1, Math.max(0, x))
  return k * k * (3 - 2 * k)
}
export function carry({ origin, start, destination: target }: Grip, pointer: Point): Pose {
  // The exact material point under the finger stays there even while the glass changes size.
  const resize = ease(
    distance(pointer, start) / Math.max(70, Math.min(170, distance(start, target) * 0.66)),
  )
  const size = origin.size + (target.size - origin.size) * resize
  const scale = size / origin.size
  return {
    x: pointer.x + (origin.x - start.x) * scale,
    y: pointer.y + (origin.y - start.y) * scale,
    size,
  }
}
export function transform(from: Pose, to: Pose) {
  return (
    'translate3d(' +
    (to.x - from.x) +
    'px,' +
    (to.y - from.y) +
    'px,0) scale(' +
    to.size / from.size +
    ')'
  )
}
// Decide proximity without mutating the pose. The last few pixels close only after release.
export function hitTest(game: GameState, id: number, pose: Pose, pointer: Point, rect: Rect) {
  let best: number | null = null
  let nearest = Infinity
  for (const piece of levelFor(game.n).pieces.slice(0, pieceCount(game.n))) {
    if (game.placed.includes(piece.id)) continue
    const target = destination(piece, rect, game.n)
    const radius = Math.max(23, Math.min(64, target.size * 0.42))
    const d = Math.min(distance(target, pose), distance(target, pointer) * 1.16)
    if (d <= radius && d < nearest) {
      nearest = d
      best = piece.id
    }
    if (piece.id === id && d < radius * 0.68) return id
  }
  return best
}
