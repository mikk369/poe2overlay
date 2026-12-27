import React, { useState } from 'react'
import { next, scenario } from '../../../../packages/crafting-engine'
import type { Step } from '../../../../packages/crafting-engine'
import type { Item } from '../../../../packages/item-model'
import { units } from '../../../../packages/market-providers'

export function Craft({item}:{item:Item}) {
  const [steps, update] = useState<Step[]>([])
  const [unit, choose] = useState('Chaos')
  const [current, value] = useState('')
  const [cost, price] = useState('')
  const [patch, version] = useState('')
  const [confirmed, verify] = useState(false)
  const [low, downside] = useState('')
  const [high, upside] = useState('')
  const rule = next(item,steps)
  function change(plan:Step[]) {
    update(plan)
    price('')
    downside('')
    upside('')
  }
  return <section>
    <h2>Offline craft inspector</h2>
    {item.modifiers.map((m,i) => <p key={i}><small>{m.kind}</small>{m.text}</p>)}
    <p>Rules v1 · Basic rarity upgrades only. No roll predictions or live changes.</p>
    {!next(item,[]) ? <p>Simulation unavailable. Requires supported Normal or Magic equipment with known level, no marked states and no unrecognized lines.</p> : <>
      <label>Game patch you checked<input disabled={!!steps.length} value={patch} onChange={e => {version(e.target.value); verify(false)}} maxLength={32}/></label>
      <label><input disabled={!!steps.length} type="checkbox" checked={confirmed} onChange={e => verify(e.target.checked)}/>
        I verified eligibility and currency descriptions for my patch.</label>
      <select aria-label="Scenario currency" disabled={!!steps.length} value={unit} onChange={e => {choose(e.target.value);value('');price('')}}>
        {units.map(u => <option key={u}>{u}</option>)}
      </select>
      <label>Sell now in {unit}<input type="number" min="0" value={current} onChange={e => value(e.target.value)}/></label>
      {steps.map(step => <p key={step.material}>{step.material} → {step.to} · {step.cost} {unit} · one unknown new modifier</p>)}
      {rule && <>
        <strong>{rule.material}</strong>{rule.from} → {rule.to} · adds one random modifier
        <label>Cost in {unit}<input type="number" min="0" value={cost} onChange={e => price(e.target.value)}/></label>
        <button disabled={!confirmed || !patch.trim() || !(Number(cost)>0 && Number(cost)<=1e9)}
          onClick={() => change([...steps,{...rule,cost:Number(cost)}])}>Simulate upgrade</button>
      </>}
      {!!steps.length && <>
        <article><strong>Spent {Number(steps.reduce((a,b) => a+b.cost,0).toFixed(5))} {unit}</strong>
          <p>Enter hypothetical sale values. Difference includes material costs and the value of selling now.</p>
          <label>Downside<input type="number" min="0" value={low} onChange={e => downside(e.target.value)}/></label>
          <strong>Difference {scenario(steps,current,low) ?? 'unknown'} {unit}</strong>
          <label>Upside<input type="number" min="0" value={high} onChange={e => upside(e.target.value)}/></label>
          <strong>Difference {scenario(steps,current,high) ?? 'unknown'} {unit}</strong>
        </article>
        <div className="row"><button onClick={() => change(steps.slice(0,-1))}>Undo</button>
          <button onClick={() => {change([]);value('');verify(false);version('')}}>Reset</button></div>
      </>}
    </>}
  </section>
}
