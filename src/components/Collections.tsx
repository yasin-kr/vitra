import type { GameController } from '../game/useGame'
import type { Album } from '../domain'
import { Settings } from './Settings'
import { Icon } from './Icon'
import { primeRoom } from '../game/artwork'

function AlbumCover({ ui, name }: { ui: GameController; name: Album }) {
  const { title, lit, unlocked, works } = ui.catalog[name]
  const room = name !== 'garden'
  return (
    <section className={'album-cover ' + name} aria-label={title}>
      <button
        type="button"
        className="cover-link"
        id={'catalog-' + name}
        aria-label={title + ', ' + lit + ' / ' + works.length + ' vitray. Koleksiyonu aç'}
        onClick={() => ui.openCollection(name)}
      >
        <span className="cover-title">{title}</span>
        {!room && unlocked ? (
          <span className="cover-status">
            <Icon name="tick" /> Tamamlandı
          </span>
        ) : (
          <span className="cover-status">
            <span className="facets" aria-hidden="true">
              {works.map(({ art, completed }) => (
                <i key={art.id} className={completed ? 'lit' : ''} />
              ))}
            </span>
            {lit} / {works.length}
          </span>
        )}
      </button>
      {room && (
        <button
          className="catalog-room"
          id={'catalog-room-' + name}
          type="button"
          onPointerDown={() => primeRoom(name === 'ocean', name === 'sky')}
          aria-label={title + ' Işık Odası'}
          onClick={() => ui.catalogRoom(name)}
        >
          Işık Odası
          <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
            <path d="M2 12H21M13 4l8 8-8 8" />
          </svg>
        </button>
      )}
    </section>
  )
}

export function Collections({ ui }: { ui: GameController }) {
  return (
    <main id="catalog">
      <div className="catalog-body">
        <div className="catalog-heading">
          <button
            className="round"
            aria-label="Ana sayfaya dön"
            id="catalog-back"
            onClick={ui.goBack}
          >
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m14 5-7 7 7 7" />
            </svg>
          </button>
          <div className="catalog-type">
            <span>VİTRA</span>
            <h1>Koleksiyonlar</h1>
            <svg viewBox="0 0 220 10" fill="none" stroke="currentColor" aria-hidden="true">
              <path d="M1 5h105m8 0h105M106 5l4 -4 4 4-4 4Z" />
            </svg>
          </div>
          <Settings ui={ui} />
        </div>
        <AlbumCover ui={ui} name="garden" />
        <AlbumCover ui={ui} name="ocean" />
        <AlbumCover ui={ui} name="sky" />
      </div>
    </main>
  )
}
