import { cues, recordings, type GlassCue } from './resonance'

interface Voice {
  source: AudioBufferSourceNode
  gain: GainNode
  kind: GlassCue
}

// Store compressed or PCM file bytes before the first gesture. Never start the
// audio device until the player touches a piece, uses the keyboard or enables sound.
export class GlassAudio {
  private enabled = true
  private context?: AudioContext
  private readonly voices = new Set<Voice>()
  private readonly files = new Map<string, Promise<ArrayBuffer | null>>()
  private readonly buffers = new Map<string, Promise<AudioBuffer | null>>()
  private readonly previous = new Map<GlassCue, number>()
  private readonly requests = new Map<GlassCue, symbol>()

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

  unlock(): void {
    if (!this.enabled || typeof window === 'undefined' || document.hidden) return
    try {
      if (!this.context || this.context.state === 'closed') {
        const Constructor =
          window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Constructor) return
        this.context = new Constructor({ latencyHint: 'interactive' })
        document.addEventListener('visibilitychange', this.visibilityChanged)
        this.buffers.clear()
        for (const url of recordings) void this.decode(this.context, url)
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {})
    } catch {
      // The game remains playable if the browser blocks audio.
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on
    if (!on) this.silence()
    else if (typeof window !== 'undefined') {
      for (const url of recordings) void this.read(url)
    }
  }

  play(kind: GlassCue, pieceId = 0): void {
    if (!this.enabled || typeof window === 'undefined' || document.hidden) return
    if (!this.context || this.context.state !== 'running') this.unlock()
    const ctx = this.context
    if (!ctx || ctx.state === 'closed') return

    const { takes, volume, delay } = cues[kind]
    const last = this.previous.get(kind)
    const index = last === undefined ? pieceId % takes.length : (last + 1) % takes.length
    this.previous.set(kind, index)
    // A late load must not play an old turn after seating the same glass.
    this.requests.delete('turn')
    const token = Symbol()
    this.requests.set(kind, token)
    const requestedAt = performance.now()
    const ready = ctx.state === 'running' ? undefined : ctx.resume()
    void Promise.all([this.decode(ctx, takes[index]), ready])
      .then(([buffer]) => {
        if (
          !buffer ||
          ctx !== this.context ||
          ctx.state !== 'running' ||
          this.requests.get(kind) !== token ||
          !this.enabled ||
          document.hidden ||
          performance.now() - requestedAt > 250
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
        gain.connect(ctx.destination)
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
    for (const voice of this.voices) this.stop(voice)
  }

  private visibilityChanged = () => {
    if (document.hidden) this.silence()
  }

  dispose(): void {
    this.silence()
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityChanged)
    }
    const ctx = this.context
    this.context = undefined
    this.buffers.clear()
    this.files.clear()
    this.previous.clear()
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
  }
}
