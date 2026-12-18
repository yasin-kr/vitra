import { isWon, makeGame, place, type GameState } from './game'
import { level } from './level'

// Keep the original keys for the HTML prototype on the same origin.
const key = `vitra.${level.id}.v1`
const soundKey = key + '.sound'

function equalArrays(a: unknown, b: readonly (number | null)[]): boolean {
  return Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i])
}

function restore(record: unknown): GameState | null {
  if (!record || typeof record !== 'object') return null
  const { n, rotation, selected, placed, remaining, slots } = record as Record<string, unknown>
  if (n !== 3 && n !== 9) return null
  if (!Array.isArray(rotation) || rotation.length !== n || !rotation.every(Number.isSafeInteger))
    return null
  if (!Array.isArray(placed) || placed.length > n) return null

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
  return { ...state, selected }
}

export function loadGame(): { state: GameState; audioOn: boolean } {
  let audioOn = true
  try {
    audioOn = localStorage.getItem(soundKey) !== '0'
    const raw = localStorage.getItem(key)
    const state = raw && restore(JSON.parse(raw))
    if (state) return { state, audioOn }
  } catch {
    // Private browsing and corrupted storage must not block play.
  }
  return { state: makeGame(3), audioOn }
}

export function saveGame(state: GameState, audioOn: boolean): void {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    localStorage.setItem(soundKey, audioOn ? '1' : '0')
  } catch {
    // Keep the session playable when persistent storage is unavailable.
  }
}
