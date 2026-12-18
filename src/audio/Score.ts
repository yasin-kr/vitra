import {
  notesAt,
  oceanSignature,
  profileFor,
  signature,
  type Instrument,
  type Note,
  type ScoreMix,
} from './scoreMusic'
import { orbitReveal, skySignature } from './orbit'
export type { ScoreMix } from './scoreMusic'

// The hammer and the upper string modes decay faster than the soundboard.
// Each voice uses the browser's band-limited tables instead of running a
// sample-generation loop on the UI thread while someone is dragging glass.
const harmonics = {
  conch: [1, 0.51, 0.29, 0.13, 0.031, 0.019],
  piano: [1, 0.52, 0.19, 0.055, 0.04, 0.011],
  hammer: [0.46, 0.74, 0.58, 0.33, 0.25, 0.13, 0.04, 0.055, 0.019],
  strings: [1, 0.36, 0.24, 0.13, 0.082, 0.059, 0.039, 0.025, 0.013],
  harp: [1, 0.24, 0.32, 0.028, 0.115, 0.03, 0.04],
  crystal: [1, 0.053, 0.022, 0.06, 0.004, 0.012],
  cello: [1, 0.68, 0.52, 0.23, 0.18, 0.112, 0.054, 0.044, 0.026, 0.011],
  celesta: [1, 0.076, 0.35, 0.013, 0.11, 0.004, 0.031],
  flute: [1, 0.094, 0.19, 0.031, 0.043, 0.017],
  aura: [1, 0.23, 0.11, 0.051, 0.024, 0.016],
}

function wave(ctx: AudioContext, partials: number[]) {
  const imag = Float32Array.of(0, ...partials)
  return ctx.createPeriodicWave(new Float32Array(imag.length), imag)
}

function gain(ctx: AudioContext, level: number, target: AudioNode) {
  const bus = ctx.createGain()
  bus.gain.value = level
  bus.connect(target)
  return bus
}

// Small, decorrelated stereo buffers, built once per context. A short dark
// impulse adds early reflections to the longer releases of the instruments.
function noise(ctx: AudioContext, impulse: boolean) {
  const rate = impulse ? ctx.sampleRate : 12000
  const buffer = ctx.createBuffer(2, Math.round(rate * (impulse ? 0.92 : 3.73)), rate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let damped = 0
    let decay = 1
    const factor = Math.exp(-6.8 / data.length)
    for (let i = 0; i < data.length; i++) {
      const input = Math.random() * 2 - 1
      if (impulse) {
        damped = 0.64 * damped + 0.36 * input
        data[i] = damped * decay * Math.min(1, Math.max(0, (i / rate - 0.019) * 40))
        decay *= factor
      } else {
        data[i] = input
      }
    }
  }
  return buffer
}

function fade(param: AudioParam, value: number, now: number, seconds: number) {
  param.setTargetAtTime(value, now, seconds)
}

function reflectionsFor({ sky, ocean, page, time }: ScoreMix) {
  if (sky && time === 'night') return 0.59
  if (sky) return page === 'room' ? 0.47 : 0.3
  if (ocean) return page === 'room' ? 0.58 : 0.39
  return page === 'room' ? 0.45 : page === 'game' ? 0.19 : 0.27
}

export class Score {
  private mix?: ScoreMix
  private readonly waves = new Map<keyof typeof harmonics, PeriodicWave>()
  private readonly music: GainNode
  private readonly ambience: GainNode
  private readonly backing: GainNode
  private readonly colour: BiquadFilterNode
  private readonly room: ConvolverNode
  private readonly reflections: GainNode
  private readonly breeze: BiquadFilterNode
  private readonly wind: GainNode
  private air?: AudioBuffer
  private loop?: AudioBufferSourceNode
  private readonly sources = new Set<AudioScheduledSourceNode>()
  private skyCue?: { bus: GainNode; voices: Set<AudioScheduledSourceNode> }
  private timer?: ReturnType<typeof setTimeout>
  private next = 0
  private step = 0
  private barTime?: ScoreMix['time']
  private cueReady = 0
  private nextBird = 0
  private nextBubbles = 0
  private disposed = false

  constructor(
    private readonly ctx: AudioContext,
    destination: AudioNode = ctx.destination,
  ) {
    this.music = gain(ctx, 0, destination)
    this.ambience = gain(ctx, 0, destination)
    this.colour = ctx.createBiquadFilter()
    this.colour.type = 'lowpass'
    this.colour.Q.value = -0.7
    this.colour.frequency.value = 3200
    this.colour.connect(this.music)
    this.backing = gain(ctx, 1, this.colour)
    this.reflections = gain(ctx, 0.22, this.music)
    this.room = ctx.createConvolver()
    this.colour.connect(this.room)
    this.room.connect(this.reflections)
    this.wind = gain(ctx, 0, this.ambience)
    this.breeze = ctx.createBiquadFilter()
    this.breeze.type = 'lowpass'
    this.breeze.Q.value = -2
    this.breeze.connect(this.wind)
    ctx.addEventListener('statechange', this.sync)
    globalThis.document?.addEventListener('visibilitychange', this.sync)
  }

  update(mix: ScoreMix) {
    if (this.disposed) return
    if (this.mix?.sky && this.mix.page === 'room' && (!mix.sky || mix.page !== 'room')) {
      this.stopReveal()
    }
    if (!!mix.ocean !== !!this.mix?.ocean || !!mix.sky !== !!this.mix?.sky) {
      // Don't wait for the next half-bar to submerge the outdoor wind.
      const now = this.ctx.currentTime
      this.breeze.frequency.cancelScheduledValues(now)
      fade(this.breeze.frequency, mix.sky ? 490 : mix.ocean ? 270 : 640, now, 0.34)
      this.nextBubbles = now + 1.2
    }
    this.mix = mix
    this.sync()
  }

  private active() {
    return !this.disposed && this.ctx.state === 'running' && !globalThis.document?.hidden
  }

  private sync = () => {
    const mix = this.mix
    if (!mix || this.disposed) return
    const now = this.ctx.currentTime
    const playing = this.active()
    const music = playing ? mix.music : 0
    const ambience = playing ? mix.ambience : 0
    if (!music) this.stopReveal()
    const profile = profileFor(mix)
    const room = mix.page === 'room'
    const game = mix.page === 'game'
    fade(this.music.gain, music * (game ? 0.82 : 1), now, music ? 0.19 : 0.012)
    fade(this.ambience.gain, ambience * (game ? 0.65 : 1), now, ambience ? 0.25 : 0.012)
    fade(this.reflections.gain, reflectionsFor(mix), now, 0.74)
    fade(this.colour.frequency, profile.brightness * (room ? 0.84 : 1), now, 1.2)
    fade(this.wind.gain, profile.breeze * (mix.ocean ? 0.084 : room ? 0.038 : 0.061), now, 1)
    if (music && !this.room.buffer) this.room.buffer = noise(this.ctx, true)
    if (ambience && !this.loop) {
      this.air ??= noise(this.ctx, false)
      this.loop = this.ctx.createBufferSource()
      this.loop.buffer = this.air
      this.loop.loop = true
      this.loop.connect(this.breeze)
      this.loop.start()
      this.nextBird = now + 2 + Math.random() * 4
    } else if (!ambience && this.loop) {
      const old = this.loop
      old.onended = () => old.disconnect()
      old.stop(now + 0.08)
      this.loop = undefined
    }
    if (!music && !ambience) {
      clearTimeout(this.timer)
      this.timer = undefined
      for (const source of this.sources) source.stop(now + 0.08)
      return
    }
    if (this.timer === undefined) {
      this.next = now + 0.046
      this.tick()
    }
  }

  // Schedule on the audio clock, waking once per eighth note. If the device
  // sleeps, continue where it left off without rushing through missed bars.
  private tick = () => {
    this.timer = undefined
    const mix = this.mix
    if (!mix || !this.active()) return
    const now = this.ctx.currentTime
    const at = Math.max(now + 0.016, this.next)
    // Let the current harmony resolve before changing key voicing or tempo.
    // The ambience, low-pass and scene gains are already fading in sync().
    if (!this.barTime || this.step % 8 === 0) this.barTime = mix.time
    const arrangement = this.barTime === mix.time ? mix : { ...mix, time: this.barTime }
    if (mix.music) {
      for (const note of notesAt(arrangement, this.step)) this.play(note, at, this.backing)
    }
    if (mix.ambience && mix.sky) {
      // Slow pressure changes in the dome. Reuse the filtered air loop
      // without bringing the birds or submarine swells into the observatory.
      if (this.step % 8 === 0) {
        const cutoff = this.step % 16 ? 320 : 690
        fade(this.breeze.frequency, cutoff, at, 2.1)
      }
    } else if (mix.ambience && mix.ocean) {
      // One filtered stereo bed for both shore and reef. A changing cutoff
      // gives each swell a different crest without another loop or timer.
      if (this.step % 4 === 0) {
        const crest = this.step % 8 === 0
        const cutoff = crest ? 420 : 145
        fade(this.breeze.frequency, cutoff * (0.8 + Math.random() * 0.42), at, crest ? 0.92 : 1.6)
      }
      if (at >= this.nextBubbles) {
        this.bubbles(at)
        this.nextBubbles = at + 8 + Math.random() * 12
      }
    } else if (mix.ambience) {
      const daylight = mix.time === 'day' || mix.time === 'morning'
      const outdoors =
        mix.page === 'home' || mix.page === 'collection' || mix.page === 'collections'
      if (this.step % 4 === 0) {
        const cutoff = mix.page === 'room' ? 260 : outdoors ? 960 : 480
        fade(this.breeze.frequency, cutoff * (0.63 + Math.random() * 0.67), at, 1.3)
      }
      if (outdoors && daylight && at >= this.nextBird) {
        this.bird(at)
        this.nextBird = at + (mix.time === 'morning' ? 14 : 31) + Math.random() * 24
      }
    }
    const beat = 30 / profileFor(arrangement).bpm
    this.next = at + beat * (this.step % 2 ? 0.978 : 1.022)
    this.step++
    this.timer = setTimeout(this.tick, Math.max(40, (this.next - now - 0.22) * 1000))
  }

  private voice(target: AudioNode, pan: number) {
    const ctx = this.ctx
    const source = ctx.createOscillator()
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    stereo.connect(target)
    const volume = gain(ctx, 0, stereo)
    source.connect(volume)
    this.sources.add(source)
    const skyCue = this.skyCue?.bus === target ? this.skyCue : undefined
    skyCue?.voices.add(source)
    source.onended = () => {
      source.disconnect()
      volume.disconnect()
      stereo.disconnect()
      this.sources.delete(source)
      if (skyCue && skyCue.voices.delete(source) && !skyCue.voices.size) {
        skyCue.bus.disconnect()
        if (this.skyCue === skyCue) this.skyCue = undefined
      }
    }
    return { source, envelope: volume.gain }
  }

  private bubbles(at: number) {
    const pan = Math.random() * 1.2 - 0.6
    const base = 530 + Math.random() * 330
    const count = Math.random() > 0.5 ? 3 : 2
    let t = at
    for (let i = 0; i < count; i++) {
      const { source, envelope } = this.voice(this.ambience, pan + 0.08 * i)
      const hz = base * (1 + 0.19 * i + Math.random() * 0.25)
      const length = 0.11 + Math.random() * 0.06
      source.frequency.setValueAtTime(hz, t)
      source.frequency.exponentialRampToValueAtTime(hz * 1.22, t + length * 0.45)
      envelope.setValueAtTime(0, t)
      envelope.linearRampToValueAtTime(0.013 / (1 + i * 0.4), t + 0.011)
      envelope.exponentialRampToValueAtTime(0.00001, t + length)
      source.start(t)
      source.stop(t + length)
      t += 0.082 + Math.random() * 0.21
    }
  }

  private bird(at: number) {
    const pan = Math.random() * 1.4 - 0.7
    const hz = 1840 + Math.random() * 620
    for (const [delay, rate, length] of [
      [0, 1, 0.14],
      [0.18, 1.09, 0.092],
      [0.31, 0.92, 0.16],
    ]) {
      const t = at + delay
      const { source, envelope } = this.voice(this.ambience, pan)
      source.frequency.setValueAtTime(hz * rate, t)
      source.frequency.exponentialRampToValueAtTime(hz * rate * 1.23, t + length * 0.34)
      source.frequency.exponentialRampToValueAtTime(hz * rate * 0.85, t + length)
      envelope.setValueAtTime(0, t)
      envelope.linearRampToValueAtTime(0.009, t + 0.024)
      envelope.exponentialRampToValueAtTime(0.00001, t + length)
      source.start(t)
      source.stop(t + length)
    }
  }

  private play(note: Note, at: number, target: AudioNode) {
    const { instrument, strength, seconds, key, pan } = note
    const hz = 440 * 2 ** ((key - 69) / 12)
    const start = at + note.delay + Math.random() * 0.008
    const level = strength * (0.92 + Math.random() * 0.15)
    const bowed = instrument === 'strings'
    const tone = (
      table: keyof typeof harmonics,
      ratio: number,
      volume: number,
      length: number,
      offset: number,
    ) => {
      const { source, envelope } = this.voice(target, pan + offset)
      let timbre = this.waves.get(table)
      if (!timbre) {
        timbre = wave(this.ctx, harmonics[table])
        this.waves.set(table, timbre)
      }
      source.setPeriodicWave(timbre)
      source.frequency.value = hz * ratio
      envelope.setValueAtTime(0, start)
      if (table === 'conch') {
        // A round, breath-led bass with a small pitch scoop and a long swell.
        // The second and third partials carry its pitch on phone speakers.
        source.detune.setValueAtTime(-10, start)
        source.detune.linearRampToValueAtTime(1.5, start + 0.3)
        source.detune.linearRampToValueAtTime(-3, start + length)
        envelope.linearRampToValueAtTime(volume * 0.8, start + 0.21)
        envelope.linearRampToValueAtTime(volume, start + length * 0.31)
        envelope.linearRampToValueAtTime(volume * 0.61, start + length * 0.64)
        envelope.linearRampToValueAtTime(0, start + length)
      } else if (table === 'cello' || table === 'flute' || table === 'aura') {
        const swell = start + Math.min(table === 'aura' ? 0.48 : 0.19, length * 0.24)
        source.detune.setValueAtTime(table === 'cello' ? -8 : -2, start)
        source.detune.linearRampToValueAtTime(1.8, swell)
        source.detune.linearRampToValueAtTime(-2, start + length)
        envelope.linearRampToValueAtTime(volume, swell)
        envelope.linearRampToValueAtTime(volume * 0.66, start + length * 0.62)
        envelope.linearRampToValueAtTime(0, start + length)
      } else if (bowed) {
        const peak = start + length * 0.33
        source.detune.setValueAtTime(-3, start)
        source.detune.linearRampToValueAtTime(2, peak)
        source.detune.linearRampToValueAtTime(-1, start + length)
        envelope.linearRampToValueAtTime(volume, peak)
        envelope.linearRampToValueAtTime(volume * 0.72, start + length * 0.63)
        envelope.linearRampToValueAtTime(0, start + length)
      } else {
        const attack = table === 'hammer' ? 0.003 : table === 'crystal' ? 0.025 : 0.009
        envelope.linearRampToValueAtTime(volume, start + attack)
        envelope.exponentialRampToValueAtTime(volume * 0.001, start + length)
      }
      source.start(start)
      source.stop(start + length)
    }
    tone(instrument, 1, level, seconds, 0)
    if (bowed) tone('strings', 1.0038, level * 0.62, seconds * 0.96, 0.22)
    if (instrument === 'piano') {
      tone('piano', 1.0016, level * 0.41, seconds * 0.85, -0.09)
      tone('hammer', 1.0043, level * 0.38, 0.47, 0.08)
    }
    if (instrument === 'harp') tone('hammer', 2.006, level * 0.42, 0.73, 0.12)
    if (instrument === 'crystal') tone('crystal', 2.708, level * 0.16, seconds * 0.32, -0.18)
  }

  private flourish(full: boolean, index: number, ocean = this.mix?.ocean) {
    const now = this.ctx.currentTime
    if (!this.active() || !this.mix?.music || now < this.cueReady) return
    // Repeated taps must not stack multiple copies of the entire fanfare.
    this.cueReady = now + (full ? 2.5 : 0.15)
    const start = now + (full ? 0.036 : 0.35)
    const cue = (
      instrument: Instrument,
      key: number,
      delay: number,
      strength: number,
      seconds: number,
      pan: number,
    ) => this.play({ instrument, key, delay, strength, seconds, pan }, start, this.colour)
    const duck = this.backing.gain
    duck.cancelScheduledValues(now)
    fade(duck, 0.19, now, 0.12)
    fade(duck, 1, start + (full ? 3.3 : 1.48), 0.68)
    if (this.mix.sky && !full) {
      cue('crystal', skySignature[index] ?? 78, 0, 0.135, 3.2, -0.24)
      cue('celesta', 73, 0.18, 0.086, 2.9, 0.31)
      cue('cello', 42, 0.1, 0.071, 2.7, -0.06)
      return
    }
    if (ocean) {
      if (full) {
        const timing = [0, 0.24, 0.53, 0.96, 1.31, 1.72]
        oceanSignature.forEach((key, i) =>
          cue('crystal', key, timing[i], 0.145, 4.2, i % 2 ? 0.25 : -0.25),
        )
        cue('conch', 39, 0, 0.08, 3.7, -0.11)
        cue('strings', 46, 0.09, 0.051, 3.2, 0.25)
        ;[63, 68, 70, 73, 75].forEach((key, i) =>
          cue('harp', key, 1.82 + i * 0.124, 0.078, 3.3, 0.1 * (i - 2)),
        )
      } else {
        cue('crystal', oceanSignature[index] ?? 75, 0, 0.183, 4.9, 0)
      }
      const resolution = full ? 2.31 : 0.19
      cue('harp', 39, resolution, 0.108, 4.3, -0.25)
      cue('conch', 58, resolution, 0.053, 3.5, 0.16)
      return
    }
    if (full) {
      const timing = [0, 0.23, 0.431, 0.644, 1.018, 1.354]
      signature.forEach((key, i) =>
        cue('crystal', key, timing[i], 0.154, 3.6, i % 2 ? 0.22 : -0.22),
      )
      cue('strings', 44, 0, 0.086, 2.25, -0.31)
      cue('strings', 51, 0, 0.061, 2.19, 0.3)
      ;[70, 73, 78, 80, 85].forEach((key, i) =>
        cue('harp', key, 1.478 + i * 0.134, 0.072, 2.8, 0.15),
      )
    } else {
      cue('crystal', signature[index] ?? 78, 0, 0.197, 4.9, 0)
    }
    const resolution = full ? 2.037 : 0.18
    cue('piano', 42, resolution, 0.12, 4.1, -0.23)
    cue('strings', 49, resolution - 0.16, 0.069, 3.4, 0.32)
    if (full) cue('piano', 73, resolution, 0.113, 4.3, 0.11)
  }

  finish(index: number) {
    this.flourish(false, index)
  }

  reveal(ocean?: boolean, sky = this.mix?.sky, reduced = false) {
    if (!sky) return this.flourish(true, 0, ocean)
    if (!this.active() || !this.mix?.music || this.skyCue) return
    const now = this.ctx.currentTime
    const start = now + 0.035
    const backing = this.backing.gain
    backing.cancelScheduledValues(now)
    fade(backing, 0.12, now, reduced ? 0.08 : 0.33)
    fade(backing, 1, start + (reduced ? 1.15 : 8.85), 0.53)
    const bus = gain(this.ctx, 1, this.colour)
    this.skyCue = { bus, voices: new Set() }
    for (const note of orbitReveal(reduced)) this.play(note, start, bus)
  }

  stopReveal() {
    const cue = this.skyCue
    if (!cue) return
    this.skyCue = undefined
    const now = this.ctx.currentTime
    fade(cue.bus.gain, 0, now, 0.012)
    for (const source of cue.voices) source.stop(now + 0.075)
    this.backing.gain.cancelScheduledValues(now)
    fade(this.backing.gain, 1, now, 0.13)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    clearTimeout(this.timer)
    this.ctx.removeEventListener('statechange', this.sync)
    globalThis.document?.removeEventListener('visibilitychange', this.sync)
    for (const source of this.sources) source.stop()
    this.sources.clear()
    this.skyCue?.bus.disconnect()
    this.skyCue = undefined
    this.waves.clear()
    this.loop?.stop()
    this.loop?.disconnect()
    this.room.disconnect()
    this.colour.disconnect()
    this.music.disconnect()
    this.ambience.disconnect()
  }
}
