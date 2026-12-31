import React from 'react'
import type { Item, ModifierLine, Roll } from '../../../../packages/item-model'
import { inspectPlan, slots } from '../../../../packages/crafting-engine'
import { weaponDps } from '../../../../packages/pricing-engine/profile'

function RollMeter({roll}:{roll:Roll}) {
  const {value,min,max} = roll
  if (min === max) return <div className="roll">Fixed at {value}</div>
  const position = (value-min)/(max-min)
  return <div className="roll">
    <span>{min}</span>
    <progress aria-label={'Position of ' + value + ' in copied range'} value={position} max={1}/>
    <span>{max}</span>
    <output>{value} · {Math.round(position*100)}%</output>
  </div>
}

export function Modifiers({lines}:{lines:ModifierLine[]}) {
  const groups: ModifierLine[][] = []
  for (const line of lines) {
    const previous = groups.at(-1)
    if (previous && line.header && previous[0].header === line.header) previous.push(line)
    else groups.push([line])
  }
  return <>
    {lines.some(l => l.rolls) && <div className="filter-evidence">Bars show position from low to high within each copied range. Higher can be worse.</div>}
    {groups.map((group,i) => {
      const {header,kind} = group[0]
      return <div key={i} className="mod" data-kind={kind}>
        {header ? <div className="mod-header">
          {header.tier && <b className="tier">T{header.tier}</b>}
          <span>{header.text}</span>
        </div> : <small>{kind}</small>}
        {group.map((line,j) => <div key={j}>
          <div className="mod-text">{line.text}</div>
          {line.rolls?.map((roll,k) => <RollMeter key={k} roll={roll}/>)}
        </div>)}
      </div>
    })}
  </>
}

export function ItemCheck({item}:{item:Item}) {
  const dps = weaponDps(item)
  const plan = inspectPlan(item,[])
  const open = 'stage' in plan && slots(plan.stage)
  return <>
    {dps.length > 0 && <div className="row damage">{dps.map(d =>
      <span key={d.id} title={d.evidence}>{d.label}</span>)}</div>}
    {'stage' in plan && <div className="craft-preview">
      <small>Standard craft options</small>
      {open && <div>Open slots · Prefix {open.prefixes[0]} · Suffix {open.suffixes[0]}</div>}
      {!plan.stage.affixes && <div>Affix count unknown</div>}
      {plan.choices.map(rule => <div key={rule.material}>{rule.material} → {rule.to} · +{rule.added} {rule.added === 1 ? 'mod' : 'mods'}</div>)}
      {!plan.choices.length && 'No further supported steps.'}
    </div>}
  </>
}
