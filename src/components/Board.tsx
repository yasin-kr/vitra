import type { PointerEvent } from 'react'
import type { GameController } from '../game/useGame'
import type { Movement } from '../game/useMovement'
import { middle } from '../game/geometry'
import { Masterpiece } from './Masterpiece'
import { Seating } from './Glass'

export function Board({ game: ui, motion: m }: { game: GameController; motion: Movement }) {
  const { game: s, last, won, lit, level } = ui
  const { pieces } = level
  const { phase } = ui
  const masterpiece = s.n === 20
  const showing = phase === 'preview' || phase === 'recall'
  const sockets = phase === 'play'
  const percent = (x: number) => (x * 100) / level.viewBox[2] + '%'
  const { near, board, socket } = m
  const empty = pieces.slice(0, s.n).filter((p) => !s.placed.includes(p.id))
  function illuminate(e: PointerEvent<HTMLDivElement>) {
    if (!won) return
    const b = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--lx', (100 * (e.clientX - b.left)) / b.width + '%')
    e.currentTarget.style.setProperty('--ly', (100 * (e.clientY - b.top)) / b.height + '%')
  }
  return (
    <div
      id="board"
      className="board"
      data-phase={phase}
      ref={board}
      aria-label={level.title + ' vitrayı'}
      onPointerDown={illuminate}
      onPointerMove={illuminate}
    >
      <svg id="medallion" viewBox={level.viewBox.join(' ')} aria-hidden="true">
        {masterpiece && !showing && !won ? (
          <Masterpiece game={s} scatter={phase === 'scatter'} />
        ) : (
          <g clipPath="url(#boardEdge)">
            <use href="#atlas" />
            {showing && pieces.map(({ id }) => <use key={id} href={'#glass' + id} />)}
          </g>
        )}
        {!masterpiece &&
          empty.map((p) => (
            <g key={p.id}>
              <path
                d={p.d}
                fill="url(#black)"
                stroke="#44200c"
                strokeWidth="6"
                strokeLinejoin="round"
              />
              <path
                d={p.d}
                fill="none"
                stroke="url(#rim)"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </g>
          ))}
        {!showing &&
          s.placed.map((id) => <Seating key={id} piece={pieces[id]} luminous={last === id} />)}
        {!masterpiece &&
          empty.map((p) => (
            <path
              key={p.id}
              className={'track' + (lit === p.id ? ' lit' : '') + (near === p.id ? ' hover' : '')}
              d={p.d}
            />
          ))}
      </svg>
      {sockets &&
        empty.map((p) => {
          const c = middle(p)
          return (
            <button
              key={p.id}
              id={'s' + p.id}
              aria-label={(s.guided === p.id ? 'Işıklı yuva ' : 'Boş yuva ') + (p.id + 1)}
              className="socket"
              onClick={() => socket(p.id)}
              style={{
                clipPath: masterpiece ? 'url(#tap' + p.id + ')' : undefined,
                zIndex: s.selected === p.id ? 1 : undefined,
                left: percent(c.x - level.viewBox[0]),
                top: percent(c.y - level.viewBox[1]),
                width: percent(p.box[2]),
                height: percent(p.box[3]),
              }}
            />
          )
        })}
      <div className="shine" />
      <div id="glint" />
    </div>
  )
}
