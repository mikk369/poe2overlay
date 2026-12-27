import React, { useState } from 'react'
import { rules } from '../../../../packages/crafting-engine'
import type { Catalog, League } from '../../../../packages/market-providers/catalog'
import { freshness, materialQuote } from '../../../../packages/market-providers/match'
import { useTime } from './market'

export function MaterialPrices({unit}:{unit:string}) {
  const [leagues, list] = useState<League[]>([])
  const [league, select] = useState('')
  const [catalog, show] = useState<Catalog>()
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const now = useTime()
  async function load(prices:boolean) {
    wait(true)
    report('')
    show(undefined)
    try {
      if (prices) {
        const result = await window.killroy.overview(league,'Currency')
        if ('error' in result) report(result.error)
        else show(result.data)
      } else {
        select('')
        list([])
        const result = await window.killroy.leagues()
        if ('error' in result) report(result.error)
        else list(result.data)
      }
    } catch { report('Market unavailable. Enter costs manually.') }
    finally { wait(false) }
  }
  const warning = catalog && freshness(catalog,now)
  return <details>
    <summary>Check material prices · poe.ninja</summary>
    <p>Requests the league list or currency overview. Enter costs manually in both paths using the same league and time.</p>
    {!!leagues.length && <label>Reference league
      <select disabled={busy} value={league} onChange={e => {select(e.target.value); show(undefined); report('')}}>
        <option value="">Select league</option>
        {leagues.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select>
    </label>}
    <div className="row">
      <button disabled={busy} onClick={() => load(false)}>{leagues.length ? 'Reload leagues' : 'Load leagues'}</button>
      {league && <button disabled={busy} onClick={() => load(true)}>Check costs</button>}
    </div>
    {busy && <p role="status">Requesting market data…</p>}
    {(error || warning) && <p role="alert">{error || warning}</p>}
    {catalog && !warning && <>
      <p>{catalog.league} · Exchange aggregate · {new Date(catalog.observed).toLocaleString()}</p>
      {rules.map(({material}) => {
        const result = materialQuote(material,catalog,now)
        const cost = result.amounts?.find(amount => amount.unit === unit)
        return <div key={material} className="material-price">{material}
          {cost && result.row ? <>
            <strong>{Number(cost.each.toPrecision(6))} {unit}</strong>
            Volume {result.row.volume} {catalog.unit}
          </> : <span> · {result.error ?? 'Conversion unavailable.'}</span>}
        </div>
      })}
    </>}
  </details>
}
