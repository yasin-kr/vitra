import { pieceCount } from '../domain'
import { memo, useEffect, useState, type CSSProperties } from 'react'
import { primeArtwork } from '../game/artwork'
import type { Quality } from '../game/environment'
import type { GameController } from '../game/useGame'
import { Filigree, Miniature } from './Gallery'
import { Icon } from './Icon'
import { Settings } from './Settings'
import '../styles/ocean-room.css'

const tints = ['#ffa0df', '#ff8641', '#89ff99', '#f76c45', '#59aeff', '#ffd14a']
const range = (length: number) => Array.from({ length }, (_, i) => i)
const directions = {
  home: 'Ana sayfa',
  collection: 'Okyanusun Kalbi',
  collections: 'Koleksiyonlar',
  gallery: 'Galerim',
  room: 'Işık Odası',
}

// All the brasswork and pearls use the same palette, including the six window bezels.
const Jeweller = memo(function Jeweller() {
  return (
    <svg className="defs" aria-hidden="true">
      <defs>
        <linearGradient id="oro" x2=".35" y2="1">
          <stop stopColor="#723609" />
          <stop offset=".13" stopColor="#f8b541" />
          <stop offset=".25" stopColor="#fff9c6" />
          <stop offset=".45" stopColor="#b36b1d" />
          <stop offset=".54" stopColor="#f8d489" />
          <stop offset=".7" stopColor="#854311" />
          <stop offset=".87" stopColor="#ffd581" />
          <stop offset="1" stopColor="#b76b23" />
        </linearGradient>
        <radialGradient id="pearl" cx=".35" cy=".27" r=".76">
          <stop stopColor="white" />
          <stop offset=".22" stopColor="#fff8df" />
          <stop offset=".65" stopColor="#f1c8a0" />
          <stop offset=".87" stopColor="#8e716d" />
          <stop offset="1" stopColor="#ffd28c" />
        </radialGradient>
        <linearGradient id="nacre">
          <stop stopColor="#315565" />
          <stop offset=".13" stopColor="#8eafb7" />
          <stop offset=".36" stopColor="#ffefd7" />
          <stop offset=".53" stopColor="#fffce8" />
          <stop offset=".7" stopColor="#f2d5bd" />
          <stop offset=".88" stopColor="#c09886" />
          <stop offset="1" stopColor="#775342" />
        </linearGradient>
        <linearGradient id="shell-lustre" x2="0" y2="1">
          <stop stopColor="#69ffff" stopOpacity=".46" />
          <stop offset=".14" stopColor="#e8a0b4" stopOpacity=".16" />
          <stop offset=".31" stopColor="#ffeaa5" stopOpacity=".4" />
          <stop offset=".47" stopColor="#a2dae8" stopOpacity=".4" />
          <stop offset=".67" stopColor="#662b2c" stopOpacity=".2" />
          <stop offset=".85" stopColor="#a5683b" stopOpacity=".61" />
          <stop offset="1" stopColor="#3d2333" />
        </linearGradient>
        <radialGradient id="opalescence">
          <stop stopColor="white" />
          <stop offset=".18" stopColor="#ffebac" />
          <stop offset=".56" stopColor="#ffd263" stopOpacity=".43" />
          <stop offset="1" stopColor="#ff9b00" stopOpacity="0" />
        </radialGradient>
        <path id="flute" d="M0 0L-11.7 -154Q0 -167 11.7 -154Z" />
        <g id="oyster-ridge">
          <use href="#flute" fill="url(#nacre)" />
          <use href="#flute" fill="url(#shell-lustre)" stroke="url(#oro)" strokeWidth="1.35" />
          <path
            d="M-10 -154Q-1 -164 10 -154M-6 -146Q-4 -98 0 -25"
            fill="none"
            stroke="#fffde5"
            strokeWidth="1.1"
          />
          <path
            d="M-10 -134Q0 -142 10 -134M-9 -130Q0 -138 9 -130M-7 -96Q0 -103 7 -96M-5 -65Q0 -69 5 -65"
            stroke="#ac7355"
            opacity=".42"
            fill="none"
          />
        </g>
        <g id="shell-inlay" stroke="url(#oro)">
          {range(5).map((i) => (
            <path
              key={i}
              transform={`rotate(${(i - 2) * 24})`}
              d="M0 2L-4 -17Q0 -23 4 -17Z"
              fill="url(#nacre)"
              strokeWidth=".9"
            />
          ))}
          <path
            d="M-16 -8Q-12 -3 -7 -4T0 1Q2 -5 7 -4T16 -8Q10 6 0 5Q-10 6 -16 -8"
            fill="url(#oro)"
          />
          <circle r="5.6" strokeWidth="1.6" fill="url(#pearl)" />
        </g>
      </defs>
    </svg>
  )
})

// Each rib starts at the same hinge. Its length is the intersection of the
// rib's ray with the circular rim, so the moving valve never covers a window.
const Oyster = memo(function Oyster() {
  return (
    <svg className="oyster-lid" viewBox="-100 -100 200 200" aria-hidden="true">
      <path
        d="M-88 30Q-92 83 -22 70Q0 104 22 70Q92 83 88 30L0 -52Z"
        fill="url(#nacre)"
        stroke="url(#oro)"
        strokeWidth="3"
      />
      <g transform="translate(0 65)">
        {range(17).map((i) => {
          const angle = (i - 8) * 8.5
          const along = 65 * Math.cos((angle * Math.PI) / 180)
          const length = along + Math.sqrt(93 ** 2 - 65 ** 2 + along ** 2)
          return (
            <use
              key={i}
              href="#oyster-ridge"
              transform={`rotate(${angle}) scale(${length / 160})`}
            />
          )
        })}
      </g>
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`} fill="none" stroke="url(#oro)" strokeWidth="2">
          <path
            d="M0 72Q73 78 87 33Q65 44 46 44C27 44 23 23 34 22C46 20 42 37 36 31Q36 42 56 36Q25 56 0 41Z"
            fill="url(#oro)"
          />
          <path d="M4 68Q61 68 80 40Q57 55 4 58M14 57Q37 59 48 49" stroke="#ffedb0" />
          <path d="M0 48Q19 36 15 18Q9 33 0 30" fill="url(#oro)" />
        </g>
      ))}
      <circle cy="52" r="18" fill="#563116" stroke="url(#oro)" strokeWidth="4" />
      <circle cy="52" r="15" fill="url(#pearl)" stroke="#ffeca0" strokeWidth="1.4" />
      <path d="M0 20 Q1 28 9 29Q1 30 0 38Q-1 30 -9 29Q-1 28 0 20Z" fill="white" />
    </svg>
  )
})

function OysterGate({ ui, replay }: { ui: GameController; replay: boolean }) {
  const { works, unlocked, roomArrival, bonus } = ui
  const lit = works.filter((w) => w.completed).length
  const entry = works.some((w) => w.art.slug === roomArrival)
  const tilt = [0, 19, 27, 34, 40, 46, 90]
  const before = replay ? 0 : Math.max(0, lit - 1)
  return (
    <span
      className="sun-gate oyster-gate"
      data-moving={replay || entry}
      aria-hidden="true"
      style={{ '--tilt': tilt[lit] + 'deg', '--from-tilt': tilt[before] + 'deg' } as CSSProperties}
    >
      <span className="oyster-halo" />
      <span className="oyster-bed">
        {unlocked && <Miniature art={bonus.art} size="small" />}
        <span className="oyster-light" />
      </span>
      {(!unlocked || replay || entry) && <Oyster />}
      <svg className="oyster-rim" viewBox="-100 -100 200 200">
        <circle r="99" fill="none" stroke="#4a280f" strokeWidth="9" />
        <circle r="99" fill="none" stroke="url(#oro)" strokeWidth="7" />
        <circle r="95.5" fill="none" stroke="#ffdf9e" />
        <circle r="97.5" fill="none" stroke="#69300f" strokeWidth=".7" />
        <circle r="99" fill="none" stroke="#ffedbd" strokeWidth=".9" strokeDasharray=".9 1.5" />
        <circle r="104" fill="none" stroke="#fac16c" strokeWidth=".9" />
        {works.map(({ art, completed }, i) => (
          <g key={art.id} transform={`rotate(${i * 60})`}>
            <path
              d="M0 -102 Q16 -118 28 -105 Q42 -114 52 -90 L28 -101 Q12 -106 0 -102"
              fill="url(#oro)"
            />
            <path
              d="M0 -102 Q-16 -118 -28 -105 Q-42 -114 -52 -90 L-28 -101 Q-12 -106 0 -102"
              fill="url(#oro)"
            />
            <path
              d="M-30 -102L-33 -122L-25 -103 M30 -102L33 -122L25 -103"
              fill="url(#oro)"
              stroke="#fff0ba"
              strokeWidth=".4"
            />
            <g transform="rotate(30)" fill="url(#oro)" stroke="#704014" strokeWidth=".8">
              <path d="M-23 -99Q-3 -109 0 -131Q3 -109 23 -99L0 -104Z" />
              <path d="M0 -105Q-14 -111 -20 -114Q-16 -97 0 -105Q16 -97 20 -114Q14 -111 0 -105" />
              <use href="#shell-inlay" transform="translate(0 -103) scale(.81)" />
            </g>
            <g transform="translate(0 -103)">
              <g
                className="oyster-seal"
                data-lit={completed}
                data-arriving={art.slug === roomArrival}
              >
                {completed && <circle r="36" cy="-6" fill="url(#opalescence)" />}
                <use href="#shell-inlay" transform="scale(1.24)" />
                {completed && (
                  <path d="M0 -15Q1 -1 13 0Q1 1 0 15Q-1 1 -13 0Q-1 -1 0 -15" fill="#ffffe8" />
                )}
              </g>
            </g>
          </g>
        ))}
      </svg>
    </span>
  )
}

function Water({ quality, works }: { quality: Quality; works: GameController['works'] }) {
  const bubbles = { low: 0, medium: 8, high: 20 }
  return (
    <div className="ocean-water" aria-hidden="true">
      <div className="ocean-rays" />
      <div className="ocean-pool">
        {works.map(
          ({ art, completed }, i) =>
            completed && (
              <i
                key={art.id}
                style={
                  {
                    '--tint': tints[i],
                    left: (i % 3) * 30 + (i < 3 ? 0 : 9) + '%',
                    top: i < 3 ? '3%' : '28%',
                  } as CSSProperties
                }
              />
            ),
        )}
      </div>
      <div className="ocean-bubbles">
        {range(bubbles[quality]).map((i) => (
          <i
            key={i}
            style={{
              width: ((i * 7) % 10) + 3 + 'px',
              left: (i % 2 ? 96 - ((i * 17) % 22) : 3 + ((i * 19) % 22)) + '%',
              animationDuration: 10 + ((i * 3) % 8) + 's',
              animationDelay: -((i * 71) % 93) / 10 - 3 + 's',
            }}
          />
        ))}
      </div>
    </div>
  )
}

export function OceanRoom({ ui, quality = 'high' }: { ui: GameController; quality?: Quality }) {
  const { works, bonus, unlocked, roomArrival } = ui
  const [show, setShow] = useState(0)
  const lit = works.filter((w) => w.completed).length
  const replay =
    unlocked &&
    (show > 0 ||
      (!bonus.started && !bonus.completed && !roomArrival) ||
      roomArrival === bonus.art.slug)
  const target = unlocked
    ? bonus
    : (works.find((w) => !w.completed && w.art.id === ui.featured?.art.id) ??
      works.find((w) => !w.completed)!)
  const title = unlocked
    ? bonus.art.title
    : lit === 0
      ? 'Altı vitray, bir sır'
      : lit === 5
        ? 'Son bir ışık'
        : 'İstiridye açılıyor'
  const action = unlocked
    ? bonus.started
      ? 'Devam et'
      : 'Vitrayı aç'
    : target.started
      ? 'Devam et · ' + target.art.title
      : target.art.title + ' ile ' + (lit ? 'devam et' : 'başla')
  function choose() {
    ui.openArtwork(target.art)
  }
  useEffect(() => {
    const esc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) ui.goBack()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [ui])
  return (
    <main
      id="light-room"
      className="ocean-room"
      data-open={unlocked}
      data-reveal={unlocked && (replay || !!roomArrival)}
      data-lit={lit}
      style={{ '--lit': lit / works.length } as CSSProperties}
    >
      <Jeweller />
      <Water quality={quality} works={works} />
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
        <div className="ocean-title">
          <Filigree />
          Okyanusun Kalbi
          <Filigree />
        </div>
      </div>
      <div className="room-wall">
        <button
          id="iris"
          disabled={!unlocked}
          aria-disabled={!unlocked}
          aria-label={
            unlocked
              ? bonus.art.title + ', ' + action
              : 'Gizli pencere kilitli. İstiridyeyi açmak için altı vitrayı tamamla.'
          }
          onPointerDown={unlocked ? () => primeArtwork(bonus.art.slug) : undefined}
          onClick={choose}
        >
          <OysterGate key={show} ui={ui} replay={replay} />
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
              style={{ '--tint': tints[i] } as CSSProperties}
            >
              <span className="room-glass" aria-hidden="true">
                <Miniature art={art} />
              </span>
              <svg className="bezel" viewBox="-100 -100 200 200" fill="none" aria-hidden="true">
                <circle r="96" stroke="url(#oro)" strokeWidth="6.5" />
                <circle r="99.5" stroke="#ffcf7b" strokeWidth="1.2" />
                <circle r="92" stroke="#e4b870" strokeWidth="1.2" />
                <circle r="95" stroke="#fff1b4" strokeWidth="1.6" strokeDasharray=".8 3" />
                {started && !completed && (
                  <circle
                    r="96"
                    pathLength="100"
                    className="inlay"
                    strokeDasharray={(100 * game.placed.length) / pieceCount(game.n) + ' 100'}
                    transform="rotate(-90)"
                  />
                )}
              </svg>
            </button>
          ))}
        </div>
      </div>
      <div className="room-footer">
        <div aria-live="polite">
          <div id="room-progress">
            <Filigree />
            <span className={unlocked ? 'ocean-sr' : undefined}>
              {lit} / {works.length} vitray
            </span>
            {unlocked && (bonus.completed ? 'Tamamlandı' : 'Gizli şaheser')}
            <Filigree />
          </div>
          <h2>{title}</h2>
        </div>
        <button
          className="gold"
          id="room-play"
          onPointerDown={() => primeArtwork(target.art.slug)}
          onClick={choose}
        >
          {action}
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12H21M13 4l8 8-8 8" />
          </svg>
        </button>
      </div>
      {unlocked && (
        <button
          className="round"
          id="show-light"
          aria-label="Işığın açılışını tekrar izle"
          onClick={() => {
            ui.replayLight()
            setShow((s) => s + 1)
          }}
        >
          <Icon name="undo" />
        </button>
      )}
    </main>
  )
}
