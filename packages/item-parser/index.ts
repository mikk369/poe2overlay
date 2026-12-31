import type { Item, ModifierHeader, ModifierLine, Roll } from '../item-model/index.ts'

// Accept adjacent value(low-high) triples only. A partial match in a damage
// pair or a malformed annotation must not produce a misleading roll meter.
function copiedRolls(text:string, values:number[]):Roll[] | undefined {
  if (!text.includes('(') || !values.length || values.length % 3) return
  const rolls:Roll[] = []
  for (const match of text.matchAll(/(?:^|\s)([+-]?[\d,]+(?:\.\d+)?)\(([+-]?[\d,]+(?:\.\d+)?)-([+-]?[\d,]+(?:\.\d+)?)\)(?=%?(?:\s|$))/g)) {
    const parts = match.slice(1)
    if (parts.some(s => !/^[+-]?(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,4})?$/.test(s))) return
    const [value,min,max] = parts.map(s => Number(s.replaceAll(',', '')))
    if (value < min || value > max) return
    rolls.push({value,min,max})
  }
  if (rolls.length * 3 === values.length) return rolls
}

function copiedHeader(kind:string, text:string):ModifierHeader {
  const header:ModifierHeader = {kind:kind.toLowerCase(),text}
  const tier = text.match(/^\{\s*(?:Prefix|Suffix) Modifier(?: "[^"]+")? \(Tier: ([1-9]\d?)\)(?:\s+—\s+[^(){}]+)?\s*\}$/i)
  if (tier) header.tier = Number(tier[1])
  return header
}

function modifierLine(text: string, header?: ModifierHeader): ModifierLine | undefined {
  const tag = text.match(/\((implicit|explicit|rune|enchant|fractured|crafted|scourge|desecrated|sanctified)\)$/i)
  if (!tag && !header && !/^[+-]?\d.*(?: to | increased | reduced | more | less | chance )|^Adds \d/.test(text)) return

  const values: number[] = []
  // A dash immediately after a digit separates bounds, as in 10-20 or -5--2.
  const tokens = text.match(/(?:(?<!\d)[+-])?\d+(?:[.,]+\d+)*/g) ?? []
  for (const token of tokens) {
    if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(token)) return
    const value = Number(token.replaceAll(',', ''))
    if (Math.abs(value) > Number.MAX_SAFE_INTEGER) return
    values.push(value)
  }
  const kind = tag?.[1].toLowerCase() ?? header?.kind ?? 'unclassified'
  const rolls = copiedRolls(text,values)
  return { kind, text, values, header, ...(rolls && {rolls}) }
}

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

function addField(item: Item, text: string, repeated: ReadonlySet<string>) {
  if (/^(Item Class|Rarity):/.test(text)) throw Error('Inspect one item at a time.')
  const field = fieldName(text)
  if (field && repeated.has(field)) {
    item.unknown.push(text)
    return
  }
  const level = text.match(/^Item Level: (\d+)$/)
  const quality = text.match(/^Quality: \+?(\d+)%(?: \(augmented\))?$/)
  const stack = stackSize(text)
  if (level && Number.isSafeInteger(Number(level[1]))) item.level = Number(level[1])
  else if (quality && Number.isSafeInteger(Number(quality[1]))) item.quality = Number(quality[1])
  else if (stack) item.stack = stack
  else if (text.startsWith('Sockets: ')) item.sockets = text.slice(9)
  else if (/^(Requirements|Level|Str|Dex|Int|Strength|Dexterity|Intelligence|Armour|Evasion Rating|Energy Shield|Physical Damage|Elemental Damage|Chaos Damage|Critical Hit Chance|Attacks per Second|Waystone Tier|Weapon Range|Block Chance):/.test(text)) item.properties.push(text)
  else item.unknown.push(text)
}

function addBlock(item: Item, lines: string[], repeated: ReadonlySet<string>) {
  let header: ModifierHeader | undefined
  function endHeader() {
    // A header without a usable line still needs to appear in manual review.
    if (header && item.modifiers.at(-1)?.header !== header) item.unknown.push(header.text)
    header = undefined
  }
  for (const text of lines) {
    if (text.startsWith('{')) {
      endHeader()
      const meta = text.match(/^\{\s*(Prefix|Suffix|Implicit|Rune|Enchant) Modifier\b.*\}$/i)
      if (meta) header = copiedHeader(meta[1],text)
      else item.unknown.push(text)
    } else if (/^[A-Za-z][^:]*:/.test(text)) {
      endHeader()
      addField(item, text, repeated)
    } else if (/^(Corrupted|Sanctified|Unidentified|Mirrored|Split|Fractured|Desecrated|Unmodifiable)$/.test(text)) {
      endHeader()
      item.states.push(text)
    } else {
      const line = modifierLine(text, header)
      if (line) item.modifiers.push(line)
      else {
        endHeader()
        item.unknown.push(text)
      }
    }
  }
  endHeader()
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
  for (const group of groups) addBlock(item, group, repeated)
  return item
}
