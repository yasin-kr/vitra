import { memo, useEffect, useRef } from 'react'

export const Atmosphere = memo(function Atmosphere({ scenic = false }: { scenic?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const c = canvas.getContext('2d')
    if (!c) return
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const dust = Array.from({ length: 74 }, () => ({
      x: Math.random(),
      y: Math.random(),
      v: Math.random() * 4 + 1,
      r: Math.random() * 1.4 + 0.26,
      o: Math.random() * 6.28,
    }))
    let frame = 0,
      last = -100
    function resize() {
      const dpr = Math.min(devicePixelRatio, 2)
      canvas.width = innerWidth * dpr
      canvas.height = innerHeight * dpr
      c!.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    function tick(t: number) {
      if (!mq.matches) frame = requestAnimationFrame(tick)
      if (t - last < 42) return
      last = t
      c!.clearRect(0, 0, innerWidth, innerHeight)
      c!.fillStyle = '#ffdf9a'
      for (const p of dust) {
        c!.globalAlpha = 0.22 + 0.19 * Math.sin(p.o + t / 2100)
        c!.beginPath()
        c!.arc(
          p.x * innerWidth + 12 * Math.sin(t / 7300 + p.o),
          innerHeight - ((p.y * innerHeight + (t * p.v) / 1000) % innerHeight),
          p.r,
          0,
          Math.PI * 2,
        )
        c!.fill()
      }
    }
    function reset() {
      cancelAnimationFrame(frame)
      resize()
      last = -100
      tick(performance.now())
    }
    reset()
    window.addEventListener('resize', reset)
    mq.addEventListener('change', reset)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', reset)
      mq.removeEventListener('change', reset)
    }
  }, [])
  return (
    <>
      <div className={scenic ? 'backdrop scenic' : 'backdrop'} />
      <div className="rays" />
      <svg className="grain" aria-hidden="true">
        <filter id="noise">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".77"
            numOctaves="2"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#noise)" />
      </svg>
      <canvas id="dust" ref={ref} aria-hidden="true" />
    </>
  )
})
