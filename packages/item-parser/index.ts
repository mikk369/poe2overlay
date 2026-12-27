import type { Item } from '../item-model/index.ts'

function stackSize(text: string): Item['stack'] {
  const match = text.match(/^Stack Size: ([\d,]+)\/([\d,]+)$/)
  if (!match) return
  const parts = match.slice(1)
  if (!parts.every(part => /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(part))) return
  const [amount, capacity] = parts.map(part => Number(part.replaceAll(',', '')))
  if (Number.isSafeInteger(amount) && Number.isSafeInteger(capacity) && amount > 0 && amount <= capacity)
    return { amount, capacity }
}

function fieldName(line: string) {
  return line.match(/^(Item Level|Quality|Stack Size|Sockets):/)?.[1]
}

function repeatedFields(groups: string[][]) {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const lines of groups) {
    for (const line of lines) {
      const field = fieldName(line)
      if (!field) continue
      if (seen.has(field)) repeated.add(field)
      seen.add(field)
    }
  }
  return repeated
}

export function parseItem(raw: string): Item {
  if (raw.length > 32768) throw Error('Copy one item of at most 32,768 UTF-16 code units.')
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
  const groups = blocks.map(block => block.split(/\r?\n/).map(s => s.trim()).filter(Boolean))
  const repeated = repeatedFields(groups)
  for (const group of groups) {
    let source = ''
    for (const text of group) {
      if (/^(Item Class|Rarity):/.test(text)) throw Error('Inspect one item at a time.')
      // New headers and named fields end the previous advanced modifier.
      if (/^(?:\{|[A-Za-z][^:]*:)/.test(text)) source = ''
      const field = fieldName(text)
      if (field && repeated.has(field)) {
        item.unknown.push(text)
        continue
      }
      const level = text.match(/^Item Level: (\d+)$/)
      const quality = text.match(/^Quality: \+?(\d+)%(?: \(augmented\))?$/)
      const stack = stackSize(text)
      const tag = text.match(/\((implicit|explicit|rune|enchant|fractured|crafted|scourge|desecrated|sanctified)\)$/i)
      const meta = text.match(/^\{\s*(Prefix|Suffix|Implicit|Rune|Enchant) Modifier\b.*\}$/i)
      if (level && Number.isSafeInteger(Number(level[1]))) item.level = Number(level[1])
      else if (quality && Number.isSafeInteger(Number(quality[1]))) item.quality = Number(quality[1])
      else if (stack) item.stack = stack
      else if (text.startsWith('Sockets: ')) item.sockets = text.slice(9)
      else if (/^(Corrupted|Sanctified|Unidentified|Mirrored|Split|Fractured|Desecrated|Unmodifiable)$/.test(text)) {
        source = ''
        item.states.push(text)
      }
      else if (/^(Requirements|Level|Str|Dex|Int|Strength|Dexterity|Intelligence|Armour|Evasion Rating|Energy Shield|Physical Damage|Elemental Damage|Chaos Damage|Critical Hit Chance|Attacks per Second|Waystone Tier|Weapon Range|Block Chance):/.test(text)) item.properties.push(text)
      else if (meta) {
        source = meta[1].toLowerCase()
        item.properties.push(text)
      } else if (tag || source || /^[+-]?\d.*(?: to | increased | reduced | more | less | chance )|^Adds \d/.test(text)) {
        // Numeric tokens are evidence only, including ranges in advanced descriptions.
        const values = text.match(/[+-]?\d+(?:\.\d+)?/g)?.map(Number) ?? []
        if (!values.every(Number.isFinite)) { item.unknown.push(text); continue }
        item.modifiers.push({ kind: tag?.[1].toLowerCase() ?? (source || 'unclassified'), text, values })
      } else item.unknown.push(text)
    }
  }
  return item
}
