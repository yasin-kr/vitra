import { memo, useLayoutEffect, useRef } from 'react'
import { atlantisNeighbours } from '../domain/atlantis'
import { geyikNeighbours, geyikOutline, geyikStars } from '../domain/geyik'
import { levelFor } from '../domain'
import { revealedNeighbours } from '../domain/hayat'
import type { GameState } from '../domain'
import { middle, squareSize } from '../game/geometry'
import '../styles/constellation.css'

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

// A single static SVG sky behind the empty panes. A bright four-point star
// always means a real joint, never a randomly positioned piece of decoration.
const NightSky = memo(function NightSky() {
  return (
    <g clipPath="url(#boardEdge)">
      <defs>
        <radialGradient id="night-field" cx=".4" cy=".47" r=".62">
          <stop stopColor="#172756" />
          <stop offset=".65" stopColor="#090f32" />
          <stop offset="1" stopColor="#020415" />
        </radialGradient>
        <radialGradient id="violet-cloud">
          <stop stopColor="#c09aff" stopOpacity=".37" />
          <stop offset=".39" stopColor="#843cf5" stopOpacity=".35" />
          <stop offset="1" stopColor="#44175e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="499" cy="496" r="496" fill="url(#night-field)" />
      <g transform="rotate(-38 499 496)" fill="url(#violet-cloud)">
        <ellipse cx="332" cy="526" rx="465" ry="120" />
        <ellipse cx="813" cy="431" rx="418" ry="203" />
        <ellipse cx="694" cy="494" rx="381" ry="70" />
      </g>
    </g>
  )
})

// Keeping the stars on top of the fitted glass preserves the exact position
// of each guide until its last adjoining pane has been placed.
export const Constellation = memo(function Constellation({
  placed,
  finale,
}: {
  placed: readonly number[]
  finale: boolean
}) {
  const fitted = new Set(placed)
  const linked = new Set(geyikNeighbours(placed))
  return (
    <g className="constellation" data-finale={finale} pointerEvents="none">
      <defs>
        <radialGradient id="join-glow">
          <stop stopColor="white" />
          <stop offset=".2" stopColor="white" stopOpacity=".38" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <g id="join-star">
          <circle r="27" fill="url(#join-glow)" />
          <path d="M0 -20 Q1 -2 14 0 Q1 2 0 20 Q-1 2 -14 0 Q-1 -2 0 -20Z" />
          <circle r="3.6" fill="white" />
        </g>
      </defs>
      {geyikStars.map(({ key, x, y, panes }) => {
        if (!finale && panes.every((id) => fitted.has(id))) return null
        return (
          <use
            key={key}
            className="constellation-star"
            x={x}
            y={y}
            href="#join-star"
            data-lit={finale || panes.some((id) => linked.has(id))}
          />
        )
      })}
    </g>
  )
})

const StarLinks = memo(function StarLinks({ placed }: { placed: readonly number[] }) {
  return (
    <g className="star-links" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {geyikNeighbours(placed).map((id) => {
        const line = geyikOutline(id, placed)
        return (
          <g key={id} className="seam" data-piece={id}>
            <path d={line} pathLength="1" stroke="#ffae38" strokeWidth="12" strokeOpacity=".24" />
            <path d={line} pathLength="1" stroke="url(#rim)" strokeWidth="4.5" />
          </g>
        )
      })}
    </g>
  )
})

export function Masterpiece({ game, scatter }: { game: GameState; scatter: boolean }) {
  const { pieces } = levelFor(game.n)
  const neighbours = game.n === 22 ? atlantisNeighbours : revealedNeighbours
  return (
    <>
      {game.n === 26 ? <NightSky /> : <circle cx="499" cy="496" r="496" fill="url(#black)" />}
      <g className="tree-frame" fill="none" stroke="url(#rim)">
        <circle cx="499" cy="496" r="493" strokeWidth="9" />
        <circle cx="499" cy="496" r="483" strokeWidth="2" strokeOpacity=".76" />
        <circle cx="499" cy="496" r="488" strokeWidth="3" strokeDasharray="2 8" />
      </g>
      {scatter ? (
        <Scatter game={game} />
      ) : game.n === 26 ? (
        <StarLinks placed={game.placed} />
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
