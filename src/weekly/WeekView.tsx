import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react'
import { Icon } from '../components/Icon'
import { DAY } from './calendar'
import { sections } from './cuts'
import { completed, type DayProgress } from './model'
import './week-view.css'

type WeekProps = {
  art: string
  title: string
  monday: string
  days: readonly DayProgress[]
  today: number
  preview: boolean
  onOpen: (day: number) => void
  onStudio: () => void
  celebrate: boolean
  onReplay?: () => void
  onSettled: () => void
  onArchive: () => void
}

const shortDay = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const weekday = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']
const month = new Intl.DateTimeFormat('tr', { month: 'long', timeZone: 'UTC' })
const showDuration = 4800

function calendar(monday: string) {
  // These are civil dates supplied by the scheduler, independent of the device's zone.
  const start = Date.parse(monday + 'T00:00:00Z')
  const dates = weekday.map((_, i) => new Date(start + i * DAY))
  const a = dates[0],
    b = dates[6]
  const first =
    a.getUTCDate() +
    (a.getUTCMonth() === b.getUTCMonth() ? '' : ' ' + month.format(a)) +
    (a.getUTCFullYear() === b.getUTCFullYear() ? '' : ' ' + a.getUTCFullYear())
  const range = first + '–' + b.getUTCDate() + ' ' + month.format(b) + ' ' + b.getUTCFullYear()
  return { dates, range }
}

function Lock() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3m-11 0h13q1.5 0 1.5 2v8q0 1-1.5 1h-13Q4 21 4 20v-8q0-2 1.5-2ZM12 14v3" />
    </svg>
  )
}

function Star() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1Q13 11 22 12Q13 13 12 23Q11 13 2 12Q11 11 12 1Z" fill="currentColor" />
    </svg>
  )
}

function Bezel() {
  return (
    <g fill="none" stroke="url(#week-brass)">
      <circle cx="500" cy="500" r="526" strokeWidth="6" fill="#0a1928" />
      <circle cx="500" cy="500" r="518" strokeWidth="1.8" />
      <circle cx="500" cy="500" r="509" strokeWidth="10" pathLength="720" strokeDasharray="1 4" />
      <circle cx="500" cy="500" r="498" strokeWidth="8" />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={'rotate(' + i * 30 + ' 500 500)'}>
          <path
            d="M397 -16Q475 -34 500 -48Q525 -34 603 -16Q524 -25 500 -9Q476 -25 397 -16Z"
            fill="#092237"
            strokeWidth="2.5"
          />
          <path
            d="M500 -54Q503 -33 524 -29Q503 -25 500 -4Q497 -25 476 -29Q497 -33 500 -54Z"
            fill="url(#week-brass)"
          />
          <circle cx="500" cy="-29" r="6" fill={i % 2 ? '#4dc7bf' : '#ffda7c'} strokeWidth="2" />
        </g>
      ))}
    </g>
  )
}

function Dial({
  art,
  dates,
  days,
  complete,
  today,
  active,
  playing,
  onOpen,
}: Pick<WeekProps, 'art' | 'days' | 'onOpen' | 'today'> & {
  dates: Date[]
  complete: boolean[]
  active: number
  playing: boolean
}) {
  const finished = complete.every(Boolean)
  return (
    <svg viewBox="-56 -56 1112 1112" aria-hidden="true">
      <defs>
        <linearGradient id="week-brass" x1="0" y1="0" x2=".72" y2="1">
          <stop stopColor="#d29448" />
          <stop offset=".19" stopColor="#ffecb8" />
          <stop offset=".36" stopColor="#ab743b" />
          <stop offset=".64" stopColor="#fcd998" />
          <stop offset=".87" stopColor="#ad7741" />
          <stop offset="1" stopColor="#ffe09b" />
        </linearGradient>
        <radialGradient id="week-pool">
          <stop stopColor="#4568ad" />
          <stop offset=".78" stopColor="#163553" />
          <stop offset="1" stopColor="#0f1731" />
        </radialGradient>
        <radialGradient id="week-lit">
          <stop stopColor="#fffbc9" />
          <stop offset=".52" stopColor="#ea9d43" />
          <stop offset="1" stopColor="#6e2741" />
        </radialGradient>
        <linearGradient id="week-facet" x2=".33" y2="1">
          <stop stopColor="#afeafa" stopOpacity=".21" />
          <stop offset=".54" stopColor="#1c4975" stopOpacity=".09" />
          <stop offset="1" stopColor="#030d23" stopOpacity=".75" />
        </linearGradient>
        <clipPath id="week-disc">
          <circle cx="500" cy="500" r="493" />
        </clipPath>
        {complete.some(Boolean) && (
          <image
            id="week-art"
            href={art}
            width="1000"
            height="1000"
            preserveAspectRatio="xMidYMid slice"
          />
        )}
      </defs>
      <Bezel />
      {finished && !playing ? (
        <use href="#week-art" clipPath="url(#week-disc)" />
      ) : (
        sections.map(({ outline, pieces, box }, i) => {
          const lit = i === active
          const unlocked = i <= today
          const x = box[0] + box[2] / 2
          const y = box[1] + box[3] / 2
          if (complete[i]) {
            return (
              <g key={i} className="week-image" style={{ animationDelay: i * 285 + 'ms' }}>
                <clipPath id={'week-cut-' + i}>
                  <path d={outline} />
                </clipPath>
                <use href="#week-art" clipPath={'url(#week-cut-' + i + ')'} />
                <path
                  className="week-seam"
                  d={outline}
                  fill="none"
                  stroke="url(#week-brass)"
                  strokeWidth="5"
                />
              </g>
            )
          }
          return (
            <g
              key={i}
              className="week-petal"
              data-active={lit}
              data-open={unlocked}
              onClick={unlocked ? () => onOpen(i) : undefined}
            >
              <path d={outline} fill={lit ? 'url(#week-lit)' : 'url(#week-pool)'} />
              <g stroke="#071427" strokeWidth="4">
                {pieces.map(({ d, id }) => (
                  <path
                    key={id}
                    d={d}
                    fill={unlocked && days[i].placed.includes(id) ? '#ffdc8c' : 'url(#week-facet)'}
                  />
                ))}
              </g>
              <path
                d={outline}
                stroke={lit ? '#fff4ba' : 'url(#week-brass)'}
                fill={lit ? 'none' : unlocked ? '#2edac533' : '#2c244330'}
                strokeWidth={lit ? 7 : 4}
              />
              <g transform={'translate(' + x + ' ' + y + ')'}>
                <circle
                  r="91"
                  fill={lit ? '#341f22d9' : '#06192cbb'}
                  stroke="url(#week-brass)"
                  strokeWidth="3.3"
                />
                <circle
                  r="79"
                  fill="none"
                  stroke="url(#week-brass)"
                  strokeWidth="2.5"
                  strokeDasharray="2 8"
                />
                <path d="M-104 0l13 -9 13 9-13 9ZM78 0l13 -9 13 9-13 9Z" fill="url(#week-brass)" />
                <text y="23" textAnchor="middle" fill={unlocked ? '#fff1ca' : '#c2ced9'}>
                  {dates[i].getUTCDate()}
                </text>
                {unlocked ? (
                  <path d="M0-110Q3-91 21-88Q3-85 0-66Q-3-85-21-88Q-3-91 0-110Z" fill="#ffe5a1" />
                ) : (
                  <g transform="translate(-21 66) scale(1.75)">
                    <circle cx="12" cy="12" r="17" fill="#0d1c33" />
                    <Lock />
                  </g>
                )}
              </g>
            </g>
          )
        })
      )}
      {playing && <use className="week-unified" href="#week-art" clipPath="url(#week-disc)" />}
    </svg>
  )
}

function moveLight(event: PointerEvent<HTMLDivElement>) {
  const pane = event.currentTarget
  const rect = pane.getBoundingClientRect()
  pane.style.setProperty('--x', ((event.clientX - rect.x) / rect.width) * 100 + '%')
  pane.style.setProperty('--y', ((event.clientY - rect.y) / rect.height) * 100 + '%')
}

function WeekViewer({
  art,
  title,
  range,
  close,
}: {
  art: string
  title: string
  range: string
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      id="week-viewer"
      ref={ref}
      aria-labelledby="week-name"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <button className="round" id="week-close" onClick={close} aria-label="Kapat">
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m5 5 14 14m0-14L5 19" />
        </svg>
      </button>
      <div className="week-print" onPointerDown={moveLight} onPointerMove={moveLight}>
        <img src={art} alt={title} draggable={false} />
      </div>
      <div>
        <h2 id="week-name">{title}</h2>
        <small>{range}</small>
      </div>
    </dialog>
  )
}

export function WeekView({
  art,
  title,
  monday,
  days,
  today,
  preview,
  onOpen,
  onStudio,
  celebrate,
  onReplay,
  onSettled,
  onArchive,
}: WeekProps) {
  const [replay, setReplay] = useState(false)
  const [viewing, setViewing] = useState(false)
  const { dates, range } = calendar(monday)
  const archived = today === -1
  const complete = days.map((day, i) => (archived || i <= today) && completed(day, i))
  const count = complete.filter(Boolean).length
  const finished = count === sections.length
  const playing = finished && (celebrate || replay)
  const available = days.map((_, i) => i).filter((i) => !complete[i] && i <= today)
  const active =
    !preview && available.includes(today)
      ? today
      : (available.sort((a, b) => days[b].placed.length - days[a].placed.length)[0] ?? -1)
  const placed = days[active]?.placed.length ?? 0
  const current = !preview && today === active
  const settle = () => {
    if (celebrate) onSettled()
    if (replay) setReplay(false)
  }
  const endShow = useEffectEvent(settle)
  useEffect(() => {
    if (!playing) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const timer = window.setTimeout(endShow, motion.matches || document.hidden ? 0 : showDuration)
    const stop = () => {
      if (motion.matches || document.hidden) endShow()
    }
    motion.addEventListener('change', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      window.clearTimeout(timer)
      motion.removeEventListener('change', stop)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [playing])
  const clock = <Dial {...{ art, dates, days, complete, today, active, playing, onOpen }} />
  return (
    <main
      id="week-view"
      aria-label={preview ? 'Prova' : 'Haftanın Vitrayı'}
      data-completed={count}
      data-archive={archived}
      data-preview={preview}
      data-celebrating={playing}
    >
      <div className="week-head">
        <div className="week-date">
          <Star />
          {range}
          <Star />
        </div>
        {finished || preview ? (
          <h1 id="week-title" data-long={title.length > 32}>
            {title}
          </h1>
        ) : (
          <h1>Yedi Gün, Bir Şaheser</h1>
        )}
      </div>
      {finished ? (
        <button
          id="week-clock"
          disabled={playing}
          aria-label={title + ' vitrayını büyüt'}
          onClick={() => setViewing(true)}
        >
          {clock}
          {playing && <span className="week-glint" aria-hidden="true" />}
        </button>
      ) : (
        <div id="week-clock">{clock}</div>
      )}
      <div className="week-panel">
        <div className="week-count" role="status">
          {finished ? 'Şaheser tamamlandı' : count + ' / 7 gün tamamlandı'}
        </div>
        <div className="week-days" role="group" aria-label="Haftanın bölümleri">
          {dates.map((date, i) => {
            const done = complete[i]
            const locked = i > today && !done
            const progress = days[i].placed.length
            const suffix = done
              ? 'tamamlandı'
              : locked
                ? 'kilitli'
                : progress
                  ? progress + ' parça yerinde, devam et'
                  : 'oyna'
            return (
              <button
                key={i}
                id={'week-day-' + i}
                data-complete={done}
                data-active={i === active}
                disabled={done || locked}
                aria-current={!preview && today === i ? 'date' : undefined}
                aria-label={
                  date.getUTCDate() + ' ' + month.format(date) + ' ' + weekday[i] + ', ' + suffix
                }
                onClick={() => onOpen(i)}
              >
                <span>{shortDay[i]}</span>
                <time dateTime={date.toISOString().slice(0, 10)}>{date.getUTCDate()}</time>
                {done ? (
                  <Icon name="tick" />
                ) : locked ? (
                  <Lock />
                ) : progress ? (
                  <small>
                    {progress}/{sections[i].pieces.length}
                  </small>
                ) : (
                  <Star />
                )}
              </button>
            )
          })}
        </div>
        {finished ? (
          <div className="week-actions">
            {playing ? (
              <button id="week-skip" className="secondary" onClick={settle}>
                Geç
              </button>
            ) : (
              <>
                <button id="week-zoom" className="gold" onClick={() => setViewing(true)}>
                  <Icon name="recall" />
                  İncele
                </button>
                <button
                  id="week-replay"
                  className="secondary"
                  onClick={() => {
                    onReplay?.()
                    setReplay(true)
                  }}
                >
                  <Icon name="spin" />
                  Yeniden izle
                </button>
              </>
            )}
          </div>
        ) : active >= 0 ? (
          <button id="week-play" className="gold" onClick={() => onOpen(active)}>
            {current
              ? placed
                ? 'Bugünün bölümüne dön'
                : 'Bugünün bölümünü oyna'
              : weekday[active] + (placed ? ' · Devam et' : ' · Oyna')}
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12h17m-7-7 7 7-7 7" />
            </svg>
          </button>
        ) : (
          <p>Bugünü tamamladın. Yeni bölüm yarın açılacak.</p>
        )}
        {preview ? (
          <button id="week-studio" className="secondary" onClick={onStudio}>
            <Icon name="undo" />
            Atölyeye dön
          </button>
        ) : (
          !archived && (
            <button id="week-archive" className="secondary" onClick={onArchive}>
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 5h20v15H2zM2 16l6-6 9 10m-3-4 4-4 4 4" />
                <circle cx="15" cy="9.5" r="1.6" />
              </svg>
              Haftalık Şaheserler
            </button>
          )
        )}
      </div>
      {viewing && finished && (
        <WeekViewer {...{ art, title, range }} close={() => setViewing(false)} />
      )}
    </main>
  )
}
