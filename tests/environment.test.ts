import { describe, expect, it } from 'vitest'
import { adaptQuality, initialQuality, particles, timeOfDay } from '../src/game/environment'

describe('Local atmosphere', () => {
  it('switches lighting and music at the four local hour boundaries', () => {
    expect([0, 5, 6, 9, 10, 16, 17, 20, 21, 23].map((hour) => timeOfDay(hour))).toEqual([
      'night',
      'night',
      'morning',
      'morning',
      'day',
      'day',
      'evening',
      'evening',
      'night',
      'night',
    ])
  })
  it('sets conservative starting tiers on limited devices', () => {
    expect(initialQuality({ deviceMemory: 2, hardwareConcurrency: 8 })).toBe('low')
    expect(initialQuality({ hardwareConcurrency: 2 })).toBe('low')
    expect(initialQuality({ hardwareConcurrency: 4 })).toBe('medium')
    expect(initialQuality({ connection: { saveData: true } })).toBe('medium')
    expect(initialQuality({ deviceMemory: 4 })).toBe('medium')
    expect(initialQuality({ hardwareConcurrency: 8 })).toBe('high')
    expect(particles).toEqual({ low: 15, medium: 40, high: 75 })
  })
  it('drops only one tier after two consecutive slow samples', () => {
    expect(adaptQuality('high', 10, 40)).toBe('high')
    expect(adaptQuality('high', 60, 14)).toBe('high')
    expect(adaptQuality('high', 32, 15)).toBe('medium')
    expect(adaptQuality('medium', 30, 30)).toBe('medium')
    expect(adaptQuality('medium', 21, 19)).toBe('low')
    expect(adaptQuality('low', 60, 60)).toBe('low')
  })
})
