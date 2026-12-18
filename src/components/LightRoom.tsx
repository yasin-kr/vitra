import { pieceCount } from '../domain'
import { primeArtwork } from '../game/artwork'
import { Settings } from './Settings'
import { memo, useEffect, useState, type CSSProperties } from 'react'
import { particles, type Quality } from '../game/environment'
import type { GameController } from '../game/useGame'
import { Miniature, Filigree } from './Gallery'
import { Icon } from './Icon'

const tints = [
  ['#08eaff', '#ff8c30'],
  ['#ff609c', '#69f5cb'],
  ['#ffab36', '#318dff'],
  ['#ff6127', '#ffe347'],
  ['#b898ff', '#30d8ff'],
  ['#24ffc6', '#416cff'],
]
const directions = {
  home: 'Ana sayfa',
  collection: 'Işığın İzinde',
  collections: 'Koleksiyonlar',
  gallery: 'Galerim',
  room: 'Işık Odası',
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

// Each blade pivots around the outer rim. The next blade shares the same curved edge.
const SunGate = memo(function SunGate({ unlocked }: { unlocked: boolean }) {
  return (
    <svg className="sun-gate" aria-hidden="true" viewBox="-105 -105 210 210">
      <defs>
        <linearGradient id="brass" x1="0" y1="0" x2=".9" y2="1">
          <stop stopColor="#73320b" />
          <stop offset=".23" stopColor="#ffe4a1" />
          <stop offset=".47" stopColor="#a85b18" />
          <stop offset=".73" stopColor="#f3cc74" />
          <stop offset="1" stopColor="#6e2f0b" />
        </linearGradient>
        <linearGradient id="bronze" x1="0" x2=".86" y1="0" y2=".25">
          <stop stopColor="#170c05" />
          <stop offset=".18" stopColor="#704011" />
          <stop offset=".37" stopColor="#9b6929" />
          <stop offset=".6" stopColor="#583718" />
          <stop offset=".88" stopColor="#36210e" />
          <stop offset="1" stopColor="#160e08" />
        </linearGradient>
        <clipPath id="aperture">
          <circle r="99" />
        </clipPath>
        <filter id="metal-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".46"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <g className="sun-rays">
        {range(24).map((i) => (
          <g key={i} transform={'rotate(' + i * 15 + ')'}>
            <path
              d="M-8 -100Q-3 -113 1 -119T2 -139Q11 -127 7 -118T8 -100Z"
              fill="url(#brass)"
              stroke="#391d0b"
              strokeWidth=".9"
            />
            <path d="M-3 -99C-3 -114 12 -116 2 -139Q17 -119 5 -112L3 -100" fill="#7d390d" />
            <path
              d="M9 -103 16 -122 18 -102Z"
              fill="url(#brass)"
              stroke="#602d09"
              strokeWidth=".6"
            />
          </g>
        ))}
      </g>
      <g clipPath="url(#aperture)">
        {unlocked && (
          <image
            x="-101"
            y="-101"
            width="204"
            height="204"
            href={import.meta.env.BASE_URL + 'assets/hayat-small.webp'}
          />
        )}
        <g className="shutters">
          {range(8).map((i) => (
            <g key={i} transform={'rotate(' + i * 45 + ')'}>
              <g className="blade">
                <path
                  d="M0 0 Q-18 -50 0 -104 A104 104 0 0 1 73.54 -73.54 Q22.63 -48.08 0 0Z"
                  stroke="#281209"
                  strokeWidth="2"
                  fill="url(#bronze)"
                />
                <path d="M0 -3Q-16 -50 2 -105" stroke="#ffdf8c" strokeWidth=".9" fill="none" />
              </g>
            </g>
          ))}
          <circle
            className="metal-texture"
            r="99"
            opacity=".29"
            filter="url(#metal-grain)"
            style={{ mixBlendMode: 'overlay' }}
          />
        </g>
      </g>
      <circle r="101" stroke="#472609" strokeWidth="10" fill="none" />
      <circle r="101" stroke="url(#brass)" strokeWidth="6" fill="none" />
      <circle r="97" stroke="#ecc66c" strokeWidth="1" fill="none" />
      <circle r="106" stroke="#d39949" strokeWidth="1.3" fill="none" />
      {range(12).map((i) => (
        <circle
          key={i}
          cy="-101"
          r="2.3"
          transform={'rotate(' + i * 30 + ')'}
          fill="#ffebad"
          stroke="#54310c"
        />
      ))}
    </svg>
  )
})

// Project the colour of each lit window separately. The two rows meet the marble at different depths.
const Reflection = memo(function Reflection({
  index,
  quality,
}: {
  index: number
  quality: Quality
}) {
  const detailed = quality === 'high'
  const [primary, secondary] = tints[index]
  const topRow = index < 3
  const x = ((index % 3) - 1) * 165
  const y = topRow ? 482 : 650
  const length = (topRow ? 757 : 814) - y
  const shift = ((index % 3) - 1) * (topRow ? 14 : -42)
  const id = 'colour-' + index
  return (
    <g transform={'translate(' + (300 + x) + ' ' + y + ')'}>
      <defs>
        <linearGradient id={id}>
          <stop stopColor={secondary} stopOpacity="0" />
          <stop offset=".2" stopColor={secondary} stopOpacity=".33" />
          <stop offset=".3" stopColor="#ffe7b6" stopOpacity=".1" />
          <stop offset=".43" stopColor={primary} stopOpacity=".28" />
          <stop offset=".54" stopColor={primary} stopOpacity=".65" />
          <stop offset=".6" stopColor="#fff1b5" stopOpacity=".48" />
          <stop offset=".67" stopColor={secondary} stopOpacity=".1" />
          <stop offset=".8" stopColor={primary} stopOpacity=".37" />
          <stop offset="1" stopColor={primary} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id + '-pool'}>
          <stop stopColor="#fff6c1" />
          <stop offset=".22" stopColor={primary} />
          <stop offset=".52" stopColor={primary} stopOpacity=".55" />
          <stop offset="1" stopColor={secondary} stopOpacity="0" />
        </radialGradient>
      </defs>
      {quality !== 'low' && (
        <g
          transform={'matrix(1 0 ' + shift / length + ' 1 0 0)'}
          opacity={detailed ? (topRow ? 0.72 : 0.81) : 0.34}
        >
          <path
            d={'M-37 0H37L106 ' + length + 'H-106Z'}
            fill={'url(#' + id + ')'}
            filter={detailed ? 'url(#haze)' : undefined}
          />
        </g>
      )}
      <g transform={'translate(' + shift + ' ' + length + ')'}>
        <ellipse rx="147" ry="54" opacity=".8" fill={'url(#' + id + '-pool)'} />
        {detailed && (
          <>
            <g
              transform={'scale(1 .24) rotate(' + index * 33 + ')'}
              filter="url(#refraction)"
              opacity=".86"
            >
              {range(12).map((i) => (
                <path
                  key={i}
                  transform={'rotate(' + i * 30 + ')'}
                  d="M0 5Q-16 41 0 77Q16 41 0 5"
                  opacity={i % 3 === 0 ? 0.6 : 0.94}
                  fill={i % 3 === 0 ? '#fffeb8' : i % 3 === 1 ? secondary : primary}
                />
              ))}
            </g>
            <ellipse rx="44" ry="11" fill="#fffadd" filter="url(#haze)" />
          </>
        )}
        <ellipse rx="83" ry="2" fill="#fff3ae" opacity=".47" />
        <ellipse rx="56" cy="19" ry="2" fill={primary} opacity=".75" />
        <ellipse rx="20" cy="-11" ry="1.4" fill="#fff4bb" />
      </g>
    </g>
  )
})

export function LightRoom({ ui, quality = 'high' }: { ui: GameController; quality?: Quality }) {
  const { works, bonus, unlocked, roomArrival } = ui
  const lit = works.filter((w) => w.completed).length
  const [show, setShow] = useState(0)
  const reveal =
    unlocked && (show > 0 || (!bonus.started && !bonus.completed) || roomArrival === bonus.art.slug)
  const unfinished =
    ui.featured && !ui.featured.completed ? ui.featured : works.find((w) => !w.completed)
  const target = unfinished ?? bonus
  const caption = unlocked
    ? bonus.completed
      ? 'Hayat Ağacı ışıldıyor'
      : 'Gizli vitray · 20 parça'
    : roomArrival
      ? works.find((w) => w.art.slug === roomArrival)?.art.title + ' ışık saçıyor'
      : lit === 0
        ? 'Altı vitrayı tamamla, gizli pencere açılsın.'
        : 'Gizli pencerenin açılmasına ' + (works.length - lit) + ' vitray kaldı.'
  const action = unlocked
    ? bonus.started
      ? 'Hayat Ağacı’na devam et'
      : bonus.solved
        ? 'Hayat Ağacı’nı aç'
        : 'Hayat Ağacı’nı oyna'
    : target.started
      ? 'Devam et · ' + target.art.title
      : target.art.title + ' ile ' + (lit ? 'devam et' : 'başla')
  function choose() {
    // The finished board also offers a replay of the opening sequence.
    ui.openArtwork(target.art)
  }
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) ui.goBack()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [ui])
  return (
    <main
      id="light-room"
      data-open={unlocked}
      data-reveal={reveal}
      style={{ '--lit': lit / works.length } as CSSProperties}
    >
      <div className="chamber" />
      <div className="room-controls">
        <button
          id="room-back"
          className="round"
          aria-label={directions[ui.parent] + ' ekranına dön'}
          onClick={ui.goBack}
        >
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m14 5-7 7 7 7" />
          </svg>
        </button>
        <Settings ui={ui} />
      </div>
      <div className="room-title">
        <h1>Işık Odası</h1>
        <div id="room-progress" aria-live="polite">
          <Filigree />
          {lit} / {works.length}
          <Filigree />
        </div>
      </div>
      <div className="room-wall">
        <svg
          className="projected"
          viewBox="0 0 600 1000"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <filter id="haze" x="-70%" y="-90%" width="240%" height="280%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
            <filter id="refraction">
              <feTurbulence
                baseFrequency=".048 .14"
                type="fractalNoise"
                numOctaves="2"
                result="ripples"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="ripples"
                scale="31"
                xChannelSelector="R"
                yChannelSelector="G"
              />
              <feGaussianBlur stdDeviation="2.4" />
            </filter>
          </defs>
          {works.map((w, index) =>
            w.completed ? <Reflection index={index} quality={quality} key={w.art.id} /> : null,
          )}
        </svg>
        <div className="night-bloom" key={'light' + show} />
        <button
          id="iris"
          key={show}
          disabled={!unlocked}
          aria-disabled={!unlocked}
          aria-label={unlocked ? action : 'Gizli pencere kilitli'}
          onClick={choose}
        >
          <SunGate unlocked={unlocked} />
        </button>
        <div className="room-panes">
          {works.map(({ art, game, completed, started }, i) => (
            <button
              key={art.id}
              id={'pane-' + art.slug}
              className="porthole"
              data-lit={completed}
              data-arriving={roomArrival === art.slug}
              title={art.title}
              aria-label={art.title + (completed ? ', büyüt' : started ? ', devam et' : ', oyna')}
              onPointerDown={() => primeArtwork(art.slug)}
              onClick={() => (completed ? ui.viewArtwork(art) : ui.openArtwork(art))}
              style={{ '--tint': tints[i][0] } as CSSProperties}
            >
              <span className="room-glass" aria-hidden="true">
                <Miniature art={art} />
              </span>
              <svg
                className="bezel"
                viewBox="0 0 200 200"
                fill="none"
                stroke="url(#brass)"
                aria-hidden="true"
              >
                <circle cx="100" cy="100" r="98" strokeWidth="3" />
                <circle cx="100" cy="100" r="93" strokeWidth="1.8" />
                <circle
                  cx="100"
                  cy="100"
                  r="96"
                  strokeDasharray=".8 3"
                  stroke="#ffd592"
                  strokeWidth=".8"
                />
                {range(4).map((k) => (
                  <path
                    key={k}
                    transform={'rotate(' + k * 90 + ' 100 100)'}
                    d="M100 -2 104 4 100 12 96 4Z"
                    fill="url(#brass)"
                    stroke="#6a3712"
                  />
                ))}
                {started && !completed && (
                  <circle
                    cx="100"
                    cy="100"
                    r="96"
                    pathLength="100"
                    strokeDasharray={(100 * game.placed.length) / pieceCount(game.n) + ' 100'}
                    className="inlay"
                    transform="rotate(-90 100 100)"
                  />
                )}
              </svg>
            </button>
          ))}
        </div>
        <div className="room-sparks" aria-hidden="true">
          {range(particles[quality]).map((i) => (
            <i
              key={i}
              style={{
                left: ((i * 63) % 101) + '%',
                top: ((i * 37) % 97) + '%',
                animationDelay: -(i % 9) - i / 55 + 's',
                animationDuration: (i % 5) + 5 + 's',
              }}
            />
          ))}
        </div>
      </div>
      <div className="room-footer">
        <p aria-live="polite">{caption}</p>
        <button className="gold" id="room-play" onClick={choose}>
          <Icon name="sun" />
          {action}
        </button>
      </div>
      {unlocked && (
        <button
          className="round"
          id="show-light"
          aria-label="Işığın açılışını tekrar izle"
          onClick={() => {
            ui.replayLight()
            setShow((v) => v + 1)
          }}
        >
          <Icon name="undo" />
        </button>
      )}
    </main>
  )
}
