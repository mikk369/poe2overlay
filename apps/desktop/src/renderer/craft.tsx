import React, { useState } from 'react'
import { inspectPlan, possibleSplits, rules, slots } from '../../../../packages/crafting-engine'
import type { Rule, Stage, Step } from '../../../../packages/crafting-engine'
import { comparison, materialCost, settlement, validAmount } from '../../../../packages/crafting-engine/economics'
import type { Path } from '../../../../packages/crafting-engine/economics'
import type { Item } from '../../../../packages/item-model'
import { units } from '../../../../packages/market-providers'
import { MaterialPrices } from './craft-prices'
import { Modifiers } from './modifiers'

type Props = { item:Item, connected:boolean }
type PathId = 'A' | 'B'
const paths = ['A','B'] as const
const blank: Path = {steps:[],low:'',high:''}

function Amount({label,name,text,write,positive=false}:{
  label:string, name:string, text:string, write:(text:string)=>void, positive?:boolean
}) {
  const invalid = !!text && (positive ? materialCost(text) === undefined : !validAmount(text))
  return <label>{label}
    <input name={name} inputMode="decimal" maxLength={24} value={text} aria-invalid={invalid}
      onChange={event => write(event.target.value)}/>
    {invalid && <span role="alert">Use a {positive ? 'positive' : 'nonnegative'} amount with up to 9 whole digits and 5 decimal places.</span>}
  </label>
}

function splitLabel(prefixes:number, added:number) {
  const suffixes = added-prefixes
  if (added === 1) return prefixes ? 'Prefix' : 'Suffix'
  return prefixes + (prefixes === 1 ? ' prefix' : ' prefixes') + ' + ' +
    suffixes + (suffixes === 1 ? ' suffix' : ' suffixes')
}

function AddStep({stage,choices,unit,enabled,add}:{
  stage:Stage,choices:Rule[],unit:string,enabled:boolean,add:(step:Step)=>void
}) {
  const [material, choose] = useState<string>(choices[0].material)
  const [cost, price] = useState('')
  const [split, setSplit] = useState('')
  const rule = choices.find(r => r.material === material) ?? choices[0]
  const possible = possibleSplits(stage,rule)
  const amount = materialCost(cost)
  return <>
    <label>Next material
      <select name="material" value={rule.material} onChange={e => {choose(e.target.value); price(''); setSplit('')}}>
        {choices.map(r => <option key={r.material}>{r.material}</option>)}
      </select>
    </label>
    {rule.from} → {rule.to} · {rule.added} unknown {rule.added === 1 ? 'modifier' : 'modifiers'}
    {possible.length > 0 && <label>Added slots · hypothetical outcome
      <select name="split" value={split} onChange={e => setSplit(e.target.value)}>
        <option value="">All possible splits</option>
        {possible.map(n => <option value={n} key={n}>{splitLabel(n,rule.added)}</option>)}
      </select>
    </label>}
    <Amount label={'Cost in ' + unit} name="cost" text={cost} write={price} positive/>
    <button className="primary" disabled={!enabled || amount === undefined}
      onClick={() => amount !== undefined && add({material:rule.material,to:rule.to,cost:amount,
        addedPrefixes:split === '' ? undefined : Number(split)})}>Simulate step</button>
  </>
}

function interval([min,max]:number[]) {
  return min === max ? String(min) : min + '–' + max
}

function Stages({item,path,unit,enabled,change}:{
  item:Item,path:Path,unit:string,enabled:boolean,change:(steps:Step[])=>void
}) {
  const {steps} = path
  const check = inspectPlan(item,steps)
  if ('error' in check) return <p role="alert">{check.error}</p>
  const {stage,choices} = check
  const open = slots(stage)
  return <>
    <h2>{steps.length ? 'Simulated' : 'Starting'} · {stage.rarity}</h2>
    {steps.map((step,i) => <div key={i}>{i+1}. {step.material} · {step.cost} {unit}
      {step.addedPrefixes !== undefined && <span className="split"> · {splitLabel(step.addedPrefixes,rules.find(r => r.material === step.material)!.added)}</span>}
    </div>)}
    {open && <p>{open.free} open · Prefix slots {interval(open.prefixes)} · Suffix slots {interval(open.suffixes)}</p>}
    {!stage.affixes && <p>Affix count unknown. Slot-dependent steps require complete prefix and suffix headers.</p>}
    {choices.length > 0
      ? <AddStep key={steps.length + unit} stage={stage} choices={choices} unit={unit} enabled={enabled}
          add={step => change([...steps,step])}/>
      : <p>No further supported steps.</p>}
    {!!steps.length && <div className="row plan-actions">
      <button onClick={() => change(steps.slice(0,-1))}>Undo</button>
      <button onClick={() => change([])}>Clear path</button>
    </div>}
  </>
}

function show(value:number | undefined) {
  return value === undefined ? '—' : value > 0 ? '+' + value : String(value)
}

function Compare({plans,current,unit}:{plans:Record<PathId,Path>,current:string,unit:string}) {
  const summaries = paths.map(id => comparison(plans[id],current))
  return <article>
    <h2>Craft or sell · {unit}</h2>
    <table className="craft-table">
      <thead><tr><th>Measure</th><th>Path A</th><th>Path B</th></tr></thead>
      <tbody>
        <tr><th>Materials</th>{summaries.map((s,i) => <td key={i}>{s?.cost ?? '—'}</td>)}</tr>
        <tr><th>Break-even sale</th>{summaries.map((s,i) => <td key={i}>{s?.breakEven ?? '—'}</td>)}</tr>
        <tr><th>Downside</th>{summaries.map((s,i) => <td key={i}>{show(s?.downside)}</td>)}</tr>
        <tr><th>Value unchanged</th>{summaries.map((s,i) => <td key={i}>{show(s?.unchanged)}</td>)}</tr>
        <tr><th>Upside</th>{summaries.map((s,i) => <td key={i}>{show(s?.upside)}</td>)}</tr>
      </tbody>
    </table>
    <p>Last three rows show gains or losses versus selling now, after materials. A dash means unknown.</p>
    <p>Break-even assumes a buyer at that price. No probabilities or guaranteed sale.</p>
  </article>
}

function Actuals({unit}:{unit:string}) {
  const [purchase, paid] = useState('')
  const [materials, spent] = useState('')
  const [sale, sold] = useState('')
  const result = settlement(purchase,materials,sale)
  return <details>
    <summary>After-sale calculation · {unit}</summary>
    <p>Use your actual amounts. This calculation stays in Craft and does not save a sale.</p>
    <Amount label="Item acquisition cost" name="purchase" text={purchase} write={paid}/>
    <Amount label="Actual materials spent" name="materials" text={materials} write={spent}/>
    <Amount label="Gross sale" name="sale" text={sale} write={sold}/>
    <strong>After materials {show(result?.afterMaterials)} {unit}</strong>
    <strong>Realized profit {show(result?.profit)} {unit}</strong>
  </details>
}

function Planner({item,connected,reset}:Props & {reset:()=>void}) {
  const [plans, set] = useState<Record<PathId,Path>>({A:blank,B:blank})
  const [active, switchTo] = useState<PathId>('A')
  const [unit, choose] = useState('Chaos')
  const [current, value] = useState('')
  const [patch, version] = useState('')
  const [confirmed, verify] = useState(false)
  const path = plans[active]
  const locked = paths.some(id => plans[id].steps.length > 0)
  function update(next:Path) {
    set({...plans,[active]:next})
  }
  return <>
    <label>Game patch you checked<input name="patch" disabled={locked} value={patch}
      onChange={e => {version(e.target.value); verify(false)}} maxLength={32}/></label>
    <label><input disabled={locked} type="checkbox" checked={confirmed} onChange={e => verify(e.target.checked)}/>
      I checked the full item, standard affix limits and basic currencies for this patch. No omens or special effects.</label>
    <label>Currency for both paths
      <select disabled={locked} value={unit} onChange={e => {choose(e.target.value); value('')}}>
        {units.map(u => <option key={u}>{u}</option>)}
      </select>
    </label>
    <Amount label={'Sell now in ' + unit} name="current" text={current} write={value}/>
    {connected && <MaterialPrices unit={unit}/>}
    <nav aria-label="Craft paths">
      {paths.map(id => <button key={id} aria-pressed={active === id} onClick={() => switchTo(id)}>Path {id}</button>)}
    </nav>
    <Stages key={active} item={item} path={path} unit={unit} enabled={confirmed && !!patch.trim()}
      change={steps => update({...blank,steps})}/>
    {!!path.steps.length && <>
      <p>Hypothetical sales in {unit}. Enter 0 for a total loss. Changing the steps clears these outcomes.</p>
      <div className="craft-outcomes">
        <Amount label="Downside" name="low" text={path.low} write={low => update({...path,low})}/>
        <Amount label="Upside" name="high" text={path.high} write={high => update({...path,high})}/>
      </div>
      {comparison(path,current)?.reversed && <p role="alert">Downside cannot exceed upside.</p>}
    </>}
    {locked && <Compare plans={plans} current={current} unit={unit}/>}
    <Actuals key={unit} unit={unit}/>
    <button className="plan-actions" onClick={reset}>Reset both paths and inputs</button>
  </>
}

export function Craft({item,connected}:Props) {
  const [revision, reset] = useState(0)
  const initial = inspectPlan(item,[])
  return <section>
    <h2>Craft inspector · Rules v2</h2>
    <p>Standard equipment only. Verify your patch. No predicted rolls or changes in game.</p>
    {item.modifiers.length > 0 && <details>
      <summary>Copied modifier evidence</summary>
      <Modifiers lines={item.modifiers}/>
    </details>}
    {'error' in initial ? <p>Simulation unavailable. {initial.error}</p> :
      <Planner key={revision} item={item} connected={connected} reset={() => reset(n=>n+1)}/>}
  </section>
}
