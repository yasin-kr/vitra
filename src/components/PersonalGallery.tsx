import { useEffect, type CSSProperties, type PointerEvent } from 'react'
import { albumFor, albums, type LevelSpec } from '../domain'
import type { GameController } from '../game/useGame'
import { primeArtwork } from '../game/artwork'
import { Definitions } from './Glass'
import { Filigree, Leaves, Miniature } from './Gallery'
import { GalleryIcon } from './Home'

export function PersonalGallery({ ui }: { ui: GameController }) {
  const { finished } = ui
  return (
    <main id="personal-gallery">
      <div className="spray left">
        <Leaves />
      </div>
      <div className="spray right">
        <Leaves />
      </div>
      <div className="collection-title">
        <div className="eyebrow">TAMAMLADIĞIM VİTRAYLAR</div>
        <div className="title-line">
          <Filigree />
          <h1>Galerim</h1>
          <Filigree />
        </div>
      </div>
      {finished.length ? (
        <div className="gallery-grid" data-count={finished.length}>
          {finished.map(({ art }, index) => (
            <button
              key={art.id}
              id={'view-' + art.slug}
              className="exhibit"
              style={{ '--i': index } as CSSProperties}
              onPointerUp={() => primeArtwork(art.slug)}
              onClick={() => ui.viewArtwork(art)}
              aria-label={art.title + ' vitrayını büyüt'}
            >
              <span className="window-art" aria-hidden="true">
                <span className="glass-disk">
                  <Miniature art={art} />
                </span>
              </span>
              <span className="work-title">{art.title}</span>
            </button>
          ))}
        </div>
      ) : (
        <div id="gallery-empty">
          <div className="empty-window">
            <GalleryIcon />
          </div>
          <h2>İlk vitrayın için yer hazır</h2>
          <p>Bir vitrayı tamamladığında burada görebilirsin.</p>
        </div>
      )}
      <div className="album-actions">
        <button className="secondary" id="weekly-gallery-link" onClick={() => ui.goWeekly(true)}>
          Haftalık Şaheserler
        </button>
        <button
          type="button"
          className={finished.length ? 'secondary' : 'gold'}
          onClick={ui.goCollection}
        >
          Koleksiyonlara git
        </button>
        <small>Galerin bu tarayıcıda saklanır.</small>
      </div>
    </main>
  )
}

function light(e: PointerEvent<HTMLDivElement>) {
  const box = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--lx', ((e.clientX - box.x) * 100) / box.width + '%')
  e.currentTarget.style.setProperty('--ly', ((e.clientY - box.y) * 100) / box.height + '%')
}

function Arrow() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m14 5-7 7 7 7" />
    </svg>
  )
}

export function Viewer({ ui, art }: { ui: GameController; art: LevelSpec }) {
  const { finished, goBack, viewArtwork } = ui
  const index = finished.findIndex((w) => w.art.id === art.id)
  const count = finished.length
  const prev = finished[(index + count - 1) % count].art
  const next = finished[(index + 1) % count].art
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') goBack()
      if (count > 1 && e.key === 'ArrowLeft') viewArtwork(prev)
      if (count > 1 && e.key === 'ArrowRight') viewArtwork(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [count, prev, next, goBack, viewArtwork])
  return (
    <main id="viewer">
      <button
        className="back-gallery"
        id="close-viewer"
        aria-label={ui.parent === 'room' ? 'Işık Odası’na dön' : 'Galerime dön'}
        onClick={goBack}
      >
        <Arrow />
        <span>{ui.parent === 'room' ? 'Işık Odası' : 'Galerim'}</span>
      </button>
      <div className="eyebrow">{albums[albumFor(art)].title.toLocaleUpperCase('tr')}</div>
      <div
        className="view-print"
        key={art.id}
        role="img"
        aria-label={art.title + ' vitrayı'}
        onPointerMove={light}
        onPointerDown={light}
      >
        <Definitions mode={art.mode} />
        <svg className="miniature" viewBox={art.viewBox.join(' ')} aria-hidden="true">
          <g clipPath="url(#boardEdge)">
            <use href="#atlas" />
            {art.pieces.map(({ id }) => (
              <use key={id} href={'#glass' + id} />
            ))}
          </g>
        </svg>
      </div>
      <div className="view-caption">
        {count > 1 && (
          <button className="round" aria-label="Önceki vitray" onClick={() => viewArtwork(prev)}>
            <Arrow />
          </button>
        )}
        <div aria-live="polite">
          <h1>{art.title}</h1>
          <small>
            {index + 1} / {count}
          </small>
        </div>
        {count > 1 && (
          <button className="round" aria-label="Sonraki vitray" onClick={() => viewArtwork(next)}>
            <Arrow />
          </button>
        )}
      </div>
    </main>
  )
}
