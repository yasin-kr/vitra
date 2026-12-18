import { afterEach, describe, expect, it, vi } from 'vitest'
import { GlassAudio } from '../src/audio/GlassAudio'
import { renderGlass, SAMPLE_RATE } from '../src/audio/resonance'

describe('Cam örnekleri', () => {
  it('sesler sonlu, sessiz uçlu ve yumuşak seviyede kalır', () => {
    for (const kind of ['turn', 'place', 'finish', 'hint', 'undo', 'return'] as const) {
      for (const variation of [0, 1]) {
        const sound = renderGlass(kind, variation)
        const peak = sound.reduce((max, value) => Math.max(max, Math.abs(value)), 0)
        expect(peak).toBeGreaterThan(0.04)
        expect(peak).toBeLessThan(0.2)
        expect(sound.at(-1)).toEqual(0)
        expect(sound.length).toBeLessThan(2 * SAMPLE_RATE)
      }
    }
  })

  it('dönüş ve yerleşme ayrı dokular üretir, final son temasın üstünü örtmez', () => {
    const peak = (signal: Float32Array) => signal.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
    expect(peak(renderGlass('turn'))).toBeLessThan(peak(renderGlass('place')))
    expect(peak(renderGlass('finish').slice(0, SAMPLE_RATE / 10))).toBeLessThan(0.004)
    expect(renderGlass('place')[50]).not.toEqual(renderGlass('place', 1)[50])
  })
})

describe('GlassAudio', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('ses kapalıyken aygıt açmaz, açıkken dönüşleri çakıştırmaz ve arka planda durur', () => {
    const doc = Object.assign(new EventTarget(), { hidden: false })
    const start = vi.fn()
    const stop = vi.fn()
    const close = vi.fn(async () => {})
    const connect = vi.fn()
    class TestContext {
      state = 'running'
      currentTime = 0
      close = close
      createBuffer = () => ({ getChannelData: () => new Float32Array(64000) })
      createBufferSource = () => ({ playbackRate: { value: 1 }, start, stop, connect })
      createGain = () => ({
        gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
        connect,
      })
    }
    vi.stubGlobal('document', doc)
    vi.stubGlobal('window', { AudioContext: TestContext })
    const player = new GlassAudio()
    player.setEnabled(false)
    player.unlock()
    player.play('turn')
    player.dispose()
    expect(close).not.toHaveBeenCalled()
    player.setEnabled(true)
    player.unlock()
    player.play('turn')
    player.play('turn')
    expect(start).toHaveBeenCalledTimes(2)
    expect(stop).toHaveBeenCalledTimes(1)
    player.play('place', 2)
    player.play('finish')
    expect(stop).toHaveBeenCalledTimes(2)
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    player.play('hint')
    expect(start).toHaveBeenCalledTimes(4)
    expect(stop).toHaveBeenCalledTimes(4)
    player.dispose()
    expect(close).toHaveBeenCalledTimes(1)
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
