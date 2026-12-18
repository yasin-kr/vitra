import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { allArtworks } from '../src/domain/level'
import {
  artUrl,
  canPrime,
  previewFor,
  primeArtwork,
  rememberPreview,
  retryArtwork,
} from '../src/game/artwork'

afterEach(() => vi.unstubAllGlobals())

it('provides a WebP atlas, home preview and lightweight grid thumbnail for each puzzle', () => {
  for (const { slug } of allArtworks) {
    const lengths = (['thumb', 'small', 'full'] as const).map((size) => {
      const url = artUrl(slug, size)
      expect(url.endsWith('.webp')).toBe(true)
      const data = readFileSync('public/assets/' + url.split('/').at(-1))
      expect(data.subarray(8, 12).toString()).toBe('WEBP')
      return data.length
    })
    expect(lengths[0]).toBeLessThan(lengths[1])
    expect(lengths[1]).toBeLessThan(lengths[2])
  }
})

it('does not prime on data saver, weak networks or offline', () => {
  expect(canPrime({ onLine: false })).toBe(false)
  expect(canPrime({ connection: { saveData: true } })).toBe(false)
  for (const effectiveType of ['2g', 'slow-2g', '3g']) {
    expect(canPrime({ connection: { effectiveType } })).toBe(false)
  }
  expect(canPrime({ connection: { effectiveType: '4g' } })).toBe(true)
  expect(canPrime({})).toBe(true)
})

it('deduplicates the next read, evicts obsolete work and retries active art with its last visible preview', async () => {
  const reads: string[] = []
  const discarded: string[] = []
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('document', { hidden: false })
  vi.stubGlobal(
    'Image',
    class {
      src = ''
      decode() {
        reads.push(this.src)
        if (this.src.endsWith('/koi.webp')) return Promise.reject(new Error('offline'))
        return new Promise(() => {})
      }
      removeAttribute() {
        discarded.push(this.src)
      }
    },
  )

  primeArtwork('sinek')
  primeArtwork('sinek')
  primeArtwork('kelebek')
  primeArtwork('tavus')
  expect(reads).toEqual([artUrl('sinek'), artUrl('kelebek'), artUrl('tavus')])
  expect(discarded).toEqual([artUrl('sinek')])
  expect(previewFor('koi')).toBe('small')
  rememberPreview('koi', 'thumb')
  retryArtwork('koi')
  await Promise.resolve()
  expect(reads.slice(-2)).toEqual([artUrl('koi'), artUrl('koi', 'thumb')])
  primeArtwork('sinek')
  primeArtwork('baykus')
  expect(discarded).not.toContain(artUrl('koi', 'thumb'))
})

it('does not promote an empty decoded image to the full atlas', async () => {
  const reads: string[] = []
  vi.stubGlobal('document', { hidden: false })
  vi.stubGlobal(
    'Image',
    class {
      src = ''
      complete = true
      naturalWidth = 0
      naturalHeight = 0
      async decode() {
        reads.push(this.src)
      }
      removeAttribute() {}
    },
  )
  retryArtwork('tilki')
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
  expect(reads).toEqual([artUrl('tilki'), artUrl('tilki', 'small'), artUrl('tilki', 'thumb')])
})
