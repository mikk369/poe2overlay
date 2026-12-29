import React, { useState } from 'react'
import type { Item } from '../../../../packages/item-model'
import type { Sale } from '../bridge'
import { estimate } from '../../../../packages/pricing-engine'
import { boundsFor, rangeProfile, tradeFilters } from '../../../../packages/pricing-engine/profile'
import type { ComparisonMode, Ranges, TradeFilter } from '../../../../packages/pricing-engine/profile'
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
  const [selected, select] = useState<string[]>([])
  const options = tradeFilters(item)
  const filters = options.filter(option => selected.includes(option.id))
  const scope = JSON.stringify([league,variant,unit,selected])
  return <section>
    <h2>Rare price worksheet</h2>
    <p>{item.category} · {item.base} · Item level {item.level ?? 'unknown'} · {item.states.join(', ') || 'Verify state'}</p>
    <label>League<input maxLength={60} value={league} onChange={e => setLeague(e.target.value)}/></label>
    <label>Variant, state and other constraints<input maxLength={200} value={variant} onChange={e => setVariant(e.target.value)}/></label>
    <label>Listing currency<select value={unit} onChange={e => choose(e.target.value)}>
      {units.map(u => <option key={u}>{u}</option>)}
    </select></label>
    <h2>Match filters</h2>
    <p>Changing these selections or the fields above clears both samples.</p>
    {options.map(option => <label key={option.id} className="trade-filter">
      <input type="checkbox" checked={selected.includes(option.id)}
        onChange={e => select(e.target.checked ? [...selected,option.id] : selected.filter(id => id !== option.id))}/>
      <span>{option.label}{option.evidence && <span className="filter-evidence">{option.evidence}</span>}</span>
    </label>)}
    <button onClick={() => window.killroy.reference('trade',false).catch(() => report('Browser unavailable.'))}>Open official trade</button>
    {error && <p role="alert">{error}</p>}
    {league.trim() && variant.trim() && <Worksheet key={scope} saved={saved} item={item} league={league.trim()} unit={unit} filters={filters}/>}
  </section>
}

type WorksheetProps = { saved:()=>void, item:Item, league:string, unit:string, filters:TradeFilter[] }
type Sample = { time:string, lines:string, checked:boolean }
const empty: Sample = { time:'', lines:'', checked:false }

function Worksheet(props: WorksheetProps) {
  const { filters } = props
  const [mode, switchMode] = useState<ComparisonMode>('Exact')
  const [ranges, setRanges] = useState<Ranges>({})
  const [exact, setExact] = useState(empty)
  const [relaxed, setRelaxed] = useState(empty)
  const ranged = mode === 'Range'
  const profile = ranged ? rangeProfile(filters, ranges) : undefined
  const adjustable = filters.some(f => boundsFor(f, ranges))
  return <>
    <nav aria-label="Comparison samples">
      <button aria-pressed={!ranged} onClick={() => switchMode('Exact')}>Exact</button>
      <button aria-pressed={ranged} disabled={!adjustable} onClick={() => switchMode('Range')}>Ranges</button>
    </nav>
    <h2>{mode} comparison</h2>
    {ranged && <>
      <p>Keep the original value inside each range. Edits clear only the range sample.</p>
      {filters.map(filter => {
        const bounds = boundsFor(filter, ranges)
        if (!bounds) return null
        return <fieldset key={filter.id} className="filter-bounds">
          <legend>{filter.label}</legend>
          {(['min','max'] as const).map(side => <label key={side}>{side === 'min' ? 'Minimum' : 'Maximum'}
            <input maxLength={15} value={bounds[side]} onChange={e => {
              setRanges({...ranges,[filter.id]:{...bounds,[side]:e.target.value}})
              setRelaxed(empty)
            }}/>
          </label>)}
        </fieldset>
      })}
      {profile?.error && <p role="alert">{profile.error}</p>}
      {profile?.changes && <div className="filter-summary">
        <small>Widened filters</small>
        {profile.changes.map((line,i) => <div key={i}>{line}</div>)}
        All other selections stay exact.
      </div>}
    </>}
    {!ranged && <p>{filters.length ? 'Match each selected filter exactly.' : 'Select at least one match filter.'}</p>}
    <Comparison {...props} key={JSON.stringify([mode, ranges])} mode={mode}
      enabled={!!filters.length && !profile?.error}
      sample={ranged ? relaxed : exact} update={ranged ? setRelaxed : setExact}/>
  </>
}

type ComparisonProps = WorksheetProps & {
  enabled:boolean, mode:ComparisonMode, sample:Sample, update:(sample:Sample)=>void
}

function Comparison({item, league, unit, enabled, saved, mode, sample, update}: ComparisonProps) {
  const now = useTime()
  const { time, lines, checked } = sample
  const [manualAsk, setAsk] = useState('')
  const [preset, pick] = useState<'low' | 'median' | 'high'>()
  const [message, report] = useState('')
  const incomplete = item.unknown.length > 0 || !item.level
  const result = enabled && checked && !incomplete ? estimate(lines,Date.parse(time),now) : undefined
  const ask = preset ? String(result?.[preset] ?? '') : manualAsk
  function revise(next:Sample) {
    pick(undefined)
    report('')
    update(next)
  }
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
    <fieldset className="sample" disabled={!enabled}>
      <label>Checked locally<input type="datetime-local" value={time} onChange={e => revise({...sample,time:e.target.value,checked:false})}/></label>
      <label>Official trade · listing ID and {unit} per item
        <textarea placeholder={'first 1.5\nsecond 1.7'} value={lines} onChange={e => revise({...sample,lines:e.target.value,checked:false})}/>
      </label>
      <label><input type="checkbox" checked={checked} onChange={e => revise({...sample,checked:e.target.checked})}/>
        I verified independent listings, {mode === 'Exact' ? 'exact filters' : 'the stated ranges'}, unusual rolls and item state.</label>
    </fieldset>
    {incomplete ?
      <p role="alert">Estimate unavailable. Check item level and unrecognized lines in Item.</p> :
      !result ? null :
      result.error ? <p role="alert">{result.error}</p> :
      <article><small>{mode} · {result.quality} evidence · {result.n} asks</small>
        <strong>{result.low} / {result.median} / {result.high} {unit}</strong>
        Lower quartile / median / upper quartile
        <p>All asks span {result.min} to {result.max} {unit}. Sale prices and timing are unknown.</p>
        {mode === 'Range' ? <aside>Wider matches can differ in value. Review the selected ranges.</aside> :
          <div className="row ask-choices" role="group" aria-label="Fill asking price">
            {([['low','Faster'],['median','Typical'],['high','Patient']] as const).map(([key,label]) =>
              <button key={key} aria-pressed={preset === key} onClick={() => {
                setAsk(''); pick(key); report('')
              }}>{label}<strong>{result[key]}</strong></button>)}
          </div>}
      </article>}
    <label>My asking price in {unit}<input name="asking" type="number" step="any" value={ask} onChange={e => {
      pick(undefined); setAsk(e.target.value); report('')
    }}/></label>
    <button disabled={!ask} onClick={() => window.killroy.copyAsk(Number(ask),unit).then(() => report('Price copied.'),() => report('Check asking price.'))}>Copy ask</button>
    <form onSubmit={record}>
      <label>Actual sale in {unit}<input name="sold" required type="number" step="any" min="0.0001"/></label>
      Saves name, league, price and time on this PC.
      <button>Record sale</button>
    </form>
    <p role="status">{message}</p>
  </>
}
