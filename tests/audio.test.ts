import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GlassAudio } from '../src/audio/GlassAudio'
import { cues, recordings } from '../src/audio/resonance'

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
})

function playerFixture() {
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const start = vi.fn()
  const stop = vi.fn()
  const close = vi.fn(async () => {})
  const connect = vi.fn()
  const decode = vi.fn(async (b: ArrayBuffer) => ({ url: new TextDecoder().decode(b) }))
  const fetchAudio = vi.fn(async (url: string) => ({
    ok: true,
    arrayBuffer: async () => new TextEncoder().encode(url).buffer,
  }))
  class TestContext {
    state = 'running'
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
  return { player, doc, fetchAudio, start, stop, close, decode }
}
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('GlassAudio', () => {
  afterEach(() => vi.unstubAllGlobals())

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
