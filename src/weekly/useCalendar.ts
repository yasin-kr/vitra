import { useState, useEffect } from 'react'
import { type Edition, DAY, opening, isEdition, dayOf, summaryOf, istanbulDate } from './calendar'

type Calendar = { weeks: Edition[]; now: number; online: boolean; ready: boolean }
const key = 'vitra.calendar.v1'
function validList(data: unknown): data is Edition[] {
  return (
    Array.isArray(data) &&
    data.every(isEdition) &&
    new Set(data.map((e) => e.monday)).size === data.length
  )
}
function cached(): Calendar {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null')
    if (data && Number.isFinite(data.now) && validList(data.weeks))
      return { weeks: data.weeks, now: data.now, online: false, ready: true }
  } catch {
    /* Storage can be disabled. */
  }
  return { weeks: [], now: 0, online: false, ready: false }
}

// Use the publication host's response time, not the timezone or calendar
// setting of the phone. Offline play stops at the last confirmed day.
export function useCalendar(active: boolean) {
  const [snapshot, setSnapshot] = useState(cached)
  useEffect(() => {
    if (!active) return
    let timer = 0
    let request: AbortController | undefined
    let alive = true
    async function update() {
      window.clearTimeout(timer)
      request?.abort()
      if (document.hidden) return
      const controller = new AbortController()
      request = controller
      const timeout = window.setTimeout(() => controller.abort(), 10000)
      let delay = 60000
      try {
        const res = await fetch(import.meta.env.BASE_URL + 'weekly/index.json?t=' + Date.now(), {
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!res.ok) throw Error()
        const now = Date.parse(res.headers.get('Date') || '')
        const weeks: unknown = await res.json()
        if (!Number.isFinite(now) || !validList(weeks)) throw Error()
        if (!alive || request !== controller) return
        const fresh = { weeks, now, online: true, ready: true }
        setSnapshot(fresh)
        try {
          localStorage.setItem(key, JSON.stringify({ weeks, now }))
        } catch {
          /* tab only */
        }
        delay = Math.min(15 * 60 * 1000, opening(istanbulDate(now)) + DAY - now + 1200)
      } catch {
        if (alive && request === controller)
          setSnapshot((prev) => ({ ...prev, ready: true, online: false }))
      } finally {
        window.clearTimeout(timeout)
        if (alive && request === controller && !document.hidden)
          timer = window.setTimeout(update, delay)
      }
    }
    void update()
    window.addEventListener('online', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      alive = false
      window.clearTimeout(timer)
      request?.abort()
      window.removeEventListener('online', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [active])
  const current = snapshot.weeks.find((w) => dayOf(w.monday, snapshot.now) >= 0)
  const next = snapshot.weeks
    .filter((w) => opening(w.monday) > snapshot.now)
    .sort((a, b) => a.monday.localeCompare(b.monday))[0]
  const today = current ? dayOf(current.monday, snapshot.now) : -1
  const count = current ? summaryOf(current) : 0
  const label = current
    ? count === 7
      ? 'Şaheserin hazır'
      : count === today + 1
        ? 'Bugün tamamlandı'
        : today + 1 + '. gün · ' + count + '/7 tamamlandı'
    : next
      ? 'Pazartesi başlıyor'
      : 'Yeni hafta hazırlanıyor'
  return { ...snapshot, current, today, next, label }
}
export type WeeklyCalendar = ReturnType<typeof useCalendar>
