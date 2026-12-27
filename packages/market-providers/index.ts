import type { Item } from '../item-model/index.ts'

export const units = ['Divine', 'Exalted', 'Chaos'] as const
export type Unit = typeof units[number]
export type Snapshot = {
  source: string
  observed: number
  samples: number
  price: number
  unit: Unit
  rates: Partial<Record<Unit, number>>
}

export function identity(item: Item, league: string, variant: string) {
  if (!league.trim() || !variant.trim() || !item.category || item.states.includes('Unidentified')) return
  if (item.rarity === 'Unique' && item.base && !item.stack)
    return JSON.stringify([league.trim(), variant.trim(), item.raw.trim().replaceAll('\r','')])
  if (item.rarity === 'Currency' && item.stack)
    return JSON.stringify([league.trim(), variant.trim(), item.category, item.rarity, item.name,
      item.states, item.stack.capacity, item.raw.trim().replace(/^Stack Size: .*$/m, '')])
}

export function positive(n: number) {
  return Number.isFinite(n) && n >= 1e-9 && n <= 1e9
}

export function issue(s: Snapshot, now: number) {
  if (!s.source.trim()) return 'Enter the source.'
  if (!Number.isFinite(s.observed) || s.observed > now) return 'Check the observation time.'
  if (now - s.observed >= 3600000) return 'Stale observation. Refresh after one hour.'
  if (!Number.isSafeInteger(s.samples) || s.samples < 5) return 'Insufficient evidence. At least five observations required.'
  if (!positive(s.price) || !units.includes(s.unit) ||
      Object.values(s.rates).some(rate => !positive(rate))) return 'Check price and conversion rates.'
}

export function totals(s: Snapshot, count: number, now: number) {
  if (issue(s, now) || !Number.isSafeInteger(count) || count < 1) return []
  return convert(s, count)
}

export function convert(s: Pick<Snapshot, 'price' | 'unit' | 'rates'>, count: number) {
  return units.flatMap(unit => {
    const rate = unit === s.unit ? 1 : s.rates[unit]
    if (rate === undefined || !positive(rate)) return []
    const each = s.price * rate
    return [{ unit, each, total: each * count }]
  })
}

export class ManualMarket {
  private cache = new Map<string, Snapshot>()
  get(key: string) { return this.cache.get(key) }
  clear() { this.cache.clear() }
  put(key: string, snapshot: Snapshot, now: number) {
    const error = issue(snapshot, now)
    if (error) return error
    this.cache.delete(key)
    if (this.cache.size >= 24) this.cache.delete(this.cache.keys().next().value!)
    this.cache.set(key, snapshot)
  }
}
