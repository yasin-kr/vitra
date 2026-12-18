import { sections } from './cuts'
import { validMonday, validTitle, recordKey, opening, type Edition } from './calendar'

export type Draft = Edition & { version: 1; art: string }
export type DayProgress = {
  placed: number[]
  slots: (number | null)[]
  rotation: number[]
  hints: number
  guided: number | null
}
export function initialDay(day: number): DayProgress {
  return {
    placed: [],
    slots: [0, 1, 2],
    rotation: sections[day].pieces.map((_, i) => -(((day * 2 + i + Math.floor(i / 3)) % 3) + 1)),
    hints: 3,
    guided: null,
  }
}
export function completed(day: DayProgress, index: number) {
  return day.placed.length === sections[index].pieces.length
}
// Replay the tray order. A stale count alone cannot certify a day.
export function validDay(day: unknown, index: number): day is DayProgress {
  if (!day || typeof day !== 'object' || !sections[index]) return false
  const { rotation, placed, slots, guided, hints } = day as DayProgress
  const base = initialDay(index)
  if (
    !Array.isArray(placed) ||
    !Array.isArray(slots) ||
    slots.length !== 3 ||
    !Array.isArray(rotation) ||
    rotation.length !== base.rotation.length ||
    !rotation.every((turn, i) => Number.isSafeInteger(turn) && turn >= base.rotation[i]) ||
    !Number.isInteger(hints) ||
    hints < 0 ||
    hints > 3
  )
    return false
  for (const [step, id] of placed.entries()) {
    const k = base.slots.indexOf(id)
    if (!Number.isInteger(id) || k === -1 || rotation[id] % 4 !== 0) return false
    base.slots[k] = step + 3 < rotation.length ? step + 3 : null
  }
  return (
    base.slots.every((x, i) => slots[i] === x) &&
    (guided === null || (hints < 3 && slots.includes(guided)))
  )
}
export function loadDays(edition: Edition, preview: boolean): DayProgress[] {
  let saved: unknown
  try {
    saved = JSON.parse(localStorage.getItem(recordKey(edition, preview)) || 'null')?.days
  } catch {
    /* isolated per edition */
  }
  return sections.map((_, i) =>
    Array.isArray(saved) && validDay(saved[i], i) ? saved[i] : initialDay(i),
  )
}
export function saveDays(edition: Edition, preview: boolean, days: DayProgress[]) {
  try {
    localStorage.setItem(
      recordKey(edition, preview),
      JSON.stringify({ days, completed: days.filter(completed).length }),
    )
    return true
  } catch {
    return false
  }
}

export const maxBytes = 1500000
export const prefix = 'data:image/webp;base64,'
export function validateDraft(value: unknown) {
  const draft = value as Draft
  if (!draft || draft.version !== 1 || !validMonday(draft.monday) || !validTitle(draft.title))
    throw Error('Başlığı ve pazartesi tarihini içeren bir VİTRA taslağı seç.')
  if (
    typeof draft.art !== 'string' ||
    draft.art.length > prefix.length + (maxBytes * 4) / 3 ||
    !draft.art.startsWith(prefix)
  )
    throw Error('Kare WebP görseli en fazla 1,5 MB olabilir.')
  const raw = atob(draft.art.slice(prefix.length))
  if (
    !raw.startsWith('RIFF') ||
    raw.slice(8, 12) !== 'WEBP' ||
    btoa(raw) !== draft.art.slice(prefix.length)
  )
    throw Error('Görsel okunamadı.')
  return { version: 1 as const, monday: draft.monday, title: draft.title, art: draft.art }
}
export async function draftId(draft: Omit<Draft, 'id'>) {
  // Lock approval to this version of the actual art and cut pattern.
  const bytes = new TextEncoder().encode(
    JSON.stringify([
      draft.version,
      draft.title,
      draft.art,
      sections.map((s) => s.pieces.map((p) => p.d)),
    ]),
  )
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return [...hash].map((x) => x.toString(16).padStart(2, '0')).join('')
}
export function release(draft: Draft, days: DayProgress[], now: number) {
  if (!Number.isFinite(now) || opening(draft.monday) <= now)
    throw Error('Gelecek bir pazartesiyi seç.')
  if (days.length !== 7 || !days.every((d, i) => validDay(d, i) && completed(d, i)))
    throw Error('Yedi günü de tamamla.')
  return { ...draft, approved: true, review: days }
}
