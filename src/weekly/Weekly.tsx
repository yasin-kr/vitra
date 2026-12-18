import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Settings } from '../components/Settings'
import { Filigree } from '../components/Gallery'
import type { GameController } from '../game/useGame'
import type { WeekRoute } from '../game/screens'
import { sections } from './cuts'
import { WeekView } from './WeekView'
import { Studio } from './Studio'
import { DayBoard } from './DayBoard'
import { draftStore, downloadRelease, importDraft } from './draft'
import { type Edition, opening, summaryOf, validMonday } from './calendar'
import {
  completed,
  type Draft,
  type DayProgress,
  loadDays,
  release,
  saveDays,
  initialDay,
} from './model'
import './weekly.css'

type Props = { ui: GameController; route: WeekRoute }
type Go = (
  tab: WeekRoute['tab'],
  extra?: Pick<WeekRoute, 'day' | 'week'>,
  replace?: boolean,
) => void
const date = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
function imageOf(e: Edition) {
  return import.meta.env.BASE_URL + 'weekly/' + e.id + '.webp'
}

function Page({ ui, route, go, children }: Props & { go: Go; children: ReactNode }) {
  const { tab, source, day, week } = route
  function back() {
    if (
      window.history.state?.vitraFrom === 'weekly' &&
      window === window.top &&
      history.length > 1
    ) {
      history.back()
      return
    }
    if (day !== undefined || week) return go(tab, {}, true)
    if (tab === 'preview') return go('studio', {}, true)
    if (
      source === 'gallery'
        ? history.state?.vitraFrom === 'gallery'
        : history.state?.vitraFrom === 'home'
    ) {
      if (window === window.top && history.length > 1) {
        history.back()
        return
      }
    }
    ui.exitWeek(source === 'gallery')
  }
  return (
    <div id="weekly">
      <header>
        <button className="round" id="week-return" aria-label="Geri dön" onClick={back}>
          <svg className="icon" viewBox="0 0 24 24">
            <path d="M14 5l-7 7 7 7" />
          </svg>
        </button>
        <div className="wk-brand">
          {tab === 'studio'
            ? 'Prova Atölyesi'
            : tab === 'preview'
              ? 'VİTRA · PROVA'
              : tab === 'archive'
                ? 'GALERİM'
                : 'VİTRA'}
        </div>
        <Settings ui={ui} />
      </header>
      {children}
    </div>
  )
}

function Empty({ ui, go }: { ui: GameController; go: Go }) {
  const { next, ready, online } = ui.calendar
  return (
    <main className="wk-empty" id="weekly-empty">
      <svg className="wk-dial" viewBox="-18 -18 1036 1036" aria-hidden="true">
        <defs>
          <radialGradient id="wk-wait">
            <stop stopColor="#426889" />
            <stop offset=".6" stopColor="#104950" />
            <stop offset="1" stopColor="#06172c" />
          </radialGradient>
        </defs>
        <circle cx="500" cy="500" r="512" strokeWidth="4" fill="url(#wk-wait)" stroke="#ad8047" />
        {sections.map(({ outline }, i) => (
          <path
            key={i}
            d={outline}
            fill={i === 6 ? '#ffe5ac16' : 'none'}
            stroke="#eac187"
            strokeWidth="5"
          />
        ))}
        <path
          d="M500 325Q516 477 646 500Q516 516 500 675Q478 516 354 500Q478 475 500 325"
          fill="#ffdf94"
        />
      </svg>
      <span className="eyebrow">HAFTANIN VİTRAYI</span>
      <h1>Yedi Gün, Bir Şaheser</h1>
      <Filigree />
      <p>
        {!ready
          ? 'Takvim kontrol ediliyor…'
          : !online
            ? 'Haftanın vitrayını görmek için internete bağlan.'
            : next
              ? date.format(opening(next.monday)) + ' Pazartesi günü ilk camlar açılıyor.'
              : 'Yeni hafta hazırlanıyor.'}
      </p>
      <small>
        Her gün bir bölümü tamamla. Kaçırdığın günleri pazar gecesine kadar oynayabilirsin.
      </small>
      <button className="gold" onClick={() => go('archive')}>
        Haftalık Şaheserler
      </button>
    </main>
  )
}

function Archive({ ui, go }: { ui: GameController; go: Go }) {
  const items = ui.calendar.weeks
    .filter((e) => summaryOf(e) === 7 && loadDays(e, false).every(completed))
    .reverse()
  return (
    <main className="wk-archive">
      <h1>Haftalık Şaheserler</h1>
      <Filigree />
      {items.length ? (
        <div className="wk-grid">
          {items.map((e) => (
            <button key={e.id} onClick={() => go('archive', { week: e.monday })}>
              <img loading="lazy" src={imageOf(e)} alt="" />
              <strong>{e.title}</strong>
              <small>{date.format(opening(e.monday))}</small>
            </button>
          ))}
        </div>
      ) : (
        <p>Bir haftanın yedi bölümünü tamamladığında vitrayın burada sergilenecek.</p>
      )}
      {!items.length && (
        <button className="gold" onClick={() => go('current', {}, true)}>
          Haftanın Vitrayı
        </button>
      )}
    </main>
  )
}

function Session({
  ui,
  route,
  go,
  edition,
  draft,
  editor,
}: Props & {
  go: Go
  edition: Edition
  draft?: Draft
  editor?: (days: DayProgress[]) => ReactNode
}) {
  const preview = !!draft
  const [days, setDays] = useState(() => loadDays(edition, preview))
  const [failed, setFailed] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const { tab, day } = route
  const archive = tab === 'archive'
  const today = preview ? 6 : archive ? -1 : ui.calendar.today
  const art = draft?.art ?? imageOf(edition)
  function open(i: number) {
    if (i > today || i < 0 || !days[i] || (!preview && completed(days[i], i))) return
    go(preview ? 'preview' : 'current', { day: i })
  }
  function change(i: number, value: DayProgress) {
    const next = days.map((d, j) => (i === j ? value : d))
    setDays(next)
    setFailed(!saveDays(edition, preview, next))
    if (completed(value, i)) ui.weekSound('finish')
  }
  function showWeek() {
    if (days.every(completed)) {
      setCelebrate(true)
      ui.weekSound('reveal')
    }
    // Pop back to the overview when this day was launched there.
    if (window === window.top && history.state?.weekOverview && history.length > 1) history.back()
    else go(preview ? 'preview' : 'current', {}, true)
  }
  const board = day !== undefined && day >= 0 && day <= today && days[day]
  return (
    <>
      {failed && (
        <div className="wk-warning" role="alert">
          İlerleme bu cihazda kaydedilemedi. Sekmeyi açık tut.
        </div>
      )}
      {tab === 'studio' && editor ? (
        editor(days)
      ) : board && day !== undefined ? (
        <>
          <DayBoard
            day={day}
            key={day}
            art={art}
            progress={board}
            onChange={(next) => change(day, next)}
            onSound={ui.weekSound}
          />
          {completed(board, day) && (
            <div className="wk-clear" role="status">
              <p>{day + 1}. gün tamamlandı</p>
              <button id="day-continue" className="gold" onClick={showWeek}>
                {days.every(completed) ? 'Şaheseri göster' : 'Haftaya dön'}
              </button>
            </div>
          )}
        </>
      ) : (
        <WeekView
          art={art}
          title={edition.title}
          monday={edition.monday}
          days={days}
          today={today}
          preview={preview}
          onOpen={open}
          onArchive={() => go('archive')}
          onStudio={() => go('studio', {}, true)}
          celebrate={celebrate}
          onReplay={() => ui.weekSound('reveal')}
          onSettled={() => setCelebrate(false)}
        />
      )}
    </>
  )
}

// Private drafts are not looked up in public mode, even when both are opened on the same device.
function useDraft() {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const generation = useRef(0)
  useEffect(() => {
    let active = true
    const token = generation.current
    const current = () => active && generation.current === token
    draftStore()
      .then((d) => {
        if (current()) setDraft(d)
      })
      .catch(() => {
        if (current())
          setError('Taslak belleği kapalı. Bu sekmede bir dosya seçerek devam edebilirsin.')
      })
      .finally(() => {
        if (current()) setBusy(false)
      })
    return () => {
      active = false
    }
  }, [])
  async function save(pending: Promise<Draft>) {
    const token = ++generation.current
    setBusy(true)
    setError('')
    try {
      const next = await pending
      if (generation.current !== token) return
      setDraft(next)
      try {
        await draftStore(next)
      } catch {
        if (generation.current !== token) return
        setError('Taslak bu sekmede açık. Yenilemeden sonra dosyayı tekrar seçmen gerekebilir.')
      }
    } catch (e) {
      if (generation.current !== token) return
      setError(e instanceof Error ? e.message : 'Taslak yüklenemedi.')
    } finally {
      if (generation.current === token) setBusy(false)
    }
  }
  return { draft, busy, error, setError, save }
}
function Private({ ui, route, go }: Props & { go: Go }) {
  const { draft, busy, error, setError, save } = useDraft()
  const { weeks } = ui.calendar
  const [fallbackTime] = useState(Date.now)
  const now = ui.calendar.now || fallbackTime
  const published = weeks.some((w) => w.monday === draft?.monday)
  function editor(days: DayProgress[]) {
    return (
      <Studio
        key={(draft?.id ?? '') + (draft?.monday ?? '')}
        draft={draft}
        days={days}
        now={now}
        error={error}
        busy={busy}
        published={published}
        onImport={(file) => void save(importDraft(file, now))}
        onPlay={() => go('preview')}
        onOpen={(day) => go('preview', { day })}
        onReschedule={(monday) => {
          if (!draft || !validMonday(monday) || opening(monday) <= now) return
          void save(Promise.resolve({ ...draft, monday }))
        }}
        onExport={() => {
          if (!draft || published || busy) return
          try {
            downloadRelease(release(draft, days, ui.calendar.now || Date.now()))
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Paket indirilemedi.')
          }
        }}
      />
    )
  }
  if (!draft) return editor(sections.map((_, i) => initialDay(i)))
  return <Session {...{ ui, route, go, draft, editor }} key={draft.id} edition={draft} />
}

function PublicSession(props: Props & { go: Go; edition: Edition }) {
  // Do not start a board with invisible pieces if the network drops after the schedule loads.
  const [status, setStatus] = useState<'loading' | 'ok' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const art = imageOf(props.edition)
  useEffect(() => {
    let active = true
    const image = new Image()
    image.src = art
    image.decode().then(
      () => {
        if (active) setStatus('ok')
      },
      () => {
        if (active) setStatus('failed')
      },
    )
    return () => {
      active = false
    }
  }, [art, attempt])
  if (status === 'ok') return <Session {...props} />
  return (
    <main className="wk-empty">
      <p role="status">
        {status === 'failed'
          ? 'Vitray yüklenemedi. İnternet bağlantını kontrol et.'
          : 'Vitray hazırlanıyor…'}
      </p>
      {status === 'failed' && (
        <button
          className="gold"
          onClick={() => {
            setStatus('loading')
            setAttempt((n) => n + 1)
          }}
        >
          Tekrar dene
        </button>
      )}
    </main>
  )
}

function Public({ ui, route, go }: Props & { go: Go }) {
  const archive = route.tab === 'archive'
  const { weeks, current } = ui.calendar
  const edition = archive
    ? weeks.find(
        (w) => w.monday === route.week && summaryOf(w) === 7 && loadDays(w, false).every(completed),
      )
    : current
  if (!edition) return archive ? <Archive ui={ui} go={go} /> : <Empty ui={ui} go={go} />
  return <PublicSession {...{ ui, route, go, edition }} key={edition.monday + edition.id} />
}

export default function Weekly({ ui, route }: Props) {
  const go: Go = (tab, extra = {}, replace = false) =>
    ui.weekNavigate({ page: 'weekly', tab, source: route.source, ...extra }, replace)
  return (
    <Page {...{ ui, route, go }}>
      {route.tab === 'studio' || route.tab === 'preview' ? (
        <Private {...{ ui, route, go }} />
      ) : (
        <Public {...{ ui, route, go }} />
      )}
    </Page>
  )
}
