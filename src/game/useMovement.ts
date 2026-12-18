import { useEffect, useRef, useState, useCallback, type PointerEvent as ReactPointer } from 'react'
import { flushSync } from 'react-dom'
import { turnsNeeded } from '../domain'
import type { GameController } from './useGame'
import {
  carry,
  destination,
  distance,
  home,
  hitTest,
  transform,
  type Grip,
  type Point,
} from './geometry'

interface Move {
  id: number
  pointer: number
  button: HTMLButtonElement
  carrier: HTMLElement
  grip: Grip
  board: DOMRect
  moving: boolean
  settling: boolean
  animation?: Animation
}

function point(e: ReactPointer): Point {
  return { x: e.clientX, y: e.clientY }
}
function releaseCapture(move: Move) {
  if (move.pointer >= 0 && move.button.hasPointerCapture(move.pointer))
    move.button.releasePointerCapture(move.pointer)
}
function clearMotion(move: Move) {
  move.animation?.cancel()
  move.carrier.style.removeProperty('transform')
  delete move.button.dataset.held
  releaseCapture(move)
}

export function useMovement(controller: GameController) {
  const board = useRef<HTMLDivElement>(null)
  const active = useRef<Move | null>(null)
  const [near, setNear] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const { game, unlock, choose, turn, seat, missed } = controller
  const cancel = useCallback(() => {
    const m = active.current
    if (!m) return
    active.current = null
    clearMotion(m)
    setBusy(false)
    setNear(null)
  }, [])
  useEffect(() => {
    const visibility = () => {
      if (document.hidden) cancel()
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
    window.addEventListener('resize', cancel)
    window.addEventListener('blur', cancel)
    window.addEventListener('keydown', escape)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('resize', cancel)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('keydown', escape)
      document.removeEventListener('visibilitychange', visibility)
      if (active.current) {
        clearMotion(active.current)
        active.current = null
      }
    }
  }, [cancel])

  function buildMove(button: HTMLButtonElement, id: number, pointer: number, start: Point): Move {
    const rect = board.current!.getBoundingClientRect()
    const carrier = button.querySelector<HTMLElement>('.carrier')!
    const origin = home(carrier.getBoundingClientRect())
    const target = destination(controller.level.pieces[id], rect, game.n)
    return {
      button,
      carrier,
      board: rect,
      id,
      pointer,
      grip: { origin, start, destination: target },
      moving: false,
      settling: false,
    }
  }

  function start(e: ReactPointer<HTMLButtonElement>, id: number) {
    if (active.current || !e.isPrimary || e.button !== 0) return
    e.preventDefault()
    unlock()
    choose(id)
    const button = e.currentTarget
    const m = buildMove(button, id, e.pointerId, point(e))
    active.current = m
    button.setPointerCapture(e.pointerId)
  }

  function drag(e: ReactPointer<HTMLButtonElement>) {
    const m = active.current
    if (!m || m.pointer !== e.pointerId || m.settling) return
    const pointer = point(e)
    if (!m.moving && distance(pointer, m.grip.start) < (e.pointerType === 'touch' ? 8 : 5)) return
    if (!m.moving) {
      m.moving = true
      m.button.dataset.held = 'moving'
      setBusy(true)
    }
    const pose = carry(m.grip, pointer)
    m.carrier.style.transform = transform(m.grip.origin, pose)
    const target = hitTest(game, m.id, pose, pointer, m.board)
    setNear(target === m.id && turnsNeeded(game, m.id) === 0 ? m.id : null)
  }

  function settle(m: Move, target: number | null, direct: boolean) {
    m.settling = true
    releaseCapture(m)
    const correct = target === m.id && !turnsNeeded(game, m.id)
    setNear(correct ? m.id : null)
    setBusy(true)
    m.button.dataset.held = 'settling'
    const from = m.carrier.style.transform || transform(m.grip.origin, m.grip.origin)
    const to = transform(m.grip.origin, correct ? m.grip.destination : m.grip.origin)
    const finish = () => {
      if (active.current !== m) return
      active.current = null
      // The carrier stays at its destination until the matching path is painted.
      // Clear the detached piece only after React has swapped tray and board.
      flushSync(() => {
        setNear(null)
        setBusy(false)
        if (correct) seat(m.id)
        else missed(m.id, target)
      })
      clearMotion(m)
    }
    if (
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !m.carrier.animate ||
      (!correct && direct)
    ) {
      finish()
      return
    }
    // Never replace the carried SVG with a differently sized ghost. React swaps
    // it for the seated image only after the last interpolated frame.
    m.animation = m.carrier.animate([{ transform: from }, { transform: to }], {
      duration: direct ? 460 : correct ? 230 : 270,
      easing: direct ? 'cubic-bezier(.35,.02,.17,1)' : 'cubic-bezier(.18,.65,.23,1)',
      fill: 'forwards',
    })
    m.animation.onfinish = finish
  }
  function release(e: ReactPointer<HTMLButtonElement>) {
    const m = active.current
    if (!m || m.pointer !== e.pointerId || m.settling) return
    drag(e)
    if (!m.moving) {
      active.current = null
      releaseCapture(m)
      turn(m.id)
      return
    }
    // Some touch browsers grant audio playback on release, not on initial contact.
    if (e.pointerType === 'touch') unlock()
    const pointer = point(e)
    settle(m, hitTest(game, m.id, carry(m.grip, pointer), pointer, m.board), false)
  }
  function lost(e: ReactPointer<HTMLButtonElement>) {
    if (active.current?.pointer === e.pointerId && !active.current.settling) cancel()
  }
  function socket(target: number) {
    const id = game.selected
    if (id === null || active.current) return
    const button = document.querySelector<HTMLButtonElement>('#p' + id)
    if (!button) return
    unlock()
    const m = buildMove(button, id, -1, { x: 0, y: 0 })
    active.current = m
    settle(m, target, true)
  }
  function keyboardTurn(id: number) {
    if (!active.current) turn(id)
  }
  function focus(id: number) {
    if (!active.current) choose(id)
  }
  return { board, near, busy, cancel, start, drag, release, lost, socket, focus, keyboardTurn }
}
export type Movement = ReturnType<typeof useMovement>
