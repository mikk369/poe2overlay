import React, { useEffect, useState } from 'react'
import type { Item } from '../../../../packages/item-model'
import type { GearCatalog, GearMode, Listings } from '../../../../packages/market-providers/gear'
import { compareMods, displayedRollText, gearAge, identifyBase, rollStops, selectableLines } from '../../../../packages/market-providers/gear'
import { buildLeads } from '../../../../packages/pricing-engine/builds'
import type { Reference } from '../main/references'
import { useTime } from './market'

export type Session = { catalog?:GearCatalog, mode?:GearMode }
type Setup = { session:Session, update:(s:Session)=>void }

function Snapshot({catalog,now}:{catalog:GearCatalog,now:number}) {
  const minutes = Math.floor((now-catalog.observed)/60000)
  return <>
    <p>{catalog.league} · {new Date(catalog.observed).toLocaleString()}</p>
    {minutes >= 60 && <aside>Historical only · {minutes} minutes old. Listings may have changed.</aside>}
  </>
}

export function GearSetup({session,update}:Setup) {
  const {catalog,mode} = session
  const [busy,wait] = useState(false)
  const [error,report] = useState('')
  const [unchanged,setUnchanged] = useState(false)
  const now = useTime()
  const age = catalog && gearAge(catalog.observed,now)
  async function load() {
    wait(true)
    report('')
    setUnchanged(false)
    try {
      const result = await window.killroy.gearLeague()
      if ('error' in result) report(result.error)
      else if (catalog && catalog.batch === result.data.batch && catalog.league === result.data.league &&
          catalog.observed === result.data.observed) {
        update({catalog:result.data,mode})
        setUnchanged(true)
      } else update({catalog:result.data})
    } catch { report('Market unavailable.') }
    finally { wait(false) }
  }
  return <section className="gear-setup">
    <h2>Automatic rare checks · POE2FUN</h2>
    <p>Personal use only. Load the published league, then enable checks to send the matched base and class for each Price or hover check. Images, names and rolls stay local.</p>
    {age === 'expired' && <aside>Snapshot expired. Reload to check the league.</aside>}
    {catalog && age && age !== 'expired' && <>
      <Snapshot catalog={catalog} now={now}/>
      <button disabled={busy} onClick={() => {
        report('')
        update({catalog,mode:mode === age ? undefined : age})
      }}>{mode === age ? 'Stop checks' : age === 'historical' ? 'Enable historical checks' : 'Enable checks'}</button>
    </>}
    {age !== 'current' && <button disabled={busy} onClick={load}>{busy ? 'Loading league…' :
      age === 'historical' ? 'Check for newer data' : 'Load POE2FUN league'}</button>}
    {unchanged && age === 'historical' && <p role="status">No newer snapshot yet.</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}

type Context = { item?:Item, tooltip?:string }
export function Gear({item,tooltip,session,update}:Context & Setup) {
  const {catalog,mode} = session
  const now = useTime()
  const [choice,choose] = useState<{batch:number,index:number}>()
  if (!catalog || !mode || gearAge(catalog.observed,now) !== mode)
    return <GearSetup session={session} update={update}/>
  const target = identifyBase(catalog,item,tooltip)
  const index = target ? catalog.bases.indexOf(target) : choice?.batch === catalog.batch ? choice.index : -1
  return <>
    {mode === 'historical' && <Snapshot catalog={catalog} now={now}/>}
    {!target && (tooltip ? <label>No single base detected. Verify the tooltip and select a base
      <select value={index < 0 ? '' : index} onChange={e => choose(e.target.value
        ? {batch:catalog.batch,index:Number(e.target.value)} : undefined)}>
        <option value="">Select a supported base</option>
        {catalog.bases.map((b,i) => <option key={i} value={i}>{b.category} · {b.base}</option>)}
      </select>
    </label> : <p>No exact POE2FUN base and class match for this item.</p>)}
    {index >= 0 && <Asks key={catalog.batch + '-' + index} catalog={catalog} index={index} item={item} tooltip={tooltip} mode={mode}/>}
    <button className="quiet" onClick={() => update({catalog})}>Stop POE2FUN checks</button>
  </>
}

function Asks({catalog,index,item,tooltip,mode}:Context & {catalog:GearCatalog,index:number,mode:GearMode}) {
  const [data,show] = useState<Listings>()
  const [error,report] = useState('')
  const [attempt,retry] = useState(0)
  const [omitBounds,omit] = useState(false)
  const lines = tooltip ? tooltip.split(/\r?\n/) : item?.modifiers.map(m => omitBounds ? displayedRollText(m) : m.text) ?? []
  const [wording,relax] = useState(false)
  const [selected,select] = useState<string[]>([])
  const [minimums,setMinimums] = useState(new Map<string,number>())
  const [sort,order] = useState('Shared first')
  const [state,filter] = useState('All')
  function setMinimum(line:string,value?:number) {
    const next = new Map(minimums)
    if (value === undefined) next.delete(line)
    else next.set(line,value)
    setMinimums(next)
  }
  useEffect(() => {
    let current = true
    window.killroy.gearAsks(catalog.batch,index,mode).then(result => {
      if (!current) return
      if ('error' in result) report(result.error)
      else show(result.data)
    },() => { if (current) report('Listings unavailable.') })
    return () => { current = false }
  },[catalog,index,attempt,mode])
  const base = catalog.bases[index]
  const options = selectableLines(data?.rows ?? [],lines)
  const rows = (data?.rows ?? []).map((row,id) => ({row,id,shared:compareMods(row,lines,wording,minimums)}))
    .filter(({row}) => compareMods(row,selected,wording,minimums).length === selected.length &&
      (state === 'All' || row.corrupted === (state === 'Corrupted')))
    .sort((a,b) => sort === 'Lowest price' ? a.row.amount-b.row.amount :
      sort === 'Highest price' ? b.row.amount-a.row.amount : b.shared.length-a.shared.length || a.row.amount-b.row.amount)
  return <section className="asks">
    <small>POE2FUN · {catalog.league}</small>
    <strong>{base.base} · {mode === 'historical' ? 'historical rare asks' : 'rare asks'}</strong>
    {error ? <><p role="alert">{error}</p><button onClick={() => {report('');retry(attempt+1)}}>Retry</button></>
      : !data ? <p role="status">Checking asking prices…</p> : <>
      <time>{new Date(data.observed).toLocaleString()} · {data.sampled.length}/8 bands</time>
      <p>Same base · partial sample · demand unknown</p>
      {item?.modifiers.some(m => m.rolls) && <label>
        <input type="checkbox" checked={omitBounds} onChange={e => {
          omit(e.target.checked)
          select([])
          setMinimums(new Map())
          relax(false)
        }}/>
        Compare without printed bounds · resets mod filters
      </label>}
      <div className="ask-layout">
        <div>
          <div className="row">
            <select aria-label="Corruption filter" value={state} onChange={e => filter(e.target.value)}>
              {['All','Corrupted','Uncorrupted'].map(s => <option key={s}>{s}</option>)}
            </select>
            <label><input type="checkbox" checked={wording} disabled={!!minimums.size} onChange={e => relax(e.target.checked)}/>Ignore roll values</label>
          </div>
          {options.map(line => {
            const checked = selected.includes(line)
            const stops = checked && !wording ? rollStops(data.rows,line) : []
            const min = minimums.get(line)
            return <div key={line}>
              <label className="trade-filter">
                <input type="checkbox" checked={checked} onChange={e => {
                  select(e.target.checked ? [...selected,line] : selected.filter(l => l !== line))
                  setMinimum(line)
                }}/>
                {line}
              </label>
              {stops.length > 1 && <div className="minimum">
                <label>{min === undefined ? 'Exact roll' : 'At least ' + min}
                  <input aria-label={'Minimum for ' + line} type="range" min={0} max={stops.length}
                    value={min === undefined ? 0 : stops.indexOf(min)+1}
                    aria-valuetext={min === undefined ? 'Exact roll' : 'At least ' + min}
                    onChange={e => setMinimum(line,stops[Number(e.target.value)-1])}/>
                </label>
                <button className="quiet" disabled={min === undefined} onClick={() => setMinimum(line)}>Exact</button>
              </div>}
            </div>
          })}
          {!options.length && <p>No matching modifier wording in this sample.</p>}
          {!!minimums.size && <aside>Minimums active. Reset to Exact to ignore all rolls.</aside>}
          {wording && <aside>Wider match · same wording, any rolls.</aside>}
        </div>
        <div>
          <select aria-label="Sort asks" value={sort} onChange={e => order(e.target.value)}>
            {['Shared first','Lowest price','Highest price'].map(s => <option key={s}>{s}</option>)}
          </select>
          <small>{rows.length} of {data.rows.length} asks · {rows.length < 5 ? 'Thin sample' : 'Select to see rolls'}</small>
          <div className="ask-grid"><b>Divine</b><b>iLvl</b><b>State</b><b>Shared</b></div>
          <div className="ask-list">
            {rows.map(({row,shared,id}) => <details key={id}>
              <summary className="ask-grid">
                <span>{row.amount}</span><span>{row.level}</span>
                <span>{row.corrupted ? 'Corrupted' : 'Uncorrupted'}{row.fractured && ' · Fractured'}{row.desecrated && ' · Desecrated'}</span>
                <span>{shared.length} ▾</span>
              </summary>
              {row.mods.map((mod,j) => <div key={j} className={shared.includes(mod) ? 'shared' : ''}>{mod}</div>)}
            </details>)}
          </div>
        </div>
      </div>
      <details>
        <summary>How to read these asks</summary>
        <p>Tick a line to require it. Shared counts matching text and rolls using the active filters. Slide from Exact to a numerical minimum drawn from the item and sampled asks. Higher can be worse. Other stats, slots and levels may differ.</p>
        <p>Only the first few asks per returned band are shown. Bands requested exclude 300+ and sub-Divine prices. Missing matches do not establish value. Listings can expire without selling.</p>
      </details>
    </>}
  </section>
}

const resources:[Reference,string][] = [
  ['trade','Official trade'],['builds','poe.ninja builds'],['fun','POE2FUN'],['way','POE2WAY'],
  ['ninja','poe.ninja prices'],['scout','PoE2 Scout'],['overlay','PoE Overlay'],
  ['db','PoE2DB'],['infinity','InfinityBuilds'],['hidden','Hiddenstat'],['forge','myPoe2Forge'],
  ['overlord','PoE2 Overlord'],['craft','Craft of Exile'],['guide','Crafting Guide'],['dictionary','PoE2 Dictionary']
]
export function Research({item,tooltip}:Context) {
  const [error,report] = useState('')
  const leads = buildLeads(tooltip?.split(/\r?\n/) ?? item?.modifiers.map(m => m.text) ?? [])
  const wand = item?.base === 'Withered Wand' || /^Withered Wand\s*$/im.test(tooltip ?? '')
  return <section className="research">
    <h2>Build clues · local text</h2>
    {leads.map(({label,evidence}) => <details key={label}>
      <summary>{label} · {evidence.length} {evidence.length === 1 ? 'line' : 'lines'}</summary>
      {evidence.map((line,i) => <div key={i}>{line}</div>)}
    </details>)}
    <p>{!leads.length && 'No recognized themes. '}Check the current league and patch in your browser. Keyword matches cannot establish build popularity or sale potential.</p>
    <div className="row">
      {resources.map(([id,title]) => <button key={id} onClick={() => window.killroy.reference(id,wand)
        .catch(() => report('Browser unavailable.'))}>{title} ↗</button>)}
    </div>
    {error && <p role="alert">{error}</p>}
  </section>
}
