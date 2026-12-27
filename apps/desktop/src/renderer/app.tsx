/// <reference types="vite/client" />
import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Bridge, Shortcut } from '../bridge'
import type { Item } from '../../../../packages/item-model'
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

function Details({ item }: { item: Item }) {
  const fields = [
    ['Item level', item.level], ['Quality', item.quality !== undefined ? item.quality + '%' : undefined],
    ['Sockets', item.sockets], ['Stack', item.stack && item.stack.amount + ' / ' + item.stack.capacity]
  ]
  return <>
    <div className="stats">{fields.map(([label, value]) => value != null &&
      <div key={label}>{label}<strong>{value}</strong></div>)}</div>
    {item.properties.map((line,i) => <div key={i}>{line}</div>)}
    {item.modifiers.length > 0 && <h2>Modifiers</h2>}
    {item.modifiers.map((mod,i) => <div className="mod" key={i}><small>{mod.kind}</small>{mod.text}</div>)}
    {item.unknown.length > 0 && <section><h2>Unrecognized · review manually</h2>
      {item.unknown.map((line,i) => <div key={i}>{line}</div>)}</section>}
    <details><summary>Original text</summary><pre>{item.raw}</pre></details>
  </>
}

function App() {
  const [shortcut, update] = useState<Shortcut>()
  const [settings, toggle] = useState(false)
  const [paste, edit] = useState(false)
  const [draft, write] = useState('')
  const [item, select] = useState<Item>()
  const [error, report] = useState('')
  const [tab, open] = useState('Item')
  const [demo, mark] = useState(false)

  function inspect(text: string | null, example = false) {
    toggle(false)
    edit(false)
    write('')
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
    window.onkeydown = e => { if (e.key === 'Escape') api.hide() }
    return api.subscribe(text => inspect(text))
  }, [])
  const quote = demo && item ? demoProvider.quote(item.raw) : null
  return <>
    <header><b>◇ &nbsp; killroy</b><span>ITEM INSPECTOR</span>
      <button onClick={() => toggle(!settings)}>{settings ? 'Done' : 'Hotkey'}</button>
      <button aria-label="Hide inspector" onClick={api.hide}>×</button></header>
    <main>
      {settings && shortcut && <Settings current={shortcut} update={update}/>}
      {shortcut && !shortcut.active && <p role="alert">Shortcut inactive. Choose another in Hotkey.</p>}
      <div className="row">
        <button className="primary" onClick={api.inspect}>Inspect clipboard
          {shortcut?.active && <kbd>{shortcut.key.replace('Control','Ctrl')}</kbd>}</button>
        <button onClick={() => edit(!paste)}>{paste ? 'Cancel' : 'Paste text'}</button>
      </div>
      {paste && <section>
        <textarea autoFocus aria-label="Item text" placeholder="Paste copied item here" maxLength={32769}
          value={draft} onChange={e => write(e.target.value)}/>
        {draft.length > 32768 && <p role="alert">Item too long. Replace the paste with a shorter item.</p>}
        <button disabled={draft.length > 32768} onClick={() => inspect(draft)}>Inspect text</button>
      </section>}
      {error && <p role="alert">{error}</p>}
      {item ? <>
        <article><small>{demo && 'EXAMPLE  /  '}{item.rarity} · {item.category ?? 'Class unknown'}</small>
          <h1>{item.name}</h1>{item.base !== item.name && item.base}
          {item.states.length > 0 && <aside>{item.states.join(' · ')}</aside>}
        </article>
        <nav>{['Item','Price','Craft'].map(s =>
          <button key={s} aria-pressed={tab === s} onClick={() => open(s)}>{s}</button>)}</nav>
        {tab === 'Item' ? <Details item={item}/> : tab === 'Price' ?
          <section>Live pricing unavailable.
            {quote && <><h2>{quote.source} · {quote.samples} invented listings</h2>
              <strong>{quote.range}</strong>Illustrative asking range only.</>}
          </section> : <section>Crafting analysis unavailable.</section>}
      </> : <article className="empty">
        <small>LOCAL INSPECTION</small><h1>Inspect an item</h1>
        <p>Hover an item in Path of Exile 2 and press Ctrl+C. Then use the shortcut above or choose Inspect clipboard.</p>
        <button onClick={() => inspect(demoProvider.example, true)}>Try example item →</button>
      </article>}
    </main>
    <footer>Independent tool · Offline {item && <button onClick={() => { select(undefined); write(''); edit(false) }}>Clear</button>}<span>Esc to hide</span></footer>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
