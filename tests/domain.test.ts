import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  isWon,
  level,
  levelFor,
  loadGame,
  makeGame,
  pieces,
  place,
  rotate,
  saveGame,
  select,
  turnsNeeded,
  type GameState,
} from '../src/domain'
import { instructions } from '../src/game/messages'

function align(state: GameState, id: number): GameState {
  const turns = turnsNeeded(state, id)
  for (let n = 0; n < turns; n++) state = rotate(state, id)
  return state
}

function useMemoryStorage() {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  })
  return store
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Butterfly level', () => {
  it('keeps stable artwork IDs, boxes and complete decks', () => {
    expect(pieces).toHaveLength(9)
    pieces.forEach(({ id, d, box }, index) => {
      expect(id).toBe(index)
      expect(d).toMatch(/^M.*Z$/)
      expect(box[2]).toBeGreaterThan(0)
      expect(box[3]).toBeGreaterThan(0)
    })

    for (const n of [3, 9] as const) {
      const { deck, rotation } = level.modes[n]
      expect([...deck].sort()).toEqual(pieces.slice(0, n).map((p) => p.id))
      expect(rotation).toHaveLength(n)
    }
  })

  it('keeps initial tutorial and challenge angles and tray order', () => {
    const tutorial = makeGame(3)
    const challenge = makeGame(9)
    expect(tutorial.slots).toEqual([0, 1, 2])
    expect(tutorial.rotation.map((_, i) => turnsNeeded(tutorial, i))).toEqual([0, 1, 2])
    expect(challenge.slots).toEqual([0, 4, 8])
    expect(challenge.remaining).toEqual([6, 1, 3, 7, 2, 5])
    expect(challenge.rotation).toEqual([-1, -3, -2, 0, -2, -3, -1, -2, -1])
  })

  it('rejects invalid moves by identity, including moves on hidden and placed glass', () => {
    const game = makeGame(9)
    expect(place(game, 0, 0)).toBe(game)
    expect(select(game, 3)).toBe(game)
    expect(rotate(game, 3)).toBe(game)
    expect(place(game, 3, 3)).toBe(game)
    const ready = align(game, 0)
    expect(place(ready, 0, 1)).toBe(ready)
    const done = place(ready, 0, 0)
    expect(select(done, 0)).toBe(done)
    expect(rotate(done, 0)).toBe(done)
    expect(place(done, 0, 0)).toBe(done)
  })

  it('retains immutable snapshots for undo and does not rotate backwards at a full turn', () => {
    const game = makeGame(3)
    const selected = select(game, 1)
    expect(selected.rotation).toEqual(game.rotation)
    expect(selected.selected).toBe(1)
    const rotated = rotate(selected, 1)
    const placed = place(rotated, 1, 1)
    expect(game).toEqual(makeGame(3))
    expect(selected.rotation[1]).toBe(-1)
    expect(rotated.rotation[1]).toBe(0)
    expect(rotated.slots).toEqual([0, 1, 2])
    expect(placed.slots).toEqual([0, null, 2])
    expect(placed.selected).toBe(0)
    const afterOneTurn = align(rotate(rotated, 1), 1)
    expect(afterOneTurn.rotation[1]).toBe(4)
    expect(turnsNeeded(afterOneTurn, 1)).toBe(0)
  })

  it('refills exactly the vacated slot, leaving both neighbours fixed', () => {
    const game = makeGame(9)
    const next = place(align(game, 4), 4, 4)
    expect(next.slots).toEqual([0, 6, 8])
    expect(next.remaining).toEqual([1, 3, 7, 2, 5])
    expect(next.selected).toBe(6)
    expect(game.slots).toEqual([0, 4, 8])
  })
})

describe('Koi level', () => {
  it('uses its own twelve named pieces and keeps three slots while refilling', () => {
    const koi = levelFor(12)
    expect(levelFor(3)).toBe(levelFor(9))
    expect(koi.id).not.toBe(level.id)
    expect(koi.viewBox).toEqual([0, 0, 1254, 1254])
    expect(koi.pieces).toHaveLength(12)
    koi.pieces.forEach(({ id, name, d, box }, index) => {
      expect(id).toBe(index)
      expect(name.trim()).not.toBe('')
      expect(d).toMatch(/^M.*Z$/i)
      expect(box[2]).toBeGreaterThan(0)
      expect(box[3]).toBeGreaterThan(0)
    })
    const state = makeGame(12)
    expect(state.slots).toEqual([0, 1, 2])
    expect(state.remaining).toEqual([3, 4, 5, 9, 7, 11, 6, 10, 8])
    expect(state.rotation).toEqual([-1, -2, -3, -2, 0, -1, -3, -1, -2, -3, -2, -1])
    expect(place(state, 1, 1)).toBe(state)
    const ready = align(state, 1)
    expect(place(ready, 1, 0)).toBe(ready)
    expect(place(ready, 1, 1).slots).toEqual([0, 3, 2])
  })

  it('gives accurate hints even for IDs absent from the butterfly', () => {
    let state = makeGame(12)
    expect(instructions(state, false)).toContain('kıvrım')
    for (const id of [...state.slots, ...state.remaining]) {
      if (id === null) throw Error('Unexpected empty slot')
      state = select(state, id)
      const count = turnsNeeded(state, id)
      if (count) {
        const name = levelFor(12).pieces[id].name
        expect(instructions(state, true)).toContain(name)
        expect(instructions(state, true)).toContain(['', 'bir', 'iki', 'üç'][count] + ' kez')
      }
      state = align(state, id)
      expect(instructions(state, true)).toBe('Camı ışıklı yuvaya sürükle.')
      state = place(state, id, id)
      if (!isWon(state))
        expect(instructions(state, false)).toBe(state.placed.length + ' / 12 cam yerinde')
    }
    expect(instructions(state, true)).toBe('')
  })
})

describe('Local progress', () => {
  it.each([3, 9, 12] as const)('can complete and resume %i pieces in different orders', (n) => {
    useMemoryStorage()
    for (let seed = 0; seed < 12; seed++) {
      let state = makeGame(n)
      for (let step = 0; step < n; step++) {
        const ids = state.slots.filter((id): id is number => id !== null)
        const id = ids[(seed + step * 2) % ids.length]!
        expect(isWon(state)).toBe(false)
        state = place(align(state, id), id, id)
        expect(state.placed).toHaveLength(step + 1)
        saveGame(state, false)
        const restored = loadGame()
        expect(restored).toEqual({ state, audioOn: false })
        state = restored.state
      }
      expect(isWon(state)).toBe(true)
      expect(state.selected).toBeNull()
      expect(state.slots).toEqual([null, null, null])
    }
  })

  it('restores a v1 HTML save even when the selected glass is partly turned', () => {
    const store = useMemoryStorage()
    const previous = {
      n: 3,
      rotation: [0, -1, -1],
      placed: [0],
      slots: [null, 1, 2],
      selected: 2,
      remaining: [],
    }
    store.set('vitra.bahce.01.v1', JSON.stringify(previous))
    store.set('vitra.bahce.01.v1.sound', '0')
    expect(loadGame()).toEqual({ state: previous, audioOn: false })
  })

  it('remembers the active artwork, resumes both independently and shares sound', () => {
    useMemoryStorage()
    const butterfly = place(align(makeGame(9), 4), 4, 4)
    saveGame(butterfly, false)
    expect(loadGame(12)).toEqual({ state: makeGame(12), audioOn: false })
    const koi = rotate(place(align(makeGame(12), 0), 0, 0), 2)
    saveGame(koi, true)
    expect(loadGame()).toEqual({ state: koi, audioOn: true })
    expect(loadGame(3)).toEqual({ state: butterfly, audioOn: true })
    saveGame(butterfly, false)
    expect(loadGame()).toEqual({ state: butterfly, audioOn: false })
    expect(loadGame(12)).toEqual({ state: koi, audioOn: false })
  })

  it('isolates corrupted or misfiled saves from the other artwork', () => {
    const store = useMemoryStorage()
    const butterfly = rotate(makeGame(3), 2)
    saveGame(butterfly, true)
    saveGame(makeGame(12), false)
    for (const raw of ['{', JSON.stringify(butterfly)]) {
      store.set('vitra.koi.01.v1', raw)
      expect(loadGame()).toEqual({ state: makeGame(12), audioOn: false })
      expect(loadGame(3)).toEqual({ state: butterfly, audioOn: false })
    }
  })

  it('keeps mute preference but resets malformed or impossible saves', () => {
    const store = useMemoryStorage()
    const game = makeGame(9)
    store.set('vitra.bahce.01.v1.sound', '0')
    for (const raw of [
      '{',
      JSON.stringify({ ...game, slots: [0, 0, 8] }),
      JSON.stringify({ ...game, selected: 1 }),
      JSON.stringify({ ...game, rotation: [1.5] }),
      JSON.stringify({ ...makeGame(3), placed: [2], slots: [0, 1, null] }),
      JSON.stringify({ ...game, remaining: [3, 1, 6, 7, 2, 5] }),
    ]) {
      store.set('vitra.bahce.01.v1', raw)
      expect(loadGame()).toEqual({ state: makeGame(3), audioOn: false })
    }
  })

  it('plays without access to local storage', () => {
    const denied = () => {
      throw new Error('Storage unavailable')
    }
    vi.stubGlobal('localStorage', { getItem: denied, setItem: denied })
    expect(loadGame()).toEqual({ state: makeGame(3), audioOn: true })
    expect(loadGame(12)).toEqual({ state: makeGame(12), audioOn: true })
    expect(() => saveGame(makeGame(9), false)).not.toThrow()
  })
})
