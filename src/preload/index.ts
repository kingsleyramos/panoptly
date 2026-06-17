import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { IPC } from '../shared/ipc'
import type {
  CellLaunchArgs,
  CellLaunchResult,
  CellStatusUpdatePayload,
  CellNavArgs,
  CellReloadArgs,
  CellLoadUrlArgs,
  CellNavStatePayload,
  GridSetSizeArgs,
  GridStatePayload,
  ReloadMode,
  PanelHeightArgs,
} from '../shared/types'

// §3 rule 6: all IPC goes through contextBridge. The renderer accesses ONLY
// what is exposed here — no direct Node/Electron access.
const api = {
  ping: (): Promise<string> =>
    ipcRenderer.invoke(IPC.PING),

  cell: {
    launch: (slotIndex: number, proxyLine: string, url: string): Promise<CellLaunchResult> =>
      ipcRenderer.invoke(IPC.CELL_LAUNCH, { slotIndex, proxyLine, url } as CellLaunchArgs),
    navigateBack: (slotIndex: number): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_NAVIGATE_BACK, { slotIndex } as CellNavArgs),
    navigateForward: (slotIndex: number): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_NAVIGATE_FORWARD, { slotIndex } as CellNavArgs),
    reload: (slotIndex: number, mode: ReloadMode): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_RELOAD, { slotIndex, mode } as CellReloadArgs),
    loadUrl: (slotIndex: number, url: string): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_LOAD_URL, { slotIndex, url } as CellLoadUrlArgs),
  },

  grid: {
    setSize: (rows: number, cols: number): Promise<void> =>
      ipcRenderer.invoke(IPC.GRID_SET_SIZE, { rows, cols } as GridSetSizeArgs),
  },

  panel: {
    setHeight: (panelHeight: number): Promise<void> =>
      ipcRenderer.invoke(IPC.PANEL_HEIGHT_CHANGE, { panelHeight } as PanelHeightArgs),
  },

  on: {
    cellStatusUpdate: (cb: (data: CellStatusUpdatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: CellStatusUpdatePayload): void => cb(d)
      ipcRenderer.on(IPC.CELL_STATUS_UPDATE, l)
      return () => ipcRenderer.removeListener(IPC.CELL_STATUS_UPDATE, l)
    },
    cellNavState: (cb: (data: CellNavStatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: CellNavStatePayload): void => cb(d)
      ipcRenderer.on(IPC.CELL_NAV_STATE, l)
      return () => ipcRenderer.removeListener(IPC.CELL_NAV_STATE, l)
    },
    gridStateUpdate: (cb: (data: GridStatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: GridStatePayload): void => cb(d)
      ipcRenderer.on(IPC.GRID_STATE_UPDATE, l)
      return () => ipcRenderer.removeListener(IPC.GRID_STATE_UPDATE, l)
    },
  },
}

export type PanoptlyAPI = typeof api

contextBridge.exposeInMainWorld('panoptly', api)
