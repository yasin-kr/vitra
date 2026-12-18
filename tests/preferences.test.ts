import { afterEach, expect, it, vi } from 'vitest'
import { defaults, pulse, readMix, storeMix } from '../src/audio/preferences'

afterEach(() => vi.unstubAllGlobals())
it('Karışım bozuk veriyi onarır ve yalnızca geçerli tercihleri saklar', () => {
  const entries = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => entries.get(k),
    setItem: (k: string, v: string) => entries.set(k, v),
  })
  expect(readMix()).toEqual(defaults)
  entries.set('vitra.mix.v1', '{')
  expect(readMix()).toEqual(defaults)
  entries.set(
    'vitra.mix.v1',
    JSON.stringify({ music: 108, effects: -2, ambience: '30', haptics: 'false' }),
  )
  expect(readMix()).toEqual({ ...defaults, music: 100, effects: 0 })
  storeMix({ ...defaults, music: 0, haptics: false })
  expect(readMix()).toEqual({ ...defaults, music: 0, haptics: false })
})
it('Tarayıcı depolamayı ve titreşimi engellese de oynanır', () => {
  vi.stubGlobal('localStorage', null)
  expect(readMix()).toEqual(defaults)
  storeMix(defaults)
  const vibrate = vi.fn(() => {
    throw Error('blocked')
  })
  const doc = { hidden: true }
  vi.stubGlobal('document', doc)
  vi.stubGlobal('navigator', { vibrate })
  pulse(true, 10)
  doc.hidden = false
  pulse(false, 10)
  pulse(true, 10)
  expect(vibrate).toHaveBeenCalledOnce()
})
