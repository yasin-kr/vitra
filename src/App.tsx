import { useEffect } from 'react'
import { useGame } from './game/useGame'
import { useMovement } from './game/useMovement'
import { Header } from './components/Header'
import { Board } from './components/Board'
import { Tray } from './components/Tray'
import { Definitions } from './components/Glass'
import { Atmosphere } from './components/Atmosphere'

export function App() {
  const ui = useGame(),
    motion = useMovement(ui)
  const { n, placed } = ui.game
  const { busy } = motion
  const { undo, hint, won, level } = ui
  const koi = n === 12
  const destination = koi ? 'Kelebek Bahçesi' : 'Ay Işığında Koi'
  const switchArtwork = () => {
    motion.cancel()
    ui.switchArtwork()
  }
  useEffect(() => {
    document.title = 'VİTRA · ' + level.title
  }, [level.title])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (busy || won || e.altKey || document.querySelector('dialog[open]')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
      } else if (!e.ctrlKey && !e.metaKey && (e.key === '?' || e.key.toLowerCase() === 'h')) hint()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, won, undo, hint])
  return (
    <>
      <Atmosphere />
      <Definitions key={level.id} mode={n} />
      <div id="app" className={won ? 'won' : ''}>
        <Header ui={ui} cancel={motion.cancel} />
        <main key={level.id} className={koi ? 'koi' : undefined}>
          <Board game={ui} motion={motion} />
          <div className="controls">
            <h1>
              {level.title}
              <button
                id="artwork"
                className="change-art"
                aria-label={destination + ' vitrayına geç'}
                title={destination + (koi ? '' : ' · 12 parça')}
                disabled={busy}
                onClick={switchArtwork}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="m9 5 7 7-7 7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </h1>
            <div
              className="progress"
              role="img"
              aria-label={n + ' camdan ' + placed.length + ' tanesi yerleşti'}
            >
              {Array.from({ length: n }, (_, i) => (
                <span
                  key={i}
                  className={
                    'gem ' + (i < placed.length ? 'filled' : i === placed.length ? 'active' : '')
                  }
                />
              ))}
            </div>
            <div className="play-area">
              {won ? (
                <div id="end" role="status">
                  <h2>
                    {koi
                      ? 'Ay ışığı suya düştü'
                      : n === 3
                        ? 'İlk eserin hazır'
                        : 'Dokuz cam da yerinde'}
                  </h2>
                  <p>Işığı gezdirmek için {koi ? 'suya' : 'kelebeğe'} dokun.</p>
                  <button
                    id="bigger"
                    className="gold"
                    onClick={n === 3 ? () => ui.restart(9) : switchArtwork}
                  >
                    {n === 3 ? '9 parçayla oyna' : destination}
                  </button>
                  <button id="replay" className="secondary" onClick={() => ui.restart(n)}>
                    Tekrar oyna
                  </button>
                </div>
              ) : (
                <Tray game={ui} motion={motion} />
              )}
            </div>
          </div>
        </main>
      </div>
    </>
  )
}
