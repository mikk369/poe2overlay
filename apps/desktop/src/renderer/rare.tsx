import React, { useState } from 'react'
import type { Item } from '../../../../packages/item-model'
import type { Sale } from '../bridge'
import { estimate } from '../../../../packages/pricing-engine'
import { units } from '../../../../packages/market-providers'
import { useTime } from './market'

export function Sales() {
  const [rows, set] = useState<Sale[]>()
  const [error, report] = useState('')
  const [confirm, ask] = useState(false)
  async function load(erase=false) {
    try {
      set(erase ? await window.killroy.eraseSales() : await window.killroy.sales())
      ask(false)
      report('')
    } catch { report('Journal unavailable. Check the local sales file.') }
  }
  return <details onToggle={e => { if(e.currentTarget.open) void load() }}>
    <summary>Local sale history</summary>
    {error && <p role="alert">{error}</p>}
    {rows?.length === 0 && <p>No recorded sales.</p>}
    {rows?.map((row,i) => <p key={i}>{row.name} · {row.league}
      <strong>{row.amount} {row.unit}</strong>{new Date(row.time).toLocaleString()}</p>)}
    <button onClick={() => confirm ? void load(true) : ask(true)}>{confirm ? 'Confirm deletion of all sales' : 'Delete all sales'}</button>
    {confirm && <button onClick={() => ask(false)}>Cancel</button>}
  </details>
}

export function Rare({item,saved}:{item:Item,saved:()=>void}) {
  const [league, setLeague] = useState('')
  const [variant, setVariant] = useState('')
  const [unit, choose] = useState('Divine')
  const [error, report] = useState('')
  const [filters, select] = useState<string[]>([])
  const options = [...item.properties, ...item.modifiers.map(m => m.text)]
  const scope = JSON.stringify([league,variant,unit,filters])
  return <section>
    <h2>Exact comparison</h2>
    <p>{item.category} · {item.base} · Level {item.level ?? 'unknown'} · {item.states.join(', ') || 'Verify state'}</p>
    <label>League<input maxLength={60} value={league} onChange={e => setLeague(e.target.value)}/></label>
    <label>Variant, state and other constraints<input maxLength={200} value={variant} onChange={e => setVariant(e.target.value)}/></label>
    <p>Match these additional lines exactly. Changing filters clears listings.</p>
    {options.map((line,i) => <label key={i}><input type="checkbox" checked={filters.includes(line)}
      onChange={e => select(e.target.checked ? [...filters,line] : filters.filter(v => v !== line))}/>{line}</label>)}
    <button onClick={() => window.killroy.trade().catch(() => report('Browser unavailable.'))}>Open official trade</button>
    {error && <p role="alert">{error}</p>}
    <label>One currency for all entries</label>
    <select aria-label="Listing currency" value={unit} onChange={e => choose(e.target.value)}>
      {units.map(u => <option key={u}>{u}</option>)}
    </select>
    {league.trim() && variant.trim() && <Comparison saved={saved} key={scope} item={item} league={league.trim()} unit={unit} enabled={!!filters.length}/>}
  </section>
}

function Comparison({item, league, unit, enabled, saved}:{saved:()=>void,item:Item,league:string,unit:string,enabled:boolean}) {
  const now = useTime()
  const [time, date] = useState('')
  const [lines, edit] = useState('')
  const [checked, verify] = useState(false)
  const [ask, setAsk] = useState('')
  const [message, report] = useState('')
  const result = estimate(lines,Date.parse(time),now)
  async function record(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const amount = Number(new FormData(form).get('sold'))
    try {
      await window.killroy.record({name:item.name, league, unit, amount, time:Date.now()})
      saved()
      report('Sale saved locally.')
      form.reset()
    } catch { report('Cannot save. Check the amount and journal capacity.') }
  }
  return <>
    <label>Checked locally<input type="datetime-local" value={time} onChange={e => {date(e.target.value); verify(false)}}/></label>
    <label>Official trade · listing ID and {unit} per item
      <textarea placeholder={'first 1.5\nsecond 1.7'} value={lines} onChange={e => {edit(e.target.value);verify(false)}}/>
    </label>
    <label><input type="checkbox" checked={checked} onChange={e => verify(e.target.checked)}/>
      I verified each independent listing, exact filters, unusual rolls and item state.</label>
    {!enabled || !checked || item.unknown.length || item.level === undefined ?
      <p>Requires a selected filter, confirmation, known item level and no unrecognized lines.</p> :
      result.error ? <p role="alert">{result.error}</p> :
      <article><small>{result.quality} evidence · {result.n} asks</small>
        <strong>{result.low} / {result.median} / {result.high} {unit}</strong>
        Lower quartile / median / upper quartile. Asking prices only.
      </article>}
    <label>My asking price in {unit}<input type="number" step="any" value={ask} onChange={e => setAsk(e.target.value)}/></label>
    <button onClick={() => window.killroy.copyAsk(Number(ask),unit).then(() => report('Price copied.'),() => report('Check asking price.'))}>Copy ask</button>
    <form onSubmit={record}>
      <label>Actual sale in {unit}<input name="sold" required type="number" step="any" min="0.0001"/></label>
      Saves name, league, price and time on this PC.
      <button>Record sale</button>
    </form>
    <p role="status">{message}</p>
  </>
}
