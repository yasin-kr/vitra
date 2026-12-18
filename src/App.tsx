import { useEffect } from 'react'
import { level } from './domain'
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
  const { undo, hint, won } = ui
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
      <Definitions />
      <div id="app" className={won ? 'won' : ''}>
        <Header ui={ui} cancel={motion.cancel} />
        <main>
          <Board game={ui} motion={motion} />
          <div className="controls">
            <h1>{level.title}</h1>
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
                  <h2>{n === 3 ? 'İlk eserin hazır' : 'Dokuz cam da yerinde'}</h2>
                  <p>Işığı gezdirmek için kelebeğe dokun.</p>
                  <button id="bigger" className="gold" onClick={() => ui.restart(n === 3 ? 9 : 3)}>
                    {n === 3 ? '9 parçayla oyna' : '3 parçaya dön'}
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
