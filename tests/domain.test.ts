import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  allArtworks,
  bonus,
  collection,
  oceanCollection,
  skyCollection,
  pieceCount,
  isMasterpiece,
  hasCompleted,
  hasProgress,
  isWon,
  level,
  levelFor,
  loadGame,
  makeGame,
  pieces,
  place,
  recentArtworkIds,
  rotate,
  saveGame,
  saveSound,
  select,
  turnsNeeded,
  type GameState,
  type Mode,
} from '../src/domain'
import { instructions } from '../src/game/messages'

function align(state: GameState, id: number): GameState {
  const turns = turnsNeeded(state, id)
  for (let n = 0; n < turns; n++) state = rotate(state, id)
  return state
}

function solve(n: Mode) {
  let state = makeGame(n)
  for (let i = 0; i < pieceCount(n); i++) {
    const id = state.selected
    if (id === null) throw new Error('No glass left before completion')
    state = place(align(state, id), id, id)
  }
  expect(isWon(state)).toBe(true)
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
      expect(rotation).toHaveLength(pieceCount(n))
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

  it('guides visually without names or rotation counts before and after turning', () => {
    let state = makeGame(12)
    expect(instructions(state, false)).toContain('kıvrım')
    for (const id of [...state.slots, ...state.remaining]) {
      if (id === null) throw Error('Unexpected empty slot')
      state = select(state, id)
      const cue = 'Işıklı camı parlayan yuvaya yerleştir.'
      expect(instructions(state, true)).toBe(cue)
      state = align(state, id)
      expect(instructions(state, true)).toBe(cue)
      state = place(state, id, id)
      if (!isWon(state))
        expect(instructions(state, false)).toBe(state.placed.length + ' / 12 cam yerinde')
    }
    expect(instructions(state, true)).toBe('')
  })
})

describe('Artwork collection', () => {
  it('orders six distinct artworks and groups the tutorial with the butterfly', () => {
    expect(collection.map(({ mode, slug, title }) => [mode, slug, title])).toEqual([
      [9, 'kelebek', 'Kelebek Bahçesi'],
      [10, 'sinek', 'Sinek Kuşu'],
      [12, 'koi', 'Ay Işığında Koi'],
      [14, 'tilki', 'Kızıl Tilki'],
      [16, 'baykus', 'Kutup Baykuşu'],
      [18, 'tavus', 'Tavus Kuşu'],
    ])
    expect(new Set(collection.map((art) => art.id)).size).toBe(collection.length)
    expect(levelFor(3)).toBe(collection[0])
  })

  it('separates the bonus from the six windows that unlock it', () => {
    expect(bonus).toMatchObject({ id: 'hayat.01', slug: 'hayat', mode: 20, title: 'Hayat Ağacı' })
    expect(levelFor(20)).toBe(bonus)
    expect(collection).not.toContain(bonus)
    expect(allArtworks).toEqual([
      ...collection,
      bonus,
      ...oceanCollection,
      levelFor(22),
      ...skyCollection,
      levelFor(26),
    ])
    expect(new Set(allArtworks.map((art) => art.id)).size).toBe(21)
    expect(new Set(allArtworks.map((art) => art.slug)).size).toBe(21)
  })

  it.each(allArtworks)(
    'provides a complete deck and mode-appropriate guidance for $slug',
    (art) => {
      const n = art.mode
      const game = makeGame(n)
      const order = [...game.slots, ...game.remaining]
      expect(levelFor(n)).toBe(art)
      expect(art.pieces).toHaveLength(pieceCount(n))
      expect(order).toHaveLength(pieceCount(n))
      expect(game.rotation).toHaveLength(pieceCount(n))
      if (n !== 9) expect(game.slots).toEqual([0, 1, 2])
      if (n !== 9 && n !== 12) expect(art.viewBox).toEqual([0, 0, 1000, 1000])
      for (const [id, piece] of art.pieces.entries()) {
        expect(piece.id).toBe(id)
        expect(piece.name.trim()).not.toBe('')
        expect(piece.box[2]).toBeGreaterThan(0)
        expect(piece.box[3]).toBeGreaterThan(0)
        expect(order).toContain(id)
        expect([-3, -2, -1, 0]).toContain(game.rotation[id])
      }
      expect(instructions(game, true)).not.toContain(art.pieces[0].name)
      if (isMasterpiece(n)) expect(instructions(game, true)).toEqual(instructions(game, false))
      else expect(instructions(game, true)).toContain('parlayan yuvaya')
      expect(instructions(game, false).length).toBeGreaterThan(0)
      expect(instructions(place(align(game, 0), 0, 0), false)).toBe(
        '1 / ' + pieceCount(n) + ' cam yerinde',
      )
    },
  )
})

describe('Collection badges', () => {
  it('does not treat the tutorial as a completed artwork', () => {
    useMemoryStorage()
    saveGame(solve(3), true)
    expect(hasCompleted(3)).toBe(false)
    expect(hasCompleted(9)).toBe(false)
    expect(collection.some(({ mode }) => hasCompleted(mode))).toBe(false)
    saveGame(solve(9), true)
    saveGame(makeGame(3), true)
    expect(hasCompleted(9)).toBe(true)
  })

  it.each(allArtworks)(
    'keeps the $slug badge after replay without marking other works',
    ({ mode }) => {
      useMemoryStorage()
      saveGame(solve(mode), false)
      saveGame(makeGame(mode), false)
      expect(loadGame()).toEqual({ state: makeGame(mode), audioOn: false })
      expect(allArtworks.filter((art) => hasCompleted(art.mode)).map((art) => art.mode)).toEqual([
        mode,
      ])
    },
  )

  it('migrates valid old wins from either a board read or a collection read', () => {
    const store = useMemoryStorage()
    store.set('vitra.bahce.01.v1', JSON.stringify(solve(9)))
    store.set('vitra.koi.01.v1', JSON.stringify(solve(12)))
    expect(hasCompleted(9)).toBe(true)
    expect(isWon(loadGame(12).state)).toBe(true)
    store.delete('vitra.bahce.01.v1')
    store.delete('vitra.koi.01.v1')
    expect(hasCompleted(9)).toBe(true)
    expect(hasCompleted(12)).toBe(true)
  })

  it('does not migrate invalid or cross-artwork wins', () => {
    const store = useMemoryStorage()
    const badKoi = solve(12)
    badKoi.placed[0] = badKoi.placed[1]
    for (const raw of ['{', JSON.stringify(solve(9)), JSON.stringify(badKoi)]) {
      store.set('vitra.koi.01.v1', raw)
      expect(hasCompleted(12)).toBe(false)
    }
  })
})

describe('Resume order', () => {
  it('resumes the bonus separately and retains all six window badges after a replay', () => {
    useMemoryStorage()
    for (const { mode } of collection) saveGame(solve(mode), true)
    expect(hasCompleted(20)).toBe(false)
    const owl = rotate(makeGame(16), 1)
    saveGame(owl, true)
    const tree = place(align(makeGame(20), 0), 0, 0)
    saveGame(tree, true)
    expect(recentArtworkIds()).toEqual([bonus.id, levelFor(16).id])
    expect(loadGame().state).toEqual(tree)
    expect(loadGame(16).state).toEqual(owl)
    saveGame(solve(20), true)
    expect(recentArtworkIds()).toEqual([levelFor(16).id])
    expect(hasCompleted(20)).toBe(true)
    expect(collection.filter(({ mode }) => hasCompleted(mode))).toHaveLength(6)
  })

  it('distinguishes a turn or placement from selection, an untouched board and a win', () => {
    useMemoryStorage()
    const koi = makeGame(12)
    expect(hasProgress(makeGame(3))).toBe(false)
    expect(hasProgress(koi)).toBe(false)
    expect(hasProgress(select(koi, 1))).toBe(false)
    expect(hasProgress(rotate(koi, 1))).toBe(true)
    expect(hasProgress(place(makeGame(3), 0, 0))).toBe(true)
    expect(hasProgress(solve(3))).toBe(false)
    expect(hasProgress(solve(12))).toBe(false)
  })

  it('continues the full butterfly after the tutorial and recognises a later replay', () => {
    useMemoryStorage()
    saveGame(solve(3), true)
    expect(recentArtworkIds()).toEqual([])
    saveGame(makeGame(9), true)
    expect(hasProgress(loadGame(3).state)).toBe(true)
    expect(recentArtworkIds()).toEqual([level.id])
    saveGame(solve(9), true)
    saveGame(makeGame(9), true)
    expect(hasProgress(loadGame(3).state)).toBe(false)
    expect(recentArtworkIds()).toEqual([])
    saveGame(rotate(makeGame(9), 0), true)
    expect(hasProgress(loadGame(3).state)).toBe(true)
    expect(recentArtworkIds()).toEqual([level.id])
  })

  it('remembers the newest unfinished board when others are opened, solved or reset', () => {
    useMemoryStorage()
    const koi = rotate(makeGame(12), 0)
    const fox = rotate(makeGame(14), 1)
    const koiId = levelFor(12).id
    const foxId = levelFor(14).id
    saveGame(makeGame(18), true)
    expect(recentArtworkIds()).toEqual([])
    saveGame(koi, true)
    saveGame(fox, true)
    saveGame(makeGame(16), true)
    expect(loadGame().state.n).toBe(16)
    expect(recentArtworkIds()).toEqual([foxId, koiId])
    saveGame(rotate(koi, 1), true)
    expect(recentArtworkIds()).toEqual([koiId, foxId])
    saveGame(solve(12), true)
    expect(recentArtworkIds()).toEqual([foxId])
    saveGame(makeGame(12), true)
    expect(recentArtworkIds()).toEqual([foxId])
    saveGame(makeGame(14), true)
    expect(recentArtworkIds()).toEqual([])
  })

  it('preserves the last active artwork from a legacy profile on the first new save', () => {
    const store = useMemoryStorage()
    store.set('vitra.active.v1', levelFor(12).id)
    store.set('vitra.koi.01.v1', JSON.stringify(rotate(makeGame(12), 1)))
    expect(recentArtworkIds()).toEqual([levelFor(12).id])
    saveGame(makeGame(3), true)
    saveGame(rotate(makeGame(16), 2), false)
    expect(recentArtworkIds()).toEqual([levelFor(16).id, levelFor(12).id])
    expect(hasProgress(loadGame(12).state)).toBe(true)
  })

  it('filters duplicates and unknown IDs, and tolerates a damaged history', () => {
    const store = useMemoryStorage()
    store.set('vitra.active.v1', level.id)
    store.set('vitra.recent.v1', JSON.stringify(['gone', 1, null, 'koi.01', 'koi.01']))
    expect(recentArtworkIds()).toEqual(['koi.01'])
    store.set('vitra.recent.v1', '{')
    expect(recentArtworkIds()).toEqual([level.id])
    store.set('vitra.active.v1', 'gone')
    expect(recentArtworkIds()).toEqual([])
  })

  it('changes only the sound setting from outside the game', () => {
    const store = useMemoryStorage()
    saveSound(false)
    expect([...store]).toEqual([['vitra.bahce.01.v1.sound', '0']])
    saveGame(rotate(makeGame(18), 0), false)
    saveGame(makeGame(3), false)
    const before = new Map(store)
    saveSound(true)
    before.set('vitra.bahce.01.v1.sound', '1')
    expect(store).toEqual(before)
    expect(loadGame(18).audioOn).toBe(true)
  })
})

describe('Local progress', () => {
  const modes: Mode[] = [3, ...allArtworks.map((art) => art.mode)]
  it.each(modes)('can complete and resume mode %i in different orders', (n) => {
    useMemoryStorage()
    for (let seed = 0; seed < 12; seed++) {
      let state = makeGame(n)
      for (let step = 0; step < pieceCount(n); step++) {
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

  it('preserves one independent save for every artwork and a shared sound setting', () => {
    useMemoryStorage()
    const states = allArtworks.map(({ mode }) => place(align(makeGame(mode), 0), 0, 0))
    for (const state of states) saveGame(state, state.n !== 26)
    expect(loadGame().state.n).toBe(26)
    for (const state of states) {
      expect(loadGame(state.n)).toEqual({ state, audioOn: false })
      expect(hasCompleted(state.n)).toBe(false)
    }
    expect(loadGame(3).state).toEqual(states[0])
  })

  it('keeps sky modes separate from older artworks with the same glass count', () => {
    const store = useMemoryStorage()
    expect(skyCollection.map(({ mode }) => pieceCount(mode))).toEqual([10, 13, 15, 17, 19, 21])
    for (const art of skyCollection) {
      const old = [...collection, ...oceanCollection].find(
        (a) => a.pieces.length === art.pieces.length,
      )
      if (!old) continue
      expect(art.mode).not.toBe(old.mode)
      store.set('vitra.' + old.id + '.v1', JSON.stringify(solve(art.mode)))
      store.set('vitra.' + art.id + '.v1', JSON.stringify(solve(old.mode)))
      expect(hasCompleted(old.mode)).toBe(false)
      expect(hasCompleted(art.mode)).toBe(false)
      expect(loadGame(art.mode).state).toEqual(makeGame(art.mode))
    }
  })

  it('rejects out-of-range glass and cross-filed wins on the bonus board', () => {
    const store = useMemoryStorage()
    const won = solve(20)
    for (const state of [
      solve(18),
      { ...won, n: 21 },
      { ...won, placed: [...won.placed.slice(0, -1), 20] },
      { ...won, rotation: won.rotation.slice(0, -1) },
    ]) {
      store.set('vitra.hayat.01.v1', JSON.stringify(state))
      expect(hasCompleted(20)).toBe(false)
      expect(loadGame(20).state).toEqual(makeGame(20))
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
    expect(hasCompleted(18)).toBe(false)
    expect(recentArtworkIds()).toEqual([])
    expect(() => saveSound(false)).not.toThrow()
    expect(() => saveGame(makeGame(9), false)).not.toThrow()
  })
})

describe('Persistent assistance', () => {
  it('keeps the chosen pair through a change of selection, placement of another piece and reload', () => {
    useMemoryStorage()
    const active = { ...makeGame(12), guided: 0 }
    saveGame(place(align(select(active, 1), 1), 1, 1), true)
    const { state } = loadGame(12)
    expect(state.guided).toBe(0)
    expect(place(align(state, 0), 0, 0).guided).toBeUndefined()
    saveGame({ ...state, guided: 19 }, true)
    expect(loadGame(12).state.guided).toBeUndefined()
  })

  it('does not restart the free preview after resuming an empty board', () => {
    useMemoryStorage()
    saveGame({ ...makeGame(20), previewed: true, guided: 0 }, true)
    const { state } = loadGame(20)
    expect(state.previewed).toBe(true)
    expect(state.guided).toBeUndefined()
    expect(hasProgress(state)).toBe(true)
    expect(recentArtworkIds()).toContain(bonus.id)
  })
})
