import { contextBridge, ipcRenderer } from 'electron'
import type { Bridge } from '../bridge'

contextBridge.exposeInMainWorld('killroy', {
  economyEnabled: () => ipcRenderer.invoke('economyEnabled'),
  leagues: () => ipcRenderer.invoke('leagues'),
  overview: (league, category) => ipcRenderer.invoke('overview', league, category),
  reference: (id, withered) => ipcRenderer.invoke('reference', id, withered),
  gearLeague: () => ipcRenderer.invoke('gearLeague'),
  gearAsks: (batch,index,mode) => ipcRenderer.invoke('gearAsks',batch,index,mode),
  hover: key => ipcRenderer.invoke('hover',key),
  onHover(callback) {
    const listener = (_event:unknown, result:Parameters<typeof callback>[0]) => callback(result)
    ipcRenderer.on('tooltip',listener)
    return () => { ipcRenderer.removeListener('tooltip',listener) }
  },
  copyAsk: (amount, unit) => ipcRenderer.invoke('ask', amount, unit),
  sales: () => ipcRenderer.invoke('sales'),
  record: sale => ipcRenderer.invoke('record',sale),
  eraseSales: () => ipcRenderer.invoke('eraseSales'),
  hide: () => ipcRenderer.send('hide'),
  inspect: () => ipcRenderer.send('inspect'),
  settings: () => ipcRenderer.invoke('settings'),
  change: key => ipcRenderer.invoke('change', key),
  subscribe(callback) {
    const listener = (_event: unknown, text: string | null, price:boolean) => callback(text,price)
    ipcRenderer.on('item', listener)
    return () => { ipcRenderer.removeListener('item', listener) }
  }
} satisfies Bridge)
