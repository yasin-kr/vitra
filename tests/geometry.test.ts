import { describe, expect, it } from 'vitest'
import { allArtworks, levelFor, makeGame, pieces } from '../src/domain'
import { carry, destination, hitTest, middle, transform, squareSize } from '../src/game/geometry'
describe('Dragging and seating geometry', () => {
  for (const width of [294, 375.32, 540, 751.75]) {
    it.each(allArtworks.map((art) => art.mode))(
      'keeps the grabbed point anchored on ' + width + 'px boards with %i pieces',
      (n) => {
        const artwork = levelFor(n)
        const [left, top, extent] = artwork.viewBox
        const board = { left: 13.78, top: 155.33, width, height: width }
        const origin = { x: 65, y: 1045, size: 105 }
        for (const p of artwork.pieces) {
          const target = destination(p, board, n)
          for (const [sx, sy] of [
            [0, 0],
            [0.25, -0.12],
            [-0.31, 0.17],
          ]) {
            const start = { x: origin.x + sx * origin.size, y: origin.y + sy * origin.size }
            const end = { x: target.x + sx * target.size, y: target.y + sy * target.size }
            for (let k = 0; k <= 50; k++) {
              const pointer = {
                x: start.x + ((end.x - start.x) * k) / 50,
                y: start.y + ((end.y - start.y) * k) / 50,
              }
              const pose = carry({ start, origin, destination: target }, pointer)
              expect(pose.x + sx * pose.size).toBeCloseTo(pointer.x, 8)
              expect(pose.y + sy * pose.size).toBeCloseTo(pointer.y, 8)
            }
            const pose = carry({ start, origin, destination: target }, end)
            expect(pose.x).toBeCloseTo(target.x, 8)
            expect(pose.y).toBeCloseTo(target.y, 8)
            expect(hitTest(makeGame(n), p.id, pose, end, board)).toBe(p.id)
          }
          expect(target.size / squareSize(p)).toBeCloseTo(width / extent, 9)
          expect(target.x).toBeCloseTo(((middle(p).x - left) * width) / extent + board.left, 9)
          expect(target.y).toBeCloseTo(((middle(p).y - top) * width) / extent + board.top, 9)
          expect(transform(target, target)).toBe('translate3d(0px,0px,0) scale(1)')
        }
      },
    )
  }
  it('does not magnetically jump near a target or accept a distant drop', () => {
    const origin = { x: 105, y: 660, size: 92 },
      board = { left: 0, top: 130, width: 390, height: 390 }
    const t = destination(pieces[0], board)
    const g = { origin, start: origin, destination: t }
    const p = { x: t.x + 29, y: t.y }
    expect(carry(g, p).x).toBeCloseTo(p.x)
    expect(hitTest(makeGame(3), 0, origin, origin, board)).toBeNull()
  })
})
