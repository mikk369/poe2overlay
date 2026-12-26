import type { Item } from '../item-model/index.ts'

export function parseItem(raw: string): Item {
  if (raw.length > 32768) throw Error('Copy one item under 32 KiB.')
  const [header, ...blocks] = raw.trim().split(/\r?\n-{4,}[ \t]*(?:\r?\n|$)/)
  const lines = header.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
  const category = lines[0]?.match(/^Item Class: (.+)$/)?.[1]
  if (category) lines.shift()
  const rarity = lines.shift()?.match(/^Rarity: (.+)$/)?.[1]
  if (!rarity || !lines.length || lines.length > 2 || !blocks.length || lines.some(s => s.includes(':')))
    throw Error('Copy a single English item including its rarity and separator lines.')

  const item: Item = {
    raw, category, rarity, name: lines[0],
    base: lines[1] ?? (rarity === 'Normal' ? lines[0] : undefined),
    properties: [], states: [], modifiers: [], unknown: []
  }
  for (const block of blocks) {
    let source = ''
    for (const text of block.split(/\r?\n/).map(s => s.trim()).filter(Boolean)) {
      if (/^(Item Class|Rarity):/.test(text)) throw Error('Inspect one item at a time.')
      const level = text.match(/^Item Level: (\d+)$/)
      const quality = text.match(/^Quality: \+?(\d+)%(?: \(augmented\))?$/)
      const stack = text.match(/^Stack Size: ([\d,]+)\/([\d,]+)$/)
      const tag = text.match(/\((implicit|explicit|rune|enchant|fractured|crafted|scourge|desecrated|sanctified)\)$/i)
      const meta = text.match(/^\{\s*(Prefix|Suffix|Implicit|Rune|Enchant) Modifier\b/i)
      if (level) item.level = Number(level[1])
      else if (quality) item.quality = Number(quality[1])
      else if (stack) item.stack = { amount: Number(stack[1].replaceAll(',', '')), capacity: Number(stack[2].replaceAll(',', '')) }
      else if (text.startsWith('Sockets: ')) item.sockets = text.slice(9)
      else if (/^(Corrupted|Sanctified|Unidentified|Mirrored|Split|Fractured|Desecrated|Unmodifiable)$/.test(text)) item.states.push(text)
      else if (/^(Requirements|Level|Str|Dex|Int|Strength|Dexterity|Intelligence|Armour|Evasion Rating|Energy Shield|Physical Damage|Elemental Damage|Chaos Damage|Critical Hit Chance|Attacks per Second|Waystone Tier|Weapon Range|Block Chance):/.test(text)) item.properties.push(text)
      else if (meta) {
        source = meta[1].toLowerCase()
        item.properties.push(text)
      } else if (tag || source || /^[+-]?\d.*(?: to | increased | reduced | more | less | chance )|^Adds \d/.test(text)) {
        // Numeric tokens are evidence only, including ranges in advanced descriptions.
        const values = text.match(/[+-]?\d+(?:\.\d+)?/g)?.map(Number) ?? []
        item.modifiers.push({ kind: tag?.[1].toLowerCase() ?? (source || 'unclassified'), text, values })
      } else item.unknown.push(text)
    }
  }
  return item
}
