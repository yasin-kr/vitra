import { isMasterpiece, pieceCount } from '../domain'
import type { CSSProperties } from 'react'
import type { GameController } from '../game/useGame'
import type { Movement } from '../game/useMovement'
import { Tile } from './Glass'
import { Icon } from './Icon'

export function Tray({ game: ui, motion: m }: { game: GameController; motion: Movement }) {
  const {
    game: s,
    notice,
    level: { pieces },
  } = ui
  const { phase, blocked, remaining, offerAd, watching } = ui
  const masterpiece = isMasterpiece(s.n)
  const opening = phase === 'loading' || phase === 'preview' || phase === 'scatter'
  const label = masterpiece ? 'Hatırla' : 'İpucu'
  const cue =
    phase === 'loading'
      ? ui.level.title + ' hazırlanıyor…'
      : phase === 'preview'
        ? 'Işığın şeklini hatırla.'
        : phase === 'scatter'
          ? 'Şimdi sıra sende.'
          : phase === 'recall'
            ? 'Camların yerlerine dikkat et.'
            : notice
  return (
    <>
      <p id="message" role="status" aria-live="polite">
        {cue}
      </p>
      {opening && phase !== 'scatter' && (
        <div className="preview-note">
          <Icon name="recall" />
          <span>
            {pieceCount(s.n)} cam · {remaining} hatırlama hakkı
          </span>
          {phase === 'preview' && <div className="memory-time" />}
        </div>
      )}
      <div
        id="tray"
        className={opening ? 'waiting' : ''}
        inert={blocked}
        aria-label="Cam parçaları"
      >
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
                className={
                  'piece' +
                  (s.selected === id ? ' picked' : '') +
                  (s.guided === id ? ' guided' : '')
                }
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
                aria-label={
                  (s.guided === id ? 'Işıklı cam, ' : '') +
                  pieces[id].name +
                  ' cam, çeyrek tur döndür'
                }
                aria-pressed={s.selected === id}
              >
                <Tile piece={pieces[id]} turns={s.rotation[id]} guided={s.guided === id} />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className={masterpiece ? 'actions memory' : 'actions'}>
        {!masterpiece && (
          <button
            className="action"
            id="undo"
            disabled={!ui.history.length || m.busy || blocked}
            onClick={ui.undo}
          >
            <Icon name="undo" />
            Geri al
          </button>
        )}
        {opening ? (
          <button
            className="secondary"
            id="skip-preview"
            disabled={phase === 'scatter'}
            onClick={ui.skipPreview}
          >
            Ön gösterimi geç
          </button>
        ) : (
          <button
            className="action assist"
            id={masterpiece ? 'recall' : 'hint'}
            data-count={remaining}
            disabled={m.busy || blocked || s.guided !== undefined || (!remaining && !offerAd)}
            aria-label={
              offerAd ? 'Reklam izle, bir hak kazan' : label + ', ' + remaining + ' hak kaldı'
            }
            onClick={offerAd ? ui.watchAd : ui.hint}
          >
            <Icon name={masterpiece ? 'recall' : 'hint'} />
            <span>{offerAd ? (watching ? 'Bekleniyor…' : 'Reklam izle · +1') : label}</span>
            {!offerAd && (
              <span className="balance" aria-hidden="true">
                {remaining}
              </span>
            )}
            {phase === 'recall' && <span className="memory-time" />}
          </button>
        )}
      </div>
    </>
  )
}
