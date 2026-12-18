// All four settings share a key so notes can ring across a change of scene
// or time of day. The six notes are the opening phrase of VİTRA's Uyanış.
export const signature = [61, 68, 71, 75, 73, 66] as const
export type ScoreMix = {
  page: 'home' | 'collection' | 'gallery' | 'viewer' | 'room' | 'game'
  time: 'morning' | 'day' | 'evening' | 'night'
  progress: number
  masterpiece: boolean
  music: number
  ambience: number
}

// Open voicings in F# major, written from bass to treble. Keep seconds out
// of the low register so the harmonies translate to a small phone speaker.
const tonic = [42, 49, 58, 66, 68, 73]
const firstInversion = [46, 54, 61, 66, 70, 73]
const subdominant = [47, 54, 63, 66, 71, 73]
const dominant = [49, 56, 61, 65, 68, 75]
const suspended = [49, 56, 59, 66, 68, 73]
const relativeMinor = [39, 46, 58, 65, 66, 73]
const mediant = [46, 53, 61, 65, 68, 73]
const supertonic = [44, 51, 59, 66, 68, 75]

// Two eight-bar phrases. Melody entries are indexes into a voicing, and
// a dash lets the previous note ring. The second phrase answers the first.
export const settings = {
  morning: {
    bpm: 71,
    brightness: 4350,
    breeze: 0.98,
    harmony: [
      tonic,
      firstInversion,
      subdominant,
      suspended,
      relativeMinor,
      mediant,
      subdominant,
      dominant,
    ],
    melody: [
      '3--4-5--',
      '4---3---',
      '3--4-5--',
      '4-------',
      '--3-5--4',
      '3---2---',
      '3--5-4--',
      '3---4---',
      '5---4---',
      '--3--4--',
      '5---4-3-',
      '4-------',
      '--5--4--',
      '4---3---',
      '2--3--5-',
      '4-------',
    ],
  },
  day: {
    bpm: 81,
    brightness: 5000,
    breeze: 1.07,
    harmony: [
      subdominant,
      tonic,
      suspended,
      relativeMinor,
      supertonic,
      firstInversion,
      subdominant,
      dominant,
    ],
    melody: [
      '3--4--5-',
      '--5-4---',
      '3-4--5--',
      '4-------',
      '3--4-5--',
      '--5-4-3-',
      '4--5----',
      '--4--3--',
      '4--3--2-',
      '3---4---',
      '--3-4-5-',
      '--5---4-',
      '5---4-3-',
      '4-------',
      '--3--4--',
      '5---4---',
    ],
  },
  evening: {
    bpm: 61,
    brightness: 2850,
    breeze: 0.8,
    harmony: [
      relativeMinor,
      subdominant,
      tonic,
      suspended,
      supertonic,
      mediant,
      subdominant,
      dominant,
    ],
    melody: [
      '5---4---',
      '--3--2--',
      '3---4-5-',
      '4-------',
      '4---3---',
      '--2--3--',
      '4---3---',
      '--4-----',
      '4---5---',
      '4---3-2-',
      '--3--4--',
      '5-------',
      '--4--5--',
      '4---2---',
      '3--4----',
      '3---2---',
    ],
  },
  night: {
    bpm: 51,
    brightness: 1950,
    breeze: 0.67,
    harmony: [
      supertonic,
      relativeMinor,
      subdominant,
      firstInversion,
      relativeMinor,
      mediant,
      subdominant,
      suspended,
    ],
    melody: [
      '3----4--',
      '--4-----',
      '2---3---',
      '--2-----',
      '4----5--',
      '--4-----',
      '3---2---',
      '--------',
      '4-------',
      '--3--2--',
      '3----4--',
      '--3-----',
      '2---4---',
      '--3-----',
      '2----3--',
      '4-------',
    ],
  },
}

export function layersFor(mix: ScoreMix) {
  switch (mix.page) {
    case 'game':
      return Math.max(0, Math.min(4, Math.floor(mix.progress * 4)))
    case 'room':
      return 3
    case 'home':
      return 2
    default:
      return 1
  }
}

export type Instrument = 'piano' | 'strings' | 'harp' | 'crystal'
export type Note = {
  instrument: Instrument
  key: number
  strength: number
  seconds: number
  delay: number
  pan: number
}

// One eighth note at a time. The arrangement can change without starting
// another transport, seeking a file, or resetting the listener's position.
export function notesAt(mix: ScoreMix, step: number): Note[] {
  const { page, time, masterpiece } = mix
  const { harmony, melody, bpm } = settings[time]
  const bar = Math.floor(step / 8)
  const slot = step % 8
  const chord = harmony[bar % harmony.length]
  const part = melody[bar % melody.length][slot]
  const layers = layersFor(mix)
  const room = page === 'room' || (page === 'game' && masterpiece)
  const gallery = page === 'gallery' || page === 'viewer'
  const duration = 240 / bpm
  const notes: Note[] = []
  const add = (
    instrument: Instrument,
    key: number,
    strength: number,
    seconds: number,
    pan: number,
    delay = 0,
  ) => notes.push({ instrument, key, strength, seconds, delay, pan })

  if (slot === 0) {
    add('piano', chord[0], room ? 0.105 : 0.086, duration + 1.5, -0.28)
    if (layers >= 1) {
      add('strings', chord[1], 0.049, duration + 1.8, -0.44)
      add('strings', chord[2], room ? 0.049 : 0.036, duration + 1.3, 0.39, 0.13)
    }
    if (layers >= 3) add('strings', chord[3], 0.029, duration + 1.1, 0.1, 0.26)
    if (layers === 4) add('crystal', chord[3] + 12, 0.023, 4.3, 0.53, 0.39)
  }
  if (slot === 2 || (slot === 6 && !gallery && bar % 2 === 0)) {
    add('piano', chord[slot === 2 ? 1 : 2], 0.048, 3.7, -0.12, 0.016)
  }
  if (part !== '-') {
    const key = chord[Number(part)]
    const gain = (slot === 0 ? 0.117 : 0.091) * (gallery ? 0.8 : 1)
    add(room ? 'crystal' : 'piano', key, gain, 4.1, 0.13, slot === 0 ? 0.041 : 0.009)
  }
  if (layers >= 2 && (slot === 1 || slot === 5 || (slot === 3 && time === 'day'))) {
    const tone = slot === 1 ? 2 : slot === 3 ? 3 : 4
    add('harp', chord[tone], 0.041, 2.6, slot === 1 ? -0.42 : 0.47, 0.026)
  }
  if (layers >= 3 && slot === 7 && bar % 2 === 0) add('crystal', chord[5], 0.041, 3.2, -0.37)
  return notes
}
