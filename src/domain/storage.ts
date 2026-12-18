import { isWon, makeGame, place, type GameState } from './game'
import { allArtworks, pieceCount, isMasterpiece, isMode, levelFor, type Mode } from './level'

// The tutorial and its nine-piece version still share the original butterfly save.
const progressKey = (mode: Mode) => `vitra.${levelFor(mode).id}.v1`
const badgeKey = (mode: Mode) => progressKey(mode) + '.completed'
const soundKey = progressKey(3) + '.sound'
const activeKey = 'vitra.active.v1'
const recentKey = 'vitra.recent.v1'
const artworkIds = new Set(allArtworks.map(({ id }) => id))

function equalArrays(a: unknown, b: readonly (number | null)[]): boolean {
  return Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i])
}

function restore(record: unknown, mode: Mode): GameState | null {
  if (!record || typeof record !== 'object') return null
  const { n, rotation, selected, placed, remaining, slots, guided, previewed } = record as Record<
    string,
    unknown
  >
  if (!isMode(n)) return null
  if (levelFor(n).id !== levelFor(mode).id) return null
  if (
    !Array.isArray(rotation) ||
    rotation.length !== pieceCount(n) ||
    !rotation.every(Number.isSafeInteger)
  )
    return null
  if (!Array.isArray(placed) || placed.length > pieceCount(n)) return null

  // Replay through the same rules. Reject duplicate, misrotated or unreachable placements.
  let state = { ...makeGame(n), rotation }
  for (const id of placed) {
    const next = place(state, id, id)
    if (next === state) return null
    state = next
  }
  if (!equalArrays(slots, state.slots) || !equalArrays(remaining, state.remaining)) return null
  if (isWon(state)) return state
  if (typeof selected !== 'number' || !state.slots.includes(selected)) return null
  if (isMasterpiece(n) && previewed === true) state.previewed = true
  if (!isMasterpiece(n) && typeof guided === 'number' && state.slots.includes(guided))
    state.guided = guided
  return { ...state, selected }
}

function recordCompletion(state: GameState): void {
  if (state.n === 3 || !isWon(state)) return
  try {
    const key = badgeKey(state.n)
    if (localStorage.getItem(key) !== '1') localStorage.setItem(key, '1')
  } catch {
    // A read-only browser can still restore the finished puzzle.
  }
}

function readProgress(mode: Mode): GameState | null {
  const raw = localStorage.getItem(progressKey(mode))
  if (!raw) return null
  const state = restore(JSON.parse(raw), mode)
  // Older versions saved a solved board without a permanent collection badge.
  if (state) recordCompletion(state)
  return state
}

export function hasCompleted(mode: Mode): boolean {
  try {
    if (localStorage.getItem(badgeKey(mode)) === '1') return true
    const state = readProgress(mode)
    return !!state && state.n !== 3 && isWon(state)
  } catch {
    return false
  }
}

export function hasProgress(state: GameState): boolean {
  if (isWon(state)) return false
  if (state.placed.length || state.previewed || state.guided !== undefined) return true
  const initial = levelFor(state.n).modes[state.n]!.rotation
  if (state.rotation.some((turn, id) => turn !== initial[id])) return true
  // Reaching the full butterfly from the tutorial counts even before the first
  // turn. A new replay after earning the badge starts with no progress.
  return state.n === 9 && !hasCompleted(9)
}

export function recentArtworkIds(): string[] {
  try {
    const active = localStorage.getItem(activeKey)
    const legacy = active && artworkIds.has(active) ? [active] : []
    const raw = localStorage.getItem(recentKey)
    if (!raw) return legacy
    try {
      const ids: unknown = JSON.parse(raw)
      if (!Array.isArray(ids)) return legacy
      return [...new Set(ids.filter((id): id is string => artworkIds.has(id)))]
    } catch {
      return legacy
    }
  } catch {
    return []
  }
}

export function loadGame(mode?: Mode): { state: GameState; audioOn: boolean } {
  let audioOn = true
  let target: Mode = mode ?? 3
  try {
    audioOn = localStorage.getItem(soundKey) !== '0'
    if (mode === undefined) {
      const activeId = localStorage.getItem(activeKey)
      const active = allArtworks.find((art) => art.id === activeId)
      if (active && active.mode !== 9) target = active.mode
    }
    const state = readProgress(target)
    if (state) return { state, audioOn }
  } catch {
    // Private browsing and corrupted storage must not block play.
  }
  return { state: makeGame(target), audioOn }
}

export function saveSound(audioOn: boolean): void {
  try {
    localStorage.setItem(soundKey, audioOn ? '1' : '0')
  } catch {
    // Audio can still be toggled for this session.
  }
}

export function saveGame(state: GameState, audioOn: boolean): void {
  recordCompletion(state)
  saveSound(audioOn)
  try {
    const id = levelFor(state.n).id
    // Read the previous active artwork before replacing it on a legacy profile.
    const recent = recentArtworkIds().filter((other) => other !== id)
    if (hasProgress(state)) recent.unshift(id)
    localStorage.setItem(progressKey(state.n), JSON.stringify(state))
    localStorage.setItem(activeKey, id)
    // An empty list also distinguishes fresh, untouched boards from legacy saves.
    const raw = JSON.stringify(recent)
    if (localStorage.getItem(recentKey) !== raw) localStorage.setItem(recentKey, raw)
  } catch {
    // Keep the session playable when persistent storage is unavailable.
  }
}
