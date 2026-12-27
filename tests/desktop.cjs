const { app, clipboard, BrowserWindow } = require('electron')
const assert = require('node:assert/strict')
const { mkdtempSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')

const { spawnSync, spawn } = require('node:child_process')
if (!process.versions.electron) {
  const profile = mkdtempSync(join(tmpdir(), 'killroy-test-'))
  try {
    for (const phase of ['initial', 'restart']) {
      const child = spawnSync(require('electron'), [__filename, profile, phase], { stdio: 'inherit', timeout: 40000 })
      if (child.error) throw child.error
      if (child.status !== 0) {
        process.exitCode = child.status ?? 1
        break
      }
    }
  } finally {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
  }
  return
}

const profile = process.argv[2]
assert.ok(profile)
app.setPath('userData', profile)
if (process.argv[3] === 'second') {
  assert.equal(app.requestSingleInstanceLock(), false)
  app.quit()
  return
}
let reads = 0
const example = readFileSync(join(__dirname, '../fixtures/items/example.txt'), 'utf8')
let sample = example
clipboard.readText = () => { reads++; return sample }
const { Menu } = require('electron')
const buildMenu = Menu.buildFromTemplate
let trayActions
Menu.buildFromTemplate = function (template) {
  if (template.some(entry => entry.label === 'Quit killroy')) {
    trayActions = new Map(template.map(entry => [entry.label, entry.click]))
  }
  return buildMenu.call(this, template)
}

async function check(win) {
  const run = script => win.webContents.executeJavaScript(script)
  async function until(predicate, label) {
    for (let i = 0; i < 100; i++) {
      if (await predicate()) return
      await delay(50)
    }
    throw Error('Timed out waiting for ' + label)
  }
  const visible = label => until(() => run('document.body.textContent.includes(' + JSON.stringify(label) + ')'), label)
  const click = label => run('[...document.querySelectorAll("button")].find(b => b.innerText.startsWith(' + JSON.stringify(label) + ')).click()')
  await visible('Try example')
  assert.ok(win.getTitle().startsWith('killroy'))
  assert.ok(await run('document.querySelector("header b").textContent.includes("killroy")'))
  assert.equal(BrowserWindow.getAllWindows().length, 1)
  await until(() => win.isVisible(), 'initial panel')
  assert.equal(win.isAlwaysOnTop(), true)
  assert.equal(await run('typeof require'), 'undefined')
  await click('Hotkey')
  await visible('Global inspection shortcut')
  const { globalShortcut } = require('electron')
  const saved = join(profile, 'shortcut.txt')
  const settings = () => run('window.killroy.settings()')
  const change = key => run('window.killroy.change(' + JSON.stringify(key) + ')')
  if (process.argv[3] === 'restart') {
    const key = readFileSync(saved, 'utf8')
    assert.deepEqual(await settings(), { key, active: true })
    assert.ok(globalShortcut.isRegistered(key))
    const panel = await win.webContents.capturePage()
    assert.equal(panel.isEmpty(), false, 'restored panel rendered')
    assert.equal(reads, 0)
    console.log('Shortcut restored after restart')
    return
  }
  const initial = await settings()
  const candidates = Array.from('QZJKUXBV', letter => 'Control+Alt+' + letter)
  const occupied = candidates.find(key => globalShortcut.register(key, () => {}))
  assert.ok(occupied)
  assert.ok((await change(occupied)).error)
  assert.deepEqual(await settings(), initial)
  globalShortcut.unregister(occupied)
  assert.deepEqual(await change(occupied), { key: occupied, active: true })
  assert.equal(readFileSync(saved, 'utf8'), occupied)
  assert.equal(globalShortcut.isRegistered(initial.key), false)
  assert.ok((await change('Control+Alt+Delete')).error)
  assert.equal(reads, 0)
  await click('Done')
  await click('Try example')
  await visible('Azure Mantle')
  await click('Price')
  await visible('Fictional example')
  assert.equal(reads, 0)
  await click('Inspect clipboard')
  await visible('Original text')
  await click('Price')
  await visible('Live pricing unavailable')
  assert.equal(await run('document.body.textContent.includes("Fictional example")'), false)
  assert.equal(reads, 1)
  await click('Clear')
  await visible('Try example')
  await click('Paste text')
  await until(() => run('!!document.querySelector("textarea")'), 'paste field')
  win.webContents.insertText('x'.repeat(33000))
  await visible('Item too long')
  assert.equal(await run('document.querySelector("textarea").value'), '')
  assert.equal(await run('document.querySelector("textarea + p + button").disabled'), true)
  await win.webContents.insertText('discard this')
  await until(() => run('document.querySelector("textarea").value === "discard this"'), 'draft')
  await click('Cancel')
  await visible('Paste text')
  await click('Paste text')
  await until(() => run('document.querySelector("textarea")?.value === ""'), 'empty draft')
  win.webContents.insertText('invalid')
  await until(() => run('document.querySelector("textarea").value === "invalid"'), 'replacement')
  await click('Inspect text')
  await visible('Copy a single English item')
  await click('Paste text')
  await until(() => run('!!document.querySelector("textarea")'), 'paste field')
  await win.webContents.insertText(example)
  await visible('Inspect text')
  await click('Inspect text')
  await visible('Azure Mantle')
  await click('Price')
  await visible('Live pricing unavailable')
  assert.equal(await run('document.body.textContent.includes("Fictional example")'), false)
  await run('window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))')
  await until(() => !win.isVisible(), 'hidden window')
  assert.equal(reads, 1)
  const second = spawn(process.execPath, [__filename, profile, 'second'], { stdio: 'inherit' })
  const code = await new Promise((resolve, reject) => {
    second.once('exit', resolve)
    second.once('error', reject)
  })
  assert.equal(code, 0)
  await until(() => win.isVisible(), 'second launch restoring panel')
  assert.equal(BrowserWindow.getAllWindows().length, 1)
  assert.equal(reads, 1)
  trayActions.get('Hide')()
  await until(() => !win.isVisible(), 'tray hide')
  win.setAlwaysOnTop(false)
  trayActions.get('Show inspector')()
  await until(() => win.isVisible(), 'tray show')
  assert.equal(win.isAlwaysOnTop(), true)
  assert.equal(reads, 1)
  win.close()
  await until(() => !win.isVisible(), 'close to tray')
  assert.equal(win.isDestroyed(), false)
  const markup = '<img src=x>' + 'A'.repeat(250)
  sample = example.replace('Azure Mantle', markup)
  trayActions.get('Inspect clipboard')()
  await visible(markup)
  assert.equal(reads, 2)
  assert.equal(await run('document.querySelectorAll("img").length'), 0)
  for (const [width, height] of [[380,420], [540,600]]) {
    win.setSize(width, height)
    await until(() => run('Math.abs(innerWidth - ' + width + ') <= 2'), 'resize')
    assert.ok(await run('["main","header","footer"].every(selector => { const el = document.querySelector(selector); return el.scrollWidth <= el.clientWidth })'))
  }
  sample = 'x'.repeat(32769)
  trayActions.get('Inspect clipboard')()
  await visible('Clipboard unavailable or too large')
  assert.equal(reads, 3)
  assert.equal(await run('document.body.textContent.includes("<img src=x>")'), false)
  const advanced = readFileSync(join(__dirname, '../fixtures/items/advanced.txt'), 'utf8')
  sample = advanced.replace('Cinders', '<img src=x>')
  await click('Inspect clipboard')
  await visible('Amber String')
  assert.equal(reads, 4)
  assert.equal(await run('document.querySelectorAll("img").length'), 0)
  const groups = await run('Array.from(document.querySelectorAll(".mod"), group => Array.from(group.children, child => child.textContent))')
  assert.deepEqual(groups, [
    ['{ Prefix Modifier "<img src=x>" (Tier: 3) }', 'Adds 4(3-5) to 12(10-15) Fire Damage', '+1,250 to Accuracy Rating'],
    ['{ Suffix Modifier "of Winter" }', '-1.5(-2.5--1.0)% to Cold Resistance'],
    ['rune', '+8 to Dexterity (rune)']
  ])
  assert.equal(await run('document.querySelector("pre").textContent'), sample)
  async function fill(selector, value) {
    await run(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)})
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,${JSON.stringify(value)})
      el.dispatchEvent(new Event('input',{bubbles:true}))
    })()`)
  }
  const date = new Date()
  const local = new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
  sample = readFileSync(join(__dirname,'../fixtures/items/currency.txt'),'utf8')
  await click('Inspect clipboard')
  await visible('Example Orb')
  await click('Price')
  await visible('Manual aggregate')
  await fill('section label input','Test')
  await fill('section label:nth-of-type(2) input','Plain')
  await visible('Save observation')
  for (const [name,value] of Object.entries({source:'Synthetic',time:local,samples:'8',price:'2'}))
    await fill('input[name='+name+']',value)
  await click('Save observation')
  await visible('14 Divine')
  sample = example
  await click('Inspect clipboard')
  await visible('Azure Mantle')
  await click('Price')
  await visible('Exact comparison')
  await fill('section label input','Test')
  await fill('section label:nth-of-type(2) input','Corrupted')
  await run('document.querySelector("input[type=checkbox]").click()')
  await visible('Official trade')
  await fill('input[type=datetime-local]',local)
  await fill('textarea','a 8\nb 9\nc 10\nd 11\ne 12')
  await run('Array.from(document.querySelectorAll("input[type=checkbox]")).at(-1).click()')
  await visible('9 / 10 / 11 Divine')
  await fill('input[name=sold]','10')
  await click('Record sale')
  await visible('Sale saved locally.')
  assert.equal((await run('window.killroy.sales()')).length,1)
  await run('window.killroy.eraseSales()')
  sample = readFileSync(join(__dirname,'../fixtures/items/normal.txt'),'utf8')
  await click('Inspect clipboard')
  await visible('Training Boots')
  await click('Craft')
  await visible('Simulate upgrade')
  await fill('section label input','test')
  await run('document.querySelector("input[type=checkbox]").click()')
  await fill('section label:nth-of-type(4) input','2')
  await click('Simulate upgrade')
  await visible('Spent 2 Chaos')
  await click('Undo')
  await until(() => run('!document.body.textContent.includes("Spent 2 Chaos")'), 'undo')
  assert.equal(reads,7)
  console.log('Desktop checks passed')
}
function fail(error) { console.error(error); app.exit(1) }
setTimeout(() => fail(Error('Desktop timeout')), 25000)
app.once('browser-window-created', (_, win) => {
  win.webContents.once('did-finish-load', () => check(win).then(() => trayActions.get('Quit killroy')()).catch(fail))
})
require('../dist/main/index.js')
