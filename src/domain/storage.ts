import { isWon, makeGame, place, type GameState } from './game'
import { levelFor, type Mode } from './level'

// The tutorial and its nine-piece version still share the original butterfly save.
const progressKey = (mode: Mode) => `vitra.${levelFor(mode).id}.v1`
const soundKey = progressKey(3) + '.sound'
const activeKey = 'vitra.active.v1'

function equalArrays(a: unknown, b: readonly (number | null)[]): boolean {
  return Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i])
}

function restore(record: unknown, mode: Mode): GameState | null {
  if (!record || typeof record !== 'object') return null
  const { n, rotation, selected, placed, remaining, slots } = record as Record<string, unknown>
  if (n !== 3 && n !== 9 && n !== 12) return null
  if (levelFor(n).id !== levelFor(mode).id) return null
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

export function loadGame(mode?: Mode): { state: GameState; audioOn: boolean } {
  let audioOn = true
  let target: Mode = mode ?? 3
  try {
    audioOn = localStorage.getItem(soundKey) !== '0'
    if (mode === undefined && localStorage.getItem(activeKey) === levelFor(12).id) target = 12
    const raw = localStorage.getItem(progressKey(target))
    const state = raw && restore(JSON.parse(raw), target)
    if (state) return { state, audioOn }
  } catch {
    // Private browsing and corrupted storage must not block play.
  }
  return { state: makeGame(target), audioOn }
}

export function saveGame(state: GameState, audioOn: boolean): void {
  try {
    localStorage.setItem(progressKey(state.n), JSON.stringify(state))
    localStorage.setItem(soundKey, audioOn ? '1' : '0')
    localStorage.setItem(activeKey, levelFor(state.n).id)
  } catch {
    // Keep the session playable when persistent storage is unavailable.
  }
}
