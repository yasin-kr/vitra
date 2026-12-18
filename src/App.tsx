import { Collections } from './components/Collections'
import { OceanRoom } from './components/OceanRoom'
import { SkyRoom } from './components/SkyRoom'
import { isMasterpiece, pieceCount } from './domain'
import { useEffect, lazy, Suspense } from 'react'
import { LightRoom } from './components/LightRoom'
import { Home } from './components/Home'
import { PersonalGallery, Viewer } from './components/PersonalGallery'
import { Gallery } from './components/Gallery'
import { useGame } from './game/useGame'
import { useMovement } from './game/useMovement'
import { Header } from './components/Header'
import { Finale } from './components/Finale'
import { Tray } from './components/Tray'
import { Definitions } from './components/Glass'
import { Atmosphere } from './components/Atmosphere'

const Weekly = lazy(() => import('./weekly/Weekly'))
export function App() {
  const ui = useGame(),
    motion = useMovement(ui)
  const { n, placed } = ui.game
  const count = pieceCount(n)
  const { busy } = motion
  const { undo, hint, won, level } = ui
  const { screen } = ui
  const playing = screen.page === 'game'
  const viewed =
    screen.page === 'viewer' ? ui.finished.find((w) => w.art.id === screen.art.id) : undefined
  const title = playing
    ? level.title
    : screen.page === 'weekly'
      ? screen.tab === 'studio'
        ? 'Prova Atölyesi'
        : screen.tab === 'archive'
          ? 'Haftalık Şaheserler'
          : 'Haftanın Vitrayı'
      : screen.page === 'room'
        ? ui.sky
          ? 'Yıldız Rasathanesi'
          : 'Işık Odası'
        : screen.page === 'home'
          ? 'Ana sayfa'
          : screen.page === 'collection'
            ? 'Koleksiyonlar · ' + ui.album.title
            : screen.page === 'collections'
              ? 'Koleksiyonlar'
              : (viewed?.art.title ?? 'Galerim')
  const { cancel } = motion
  useEffect(() => {
    document.title = 'VİTRA · ' + title
    return cancel
  }, [title, cancel])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        !playing ||
        busy ||
        won ||
        isMasterpiece(n) ||
        e.repeat ||
        e.altKey ||
        document.querySelector('dialog[open]')
      )
        return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
      } else if (!e.ctrlKey && !e.metaKey && (e.key === '?' || e.key.toLowerCase() === 'h')) hint()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [playing, busy, won, undo, hint, n])
  if (screen.page === 'weekly')
    return (
      <Suspense
        fallback={
          <p role="status" className="week-loading">
            Vitray hazırlanıyor…
          </p>
        }
      >
        <Weekly ui={ui} route={screen} />
      </Suspense>
    )
  if (screen.page === 'collections') return <Collections ui={ui} />
  if (screen.page === 'room' && ui.sky) return <SkyRoom ui={ui} quality={ui.environment.quality} />
  if (screen.page === 'room' && ui.ocean)
    return <OceanRoom ui={ui} quality={ui.environment.quality} />
  if (screen.page === 'room') return <LightRoom ui={ui} quality={ui.environment.quality} />
  if (!playing)
    return (
      <>
        <Atmosphere
          scenic={screen.page === 'home'}
          celestial={ui.sky && (screen.page === 'collection' || screen.page === 'viewer')}
          marine={ui.ocean && (screen.page === 'collection' || screen.page === 'viewer')}
        />
        <div
          id={screen.page === 'home' ? 'lobby' : 'album'}
          className={
            screen.page === 'collection' ? (ui.ocean ? 'marine' : ui.sky ? 'celestial' : '') : ''
          }
        >
          {viewed ? (
            <Viewer ui={ui} art={viewed.art} />
          ) : (
            <>
              <Header key={screen.page} ui={ui} cancel={cancel} />
              {screen.page === 'home' ? (
                <Home ui={ui} />
              ) : screen.page === 'collection' ? (
                <Gallery ui={ui} />
              ) : (
                <PersonalGallery ui={ui} />
              )}
            </>
          )}
        </div>
      </>
    )
  return (
    <>
      <Atmosphere marine={ui.ocean} celestial={ui.sky} />
      <Definitions key={level.id} mode={n} />
      <div
        id="app"
        className={(won ? 'won' : '') + (ui.ocean ? ' marine' : ui.sky ? ' celestial' : '')}
      >
        <Header ui={ui} cancel={motion.cancel} />
        <main key={level.id} className={level.slug + (isMasterpiece(n) ? ' masterpiece' : '')}>
          <Finale game={ui} motion={motion}>
            {(skip) => (
              <div className="controls">
                <h1>{level.title}</h1>
                <div
                  className={count >= 14 ? 'progress long' : 'progress'}
                  role="img"
                  aria-label={count + ' camdan ' + placed.length + ' tanesi yerleşti'}
                >
                  {Array.from({ length: count }, (_, i) => (
                    <span
                      key={i}
                      className={
                        'gem ' +
                        (i < placed.length ? 'filled' : i === placed.length ? 'active' : '')
                      }
                    />
                  ))}
                </div>
                <div className="play-area">
                  {skip ? (
                    <button
                      id="skip-finale"
                      type="button"
                      aria-label="Işık gösterisini geç"
                      className="secondary"
                      onClick={skip}
                    >
                      Geç
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      >
                        <path d="m5 5 7 7-7 7m8-14 7 7-7 7" />
                      </svg>
                    </button>
                  ) : won ? (
                    <div id="end" role="status">
                      <h2>
                        {
                          {
                            3: 'İlk üç cam yerinde',
                            8: 'Denizanası ışıldıyor',
                            11: 'Resif canlandı',
                            13: 'Kaplumbağa yüzeye çıktı',
                            15: 'Kollarına ışık doldu',
                            17: 'Mavi Balina yüzüyor',
                            19: 'Ejderin pulları parlıyor',
                            22: 'Atlantis ışığa kavuştu',
                            9: 'Dokuz cam da yerinde',
                            10: 'Kanatlara ışık doldu',
                            12: 'Ay ışığı suya düştü',
                            14: 'Ormanda gün batıyor',
                            16: 'Kuzey ışıkları parlıyor',
                            18: 'Tüyler ışıldıyor',
                            20: 'Hayat Ağacı ışıldıyor',
                            110: 'Balon bulutları aştı',
                            113: 'Hilal ışıldıyor',
                            115: 'Halkalar birleşti',
                            117: 'Yıldızlar göle düştü',
                            119: 'Gökyüzü renklendi',
                            121: 'Işık tacı tamamlandı',
                            26: 'Kozmik Geyik uyandı',
                          }[n]
                        }
                      </h2>
                      <p className={ui.collectionEarned ? 'collection-reward' : ''}>
                        {ui.collectionEarned
                          ? 'Koleksiyon tamamlandı · +2 ipucu'
                          : 'Işığı gezdirmek için vitraya dokun.'}
                      </p>
                      {n === 3 ? (
                        <button id="bigger" className="gold" onClick={() => ui.restart(9)}>
                          9 parçayla oyna
                        </button>
                      ) : (
                        <button id="room-win" className="gold" onClick={ui.goRoom}>
                          {ui.unlocked && !ui.bonus.completed
                            ? 'Gizli pencereyi aç'
                            : 'Işık Odası’na git'}
                        </button>
                      )}
                      <div className="end-options">
                        {n !== 3 && (
                          <button id="bigger" className="secondary" onClick={ui.goGallery}>
                            Galerimde gör
                          </button>
                        )}
                        <button id="replay" className="secondary" onClick={() => ui.restart(n)}>
                          Tekrar oyna
                        </button>
                      </div>
                    </div>
                  ) : (
                    <Tray game={ui} motion={motion} />
                  )}
                </div>
              </div>
            )}
          </Finale>
        </main>
      </div>
    </>
  )
}
