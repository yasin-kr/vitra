import { memo, useEffect, useRef } from 'react'
import { particles, type Quality } from '../game/environment'

const pixelBudget = { low: 420_000, medium: 840_000, high: 1_680_000 }

export const Atmosphere = memo(function Atmosphere({
  scenic = false,
  marine = false,
  celestial = false,
}: {
  scenic?: boolean
  marine?: boolean
  celestial?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const c = canvas.getContext('2d')
    if (!c) return
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const root = document.documentElement
    const dust = Array.from({ length: particles.high }, () => ({
      x: Math.random(),
      y: Math.random(),
      v: Math.random() * 4 + 1,
      r: Math.random() * 1.4 + 0.26,
      o: Math.random() * 6.28,
    }))
    let frame = 0,
      last = 0,
      elapsed = 0
    function reset() {
      cancelAnimationFrame(frame)
      if (document.hidden) return
      const quality = (root.dataset.quality ?? 'medium') as Quality
      const moving = quality !== 'low' && !mq.matches
      const interval = 1000 / (quality === 'high' ? 24 : 15)
      const width = Math.max(1, innerWidth),
        height = Math.max(1, innerHeight)
      const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(pixelBudget[quality] / (width * height)))
      const w = Math.floor(width * dpr),
        h = Math.floor(height * dpr)
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      c!.setTransform(dpr, 0, 0, dpr, 0, 0)
      c!.fillStyle = getComputedStyle(root).getPropertyValue('--dust-color').trim() || '#ffdf9a'
      function tick(t: number) {
        if (moving) frame = requestAnimationFrame(tick)
        if (last && t - last < interval - 1) return
        if (last) elapsed += Math.min(100, t - last)
        last = t
        c!.clearRect(0, 0, width, height)
        for (let i = 0; i < particles[quality]; i++) {
          const p = dust[i]
          c!.globalAlpha = 0.22 + 0.19 * Math.sin(p.o + elapsed / 2100)
          c!.beginPath()
          c!.arc(
            p.x * width + 12 * Math.sin(elapsed / 7300 + p.o),
            height - ((p.y * height + (elapsed * p.v) / 1000) % height),
            p.r,
            0,
            Math.PI * 2,
          )
          c!.fill()
        }
      }
      last = 0
      tick(performance.now())
    }
    const observer = new MutationObserver(reset)
    observer.observe(root, { attributeFilter: ['data-time', 'data-quality'] })
    reset()
    window.addEventListener('resize', reset)
    document.addEventListener('visibilitychange', reset)
    mq.addEventListener('change', reset)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', reset)
      document.removeEventListener('visibilitychange', reset)
      mq.removeEventListener('change', reset)
    }
  }, [])
  return (
    <>
      <div
        className={
          scenic
            ? 'backdrop scenic'
            : marine
              ? 'backdrop marine'
              : celestial
                ? 'backdrop celestial'
                : 'backdrop'
        }
      />
      <div className="rays" />
      <svg className="grain" aria-hidden="true">
        <defs>
          <filter id="noise" x="0" y="0" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency=".77"
              numOctaves="2"
              stitchTiles="stitch"
            />
          </filter>
          <pattern id="paper" width="128" height="128" patternUnits="userSpaceOnUse">
            <rect width="128" height="128" filter="url(#noise)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#paper)" />
      </svg>
      <canvas id="dust" ref={ref} aria-hidden="true" />
    </>
  )
})
