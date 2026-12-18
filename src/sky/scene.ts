import { Mesh, OrthographicCamera, Points, Scene, WebGLRenderer } from 'three'
import { makeMetal, TAU } from './foundry'
import { buildMechanism, jewelAngles } from './mechanism'
import { createStarlight } from './starlight'

export type Settings = {
  mask: number
  /** Synchronized to the opening of the room, even on a cold engine load. */
  start: number | null
  reduced: boolean
  low: boolean
}
export type Clockwork = { configure: (settings: Settings) => void; dispose: () => void }

function smooth(from: number, to: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function movement(mask: number) {
  const material = makeMetal()
  const m = buildMechanism(material, mask)
  const stars = createStarlight(m)
  const lit = jewelAngles.filter((_, i) => mask & (1 << i)).length
  const traced = [0, 0, 0, 0.44, 0.76, 1, 1][lit]
  m.inner.rotation.order = 'ZYX'
  m.tilt.rotation.order = 'ZXY'
  m.meridianRing.rotation.order = 'ZYX'
  function turn(t: number, show: number | null, resolution: number) {
    // Turn differentials accelerate once, then lock each axle at its stop.
    const progress = show ?? 0
    const surge = smooth(2, 5.65, progress)
    const align = show === null ? (lit === 6 ? 1 : 0) : smooth(4, 6, progress)
    const drift = 1 - align
    const moving = lit > 0 ? t : 0
    const spin = TAU * surge
    const meridian = m.meridianRing.rotation
    meridian.y = (-0.26 + 0.15 * Math.sin(moving * 0.17)) * drift
    meridian.z = (0.14 * Math.sin(moving * 0.14) - 0.04) * drift + spin
    m.inner.rotation.y = (0.89 + 0.145 * Math.sin(moving * 0.28)) * drift
    m.inner.rotation.z = (0.56 + 0.35 * Math.sin(moving * 0.12)) * drift - spin
    m.tilt.position.y = -0.292 * drift - 0.012 * align
    m.tilt.scale.setScalar(1 - 0.135 * align)
    m.tilt.rotation.z = (0.195 + 0.035 * Math.sin(moving * 0.23)) * drift
    m.tilt.rotation.x = (-1.62 + 0.024 * Math.sin(moving * 0.27)) * drift - 0.132 * align
    m.belt.rotation.z = (lit > 1 ? -0.148 * moving : 0) - spin
    for (const { cog, phase, speed } of m.cogs)
      cog.rotation.z = phase + speed * (moving * 0.39 + spin * 2)

    const orbit = (lit > 1 ? 0.118 * moving : 0) - spin
    m.orbit.rotation.z = 0.32 + 0.06 * Math.sin(moving * 0.1)
    m.sun.position.set(0.84 * Math.cos(orbit + 0.68), 0.334 * Math.sin(orbit + 0.68), 0)
    m.sun.rotation.z = moving * 0.41
    m.moon.position.set(0.84 * Math.cos(orbit + 2.68), 0.334 * Math.sin(orbit + 2.68), 0)
    m.moon.rotation.y = -moving * 0.24
    const intensity =
      show === null
        ? lit === 0
          ? 0.89
          : 1.04
        : 1.04 -
          0.45 * smooth(0, 1.95, progress) +
          0.57 * smooth(2, 4.25, progress) -
          0.19 * smooth(5, 6, progress)
    material.uniforms.energy.value = intensity
    const star = lit < 3 ? 0 : 0.26 + lit * 0.051
    const strength = show === null ? star : star + 0.39 * smooth(2, 4, progress)
    const constellation = show === null ? traced : smooth(6, 8, progress)
    stars.update(mask, moving, strength, constellation, resolution)
  }
  function dispose() {
    m.group.removeFromParent()
    m.group.traverse((obj) => {
      if (obj instanceof Mesh || obj instanceof Points) {
        obj.geometry.dispose()
      }
    })
    material.dispose()
    stars.glow.dispose()
    stars.thread.dispose()
  }
  return { group: m.group, turn, dispose }
}

export function createClockwork(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  initial: Settings,
  ready: () => void,
  failure: () => void,
): Clockwork {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1.35, 1.35, 1.13, -1.57, 0.1, 15)
  camera.position.set(0, 0.795, 6)
  camera.lookAt(0, 0, 0)
  let settings = initial
  let instrument = movement(initial.mask)
  scene.add(instrument.group)

  let frame = 0,
    last = 0,
    phase = 0,
    resolution = 0
  let visible = true,
    cold = true,
    disposed = false
  renderer.debug.onShaderError = () => {
    throw new Error('Armillary shader could not be compiled')
  }

  function size() {
    const low = settings.low
    const dpr = Math.min(low ? 1.2 : 2, Math.max(low ? 1 : 1.5, window.devicePixelRatio || 1))
    const pixels = Math.min(low ? 448 : 840, Math.round(canvas.clientWidth * dpr))
    if (pixels > 0 && resolution !== pixels) {
      resolution = pixels
      renderer.setSize(pixels, pixels, false)
    }
  }
  function paint(now: number) {
    frame = 0
    if (disposed || !visible || document.hidden || context.isContextLost()) return
    try {
      const continuous = !!settings.mask && !settings.reduced
      if (continuous) frame = requestAnimationFrame(paint)
      if (last && now - last < 1000 / (settings.low ? 20 : 30) - 1) return
      if (!resolution) size()
      if (!resolution) return
      if (last) phase += Math.min((now - last) / 1000, 0.1)
      last = now
      const show =
        settings.start !== null && !settings.reduced ? (now - settings.start) / 1000 : null
      instrument.turn(phase, show, resolution)
      renderer.render(scene, camera)
      if (cold) {
        cold = false
        ready()
      }
    } catch {
      failure()
    }
  }

  function refresh() {
    cancelAnimationFrame(frame)
    frame = 0
    last = 0
    if (!disposed && visible && !document.hidden) {
      size()
      frame = requestAnimationFrame(paint)
    }
  }
  const observer = new ResizeObserver(refresh)
  observer.observe(canvas)
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  })
  visibility.observe(canvas)
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('pageshow', refresh)
  refresh()
  return {
    configure(next) {
      if (next.mask !== settings.mask) {
        instrument.dispose()
        instrument = movement(next.mask)
        scene.add(instrument.group)
      }
      settings = next
      refresh()
    },
    dispose() {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('pageshow', refresh)
      instrument.dispose()
      renderer.dispose()
    },
  }
}
