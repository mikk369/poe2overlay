import { contextBridge, ipcRenderer } from 'electron'
import type { Bridge } from '../bridge'

contextBridge.exposeInMainWorld('killroy', {
  economyEnabled: () => ipcRenderer.invoke('economyEnabled'),
  leagues: () => ipcRenderer.invoke('leagues'),
  overview: (league, category) => ipcRenderer.invoke('overview', league, category),
  trade: () => ipcRenderer.invoke('trade'),
  copyAsk: (amount, unit) => ipcRenderer.invoke('ask', amount, unit),
  sales: () => ipcRenderer.invoke('sales'),
  record: sale => ipcRenderer.invoke('record',sale),
  eraseSales: () => ipcRenderer.invoke('eraseSales'),
  hide: () => ipcRenderer.send('hide'),
  inspect: () => ipcRenderer.send('inspect'),
  settings: () => ipcRenderer.invoke('settings'),
  change: key => ipcRenderer.invoke('change', key),
  subscribe(callback) {
    const listener = (_event: unknown, text: string | null) => callback(text)
    ipcRenderer.on('item', listener)
    return () => { ipcRenderer.removeListener('item', listener) }
  }
} satisfies Bridge)
