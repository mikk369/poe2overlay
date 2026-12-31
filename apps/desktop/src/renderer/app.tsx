/// <reference types="vite/client" />
import { Rare, Sales } from './rare'
import { eligible } from '../../../../packages/pricing-engine'
import { Craft } from './craft'
import { Market, market } from './market'
import { Economy } from './economy'
import { Gear, GearSetup, Research } from './research'
import type { Session } from './research'
import { tooltipStack } from '../../../../packages/item-parser/tooltip'
import type { LeagueSelection } from './economy'
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Bridge, Shortcut } from '../bridge'
import type { Item } from '../../../../packages/item-model'
import { ItemCheck, Modifiers } from './modifiers'
import { parseItem } from '../../../../packages/item-parser'
import { demoProvider } from '../../../../packages/mock-provider'
import './style.css'

declare global { interface Window { killroy: Bridge } }
const api = window.killroy

function Settings({ current, update, landing, changeTab }: {
  current: Shortcut, update: (result: Shortcut) => void, landing:string, changeTab:(tab:string)=>void
}) {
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
    <label>Open with this shortcut · this session
      <select aria-label="Shortcut tab" value={landing} onChange={e => changeTab(e.target.value)}>
        {['Price','Item','Craft'].map(s => <option key={s}>{s}</option>)}
      </select>
    </label>
    <p>This shortcut reads the clipboard once, even outside the game.</p>
  </section>
}

function Details({ item }: { item: Item }) {
  const fields = [
    ['Item level', item.level], ['Quality', item.quality !== undefined ? item.quality + '%' : undefined],
    ['Sockets', item.sockets], ['Stack', item.stack && item.stack.amount + ' / ' + item.stack.capacity]
  ]
  return <>
    <div className="stats">{fields.map(([label, value]) => value != null &&
      <div key={label}>{label}<strong>{value}</strong></div>)}</div>
    <ItemCheck item={item}/>
    {item.properties.map((line,i) => <div key={i}>{line}</div>)}
    {item.modifiers.length > 0 && <><h2>Modifiers</h2><Modifiers lines={item.modifiers}/></>}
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
  const [landing, changeTab] = useState('Price')
  const [salesVersion, reloadSales] = useState(0)
  const [revision, advance] = useState(0)
  const [demo, mark] = useState(false)
  const [connected, configure] = useState(false)
  const [league, rememberLeague] = useState<LeagueSelection>()
  const [session,setSession] = useState<Session>({})
  const [hover,setHover] = useState<string|null>(null)
  const [hoverKey,chooseHover] = useState('Control+Alt+D')
  const [tooltip,read] = useState<string>()
  const [conflict,warn] = useState(false)

  function reset() {
    toggle(false)
    edit(false)
    panel.current?.scrollTo(0, 0)
    advance(n => n + 1)
    mark(false)
    report('')
    read(undefined)
    select(undefined)
  }
  function inspect(text: string | null, example = false, destination = 'Item') {
    reset()
    mark(example)
    open(destination)
    try {
      if (text === null) throw Error('Clipboard unavailable or too large.')
      select(parseItem(text))
    } catch (e) { report(e instanceof Error ? e.message : 'Invalid item') }
  }
  useEffect(() => {
    api.settings().then(update)
    api.economyEnabled().then(configure).catch(() => configure(false))
    window.onkeydown = e => {
      if (e.key !== 'Escape' || e.repeat) return
      e.preventDefault()
      api.hide()
    }
    const stop = api.onHover(result => {
      reset()
      if ('error' in result) report(result.error)
      else read(result.data)
    })
    return stop
  }, [])
  useEffect(() => api.subscribe((text,shortcut) => inspect(text,false,shortcut ? landing : 'Item')), [landing])
  const quote = demo && item ? demoProvider.quote(item.raw) : null
  const lookup = connected && !demo && item && ['Unique','Currency'].includes(item.rarity)
  const stack = tooltip && tooltipStack(tooltip)
  const gear = {session,update:setSession}
  async function applyHover(key:string|null) {
    try {
      const active = await api.hover(key)
      setHover(active)
      warn(active !== key)
    } catch { warn(true) }
  }
  return <>
    <header><b>◇ &nbsp; killroy</b><span>ITEM INSPECTOR</span>
      <button onClick={() => { panel.current?.scrollTo(0, 0); toggle(!settings) }}>{settings ? 'Done' : 'Hotkey'}</button>
      <button aria-label="Hide inspector" onClick={api.hide}>×</button></header>
    <main ref={panel}>
      {settings && <>
        <section>
          <h2>Hover check · Windows OCR</h2>
          <p>Each press reads one screen region near the pointer in the active Path of Exile 2 window. Other visible text may be included. Windows English OCR runs locally. No image is saved.</p>
          <div className="row">
            <select aria-label="Hover shortcut" value={hoverKey} onChange={e => {chooseHover(e.target.value);warn(false)}}>
              {Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',letter =>
                <option key={letter} value={'Control+Alt+'+letter}>Ctrl+Alt+{letter}</option>)}
            </select>
            {hover !== hoverKey && <button onClick={() => applyHover(hoverKey)}>{hover ? 'Change hover key' : 'Enable hover check'}</button>}
            {hover && <button onClick={() => applyHover(null)}>Disable hover check</button>}
          </div>
          {conflict && <p role="alert">Shortcut unavailable. Choose a free letter or check other overlays.</p>}
        </section>
        <GearSetup {...gear}/>
        {shortcut && <Settings current={shortcut} update={update} landing={landing} changeTab={changeTab}/>}
      </>}
      {shortcut && !shortcut.active && <p role="alert">Shortcut inactive. Choose another in Hotkey.</p>}
      <div className="row">
        <button className="primary" onClick={api.inspect}>Inspect clipboard
          {shortcut?.active && <kbd>{shortcut.key.replace('Control','Ctrl')}</kbd>}</button>
        <button onClick={() => { report(''); edit(!paste) }}>{paste ? 'Cancel' : 'Paste text'}</button>
      </div>
      {paste && <PasteForm inspect={inspect}/>}
      {error && <p role="alert">{error}</p>}
      {hover && <div className="row hover-hint">
        <small>{hover.replace('Control','Ctrl')} · one screen read</small>
        <button className="quiet" onClick={api.hide}>Hide for game</button>
      </div>}
      {tooltip ? <div key={revision}>
        <details><summary>Hover text · verify base and rolls</summary><pre>{tooltip}</pre></details>
        {stack ? <>
          <h1>{stack.name} × {stack.stack?.amount}</h1>
          {connected ? <Economy item={stack} saved={league} remember={rememberLeague}/> : <p>Currency checks need the poe.ninja backend.</p>}
        </> : !settings && <Gear {...gear} tooltip={tooltip}/>}
        <Research tooltip={tooltip}/>
      </div> : item ? <>
        <article><small>{demo && 'EXAMPLE  /  '}{item.rarity} · {item.category ?? 'Class unknown'}</small>
          <h1>{item.name}</h1>{item.base !== item.name && item.base}
          {item.states.length > 0 && <aside>{item.states.join(' · ')}</aside>}
        </article>
        <nav>{['Item','Price','Craft','Builds'].map(s =>
          <button key={s} aria-pressed={tab === s} onClick={() => open(s)}>{s}</button>)}</nav>
        {tab === 'Item' ? <Details item={item}/> : tab === 'Builds' ? <Research item={item}/> : tab === 'Price' ?
          <div key={revision}>{lookup ? <Economy item={item} saved={league} remember={rememberLeague}/> :
          !demo && item.rarity === 'Rare' && item.base && !item.states.includes('Unidentified') ?
            !settings && <Gear {...gear} item={item}/> : <section>Live pricing unavailable.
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
        <p>For a rare price check without copying, {hover ? 'use ' : 'enable '}<b>{(hover ?? hoverKey).replace('Control','Ctrl')}</b> and choose the POE2FUN league under Hotkey.</p>
        <p>For full item details, hover in Path of Exile 2, press Ctrl+C, then use Inspect clipboard.</p>
        <div className="row">
          <button onClick={() => inspect(demoProvider.example, true)}>Try example item →</button>
          <button onClick={() => inspect(demoProvider.modCheck, true)}>Try mod check →</button>
        </div>
      </article>}
      <Sales key={salesVersion}/>
    </main>
    <footer>Independent tool · {session.mode || league?.auto ? 'Auto checks' : connected ? 'On request' : 'Offline'} {(item || tooltip || error) && <button onClick={() => {
      reset(); market.clear(); rememberLeague(undefined); setSession({})
    }}>Clear</button>}<span>Esc to hide</span></footer>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
