import { pieceCount, levelFor, type Mode } from './level'

export type GameState = {
  n: Mode
  placed: number[]
  rotation: number[]
  slots: (number | null)[]
  remaining: number[]
  selected: number | null
  /** Assistance belongs to this attempt and survives reloads. */
  guided?: number
  previewed?: true
}

export function makeGame(n: Mode): GameState {
  const rules = levelFor(n).modes[n]
  if (!rules) throw new Error('Missing puzzle rules for mode ' + n)
  const { deck, rotation } = rules
  return {
    n,
    placed: [],
    rotation: [...rotation],
    slots: deck.slice(0, 3),
    remaining: deck.slice(3),
    selected: deck[0] ?? null,
  }
}

export function isWon(state: GameState): boolean {
  return state.placed.length === pieceCount(state.n)
}

export function turnsNeeded(state: GameState, id: number): number {
  const turns = state.rotation[id] ?? 0
  return (4 - (turns % 4)) % 4
}

function inTray(state: GameState, id: number): boolean {
  return Number.isInteger(id) && state.slots.includes(id)
}

export function select(state: GameState, id: number): GameState {
  if (!inTray(state, id) || state.selected === id) return state
  return { ...state, selected: id }
}

export function rotate(state: GameState, id: number): GameState {
  if (!inTray(state, id)) return state

  // Preserve the direction of the transition from 270° to 360°.
  const rotation = state.rotation.map((turn, index) => (index === id ? turn + 1 : turn))
  return { ...state, rotation, selected: id }
}

export function place(state: GameState, id: number, target: number): GameState {
  if (id !== target || !inTray(state, id) || turnsNeeded(state, id) !== 0) return state

  // Refill only the slot just vacated. Neighbouring pieces must not move.
  const [next, ...remaining] = state.remaining
  const slots = state.slots.map((piece) => (piece === id ? (next ?? null) : piece))
  return {
    ...state,
    placed: [...state.placed, id],
    guided: state.guided === id ? undefined : state.guided,
    slots,
    remaining,
    selected: next ?? slots.find((piece) => piece !== null) ?? null,
  }
}
