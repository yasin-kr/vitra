import { albumKeys, pieceCount } from '../domain'
import type { GameController } from '../game/useGame'
import { primeArtwork, primeRoom } from '../game/artwork'
import { Filigree, Miniature } from './Gallery'

export function GalleryIcon() {
  return (
    <svg
      viewBox="0 0 60 54"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
    >
      <path d="M5 10h50v36H5z" fill="#725437" />
      <path d="M9 14h42v28H9z" fill="#16505a" />
      <circle cx="36" cy="23" r="5" fill="#ffdc86" />
      <path d="m9 35 12-11 17 18H9z" fill="#23857c" />
      <path d="m27 42 16-12 8 5v7z" fill="#316877" />
      <path d="m5 10 4 4m42 28 4 4m-4-32 4-4M5 46l4-4M22 10h16L30 3Z" fill="#efb864" />
      <path d="m26 46 4 5 4-5" fill="#efb864" />
    </svg>
  )
}

function CollectionIcon() {
  return (
    <svg
      viewBox="0 0 60 54"
      aria-hidden="true"
      fill="#153d42"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
    >
      <path d="M30 7Q15 7 6 22L2 45h20M30 7q15 0 24 15l4 23H38" />
      <path d="M7 41 10 23 19 15M53 41l-3-18-9-8" fill="#2b8d88" />
      <path d="M14 49V19Q17 9 30 3q13 6 16 16v30Z" fill="#175e68" />
      <path d="M18 45V20Q20 13 30 8q10 5 12 12v25Z" />
      <path d="M18 45q1-11 12-16 11 5 12 16ZM18 21l12 8 12-8M30 8v21" fill="#2e9483" />
      <path d="M30 16q1 10 9 12-8 2-9 12-1-10-9-12 8-2 9-12Z" fill="#ffd77f" />
    </svg>
  )
}

function Rim() {
  return (
    <svg
      viewBox="0 0 400 400"
      className="pendant-rim"
      stroke="currentColor"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="200" cy="200" r="191" strokeWidth=".7" />
      <circle cx="200" cy="200" r="187" strokeWidth=".7" strokeDasharray="1 4" opacity=".74" />
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={'rotate(' + angle + ' 200 200)'}>
          <path
            d="M114 29q56-28 72-20l14-9 14 9q16-8 72 20M181 10q15 6 19 10 4-4 19-10"
            strokeWidth=".85"
          />
          <path d="M200 -3Q201 7 209 9Q201 11 200 22Q199 11 191 9Q199 7 200-3Z" fill="#ffe5a3" />
          <circle cx="168" cy="11.6" r="2" fill="#ffdb84" />
          <circle cx="232" cy="11.6" r="2" fill="#ffdb84" />
        </g>
      ))}
    </svg>
  )
}

function SunIcon() {
  return (
    <svg
      viewBox="0 0 60 54"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
    >
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          transform={'rotate(' + i * 30 + ' 30 27)'}
          fill="#e4aa54"
          d="M28 12 30 1 32 12Z"
        />
      ))}
      <circle cx="30" cy="27" r="16" fill="#67401b" />
      <circle cx="30" cy="27" r="13.5" fill="#126966" />
      <path d="M30 14Q31 25 43 27 31 28 30 40 29 28 17 27 29 25 30 14Z" fill="#ffe094" />
    </svg>
  )
}

function WeeklyRose() {
  return (
    <svg
      viewBox="-32 -32 64 64"
      className="weekly-rose"
      aria-hidden="true"
      fill="none"
      stroke="#ffdc92"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id="week-gilt" x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor="#e0983e" />
          <stop offset=".35" stopColor="#fff2bb" />
          <stop offset=".65" stopColor="#bc702c" />
          <stop offset="1" stopColor="#ffe4a3" />
        </linearGradient>
        <linearGradient id="week-petal" x1=".2" y1="0" x2=".6" y2="1">
          <stop stopColor="#9ffff0" />
          <stop offset=".38" stopColor="#13cfb7" />
          <stop offset=".76" stopColor="#047180" />
          <stop offset="1" stopColor="#073651" />
        </linearGradient>
      </defs>
      <circle r="29" fill="#05334a" stroke="url(#week-gilt)" strokeWidth="2.8" />
      <circle r="26" strokeWidth=".7" />
      {Array.from({ length: 7 }, (_, i) => (
        <g key={i} transform={`rotate(${(360 * i) / 7})`}>
          <path d="M0 -26Q14 -17 0 -5Q-14 -17 0 -26Z" fill="url(#week-petal)" strokeWidth="1.2" />
          <path d="M0 -23 -4 -16 0 -8Z" fill="#cbfff9" stroke="none" opacity=".48" />
          <path d="M8 -22 10 -19 6 -15Z" fill="#ffdd91" strokeWidth=".5" />
        </g>
      ))}
      <circle r="7.4" fill="url(#week-gilt)" />
      <path d="M0 -9Q1 -1 9 0Q1 1 0 9Q-1 1 -9 0Q-1 -1 0 -9Z" fill="#fffce1" stroke="none" />
    </svg>
  )
}

export function Home({ ui }: { ui: GameController }) {
  const { featured, finished, works } = ui
  const lit = works.filter((w) => w.completed).length
  const reveal = !featured && !ui.bonus.completed
  const { art, game, training, solved, started } =
    featured ?? (ui.bonus.completed ? ui.bonus : works[works.length - 1])
  const intro = training && !solved
  const action = !featured
    ? reveal
      ? 'Işık Odası’na git'
      : 'Galerimi aç'
    : started
      ? 'Kaldığın yerden devam et'
      : intro && !finished.length
        ? 'İlk vitrayını yap'
        : 'Vitraya başla'
  const detail = !featured
    ? reveal
      ? 'Gizli pencere seni bekliyor'
      : 'Tüm vitraylar ışıldıyor'
    : started
      ? game.placed.length + ' / ' + pieceCount(game.n) + ' parça yerinde'
      : intro
        ? '3 parçalık eğitim'
        : art.pieces.length + ' parça'
  function prime() {
    if (featured) primeArtwork(art.slug)
  }
  function play() {
    if (featured) ui.openArtwork(art)
    else if (reveal) ui.goRoom()
    else ui.goGallery()
  }
  return (
    <main id="home">
      <button
        type="button"
        tabIndex={-1}
        className="pendant"
        aria-label={art.title + ' · ' + action}
        onPointerUp={prime}
        onClick={play}
      >
        <span className="chain first" />
        <span className="chain second" />
        <span className="glass-disk" aria-hidden="true">
          <Miniature art={art} size="small" />
        </span>
        <Rim />
      </button>
      <section className="welcome" aria-labelledby="current-work">
        <div className="eyebrow">
          <Filigree />
          {ui.album.title.toLocaleUpperCase('tr')}
          <Filigree />
        </div>
        <h1 id="current-work">{featured ? art.title : <span>Koleksiyon tamamlandı</span>}</h1>
        <div className="home-detail">
          {started && (
            <span className="facets" aria-hidden="true">
              {Array.from({ length: pieceCount(game.n) }, (_, i) => (
                <i key={i} className={i < game.placed.length ? 'lit' : ''} />
              ))}
            </span>
          )}
          {detail}
        </div>
        <button type="button" className="gold" id="resume" onPointerUp={prime} onClick={play}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M6 4.5q0-2.5 2.5-1l12 7.2q2 1.3 0 2.6l-12 7.2Q6 22 6 19.5Z" />
          </svg>
          {action}
        </button>
        <button type="button" id="weekly-link" onClick={() => ui.goWeekly()}>
          <WeeklyRose />
          <span>
            Haftanın Vitrayı
            <small>{ui.weekLabel}</small>
          </span>
          <svg viewBox="0 0 36 24" aria-hidden="true" stroke="currentColor" fill="none">
            <path d="M3 12h28m-9-9q2 7 10 9-8 2-10 9" strokeWidth="1.5" />
            <path d="m1 12 4-2 4 2-4 2Z" fill="currentColor" />
          </svg>
        </button>
        <nav className="home-nav" aria-label="Vitraylarım">
          <button id="collections" onClick={ui.goCollection}>
            <CollectionIcon />
            <span>Koleksiyonlar</span>
            <small>
              {albumKeys.reduce((sum, k) => sum + ui.catalog[k].lit, 0)} /{' '}
              {albumKeys.reduce((sum, k) => sum + ui.catalog[k].works.length, 0)} eser
            </small>
          </button>
          <button
            id="room-link"
            onPointerDown={() => primeRoom(ui.ocean, ui.sky)}
            onClick={ui.goRoom}
          >
            <SunIcon />
            <span>Işık Odası</span>
            <small>
              {ui.unlocked
                ? ui.bonus.completed
                  ? 'Aydınlandı'
                  : 'Gizli vitray'
                : lit
                  ? lit + ' ışık'
                  : '6 pencere'}
            </small>
          </button>
          <button id="my-gallery" onClick={ui.goGallery}>
            <GalleryIcon />
            <span>Galerim</span>
            <small>{finished.length ? finished.length + ' vitray' : 'Henüz boş'}</small>
          </button>
        </nav>
      </section>
    </main>
  )
}
