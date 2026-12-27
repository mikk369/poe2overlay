import { positive, units } from './index.ts'
import type { Unit } from './index.ts'

export const categories = [
  'Currency', 'Essences', 'Runes', 'Ritual', 'SoulCores', 'Fragments', 'Breach',
  'UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks',
  'UniqueJewels', 'UniqueCharms', 'UniqueSanctumRelics', 'UniqueTablets'
] as const
export type Category = typeof categories[number]
export type League = { id: string, name: string }
export type Row = {
  name: string
  base?: string
  variant?: string
  corrupted?: boolean
  price?: number
  volume?: number
  listings?: number
}
export type Catalog = {
  league: string
  category: Category
  observed: number
  unit: Unit
  rates: Partial<Record<Unit, number>>
  rows: Row[]
}
export type Result<T> = { data: T } | { error: string }
export const hour = 3600000

export function isCategory(value: unknown): value is Category {
  return categories.some(category => category === value)
}

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function label(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 160 && !!value.trim() && !/[\x00-\x1f\x7f]/.test(value)
}

export function leagues(value: unknown): League[] {
  if (!Array.isArray(value) || !value.length || value.length > 32) throw Error('Invalid leagues')
  const ids = new Set<string>()
  return value.map((row: unknown) => {
    if (!record(row) || !label(row.id) || !label(row.name) || ids.has(row.id)) throw Error('Invalid league')
    ids.add(row.id)
    return { id: row.id, name: row.name }
  })
}

function validRow(row: unknown): row is Row {
  return record(row) && label(row.name) &&
    (row.base === undefined || label(row.base)) &&
    (row.variant === undefined || label(row.variant)) &&
    (row.corrupted === undefined || typeof row.corrupted === 'boolean') &&
    (row.price === undefined || (typeof row.price === 'number' && positive(row.price))) &&
    (row.volume === undefined || (typeof row.volume === 'number' && Number.isFinite(row.volume) && row.volume >= 0)) &&
    (row.listings === undefined || (typeof row.listings === 'number' && Number.isSafeInteger(row.listings) && row.listings >= 0))
}

export function validCatalog(value: unknown, league: string, category: Category): value is Catalog {
  if (!record(value) || value.league !== league || value.category !== category ||
      !units.some(unit => unit === value.unit) || !record(value.rates) ||
      typeof value.observed !== 'number' || !Number.isSafeInteger(value.observed) || value.observed <= 0 ||
      !Array.isArray(value.rows) || value.rows.length > 5000) return false
  return Object.entries(value.rates).every(([key, rate]) =>
    units.some(unit => key === unit && unit !== value.unit) && typeof rate === 'number' && positive(rate)
  ) && value.rows.every(validRow)
}

export async function boundedJson(response: Response, limit: number): Promise<unknown> {
  if (!response.body) throw Error('Missing response')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let text = ''
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return JSON.parse(text + decoder.decode())
      size += value.byteLength
      if (size > limit) throw Error('Oversized response')
      text += decoder.decode(value, { stream: true })
    }
  } finally { await reader.cancel() }
}
