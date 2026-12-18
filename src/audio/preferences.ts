const key = 'vitra.mix.v1'
export const defaults = { music: 58, ambience: 43, effects: 100, haptics: true }
export type MixControls = typeof defaults

export function readMix(): MixControls {
  const result = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    for (const field of ['music', 'ambience', 'effects'] as const) {
      const value = saved?.[field]
      if (Number.isFinite(value)) result[field] = Math.max(0, Math.min(100, Math.round(value)))
    }
    if (typeof saved?.haptics === 'boolean') result.haptics = saved.haptics
  } catch {
    // A damaged preference or disabled storage must not affect game progress.
  }
  return result
}
export function storeMix(mix: MixControls) {
  try {
    localStorage.setItem(key, JSON.stringify(mix))
  } catch {
    /* Keep in memory. */
  }
}
export function pulse(enabled: boolean, pattern: number | number[]) {
  if (!enabled || document.hidden) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* Optional device feedback. */
  }
}
