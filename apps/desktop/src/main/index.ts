import { fit, minimum } from './bounds'
import { economyClient } from './economy'
import { gearClient } from './gear'
import { hoverOnce } from './hover'
import { reference } from './references'
import { journal, validAmount } from './sales'
import { captureOnce } from './capture'
import { app, BrowserWindow, clipboard, globalShortcut, ipcMain, Menu, screen, dialog, shell, nativeImage, Tray } from 'electron'
import { readFileSync } from 'node:fs'
import { saveShortcut } from './save-shortcut'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { shortcuts, validKey } from './shortcut'

let tray: Tray
let quitting = false
if (!app.requestSingleInstanceLock()) app.quit()
else app.whenReady().then(async () => {
  const page = join(__dirname, '../../../../ui/index.html')
  const win = new BrowserWindow({
    width: 430, height: 620,
    show: false, frame: false, alwaysOnTop: true, backgroundColor: '#10171c',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: false
    }
  })
  const web = win.webContents
  let generation = 0
  function dismiss() {
    // A user dismissal must also invalidate any pending hover result.
    ++generation
    win.hide()
  }
  let recovering = false
  let recovered = false
  function unavailable() {
    if (quitting) return
    dialog.showErrorBox('killroy', 'The inspector could not load. Restart killroy or rebuild the local package. Unsaved items and plans have been discarded.')
    app.quit()
  }
  web.setWindowOpenHandler(() => ({ action: 'deny' }))
  web.on('will-navigate', event => event.preventDefault())
  web.session.setPermissionCheckHandler(() => false)
  web.session.setPermissionRequestHandler((_web, _permission, respond) => respond(false))
  win.on('close', event => {
    if (!quitting) {
      event.preventDefault()
      dismiss()
    }
  })
  function refit() {
    if (win.isDestroyed() || win.isMinimized()) return
    const bounds = win.getBounds()
    const {workArea} = screen.getDisplayMatching(bounds)
    if (workArea.width <= 0 || workArea.height <= 0) return
    const min = minimum(workArea)
    const [width,height] = win.getMinimumSize()
    if (width !== min.width || height !== min.height) win.setMinimumSize(min.width,min.height)
    const target = fit(bounds, workArea)
    if (target.x !== bounds.x || target.y !== bounds.y ||
        target.width !== bounds.width || target.height !== bounds.height) win.setBounds(target)
  }
  screen.on('display-removed', refit)
  screen.on('display-added', refit)
  screen.on('display-metrics-changed', refit)
  win.on('moved', refit)
  win.on('restore', refit)
  function show() {
    if (win.isMinimized()) win.restore()
    refit()
    win.show()
    // On Windows the default floating level can lose its topmost flag on show.
    if (!win.isAlwaysOnTop()) win.setAlwaysOnTop(true, 'pop-up-menu')
    win.focus()
  }
  let hover:string | null = null
  let reading = false
  async function checkHover() {
    if (!hover || reading || recovering || quitting || web.isDestroyed() || web.isLoadingMainFrame()) return
    const token = ++generation
    reading = true
    try {
      // Let Windows return focus to the previous window and remove the panel
      // from the capture area. The helper still requires foreground PoE2.
      if (win.isVisible()) win.hide()
      const result = await hoverOnce().catch(() => ({error:'Windows OCR unavailable.'}))
      if (token !== generation || quitting || web.isDestroyed() || recovering) return
      show()
      web.send('tooltip',result)
    } finally { reading = false }
  }
  function setHover(key:string | null) {
    if (key === hover) return hover
    if (key) {
      try {
        if (globalShortcut.isRegistered(key) || !globalShortcut.register(key,checkHover)) return hover
      } catch { return hover }
    }
    ++generation
    if (hover) globalShortcut.unregister(hover)
    hover = key
    return hover
  }
  function inspect(price = false) {
    if (recovering || quitting || web.isDestroyed() || web.isLoadingMainFrame()) return
    ++generation
    show()
    const text = captureOnce(() => clipboard.readText())
    web.send('item', text, price)
  }

  const file = join(app.getPath('userData'), 'shortcut.txt')
  const keys = shortcuts(key => key !== hover && globalShortcut.register(key, () => inspect(true)),
    key => globalShortcut.unregister(key), key => saveShortcut(file, key))
  let initial = keys.settings().key
  try {
    const saved = readFileSync(file, 'utf8')
    if (validKey(saved)) initial = saved
  } catch (error) {
    // Only consult the previous profile on first launch with the standard data path.
    const appData = app.getPath('appData')
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' &&
        app.getPath('userData') === join(appData, 'killroy')) {
      try {
        const previous = readFileSync(join(appData, 'facet-inspector', 'shortcut.txt'), 'utf8')
        if (validKey(previous)) initial = previous
      } catch { /* No previous shortcut. */ }
    }
  }

  function trusted(event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) {
    if (event.sender !== web || event.senderFrame !== web.mainFrame ||
        web.getURL() !== pathToFileURL(page).href) return false
    return true
  }
  ipcMain.handle('settings', event => { if (!trusted(event)) throw Error('Invalid sender'); return keys.settings() })
  ipcMain.handle('change', (event, key: unknown) => { if (!trusted(event)) throw Error('Invalid sender'); return keys.change(key) })
  ipcMain.on('hide', event => { if (trusted(event)) dismiss() })
  ipcMain.on('inspect', event => { if (trusted(event)) inspect() })

  const economy = economyClient(process.env.KILLROY_ECONOMY_URL)
  ipcMain.handle('economyEnabled', event => {
    if (!trusted(event)) throw Error('Invalid sender')
    return economy.enabled
  })
  ipcMain.handle('leagues', event => {
    if (!trusted(event)) throw Error('Invalid sender')
    return economy.leagues()
  })
  ipcMain.handle('overview', (event, league: unknown, category: unknown) => {
    if (!trusted(event)) throw Error('Invalid sender')
    return economy.overview(league, category)
  })
  const sales = journal(join(app.getPath('userData'), 'sales.json'))
  const gear = gearClient(app.getVersion())
  ipcMain.handle('hover', (event,key:unknown) => {
    if (!trusted(event) || (key !== null && !validKey(key))) throw Error('Invalid request')
    return setHover(key)
  })
  ipcMain.handle('gearLeague', event => {
    if (!trusted(event)) throw Error('Invalid sender')
    return gear.league()
  })
  ipcMain.handle('gearAsks', (event,batch:unknown,index:unknown,mode:unknown) => {
    if (!trusted(event)) throw Error('Invalid sender')
    return gear.asks(batch,index,mode)
  })
  ipcMain.handle('reference', (event,id:unknown,withered:unknown) => {
    if (!trusted(event)) throw Error('Invalid sender')
    return shell.openExternal(reference(id,withered))
  })
  ipcMain.handle('ask', (event, amount:unknown, unit:unknown) => {
    if (!trusted(event) || !validAmount(amount, unit)) throw Error('Invalid price')
    clipboard.writeText(String(amount) + ' ' + unit)
  })
  ipcMain.handle('sales', event => {
    if (!trusted(event)) throw Error('Invalid sender')
    return sales.list()
  })
  ipcMain.handle('record', (event, row:unknown) => {
    if (!trusted(event)) throw Error('Invalid sender')
    return sales.add(row)
  })
  ipcMain.handle('eraseSales', event => {
    if (!trusted(event)) throw Error('Invalid sender')
    return sales.clear()
  })

  keys.change(initial, false)
  try { await win.loadFile(page) }
  catch { unavailable(); return }
  web.on('render-process-gone', async () => {
    setHover(null)
    if (quitting || win.isDestroyed()) return
    if (recovered || recovering) return unavailable()
    recovering = true
    try {
      await win.loadFile(page)
      recovered = true
    } catch { unavailable() }
    finally { recovering = false }
  })
  const pixels = Buffer.alloc(32 * 32 * 4)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const distance = Math.abs(x - 16) + Math.abs(y - 16)
    if (distance <= 15 && distance >= 6) pixels.writeUInt32LE(0xff74e1c0, (y * 32 + x) * 4)
  }
  tray = new Tray(nativeImage.createFromBitmap(pixels, { width: 32, height: 32 }))
  tray.setToolTip('killroy - Item inspector')
  tray.on('click', show)
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show inspector', click: show },
    { label: 'Inspect clipboard', click: () => inspect() },
    { label: 'Diagnostics', click: () => {
      const display = screen.getDisplayMatching(win.getBounds())
      const {width,height} = display.workArea
      const metrics = app.getAppMetrics()
      const memory = metrics.reduce((sum,entry) => sum + entry.memory.workingSetSize,0)
      void dialog.showMessageBox({
        title:'killroy diagnostics', message:'killroy ' + app.getVersion(),
        detail:['Electron ' + process.versions.electron, 'Display scale ' + display.scaleFactor,
          'Work area ' + width + ' × ' + height + ' DIP',
          'App working sets ' + Math.round(memory / 1024) + ' MiB across ' + metrics.length + ' processes',
          'Inspector ' + (recovering ? 'reloading' : recovered ? 'reloaded after failure' : 'running'),
          'Shortcut ' + (keys.settings().active ? 'active' : 'inactive'),
          'Hover check ' + (hover ?? 'off'),
          economy.enabled ? 'poe.ninja service configured' : 'poe.ninja service off', 'Craft rules v2'].join('\n')
      })
    } },
    { label: 'Hide', click: dismiss },
    { type: 'separator' }, { label: 'Quit killroy', click: () => app.quit() }
  ]))
  app.on('second-instance', show)
  show()
})
app.on('before-quit', () => { quitting = true })
app.on('will-quit', () => globalShortcut.unregisterAll())
