import React, { useEffect, useState } from 'react'
import type { Item } from '../../../../packages/item-model'
import type { League, Catalog, Category } from '../../../../packages/market-providers/catalog'
import { hour } from '../../../../packages/market-providers/catalog'
import { aggregate, freshness, matches, supported } from '../../../../packages/market-providers/match'
import { useTime } from './market'

export type LeagueSelection = { leagues: League[], league: string, expires: number, auto?:boolean, exchange?:Category }

type Props = {
  item: Item
  saved?: LeagueSelection
  remember: (selection?: LeagueSelection) => void
}

export function Economy({ item, saved, remember }: Props) {
  const options = supported(item)
  const now = useTime()
  const [selection, select] = useState(saved)
  const active = selection && selection.expires > now ? selection : undefined
  const { leagues = [], league = '' } = active ?? {}
  const [category, choose] = useState(saved?.exchange && options.includes(saved.exchange) ? saved.exchange : options[0])
  const [catalog, show] = useState<Catalog>()
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  // Each inspection mounts a fresh view. Never poll, retry or change category automatically.
  useEffect(() => {
    if (active?.auto && league && category) void load(true)
  },[])

  async function load(overview: boolean) {
    wait(true)
    report('')
    show(undefined)
    try {
      if (overview) {
        const response = await window.killroy.overview(league, category)
        if ('error' in response) report(response.error)
        else show(response.data)
      } else {
        select(undefined)
        remember(undefined)
        const expires = Date.now() + hour
        const response = await window.killroy.leagues()
        if ('error' in response) report(response.error)
        else select({ leagues: response.data, league:'', expires })
      }
    } catch { report('Economy unavailable. Try a manual observation.') }
    finally { wait(false) }
  }

  return <section>
    <h2>poe.ninja · {item.rarity === 'Unique' ? 'Listing aggregate' : 'Exchange aggregate'}</h2>
    {!options.length ? <p>Unsupported class or state. Check identification, base and stack size.</p> : <>
      <p>Only the league and category go to the configured service. Matching stays on this PC.</p>
      {active && <>
        <label>Trade league
          <select disabled={busy} value={league} onChange={e => {
            const next = { ...active, league: e.target.value, auto:false }
            select(next)
            remember(next)
            show(undefined)
            report('')
          }}>
            <option value="">Select league</option>
            {leagues.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </label>
        {options.length > 1 && <label>Exchange category
          <select disabled={busy} value={category} onChange={e => {
            const exchange = e.target.value as Category
            choose(exchange)
            const next = {...active,exchange,auto:false}
            select(next)
            remember(next)
            show(undefined)
            report('')
          }}>
            {options.map(c => <option key={c} value={c}>{c === 'Ritual' ? 'Omens' : c}</option>)}
          </select>
        </label>}
        {league && <label><input type="checkbox" disabled={busy} checked={!!active.auto} onChange={e => {
          const next = {...active,auto:e.target.checked}
          select(next)
          remember(next)
        }}/>Check this league automatically on future Price views</label>}
      </>}
      <div className="row">
        {leagues.length > 0 && <button className="primary" disabled={!league || busy} onClick={() => load(true)}>Check aggregate</button>}
        <button disabled={busy} onClick={() => load(false)}>{leagues.length ? 'Reload leagues' : 'Load leagues'}</button>
      </div>
      {busy && <p role="status">Requesting market data…</p>}
      {error && <p role="alert">{error}</p>}
      {selection && !active && <p>League selection expired. Load leagues again.</p>}
      {active && catalog && <Quote item={item} catalog={catalog} now={now}/>}
    </>}
  </section>
}

const format = (n: number) => Number(n.toPrecision(7))

function Quote({item, catalog, now}: {item: Item, catalog: Catalog, now: number}) {
  const [choice, set] = useState('')
  const unique = item.rarity === 'Unique'
  const candidates = matches(item, catalog)
  const variants = [...new Set(candidates.map(row => row.variant ?? ''))]
  const warning = freshness(catalog, now)
  const result = unique && !choice ? undefined : aggregate(item, catalog, unique ? variants[Number(choice)] : '', now)
  return <article>
    <small>{catalog.league} · {catalog.category}</small>
    Retrieved {new Date(catalog.observed).toLocaleString()}
    {warning ? <p role="alert">{warning}</p> : !candidates.length ? <p>No matching aggregate for this item and state.</p> : <>
      {unique && <label>Confirm variant and {item.states.includes('Corrupted') ? 'corrupted' : 'uncorrupted'} state
        <select value={choice} onChange={e => set(e.target.value)}>
          <option value="">Verify against the item</option>
          {variants.map((v, i) => <option key={i} value={i}>{v || 'No variant specified'}</option>)}
        </select>
      </label>}
      {result?.error && <p role="alert">{result.error}</p>}
      {result?.row && <>
        <p>{unique ? result.row.listings + ' listings' : 'Volume ' + format(result.row.volume!) + ' ' + catalog.unit}
          {' · quoted in '}{catalog.unit}</p>
        {result.amounts.map(a => <div key={a.unit}>
          <strong>{format(a.total)} {a.unit}</strong>
          {result.count > 1 && <span>{result.count} × {format(a.each)} per item</span>}
        </div>)}
        <p>Indicative aggregate only. {unique ? 'Check rolls, quality and sockets manually.' : 'Exchange rates can change.'}</p>
      </>}
    </>}
  </article>
}
