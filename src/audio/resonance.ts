import place1 from './place-1.wav?url'
import place2 from './place-2.wav?url'
import place3 from './place-3.wav?url'
import turn1 from './turn-1.wav?url'
import turn2 from './turn-2.wav?url'
import turn3 from './turn-3.wav?url'
import finish from './finish.wav?url'
import brush from './brush.wav?url'
import tap from './tap.wav?url'

// Vite gives each recording its own content hash, also under /vitra/.
export const cues = {
  place: { takes: [place1, place2, place3], volume: 1, delay: 0 },
  turn: { takes: [turn1, turn2, turn3], volume: 1, delay: 0 },
  return: { takes: [brush], volume: 0.78, delay: 0 },
  undo: { takes: [brush], volume: 1, delay: 0 },
  hint: { takes: [tap], volume: 0.68, delay: 0 },
  // Leave the final glass contact audible before the long ring.
  finish: { takes: [finish], volume: 0.85, delay: 0.24 },
} as const

export type GlassCue = keyof typeof cues
export const recordings = new Set(Object.values(cues).flatMap((cue) => [...cue.takes]))
