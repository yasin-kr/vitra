import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { dayOf, validMonday, mondayOf, recordKey, opening, DAY } from '../src/weekly/calendar'
import { draftId, initialDay, prefix, release, validDay } from '../src/weekly/model'
import { sections } from '../src/weekly/cuts'
import { approvedWeek } from '../weekly.config'

const monday = '2026-12-21'
const start = opening(monday)
const filename = monday + '.json'
const body = {
  version: 1 as const,
  monday,
  title: 'Prova',
  art: prefix + readFileSync('public/assets/geyik-thumb.webp').toString('base64'),
}
const days = sections.map(({ pieces }, i) => ({
  ...initialDay(i),
  slots: [null, null, null],
  placed: pieces.map((p) => p.id),
  rotation: pieces.map(() => 0),
}))
async function sample() {
  return { ...body, id: await draftId(body) }
}

describe('Türkiye takvimi ve haftalık kayıtlar', () => {
  it('pazartesiye 21.00 UTC anında geçer, sonraki pazartesi eski haftayı kapatır', () => {
    expect(start).toBe(Date.parse('2026-12-20T21:00:00Z'))
    expect(mondayOf(start - 1)).toBe('2026-12-14')
    expect(mondayOf(start)).toBe(monday)
    expect(dayOf(monday, start - 1)).toBe(-1)
    expect(dayOf(monday, start)).toBe(0)
    expect(dayOf(monday, start + DAY)).toBe(1)
    expect(dayOf(monday, start + 7 * DAY - 1)).toBe(6)
    expect(dayOf(monday, start + 7 * DAY)).toBe(-1)
    expect(mondayOf(Date.parse('2027-01-01T03:15Z'))).toBe('2026-12-28')
  })
  it('geçersiz tarihleri ve pazartesi dışındaki günleri kabul etmez', () => {
    expect(validMonday(monday)).toBe(true)
    for (const input of ['2026-02-30', '2026-12-22', '2026-12-21Z', '21.12.2026', null])
      expect(validMonday(input)).toBe(false)
  })
  it('prova başka bir tarihe taşınır, oyuncu ilerlemesine karışmaz', async () => {
    const draft = await sample()
    const later = { ...draft, monday: '2026-12-28' }
    expect(recordKey(draft, true)).toBe(recordKey(later, true))
    expect(recordKey(draft, false)).not.toBe(recordKey(later, false))
    expect(recordKey(draft, true)).not.toBe(recordKey(draft, false))
  })
  it('hatalı döndürme, yinelenen cam veya sahte tamamlama sayısını reddeder', () => {
    expect(days.every(validDay)).toBe(true)
    expect(validDay({ ...days[0], rotation: [1, 0, 0, 0, 0, 0] }, 0)).toBe(false)
    expect(validDay({ ...days[0], placed: [0, 0, 0, 0, 0, 0] }, 0)).toBe(false)
    expect(validDay({ ...days[0], placed: [5, 4, 3, 2, 1, 0] }, 0)).toBe(false)
    expect(validDay({ ...days[0], hints: -1 }, 0)).toBe(false)
  })
})
describe('haftalık yayın', () => {
  it('yalnızca gelecek tarihli ve yedi bölümü çözülmüş bir paket çıkarır', async () => {
    const draft = await sample()
    expect(() => release(draft, days, start)).toThrow()
    expect(() => release(draft, days.slice(1), start - 1)).toThrow()
    expect(() => release(draft, [initialDay(0), ...days.slice(1)], start - 1)).toThrow()
    const pack = release(draft, days, start - 1)
    const output = await approvedWeek(filename, JSON.stringify(pack))
    expect(output.entry).toEqual({ id: draft.id, monday, title: body.title })
    expect(output.art).toEqual(readFileSync('public/assets/geyik-thumb.webp'))
  })
  it('derleme onay, dosya adı, görsel ve yedi çözümün tümünü kontrol eder', async () => {
    const pack = release(await sample(), days, start - 1)
    await expect(approvedWeek('2026-12-28.json', JSON.stringify(pack))).rejects.toThrow()
    for (const patch of [
      { approved: false },
      { review: days.slice(1) },
      { review: [initialDay(0), ...days.slice(1)] },
      { id: 'x' },
      { art: prefix + readFileSync('public/assets/saturn-small.webp').toString('base64') },
      { monday: '2026-12-20' },
    ]) {
      await expect(approvedWeek(filename, JSON.stringify({ ...pack, ...patch }))).rejects.toThrow()
    }
  })
})
