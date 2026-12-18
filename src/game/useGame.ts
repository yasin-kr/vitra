import { useEffect, useLayoutEffect, useState, useReducer, useCallback } from 'react'
import { useCalendar } from '../weekly/useCalendar'
import type { WeekRoute } from './screens'
import { useEnvironment } from './environment'
import { useNextArtwork, useRoomPreview } from './artwork'
import { beginTransition, settleTransition } from './transitions'
import { pulse, readMix, storeMix, type MixControls } from '../audio/preferences'
import { GlassAudio } from '../audio/GlassAudio'
import {
  allArtworks,
  albums,
  albumKeys,
  pieceCount,
  albumFor,
  isMasterpiece,
  type Album,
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
import { useAssistance, type AssistanceAction, type Stage } from './useAssistance'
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
  firstWin?: boolean
  history: GameState[]
  stage: Stage
  last: number | null
  notice: string
}
type Action =
  | { type: 'select' | 'turn' | 'seat'; id: number }
  | { type: 'message'; text: string }
  | AssistanceAction
  | { type: 'undo' | 'clear' }
  | { type: 'restart'; mode: Mode }
  | { type: 'resume'; session: Session }

function init(game: GameState, completed = false): Session {
  const stage = isMasterpiece(game.n) && !isWon(game) && !hasProgress(game) ? 'loading' : 'play'
  return { game, completed, history: [], stage, last: null, notice: '' }
}
function update(s: Session, a: Action): Session {
  const { game, history } = s
  switch (a.type) {
    case 'select':
      return { ...s, game: select(game, a.id), notice: '' }
    case 'turn':
    case 'seat': {
      const seat = a.type === 'seat'
      const next = seat ? place(game, a.id, a.id) : rotate(game, a.id)
      if (next === game) return s
      return {
        game: next,
        completed: s.completed || (next.n !== 3 && isWon(next)),
        firstWin: !s.completed && next.n !== 3 && isWon(next),
        stage: 'play',
        last: seat ? a.id : null,
        history: isMasterpiece(game.n) ? [] : [...history.slice(-79), game],
        notice:
          !seat && !turnsNeeded(next, a.id) && game.n === 3
            ? 'Yönü doğru. Şimdi yerine sürükle.'
            : '',
      }
    }
    case 'stage':
      if (!isMasterpiece(game.n) || isWon(game)) return s
      return {
        ...s,
        stage: a.stage,
        notice: '',
        game: game.previewed ? game : { ...game, previewed: true },
      }
    case 'hint':
      if (isMasterpiece(game.n) || game.selected === null) return s
      return { ...s, game: { ...game, guided: game.selected }, notice: '' }
    case 'message':
      return { ...s, notice: a.text }
    case 'clear':
      return { ...s, notice: '' }
    case 'undo': {
      const previous = history.at(-1)
      if (!previous || isMasterpiece(game.n)) return s
      // Undo only the move. Do not spend a second credit or silently switch the highlighted pair.
      const guided =
        game.guided !== undefined && previous.slots.includes(game.guided)
          ? game.guided
          : previous.guided
      return { ...init({ ...previous, guided }, s.completed), history: history.slice(0, -1) }
    }
    case 'resume':
      return a.session
    case 'restart': {
      const fresh = makeGame(a.mode)
      // Resetting a work in progress must not bypass the limited recall action.
      if (isMasterpiece(a.mode) && !isWon(game) && hasProgress(game)) fresh.previewed = true
      return init(fresh, s.completed)
    }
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
    accessibleScreen(readScreen(), (id) => album.get(id)!.completed),
  )
  const calendar = useCalendar(['weekly', 'gallery', 'home'].includes(screen.page))
  const [skyReveal, setSkyReveal] = useState(false)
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
  const { game, history, stage, notice, last } = s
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

  function describe(key: Album) {
    const spec = albums[key]
    const works = spec.works.map(work)
    const bonus = work(spec.bonus)
    const unlocked = works.every((w) => w.completed)
    const available = unlocked ? [...works, bonus] : works
    return {
      ...spec,
      key,
      works,
      bonus,
      unlocked,
      available,
      lit: works.filter((w) => w.completed).length,
    }
  }
  const catalog = { garden: describe('garden'), ocean: describe('ocean'), sky: describe('sky') }
  const available = albumKeys.flatMap((k) => catalog[k].available)
  const finished = available.filter((w) => w.completed)
  function resume(list: typeof available) {
    return (
      recent.map((id) => list.find((w) => w.art.id === id && w.started)).find(Boolean) ??
      list.find((w) => w.started)
    )
  }
  const continuing = resume(available)
  const lastAlbum = albumFor(level)
  const suggested = continuing
    ? albumFor(continuing.art)
    : catalog[lastAlbum].bonus.completed
      ? (albumKeys.find((k) => !catalog[k].bonus.completed) ?? lastAlbum)
      : lastAlbum
  const key = 'art' in screen ? albumFor(screen.art) : (screen.album ?? suggested)
  const active = catalog[key]
  const ocean = key === 'ocean'
  const sky = key === 'sky'
  const { works, bonus, unlocked } = active
  const featured = resume(active.available) ?? works.find((w) => !w.completed)
  const assistance = useAssistance(
    game,
    stage,
    playing,
    catalog.garden.unlocked,
    catalog.ocean.unlocked,
    catalog.sky.unlocked,
    sound,
    dispatch,
  )
  const environment = useEnvironment()
  const [mix, adjustMix] = useState(readMix)
  const { time } = environment
  const progress = playing ? game.placed.length / pieceCount(game.n) : 0
  const masterpiece = playing && isMasterpiece(game.n)
  useNextArtwork(
    playing && game.n !== 3 && !masterpiece && progress >= 0.75
      ? (works.find((w) => w.art.id !== level.id && !w.completed)?.art.slug ??
          (unlocked && !bonus.completed ? bonus.art.slug : undefined))
      : undefined,
  )
  useRoomPreview(playing && game.n !== 3 && isWon(game), ocean, sky)
  const page = screen.page === 'weekly' ? 'gallery' : screen.page
  const themed = page === 'room' || page === 'game' || page === 'viewer' || page === 'collection'
  const oceanMix = ocean && themed
  const skyMix = sky && themed
  const skyLit = catalog.sky.lit
  function setMix(change: Partial<MixControls>) {
    adjustMix((old) => ({ ...old, ...change }))
  }
  useLayoutEffect(() => settleTransition(), [screen])
  useEffect(() => {
    if (playing) saveGame(game, audioOn)
    else saveSound(audioOn)
  }, [game, audioOn, playing])
  useEffect(() => {
    sound.setEnabled(audioOn, playing && mix.effects > 0)
  }, [audioOn, playing, mix.effects, sound])
  useEffect(() => storeMix(mix), [mix])
  useEffect(() => {
    sound.setMix(
      {
        page,
        time,
        progress,
        masterpiece,
        ocean: oceanMix,
        sky: skyMix,
        skyLit,
        music: mix.music / 100,
        ambience: mix.ambience / 100,
      },
      mix.effects / 100,
    )
  }, [sound, page, time, progress, masterpiece, oceanMix, skyMix, skyLit, mix])
  useEffect(() => {
    const activate = (event: Event) => {
      if (!(event.target instanceof Element && event.target.closest('#sound'))) sound.unlock()
    }
    const gestures = ['pointerdown', 'pointerup', 'keydown', 'click']
    for (const name of gestures) window.addEventListener(name, activate, true)
    return () => {
      for (const name of gestures) window.removeEventListener(name, activate, true)
      sound.dispose()
    }
  }, [sound])
  function replayLight() {
    sound.reveal(ocean, sky, environment.reduced)
  }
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
    if (mix.effects === 0) {
      setMix({ effects: 75 })
      sound.setMix(
        {
          page,
          time,
          progress,
          masterpiece,
          ocean: oceanMix,
          sky: skyMix,
          skyLit,
          music: mix.music / 100,
          ambience: mix.ambience / 100,
        },
        0.75,
      )
    }
    sound.testSound()
  }
  const navigate = useCallback(
    (request: Screen) => {
      const current = levelFor(s.game.n)
      const target = accessibleScreen(request, (id) =>
        playing && current.id === id ? s.completed : album.get(id)!.completed,
      )
      const arriving =
        target.page === 'room' &&
        playing &&
        isWon(s.game) &&
        s.game.n !== 3 &&
        !album.get(current.id)!.completed
      // Back from the sixth window can arrive via popstate. Use the just-won
      // session for this decision, before flushing it into the album map.
      const showSky =
        target.page === 'room' &&
        target.album === 'sky' &&
        !album.get(albums.sky.bonus.id)!.completed &&
        !hasProgress(album.get(albums.sky.bonus.id)!.game) &&
        (!playing || (arriving && !isMasterpiece(current.mode))) &&
        screen.page !== 'viewer' &&
        albums.sky.works.every((art) =>
          playing && current.id === art.id ? s.completed : album.get(art.id)!.completed,
        )
      if (screen.page === 'room' && screen.album === 'sky') sound.stopReveal()
      setSkyReveal(showSky && !environment.reduced)
      if (showSky) sound.reveal(false, true, environment.reduced)
      beginTransition(screen, target, current.slug)
      setRoomArrival(arriving ? current.slug : undefined)
      if (playing) {
        const leaving =
          s.stage !== 'loading' && s.stage !== 'play'
            ? { ...s, stage: 'play' as const, game: { ...s.game, previewed: true as const } }
            : s
        setAlbum((old) => new Map(old).set(current.id, { ...leaving, notice: '', last: null }))
        if (leaving !== s) saveGame(leaving.game, audioOn)
        if (hasProgress(leaving.game))
          setRecent((ids) => [current.id, ...ids.filter((id) => id !== current.id)])
      }
      if (target.page === 'game' && (!playing || current.id !== target.art.id)) {
        dispatch({ type: 'resume', session: playable(album.get(target.art.id)!) })
      }
      setScreen(target)
      window.scrollTo(0, 0)
    },
    [s, album, playing, audioOn, screen, environment.reduced, sound],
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
    if (isMasterpiece(art.mode) && audioOn) sound.unlock()
    const source: Menu =
      screen.page === 'weekly'
        ? 'home'
        : screen.page === 'viewer' || screen.page === 'game'
          ? screen.source
          : screen.page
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
        : screen.page === 'collection'
          ? 'collections'
          : 'home'
  function goBack() {
    if (!returnThroughHistory(parent))
      visit(
        parent === 'room' || parent === 'collection'
          ? { page: parent, album: key }
          : { page: parent },
        true,
      )
  }
  function catalogRoom(album: Album) {
    const target = catalog[album]
    if (album !== 'sky' && target.unlocked && !target.bonus.started && !target.bonus.completed)
      sound.reveal(album === 'ocean')
    visit({ page: 'room', album, source: 'collections' })
  }
  function goRoom() {
    if (screen.page === 'room' || screen.page === 'weekly') return
    if (
      !sky &&
      unlocked &&
      ((!bonus.started && !bonus.completed) ||
        (playing && isMasterpiece(level.mode) && isWon(game)))
    )
      replayLight()
    else if (playing && game.n !== 3 && isWon(game) && !(sky && unlocked)) sound.play('finish')
    const source = screen.page === 'game' || screen.page === 'viewer' ? screen.source : screen.page
    if (source === 'room') return goBack()
    // On a win, replace the puzzle so Back leads to its originating menu.
    visit({ page: 'room', source, album: key }, screen.page === 'game' || screen.page === 'viewer')
  }

  function turn(id: number) {
    sound.unlock()
    pulse(mix.haptics, 6)
    sound.play('turn', id)
    dispatch({ type: 'turn', id })
  }
  function seat(id: number) {
    sound.play('place', id)
    const final = game.placed.length + 1 === pieceCount(game.n)
    pulse(mix.haptics, final ? [15, 55, 24] : 13)
    if (final) {
      sound.play('finish', id)
      sound.finish(level.slug)
    }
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
    notice: notice || instructions(game, game.guided !== undefined),
    collectionEarned: unlocked && !isMasterpiece(game.n) && !!s.firstWin && last !== null,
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
    skyReveal,
    stopReveal: () => sound.stopReveal(),
    finished,
    featured,
    calendar,
    weekLabel: calendar.label,
    goWeekly: (archive = false) =>
      visit({
        page: 'weekly',
        tab: archive ? 'archive' : 'current',
        source: screen.page === 'gallery' ? 'gallery' : 'home',
      }),
    weekNavigate: (target: WeekRoute, replace = false) => visit(target, replace),
    exitWeek: (gallery: boolean) => visit({ page: gallery ? 'gallery' : 'home' }, true),
    weekSound: (type: 'turn' | 'place' | 'wrong' | 'hint' | 'finish' | 'reveal') => {
      if (type === 'reveal') sound.reveal(false, false, environment.reduced)
      else sound.play(type === 'wrong' ? 'return' : type)
      if (type === 'place' || type === 'finish') pulse(mix.haptics, type === 'place' ? 10 : 24)
    },
    goHome: () => visit({ page: 'home' }),
    goCollection: () => visit({ page: 'collections' }),
    openCollection: (album: Album) => visit({ page: 'collection', album }),
    catalogRoom,
    catalog,
    ocean,
    sky,
    album: active,
    goGallery: () => visit({ page: 'gallery' }),
    viewArtwork,
    openArtwork,
    environment,
    mix,
    setMix,
    supportsMediaMode: sound.supportsMediaMode,
    testSound,
    toggleSound,
    audioOn,
    ...assistance,
    undo,
    seat,
    turn,
    missed,
    lit: game.guided ?? (!game.placed.length && game.n === 3 && game.selected === 0 ? 0 : null),
    unlock: () => sound.unlock(),
    choose: (id: number) => dispatch({ type: 'select', id }),
    restart: (mode: Mode) => dispatch({ type: 'restart', mode }),
  }
}
export type GameController = ReturnType<typeof useGame>
