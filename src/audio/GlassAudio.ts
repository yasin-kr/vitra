import { cues, peakCurve, recordings, type GlassCue } from './resonance'

import { Score, type ScoreMix } from './Score'
import { windowIndex } from './scoreMusic'

const mediaKey = 'vitra.media.v1'
type AudioSession = { type: string }
function getSession(): AudioSession | undefined {
  try {
    return (navigator as Navigator & { audioSession?: AudioSession }).audioSession
  } catch {
    return undefined
  }
}

function savedMediaMode() {
  try {
    return localStorage.getItem(mediaKey) === '1'
  } catch {
    return false
  }
}

interface Voice {
  source: AudioBufferSourceNode
  gain: GainNode
  kind: GlassCue
}

// Store compressed or PCM file bytes before the first gesture. Never start the
// audio device until the player touches a piece, uses the keyboard or enables sound.
export class GlassAudio {
  private enabled = true
  readonly supportsMediaMode = !!getSession()
  private mediaMode = this.supportsMediaMode && savedMediaMode()
  private previousSession?: string
  private context?: AudioContext
  private score?: Score
  private mix?: ScoreMix
  private effects = 1
  private glass?: GainNode
  private output?: WaveShaperNode
  private resuming?: Promise<void>
  private readonly voices = new Set<Voice>()
  private readonly files = new Map<string, Promise<ArrayBuffer | null>>()
  private readonly buffers = new Map<string, Promise<AudioBuffer | null>>()
  private readonly previous = new Map<GlassCue, number>()
  private readonly requests = new Map<GlassCue, symbol>()
  private cueId = 0

  private read(url: string) {
    const cached = this.files.get(url)
    if (cached) return cached
    const pending = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null)
      .then((data) => {
        if (!data && this.files.get(url) === pending) this.files.delete(url)
        return data
      })
    this.files.set(url, pending)
    return pending
  }

  private decode(ctx: AudioContext, url: string) {
    const cached = this.buffers.get(url)
    if (cached) return cached
    const pending = this.read(url)
      .then((bytes) => {
        // decodeAudioData detaches the supplied ArrayBuffer. Keep the original for recovery.
        if (bytes && ctx === this.context) return ctx.decodeAudioData(bytes.slice(0))
        return null
      })
      .catch(() => null)
      .then((buffer) => {
        if (!buffer && this.buffers.get(url) === pending) {
          this.buffers.delete(url)
          this.files.delete(url)
        }
        return buffer
      })
    this.buffers.set(url, pending)
    return pending
  }

  // iOS may silence Web Audio effects while allowing media through the speaker.
  // Only opt into exclusive playback from the explicit sound check.
  private setMediaMode(on: boolean) {
    if (!this.supportsMediaMode) return
    this.mediaMode = on
    try {
      if (on) localStorage.setItem(mediaKey, '1')
      else localStorage.removeItem(mediaKey)
    } catch {
      // A private tab can keep the preference in memory.
    }
  }

  private applySession(active: boolean) {
    const session = getSession()
    if (!session) return
    try {
      if (active && this.mediaMode && session.type !== 'playback') {
        const previous = session.type
        session.type = 'playback'
        this.previousSession = previous
      } else if (!active && this.previousSession !== undefined) {
        if (session.type === 'playback') session.type = this.previousSession
        this.previousSession = undefined
      }
    } catch {
      // The experimental API can be present but read-only.
    }
  }

  // A single audio clock drives all scenes, including the iris and the final chord.
  private applyMix() {
    const ctx = this.context
    if (!ctx || !this.mix || ctx.state === 'closed') return
    this.glass?.gain.setTargetAtTime?.(this.effects, ctx.currentTime, 0.015)
    if (typeof ctx.createOscillator !== 'function') return
    try {
      if (this.enabled && !this.score && (this.mix.music || this.mix.ambience)) {
        this.score = new Score(ctx)
      }
      this.score?.update(this.enabled ? this.mix : { ...this.mix, music: 0, ambience: 0 })
    } catch {
      // A limited audio implementation can still play decoded contact sounds.
      this.score?.dispose()
      this.score = undefined
    }
  }

  setMix(mix: ScoreMix, effects: number) {
    if (
      !mix.music ||
      (this.mix?.page === 'room' && this.mix.sky && (!mix.sky || mix.page !== 'room'))
    ) {
      this.cueId++
    }
    this.mix = mix
    this.effects = effects
    this.applyMix()
  }

  private cue(index?: number, ocean = this.mix?.ocean, sky = this.mix?.sky, reduced = false) {
    if (!this.enabled || document.hidden || !this.mix?.music) return
    this.unlock()
    const ctx = this.context
    const cue = ++this.cueId
    const at = performance.now()
    const start = () => {
      if (
        cue !== this.cueId ||
        ctx !== this.context ||
        !this.enabled ||
        document.hidden ||
        performance.now() - at > 900
      )
        return
      if (index === undefined) this.score?.reveal(ocean, sky, reduced)
      else this.score?.finish(index)
    }
    if (ctx?.state === 'running') start()
    else void this.resuming?.then(start).catch(() => {})
  }

  // A room can be opened before its scene mix has reached the audio context.
  reveal(
    ocean?: boolean,
    sky?: boolean,
    reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  ) {
    this.cue(undefined, ocean, sky, reduced)
  }
  stopReveal() {
    this.cueId++
    this.score?.stopReveal()
  }
  finish(slug: string) {
    this.cue(windowIndex(slug, this.mix?.ocean, this.mix?.sky))
  }

  testSound(): void {
    if (!this.enabled || typeof document === 'undefined' || document.hidden) return
    this.setMediaMode(true)
    this.unlock()
    this.play('place')
  }

  unlock(): void {
    if (!this.enabled || typeof window === 'undefined' || document.hidden) return
    try {
      if (!this.context || this.context.state === 'closed') {
        const Constructor =
          window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Constructor) return
        this.applySession(true)
        const ctx = new Constructor({ latencyHint: 'interactive' })
        this.score?.dispose()
        this.score = undefined
        this.context = ctx
        this.resuming = undefined
        this.output = ctx.createWaveShaper()
        this.output.curve = peakCurve
        this.output.oversample = '2x'
        this.glass = ctx.createGain()
        this.glass.gain.value = this.effects
        this.glass.connect(ctx.destination)
        this.output.connect(this.glass)
        this.applyMix()
        document.addEventListener('visibilitychange', this.visibilityChanged)
        this.buffers.clear()
        for (const url of recordings) void this.decode(this.context, url)
      } else this.applySession(true)
      if (this.context.state !== 'running' && !this.resuming) {
        // unlock() and play() can run in the same gesture. A later pointerup
        // can retry if the browser left the pointerdown promise pending.
        const pending = this.context.resume().catch(() => {})
        this.resuming = pending
        queueMicrotask(() => {
          if (this.resuming === pending) this.resuming = undefined
        })
      }
    } catch {
      this.applySession(false)
      // The game remains playable if the browser blocks audio.
    }
  }

  setEnabled(on: boolean, prefetch = true): void {
    this.enabled = on
    this.applyMix()
    if (!on) {
      this.setMediaMode(false)
      this.silence()
    } else if (prefetch && typeof window !== 'undefined') {
      for (const url of recordings) void this.read(url)
    }
  }

  play(kind: GlassCue, pieceId = 0): void {
    if (!this.effects || !this.enabled || typeof window === 'undefined' || document.hidden) return
    if (!this.context || this.context.state !== 'running') this.unlock()
    const ctx = this.context
    const output = this.output
    if (!ctx || !output || ctx.state === 'closed') return

    const { takes, volume, delay } = cues[kind]
    const last = this.previous.get(kind)
    const index = last === undefined ? pieceId % takes.length : (last + 1) % takes.length
    this.previous.set(kind, index)
    // Only the latest gesture may start late, except for the final contact
    // which intentionally plays together with the delayed completion ring.
    if (kind !== 'finish') this.requests.clear()
    const token = Symbol()
    this.requests.set(kind, token)
    const requestedAt = performance.now()
    const ready = ctx.state === 'running' ? undefined : this.resuming
    void Promise.all([this.decode(ctx, takes[index]), ready])
      .then(([buffer]) => {
        if (
          !buffer ||
          ctx !== this.context ||
          ctx.state !== 'running' ||
          this.requests.get(kind) !== token ||
          !this.effects ||
          !this.enabled ||
          document.hidden ||
          performance.now() - requestedAt > 1200
        )
          return

        for (const voice of this.voices) {
          if (voice.kind === 'turn' || voice.kind === kind) this.stop(voice)
        }
        if (this.voices.size >= 4) this.stop(this.voices.values().next().value!)
        const source = ctx.createBufferSource()
        const gain = ctx.createGain()
        source.buffer = buffer
        gain.gain.value = volume
        source.connect(gain)
        gain.connect(output)
        const voice = { source, gain, kind }
        source.onended = () => {
          this.voices.delete(voice)
          source.disconnect()
          gain.disconnect()
        }
        source.start(ctx.currentTime + delay)
        this.voices.add(voice)
      })
      .catch(() => {}) // Audio device went away or playback was denied.
  }

  private stop(voice: Voice): void {
    this.voices.delete(voice)
    const ctx = this.context
    if (!ctx || ctx.state === 'closed') return
    const { gain, source } = voice
    const now = ctx.currentTime
    gain.gain.setValueAtTime(gain.gain.value, now)
    gain.gain.linearRampToValueAtTime(0, now + 0.014)
    source.stop(now + 0.015)
  }

  private silence(): void {
    this.requests.clear()
    this.stopReveal()
    for (const voice of this.voices) this.stop(voice)
    this.applySession(false)
  }

  private visibilityChanged = () => {
    if (document.hidden) this.silence()
    else if (this.context && this.enabled) this.unlock()
  }

  dispose(): void {
    this.silence()
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityChanged)
    }
    const ctx = this.context
    this.score?.dispose()
    this.score = undefined
    this.glass?.disconnect?.()
    this.glass = undefined
    this.context = undefined
    this.resuming = undefined
    this.output?.disconnect()
    this.output = undefined
    this.buffers.clear()
    this.files.clear()
    this.previous.clear()
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
  }
}
