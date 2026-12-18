import { useEffect, useState, useReducer, useCallback, useRef } from 'react'
import { GlassAudio } from '../audio/GlassAudio'
import {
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
  type GameState,
} from '../domain'
import { instructions } from './messages'

type Session = {
  game: GameState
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

function init(game: GameState): Session {
  return { game, history: [], lit: false, last: null, notice: '' }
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
        ? { ...init(history[history.length - 1]), history: history.slice(0, -1) }
        : s
    case 'resume':
      return a.session
    case 'restart':
      return init(makeGame(a.mode))
  }
}
export function useGame() {
  const [saved] = useState(() => {
    const artwork = new URLSearchParams(window.location.search).get('eser')
    return loadGame(artwork === 'koi' ? 12 : artwork === 'kelebek' ? 3 : undefined)
  })
  const sessions = useRef(new Map<string, Session>())
  const [s, dispatch] = useReducer(update, saved.state, init)
  const [audioOn, setSound] = useState(saved.audioOn)
  const [sound] = useState(() => new GlassAudio())
  const { game, history, lit, notice, last } = s
  useEffect(() => {
    saveGame(game, audioOn)
  }, [game, audioOn])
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
  function switchArtwork() {
    const mode = game.n === 12 ? 3 : 12
    sessions.current.set(levelFor(game.n).id, { ...s, last: null, notice: '' })
    const session = sessions.current.get(levelFor(mode).id) ?? init(loadGame(mode).state)
    dispatch({ type: 'resume', session })
    try {
      const url = new URL(window.location.href)
      url.searchParams.set('eser', mode === 12 ? 'koi' : 'kelebek')
      window.history.replaceState(window.history.state, '', url)
    } catch {
      /* Embedded browsers may block URL changes. */
    }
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
    level: levelFor(game.n),
    switchArtwork,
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
