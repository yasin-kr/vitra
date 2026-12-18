import { useRef } from 'react'
import type { GameController } from '../game/useGame'
import { Icon } from './Icon'
export function Header({ ui, cancel }: { ui: GameController; cancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <header>
      {!ui.atHome && (
        <button
          id="artwork"
          className="back-gallery"
          aria-label="Koleksiyona dön"
          onClick={() => {
            cancel()
            ui.goHome()
          }}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            stroke="currentColor"
            fill="none"
            strokeWidth="1.5"
          >
            <path d="m14 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Koleksiyon</span>
        </button>
      )}
      <button
        id="guide"
        className="round"
        aria-label="Nasıl oynanır?"
        onClick={() => {
          cancel()
          dialog.current?.showModal()
        }}
      >
        <Icon name="help" />
      </button>
      <div className="mark">
        <div className="wordmark">VİTRA</div>
        <div className="ornament">
          <svg
            viewBox="0 0 64 20"
            stroke="currentColor"
            strokeWidth="1.1"
            fill="none"
            aria-hidden="true"
          >
            <path d="M0 12C19 12 13 4 23 8c4 2 7 6 9 10C31 10 27 5 32 1c5 4 1 9 0 17 2-4 5-8 9-10 10-4 4 4 23 4M21 12q6 2 11 7 5-5 11-7M0 12l4-1 4 1-4 1zm56 0 4-1 4 1-4 1z" />
          </svg>
        </div>
      </div>
      <button
        id="sound"
        className="round"
        aria-pressed={ui.audioOn}
        aria-label="Ses"
        onClick={ui.toggleSound}
      >
        <Icon name={ui.audioOn ? 'on' : 'off'} />
      </button>
      <dialog
        id="how"
        className="dialog"
        ref={dialog}
        aria-labelledby="guideTitle"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          if (
            e.target === e.currentTarget &&
            (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          )
            e.currentTarget.close()
        }}
      >
        <h2 id="guideTitle">Nasıl oynanır?</h2>
        <p>
          <Icon name="drag" />
          Camı boşluğa sürükle. Seçili camı yerleştirmek için doğrudan yuvasına da dokunabilirsin.
        </p>
        <p>
          <Icon name="spin" />
          Her dokunuş camı çeyrek tur döndürür.
        </p>
        <p>
          <Icon name="hint" />
          İpucu, camın yerini ve kaç kez döndürmen gerektiğini gösterir.
        </p>
        <p>
          <Icon name="undo" />
          Son hamleni geri alabilirsin. Süre sınırı yok.
        </p>
        <button
          className="sound-check"
          id="sound-test"
          onClick={ui.testSound}
          aria-describedby={ui.supportsMediaMode ? 'sound-note' : undefined}
        >
          <Icon name="on" />
          {ui.audioOn ? 'Cam sesini dene' : 'Sesi aç ve dene'}
        </button>
        {ui.supportsMediaMode && (
          <small id="sound-note">
            Deneme, medya sesini açar. Çalan müzik durabilir. Normal moda dönmek için oyun sesini
            kapatıp aç.
          </small>
        )}
        <button className="gold" id="continue" onClick={() => dialog.current?.close()}>
          {ui.atHome ? 'Koleksiyona dön' : 'Oyuna dön'}
        </button>
        {!ui.atHome && (
          <button
            className="secondary"
            id="again"
            onClick={() => {
              dialog.current?.close()
              ui.restart(ui.game.n)
            }}
          >
            Bu turu baştan oyna
          </button>
        )}
        <small className="version">VİTRA · {__VERSION__}</small>
      </dialog>
    </header>
  )
}
