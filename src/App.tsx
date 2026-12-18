import { useEffect } from 'react'
import { Gallery } from './components/Gallery'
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
  const { atHome, goHome } = ui
  const { cancel } = motion
  useEffect(() => {
    document.title = 'VİTRA · ' + (atHome ? 'Işığın İzinde' : level.title)
    return cancel
  }, [level.title, atHome, cancel])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (atHome || busy || won || e.altKey || document.querySelector('dialog[open]')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
      } else if (!e.ctrlKey && !e.metaKey && (e.key === '?' || e.key.toLowerCase() === 'h')) hint()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [atHome, busy, won, undo, hint])
  if (atHome)
    return (
      <>
        <Atmosphere />
        <div id="album">
          <Header key="home" ui={ui} cancel={cancel} />
          <Gallery ui={ui} />
        </div>
      </>
    )
  return (
    <>
      <Atmosphere />
      <Definitions key={level.id} mode={n} />
      <div id="app" className={won ? 'won' : ''}>
        <Header ui={ui} cancel={motion.cancel} />
        <main key={level.id} className={level.slug}>
          <Board game={ui} motion={motion} />
          <div className="controls">
            <h1>{level.title}</h1>
            <div
              className={n >= 14 ? 'progress long' : 'progress'}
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
                    {
                      {
                        3: 'İlk üç cam yerinde',
                        9: 'Dokuz cam da yerinde',
                        10: 'Kanatlara ışık doldu',
                        12: 'Ay ışığı suya düştü',
                        14: 'Ormanda gün batıyor',
                        16: 'Kuzey ışıkları parlıyor',
                        18: 'Tüyler ışıldıyor',
                      }[n]
                    }
                  </h2>
                  <p>Işığı gezdirmek için vitraya dokun.</p>
                  <button
                    id="bigger"
                    className="gold"
                    onClick={n === 3 ? () => ui.restart(9) : goHome}
                  >
                    {n === 3 ? '9 parçayla oyna' : 'Koleksiyona dön'}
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
