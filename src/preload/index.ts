import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../shared/ipc'

// §3 rule 6: All IPC goes through contextBridge with contextIsolation: true
const api = {
  ping: (): Promise<string> => ipcRenderer.invoke(IPC.PING),
}

export type PanoptlyAPI = typeof api

contextBridge.exposeInMainWorld('panoptly', api)
