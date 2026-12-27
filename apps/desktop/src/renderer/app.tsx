/// <reference types="vite/client" />
import { Rare, Sales } from './rare'
import { eligible } from '../../../../packages/pricing-engine'
import { Craft } from './craft'
import { Market, market } from './market'
import { Economy } from './economy'
import type { LeagueSelection } from './economy'
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Bridge, Shortcut } from '../bridge'
import type { Item, ModifierLine } from '../../../../packages/item-model'
import { parseItem } from '../../../../packages/item-parser'
import { demoProvider } from '../../../../packages/mock-provider'
import './style.css'

declare global { interface Window { killroy: Bridge } }
const api = window.killroy

function Settings({ current, update }: { current: Shortcut, update: (result: Shortcut) => void }) {
  const [prefix, setPrefix] = useState(current.key.slice(0, -2))
  const [letter, setLetter] = useState(current.key.slice(-1))
  return <section>
    <h2>Global inspection shortcut</h2>
    <div className="row">
      <select aria-label="Modifiers" value={prefix} onChange={e => setPrefix(e.target.value)}>
        {['Control+Shift','Control+Alt','Alt+Shift'].map(s => <option key={s}>{s}</option>)}
      </select>
      <select aria-label="Letter" value={letter} onChange={e => setLetter(e.target.value)}>
        {Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', s => <option key={s}>{s}</option>)}
      </select>
      <button onClick={async () => update(await api.change(prefix + '+' + letter))}>Apply</button>
    </div>
    {current.error && <p role="alert">{current.error}</p>}
    <p>This shortcut reads the clipboard once, even outside the game.</p>
  </section>
}

function Modifiers({ lines }: { lines: ModifierLine[] }) {
  const groups: ModifierLine[][] = []
  for (const line of lines) {
    const previous = groups.at(-1)
    if (previous && line.header && previous[0].header === line.header) previous.push(line)
    else groups.push([line])
  }
  return <>
    <h2>Modifiers</h2>
    {groups.map((group, i) => <div className="mod" key={i}>
      {group[0].header
        ? <div className="mod-header">{group[0].header.text}</div>
        : <small>{group[0].kind}</small>}
      {group.map((line, j) => <div key={j}>{line.text}</div>)}
    </div>)}
  </>
}

function Details({ item }: { item: Item }) {
  const fields = [
    ['Item level', item.level], ['Quality', item.quality !== undefined ? item.quality + '%' : undefined],
    ['Sockets', item.sockets], ['Stack', item.stack && item.stack.amount + ' / ' + item.stack.capacity]
  ]
  return <>
    <div className="stats">{fields.map(([label, value]) => value != null &&
      <div key={label}>{label}<strong>{value}</strong></div>)}</div>
    {item.properties.map((line,i) => <div key={i}>{line}</div>)}
    {item.modifiers.length > 0 && <Modifiers lines={item.modifiers}/>}
    {item.unknown.length > 0 && <section><h2>Unrecognized · review manually</h2>
      {item.unknown.map((line,i) => <div key={i}>{line}</div>)}</section>}
    <details><summary>Original text</summary><pre>{item.raw}</pre></details>
  </>
}

function PasteForm({ inspect }: { inspect: (text: string) => void }) {
  const [draft, write] = useState('')
  const [oversized, warn] = useState(false)
  function replace(text: string) {
    const tooLong = text.length > 32768
    warn(tooLong)
    write(tooLong ? '' : text)
  }
  return <section>
    <textarea autoFocus aria-label="Item text" placeholder="Paste copied item here"
      value={draft} onChange={event => replace(event.target.value)}/>
    {oversized && <p role="alert">Item too long. Paste one shorter item.</p>}
    <button disabled={!draft.trim()} onClick={() => inspect(draft)}>Inspect text</button>
  </section>
}

function App() {
  const [shortcut, update] = useState<Shortcut>()
  const [settings, toggle] = useState(false)
  const [paste, edit] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const [item, select] = useState<Item>()
  const [error, report] = useState('')
  const [tab, open] = useState('Item')
  const [salesVersion, reloadSales] = useState(0)
  const [revision, advance] = useState(0)
  const [demo, mark] = useState(false)
  const [connected, configure] = useState(false)
  const [league, rememberLeague] = useState<LeagueSelection>()

  function inspect(text: string | null, example = false) {
    toggle(false)
    edit(false)
    panel.current?.scrollTo(0, 0)
    advance(n => n + 1)
    mark(example)
    open('Item')
    report('')
    select(undefined)
    try {
      if (text === null) throw Error('Clipboard unavailable or too large.')
      select(parseItem(text))
    } catch (e) { report(e instanceof Error ? e.message : 'Invalid item') }
  }
  useEffect(() => {
    api.settings().then(update)
    api.economyEnabled().then(configure).catch(() => configure(false))
    window.onkeydown = e => { if (e.key === 'Escape') api.hide() }
    return api.subscribe(text => inspect(text))
  }, [])
  const quote = demo && item ? demoProvider.quote(item.raw) : null
  const lookup = connected && !demo && item && ['Unique','Currency'].includes(item.rarity)
  return <>
    <header><b>◇ &nbsp; killroy</b><span>ITEM INSPECTOR</span>
      <button onClick={() => { panel.current?.scrollTo(0, 0); toggle(!settings) }}>{settings ? 'Done' : 'Hotkey'}</button>
      <button aria-label="Hide inspector" onClick={api.hide}>×</button></header>
    <main ref={panel}>
      {settings && shortcut && <Settings current={shortcut} update={update}/>}
      {shortcut && !shortcut.active && <p role="alert">Shortcut inactive. Choose another in Hotkey.</p>}
      <div className="row">
        <button className="primary" onClick={api.inspect}>Inspect clipboard
          {shortcut?.active && <kbd>{shortcut.key.replace('Control','Ctrl')}</kbd>}</button>
        <button onClick={() => { report(''); edit(!paste) }}>{paste ? 'Cancel' : 'Paste text'}</button>
      </div>
      {paste && <PasteForm inspect={inspect}/>}
      {error && <p role="alert">{error}</p>}
      {item ? <>
        <article><small>{demo && 'EXAMPLE  /  '}{item.rarity} · {item.category ?? 'Class unknown'}</small>
          <h1>{item.name}</h1>{item.base !== item.name && item.base}
          {item.states.length > 0 && <aside>{item.states.join(' · ')}</aside>}
        </article>
        <nav>{['Item','Price','Craft'].map(s =>
          <button key={s} aria-pressed={tab === s} onClick={() => open(s)}>{s}</button>)}</nav>
        {tab === 'Item' ? <Details item={item}/> : tab === 'Price' ?
          <div key={revision}>{lookup ? <Economy item={item} saved={league} remember={rememberLeague}/> : <section>Live pricing unavailable.
            {quote && <><h2>{quote.source} · {quote.samples} invented listings</h2>
              <strong>{quote.range}</strong>Illustrative asking range only.</>}
          </section>}
          {!demo && ['Unique','Currency'].includes(item.rarity) && <Market item={item}/>}
          {!demo && eligible(item) && <Rare item={item} saved={() => reloadSales(n => n+1)}/>}
          {!demo && !eligible(item) && !['Unique','Currency'].includes(item.rarity) &&
            <p>No worksheet for this class, rarity or identification state.</p>}
          </div> : <Craft key={revision} item={item} connected={connected && !demo}/>}
      </> : <article className="empty">
        <small>LOCAL INSPECTION</small><h1>Inspect an item</h1>
        <p>Hover an item in Path of Exile 2 and press Ctrl+C. Then use the shortcut above or choose Inspect clipboard.</p>
        <button onClick={() => inspect(demoProvider.example, true)}>Try example item →</button>
      </article>}
      <Sales key={salesVersion}/>
    </main>
    <footer>Independent tool · {connected ? 'On request' : 'Offline'} {(item || error) && <button onClick={() => {
      report(''); market.clear(); rememberLeague(undefined); select(undefined); edit(false)
    }}>Clear</button>}<span>Esc to hide</span></footer>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
