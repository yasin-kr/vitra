import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCredits, type CreditKind, type RewardedAdProvider } from '../src/domain/credits'

const flower = 'kelebek.01'
const bird = 'sinek.01'
const tree = 'hayat.01'

beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function spendThree(credits: ReturnType<typeof createCredits>, id: string, kind: CreditKind) {
  for (let i = 0; i < 3; i++) expect(credits.spend(id, kind)).toBe(true)
}

describe('Artwork credits', () => {
  it('publishes balance changes and unsubscribes from storage updates', () => {
    vi.stubGlobal('window', new EventTarget())
    const { subscribe, remaining, spend, awardCollection } = createCredits()
    const values: number[] = []
    const unsubscribe = subscribe(() => values.push(remaining(bird, 'hint')))
    spend(bird, 'hint')
    awardCollection('first')
    awardCollection('first')
    const event = (key: string | null) =>
      window.dispatchEvent(Object.assign(new Event('storage'), { key }))
    createCredits().spend(bird, 'hint')
    event('unrelated')
    event('vitra.credits.v1')
    expect(values).toEqual([2, 4, 3])
    unsubscribe()
    spend(bird, 'hint')
    event(null)
    expect(values).toEqual([2, 4, 3])
  })

  it('starts with three independent uses per artwork and persists exhaustion across replays', () => {
    const credits = createCredits()
    spendThree(credits, flower, 'hint')
    spendThree(credits, tree, 'recall')
    const reopened = createCredits()
    expect(reopened.remaining(flower, 'hint')).toBe(0)
    expect(reopened.spend(flower, 'hint')).toBe(false)
    expect(reopened.remaining(tree, 'recall')).toBe(0)
    expect(reopened.spend(tree, 'recall')).toBe(false)
    expect(reopened.remaining(bird, 'hint')).toBe(3)
    expect(reopened.remaining('other-tree', 'recall')).toBe(3)
  })

  it('credits old completions once, then shares each pair of extra hints across normal boards', () => {
    const a = createCredits()
    const b = createCredits()
    expect(a.awardCollection('first')).toBe(true)
    expect(b.awardCollection('first')).toBe(false)
    expect(createCredits().awardCollection('first')).toBe(false)
    expect(a.remaining(flower, 'hint')).toBe(5)
    spendThree(a, flower, 'hint')
    spendThree(a, bird, 'hint')
    spendThree(a, tree, 'recall')
    expect(b.spend(tree, 'recall')).toBe(false)
    expect(b.spend(flower, 'hint')).toBe(true)
    expect(a.remaining(bird, 'hint')).toBe(1)
    expect(a.spend(bird, 'hint')).toBe(true)
    expect(b.spend(flower, 'hint')).toBe(false)
    expect(b.awardCollection('second')).toBe(true)
    expect(createCredits().remaining(bird, 'hint')).toBe(2)
  })

  it('continues counting within a session after a failed storage write', () => {
    const credits = createCredits()
    credits.spend(flower, 'hint')
    localStorage.setItem = () => {
      throw new Error('Quota exceeded')
    }
    credits.spend(flower, 'hint')
    expect(credits.remaining(flower, 'hint')).toBe(1)
    expect(credits.spend(flower, 'hint')).toBe(true)
    expect(credits.spend(flower, 'hint')).toBe(false)
  })

  it.each(['{', 'null', '{"balances":{},"sharedHints":-2,"collections":[],"receipts":[]}'])(
    'recovers a malformed local record (%s)',
    (raw) => {
      localStorage.setItem('vitra.credits.v1', raw)
      expect(createCredits().spend(flower, 'hint')).toBe(true)
      expect(createCredits().remaining(flower, 'hint')).toBe(2)
    },
  )
})

describe('Optional rewarded ad provider', () => {
  it('is disabled by default and cannot create credits', async () => {
    const credits = createCredits()
    spendThree(credits, tree, 'recall')
    expect(credits.canWatch).toBe(false)
    expect(await credits.watch(tree, 'recall')).toBe(false)
    expect(credits.remaining(tree, 'recall')).toBe(0)
  })

  it('requires a verified unique receipt, ignores parallel attempts and gives exactly one hint', async () => {
    const provider = vi
      .fn<RewardedAdProvider>()
      .mockResolvedValue({ status: 'verified', receiptId: 'view-1' })
    const credits = createCredits(provider)
    expect(credits.canWatch).toBe(true)
    expect(await credits.watch(flower, 'hint')).toBe(false)
    spendThree(credits, flower, 'hint')
    spendThree(credits, bird, 'hint')
    const first = credits.watch(flower, 'hint')
    expect(await credits.watch(bird, 'hint')).toBe(false)
    expect(await first).toBe(true)
    expect(provider).toHaveBeenCalledTimes(1)
    expect(provider).toHaveBeenCalledWith({ id: flower, kind: 'hint' })
    expect(credits.remaining(bird, 'hint')).toBe(1)
    expect(credits.spend(bird, 'hint')).toBe(true)
    expect(await createCredits(provider).watch(flower, 'hint')).toBe(false)
    expect(credits.remaining(flower, 'hint')).toBe(0)
  })

  it('gives a verified recall only to the requested masterpiece, even after previous failures', async () => {
    const provider = vi
      .fn<RewardedAdProvider>()
      .mockResolvedValueOnce({ status: 'cancelled' })
      .mockResolvedValueOnce({ status: 'unavailable' })
      .mockResolvedValueOnce({ status: 'failed' })
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ status: 'verified', receiptId: ' ' })
      .mockResolvedValueOnce({ status: 'verified', receiptId: 'view-2' })
    const credits = createCredits(provider)
    spendThree(credits, tree, 'recall')
    for (let i = 0; i < 5; i++) {
      expect(await credits.watch(tree, 'recall')).toBe(false)
      expect(credits.remaining(tree, 'recall')).toBe(0)
    }
    expect(await credits.watch(tree, 'recall')).toBe(true)
    expect(createCredits().remaining(tree, 'recall')).toBe(1)
    expect(credits.remaining('other-tree', 'recall')).toBe(3)
    expect(credits.remaining(flower, 'hint')).toBe(3)
  })
})
