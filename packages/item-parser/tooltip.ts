import type { Item } from '../item-model/index.ts'

// Screen text lacks clipboard rarity and separators. Only recognize an explicit
// stack next to an unambiguous English currency name. Preserve unedited OCR.
export function tooltipStack(raw:string):Item | undefined {
  if (raw.length > 32768) return
  const lines = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const stacks = lines.filter(line => /^stack size/i.test(line))
  if (stacks.length !== 1) return
  const match = stacks[0].match(/^Stack Size:\s*(\d{1,5})\s*\/\s*(\d{1,5})$/i)
  const title = lines[lines.indexOf(stacks[0])-1]
  if (!match || !title || !/^(?:Divine Orb|Exalted Orb|Chaos Orb|Regal Orb|Orb of (?:Alchemy|Augmentation|Transmutation|Annulment))$/i.test(title)) return
  const amount = Number(match[1]), capacity = Number(match[2])
  if (!amount || amount > capacity) return
  const name = title.toLowerCase().replace(/\b(?!of\b)[a-z]/g,s => s.toUpperCase())
  return {raw,name,category:'Currency',rarity:'Currency',stack:{amount,capacity},
    properties:[],modifiers:[],states:[],unknown:lines.filter(line => line !== title && line !== stacks[0])}
}
