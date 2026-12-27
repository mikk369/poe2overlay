import type { Item } from '../item-model/index.ts'
import { eligible, isWeapon } from './index.ts'

export type TradeFilter = {
  id: string
  label: string
  value?: number
  signed?: boolean
  evidence?: string
}
export type Bounds = { min: string, max: string }
export type Ranges = Partial<Record<string, Bounds>>
export type ComparisonMode = 'Exact' | 'Range'

const damageTypes = ['Physical', 'Elemental', 'Chaos'] as const

function damageAverage(text: string, elemental: boolean) {
  const parts = text.split(/,\s*/)
  if (parts.length > (elemental ? 3 : 1)) return
  let sum = 0
  for (const part of parts) {
    const pair = part.match(/^(\d{1,6})\s*-\s*(\d{1,6})(?: \(augmented\))?$/)
    if (!pair || Number(pair[1]) > Number(pair[2])) return
    sum += Number(pair[1]) + Number(pair[2])
  }
  return sum / 2
}

function singleProperty(item: Item, name: string) {
  const prefix = name + ':'
  const fields = item.properties.filter(line => line.startsWith(prefix))
  if (fields.length === 1) return fields[0].slice(prefix.length).trim()
}

// Use displayed weapon properties only. A modifier may already affect those numbers.
export function weaponDps(item: Item): TradeFilter[] {
  if (!isWeapon(item)) return []
  const speed = singleProperty(item, 'Attacks per Second')?.match(/^(\d{1,2}(?:\.\d{1,3})?)(?: \(augmented\))?$/)
  if (!speed || Number(speed[1]) <= 0) return []
  const aps = Number(speed[1])
  return damageTypes.flatMap(type => {
    const damage = singleProperty(item, type + ' Damage')
    if (!damage) return []
    const average = damageAverage(damage, type === 'Elemental')
    if (average === undefined) return []
    const value = Number((average * aps).toFixed(4))
    return [{ id:'dps-' + type, label:type + ' DPS · ' + value, value, evidence:average + ' average × ' + aps + ' attacks/s' }]
  })
}

function propertyValue(text: string) {
  const match = text.match(/^(?:Armour|Evasion Rating|Energy Shield): (\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?: \(augmented\))?$/)
    ?? text.match(/^(?:Critical Hit Chance|Block Chance): (\d{1,3}(?:\.\d{1,4})?)%(?: \(augmented\))?$/)
    ?? text.match(/^Attacks per Second: (\d{1,2}(?:\.\d{1,3})?)(?: \(augmented\))?$/)
  if (match) return Number(match[1].replaceAll(',', ''))
}

export function tradeFilters(item: Item): TradeFilter[] {
  if (!eligible(item)) return []
  const filters = weaponDps(item)
  const names = new Map<string, number>()
  for (const text of item.properties) {
    const name = text.split(':', 1)[0]
    names.set(name, (names.get(name) ?? 0) + 1)
  }
  item.properties.forEach((text, i) => {
    if (text === 'Requirements:') return
    const unique = names.get(text.split(':', 1)[0]) === 1
    const value = unique ? propertyValue(text) : undefined
    filters.push({ id:'property-' + i, label:text, value })
  })
  if (item.quality !== undefined) filters.push({ id:'quality', label:'Quality: ' + item.quality + '%', value:item.quality })
  if (item.sockets) filters.push({ id:'sockets', label:'Sockets: ' + item.sockets })
  item.modifiers.forEach((mod, i) => {
    // Only a single leading roll can be edited. Keep bounds and multi-value lines intact.
    const single = mod.values.length === 1 && /^[+-]?\d[\d,]*(?:\.\d{1,4})?%?\s/.test(mod.text)
    filters.push({ id:'modifier-' + i, label:mod.text, evidence:mod.header?.text,
      signed:true, value:single ? mod.values[0] : undefined })
  })
  return filters
}

export function boundsFor(filter: TradeFilter, ranges: Ranges): Bounds | undefined {
  if (filter.value === undefined || Math.abs(filter.value) > 999999999) return
  const original = String(filter.value)
  return ranges[filter.id] ?? { min:original, max:original }
}

export function rangeProfile(filters: TradeFilter[], ranges: Ranges) {
  const changes: string[] = []
  for (const filter of filters) {
    const bounds = boundsFor(filter, ranges)
    if (!bounds || filter.value === undefined) continue
    const [min, max] = [bounds.min, bounds.max].map(text =>
      /^[+-]?\d{1,9}(?:\.\d{1,4})?$/.test(text) ? Number(text) : NaN)
    if (!Number.isFinite(min) || !Number.isFinite(max) || (!filter.signed && min < 0) ||
        min > filter.value || max < filter.value)
      return { error:'Enter a valid minimum and maximum that include ' + filter.value + ' for ' + filter.label + '.' }
    if (min !== max) changes.push(filter.label + ' → ' + min + ' to ' + max)
  }
  if (!changes.length) return { error:'Widen at least one selected value or use Exact.' }
  return { changes }
}
