import type { Item, ModifierHeader } from '../item-model/index.ts'
import { materialCost } from './economics.ts'

const classes = new Set(['Body Armours','Boots','Gloves','Helmets','Bows','Rings','Amulets','Belts'])
// Rules v2, reviewed 2026-12-27. See README for sources and exclusions.
export const rules = [
  {from:'Normal', to:'Magic', material:'Orb of Transmutation', added:1},
  {from:'Normal', to:'Rare', material:'Orb of Alchemy', added:4},
  {from:'Magic', to:'Rare', material:'Regal Orb', added:1},
  {from:'Magic', to:'Magic', material:'Orb of Augmentation', added:1},
  {from:'Rare', to:'Rare', material:'Exalted Orb', added:1}
] as const
export type Rule = typeof rules[number]
export type Step = {material:Rule['material'], cost:number, to:Rule['to'], addedPrefixes?:number}
type Rarity = Rule['from']
const limits = {Normal:0, Magic:1, Rare:3}
type Affixes = { total:number, minPrefixes:number, maxPrefixes:number }
export type Stage = { rarity:Rarity, affixes?:Affixes }
type Inspection = { error:string } | { stage:Stage, choices:Rule[] }

function initial(item:Item): Stage | string {
  if (!classes.has(item.category ?? '') || item.stack) return 'Unsupported item class.'
  const {rarity} = item
  if (rarity !== 'Normal' && rarity !== 'Magic' && rarity !== 'Rare') return 'Unsupported rarity.'
  if (item.states.length) return 'Special item states are outside these rules.'
  if (item.unknown.length) return 'Review unrecognized lines in Item.'
  if (!item.level || !Number.isSafeInteger(item.level) || item.level < 1) return 'A known item level is required.'
  if (rarity !== 'Magic' && !item.base) return 'Missing equipment base.'

  const prefixes = new Set<ModifierHeader>()
  const suffixes = new Set<ModifierHeader>()
  let uncertain = false
  for (const {kind,header,text} of item.modifiers) {
    if (/\b(?:prefix(?:es)?|suffix(?:es)?|modifiers? allowed)\b/i.test(text))
      return 'Nonstandard modifier limits are unsupported.'
    if (header && kind !== header.kind) return 'Conflicting modifier annotations.'
    if (kind === 'implicit') continue
    if (kind === 'prefix' && header) prefixes.add(header)
    else if (kind === 'suffix' && header) suffixes.add(header)
    else if (kind === 'unclassified' || kind === 'explicit') uncertain = true
    else return 'Special modifier types are unsupported.'
  }
  const total = prefixes.size + suffixes.size
  if (prefixes.size > limits[rarity] || suffixes.size > limits[rarity])
    return 'Copied modifiers exceed the standard limits.'
  if (uncertain || (rarity !== 'Normal' && !total)) {
    // Regal changes rarity without depending on which Magic slot is open.
    if (rarity === 'Magic') return {rarity}
    return 'Cannot count affixes. Check the original text and advanced modifier headers.'
  }
  return {rarity, affixes:{total, minPrefixes:prefixes.size, maxPrefixes:prefixes.size}}
}

function choicesFor({rarity,affixes}:Stage) {
  return rules.filter(rule => rule.from === rarity &&
    (rule.to !== rarity || (affixes && affixes.total + rule.added <= 2 * limits[rarity])))
}

function advance({affixes}:Stage, rule:Rule, addedPrefixes?:number): Stage | undefined {
  const rarity = rule.to
  if (!affixes) return addedPrefixes === undefined ? {rarity} : undefined
  if (addedPrefixes !== undefined &&
      (!Number.isInteger(addedPrefixes) || addedPrefixes < 0 || addedPrefixes > rule.added)) return
  const total = affixes.total + rule.added
  // Intersect this hypothetical split with both slot limits, including prior unknown outcomes.
  const minPrefixes = Math.max(affixes.minPrefixes + (addedPrefixes ?? 0), total - limits[rarity])
  const maxPrefixes = Math.min(affixes.maxPrefixes + (addedPrefixes ?? rule.added), limits[rarity])
  if (minPrefixes > maxPrefixes) return
  return {rarity, affixes:{total,minPrefixes,maxPrefixes}}
}

export function possibleSplits(stage:Stage, rule:Rule) {
  if (!stage.affixes || !choicesFor(stage).includes(rule)) return []
  return Array.from({length:rule.added+1},(_,n) => n)
    .filter(n => advance(stage,rule,n))
}

export function inspectPlan(item:Item, steps:readonly Step[]): Inspection {
  let stage = initial(item)
  if (typeof stage === 'string') return {error:stage}
  for (const step of steps) {
    const rule = choicesFor(stage).find(r => r.material === step.material && r.to === step.to)
    if (!rule || typeof step.cost !== 'number' || materialCost(String(step.cost)) === undefined)
      return {error:'Invalid craft step or cost.'}
    const next = advance(stage, rule, step.addedPrefixes)
    if (!next) return {error:'Unsupported prefix and suffix split for this step.'}
    stage = next
  }
  return {stage, choices:choicesFor(stage)}
}

export function slots(stage:Stage) {
  const {rarity,affixes} = stage
  if (!affixes || rarity === 'Normal') return
  const limit = limits[rarity]
  const {total,minPrefixes,maxPrefixes} = affixes
  return {
    free:2 * limit - total,
    prefixes:[limit - maxPrefixes, limit - minPrefixes],
    suffixes:[limit - total + minPrefixes, limit - total + maxPrefixes]
  }
}
