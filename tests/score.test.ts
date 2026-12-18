import { afterEach, describe, expect, it, vi } from 'vitest'
import { Score, type ScoreMix } from '../src/audio/Score'
import { orbitReveal, skySettings, skySignature } from '../src/audio/orbit'
import {
  layersFor,
  notesAt,
  oceanSettings,
  oceanSignature,
  profileFor,
  settings,
  signature,
  windowIndex,
} from '../src/audio/scoreMusic'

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

describe('Okyanusun Kalbi · Gelgit', () => {
  const reef: ScoreMix = { ...mix, page: 'game', ocean: true }

  it('dört ayrı su altı düzenlemesi on altı ölçü sonra başa döner', () => {
    const times = Object.keys(settings) as ScoreMix['time'][]
    expect(new Set(times.map((time) => oceanSettings[time].bpm)).size).toBe(4)
    expect(new Set(times.map((time) => oceanSettings[time].melody.join())).size).toBe(4)
    for (const time of times) {
      const profile = profileFor({ ...reef, time })
      expect(profile.bpm).toBeLessThan(settings[time].bpm)
      expect(profile.melody).not.toEqual(settings[time].melody)
      const music = { ...reef, time, progress: 1 }
      const phrase = Array.from({ length: 128 }, (_, i) => notesAt(music, i))
      expect(phrase.flat().every((note) => note.key >= 36 && note.key < 85)).toBe(true)
      expect(phrase[0]).toEqual(notesAt(music, 128))
    }
    expect(profileFor({ ...mix, page: 'collections' })).toBe(settings.morning)
  })

  it('dört ilerleme eşiği yeni sesler ekler, Atlantis ilk ölçüde kristalle başlar', () => {
    const bar = (progress: number) =>
      Array.from({ length: 8 }, (_, i) => notesAt({ ...reef, progress }, i)).flat()
    const counts = [0, 0.25, 0.5, 0.75, 1].map((progress) => bar(progress).length)
    expect(counts.slice(1).every((count, i) => count > counts[i])).toBe(true)
    expect(bar(0).some((note) => note.instrument === 'conch')).toBe(true)
    expect(bar(0).some((note) => note.instrument === 'crystal')).toBe(false)
    expect(notesAt({ ...reef, masterpiece: true }, 0).some((n) => n.instrument === 'crystal')).toBe(
      true,
    )
  })
})

const stars: ScoreMix = { ...mix, page: 'room', sky: true }

describe('Gökyüzü Atlası · Yörünge', () => {
  it('her yeni pencere günün dört düzenlemesine de farklı bir çalgı katıyor', () => {
    const times = Object.keys(skySettings) as ScoreMix['time'][]
    expect(new Set(times.map((time) => skySettings[time].bpm)).size).toBe(4)
    expect(new Set(times.map((time) => skySettings[time].melody.join())).size).toBe(4)
    for (const time of times) {
      const profile = skySettings[time]
      expect(profileFor({ ...stars, time })).toBe(profile)
      for (let skyLit = 0; skyLit <= 6; skyLit++) {
        const room = { ...stars, time, skyLit }
        const phrase = Array.from({ length: 128 }, (_, step) => notesAt(room, step))
        expect(notesAt(room, 128)).toEqual(phrase[0])
        expect(phrase.flat().every((n) => n.key >= 36 && n.key < 85)).toBe(true)
        expect(new Set(phrase.flat().map((n) => n.instrument))).toEqual(
          new Set(profile.instruments.slice(0, skyLit + 2)),
        )
      }
    }
    expect(layersFor({ ...stars, skyLit: 55 })).toBe(6)
    expect(layersFor({ ...stars, skyLit: -3 })).toBe(0)
    expect(layersFor({ ...stars, page: 'game', progress: 0.5, skyLit: 6 })).toBe(3)
  })

  it('gece kristalin iki yankısı karşılıklı duyulur', () => {
    const echoes = notesAt({ ...stars, time: 'night' }, 0).filter((n) => n.instrument === 'crystal')
    expect(echoes.map((n) => n.delay)).toEqual([0.045, 0.79, 1.54])
    expect(echoes[1].pan).toBe(-echoes[0].pan)
    expect(echoes[2].strength).toBeLessThan(echoes[1].strength)
  })

  it('on saniyelik açılış, altı pencerenin sesini ışık demetleriyle eşliyor', () => {
    const cue = orbitReveal(false)
    const beams = cue.filter((n) => n.delay >= 2 && n.delay < 4)
    expect(beams.map((n) => n.key)).toEqual(skySignature)
    expect(cue.find((n) => n.delay === 4)?.instrument).toBe('strings')
    expect(cue.find((n) => n.delay >= 6)?.instrument).toBe('celesta')
    expect(cue.find((n) => n.delay === 8)?.instrument).toBe('piano')
    const end = (reduced: boolean) =>
      Math.max(...orbitReveal(reduced).map((n) => n.delay + n.seconds))
    expect(end(false)).toBeCloseTo(9.96)
    expect(end(true)).toBeLessThan(2)
  })
})

function fixture() {
  vi.useFakeTimers()
  const doc = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal('document', doc)
  const pitches: number[] = []
  const ambientFrequencies: number[] = []
  const loopStart = vi.fn()
  const loopStop = vi.fn()
  const voiceStop = vi.fn()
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
      frequency: { ...param(), setValueAtTime: (hz: number) => ambientFrequencies.push(hz) },
      setPeriodicWave: vi.fn(),
      stop: voiceStop,
      start() {
        pitches.push(Math.round(69 + 12 * Math.log2(this.frequency.value / 440)))
      },
    }),
  })
  const score = new Score(ctx as unknown as AudioContext)
  return { ctx, doc, score, pitches, ambientFrequencies, loopStart, loopStop, voiceStop }
}

describe('Müzik ve ortam sesinin yaşam döngüsü', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  it('gök küresinin altı notası doğru eserle çalar, örtüşen gösteri engellenir ve atlama sesi keser', () => {
    const { score, ctx, pitches, voiceStop } = fixture()
    score.update(stars)
    const slugs = ['balon', 'hilal', 'saturn', 'meteor', 'kuzey', 'tutulma']
    const keys = slugs.map((slug) => {
      pitches.length = 0
      ctx.currentTime++
      score.finish(windowIndex(slug, false, true))
      return pitches[0]
    })
    expect(keys).toEqual(skySignature)
    expect(windowIndex('geyik', false, true)).toBe(-1)
    pitches.length = 0
    voiceStop.mockClear()
    score.reveal()
    const count = pitches.length
    expect(count).toBeGreaterThan(20)
    score.reveal()
    expect(pitches).toHaveLength(count)
    expect(vi.getTimerCount()).toBe(1)
    // Each oscillator is scheduled with a natural stop first. A skip moves
    // every remaining stop to the end of the short fade.
    voiceStop.mockClear()
    score.stopReveal()
    expect(voiceStop).toHaveBeenCalledTimes(count)
    expect(voiceStop).toHaveBeenCalledWith(ctx.currentTime + 0.075)
    pitches.length = 0
    score.reveal(false, true, true)
    expect(pitches.length).toBeLessThan(count)
    voiceStop.mockClear()
    score.update(mix)
    expect(voiceStop).toHaveBeenCalledTimes(pitches.length)
    score.dispose()
  })

  it('rasathanede kuşlar ve kabarcıklar yok, sessizde veya sekme gizliyken gösteri çalmıyor', () => {
    const { score, doc, ctx, pitches, ambientFrequencies, loopStart, voiceStop } = fixture()
    score.update({ ...stars, page: 'collection', music: 0 })
    ctx.currentTime = 18
    vi.advanceTimersToNextTimer()
    expect(ambientFrequencies).toHaveLength(0)
    score.reveal()
    expect(pitches).toHaveLength(0)
    score.update({ ...mix, page: 'collections' })
    score.reveal(false, true)
    voiceStop.mockClear()
    score.update(stars)
    expect(voiceStop).not.toHaveBeenCalled()
    expect(loopStart).toHaveBeenCalledOnce()
    expect(pitches).toContain(78)
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(voiceStop).toHaveBeenCalled()
    pitches.length = 0
    score.reveal()
    expect(pitches).toHaveLength(0)
    score.dispose()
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
  it('deniz altında yalnızca kabarcıklar duyulur, karaya dönünce aynı döngüyle kuşlar gelir', () => {
    const { ctx, score, ambientFrequencies, loopStart, loopStop } = fixture()
    const coast: ScoreMix = { ...mix, page: 'collection', music: 0 }
    score.update({ ...coast, ocean: true })
    ctx.currentTime = 7
    vi.advanceTimersToNextTimer()
    expect(ambientFrequencies.length).toBeGreaterThanOrEqual(2)
    expect(ambientFrequencies.every((hz) => hz > 500 && hz < 1500)).toBe(true)
    ambientFrequencies.length = 0
    score.update(coast)
    ctx.currentTime++
    vi.advanceTimersToNextTimer()
    expect(ambientFrequencies).toHaveLength(3)
    expect(ambientFrequencies.every((hz) => hz > 1600)).toBe(true)
    expect(loopStart).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(1)
    score.update({ ...coast, ambience: 0 })
    expect(loopStop).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
    score.dispose()
  })

  it('okyanustaki altı eserin notası kabuk açılırken kendi sırasıyla duyulur', () => {
    const { ctx, score, pitches } = fixture()
    score.update({ ...mix, ocean: true })
    const slugs = ['denizanasi', 'mercan', 'kaplumbaga', 'ahtapot', 'balina', 'ejder']
    const notes = slugs.map((slug) => {
      pitches.length = 0
      ctx.currentTime++
      score.finish(windowIndex(slug, true))
      return pitches[0]
    })
    expect(notes).toEqual(oceanSignature)
    expect(new Set(notes).size).toBe(6)
    expect(windowIndex('atlantis', true)).toBe(-1)
    expect(windowIndex('balina')).toBe(-1)
    expect(windowIndex('baykus')).toBe(4)
    const hearOpening = (ocean?: boolean) => {
      pitches.length = 0
      ctx.currentTime += 3
      score.reveal(ocean)
      return pitches.slice(0, 12).filter((_, i) => i % 2 === 0)
    }
    expect(hearOpening()).toEqual(notes)
    score.update({ ...mix, page: 'collections' })
    expect(hearOpening(true)).toEqual(notes)
    expect(hearOpening()).toEqual(signature)
    score.dispose()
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
