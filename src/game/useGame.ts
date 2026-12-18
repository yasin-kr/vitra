import { useEffect, useRef, useState, useReducer, useCallback } from 'react'
import { GlassAudio } from '../audio/GlassAudio'
import {
  allArtworks,
  bonus as secret,
  collection,
  hasCompleted,
  hasProgress,
  recentArtworkIds,
  saveSound,
  levelFor,
  isWon,
  loadGame,
  makeGame,
  place,
  rotate,
  saveGame,
  select,
  turnsNeeded,
  type Mode,
  type LevelSpec,
  type GameState,
} from '../domain'
import { instructions } from './messages'
import {
  accessibleScreen,
  readScreen,
  writeScreen,
  returnThroughHistory,
  type Menu,
  type Screen,
} from './screens'

type Session = {
  game: GameState
  completed: boolean
  history: GameState[]
  lit: boolean
  last: number | null
  notice: string
}
type Action =
  | { type: 'select' | 'turn' | 'seat'; id: number }
  | { type: 'message'; text: string }
  | { type: 'undo' | 'hint' | 'clear' }
  | { type: 'restart'; mode: Mode }
  | { type: 'resume'; session: Session }

function init(game: GameState, completed = false): Session {
  return { game, completed, history: [], lit: false, last: null, notice: '' }
}
function update(s: Session, a: Action): Session {
  const { game, history } = s
  switch (a.type) {
    case 'select':
      return { ...s, game: select(game, a.id), lit: s.lit && game.selected === a.id, notice: '' }
    case 'turn':
    case 'seat': {
      const seat = a.type === 'seat'
      const next = seat ? place(game, a.id, a.id) : rotate(game, a.id)
      if (next === game) return s
      return {
        game: next,
        completed: s.completed || (next.n !== 3 && isWon(next)),
        lit: !seat && s.lit && game.selected === a.id,
        last: seat ? a.id : null,
        history: [...history.slice(-79), game],
        notice:
          !seat && !turnsNeeded(next, a.id) && game.n === 3
            ? 'Yönü doğru. Şimdi yerine sürükle.'
            : '',
      }
    }
    case 'hint':
      return { ...s, lit: true, notice: '' }
    case 'message':
      return { ...s, notice: a.text }
    case 'clear':
      return { ...s, notice: '' }
    case 'undo':
      return history.length
        ? { ...init(history[history.length - 1], s.completed), history: history.slice(0, -1) }
        : s
    case 'resume':
      return a.session
    case 'restart':
      return init(makeGame(a.mode), s.completed)
  }
}
function readAlbum() {
  return new Map(
    allArtworks.map(({ id, mode }) => {
      const { state } = loadGame(mode === 9 ? 3 : mode)
      return [id, init(state, hasCompleted(mode))] as const
    }),
  )
}

function playable(session: Session) {
  // Completing the introductory three pieces unlocks the full butterfly on its next visit.
  return session.game.n === 3 && isWon(session.game)
    ? init(makeGame(9), session.completed)
    : session
}

export function useGame() {
  const [saved] = useState(() => loadGame())
  const [album, setAlbum] = useState(readAlbum)
  const [screen, setScreen] = useState(() =>
    accessibleScreen(
      readScreen(),
      collection.every(({ id }) => album.get(id)!.completed),
    ),
  )
  const [roomArrival, setRoomArrival] = useState<string>()
  useEffect(() => {
    // A locked bonus URL opens the room instead, including on reload and browser back.
    if (
      screen.page === 'room' &&
      new URLSearchParams(window.location.search).get('sayfa') !== 'isik-odasi'
    )
      writeScreen(screen, screen, true)
  }, [screen])
  const [recent, setRecent] = useState(recentArtworkIds)
  const playing = screen.page === 'game'
  const [s, dispatch] = useReducer(update, null, () => {
    const requested = screen.page === 'game' ? screen.art : undefined
    const previous = album.get((requested ?? levelFor(saved.state.n)).id)!
    return requested ? playable(previous) : previous
  })
  const [audioOn, setSound] = useState(saved.audioOn)
  const [sound] = useState(() => new GlassAudio())
  // Keep the special room cue out of the initial audio downloads.
  const chime = useRef<HTMLAudioElement | null>(null)
  useEffect(() => {
    const stop = () => chime.current?.pause()
    if (!audioOn || screen.page !== 'room') stop()
    const hide = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [screen.page, audioOn])
  useEffect(() => () => chime.current?.pause(), [])
  function replayLight() {
    if (!audioOn || document.hidden) return
    const audio = (chime.current ??= new Audio(import.meta.env.BASE_URL + 'assets/uyanis.mp3'))
    audio.currentTime = 0
    void audio.play().catch(() => {})
  }
  const { game, history, lit, notice, last } = s
  useEffect(() => {
    if (playing) saveGame(game, audioOn)
    else saveSound(audioOn)
  }, [game, audioOn, playing])
  useEffect(() => {
    sound.setEnabled(audioOn)
  }, [audioOn, sound])
  useEffect(() => () => sound.dispose(), [sound])
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => dispatch({ type: 'clear' }), 2400)
    return () => clearTimeout(id)
  }, [notice])
  const undo = useCallback(() => {
    if (history.length && !isWon(game)) {
      sound.unlock()
      sound.play('undo')
      dispatch({ type: 'undo' })
    }
  }, [history, game, sound])
  function hint() {
    if (isWon(game)) return
    sound.unlock()
    sound.play('hint', game.selected ?? 0)
    dispatch({ type: 'hint' })
  }
  function toggleSound() {
    sound.setEnabled(!audioOn)
    if (!audioOn) {
      sound.unlock()
      sound.play('hint')
    }
    setSound(!audioOn)
  }
  function testSound() {
    if (!audioOn) {
      sound.setEnabled(true)
      setSound(true)
    }
    sound.testSound()
  }
  const level = levelFor(game.n)
  function work(art: LevelSpec) {
    const { game, completed } = playing && level.id === art.id ? s : album.get(art.id)!
    return {
      art,
      game,
      completed,
      started: hasProgress(game),
      training: game.n === 3,
      solved: isWon(game),
    }
  }
  const works = collection.map(work)
  const unlocked = works.every((w) => w.completed)
  const bonus = work(secret)
  const available = unlocked ? [...works, bonus] : works
  const finished = available.filter((item) => item.completed)
  const resumed =
    recent.map((id) => available.find((w) => w.art.id === id && w.started)).find(Boolean) ??
    available.find((w) => w.started)
  const featured = resumed ?? works.find((item) => !item.completed)
  const navigate = useCallback(
    (request: Screen) => {
      const target = accessibleScreen(request, unlocked)
      const current = levelFor(s.game.n)
      const arriving =
        target.page === 'room' &&
        playing &&
        isWon(s.game) &&
        s.game.n !== 3 &&
        !album.get(current.id)!.completed
      setRoomArrival(arriving ? current.slug : undefined)
      if (playing) {
        setAlbum((old) =>
          new Map(old).set(current.id, { ...s, notice: '', last: null, lit: false }),
        )
        if (hasProgress(s.game))
          setRecent((ids) => [current.id, ...ids.filter((id) => id !== current.id)])
      }
      if (target.page === 'game' && (!playing || current.id !== target.art.id)) {
        dispatch({ type: 'resume', session: playable(album.get(target.art.id)!) })
      }
      setScreen(target)
      window.scrollTo(0, 0)
    },
    [s, album, playing, unlocked],
  )
  useEffect(() => {
    const back = () => navigate(readScreen())
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [navigate])
  function visit(target: Screen, replace = false) {
    writeScreen(target, screen, replace)
    navigate(target)
  }
  function openArtwork(art: LevelSpec) {
    const source: Menu =
      screen.page === 'viewer' || screen.page === 'game' ? screen.source : screen.page
    visit({ page: 'game', art, source })
  }
  function viewArtwork(art: LevelSpec) {
    const source =
      screen.page === 'viewer' ? screen.source : screen.page === 'room' ? 'room' : 'gallery'
    visit({ page: 'viewer', art, source }, screen.page === 'viewer')
  }
  const parent: Menu =
    screen.page === 'game' || (screen.page === 'viewer' && album.get(screen.art.id)?.completed)
      ? screen.source
      : screen.page === 'room'
        ? (screen.source ?? 'home')
        : 'home'
  function goBack() {
    if (!returnThroughHistory(parent)) visit({ page: parent }, true)
  }
  function goRoom() {
    if (screen.page === 'room') return
    if (
      unlocked &&
      ((!bonus.started && !bonus.completed) || (playing && level.mode === 20 && isWon(game)))
    )
      replayLight()
    else if (playing && game.n !== 3 && isWon(game)) sound.play('finish')
    const source = screen.page === 'game' || screen.page === 'viewer' ? screen.source : screen.page
    if (source === 'room') return goBack()
    // On a win, replace the puzzle so Back leads to its originating menu.
    visit({ page: 'room', source }, screen.page === 'game' || screen.page === 'viewer')
  }

  function turn(id: number) {
    sound.unlock()
    sound.play('turn', id)
    dispatch({ type: 'turn', id })
  }
  function seat(id: number) {
    sound.play('place', id)
    if (game.placed.length + 1 === game.n) sound.play('finish', id)
    dispatch({ type: 'seat', id })
  }
  function missed(id: number, target: number | null) {
    sound.play('return', id)
    dispatch({
      type: 'message',
      text:
        id === target
          ? 'Yuva doğru. Camı döndürmen gerekiyor.'
          : target === null
            ? 'Camı boşluğun üzerine bırak.'
            : 'Bu cam başka bir yuvaya ait.',
    })
  }
  return {
    game,
    won: isWon(game),
    last,
    history,
    notice: notice || instructions(game, lit),
    level,
    screen,
    parent,
    goBack,
    works,
    bonus,
    unlocked,
    roomArrival,
    goRoom,
    replayLight,
    finished,
    featured,
    goHome: () => visit({ page: 'home' }),
    goCollection: () => visit({ page: 'collection' }),
    goGallery: () => visit({ page: 'gallery' }),
    viewArtwork,
    openArtwork,
    supportsMediaMode: sound.supportsMediaMode,
    testSound,
    toggleSound,
    audioOn,
    hint,
    undo,
    seat,
    turn,
    missed,
    lit: lit || (!game.placed.length && game.n === 3 && game.selected === 0) ? game.selected : null,
    unlock: () => sound.unlock(),
    choose: (id: number) => dispatch({ type: 'select', id }),
    restart: (mode: Mode) => dispatch({ type: 'restart', mode }),
  }
}
export type GameController = ReturnType<typeof useGame>
