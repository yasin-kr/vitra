// The editorial week is the same instant for all players (Turkey, UTC+03:00).
export const DAY = 86400000
export function opening(monday: string) {
  return Date.parse(monday + 'T00:00:00+03:00')
}
export function istanbulDate(time: number) {
  return new Date(time + 3 * 3600000).toISOString().slice(0, 10)
}
export function mondayOf(time: number) {
  const day = new Date(time + 3 * 3600000).getUTCDay()
  return istanbulDate(time - ((day + 6) % 7) * DAY)
}
export function validMonday(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^20\d\d-\d\d-\d\d$/.test(value) &&
    Number.isFinite(opening(value)) &&
    mondayOf(opening(value)) === value
  )
}
export function dayOf(monday: string, now: number) {
  const index = Math.floor((now - opening(monday)) / DAY)
  return index >= 0 && index < 7 ? index : -1
}
export type Edition = { id: string; monday: string; title: string }
export function validTitle(title: unknown): title is string {
  return (
    typeof title === 'string' &&
    title === title.trim() &&
    title.length > 0 &&
    title.length <= 56 &&
    !/[\r\n<>]/.test(title)
  )
}
export function isEdition(v: unknown): v is Edition {
  if (!v || typeof v !== 'object') return false
  const e = v as Edition
  return /^[0-9a-f]{64}$/.test(e.id) && validMonday(e.monday) && validTitle(e.title)
}
export function recordKey(edition: Edition, preview: boolean) {
  // Rescheduling the same private artwork retains the rehearsal.
  return 'vitra.weekly.v1.' + (preview ? 'preview.' : edition.monday + '.') + edition.id
}
export function summaryOf(e: Edition, preview = false): number {
  try {
    const summary = JSON.parse(localStorage.getItem(recordKey(e, preview)) || 'null')?.completed
    return Number.isInteger(summary) && summary >= 0 && summary <= 7 ? summary : 0
  } catch {
    return 0
  }
}
