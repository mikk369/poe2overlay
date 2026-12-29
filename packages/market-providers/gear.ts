import { hour, label, record } from './catalog.ts'
import type { Item } from '../item-model/index.ts'

const classes: Record<string,string> = {
  Wand:'Wands', Bow:'Bows', Spear:'Spears', Quarterstaff:'Quarterstaves', Sceptre:'Sceptres',
  Crossbow:'Crossbows', 'Two Hand Mace':'Two Hand Maces', Quiver:'Quivers', Focus:'Foci',
  Talisman:'Talismans', Staff:'Staves', 'One Hand Sword':'One Hand Swords',
  'Two Hand Sword':'Two Hand Swords', Dagger:'Daggers', Trap:'Traps', Jewel:'Jewels',
  Amulet:'Amulets', Ring:'Rings', Belt:'Belts', Helmet:'Helmets', Gloves:'Gloves',
  Boots:'Boots', 'Body Armour':'Body Armours'
}
export const bands = ['1','2','3','5','10','30','50-100','100-300']
type Publication = { league:string, observed:number, batch:number }
export type GearBase = { category:string, base:string, itemClass:string }
export type GearCatalog = Publication & { bases:GearBase[] }
export type AskingRow = {
  level:number, amount:number, corrupted:boolean, mods:string[], fractured:boolean, desecrated:boolean
}
export type Listings = Publication & { rows:AskingRow[], sampled:string[] }
export type GearMode = 'current' | 'historical'

export function gearAge(observed:number, now:number):GearMode | 'expired' {
  const age = now - observed
  if (!Number.isFinite(age) || age < 0 || age >= 2 * hour) return 'expired'
  return age < hour ? 'current' : 'historical'
}

export class GearPublicationError extends Error {}

function plain(text:string) {
  return text.replace(/\[(?:[^\[\]|]+\|)?([^\[\]|]+)\]/g,'$1')
}

function publication(data:Record<string,unknown>, now:number): Publication {
  const {season,asOf,batchId} = data
  if (data.sample !== false || !label(season) || typeof asOf !== 'string' ||
      !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(asOf) ||
      typeof batchId !== 'number' || !Number.isSafeInteger(batchId) || batchId < 1)
    throw Error('Invalid publication')
  const observed = Date.parse(asOf)
  if (!Number.isFinite(observed)) throw Error('Invalid timestamp')
  if (observed > now) throw new GearPublicationError('Snapshot time is in the future. Check the Windows clock.')
  if (gearAge(observed,now) === 'expired')
    throw new GearPublicationError('Latest snapshot is ' + Math.floor((now-observed)/60000) + ' minutes old. Wait for a newer snapshot or use the manual worksheet.')
  return {league:season,observed,batch:batchId}
}

export function gearCatalog(input:unknown, now:number):GearCatalog {
  if (!record(input) || !record(input.categories) || !record(input.bandsByCategory)) throw Error()
  const bases:GearBase[] = []
  for (const [key, names] of Object.entries(input.categories)) {
    const category = plain(key)
    const published = input.bandsByCategory[key]
    if (!Object.hasOwn(classes,category) || !Array.isArray(published) || !bands.every(b => published.includes(b))) continue
    if (!Array.isArray(names) || names.length > 500 || !names.every(label)) throw Error()
    for (const base of names) bases.push({category,base,itemClass:classes[category]})
  }
  if (!bases.length) throw Error()
  return {...publication(input,now),bases}
}

export function identifyBase(catalog:GearCatalog, item?:Item, tooltip?:string) {
  const lines = tooltip?.split(/\r?\n/).map(line => line.trim().toLowerCase())
  const found = catalog.bases.filter(entry => lines
    ? lines.includes(entry.base.toLowerCase())
    : item?.rarity === 'Rare' && item.category === entry.itemClass && item.base === entry.base &&
      !item.stack && !item.states.includes('Unidentified'))
  if (found.length === 1) return found[0]
}

function askingRow(row:Record<string,unknown>): AskingRow | undefined {
  const {ilvl,price,mods,corrupted,crafting} = row
  if (row.rarity !== 'rare' || typeof corrupted !== 'boolean' || typeof ilvl !== 'number' ||
      !Number.isInteger(ilvl) || ilvl < 1 || ilvl > 100 || !record(price) || price.currency !== 'divine' ||
      typeof price.amount !== 'number' || !Number.isFinite(price.amount) || price.amount <= 0 ||
      !record(crafting) || typeof crafting.hasFractured !== 'boolean' || typeof crafting.hasDesecrated !== 'boolean' ||
      !Array.isArray(mods) || mods.length > 32 || !mods.every(m => Array.isArray(m) && label(m[1]))) return
  return {level:ilvl,amount:price.amount,corrupted,fractured:crafting.hasFractured,
    desecrated:crafting.hasDesecrated,mods:mods.map(m => plain(m[1]) + (label(m[2]) ? ' (' + m[2] + ')' : ''))}
}

export function listings(input:unknown, now:number, catalog:GearCatalog, target:GearBase, mode:GearMode = 'current'):Listings {
  if (!record(input) || !label(input.category) || plain(input.category) !== target.category ||
      input.detail !== 'compact' || input.offset !== 0 || !Array.isArray(input.groups) || input.groups.length > bands.length)
    throw Error()
  const meta = publication(input,now)
  if (meta.batch !== catalog.batch || meta.observed !== catalog.observed || meta.league !== catalog.league ||
      gearAge(meta.observed,now) !== mode)
    throw new GearPublicationError('Snapshot changed. Reload the league before checking prices.')
  const rows:AskingRow[] = []
  const sampled:string[] = []
  const seen = new Set<string>()
  for (const group of input.groups) {
    if (!record(group) || group.base !== target.base || !label(group.band) ||
        !bands.includes(group.band) || sampled.includes(group.band) ||
        !Array.isArray(group.records) || group.records.length > 5) throw Error()
    sampled.push(group.band)
    for (const row of group.records) {
      if (!record(row) || !label(row.id) || seen.has(row.id)) continue
      seen.add(row.id)
      const ask = askingRow(row)
      if (ask) rows.push(ask)
    }
  }
  return {...meta,rows,sampled}
}

// The optional wording filter keeps signs, percentages, tags and number count.
// Neither kind of text match establishes affix tier or slot.
function normalize(text:string, wording:boolean) {
  const cleaned = plain(text).replace(/ \(explicit\)$/i,'').trim().toLowerCase()
  return wording ? cleaned.replace(/\d+(?:,\d{3})*(?:\.\d+)?/g,'#') : cleaned
}
export function compareMods(row:AskingRow, lines:string[], wording=false) {
  const wanted = new Set(lines.map(line => normalize(line,wording)))
  return row.mods.filter(m => wanted.delete(normalize(m,wording)))
}

export function selectableLines(rows:AskingRow[], lines:string[]) {
  const supported = new Set(rows.flatMap(row => row.mods.map(m => normalize(m,true))))
  return lines.filter(line => supported.delete(normalize(line,true)))
}
