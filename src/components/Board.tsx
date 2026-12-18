import { isMasterpiece, pieceCount } from '../domain'
import type { CSSProperties, PointerEvent } from 'react'
import type { LevelSpec } from '../domain'
import type { GameController } from '../game/useGame'
import type { Movement } from '../game/useMovement'
import { distance, middle } from '../game/geometry'
import { Constellation, Masterpiece } from './Masterpiece'
import { Seating } from './Glass'

type Props = { game: GameController; motion: Movement; skipFinale?: () => void }

export function Board({ game: ui, motion: m, skipFinale }: Props) {
  const { game: s, last, won, lit, level } = ui
  const { pieces } = level
  const { phase } = ui
  const masterpiece = isMasterpiece(s.n)
  const showing = phase === 'preview' || phase === 'recall'
  const sockets = phase === 'play'
  const percent = (x: number) => (x * 100) / level.viewBox[2] + '%'
  const { near, board, socket } = m
  const count = pieceCount(s.n)
  const empty = pieces.slice(0, count).filter((p) => !s.placed.includes(p.id))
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
      data-finale={skipFinale ? ui.environment.quality : undefined}
      onClick={skipFinale}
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
          s.placed.map((id) => (
            <Seating key={id} piece={pieces[id]} luminous={last === id && (!won || !!skipFinale)} />
          ))}
        {!masterpiece &&
          empty.map((p) => (
            <path
              key={p.id}
              className={'track' + (lit === p.id ? ' lit' : '') + (near === p.id ? ' hover' : '')}
              d={p.d}
            />
          ))}
        {skipFinale && last !== null && ui.environment.quality !== 'low' && (
          <Contours
            level={level}
            count={count}
            last={last}
            full={ui.environment.quality === 'high'}
          />
        )}
        {s.n === 26 && (sockets || skipFinale) && (
          <Constellation placed={s.placed} finale={!!skipFinale} />
        )}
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

function Contours({
  level,
  count,
  last,
  full,
}: {
  level: LevelSpec
  count: number
  last: number
  full: boolean
}) {
  const origin = middle(level.pieces[last])
  const pieces = level.pieces.slice(0, count)
  const distances = pieces.map((piece) => distance(origin, middle(piece)))
  const radius = Math.max(1, ...distances)
  const [x, y, w, h] = level.viewBox

  return (
    <g className="finale-light" pointerEvents="none" clipPath="url(#boardEdge)">
      {pieces.map(({ id, d, flare }, index) => (
        <g
          key={id}
          style={
            { '--ripple': Math.round((distances[index] / radius) * 420) + 'ms' } as CSSProperties
          }
        >
          <use className="finale-pulse" href={'#edge' + id} fill="#ffdc88" />
          <path
            className="finale-seam"
            d={d}
            pathLength="1"
            fill="none"
            stroke="#ffefb0"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <use className="finale-color" href={'#edge' + id} fill={flare} />
        </g>
      ))}
      {Array.from({ length: full ? 24 : 10 }, (_, i) => {
        // Distribute fine glints across the disk without changing their
        // locations when credits, audio or device preferences re-render it.
        const angle = i * 2.39996
        const r = 0.12 + ((i * 17) % 23) / 69
        const px = x + w * (0.5 + r * Math.cos(angle))
        const py = y + h * (0.5 + r * Math.sin(angle))
        return (
          <g
            key={i}
            transform={'translate(' + px + ' ' + py + ') scale(' + (0.42 + (i % 5) * 0.17) + ')'}
          >
            <path
              className="finale-dust"
              style={{ animationDelay: 2400 + ((i * 49) % 185) + 'ms' }}
              fill={i % 3 ? '#fff5c0' : '#fff'}
              d="M0 -19 Q1 -1 13 0 Q1 1 0 19 Q-1 1 -13 0 Q-1 -1 0 -19Z"
            />
          </g>
        )
      })}
    </g>
  )
}
