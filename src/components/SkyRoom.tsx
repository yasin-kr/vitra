import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { primeArtwork } from '../game/artwork'
import type { Quality } from '../game/environment'
import type { GameController } from '../game/useGame'
import { Armillary } from './Armillary'
import { Filigree, Miniature } from './Gallery'
import { Icon } from './Icon'
import { Settings } from './Settings'
import '../styles/sky-room.css'

const hues = ['#ff9755', '#ffecac', '#50baff', '#e998ff', '#54ffce', '#ffbf42']
const directions = {
  home: 'Ana sayfa',
  collection: 'Gökyüzü Atlası',
  collections: 'Koleksiyonlar',
  gallery: 'Galerim',
  room: 'Işık Odası',
}
const range = (length: number) => Array.from({ length }, (_, i) => i)

// The last two brass bolts retract when the fifth window lights up.
function DomeLatch({ side }: { side: 'west' | 'east' }) {
  return (
    <svg
      className={'dome-latch ' + side}
      viewBox="-40 -15 80 30"
      fill="url(#star-brass)"
      stroke="#69350e"
      strokeWidth="1.1"
    >
      <path d="M-40 0 -20 -7 18 -7 40 0 18 7 -20 7Z" />
      <path d="M-32 0 -18 -4H18L32 0 18 4H-18Z" fill="#091634" />
      {[-1, 1].map((k) => (
        <g key={k} transform={`scale(${k} 1)`}>
          <path d="M0 -3H19L26 0 19 3H0Z" className="bolt" />
        </g>
      ))}
      <g className="tumbler">
        <circle r="11" />
        <circle r="8.4" fill="#101538" />
        <path d="M0 -10 2 -2 7 0 2 2 0 10 -2 2 -7 0 -2 -2Z" fill="#fff5be" />
        <circle r="3" fill="url(#star-stud)" />
      </g>
    </svg>
  )
}

// The leaves carry the real ceiling painting. Only the sky behind them is procedural.
const Observatory = memo(function Observatory({ quality, lit }: { quality: Quality; lit: number }) {
  return (
    <div className="observatory" aria-hidden="true">
      <div className="sky-dome">
        {lit === 6 && (
          <div className="sky-nebula">
            <svg viewBox="0 0 360 360" preserveAspectRatio="xMidYMid slice">
              <defs>
                <pattern id="sky-cluster" width="97" height="103" patternUnits="userSpaceOnUse">
                  {range(60).map((i) => (
                    <circle
                      key={i}
                      cx={(i * i * 47) % 97}
                      cy={(i * i * 23 + 5 * i) % 103}
                      r={i % 9 === 0 ? 0.72 : 0.36}
                      fill={i % 3 ? '#fffbe3' : '#9edfff'}
                      opacity={0.36 + (i % 7) / 12}
                    />
                  ))}
                </pattern>
              </defs>
              <path fill="url(#sky-cluster)" d="M0 0H360V360H0Z" />
            </svg>
          </div>
        )}
        <div className="dome-leaf west" />
        <div className="dome-leaf east" />
      </div>
      {lit < 6 && (
        <>
          <DomeLatch side="west" />
          <DomeLatch side="east" />
        </>
      )}
      <div className="starlight">
        {range(quality === 'high' ? 28 : quality === 'medium' ? 14 : 6).map((i) => (
          <i
            key={i}
            style={{
              left: 4 + ((21 + i * 29) % 93) + '%',
              top: 1 + ((i * 43) % 94) + '%',
              animationDelay: -i * 0.81 + 's',
              animationDuration: 4 + (i % 6) + 's',
            }}
          />
        ))}
      </div>
      {lit >= 3 && (
        <svg className="sky-chart" viewBox="0 0 400 180" fill="none">
          <path
            d="M14 99 36 75 72 88 63 53 47 48 36 75M285 20 312 45 345 41 362 74 336 102 312 45M362 74 381 57"
            stroke="#b3e4ff"
            strokeWidth=".55"
          />
          {[
            [14, 99],
            [36, 75],
            [72, 88],
            [63, 53],
            [47, 48],
            [285, 20],
            [312, 45],
            [345, 41],
            [362, 74],
            [336, 102],
            [381, 57],
          ].map(([x, y], i) => (
            <path
              key={i}
              d="M0 -4Q.4 0 3 0Q.4 0 0 4Q-.4 0 -3 0Q-.4 0 0 -4"
              transform={`translate(${x} ${y})`}
              fill="#fff8cf"
            />
          ))}
        </svg>
      )}
      <svg className="defs">
        <defs>
          <linearGradient id="star-brass" x2=".27" y2="1">
            <stop stopColor="#8e480b" />
            <stop offset=".12" stopColor="#fff4b0" />
            <stop offset=".29" stopColor="#a95b15" />
            <stop offset=".53" stopColor="#ffca71" />
            <stop offset=".7" stopColor="#8c4a14" />
            <stop offset=".95" stopColor="#ffe58f" />
            <stop offset="1" stopColor="#c27218" />
          </linearGradient>
          <radialGradient id="star-stud" cx=".35" cy=".24" r=".77">
            <stop stopColor="#fff" />
            <stop offset=".32" stopColor="#ffeca1" />
            <stop offset=".72" stopColor="#ee962e" />
            <stop offset="1" stopColor="#734116" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  )
})

// Measure the stationary containers, not the individual windows in flight.
// A landscape rotation during the show keeps all six rays touching the core.
function Convergence() {
  const ref = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => {
    const svg = ref.current!
    const wall = svg.parentElement!
    const machine = wall.querySelector('.sky-machine')!
    const panes = wall.querySelector('.room-panes')!
    function align() {
      const area = svg.getBoundingClientRect()
      const sphere = machine.getBoundingClientRect()
      const grid = panes.getBoundingClientRect()
      const endX = sphere.left + sphere.width / 2 - area.left
      const endY = sphere.top + sphere.height * 0.415 - area.top
      svg.querySelectorAll('path').forEach((ray, i) => {
        const x = grid.left + (grid.width * ((i % 3) + 0.5)) / 3 - area.left
        const y = grid.top + grid.height * (i < 3 ? 0.25 : 0.75) - area.top
        const bend = (i - 2.5) * grid.width * 0.065
        const cx = (x + endX) / 2 + bend
        const cy = (y + endY) / 2 - Math.abs(bend)
        ray.setAttribute('d', `M${x} ${y} Q${cx} ${cy} ${endX} ${endY}`)
      })
    }
    align()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(align)
    observer.observe(wall)
    observer.observe(machine)
    observer.observe(panes)
    return () => observer.disconnect()
  }, [])
  return (
    <svg className="star-beams" ref={ref} aria-hidden="true" fill="none">
      {hues.map((tint, i) => (
        <g key={tint} style={{ color: tint, animationDelay: 2 + i * 0.105 + 's' }}>
          <path id={'ray-' + i} pathLength="1" />
          <use href={'#ray-' + i} strokeWidth="10" opacity=".24" />
          <use href={'#ray-' + i} strokeWidth="3.2" opacity=".8" />
          <use href={'#ray-' + i} stroke="#fffced" strokeWidth="1.2" />
        </g>
      ))}
    </svg>
  )
}

function StarRim({ progress, lit }: { progress?: number; lit: boolean }) {
  return (
    <svg className="bezel" viewBox="-100 -100 200 200" fill="none" aria-hidden="true">
      <circle r="96" stroke="#311c16" strokeWidth="9" />
      <circle r="96" stroke="url(#star-brass)" strokeWidth="7" />
      <circle r="99.5" stroke="#ffdc90" strokeWidth="1.1" />
      <circle r="92" stroke="#fbbf7a" strokeWidth="1" />
      <circle r="95.5" stroke="#713707" strokeWidth="3.6" strokeDasharray=".75 8.63" />
      <circle r="97.5" stroke="#fff7c2" strokeWidth=".9" />
      {progress !== undefined && progress > 0 && !lit && (
        <circle
          r="96"
          pathLength="100"
          className="inlay"
          strokeDasharray={progress * 100 + ' 100'}
          transform="rotate(-90)"
        />
      )}
      {range(4).map((i) => (
        <g key={i} transform={`rotate(${i * 90}) translate(0 -96)`}>
          <path d="M0 -10 7 0 0 9 -7 0Z" fill="url(#star-brass)" stroke="#58331a" strokeWidth="1" />
          <circle
            className={i === 0 && progress !== undefined ? 'stellar-jewel' : undefined}
            data-lit={lit}
            r={i === 0 ? 4.5 : 3}
            fill="url(#star-stud)"
            stroke="#743913"
          />
        </g>
      ))}
    </svg>
  )
}

// Keep the constellation milestone in browsers using the static instrument.
function StagChart() {
  return (
    <svg className="fallback-stag" aria-hidden="true" viewBox="-60 -70 120 90" fill="none">
      <path
        d="M-7 6 -6 -12 -11 -19 -21 -25 -11 -24 -5 -21 2 -24 9 -19 16 -12 12 -9 4 -10 10 6 M-6 -12 4 -10 -3 -17 -5 -21 M3 -23 15 -31 9 -19 M-6 -21 -17 -33 -29 -35 -36 -43 -36 -55 -30 -63 M-36 -43 -45 -46 -51 -55 M-29 -35 -24 -50 -27 -56 M-24 -50 -16 -57 M-17 -33 -16 -44 -11 -49 M-6 -21 -6 -33 0 -40 M4 -24 8 -35 20 -42 24 -50 22 -60 M20 -42 32 -44 37 -54 M8 -35 12 -48 10 -53"
        stroke="#ffe5b3"
        strokeWidth="1.15"
        pathLength="1"
      />
      <g fill="#fffceb">
        {[
          [0, -40],
          [-7, 6],
          [10, 6],
          [-6, -12],
          [-21, -25],
          [-5, -21],
          [2, -24],
          [16, -12],
          [4, -10],
          [-17, -33],
          [-29, -35],
          [-36, -43],
          [-30, -63],
          [-51, -55],
          [-24, -50],
          [-16, -57],
          [-11, -49],
          [8, -35],
          [20, -42],
          [22, -60],
          [37, -54],
          [10, -53],
        ].map(([x, y]) => (
          <circle key={x + ',' + y} cx={x} cy={y} r="1.8" />
        ))}
        <path d="M0 -10Q1 4 14 5Q1 6 0 20Q-1 6 -14 5Q-1 4 0 -10" />
      </g>
    </svg>
  )
}

const stages = [
  'Altı vitray, bir sır',
  'İlk halka dönüyor',
  'Yörüngeler kesişiyor',
  'Yıldızlar birleşiyor',
  'Küre ışıldıyor',
  'Son bir ışık',
]

export function SkyRoom({ ui, quality = 'high' }: { ui: GameController; quality?: Quality }) {
  const { works, bonus, unlocked, roomArrival } = ui
  const { reduced } = ui.environment
  const lit = ui.album.lit
  const [playing, setPlaying] = useState(() => unlocked && ui.skyReveal && !reduced)
  const target = unlocked
    ? bonus
    : (works.find((w) => !w.completed && w.art.id === ui.featured?.art.id) ??
      works.find((w) => !w.completed)!)
  const action = unlocked ? (bonus.started ? 'Devam et' : 'Vitrayı aç') : target.art.title
  const choose = () => ui.openArtwork(target.art)
  const skip = () => {
    setPlaying(false)
    ui.stopReveal()
  }

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => setPlaying(false), reduced ? 900 : 10_000)
    return () => window.clearTimeout(timer)
  }, [playing, reduced])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return
      if (playing) skip()
      else ui.goBack()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  })

  return (
    <main
      id="light-room"
      className="sky-room"
      aria-label="Yıldız Rasathanesi"
      data-lit={lit}
      data-open={unlocked}
      data-reveal={playing}
      style={{ '--lit': lit / works.length } as CSSProperties}
    >
      <Observatory quality={quality} lit={lit} />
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
        <Settings ui={ui} cancel={playing ? skip : undefined} />
      </div>
      <div className="room-title">
        <h1>Işık Odası</h1>
        <div className="sky-title">
          <Filigree />
          Gökyüzü Atlası
          <Filigree />
        </div>
      </div>
      <div className="room-wall">
        <div className="sky-machine">
          <Armillary
            lights={works.map((w) => w.completed)}
            playing={playing && !reduced}
            reduced={reduced}
            low={quality === 'low'}
          />
          {lit >= 3 && <StagChart />}
          <button
            id="iris"
            disabled={!unlocked}
            aria-disabled={!unlocked}
            aria-label={
              unlocked
                ? bonus.art.title + ', ' + action
                : 'Gizli pencere kilitli. Gök küresini açmak için altı vitrayı tamamla.'
            }
            onPointerDown={unlocked ? () => primeArtwork(bonus.art.slug) : undefined}
            onClick={choose}
          >
            {unlocked && (
              <span className="sun-gate star-gate">
                <Miniature art={bonus.art} size="small" />
                <StarRim lit />
              </span>
            )}
          </button>
          {playing && <div className="core-burst" aria-hidden="true" />}
        </div>
        <div className="room-panes">
          {works.map(({ art, game, completed, started }, i) => (
            <button
              className="porthole"
              key={art.id}
              id={'pane-' + art.slug}
              data-lit={completed}
              data-arriving={roomArrival === art.slug}
              title={art.title}
              aria-label={art.title + (completed ? ', büyüt' : started ? ', devam et' : ', oyna')}
              onPointerDown={() => primeArtwork(art.slug)}
              onClick={() => (completed ? ui.viewArtwork(art) : ui.openArtwork(art))}
              style={{ '--tint': hues[i] } as CSSProperties}
            >
              <span className="room-glass" aria-hidden="true">
                <Miniature art={art} />
              </span>
              <StarRim progress={game.placed.length / art.pieces.length} lit={completed} />
            </button>
          ))}
        </div>
        {playing && !reduced && <Convergence />}
        <div className="marble-light" aria-hidden="true">
          {works.map(
            ({ completed, art }, i) =>
              completed && (
                <i
                  key={art.id}
                  style={
                    {
                      '--tint': hues[i],
                      left: (i % 3) * 33 + (i < 3 ? 3 : 13) + '%',
                    } as CSSProperties
                  }
                />
              ),
          )}
        </div>
      </div>
      <div className="room-footer">
        <div aria-live="polite">
          <div id="room-progress">
            <Filigree />
            <span className={unlocked ? 'sky-count' : undefined}>
              {lit} / {works.length} vitray
            </span>
            {unlocked && (bonus.completed ? 'Tamamlandı' : 'Gizli şaheser')}
            <Filigree />
          </div>
          <h2>{unlocked ? bonus.art.title : stages[lit]}</h2>
        </div>
        <button
          id="room-play"
          className="gold"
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
          aria-label={playing ? 'Gösteriyi geç' : 'Işığın açılışını tekrar izle'}
          onClick={() => {
            if (playing) skip()
            else {
              ui.replayLight()
              setPlaying(true)
            }
          }}
        >
          {playing ? 'Geç' : <Icon name="undo" />}
        </button>
      )}
    </main>
  )
}
