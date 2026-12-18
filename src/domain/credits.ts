export type CreditKind = 'hint' | 'recall'

// A future ad integration must verify a completed viewing and return its stable,
// unique reward ID. Closing the player or starting an ad alone cannot earn credit.
export type RewardedAdProvider = (request: {
  id: string
  kind: CreditKind
}) => Promise<
  { status: 'verified'; receiptId: string } | { status: 'cancelled' | 'unavailable' | 'failed' }
>

const storageKey = 'vitra.credits.v1'
const freeUses = 3
type Ledger = {
  balances: Record<string, number>
  sharedHints: number
  collections: string[]
  receipts: string[]
}

function validCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function validIds(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((id) => typeof id === 'string' && id.length > 0)
}

function validLedger(value: unknown): value is Ledger {
  if (!value || typeof value !== 'object') return false
  const { balances, sharedHints, collections, receipts } = value as Partial<Ledger>
  return (
    !!balances &&
    typeof balances === 'object' &&
    !Array.isArray(balances) &&
    Object.values(balances).every(validCount) &&
    validCount(sharedHints) &&
    validIds(collections) &&
    validIds(receipts)
  )
}

function emptyLedger(): Ledger {
  return { balances: {}, sharedHints: 0, collections: [], receipts: [] }
}

export function createCredits(provider?: RewardedAdProvider) {
  let ledger = emptyLedger()
  let lastRaw: string | null = null
  let memoryOnly = false
  let watching = false
  const listeners = new Set<() => void>()

  function notify() {
    listeners.forEach((listener) => listener())
  }

  function onStorage(event: StorageEvent) {
    if (!memoryOnly && (event.key === storageKey || event.key === null)) notify()
  }

  function subscribe(listener: () => void) {
    listeners.add(listener)
    if (listeners.size === 1 && typeof window !== 'undefined')
      window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0 && typeof window !== 'undefined')
        window.removeEventListener('storage', onStorage)
    }
  }

  // Re-read before each transaction to pick up writes from other tabs.
  function read() {
    if (!memoryOnly) {
      try {
        const raw = localStorage.getItem(storageKey)
        if (lastRaw === raw) return ledger
        lastRaw = raw
        const saved: unknown = raw && JSON.parse(raw)
        if (validLedger(saved)) ledger = saved
        else if (raw === null) ledger = emptyLedger()
      } catch {
        // Keep the session usable with blocked storage or malformed data.
      }
    }
    return ledger
  }

  function save() {
    if (!memoryOnly) {
      try {
        lastRaw = JSON.stringify(ledger)
        localStorage.setItem(storageKey, lastRaw)
      } catch {
        // A failed write must not let the previous stored value undo this spend.
        memoryOnly = true
      }
    }
    notify()
  }

  function remaining(id: string, kind: CreditKind) {
    const { balances, sharedHints } = read()
    return (balances[kind + ':' + id] ?? freeUses) + (kind === 'hint' ? sharedHints : 0)
  }

  function spend(id: string, kind: CreditKind) {
    const state = read()
    const key = kind + ':' + id
    const own = state.balances[key] ?? freeUses
    if (own > 0) state.balances[key] = own - 1
    else if (kind === 'hint' && state.sharedHints > 0) state.sharedHints--
    else return false
    save()
    return true
  }

  function awardCollection(collectionId: string) {
    const state = read()
    if (!collectionId.trim() || state.collections.includes(collectionId)) return false
    state.collections.push(collectionId)
    state.sharedHints += 2
    save()
    return true
  }

  async function watch(id: string, kind: CreditKind) {
    if (!provider || watching || remaining(id, kind) > 0) return false
    watching = true
    try {
      const result = await provider({ id, kind })
      if (result.status !== 'verified' || typeof result.receiptId !== 'string') return false
      const receipt = result.receiptId.trim()
      const state = read()
      if (!receipt || state.receipts.includes(receipt)) return false
      state.receipts.push(receipt)
      if (kind === 'hint') state.sharedHints++
      else {
        const key = 'recall:' + id
        state.balances[key] = (state.balances[key] ?? 0) + 1
      }
      save()
      return true
    } catch {
      return false
    } finally {
      watching = false
    }
  }

  return { subscribe, remaining, spend, awardCollection, canWatch: !!provider, watch }
}
