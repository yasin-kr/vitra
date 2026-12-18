import type { Instrument, Note, ScoreMix } from './scoreMusic'

// Yörünge. Six stars in the same F# family as Uyanış and Gelgit, so
// changing collections never requires abruptly cutting off a ringing chord.
export const skySignature = [54, 61, 66, 70, 73, 78] as const

const dawn = [42, 49, 58, 66, 70, 73]
const halo = [47, 54, 61, 63, 66, 71]
const earth = [39, 46, 54, 61, 66, 70]
const moon = [44, 51, 59, 63, 68, 73]
const comet = [49, 56, 59, 65, 68, 73]
const orbit = [46, 54, 61, 66, 70, 78]

// Each time of day starts as a duet. The six additional parts enter in
// different registers and beats so a fully lit room stays transparent.
export const skySettings = {
  morning: {
    bpm: 67,
    brightness: 4650,
    breeze: 0.85,
    harmony: [dawn, orbit, moon, halo, earth, halo, moon, comet],
    instruments: ['piano', 'crystal', 'cello', 'harp', 'aura', 'celesta', 'flute', 'strings'],
    melody: [
      '3--5--4-',
      '3-----2-',
      '3----4--',
      '--4--3--',
      '2--3--5-',
      '4---3---',
      '5--4----',
      '3-------',
      '3---4-5-',
      '4--3----',
      '3-----4-',
      '5---4-3-',
      '2----3--',
      '--4---5-',
      '4--3----',
      '2-------',
    ],
  },
  day: {
    bpm: 78,
    brightness: 5250,
    breeze: 0.94,
    harmony: [halo, dawn, moon, comet, orbit, earth, halo, comet],
    instruments: ['harp', 'strings', 'cello', 'piano', 'aura', 'crystal', 'flute', 'celesta'],
    melody: [
      '3--4--5-',
      '4---3---',
      '--2-3--4',
      '3---4---',
      '3--5----',
      '4--3--2-',
      '--3-4--5',
      '4-------',
      '5--4--3-',
      '--2-3---',
      '4--3--2-',
      '--3-4---',
      '3--4--5-',
      '4----3--',
      '3---4-3-',
      '2-------',
    ],
  },
  evening: {
    bpm: 57,
    brightness: 2920,
    breeze: 0.79,
    harmony: [earth, moon, halo, orbit, dawn, moon, halo, comet],
    instruments: ['piano', 'cello', 'strings', 'harp', 'aura', 'crystal', 'flute', 'celesta'],
    melody: [
      '4-----3-',
      '2-------',
      '--3--4--',
      '3-------',
      '5---4---',
      '3--2----',
      '3-----4-',
      '3-------',
      '2---3---',
      '4----5--',
      '--4--3--',
      '2-------',
      '3---4---',
      '5--4----',
      '--3--2--',
      '3-------',
    ],
  },
  night: {
    bpm: 48,
    brightness: 2350,
    breeze: 0.73,
    harmony: [moon, halo, earth, dawn, moon, orbit, earth, comet],
    instruments: ['aura', 'crystal', 'cello', 'harp', 'strings', 'celesta', 'flute', 'piano'],
    melody: [
      '4-------',
      '--3---2-',
      '3-------',
      '--------',
      '5-----4-',
      '--3-----',
      '4-------',
      '--3-----',
      '2----3--',
      '4-------',
      '--3-----',
      '2-------',
      '3-----4-',
      '5-------',
      '--4--3--',
      '--------',
    ],
  },
} as const

export function orbitNotes(mix: ScoreMix, step: number, layers: number) {
  const { harmony, melody, instruments, bpm } = skySettings[mix.time]
  const bar = Math.floor(step / 8)
  const slot = step % 8
  const chord = harmony[bar % harmony.length]
  const part = melody[bar % melody.length][slot]
  const duration = 240 / bpm
  const [bass, lead, bow, pluck, pad, bell, flute, crown] = instruments
  const notes: Note[] = []
  const add = (
    instrument: Instrument,
    key: number,
    strength: number,
    seconds: number,
    pan: number,
    delay = 0,
  ) => notes.push({ instrument, key, strength, seconds, pan, delay })

  if (slot === 0) add(bass, chord[0], 0.095, duration + 0.67, -0.15)
  if (part !== '-') {
    const key = chord[Number(part)] - (lead === 'cello' ? 12 : 0)
    const pan = bar % 2 === 0 ? 0.31 : -0.24
    add(
      lead,
      key,
      lead === 'strings' ? 0.048 : 0.08,
      lead === 'crystal' ? 4.1 : duration * 0.85,
      pan,
      0.045,
    )
    // A finite, staggered echo avoids a running feedback loop on mobile.
    if (mix.time === 'night') {
      add('crystal', key, 0.022, 4.4, -pan, 0.79)
      add('crystal', key, 0.009, 3.7, pan, 1.54)
    }
  }
  if (layers >= 1 && slot === 0) add(bow, chord[1], 0.037, duration + 0.29, -0.42, 0.18)
  if (layers >= 2 && (slot === 2 || slot === 5))
    add(pluck, chord[slot === 2 ? 2 : 3], 0.043, 3.2, slot === 2 ? -0.3 : 0.41)
  if (layers >= 3 && slot === 1) add(pad, chord[2], 0.028, duration, 0.34)
  if (layers >= 4 && slot === 6) add(bell, chord[3] + 12, 0.031, 3.8, -0.45)
  if (layers >= 5 && slot === 4) add(flute, chord[4], 0.027, duration * 0.6, 0.18)
  if (layers >= 6 && slot === 3) add(crown, chord[5], 0.032, duration * 0.83, 0.04)
  return notes
}

// Times refer to the same ten seconds as the observatory animation.
// Keep each movement on the audio clock even when the renderer drops frames.
export function orbitReveal(reduced: boolean) {
  const notes: Note[] = []
  const add = (
    instrument: Instrument,
    key: number,
    delay: number,
    strength: number,
    seconds: number,
    pan: number,
  ) => notes.push({ instrument, key, delay, strength, seconds, pan })
  if (reduced) {
    add('piano', 42, 0, 0.095, 1.8, -0.2)
    add('crystal', 73, 0.03, 0.109, 1.8, 0.25)
    add('celesta', 78, 0.19, 0.098, 1.58, -0.12)
    return notes
  }
  // Lights dim, the six windows send their notes to the core.
  add('cello', 42, 0, 0.064, 4, -0.13)
  add('aura', 49, 0.21, 0.045, 3.65, 0.37)
  const beams = [2, 2.45, 2.84, 3.18, 3.46, 3.69]
  skySignature.forEach((key, i) => add('crystal', key, beams[i], 0.104, 3.3, ((i % 3) - 1) * 0.46))
  // The dome parts and the constellation is drawn from left to right.
  add('strings', 47, 4, 0.057, 3.9, -0.36)
  add('strings', 54, 4.12, 0.043, 3.7, 0.25)
  ;[59, 63, 66, 71, 75].forEach((key, i) =>
    add('harp', key, 4.19 + i * 0.24, 0.068, 2.4, 0.12 * i - 0.24),
  )
  add('flute', 68, 5.82, 0.047, 2.18, -0.18)
  ;[73, 68, 65, 61].forEach((key, i) =>
    add('celesta', key, 6.04 + i * 0.39, 0.092, 2.24, 0.33 - 0.23 * i),
  )
  // The stag resolves to the tonic. The background returns on the last chord.
  add('piano', 42, 8, 0.121, 1.96, -0.23)
  add('strings', 58, 8, 0.069, 1.94, 0.25)
  add('crystal', 73, 8.1, 0.113, 1.86, -0.09)
  add('celesta', 78, 8.48, 0.098, 1.47, 0.35)
  return notes
}
