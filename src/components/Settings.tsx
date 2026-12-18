import { useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { GameController } from '../game/useGame'
import { pulse } from '../audio/preferences'
import { useOffline } from '../game/offline'
import { Icon } from './Icon'

const mood = { morning: 'Sabah', day: 'Gündüz', evening: 'Akşam', night: 'Gece' }
const quality = { auto: 'Otomatik', low: 'Düşük', medium: 'Orta', high: 'Yüksek' }
const channels = { music: 'Müzik', ambience: 'Ortam', effects: 'Cam sesleri' }
const keys = <T extends object>(value: T) => Object.keys(value) as (keyof T)[]
function megabytes(bytes: number) {
  return (bytes / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' MB'
}

function Pack() {
  const pack = useOffline()
  const [confirm, ask] = useState(false)
  const { status, downloaded, online, totalBytes, loadedBytes } = pack
  const loading = status === 'downloading'
  const busy = status === 'checking' || loading || status === 'removing'
  const caption =
    status === 'unsupported'
      ? 'Bu tarayıcıda çevrimdışı indirme kullanılamıyor.'
      : pack.error ||
        (status === 'checking'
          ? 'Depolama alanı kontrol ediliyor…'
          : status === 'removing'
            ? 'İndirme kaldırılıyor…'
            : loading
              ? megabytes(loadedBytes) + ' / ' + megabytes(totalBytes)
              : confirm
                ? 'İndirilen dosyalar kaldırılsın mı? İlerlemen ve galerin korunur.'
                : downloaded
                  ? 'Çevrimdışı oynamaya hazır · ' + megabytes(totalBytes)
                  : !online
                    ? 'Koleksiyonu indirmek için internete bağlan.'
                    : 'Işığın İzinde · ' +
                      (totalBytes ? megabytes(totalBytes) : '6 vitray ve gizli şaheser'))
  return (
    <section className="pack" data-offline={status} aria-label="Çevrimdışı oyun">
      <div>
        <h3>Çevrimdışı oyun</h3>
        <p role="status">{caption}</p>
      </div>
      {status !== 'unsupported' &&
        (downloaded ? (
          confirm ? (
            <div className="confirm-pack">
              <button className="opt-pill" onClick={() => ask(false)}>
                Vazgeç
              </button>
              <button
                className="opt-pill"
                id="confirm-remove"
                onClick={() => {
                  ask(false)
                  void pack.remove()
                }}
              >
                Kaldır
              </button>
            </div>
          ) : (
            <button className="opt-pill" id="remove-pack" disabled={busy} onClick={() => ask(true)}>
              Kaldır
            </button>
          )
        ) : (
          <button
            className="opt-pill"
            id="download-pack"
            disabled={busy || !online}
            onClick={() => void pack.download()}
          >
            {loading ? 'İniyor…' : pack.error ? 'Tekrar dene' : 'İndir'}
          </button>
        ))}
      {loading && <progress aria-label="İndirme" max={totalBytes || 1} value={loadedBytes} />}
    </section>
  )
}

export function Settings({ ui, cancel }: { ui: GameController; cancel?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const { mix, setMix, audioOn, environment: env } = ui
  const hapticSupport = typeof navigator.vibrate === 'function'
  const audioLabel = audioOn ? 'Sesi kapat' : 'Sesi aç'
  return (
    <>
      <button
        id="settings"
        className="round"
        aria-haspopup="dialog"
        aria-label="Ses ve oyun ayarları"
        onClick={() => {
          cancel?.()
          setOpen(true)
          ref.current?.showModal()
        }}
      >
        {audioOn ? (
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h3m5 0h10M3 12h10m5 0h3M3 18h5m5 0h8" />
            <circle cx="8.5" cy="6" r="2.25" />
            <circle cx="15.5" cy="12" r="2.25" />
            <circle cx="10.5" cy="18" r="2.25" />
          </svg>
        ) : (
          <Icon name="off" />
        )}
      </button>
      {createPortal(
        <dialog
          id="settings-dialog"
          aria-labelledby="settings-title"
          ref={ref}
          onClose={() => setOpen(false)}
          onClick={(e) => {
            if (e.target !== e.currentTarget) return
            const { left, top, right, bottom } = e.currentTarget.getBoundingClientRect()
            if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
              e.currentTarget.close()
          }}
        >
          <div className="opt-top">
            <div>
              <h2 id="settings-title">Ayarlar</h2>
              <p>
                <Icon name={env.time === 'night' ? 'recall' : 'sun'} />
                {mood[env.time]} · Cihaz saatine göre
              </p>
            </div>
            <button
              id="close-settings"
              className="round"
              aria-label="Ayarları kapat"
              onClick={() => ref.current?.close()}
            >
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 6 12 12M6 18 18 6" />
              </svg>
            </button>
          </div>
          <div className="opt-body">
            <div className="opt-row">
              <h3>Ses</h3>
              <button
                id="sound"
                className="opt-pill"
                aria-pressed={audioOn}
                aria-label="Oyun sesi"
                onClick={ui.toggleSound}
              >
                <Icon name={audioOn ? 'on' : 'off'} />
                {audioLabel}
              </button>
            </div>
            {keys(channels).map((field) => (
              <label key={field} className="mix-row">
                {channels[field]}
                <input
                  id={'mix-' + field}
                  type="range"
                  aria-label={channels[field]}
                  disabled={!audioOn}
                  min={0}
                  max={100}
                  step={1}
                  value={mix[field]}
                  style={{ '--vol': mix[field] + '%' } as CSSProperties}
                  onChange={(e) => setMix({ [field]: e.currentTarget.valueAsNumber })}
                />
                <span>{mix[field]}</span>
              </label>
            ))}
            <div className="opt-row opt-try">
              <button id="try-glass" onClick={ui.testSound}>
                <Icon name="on" />
                {!audioOn || !mix.effects ? 'Cam sesini aç ve dene' : 'Cam sesini dene'}
              </button>
              {hapticSupport && (
                <button
                  className="opt-haptics"
                  aria-pressed={mix.haptics}
                  onClick={() => {
                    setMix({ haptics: !mix.haptics })
                    pulse(!mix.haptics, 12)
                  }}
                >
                  Titreşim <i />
                </button>
              )}
            </div>
            {ui.supportsMediaMode && (
              <p>
                Deneme, medya sesini açar ve çalan müziği durdurabilir. Geri dönmek için oyun sesini
                kapatıp aç.
              </p>
            )}
            <section className="opt-quality">
              <div className="opt-row">
                <h3>Görsel efektler</h3>
                {env.preference === 'auto' && <span>Şu an · {quality[env.quality]}</span>}
              </div>
              <div role="group" aria-label="Efekt kalitesi">
                {keys(quality).map((q) => (
                  <button
                    key={q}
                    id={'quality-' + q}
                    aria-pressed={q === env.preference}
                    onClick={() => env.setPreference(q)}
                  >
                    {quality[q]}
                  </button>
                ))}
              </div>
              <p>Otomatik mod, ışık ve toz efektlerini cihazının hızına göre ayarlar.</p>
            </section>
            {open && <Pack />}
          </div>
        </dialog>,
        document.body,
      )}
    </>
  )
}
