import { memo, useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { Icon } from '../components/Icon'
import {
  carry,
  distance,
  home,
  transform,
  type Grip,
  type Point,
  type Pose,
} from '../game/geometry'
import { sections } from './cuts'
import type { DayProgress } from './model'
import './day-board.css'

type Props = {
  day: number
  art: string
  progress: DayProgress
  onChange: (value: DayProgress) => void
  onSound: (event: 'turn' | 'place' | 'wrong' | 'hint') => void
}
type Section = (typeof sections)[number]
type Cut = Section['pieces'][number]
type Move = {
  id: number
  pointer: number
  button: HTMLButtonElement
  carrier: HTMLElement
  grip: Grip
  radius: number
  moving: boolean
  settling: boolean
  animation?: Animation
}

function tile({ box: [x, y, w, h] }: Cut): Pose {
  return { x: x + w / 2, y: y + h / 2, size: Math.max(w, h) + 12 }
}

function square(cut: Cut) {
  const { x, y, size } = tile(cut)
  return [x - size / 2, y - size / 2, size, size].join(' ')
}

function point(e: PointerEvent) {
  return { x: e.clientX, y: e.clientY }
}

function release(move: Move) {
  if (move.pointer >= 0 && move.button.hasPointerCapture(move.pointer))
    move.button.releasePointerCapture(move.pointer)
}

function restore(move: Move) {
  release(move)
  move.animation?.cancel()
  move.carrier.style.removeProperty('transform')
  delete move.button.dataset.held
}

// There is one decoded source for the day. Both the tray and the board
// reference clipped panes and never paint the uncut weekly illustration.
const DayGlass = memo(function DayGlass({
  art,
  pieces,
}: {
  art: string
  pieces: Section['pieces']
}) {
  return (
    <svg aria-hidden="true" className="defs">
      <defs>
        <image id="day-art" href={art} width="1000" height="1000" preserveAspectRatio="none" />
        <linearGradient id="day-rim" x1=".15" y1="0" x2=".64" y2="1">
          <stop stopColor="#ffefbb" />
          <stop offset=".19" stopColor="#ab6d2d" />
          <stop offset=".38" stopColor="#ffdb86" />
          <stop offset=".62" stopColor="#b06b27" />
          <stop offset=".82" stopColor="#fff1b6" />
          <stop offset="1" stopColor="#ac6930" />
        </linearGradient>
        <linearGradient id="day-depth" x1="0" y1="0" x2=".85" y2="1">
          <stop stopColor="#1a294c" />
          <stop offset=".44" stopColor="#101a37" />
          <stop offset="1" stopColor="#060d21" />
        </linearGradient>
        <linearGradient id="day-facet" x1="0" y1="0" x2=".36" y2="1">
          <stop stopColor="#fff9d9" stopOpacity=".35" />
          <stop offset=".37" stopColor="#fff" stopOpacity="0" />
          <stop offset=".85" stopColor="#0b0c22" stopOpacity=".02" />
          <stop offset="1" stopColor="#000" stopOpacity=".2" />
        </linearGradient>
        <linearGradient id="day-sheen" x1="0" y1=".36" x2="1" y2=".59">
          <stop stopColor="#fff" stopOpacity="0" />
          <stop offset=".33" stopColor="#ffdc88" stopOpacity=".26" />
          <stop offset=".51" stopColor="#fffddb" stopOpacity=".89" />
          <stop offset=".64" stopColor="#fff" stopOpacity=".04" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {pieces.map(({ id, d }) => (
          <g key={id}>
            <clipPath id={'day-clip-' + id}>
              <path d={d} />
            </clipPath>
            <g id={'day-glass-' + id}>
              <g clipPath={'url(#day-clip-' + id + ')'}>
                <use href="#day-art" />
                <path
                  d={d}
                  fill="url(#day-facet)"
                  stroke="#2d1111"
                  strokeOpacity=".76"
                  strokeWidth="5"
                />
              </g>
              <path
                d={d}
                stroke="url(#day-rim)"
                fill="none"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </g>
          </g>
        ))}
      </defs>
    </svg>
  )
})

function Sweep({ cut }: { cut: Cut }) {
  const [x, y, w, h] = cut.box
  return (
    <g clipPath={'url(#day-clip-' + cut.id + ')'}>
      <rect className="day-sweep" x={x} y={y} width={w} height={h} fill="url(#day-sheen)" />
    </g>
  )
}

function Seated({ cut, shine }: { cut: Cut; shine: boolean }) {
  const { id, d } = cut
  return (
    <g className="day-placed" data-piece={id} pointerEvents="none">
      <use href={'#day-glass-' + id} />
      {shine && (
        <>
          <Sweep cut={cut} />
          <path className="day-flash" d={d} fill="#ffe99038" stroke="#fff6b5" strokeWidth="3" />
        </>
      )}
    </g>
  )
}

export function DayBoard({ day, art, progress, onChange, onSound }: Props) {
  const {
    pieces,
    box: [x, y, w, h],
    outline,
  } = sections[day]
  const { slots, rotation, guided, hints, placed } = progress
  const [selected, pick] = useState<number | null>(
    guided ?? slots.find((id) => id !== null) ?? null,
  )
  const [lit, setLit] = useState<number | null>(null)
  const [turned, setTurned] = useState<number | null>(null)
  const [near, setNear] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, tell] = useState('')
  const board = useRef<SVGSVGElement>(null)
  const tray = useRef<HTMLDivElement>(null)
  const active = useRef<Move | null>(null)
  const done = placed.length === pieces.length

  const cancel = useCallback(() => {
    const move = active.current
    if (!move) return
    active.current = null
    restore(move)
    setNear(null)
    setBusy(false)
  }, [])

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape') cancel()
    }
    window.addEventListener('blur', cancel)
    window.addEventListener('resize', cancel)
    window.addEventListener('keydown', key)
    document.addEventListener('visibilitychange', cancel)
    return () => {
      window.removeEventListener('blur', cancel)
      window.removeEventListener('resize', cancel)
      window.removeEventListener('keydown', key)
      document.removeEventListener('visibilitychange', cancel)
      if (active.current) restore(active.current)
      active.current = null
    }
  }, [cancel])

  function turn(id: number) {
    if (active.current) return
    onSound('turn')
    setTurned(id)
    pick(id)
    tell('')
    onChange({ ...progress, rotation: rotation.map((r, i) => (i === id ? r + 1 : r)) })
  }
  function hint() {
    if (active.current || guided !== null || hints <= 0 || selected === null) return
    onSound('hint')
    tell('')
    onChange({ ...progress, hints: hints - 1, guided: selected })
  }
  function place(id: number) {
    const next = placed.length + 3
    const replacement = next < pieces.length ? next : null
    const fresh = slots.map((value) => (value === id ? replacement : value))
    const guide = guided === id ? null : guided
    pick(guide ?? replacement ?? fresh.find((value) => value !== null) ?? null)
    setLit(id)
    tell('')
    onSound('place')
    onChange({ ...progress, slots: fresh, placed: [...placed, id], guided: guide })
  }
  function miss(same: boolean) {
    onSound('wrong')
    tell(same ? 'Doğru yuva! Camı biraz daha döndür.' : 'Bu camın kenarlarına uyan yuvayı ara.')
  }

  // Measure once per gesture. The matrix accounts for letterboxing in
  // wide or tall day sections as well as fractional CSS pixels.
  function begin(button: HTMLButtonElement, id: number, pointer: number, start: Point) {
    const matrix = board.current?.getScreenCTM()
    const carrier = button.querySelector<HTMLElement>('.day-carrier')
    if (active.current || !matrix || !carrier) return
    const origin = home(carrier.getBoundingClientRect())
    const local = tile(pieces[id])
    const center = new DOMPoint(local.x, local.y).matrixTransform(matrix)
    const scale = Math.hypot(matrix.a, matrix.b)
    const destination = {
      x: center.x,
      y: center.y,
      size: local.size * scale,
    }
    if (!origin.size || !destination.size) return
    // For long narrow panes, the next socket can be closer than half a
    // tile's width. Keep the forgiving snap zone clear of its centre.
    const gap =
      Math.min(...pieces.filter((cut) => cut.id !== id).map((cut) => distance(tile(cut), local))) *
      scale
    const move: Move = {
      id,
      pointer,
      button,
      carrier,
      grip: { origin, start, destination },
      radius: Math.min(gap * 0.61, Math.max(21, Math.min(58, destination.size * 0.4))),
      moving: false,
      settling: false,
    }
    active.current = move
    return move
  }

  function settle(move: Move, matched: boolean) {
    move.settling = true
    release(move)
    const {
      id,
      carrier,
      grip: { origin, destination },
    } = move
    const valid = matched && rotation[id] % 4 === 0
    const finish = () => {
      if (active.current !== move) return
      active.current = null
      flushSync(() => {
        setBusy(false)
        setNear(null)
        if (valid) place(id)
        else miss(matched)
      })
      restore(move)
    }
    if (!carrier.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    move.button.dataset.held = 'true'
    setBusy(true)
    move.animation = carrier.animate(
      [
        { transform: carrier.style.transform || transform(origin, origin) },
        { transform: transform(origin, valid ? destination : origin) },
      ],
      {
        duration: move.moving ? 245 : 420,
        easing: 'cubic-bezier(.24,.66,.24,1)',
        fill: 'forwards',
      },
    )
    move.animation.onfinish = finish
  }

  function tapSocket(id: number) {
    if (active.current || selected === null) return
    if (selected !== id || rotation[id] % 4 !== 0) {
      miss(selected === id)
      return
    }
    const button = tray.current?.querySelector<HTMLButtonElement>('[data-piece="' + id + '"]')
    if (!button) return
    const move = begin(button, id, -1, { x: 0, y: 0 })
    if (move) settle(move, true)
  }
  function start(e: PointerEvent<HTMLButtonElement>, id: number) {
    if (!e.isPrimary || e.button !== 0 || active.current) return
    e.preventDefault()
    const move = begin(e.currentTarget, id, e.pointerId, point(e))
    if (!move) return
    move.button.setPointerCapture(e.pointerId)
    pick(id)
    tell('')
  }
  function drag(e: PointerEvent<HTMLButtonElement>, end = false) {
    const move = active.current
    if (!move || move.settling || e.pointerId !== move.pointer) return
    const { grip, id } = move
    const pointer = point(e)
    if (!move.moving) {
      if (distance(pointer, grip.start) < (e.pointerType === 'touch' ? 8 : 5)) {
        if (end) {
          active.current = null
          release(move)
          turn(id)
        }
        return
      }
      move.moving = true
      move.button.dataset.held = 'true'
      setBusy(true)
    }
    const pose = carry(grip, pointer)
    move.carrier.style.transform = transform(grip.origin, pose)
    const { destination } = grip
    let matched =
      Math.min(distance(destination, pose), distance(destination, pointer) * 1.14) <= move.radius
    // Also accept the pointed tips of an asymmetric socket. Query actual
    // SVG geometry just on release, outside the drag animation loop.
    if (end && !matched) {
      const path = board.current?.querySelector<SVGPathElement>('[data-piece="' + id + '"]')
      const matrix = path?.getScreenCTM()
      if (matrix && path?.isPointInFill) {
        matched = path.isPointInFill(
          new DOMPoint(pointer.x, pointer.y).matrixTransform(matrix.inverse()),
        )
      }
    }
    setNear(matched && rotation[id] % 4 === 0 ? id : null)
    if (end) settle(move, matched)
  }
  function abandon(e: PointerEvent<HTMLButtonElement>) {
    if (active.current?.pointer === e.pointerId && !active.current.settling) cancel()
  }

  return (
    <section id="day-board" data-done={done} aria-label="Günün vitrayı">
      <DayGlass art={art} pieces={pieces} />
      <div className="day-heading">
        <h1>{day + 1}. Gün</h1>
        <div
          role="img"
          aria-label={placed.length + ' / ' + pieces.length + ' cam yerleşti'}
          className="progress"
        >
          {pieces.map(({ id }) => (
            <i key={id} className={'gem' + (id < placed.length ? ' filled' : '')} />
          ))}
        </div>
      </div>
      <div className="day-stage">
        <svg
          ref={board}
          viewBox={[x - 14, y - 14, w + 28, h + 28].join(' ')}
          aria-label="Cam yuvaları"
        >
          <path
            d={outline}
            fill="#080f20"
            stroke="#2a1b13"
            strokeWidth="11"
            strokeLinejoin="round"
          />
          <path
            d={outline}
            fill="none"
            stroke="url(#day-rim)"
            strokeWidth="7"
            strokeLinejoin="round"
          />
          {pieces.map((cut) =>
            placed.includes(cut.id) ? (
              <Seated key={cut.id} cut={cut} shine={lit === cut.id} />
            ) : (
              <path
                key={cut.id}
                className={'day-socket' + (guided === cut.id ? ' guided' : '')}
                data-piece={cut.id}
                d={cut.d}
                role="button"
                tabIndex={0}
                aria-label={cut.id + 1 + '. yuva' + (guided === cut.id ? ', ipucu' : '')}
                fill="url(#day-depth)"
                stroke="url(#day-rim)"
                strokeWidth="1.1"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                onClick={() => tapSocket(cut.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    tapSocket(cut.id)
                  }
                }}
              />
            ),
          )}
          {guided !== null && <path className="day-glow" d={pieces[guided].d} />}
          {near !== null && <path className="day-glow near" d={pieces[near].d} />}
        </svg>
      </div>
      <div className="day-controls">
        <div role="status" className="day-caption">
          {done
            ? 'Günün camları tamamlandı.'
            : message ||
              (guided !== null
                ? 'Parlayan camı ışıklı yuvaya yerleştir.'
                : 'Döndürmek için dokun, yerine sürükle.')}
        </div>
        <div ref={tray} className="day-tray">
          {slots.map((id, i) => (
            <div key={i} className="day-slot">
              {id === null ? (
                <span aria-hidden="true">
                  <Icon name="tick" />
                </span>
              ) : (
                <button
                  key={id}
                  type="button"
                  className={'day-piece' + (guided === id ? ' guided' : '')}
                  data-piece={id}
                  data-turns={rotation[id]}
                  aria-pressed={selected === id}
                  aria-label={
                    id +
                    1 +
                    '. cam' +
                    (guided === id ? ', ipucu' : '') +
                    ', ' +
                    (((rotation[id] % 4) + 4) % 4) * 90 +
                    ' derece. Seçmek için boşluk, döndürmek için Enter.'
                  }
                  onPointerDown={(e) => start(e, id)}
                  onPointerMove={(e) => drag(e)}
                  onPointerUp={(e) => drag(e, true)}
                  onPointerCancel={abandon}
                  onLostPointerCapture={abandon}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={(e) => {
                    if (!e.detail) turn(id)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === ' ') {
                      e.preventDefault()
                      if (!active.current) pick(id)
                    }
                  }}
                >
                  <span className="day-carrier">
                    <span
                      className="day-spin"
                      style={{ transform: 'rotate(' + rotation[id] * 90 + 'deg)' }}
                    >
                      <svg viewBox={square(pieces[id])} aria-hidden="true">
                        <use href={'#day-glass-' + id} />
                        {turned === id && <Sweep key={rotation[id]} cut={pieces[id]} />}
                        {guided === id && <path className="day-glow" d={pieces[id].d} />}
                      </svg>
                    </span>
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          id="day-hint"
          onClick={hint}
          data-count={hints}
          disabled={busy || done || hints === 0 || guided !== null}
          aria-label={'İpucu, ' + hints + ' hak kaldı'}
        >
          <Icon name="hint" /> İpucu <span>{hints}</span>
        </button>
      </div>
    </section>
  )
}
