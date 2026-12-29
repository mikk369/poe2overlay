import type { Item } from '../item-model/index.ts'
import { categories, hour } from './catalog.ts'
import type { Catalog, Category, Row } from './catalog.ts'
import { convert, positive } from './index.ts'

const equipment: Partial<Record<Category, string[]>> = {
  UniqueAccessories: ['Rings','Amulets','Belts'],
  UniqueWeapons: ['Bows','Wands','Staves','Quarterstaves','Crossbows','Spears','Sceptres',
    'One Hand Maces','Two Hand Maces','Claws','Daggers','Flails','Talismans','One Hand Swords','Two Hand Swords'],
  UniqueArmours: ['Boots','Gloves','Helmets','Body Armours','Shields','Foci','Quivers','Bucklers'],
  UniqueFlasks: ['Life Flasks','Mana Flasks','Flasks'],
  UniqueCharms: ['Charms'], UniqueJewels: ['Jewels'], UniqueSanctumRelics: ['Relics'],
  UniqueTablets: ['Precursor Tablets']
}

export function supported(item: Item): Category[] {
  const {category} = item
  if (!category) return []
  if (item.rarity === 'Currency' && item.stack && !item.base && !item.states.length &&
      ['Currency','Stackable Currency'].includes(category))
    return categories.filter(c => !c.startsWith('Unique'))
  if (item.rarity !== 'Unique' || !item.base || item.stack ||
      item.states.some(state => state !== 'Corrupted')) return []
  return categories.filter(c => equipment[c]?.includes(category))
}

export function matches(item: Item, catalog: Catalog): Row[] {
  if (!supported(item).includes(catalog.category)) return []
  if (item.rarity === 'Currency') return exchangeRows(item.name, catalog)
  return catalog.rows.filter(row => row.name === item.name && row.base === item.base &&
    row.corrupted === item.states.includes('Corrupted'))
}

function exchangeRows(name:string, catalog:Catalog) {
  return catalog.rows.filter(row => row.name === name && !row.base && row.corrupted === undefined && !row.variant)
}

export function freshness(catalog: Catalog, now: number) {
  if (!Number.isFinite(now) || catalog.observed > now) return 'Invalid observation time. Check your clock.'
  if (now - catalog.observed >= hour) return 'Stale aggregate. No recent observation available.'
}

export function aggregate(item: Item, catalog: Catalog, variant: string, now: number) {
  const exact = matches(item, catalog).filter(row => (row.variant ?? '') === variant)
  const count = item.rarity === 'Unique' ? 1 : item.stack?.amount
  return quote(exact, catalog, count, now)
}

export function materialQuote(material:string, catalog:Catalog, now:number) {
  if (catalog.category !== 'Currency') return {error:'Requires a currency overview.'}
  return quote(exchangeRows(material, catalog), catalog, 1, now)
}

function quote(exact:Row[], catalog:Catalog, count:number | undefined, now:number) {
  const warning = freshness(catalog, now)
  if (warning) return { error: warning }
  if (!exact.length) return { error: 'No matching aggregate for this variant and state.' }
  if (exact.length !== 1) return { error: 'Ambiguous aggregate. Multiple rows match.' }
  const [row] = exact
  if (catalog.category.startsWith('Unique')) {
    if (row.listings === undefined) return { error: 'Insufficient evidence. Listing count unavailable.' }
    if (row.listings < 5) return { error: 'Insufficient evidence. ' + row.listings + ' listings reported. At least five required.' }
  } else if (!row.volume) return { error: 'Insufficient evidence. No reported trading volume.' }
  if (!row.price || !positive(row.price) || !count || !Number.isSafeInteger(count) || count < 1)
    return { error: 'Missing price or stack size.' }
  const amounts = convert({ price:row.price, unit:catalog.unit, rates:catalog.rates }, count)
  // The provider rounds the primary price and its reciprocal independently.
  if (catalog.category === 'Currency') {
    const self = amounts.find(a => row.name === a.unit + ' Orb')
    if (self) {
      if (self.each < 0.99 || self.each > 1.01)
        return { error: 'Inconsistent exchange rates. Verify the source before pricing.' }
      self.each = 1
      self.total = count
    }
  }
  return { row, count, amounts }
}
