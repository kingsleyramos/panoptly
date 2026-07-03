import '@testing-library/jest-dom'
import { vi } from 'vitest'

// ── Deterministic localStorage across Node versions ───────────────────────────
// Node >=22.4 ships an EXPERIMENTAL global `localStorage` that is inert (returns
// undefined + warns) unless the process is started with `--localstorage-file`.
// That global shadows the jsdom `localStorage` these tests rely on, so on those
// Node builds `localStorage` is undefined and every `localStorage.clear()` /
// round-trip test throws. Install a plain in-memory Storage on both globalThis
// and window so the suite behaves identically on any Node version.
class MemoryStorage {
  private store = new Map<string, string>()
  get length(): number { return this.store.size }
  clear(): void { this.store.clear() }
  getItem(key: string): string | null { return this.store.has(key) ? this.store.get(key)! : null }
  setItem(key: string, value: string): void { this.store.set(String(key), String(value)) }
  removeItem(key: string): void { this.store.delete(key) }
  key(index: number): string | null { return Array.from(this.store.keys())[index] ?? null }
}
const installStorage = (target: object, name: 'localStorage' | 'sessionStorage'): void => {
  const value = new MemoryStorage() as unknown as Storage
  try {
    Object.defineProperty(target, name, { value, configurable: true, writable: true })
  } catch {
    try { (target as Record<string, unknown>)[name] = value } catch { /* non-writable global — best effort */ }
  }
}
installStorage(globalThis, 'localStorage')
installStorage(globalThis, 'sessionStorage')
if (typeof window !== 'undefined') {
  installStorage(window, 'localStorage')
  installStorage(window, 'sessionStorage')
}

// jsdom has no ResizeObserver; components that observe element size (e.g. the
// proxy table measuring its width) need a no-op stub to mount in tests.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver
}

// ── Mock window.panoptly (the contextBridge API) ──────────────────────────
// Components call window.panoptly.* directly; we need a stub for all methods
// so component render tests don't throw on mount.

const mockPanoptly = {
  ping:         vi.fn().mockResolvedValue('pong'),
  getGridState: vi.fn().mockResolvedValue({ rows: 2, cols: 3, gap: 4, cells: [] }),
  openHelp:     vi.fn().mockResolvedValue(undefined),
  hideCells:    vi.fn().mockResolvedValue(undefined),
  showCells:    vi.fn().mockResolvedValue(undefined),
  verifyAll:    vi.fn().mockResolvedValue(undefined),
  reloadAll:    vi.fn().mockResolvedValue(undefined),
  reloadMany:   vi.fn().mockResolvedValue(undefined),
  closeAll:     vi.fn().mockResolvedValue(undefined),
  muteAll:      vi.fn().mockResolvedValue(undefined),
  unmuteAll:    vi.fn().mockResolvedValue(undefined),
  exportResults: vi.fn().mockResolvedValue(true),
  launchBatch:  vi.fn().mockResolvedValue(undefined),
  cancelLaunchBatch: vi.fn().mockResolvedValue(undefined),
  testProxies:  vi.fn().mockResolvedValue([]),

  cell: {
    launch:         vi.fn().mockResolvedValue({ cellId: 'cell-0' }),
    close:          vi.fn().mockResolvedValue(undefined),
    navigateBack:   vi.fn().mockResolvedValue(undefined),
    navigateForward:vi.fn().mockResolvedValue(undefined),
    reload:         vi.fn().mockResolvedValue(undefined),
    loadUrl:        vi.fn().mockResolvedValue(undefined),
    verify:         vi.fn().mockResolvedValue(undefined),
    setMuted:       vi.fn().mockResolvedValue(undefined),
    setLabel:       vi.fn().mockResolvedValue(undefined),
    createPlaceholder: vi.fn().mockResolvedValue(undefined),
    setPlaceholder: vi.fn().mockResolvedValue(undefined),
    park:           vi.fn().mockResolvedValue(undefined),
    openDevTools:   vi.fn().mockResolvedValue(undefined),
    solo:           vi.fn().mockResolvedValue(undefined),
    setOverride:    vi.fn().mockResolvedValue(undefined),
    setBodyVisible: vi.fn().mockResolvedValue(undefined),
  },

  mirror: {
    setMode:   vi.fn().mockResolvedValue(undefined),
    setLeader: vi.fn().mockResolvedValue(undefined),
    nav:       vi.fn().mockResolvedValue(undefined),
  },

  grid: {
    setSize: vi.fn().mockResolvedValue(undefined),
  },

  panel: {
    setHeight: vi.fn().mockResolvedValue(undefined),
  },

  layout: {
    setSideInsets: vi.fn().mockResolvedValue(undefined),
  },

  session: {
    save: vi.fn().mockResolvedValue(undefined),
    saveAs: vi.fn().mockResolvedValue(undefined),
    load: vi.fn().mockResolvedValue(undefined),
    newSession: vi.fn().mockResolvedValue(undefined),
    snapshot: vi.fn().mockResolvedValue({ version: 1, layout: { columnWeights: [1], rowWeights: [1], gap: 4 }, mobileEmulation: false, cells: [] }),
    restore: vi.fn().mockResolvedValue(true),
    exportWorkspace: vi.fn().mockResolvedValue(undefined),
    exportWorkspaceSelection: vi.fn().mockResolvedValue(undefined),
    saveWorkspaceAsSelection: vi.fn().mockResolvedValue(undefined),
    getLast: vi.fn().mockResolvedValue(null),
  },

  workspace: {
    list: vi.fn().mockResolvedValue([]),
    save: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockResolvedValue([]),
  },

  preset: {
    list: vi.fn().mockResolvedValue([]),
    save: vi.fn().mockResolvedValue([]),
    saveCurrent: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockResolvedValue([]),
  },

  settings: {
    setIpEchoUrl:      vi.fn().mockResolvedValue(undefined),
    setEmulationMode:  vi.fn().mockResolvedValue(undefined),
  },

  parked: {
    remount: vi.fn().mockResolvedValue(undefined),
    destroy: vi.fn().mockResolvedValue(undefined),
  },

  on: {
    cellStatusUpdate:    vi.fn().mockReturnValue(vi.fn()),
    cellNavState:        vi.fn().mockReturnValue(vi.fn()),
    cellProxyVerified:   vi.fn().mockReturnValue(vi.fn()),
    cellSelected:        vi.fn().mockReturnValue(vi.fn()),
    gridStateUpdate:     vi.fn().mockReturnValue(vi.fn()),
    parkedTrayUpdate:    vi.fn().mockReturnValue(vi.fn()),
    presetsUpdate:       vi.fn().mockReturnValue(vi.fn()),
    launchProgress:      vi.fn().mockReturnValue(vi.fn()),
    statsUpdate:         vi.fn().mockReturnValue(vi.fn()),
    cellStatsUpdate:     vi.fn().mockReturnValue(vi.fn()),
    emulationMode:       vi.fn().mockReturnValue(vi.fn()),
    showHelp:            vi.fn().mockReturnValue(vi.fn()),
    cellSoloState:       vi.fn().mockReturnValue(vi.fn()),
    mirrorState:         vi.fn().mockReturnValue(vi.fn()),
    triggerExport:       vi.fn().mockReturnValue(vi.fn()),
    openExportWorkspace: vi.fn().mockReturnValue(vi.fn()),
    openSaveWorkspaceAs:  vi.fn().mockReturnValue(vi.fn()),
    openExportResults:   vi.fn().mockReturnValue(vi.fn()),
  },
}

Object.defineProperty(window, 'panoptly', {
  value: mockPanoptly,
  writable: true,
})

// Re-expose the mock so individual tests can assert on calls
export { mockPanoptly }

// ── Suppress noisy console output during tests ────────────────────────────
beforeEach(() => {
  vi.clearAllMocks()
})
