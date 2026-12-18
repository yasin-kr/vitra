import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { GameState } from '../domain'
import type { GameController } from '../game/useGame'
import type { Movement } from '../game/useMovement'
import { Board } from './Board'

type Props = {
  game: GameController
  motion: Movement
  children: (skip?: () => void) => ReactNode
}

// Keep the same board mounted through the final seat and the reveal.
// Winning, saving and awarding credits never depend on this presentation timer.
export function Finale({ game: ui, motion, children }: Props) {
  const { game, last, won } = ui
  const [dismissed, dismiss] = useState<GameState | null>(null)
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)'))
  const skip = useCallback(() => dismiss(game), [game])
  // A loaded win has no last placement. Replaying creates a new immutable game.
  const pending = won && last !== null && dismissed !== game
  const active = pending && !reduced.matches
  const duration = ui.environment.quality === 'low' ? 820 : 3000

  useEffect(() => {
    if (!pending) return
    function onKey(event: KeyboardEvent) {
      if (event.repeat || event.defaultPrevented || document.querySelector('dialog[open]')) return
      if (event.key !== 'Escape') {
        if (event.key !== ' ' && event.key !== 'Enter') return
        if (event.target instanceof Element && event.target.closest('button')) return
      }
      event.preventDefault()
      skip()
    }
    const timer = active ? window.setTimeout(skip, duration) : undefined
    if (active) window.addEventListener('keydown', onKey)
    reduced.addEventListener('change', skip)
    document.addEventListener('visibilitychange', skip)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
      reduced.removeEventListener('change', skip)
      document.removeEventListener('visibilitychange', skip)
    }
  }, [active, pending, reduced, duration, skip])

  const advance = active ? skip : undefined
  return (
    <>
      <Board game={ui} motion={motion} skipFinale={advance} />
      {children(advance)}
    </>
  )
}
