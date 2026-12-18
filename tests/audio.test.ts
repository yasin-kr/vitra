import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GlassAudio } from '../src/audio/GlassAudio'
import { cues, recordings, peakCurve } from '../src/audio/resonance'

describe('Cam kayıtları', () => {
  it('dokuz kayıt tek kanallı, kısa, kesintisiz ve güvenli seviyede', () => {
    expect(recordings.size).toBe(9)
    for (const url of recordings) {
      const buffer = readFileSync(
        new URL('../src/audio/' + url.split('/').at(-1)!.split('?')[0], import.meta.url),
      )
      expect(buffer.toString('ascii', 0, 4)).toEqual('RIFF')
      expect(buffer.toString('ascii', 8, 12)).toEqual('WAVE')
      expect(buffer.readUInt16LE(22)).toBe(1)
      expect(buffer.readUInt32LE(24)).toBe(32000)
      expect(buffer.readUInt16LE(34)).toBe(16)
      const samples = new Int16Array(
        buffer.buffer,
        buffer.byteOffset + 44,
        (buffer.length - 44) / 2,
      )
      const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0) / 32768
      expect(peak).toBeGreaterThan(0.04)
      expect(peak).toBeLessThan(0.45)
      expect(samples[0]).toEqual(0)
      expect(samples.at(-1)).toEqual(0)
      expect(samples.length).toBeLessThan(64000)
      if (url.includes('turn-') || url.includes('place-')) {
        expect(samples.slice(0, 480).some((v) => Math.abs(v) > 400)).toBe(true)
      }
    }
  })
  it('dönüş ve yerleşmede üçer ayrı kayıt var, final son teması bekler', () => {
    expect(new Set([...cues.turn.takes, ...cues.place.takes]).size).toBe(6)
    expect(cues.finish.delay).toBeGreaterThan(0.15)
  })
  it('çıkış düşük sesleri değiştirmeden üst üste gelen en yüksek darbeleri sınırlar', () => {
    expect(cues.turn.volume).toBeCloseTo(10 ** (7 / 20))
    expect(cues.place.volume).toBeCloseTo(10 ** (5.5 / 20))
    expect(peakCurve[1024]).toBe(-0.5)
    expect(peakCurve[2048]).toBe(0)
    expect(peakCurve[3072]).toBe(0.5)
    expect(peakCurve.every((x, i) => Math.abs(x) < 0.82 && (!i || x >= peakCurve[i - 1]))).toBe(
      true,
    )
  })
})

function playerFixture() {
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const start = vi.fn()
  const stop = vi.fn()
  const close = vi.fn(async () => {})
  const connect = vi.fn()
  const output = { connect, disconnect: vi.fn(), curve: null, oversample: 'none' }
  const audio = { state: 'running' }
  const resume = vi.fn(async () => {
    audio.state = 'running'
  })
  const decode = vi.fn(async (b: ArrayBuffer) => ({ url: new TextDecoder().decode(b) }))
  const fetchAudio = vi.fn(async (url: string) => ({
    ok: true,
    arrayBuffer: async () => new TextEncoder().encode(url).buffer,
  }))
  class TestContext {
    get state() {
      return audio.state
    }
    resume = resume
    createWaveShaper = () => output
    currentTime = 0
    close = close
    decodeAudioData = decode
    createBufferSource = () => ({
      buffer: { url: '' },
      start(this: { buffer: { url: string } }, time: number) {
        start(this.buffer.url, time)
      },
      stop,
      connect,
    })
    createGain = () => ({
      gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
      connect,
    })
  }
  vi.stubGlobal('fetch', fetchAudio)
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', { AudioContext: TestContext })
  const player = new GlassAudio()
  return { player, doc, fetchAudio, start, stop, close, decode, connect, output, audio, resume }
}
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('GlassAudio', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('yalnızca ses denemesi medya moduna geçer, arka planda ve sessizde önceki moda döner', async () => {
    const audioSession = { type: 'ambient' }
    vi.stubGlobal('navigator', { audioSession })
    const { player, start, doc } = playerFixture()
    player.unlock()
    expect(audioSession.type).toBe('ambient')
    player.testSound()
    expect(audioSession.type).toBe('playback')
    await settle()
    expect(start).toHaveBeenCalledWith(cues.place.takes[0], 0)
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(audioSession.type).toBe('ambient')
    doc.hidden = false
    player.unlock()
    expect(audioSession.type).toBe('playback')
    player.setEnabled(false)
    expect(audioSession.type).toBe('ambient')
    player.setEnabled(true)
    player.unlock()
    expect(audioSession.type).toBe('ambient')
    player.dispose()
  })

  it('medya tercihini sonraki oturumda ilk hareketi bekleyerek uygular', () => {
    const audioSession = { type: 'auto' }
    vi.stubGlobal('navigator', { audioSession })
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key),
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    })
    const { player } = playerFixture()
    player.testSound()
    player.dispose()
    const next = new GlassAudio()
    next.setEnabled(true)
    expect(audioSession.type).toBe('auto')
    next.unlock()
    expect(audioSession.type).toBe('playback')
    next.setEnabled(false)
    next.dispose()
    expect(store.size).toBe(0)
    expect(audioSession.type).toBe('auto')
  })

  it('medya modu desteklenmese veya değiştirilemese de deneme kaydı çalar', async () => {
    for (const audioSession of [undefined, Object.freeze({ type: 'auto' })]) {
      vi.stubGlobal('navigator', { audioSession })
      const { player, start } = playerFixture()
      player.testSound()
      await settle()
      expect(start).toHaveBeenCalledWith(cues.place.takes[0], 0)
      player.dispose()
    }
  })

  it('ilk ses 250 ms sonra hazır olsa da çalar ve ortak çıkıştan geçer', async () => {
    const { player, start, connect, output } = playerFixture()
    const time = vi.spyOn(performance, 'now').mockReturnValue(0)
    player.play('turn')
    time.mockReturnValue(470)
    await settle()
    expect(start).toHaveBeenCalledOnce()
    expect(connect).toHaveBeenCalledWith(output)
    expect(output.curve).toBe(peakCurve)
    expect(output.oversample).toBe('2x')
    player.dispose()
  })

  it('birden çok başlatma isteğini birleştirir ve sonraki dokunuşta kesintiden döner', async () => {
    const { player, start, audio, resume } = playerFixture()
    audio.state = 'suspended'
    resume.mockRejectedValueOnce(new Error('gesture required'))
    player.unlock()
    player.play('turn')
    await settle()
    expect(resume).toHaveBeenCalledOnce()
    expect(start).not.toHaveBeenCalled()
    audio.state = 'interrupted'
    player.unlock()
    player.play('place')
    await settle()
    expect(resume).toHaveBeenCalledTimes(2)
    expect(start.mock.calls).toEqual([[cues.place.takes[0], 0]])
    player.dispose()
  })

  it('askıda kalan bir izin isteği sonraki dokunuşu engellemez', async () => {
    const { player, start, audio, resume } = playerFixture()
    audio.state = 'suspended'
    let resolve!: () => void
    resume.mockReturnValueOnce(
      new Promise<void>((ok) => {
        resolve = ok
      }),
    )
    player.play('turn')
    await settle()
    player.play('place')
    resolve()
    await settle()
    expect(resume).toHaveBeenCalledTimes(2)
    expect(start.mock.calls).toEqual([[cues.place.takes[0], 0]])
    player.dispose()
  })

  it('kayıtları önceden getirir, ilk işlemde çözer ve bir daha indirmez', async () => {
    const { player, fetchAudio, start, decode } = playerFixture()
    player.setEnabled(true)
    expect(fetchAudio).toHaveBeenCalledTimes(recordings.size)
    expect(decode).not.toHaveBeenCalled()
    for (let k = 0; k < 4; k++) {
      player.play('turn')
      await settle()
    }
    expect(start.mock.calls.map((c) => c[0])).toEqual([...cues.turn.takes, cues.turn.takes[0]])
    expect(fetchAudio).toHaveBeenCalledTimes(recordings.size)
    expect(decode).toHaveBeenCalledTimes(recordings.size)
    player.dispose()
  })

  it('sessizken aygıt açmaz, dönüşleri çakıştırmaz ve arka planda durur', async () => {
    const { player, doc, start, stop, close, fetchAudio } = playerFixture()
    player.setEnabled(false)
    player.unlock()
    player.play('turn')
    player.dispose()
    expect(fetchAudio).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
    player.setEnabled(true)
    player.unlock()
    player.play('turn')
    await settle()
    player.play('turn')
    await settle()
    expect(start).toHaveBeenCalledTimes(2)
    expect(stop).toHaveBeenCalledTimes(1)
    player.play('place', 2)
    player.play('finish')
    await settle()
    expect(stop).toHaveBeenCalledTimes(2)
    expect(start).toHaveBeenCalledWith(cues.finish.takes[0], cues.finish.delay)
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    player.play('hint')
    await settle()
    expect(start).toHaveBeenCalledTimes(4)
    expect(stop).toHaveBeenCalledTimes(4)
    player.dispose()
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('sessize geçildiğinde çözülmeyi bekleyen sesi iptal eder', async () => {
    const { player, start } = playerFixture()
    player.play('turn')
    player.setEnabled(false)
    player.setEnabled(true)
    await settle()
    expect(start).not.toHaveBeenCalled()
    player.play('turn')
    player.play('place')
    await settle()
    expect(start.mock.calls).toEqual([[cues.place.takes[0], 0]])
    player.dispose()
  })

  it('bir dosya okunamazsa oyunu ve diğer cam seslerini engellemez', async () => {
    const { player, decode, start } = playerFixture()
    decode.mockRejectedValueOnce(new Error('Decode failed'))
    player.play('place')
    await settle()
    expect(start).not.toHaveBeenCalled()
    player.play('turn')
    await settle()
    expect(start).toHaveBeenCalledTimes(1)
    player.dispose()
  })

  it('Web Audio kapalıysa oyun akışını bozmaz', () => {
    vi.stubGlobal('document', new EventTarget())
    vi.stubGlobal('window', {})
    const player = new GlassAudio()
    player.unlock()
    player.play('place')
    player.setEnabled(false)
    player.dispose()
  })
})
