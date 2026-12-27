import { contextBridge, ipcRenderer } from 'electron'
import type { Bridge } from '../bridge'

contextBridge.exposeInMainWorld('killroy', {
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
