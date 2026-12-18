import { renderGlass, SAMPLE_RATE, type GlassCue } from './resonance'

interface Voice {
  source: AudioBufferSourceNode
  gain: GainNode
  kind: GlassCue
}

// İlk dokunuşa kadar ses aygıtı açılmaz. Her oyun ekranı tek bir örnek kullanır.
export class GlassAudio {
  private enabled = true
  private context: AudioContext | undefined
  private resumed: Promise<void> | undefined
  private voices = new Set<Voice>()
  private buffers = new Map<string, AudioBuffer>()
  private sequence = 0
  private generation = 0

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
      }
      if (this.context.state !== 'running') {
        // iOS'ta arama veya sekme değişimi sonrasında yeni bir dokunuş gerekebilir.
        this.resumed = this.context.resume().catch(() => {})
      }
    } catch {
      // Tarayıcı sesi engellese de bulmaca çalışır.
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on
    if (!on) this.silence()
  }

  play(kind: GlassCue, pieceId = 0): void {
    if (!this.enabled || typeof window === 'undefined' || document.hidden) return
    if (!this.context) this.unlock()
    const ctx = this.context
    if (!ctx || ctx.state === 'closed') return
    if (ctx.state === 'running') {
      this.start(ctx, kind, pieceId)
      return
    }
    // Ses engeli uzun sürerse eski hareketlerin sesini topluca çalma.
    const requestedAt = performance.now()
    const generation = this.generation
    void this.resumed?.then(() => {
      if (
        ctx.state === 'running' &&
        generation === this.generation &&
        performance.now() - requestedAt < 140
      ) {
        this.start(ctx, kind, pieceId)
      }
    })
  }

  private start(ctx: AudioContext, kind: GlassCue, pieceId: number): void {
    try {
      const variation = this.sequence++ % 2
      const key = kind + variation
      let buffer = this.buffers.get(key)
      if (!buffer) {
        const samples = renderGlass(kind, variation)
        buffer = ctx.createBuffer(1, samples.length, SAMPLE_RATE)
        buffer.getChannelData(0).set(samples)
        this.buffers.set(key, buffer)
      }

      // Hızlı çevirirken önceki hareketin son tıkırtısını kes. Final, son temasla örtüşebilir.
      for (const voice of this.voices) {
        if (voice.kind === 'turn' || voice.kind === kind) this.stop(voice)
      }
      if (this.voices.size >= 4) this.stop(this.voices.values().next().value!)

      const source = ctx.createBufferSource()
      const gain = ctx.createGain()
      source.buffer = buffer
      const pitch = [0.95, 0.98, 1.08, 1.04, 1.09, 1.02, 1.01, 1.07, 0.99]
      source.playbackRate.value =
        (pitch[pieceId % pitch.length] ?? 1) * (0.984 + 0.032 * Math.random())
      gain.gain.value = 0.9 + 0.1 * Math.random()
      source.connect(gain)
      gain.connect(ctx.destination)
      const voice = { source, gain, kind }
      source.onended = () => {
        this.voices.delete(voice)
        source.disconnect()
        gain.disconnect()
      }
      source.start()
      this.voices.add(voice)
    } catch {
      // Bir ses aygıtı kesintisi oyun akışını değiştirmemeli.
    }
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
    this.generation++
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
    this.resumed = undefined
    this.buffers.clear()
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
  }
}
