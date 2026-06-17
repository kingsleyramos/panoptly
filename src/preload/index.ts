import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { IPC } from '../shared/ipc'
import type { CellLaunchArgs, CellLaunchResult, CellStatusUpdatePayload } from '../shared/types'

// §3 rule 6: all IPC goes through contextBridge with contextIsolation: true.
// The renderer accesses ONLY what is exposed here — no direct Node/Electron access.
const api = {
  ping: (): Promise<string> =>
    ipcRenderer.invoke(IPC.PING),

  cell: {
    launch: (proxyLine: string, url: string): Promise<CellLaunchResult> =>
      ipcRenderer.invoke(IPC.CELL_LAUNCH, { proxyLine, url } as CellLaunchArgs),
  },

  on: {
    cellStatusUpdate: (
      cb: (data: CellStatusUpdatePayload) => void,
    ): (() => void) => {
      const listener = (_: IpcRendererEvent, data: CellStatusUpdatePayload): void => cb(data)
      ipcRenderer.on(IPC.CELL_STATUS_UPDATE, listener)
      return () => ipcRenderer.removeListener(IPC.CELL_STATUS_UPDATE, listener)
    },
  },
}

export type PanoptlyAPI = typeof api

contextBridge.exposeInMainWorld('panoptly', api)
