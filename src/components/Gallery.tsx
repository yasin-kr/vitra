import { memo, type CSSProperties } from 'react'
import { collection, isWon, type LevelSpec, type CollectionMode } from '../domain'
import type { GameController } from '../game/useGame'
import { Definitions } from './Glass'
import { Icon } from './Icon'

const light: Record<CollectionMode, string> = {
  9: '#e7924a',
  10: '#ff9892',
  12: '#4f9efc',
  14: '#e77239',
  16: '#948af5',
  18: '#2fc7a2',
}

const Miniature = memo(function Miniature({ art }: { art: LevelSpec }) {
  if (art.mode !== 9) {
    return (
      <img
        width="540"
        height="540"
        alt=""
        draggable={false}
        src={import.meta.env.BASE_URL + 'assets/' + art.slug + '-small.webp'}
      />
    )
  }
  // The original butterfly sheet has three open sockets and their glass below the frame.
  return (
    <>
      <Definitions mode={3} preview />
      <svg className="miniature" viewBox={art.viewBox.join(' ')} aria-hidden="true">
        <g clipPath="url(#boardEdge)">
          <use href="#atlas" />
          {[0, 1, 2].map((id) => (
            <use key={id} href={'#glass' + id} />
          ))}
        </g>
      </svg>
    </>
  )
})

function Filigree() {
  return (
    <svg
      viewBox="0 0 124 26"
      aria-hidden="true"
      className="filigree"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
    >
      <path d="M1 13h68c29 0 27-10 38-10 8 0 6 8 1 7-3-.5-3-4 0-4M53 13c25 0 31 10 43 10 9 0 7-8 2-7-3 .5-3 4 0 4M84 13h28" />
      <path d="M112 13q6-1 6-6 1 5 6 6-5 1-6 6-1-5-6-6Z" fill="currentColor" />
    </svg>
  )
}

// Shallow diagonal leaf sprays at the outside edges of the album.
function Leaves() {
  return (
    <svg viewBox="0 0 245 480" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true">
      <path d="M-20 445Q96 362 63 252T109 50Q137 29 139 3M-15 359C83 303 15 149 61 73M24 405Q132 274 163 242T226 159M33 388Q42 300 130 202" />
      <path d="M59 213C55 180 4 167 9 103Q62 143 59 213ZM68 121Q49 68 98 35Q98 82 68 121ZM76 145Q144 124 155 52Q86 88 76 145ZM61 202Q86 147 134 141Q115 191 61 202ZM36 314Q39 245 6 204Q-2 290 36 314ZM90 306Q119 294 113 224Q80 268 90 306ZM128 276Q138 215 197 181Q192 236 128 276ZM117 296Q147 254 207 260Q174 298 117 296ZM78 345Q105 303 169 318Q117 353 78 345ZM64 256Q114 209 96 186Q69 197 64 256Z" />
      <path d="M36 160Q54 176 62 230M80 141Q109 112 132 91M148 253Q155 229 175 210M83 340Q115 328 138 328" />
      <g fill="currentColor">
        <circle cx="228" cy="156" r="3" />
        <circle cx="137" cy="143" r="3" />
        <circle cx="162" cy="120" r="2" />
        <circle cx="112" cy="48" r="2" />
        <path d="M120 194Q129 193 130 181Q131 193 140 194Q131 195 130 207Q129 195 120 194Z" />
      </g>
    </svg>
  )
}

export function Gallery({ ui }: { ui: GameController }) {
  const works = collection.map((art) => {
    const { game, completed } = ui.album.get(art.id)!
    const training = game.n === 3
    const solved = isWon(game)
    const started =
      !solved &&
      (game.placed.length > 0 ||
        game.rotation.some((value, id) => value !== art.modes[game.n]!.rotation[id]))
    const caption = started
      ? game.placed.length + ' / ' + game.n + ' parça'
      : solved && !training
        ? 'Tamamlandı'
        : training && !solved
          ? 'Eğitim + 9 parça'
          : art.mode + ' parça'
    return { art, game, completed, started, caption, training, solved }
  })
  const completed = works.filter((item) => item.completed).length
  const finished = completed === works.length
  const resume =
    works.find((item) => item.started && item.art.id === ui.level.id) ??
    works.find((item) => item.started)
  const target = resume ?? works.find((item) => !item.completed)
  const action = resume
    ? 'Devam et'
    : target?.training && !target.solved
      ? 'İlk vitrayını yap'
      : 'Oyna'
  return (
    <main id="collection">
      <div className="spray left">
        <Leaves />
      </div>
      <div className="spray right">
        <Leaves />
      </div>
      <div className="collection-title">
        <div className="eyebrow">KOLEKSİYON 01</div>
        <div className="title-line">
          <Filigree />
          <h1>Işığın İzinde</h1>
          <Filigree />
        </div>
        <div id="collection-progress" aria-live="polite">
          <span aria-hidden="true" className="facets">
            {works.map(({ art, completed }) => (
              <i key={art.id} className={completed ? 'lit' : ''} />
            ))}
          </span>
          <span>
            {completed} / {works.length} {finished ? '· Koleksiyon tamamlandı' : 'eser tamamlandı'}
          </span>
        </div>
      </div>
      <div className="gallery-grid">
        {works.map(({ art, game, caption, started, completed }, index) => (
          <button
            type="button"
            id={'open-' + art.slug}
            key={art.id}
            className="exhibit"
            data-completed={completed}
            aria-label={
              art.title + ', ' + caption + (completed && started ? ', rozet kazanıldı' : '')
            }
            style={{ '--glow': light[art.mode], '--i': index } as CSSProperties}
            onClick={() => ui.openArtwork(art)}
          >
            <span className="window-art" aria-hidden="true">
              <span className="glass-disk">
                <Miniature art={art} />
              </span>
              <svg
                className="art-ring"
                viewBox="0 0 200 200"
                fill="none"
                stroke="currentColor"
                strokeWidth=".75"
              >
                <circle cx="100" cy="100" r="98" />
                {started && (
                  <circle
                    cx="100"
                    cy="100"
                    r="98"
                    className="inlay"
                    pathLength="100"
                    strokeDasharray={(100 * game.placed.length) / game.n + ' 100'}
                    transform="rotate(-90 100 100)"
                  />
                )}
                <path
                  d="M100-5Q101 1 106 2Q101 3 100 10Q99 3 94 2Q99 1 100-5Z"
                  fill="currentColor"
                />
              </svg>
              {completed && (
                <span className="seal">
                  <Icon name="tick" />
                </span>
              )}
            </span>
            <span className="work-title">{art.title}</span>
            <span className={'work-stats' + (started ? ' started' : '')}>{caption}</span>
          </button>
        ))}
      </div>
      <div className="collection-footer">
        {target ? (
          <button className="gold resume" id="resume" onClick={() => ui.openArtwork(target.art)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              <path d="M6 4.5q0-2.5 2.5-1l12 7.2q2 1.3 0 2.6l-12 7.2Q6 22 6 19.5Z" />
            </svg>
            <span>
              {action}
              {(resume || action === 'Oyna') && (
                <span className="resume-name"> · {target.art.title}</span>
              )}
            </span>
          </button>
        ) : (
          <div className="all-done">
            <Filigree />
            Altı eserin de ışığı yandı
            <Filigree />
          </div>
        )}
      </div>
    </main>
  )
}
