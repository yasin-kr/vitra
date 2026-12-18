import { useLayoutEffect, useRef } from 'react'
import { atlantisNeighbours } from '../domain/atlantis'
import { levelFor } from '../domain'
import { revealedNeighbours } from '../domain/hayat'
import type { GameState } from '../domain'
import { middle, squareSize } from '../game/geometry'

// Animate the actual glass in the board coordinate system. The three front pieces
// finish on top of their carriers, even when the tray is beside a landscape board.
function Scatter({ game }: { game: GameState }) {
  const layer = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    const group = layer.current
    const board = group?.ownerSVGElement?.getBoundingClientRect()
    if (!group || !board?.width) return
    const slots = Array.from(document.querySelectorAll('#tray .carrier'), (element) =>
      element.getBoundingClientRect(),
    )
    if (slots.length !== 3) return
    const scale = 1000 / board.width
    const animations = Array.from(group.children, (element) => {
      const id = Number(element.getAttribute('data-glass'))
      const front = game.slots.indexOf(id)
      const target = slots[front >= 0 ? front : id % 3]
      const p = levelFor(game.n).pieces[id]
      const { x, y } = middle(p)
      const dx = (target.left + target.width / 2 - board.left) * scale - x
      const dy = (target.top + target.height / 2 - board.top) * scale - y
      const size = (target.width * scale) / squareSize(p)
      const angle = game.rotation[id] * 90
      const outward = (x - 499) * 0.19
      const lift = (y - 496) * 0.14 - 32
      const arc = (id % 2 ? -1 : 1) * (30 + (id % 4) * 19)
      const pose = (a: number, b: number, turn: number, k: number) =>
        'translate(' + a + 'px,' + b + 'px) rotate(' + turn + 'deg) scale(' + k + ')'
      return element.animate(
        [
          { transform: pose(0, 0, 0, 1) },
          { transform: pose(outward, lift, arc * 0.09, 1.02), offset: 0.24 },
          {
            transform: pose(dx * 0.55 + arc, dy * 0.5 - 90, angle * 0.44, 0.78),
            offset: 0.6,
            opacity: 1,
          },
          {
            transform: pose(dx, dy, angle, front >= 0 ? size : size * 0.34),
            opacity: front >= 0 ? 1 : 0,
          },
        ],
        {
          delay: front >= 0 ? 200 + front * 70 : (id * 31) % 255,
          duration: front >= 0 ? 1210 : 1030,
          easing: 'cubic-bezier(.34,0,.19,1)',
          fill: 'both',
        },
      )
    })
    return () => animations.forEach((a) => a.cancel())
  }, [game])
  return (
    <g ref={layer} className="scattering">
      {[...game.remaining, ...game.slots].map((id) =>
        id === null ? null : (
          <g key={id} data-glass={id}>
            <use href={'#glass' + id} />
          </g>
        ),
      )}
    </g>
  )
}

export function Masterpiece({ game, scatter }: { game: GameState; scatter: boolean }) {
  const { pieces } = levelFor(game.n)
  const neighbours = game.n === 22 ? atlantisNeighbours : revealedNeighbours
  return (
    <>
      <circle cx="499" cy="496" r="496" fill="url(#black)" />
      <g className="tree-frame" fill="none" stroke="url(#rim)">
        <circle cx="499" cy="496" r="493" strokeWidth="9" />
        <circle cx="499" cy="496" r="483" strokeWidth="2" strokeOpacity=".76" />
        <circle cx="499" cy="496" r="488" strokeWidth="3" strokeDasharray="2 8" />
      </g>
      {scatter ? (
        <Scatter game={game} />
      ) : (
        neighbours(game.placed).map((id) => (
          <g className="seam" key={id} data-piece={id} fill="none" strokeLinejoin="round">
            <path d={pieces[id].d} stroke="#351d0b" strokeWidth="7" />
            <path d={pieces[id].d} stroke="url(#rim)" strokeWidth="4" />
          </g>
        ))
      )}
    </>
  )
}
