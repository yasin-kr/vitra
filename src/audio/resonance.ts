import place1 from './place-1.wav?url'
import place2 from './place-2.wav?url'
import place3 from './place-3.wav?url'
import turn1 from './turn-1.wav?url'
import turn2 from './turn-2.wav?url'
import turn3 from './turn-3.wav?url'
import finish from './finish.wav?url'
import brush from './brush.wav?url'
import tap from './tap.wav?url'

// The short friction and tap recordings need a little more lift than the
// stronger contact sound. Leave the samples unmodified in the asset library.
function lift(level: number, dB: number) {
  return level * 10 ** (dB / 20)
}

export const cues = {
  place: { takes: [place1, place2, place3], volume: lift(1, 5.5), delay: 0 },
  turn: { takes: [turn1, turn2, turn3], volume: lift(1, 7), delay: 0 },
  return: { takes: [brush], volume: lift(0.78, 7), delay: 0 },
  undo: { takes: [brush], volume: lift(1, 7), delay: 0 },
  hint: { takes: [tap], volume: lift(0.68, 7), delay: 0 },
  // Leave the final glass contact audible before the long ring.
  finish: { takes: [finish], volume: lift(0.85, 6), delay: 0.24 },
} as const

// Linear up to 0.70. The odd curve only rounds off the highest transients
// on the shared output, leaving headroom when two sounds overlap.
export const peakCurve = Float32Array.from({ length: 4097 }, (_, i) => {
  const x = i / 2048 - 1
  const a = Math.abs(x)
  return a <= 0.7 ? x : Math.sign(x) * (0.7 + 0.12 * Math.tanh((a - 0.7) / 0.12))
})

export type GlassCue = keyof typeof cues
export const recordings = new Set(Object.values(cues).flatMap((cue) => [...cue.takes]))
