import type { CSSProperties } from 'react'
import { pieces } from '../domain'
import type { GameController } from '../game/useGame'
import type { Movement } from '../game/useMovement'
import { Tile } from './Glass'
import { Icon } from './Icon'

export function Tray({ game: ui, motion: m }: { game: GameController; motion: Movement }) {
  const { game: s, notice } = ui
  return (
    <>
      <p id="message" role="status" aria-live="polite">
        {notice}
      </p>
      <div id="tray" aria-label="Cam parçaları">
        {s.slots.map((id, k) => (
          <div className="place" key={k}>
            {id === null ? (
              <div className="empty">
                <Icon name="tick" />
              </div>
            ) : (
              <button
                key={id}
                id={'p' + id}
                className={'piece' + (s.selected === id ? ' picked' : '')}
                style={{ '--flare': pieces[id].flare } as CSSProperties}
                onPointerDown={(e) => m.start(e, id)}
                onPointerMove={m.drag}
                onPointerUp={m.release}
                onLostPointerCapture={m.lost}
                onPointerCancel={m.lost}
                onClick={(e) => {
                  if (e.detail === 0) m.keyboardTurn(id)
                }}
                onFocus={() => m.focus(id)}
                aria-label={pieces[id].name + ' cam, çeyrek tur döndür'}
                aria-pressed={s.selected === id}
              >
                <Tile piece={pieces[id]} turns={s.rotation[id]} />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="actions">
        <button
          className="action"
          id="undo"
          disabled={!ui.history.length || m.busy}
          onClick={ui.undo}
        >
          <Icon name="undo" />
          Geri al
        </button>
        <button className="action" id="hint" disabled={m.busy} onClick={ui.hint}>
          <Icon name="hint" />
          İpucu
        </button>
      </div>
    </>
  )
}
