import { afterEach, describe, expect, it, vi } from 'vitest'
import { Score, type ScoreMix } from '../src/audio/Score'
import { layersFor, notesAt, settings, signature } from '../src/audio/scoreMusic'

const mix: ScoreMix = {
  page: 'home',
  time: 'morning',
  progress: 0,
  masterpiece: false,
  music: 0.58,
  ambience: 0.43,
}

describe('Günün müziği', () => {
  it('dört farklı tempo ve melodinin her biri ilk vuruşta başlıyor', () => {
    const times = Object.keys(settings) as ScoreMix['time'][]
    expect(new Set(times.map((time) => settings[time].bpm)).size).toBe(4)
    expect(new Set(times.map((time) => settings[time].melody.join())).size).toBe(4)
    for (const time of times) {
      const phrase = Array.from({ length: 128 }, (_, i) => notesAt({ ...mix, time }, i))
      expect(phrase[0].some((n) => n.instrument === 'piano' && n.key >= 60)).toBe(true)
      expect(phrase.flat().every((n) => n.key >= 36 && n.key < 85)).toBe(true)
      expect(notesAt({ ...mix, time }, 128)).toEqual(phrase[0])
    }
  })
  it('bulmacada dört eşikte yeni katmanlar ekleniyor, Şaheser cam sesiyle açılıyor', () => {
    const game: ScoreMix = { ...mix, page: 'game' }
    expect(
      [0, 0.249, 0.25, 0.5, 0.75, 1].map((progress) => layersFor({ ...game, progress })),
    ).toEqual([0, 0, 1, 2, 3, 4])
    const bar = (progress: number) =>
      Array.from({ length: 8 }, (_, i) => notesAt({ ...game, progress }, i)).flat()
    expect(bar(0).every((n) => n.instrument === 'piano')).toBe(true)
    expect(bar(0.25).some((n) => n.instrument === 'strings')).toBe(true)
    expect(bar(0.5).some((n) => n.instrument === 'harp')).toBe(true)
    expect(bar(0.75).some((n) => n.instrument === 'crystal')).toBe(true)
    expect(bar(1).length).toBeGreaterThan(bar(0.75).length)
    expect(notesAt({ ...game, masterpiece: true }, 0).some((n) => n.instrument === 'crystal')).toBe(
      true,
    )
  })
})

function fixture() {
  vi.useFakeTimers()
  const doc = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal('document', doc)
  const pitches: number[] = []
  const loopStart = vi.fn()
  const loopStop = vi.fn()
  const port = { connect: vi.fn(), disconnect: vi.fn() }
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  })
  const ctx = Object.assign(new EventTarget(), {
    state: 'running',
    currentTime: 0,
    sampleRate: 12000,
    destination: port,
    createBuffer: (_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    }),
    createBufferSource: () => ({ ...port, start: loopStart, stop: loopStop }),
    createPeriodicWave: () => ({}),
    createConvolver: () => ({ ...port }),
    createGain: () => ({ ...port, gain: param() }),
    createStereoPanner: () => ({ ...port, pan: param() }),
    createBiquadFilter: () => ({ ...port, Q: param(), frequency: param() }),
    createOscillator: () => ({
      ...port,
      detune: param(),
      frequency: param(),
      setPeriodicWave: vi.fn(),
      stop: vi.fn(),
      start() {
        pitches.push(Math.round(69 + 12 * Math.log2(this.frequency.value / 440)))
      },
    }),
  })
  const score = new Score(ctx as unknown as AudioContext)
  return { ctx, doc, score, pitches, loopStart, loopStop }
}

describe('Müzik ve ortam sesinin yaşam döngüsü', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  it('sesi kapatınca veya arka plana geçince zamanlayıcı duruyor, dönüşte yalnızca bir kez başlıyor', () => {
    const { doc, score, pitches, loopStart, loopStop, ctx } = fixture()
    score.update({ ...mix, music: 0 })
    expect(pitches).toHaveLength(0)
    expect(loopStart).toHaveBeenCalledOnce()
    score.update({ ...mix, ambience: 0 })
    expect(loopStop).toHaveBeenCalledOnce()
    score.update({ ...mix, music: 0, ambience: 0 })
    expect(vi.getTimerCount()).toBe(0)
    score.update(mix)
    score.update({ ...mix, page: 'viewer' })
    expect(vi.getTimerCount()).toBe(1)
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(vi.getTimerCount()).toBe(0)
    ctx.state = 'suspended'
    doc.hidden = false
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(vi.getTimerCount()).toBe(0)
    ctx.state = 'running'
    ctx.dispatchEvent(new Event('statechange'))
    expect(vi.getTimerCount()).toBe(1)
    score.dispose()
    ctx.dispatchEvent(new Event('statechange'))
    expect(vi.getTimerCount()).toBe(0)
  })
  it('her eserin özel notası Uyanış melodisinde aynı sırayla duyuluyor', () => {
    const { ctx, score, pitches } = fixture()
    score.update(mix)
    const notes = signature.map((_, i) => {
      pitches.length = 0
      ctx.currentTime++
      score.finish(i)
      return pitches[0]
    })
    expect(new Set(notes).size).toBe(6)
    pitches.length = 0
    ctx.currentTime++
    score.reveal()
    expect(notes).toEqual(signature)
    expect(notes).toEqual(pitches.slice(0, 12).filter((_, i) => i % 2 === 0))
    score.dispose()
  })
})
