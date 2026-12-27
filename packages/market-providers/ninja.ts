import { label, record, validCatalog } from './catalog.ts'
import type { Category, Catalog, Row } from './catalog.ts'
import { positive, units } from './index.ts'

function metadata(data: unknown, names: Map<string, string>) {
  if (!Array.isArray(data)) return
  for (const entry of data) {
    if (!record(entry) || !label(entry.id) || !label(entry.name)) continue
    const previous = names.get(entry.id)
    if (previous && previous !== entry.name) throw Error('Conflicting currency metadata')
    names.set(entry.id, entry.name)
  }
}

// Keep ambiguous and poorly sampled rows so that a better-looking duplicate cannot win.
function observation(row: Record<string, unknown>, unique: boolean, names: Map<string,string>): Row {
  const name = unique ? row.name : label(row.id) ? names.get(row.id) : undefined
  if (!label(name)) throw Error('Missing item identity')
  const result: Row = { name }
  if (typeof row.primaryValue === 'number' && positive(row.primaryValue)) result.price = row.primaryValue
  if (row.variant != null && row.variant !== '') {
    if (!label(row.variant)) throw Error('Invalid variant')
    result.variant = row.variant
  }
  if (unique) {
    if (label(row.baseType)) result.base = row.baseType
    if (typeof row.corrupted === 'boolean') result.corrupted = row.corrupted
    if (typeof row.listingCount === 'number' && Number.isSafeInteger(row.listingCount) && row.listingCount >= 0)
      result.listings = row.listingCount
  } else if (typeof row.volumePrimaryValue === 'number' && Number.isFinite(row.volumePrimaryValue) && row.volumePrimaryValue >= 0) {
    result.volume = row.volumePrimaryValue
  }
  return result
}

export function normalize(data: unknown, league: string, category: Category, observed: number): Catalog {
  if (!record(data) || !record(data.core) || !Array.isArray(data.lines) || data.lines.length > 5000)
    throw Error('Invalid overview')
  const core = data.core
  const unit = units.find(u => u.toLowerCase() === core.primary)
  if (!unit) throw Error('Unsupported reference currency')
  const rates: Catalog['rates'] = {}
  if (record(core.rates)) {
    for (const other of units) {
      const rate = core.rates[other.toLowerCase()]
      if (other !== unit && typeof rate === 'number' && positive(rate)) rates[other] = rate
    }
  }
  const names = new Map<string,string>()
  metadata(core.items, names)
  metadata(data.items, names)
  const rows = data.lines.map((line: unknown) => {
    if (!record(line)) throw Error('Invalid observation')
    return observation(line, category.startsWith('Unique'), names)
  })
  const catalog = { league, category, observed, unit, rates, rows }
  if (!validCatalog(catalog, league, category)) throw Error('Invalid catalog')
  return catalog
}
