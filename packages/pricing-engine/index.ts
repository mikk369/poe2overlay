import type { Item } from '../item-model/index.ts'
const weapons = new Set([
  'Bows','Wands','Staves','Quarterstaves','Crossbows','Spears','Sceptres',
  'One Hand Maces','Two Hand Maces','Claws','Daggers','Flails','Talismans','One Hand Swords','Two Hand Swords'
])
export function isWeapon(item: Item) {
  return weapons.has(item.category ?? '')
}
const equipment = new Set([
  ...weapons, 'Body Armours','Boots','Gloves','Helmets','Rings','Amulets','Belts',
  'Quivers','Shields','Foci','Jewels'
])
export function eligible(item:Item) {
  return item.rarity === 'Rare' && !!item.category && !!item.base && !item.stack &&
    !item.states.includes('Unidentified') && equipment.has(item.category)
}

export function estimate(text:string, observed:number, now:number) {
  if (!Number.isFinite(observed) || !Number.isFinite(now) || observed > now || now - observed >= 3600000)
    return { error:'Use listings checked in the last hour.' }
  if (text.length > 8192) return {error:'Limit the comparison to 8,192 characters.'}
  const lines = text.trim().split(/\r?\n/)
  if (lines.length > 100) return {error:'Limit the comparison to 100 listings.'}
  const seen = new Set<string>()
  const prices:number[] = []
  for (const line of lines) {
    const row = line.trim().match(/^([\w-]{1,60})\s+(\d{1,8}(?:\.\d{1,4})?)$/)
    if (!row || Number(row[2]) <= 0) return {error:'Enter one listing ID and positive price per line.'}
    const id = row[1].toLowerCase()
    if (seen.has(id)) return {error:'Duplicate listing ID. Check the sample.'}
    seen.add(id)
    // Keep comparisons in ten-thousandths so decimal boundary prices compare exactly.
    prices.push(Math.round(Number(row[2]) * 10000))
  }
  const n = prices.length
  if (n < 5) return {error:'Insufficient evidence. Add at least five independent listings.'}
  prices.sort((a,b) => a-b)
  const quantile = (fraction:number) => {
    const index = (n-1)*fraction
    const weight = index % 1
    return prices[Math.floor(index)]*(1-weight)+prices[Math.ceil(index)]*weight
  }
  const low = quantile(.25), median = quantile(.5), high = quantile(.75)
  const min = prices[0], max = prices[n-1]
  if (min <= median/3 || max >= median*3 || high > low*2)
    return {error:'Wide spread or possible price manipulation. Review all listings.'}
  const display = (amount: number) => Math.round(amount) / 10000
  return { low:display(low), median:display(median), high:display(high), min:display(min), max:display(max), n,
    quality:n >= 10 && high*5 <= low*7 ? 'Moderate' : 'Limited' }
}
