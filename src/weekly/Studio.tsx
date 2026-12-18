import { useState } from 'react'
import { Icon } from '../components/Icon'
import { DAY, istanbulDate, mondayOf, opening, validMonday } from './calendar'
import { sections } from './cuts'
import type { DayProgress, Draft } from './model'
import './studio.css'

type Props = {
  draft: Draft | null
  days: readonly DayProgress[]
  now: number
  onImport: (file: File) => void
  onPlay: () => void
  onOpen: (day: number) => void
  onExport: () => void
  onReschedule: (monday: string) => void
  error: string
  busy: boolean
  published: boolean
}

const dateLabel = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
})
const weekdays = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']

function ImportFile({ empty, onImport }: Pick<Props, 'onImport'> & { empty: boolean }) {
  return (
    <label className={'studio-import ' + (empty ? 'studio-gold' : '')}>
      <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
        <path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4M12 15V3m-5 5 5-5 5 5" />
      </svg>
      {empty ? 'Taslağı içe aktar' : 'Başka taslak aç'}
      <input
        id="week-import"
        type="file"
        accept=".json,application/json,.webp,image/webp"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (file) onImport(file)
        }}
      />
    </label>
  )
}

// The empty studio shows the seven real sections, including Sunday's central rosette.
function Rosette() {
  const colors = ['#367e9b', '#826898', '#944966', '#aa5f3c', '#227977', '#2b5888', '#d99648']
  return (
    <svg className="studio-rosette" viewBox="-40 -40 1080 1080" aria-hidden="true">
      <defs>
        <radialGradient id="studio-light">
          <stop stopColor="#fff4b7" stopOpacity=".85" />
          <stop offset=".4" stopColor="#ffdf98" stopOpacity=".15" />
          <stop offset=".82" stopColor="#001937" stopOpacity=".05" />
          <stop offset="1" stopColor="#000c20" stopOpacity=".65" />
        </radialGradient>
      </defs>
      {sections.map((section, i) => (
        <g key={i} fill={colors[i]} stroke="#14182d" strokeWidth="10">
          {section.pieces.map((piece) => (
            <path key={piece.id} d={piece.d} fillOpacity={piece.id % 2 === 0 ? 1 : 0.67} />
          ))}
          <path d={section.outline} fill="none" stroke="#f5cc83" strokeWidth="7" />
        </g>
      ))}
      <circle
        cx="500"
        cy="500"
        r="495"
        fill="url(#studio-light)"
        stroke="#d39d53"
        strokeWidth="10"
      />
      <circle cx="500" cy="500" r="518" fill="none" stroke="#f3ce88" strokeWidth="4" />
      <circle
        cx="500"
        cy="500"
        r="529"
        fill="none"
        stroke="#f3ce88"
        strokeWidth="11"
        strokeDasharray="3 26"
      />
    </svg>
  )
}

function Review({
  draft,
  days,
  now,
  busy,
  published,
  onPlay,
  onOpen,
  onReschedule,
  onExport,
}: Omit<Props, 'draft' | 'error' | 'onImport'> & { draft: Draft }) {
  const [approved, setApproved] = useState(false)
  const [date, setDate] = useState(draft.monday)
  const start = opening(draft.monday)
  const earliest = mondayOf(now + 7 * DAY)
  const upcoming = start > now
  const scheduled = upcoming && !published
  const changed = date !== draft.monday
  const valid = validMonday(date) && date >= earliest
  const solved = sections.filter((s, i) => days[i]?.placed.length === s.pieces.length).length
  const done = solved === sections.length
  const ready = done && scheduled && !changed
  const started = days.some((day) => day.placed.length > 0)

  return (
    <div className="studio-review">
      <section className="studio-cover" aria-labelledby="studio-title">
        <div className="studio-medallion">
          <img src={draft.art} alt={draft.title + ' vitrayının tamamı'} />
        </div>
        <div className="studio-caption">
          <div id="studio-status" data-warning={!scheduled}>
            {published ? 'Bu hafta dolu' : upcoming ? 'Yaklaşan hafta' : 'Onay süresi doldu'}
          </div>
          <h1 id="studio-title">{draft.title}</h1>
          <time id="studio-date" dateTime={draft.monday}>
            {dateLabel.format(start)} Pazartesi
          </time>
        </div>
        <div className="studio-schedule">
          <p id="studio-deadline">
            {scheduled ? (
              <>
                <strong>Son onay ve yükleme</strong>
                <time dateTime={istanbulDate(start - DAY) + 'T23:59:00+03:00'}>
                  {dateLabel.format(start - DAY)} Pazar · 23.59 TSİ
                </time>
              </>
            ) : published ? (
              'Bu hafta için bir vitray yayımlandı. Başka bir pazartesi seç.'
            ) : (
              'Bu haftanın başlangıcı geçti. Yayın için yeni bir pazartesi seç.'
            )}
          </p>
          <details open={!scheduled}>
            <summary>Yayın tarihini değiştir</summary>
            <div className="studio-calendar">
              <input
                type="date"
                id="studio-monday"
                min={earliest}
                step="7"
                value={date}
                aria-label="Yeni yayın pazartesisi"
                disabled={busy}
                onChange={(e) => {
                  setDate(e.currentTarget.value)
                  setApproved(false)
                }}
              />
              <button
                type="button"
                id="studio-reschedule"
                disabled={busy || !changed || !valid}
                onClick={() => onReschedule(date)}
              >
                Kaydet
              </button>
            </div>
            {!valid && <p>Gelecek bir pazartesiyi seç.</p>}
          </details>
        </div>
      </section>
      <section className="studio-test" aria-labelledby="studio-test-title">
        <div className="studio-heading">
          <h2 id="studio-test-title">Deneme turu</h2>
          <span id="studio-progress" role="status">
            {solved} / {sections.length} gün
          </span>
        </div>
        <p>Tüm günler şimdiden açık. Denemeler oyuncu ilerlemeni etkilemez.</p>
        <button
          type="button"
          id="studio-play"
          className="studio-gold"
          disabled={busy}
          onClick={onPlay}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1Z" />
          </svg>
          {done ? 'Günleri tekrar incele' : started ? 'Denemeye devam et' : 'Denemeye başla'}
        </button>
        <ol className="studio-list">
          {sections.map(({ pieces, outline }, i) => {
            const count = days[i]?.placed.length ?? 0
            const complete = count === pieces.length
            return (
              <li key={i}>
                <button
                  id={'studio-day-' + i}
                  type="button"
                  data-solved={complete}
                  disabled={busy}
                  onClick={() => onOpen(i)}
                >
                  <svg viewBox="-20 -20 1040 1040" className="studio-sector" aria-hidden="true">
                    <circle
                      cx="500"
                      cy="500"
                      r="495"
                      stroke="currentColor"
                      strokeWidth="32"
                      fill="none"
                    />
                    <path d={outline} fill="currentColor" />
                  </svg>
                  <span>{weekdays[i]}</span>
                  <span>
                    {count} / {pieces.length} cam
                  </span>
                  <span className="studio-day-status">
                    {complete ? 'Çözüldü' : count ? 'Devam et' : 'Başla'}
                    {complete ? (
                      <Icon name="tick" />
                    ) : (
                      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="m9 5 7 7-7 7" />
                      </svg>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </section>
      <section className="studio-approval" aria-labelledby="studio-release">
        <div>
          <h2 id="studio-release">Yayın onayı</h2>
          <p id="studio-rule">
            {!done
              ? 'Onay için yedi günün tamamını çöz.'
              : !scheduled || changed
                ? 'Onay için geçerli yayın tarihini kaydet.'
                : 'Paketin pazartesi 00.00’da (TSİ) hazır olması için GitHub’a yüklerken testlere ve dağıtıma zaman ayır.'}
          </p>
          <label className="studio-consent">
            <input
              id="studio-approve"
              type="checkbox"
              disabled={busy || !ready}
              checked={ready && approved}
              aria-describedby="studio-rule"
              onChange={(e) => setApproved(e.target.checked)}
            />
            Bu vitrayın yayımlanmasını onaylıyorum.
          </label>
        </div>
        <div className="studio-download">
          <button
            type="button"
            id="studio-export"
            className="studio-gold"
            disabled={busy || !ready || !approved}
            onClick={onExport}
          >
            <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
              <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3M12 3v12m-5-5 5 5 5-5" />
            </svg>
            Yayın paketini indir
          </button>
          <p>
            İndirdiğin dosyayı{' '}
            <a
              href="https://github.com/yasin-kr/vitra/upload/main/weekly"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub’daki weekly klasörüne
            </a>{' '}
            yükleyip kaydet veya yayımlaması için ChatGPT’ye gönder.
          </p>
        </div>
      </section>
    </div>
  )
}

export function Studio(props: Props) {
  const { draft, busy, error, onImport } = props
  return (
    <div
      id="review-studio"
      lang="tr"
      role="region"
      aria-label="Haftalık vitray atölyesi"
      tabIndex={0}
    >
      <div className="studio-inner">
        {error && (
          <p className="studio-error" role="alert">
            {error}
          </p>
        )}
        {busy && (
          <p className="studio-wait" role="status">
            Taslak işleniyor…
          </p>
        )}
        {draft ? (
          <>
            <div className="studio-toolbar">
              <span>Haftalık vitray</span>
              <ImportFile empty={false} onImport={onImport} />
            </div>
            <Review key={draft.id + ':' + draft.monday} {...props} draft={draft} />
          </>
        ) : (
          <section className="studio-empty">
            <Rosette />
            <div className="studio-kicker">Haftalık vitray</div>
            <h1>Yeni haftayı hazırla</h1>
            <p>
              JSON taslağını veya kare bir WebP görseli aç. Yedi bölümü çöz, ardından yayın paketini
              onayla.
            </p>
            <ImportFile empty onImport={onImport} />
            <p className="studio-filename">
              WebP görseli 320–2048 piksel ve en fazla 1,5 MB olmalı. Dosyanın adı vitrayın başlığı
              olur. Örneğin <em>Ay Bahçesi.webp</em>.
            </p>
          </section>
        )}
        <p className="studio-privacy">
          Taslağın bu cihazda sana özel kalır. Başka bir dosya açtığında önceki denemelerin
          saklanır.
          {draft && ' GitHub’da yayımlandıktan sonra dosya herkese açık olur.'}
        </p>
      </div>
    </div>
  )
}
