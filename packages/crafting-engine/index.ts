import type { Item } from '../item-model/index.ts'

const classes = new Set(['Body Armours','Boots','Gloves','Helmets','Bows','Rings','Amulets','Belts'])
export const rules = [
  {from:'Normal', to:'Magic', material:'Orb of Transmutation'},
  {from:'Magic', to:'Rare', material:'Regal Orb'}
] as const
export type Step = {material:string, cost:number, to:string}

export function next(item:Item, steps:Step[]) {
  if (!classes.has(item.category ?? '') || item.states.length || item.unknown.length ||
      item.stack || !item.level || !['Normal','Magic'].includes(item.rarity)) return
  if (item.rarity === 'Normal' && item.modifiers.some(m => m.kind !== 'implicit')) return
  let rarity = item.rarity
  for (const step of steps) {
    const rule = rules.find(r => r.from === rarity && r.to === step.to && r.material === step.material)
    if (!rule) return
    rarity = rule.to
  }
  return rules.find(r => r.from === rarity)
}

export function scenario(steps:Step[], current:string, outcome:string) {
  const values = [current, outcome]
  if (!steps.length || values.some(s => !s.trim() || !Number.isFinite(Number(s)) || Number(s) < 0)) return
  const cost = steps.reduce((sum, step) => sum + step.cost, 0)
  const delta = Number(outcome) - Number(current) - cost
  return Number.isFinite(delta) ? Number(delta.toFixed(5)) : undefined
}
