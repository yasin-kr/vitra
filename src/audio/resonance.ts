// Tek seferlik örnekler çevrimdışı hesaplanır. Ardışık dokunuşlarda yeniden sentezlenmez.
export const SAMPLE_RATE = 32000
const cues = {
  turn: [0.48, 0.089],
  place: [0.57, 0.196],
  finish: [1.6, 0.097],
  hint: [0.64, 0.089],
  undo: [0.32, 0.081],
  return: [0.25, 0.055],
} as const

export type GlassCue = keyof typeof cues

// Frekans (Hz), darbenin bu moda aktardığı ağırlık, 60 dB sönüm süresi (s).
// Camın düzensiz kenarları ve ahşap yüzey farklı hızlarda sönümlenir.
type Mode = readonly [number, number, number]
const glass: Mode[] = [
  [865, 0.29, 0.09],
  [1487, 0.68, 0.29],
  [1524, -0.34, 0.23],
  [2391, 0.74, 0.17],
  [3108, -0.41, 0.19],
  [4285, 0.39, 0.125],
  [5682, 0.23, 0.088],
  [7050, -0.15, 0.051],
  [8947, 0.098, 0.031],
]
const surface: Mode[] = [
  [201, 0.76, 0.093],
  [346, 0.81, 0.083],
  [491, -0.62, 0.059],
  [723, 0.51, 0.034],
  [1319, 0.38, 0.023],
  [2182, -0.29, 0.017],
  [3231, 0.17, 0.012],
]

export function renderGlass(cue: GlassCue, variation = 0) {
  const [length, peak] = cues[cue]
  const samples = new Float32Array(Math.round(length * SAMPLE_RATE))
  let seed = 4729 + variation * 1871
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }

  // Darbeden sonra her fiziksel mod, bağımsız sönümlü bir rezonatör gibi titreşir.
  function strike(modes: Mode[], at: number, weight: number, pitch: number, sustain: number) {
    const start = Math.round(at * SAMPLE_RATE)
    for (const [hz, amplitude, seconds] of modes) {
      const omega = (2 * Math.PI * hz * pitch * (1 + 0.006 * noise())) / SAMPLE_RATE
      const decayTime = SAMPLE_RATE * seconds * sustain
      const r = Math.exp(-6.90776 / decayTime)
      const a = 2 * r * Math.cos(omega)
      const b = r * r
      const stop = Math.min(samples.length, start + Math.round(decayTime))
      let last = 0
      let current = weight * amplitude * Math.sin(omega) * (1 + noise() * 0.11)
      for (let i = start; i < stop; i++) {
        samples[i] = samples[i]! + current
        const next = a * current - b * last
        last = current
        current = next
      }
    }
  }

  // Sürtünme dokusu. İki bant arasındaki fark, alçak frekans uğultusunu ve tizi keser.
  function brush(at: number, duration: number, weight: number, brightness = 0.37) {
    const start = Math.round(at * SAMPLE_RATE)
    const count = Math.round(duration * SAMPLE_RATE)
    let fast = 0
    let slow = 0
    let roughness = 0
    for (let j = 0; j < count; j++) {
      const t = j / count
      fast += (noise() - fast) * brightness
      slow += (fast - slow) * 0.07
      roughness = 0.993 * roughness + 0.068 * noise()
      const envelope = 16 * t * t * (1 - t) * (1 - t)
      samples[start + j] = samples[start + j]! + (fast - slow) * weight * envelope * (1 + roughness)
    }
  }

  switch (cue) {
    case 'turn':
      strike(surface, 0, 0.48, 1.12, 0.57)
      strike(glass, 0.002, 0.14, 1.1, 0.27)
      brush(0, 0.287, 0.32, 0.19)
      brush(0.078, 0.19, 0.083)
      strike(surface, 0.31, 0.29, 1.55, 0.52)
      strike(glass, 0.311, 0.12, 0.96, 0.36)
      break
    case 'place':
      strike(surface, 0, 0.82, 0.94, 1.34)
      brush(0, 0.017, 0.37, 0.67)
      strike(glass, 0.0022, 0.68, 0.93, 1.05)
      strike(glass, 0.007, 0.35, 1.12, 0.76)
      strike(surface, 0.024, 0.28, 1.32, 0.7)
      strike(glass, 0.026, 0.21, 1.03, 0.67)
      break
    case 'finish':
      // Son camın temasından sonra, eşit aralıklarla çalınmayan hafif yansımalar.
      brush(0.026, 0.83, 0.022, 0.24)
      for (let i = 0; i < 13; i++) {
        const t = 0.133 + 0.042 * i + 0.024 * noise()
        const gain = 0.088 * (1 - i / 17)
        strike(glass, t, gain, 0.91 + noise() * 0.29, 2.15 + noise() * 0.53)
      }
      break
    case 'hint':
      brush(0, 0.32, 0.058)
      strike(glass, 0.026, 0.17, 0.77, 1.45)
      strike(glass, 0.047, 0.095, 0.93, 0.91)
      break
    case 'return':
    case 'undo':
      brush(0, 0.16, 0.33, 0.23)
      strike(surface, 0.041, 0.79, 0.94, 0.93)
      if (cue === 'undo') strike(glass, 0.009, 0.26, 0.79, 0.52)
      break
  }

  // Yakın yüzeylerden ilk yansımalar. Ters sırada ekleyerek geri beslemeyi önle.
  let highest = 0
  for (let i = samples.length - 1; i >= 0; i--) {
    const reflected =
      samples[i]! +
      0.13 * (samples[i - 209] ?? 0) -
      0.088 * (samples[i - 353] ?? 0) +
      0.063 * (samples[i - 604] ?? 0) +
      0.039 * (samples[i - 1106] ?? 0)
    samples[i] = reflected
    highest = Math.max(highest, Math.abs(reflected))
  }

  const scale = peak / Math.max(highest, 0.001)
  for (let i = 0; i < samples.length; i++) samples[i] = samples[i]! * scale
  return samples
}
