import type { Step } from './index.ts'

// Each accepted plan has at most six steps. Integer arithmetic avoids currency drift.
const scale = 100000
function ticks(text:string) {
  const match = text.trim().match(/^(\d{1,9})(?:\.(\d{1,5}))?$/)
  if (!match) return
  return Number(match[1]) * scale + Number((match[2] ?? '').padEnd(5, '0'))
}

export function validAmount(text:string) {
  return ticks(text) !== undefined
}

export function materialCost(text:string) {
  const amount = ticks(text)
  if (amount && amount > 0) return amount / scale
}

export type Path = { steps:Step[], low:string, high:string }

export function comparison(path:Path, current:string) {
  if (!path.steps.length || path.steps.length > 6) return
  let cost = 0
  for (const step of path.steps) {
    if (typeof step.cost !== 'number') return
    const amount = ticks(String(step.cost))
    if (!amount) return
    cost += amount
  }
  const now = ticks(current), low = ticks(path.low), high = ticks(path.high)
  const target = now === undefined ? undefined : now + cost
  const reversed = low !== undefined && high !== undefined && low > high
  function delta(value:number | undefined) {
    if (!reversed && value !== undefined && target !== undefined) return (value - target) / scale
  }
  return {
    cost:cost / scale,
    breakEven:target === undefined ? undefined : target / scale,
    unchanged:-cost / scale,
    downside:delta(low),
    upside:delta(high),
    reversed
  }
}

export function settlement(purchase:string, materials:string, sale:string) {
  const paid = ticks(purchase), spent = ticks(materials), sold = ticks(sale)
  if (spent === undefined || sold === undefined) return
  return {
    afterMaterials:(sold - spent) / scale,
    profit:paid === undefined ? undefined : (sold - spent - paid) / scale
  }
}
