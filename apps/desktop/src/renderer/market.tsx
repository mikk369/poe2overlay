import React, { useEffect, useState } from 'react'
import type { Item } from '../../../../packages/item-model'
import { identity, issue, ManualMarket, totals, units } from '../../../../packages/market-providers'
import type { Unit, Snapshot } from '../../../../packages/market-providers'

export const market = new ManualMarket()
export function useTime() {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    let timer:number | undefined
    function sync() {
      window.clearInterval(timer)
      if (document.hidden) return
      tick(Date.now())
      timer = window.setInterval(() => tick(Date.now()), 15000)
    }
    document.addEventListener('visibilitychange',sync)
    sync()
    return () => {
      document.removeEventListener('visibilitychange',sync)
      window.clearInterval(timer)
    }
  }, [])
  return Math.max(now, Date.now())
}

export function Market({ item }: {item: Item}) {
  const [league, setLeague] = useState('')
  const [variant, setVariant] = useState('')
  const key = identity(item, league, variant)
  return <section><h2>Manual aggregate</h2>
    <p>Use a single source and observation time. Check rolls, sockets and state. Aggregates cannot predict a sale.</p>
    <label>League<input maxLength={60} value={league} onChange={e => setLeague(e.target.value)}/></label>
    <label>Exact variant and state<input maxLength={120} value={variant} onChange={e => setVariant(e.target.value)}/></label>
    {key ? <Observation key={key} id={key} count={item.rarity === 'Unique' ? 1 : item.stack!.amount}/> :
      <p>Requires league, variant, class and an identified unique with base or currency with stack size.</p>}
  </section>
}

function Observation({id, count}: {id:string, count:number}) {
  const [snapshot, show] = useState(market.get(id))
  const [unit, choose] = useState<Unit>('Divine')
  const [error, report] = useState('')
  const now = useTime()
  const warning = snapshot && issue(snapshot, now)
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const value = (name:string) => String(fields.get(name) ?? '').trim()
    const entry: Snapshot = {
      unit, source:value('source'), price:Number(value('price')), samples:Number(value('samples')),
      observed:Date.parse(value('time')), rates:{}
    }
    for (const other of units) if (other !== unit && value(other)) entry.rates[other] = Number(value(other))
    const problem = market.put(id, entry, Date.now())
    report(problem ?? '')
    show(problem ? undefined : entry)
  }
  return <>
    {snapshot && <article>
      <small>Saved aggregate · {snapshot.samples} samples</small>
      {snapshot.source} · {new Date(snapshot.observed).toLocaleString()}
      {warning && <p role="alert">{warning}</p>}
      {totals(snapshot, count, now).map(row => <div key={row.unit}>
        <strong>{Number(row.total.toPrecision(7))} {row.unit}</strong>
        {count} × {Number(row.each.toPrecision(7))} per item
      </div>)}
    </article>}
    <form onSubmit={save}>
      <label>Source<input required name="source" maxLength={120}/></label>
      <label>Observed locally<input required type="datetime-local" name="time"/></label>
      <label>Sample count<input required name="samples" type="number" min="1"/></label>
      <label>Price per item<input required name="price" type="number" step="any"/></label>
      <select aria-label="Price currency" value={unit} onChange={e => choose(e.target.value as Unit)}>
        {units.map(u => <option key={u}>{u}</option>)}
      </select>
      <p>Optional rates from this league and snapshot</p>
      <div key={unit}>{units.filter(u => u !== unit).map(u => <label key={u}>{u} per {unit}
        <input type="number" step="any" name={u}/></label>)}</div>
      {error && <p role="alert">{error}</p>}
      <button>Save observation</button>
    </form>
  </>
}
