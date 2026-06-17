import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { IPC } from '../shared/ipc'
import type {
  CellLaunchArgs,
  CellLaunchResult,
  CellStatusUpdatePayload,
  GridSetSizeArgs,
  GridStatePayload,
} from '../shared/types'

// §3 rule 6: all IPC goes through contextBridge with contextIsolation: true.
// The renderer accesses ONLY what is exposed here — no direct Node/Electron access.
const api = {
  ping: (): Promise<string> =>
    ipcRenderer.invoke(IPC.PING),

  cell: {
    launch: (slotIndex: number, proxyLine: string, url: string): Promise<CellLaunchResult> =>
      ipcRenderer.invoke(IPC.CELL_LAUNCH, { slotIndex, proxyLine, url } as CellLaunchArgs),
  },

  grid: {
    setSize: (rows: number, cols: number): Promise<void> =>
      ipcRenderer.invoke(IPC.GRID_SET_SIZE, { rows, cols } as GridSetSizeArgs),
  },

  on: {
    cellStatusUpdate: (
      cb: (data: CellStatusUpdatePayload) => void,
    ): (() => void) => {
      const listener = (_: IpcRendererEvent, data: CellStatusUpdatePayload): void => cb(data)
      ipcRenderer.on(IPC.CELL_STATUS_UPDATE, listener)
      return () => ipcRenderer.removeListener(IPC.CELL_STATUS_UPDATE, listener)
    },

    gridStateUpdate: (
      cb: (data: GridStatePayload) => void,
    ): (() => void) => {
      const listener = (_: IpcRendererEvent, data: GridStatePayload): void => cb(data)
      ipcRenderer.on(IPC.GRID_STATE_UPDATE, listener)
      return () => ipcRenderer.removeListener(IPC.GRID_STATE_UPDATE, listener)
    },
  },
}

export type PanoptlyAPI = typeof api

contextBridge.exposeInMainWorld('panoptly', api)
