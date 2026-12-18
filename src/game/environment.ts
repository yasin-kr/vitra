import { useEffect, useLayoutEffect, useState } from 'react'

export type TimeOfDay = 'morning' | 'day' | 'evening' | 'night'
export type Quality = 'low' | 'medium' | 'high'
export type QualityPreference = 'auto' | Quality
export const particles = { low: 15, medium: 40, high: 75 }
const preferenceKey = 'vitra.quality.v1'

export function timeOfDay(hour = new Date().getHours()): TimeOfDay {
  if (hour < 6 || hour >= 21) return 'night'
  if (hour < 10) return 'morning'
  return hour < 17 ? 'day' : 'evening'
}

type Device = {
  hardwareConcurrency?: number
  deviceMemory?: number
  connection?: { saveData?: boolean }
}

export function initialQuality(device: Device = navigator): Quality {
  const { hardwareConcurrency: cores = 8, deviceMemory: memory = 8, connection } = device
  if (cores <= 2 || memory <= 2) return 'low'
  if (cores <= 4 || memory <= 4 || connection?.saveData) return 'medium'
  return 'high'
}

function readPreference(): QualityPreference {
  try {
    const value = localStorage.getItem(preferenceKey)
    if (value === 'low' || value === 'medium' || value === 'high') return value
  } catch {
    // Private sessions can still use the selector.
  }
  return 'auto'
}

export function adaptQuality(quality: Quality, firstFps: number, secondFps: number): Quality {
  // Never downgrade for one expensive paint (e.g. a newly decoded puzzle).
  const sustained = Math.max(firstFps, secondFps)
  if (quality === 'high' && sustained < 40) return 'medium'
  if (quality === 'medium' && sustained < 27) return 'low'
  return quality
}

export function useEnvironment() {
  const [time, setTime] = useState(timeOfDay)
  const [preference, select] = useState<QualityPreference>(readPreference)
  const [automatic, setAutomatic] = useState<Quality>(initialQuality)
  const [motion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)'))
  const [reduced, setReduced] = useState(motion.matches)
  const quality = preference === 'auto' ? (reduced ? 'low' : automatic) : preference

  function setPreference(next: QualityPreference) {
    select(next)
    if (next === 'auto') setAutomatic(initialQuality())
    try {
      localStorage.setItem(preferenceKey, next)
    } catch {
      // No storage access: retain the preference for this session only.
    }
  }

  useLayoutEffect(() => {
    document.documentElement.dataset.quality = quality
    document.documentElement.dataset.time = time
  }, [quality, time])

  useEffect(() => {
    let timer = 0
    function sync() {
      clearTimeout(timer)
      document.documentElement.toggleAttribute('data-paused', document.hidden)
      if (document.hidden) return
      setTime(timeOfDay())
      // Align to the next local minute and re-check after changing time zones.
      timer = window.setTimeout(sync, 60_000 - (Date.now() % 60_000))
    }
    const onMotion = () => setReduced(motion.matches)
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pageshow', sync)
    window.addEventListener('focus', sync)
    motion.addEventListener('change', onMotion)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pageshow', sync)
      window.removeEventListener('focus', sync)
      motion.removeEventListener('change', onMotion)
    }
  }, [motion])

  useEffect(() => {
    if (preference !== 'auto' || quality === 'low' || reduced) return
    // Short sampling bursts avoid a permanent per-frame callback in idle menus.
    let frame = 0,
      timer = 0
    function stop() {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
    function schedule(delay: number) {
      stop()
      if (document.hidden) return
      timer = window.setTimeout(() => {
        let start = 0,
          count = 0,
          firstFps: number | undefined
        function measure(now: number) {
          if (document.hidden) return
          if (start === 0) start = now
          else count++
          const elapsed = now - start
          if (elapsed >= 1000) {
            const fps = (count * 1000) / elapsed
            if (firstFps !== undefined) {
              const next = adaptQuality(quality, firstFps, fps)
              if (next !== quality) setAutomatic(next)
              else schedule(20_000)
              return
            }
            firstFps = fps
            start = now
            count = 0
          }
          frame = requestAnimationFrame(measure)
        }
        frame = requestAnimationFrame(measure)
      }, delay)
    }
    const restart = () => schedule(1000)
    restart()
    document.addEventListener('visibilitychange', restart)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', restart)
    }
  }, [preference, reduced, quality])

  return { time, quality, reduced, preference, setPreference }
}
