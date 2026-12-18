import { useEffect, useRef } from 'react'
import type { Clockwork, Settings } from '../sky/scene'
import '../sky/armillary.css'

type Props = {
  lights: readonly boolean[]
  playing: boolean
  reduced: boolean
  low: boolean
}

export function Armillary({ lights, playing, reduced, low }: Props) {
  const view = useRef<HTMLCanvasElement>(null)
  const clock = useRef<Clockwork | null>(null)
  const settings = useRef<Settings>({ mask: 0, start: null, reduced, low })
  const mask = lights.reduce((n, lit, i) => (lit ? n | (1 << i) : n), 0)
  useEffect(() => {
    const start = playing ? (settings.current.start ?? performance.now()) : null
    settings.current = { mask, start, reduced, low }
    clock.current?.configure(settings.current)
  }, [mask, playing, reduced, low])

  useEffect(() => {
    const canvas = view.current!
    const container = canvas.parentElement!
    let active = true
    let context: WebGL2RenderingContext | null = null
    const fallback = () => {
      container.dataset.renderer = 'fallback'
      clock.current?.dispose()
      clock.current = null
    }
    async function mount() {
      try {
        context = canvas.getContext('webgl2', {
          alpha: true,
          // Reduced motion draws a single frame. Keep its brass edges smooth, even at 448px.
          antialias: !settings.current.low || settings.current.reduced,
          powerPreference: 'low-power',
          preserveDrawingBuffer: false,
          stencil: false,
        })
        if (!context || context.isContextLost()) return fallback()
        canvas.addEventListener('webglcontextlost', fallback)
        const { createClockwork } = await import('../sky/scene')
        if (!active || context.isContextLost()) return
        clock.current = createClockwork(
          canvas,
          context,
          settings.current,
          () => {
            container.dataset.renderer = 'three'
          },
          fallback,
        )
      } catch {
        if (active) fallback()
      }
    }

    // Wait for the actual paint, avoiding a throwaway GPU context in React strict mode.
    const pending = requestAnimationFrame(mount)
    return () => {
      active = false
      cancelAnimationFrame(pending)
      canvas.removeEventListener('webglcontextlost', fallback)
      clock.current?.dispose()
      clock.current = null
      if (context && !context.isContextLost())
        context.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])

  return (
    <div className="armillary" data-renderer="pending" aria-hidden="true">
      <img
        className="armillary-fallback"
        src={import.meta.env.BASE_URL + 'assets/kure.webp'}
        alt=""
        decoding="async"
      />
      <canvas ref={view} className="armillary-canvas" />
    </div>
  )
}
