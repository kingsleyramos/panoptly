import { describe, it, expect, beforeEach } from 'vitest'
import {
  pushRecentUrl,
  getRecentUrls,
  setLastGrid,
  getLastGrid,
  setPanelOpen,
  getPanelOpen,
  getViewMode,
  setViewMode,
  getSplitRatio,
  setSplitRatio,
  clampSplitRatio,
  SPLIT_RATIO_MIN,
  SPLIT_RATIO_MAX,
  getTableColumns,
  setTableColumns,
  getGridSizing,
  setGridSizing,
} from '../uiState'

beforeEach(() => localStorage.clear())

describe('grid sizing (mode + direction)', () => {
  it('defaults to fit / vertical', () => {
    expect(getGridSizing()).toEqual({ mode: 'fit', dir: 'vertical' })
  })

  it('round-trips a saved mode + direction', () => {
    setGridSizing({ mode: 'pages', dir: 'horizontal' })
    expect(getGridSizing()).toEqual({ mode: 'pages', dir: 'horizontal' })
    setGridSizing({ mode: 'scroll', dir: 'vertical' })
    expect(getGridSizing()).toEqual({ mode: 'scroll', dir: 'vertical' })
  })

  it('migrates the old {mode: horizontal|vertical|free, cellW, cellH} shape to fit', () => {
    localStorage.setItem('panoptly.gridSizing', JSON.stringify({ mode: 'horizontal', cellW: 360, cellH: 260 }))
    expect(getGridSizing()).toEqual({ mode: 'fit', dir: 'vertical' })
    localStorage.setItem('panoptly.gridSizing', JSON.stringify({ mode: 'free', cellW: 400, cellH: 300 }))
    expect(getGridSizing()).toEqual({ mode: 'fit', dir: 'vertical' })
  })

  it('falls back safely on an unknown mode / direction', () => {
    localStorage.setItem('panoptly.gridSizing', JSON.stringify({ mode: 'bogus', dir: 'sideways' }))
    expect(getGridSizing()).toEqual({ mode: 'fit', dir: 'vertical' })
    // A valid mode with a bad direction keeps the mode, defaults the direction.
    localStorage.setItem('panoptly.gridSizing', JSON.stringify({ mode: 'pages', dir: 'sideways' }))
    expect(getGridSizing()).toEqual({ mode: 'pages', dir: 'vertical' })
  })
})

describe('pushRecentUrl', () => {
  it('inserts most-recent-first and dedups', () => {
    pushRecentUrl('https://a.com')
    pushRecentUrl('https://b.com')
    pushRecentUrl('https://a.com') // moves a back to the front
    expect(getRecentUrls()).toEqual(['https://a.com', 'https://b.com'])
  })

  it('caps the list length', () => {
    for (let i = 0; i < 30; i++) pushRecentUrl(`https://x${i}.com`)
    expect(getRecentUrls()).toHaveLength(20)
    expect(getRecentUrls()[0]).toBe('https://x29.com')
  })

  it('ignores blank input', () => {
    pushRecentUrl('   ')
    expect(getRecentUrls()).toEqual([])
  })
})

describe('last grid', () => {
  it('round-trips', () => {
    setLastGrid(3, 4)
    expect(getLastGrid()).toEqual({ rows: 3, cols: 4 })
  })

  it('returns null when unset', () => {
    expect(getLastGrid()).toBeNull()
  })
})

describe('panel open', () => {
  it('round-trips and falls back to the provided default', () => {
    expect(getPanelOpen(true)).toBe(true)
    setPanelOpen(false)
    expect(getPanelOpen(true)).toBe(false)
  })
})

describe('view mode', () => {
  it('round-trips Grid / Split / Table and falls back to the default', () => {
    expect(getViewMode('table')).toBe('table')
    setViewMode('split')
    expect(getViewMode('grid')).toBe('split')
    setViewMode('grid')
    expect(getViewMode('table')).toBe('grid')
  })

  it('migrates from the legacy panelOpen boolean', () => {
    // No viewMode yet, but a legacy open=table boolean is present.
    setPanelOpen(true)
    expect(getViewMode('grid')).toBe('table')
    setPanelOpen(false)
    expect(getViewMode('table')).toBe('grid')
  })

  it('keeps the legacy panelOpen key in sync on write', () => {
    setViewMode('table')
    expect(getPanelOpen(false)).toBe(true)
    setViewMode('split')
    expect(getPanelOpen(true)).toBe(false) // split is not "table"
  })
})

describe('split ratio', () => {
  it('defaults to 0.5 and round-trips within bounds', () => {
    expect(getSplitRatio()).toBe(0.5)
    setSplitRatio(0.3)
    expect(getSplitRatio()).toBe(0.3)
  })

  it('clamps out-of-range values to [0.15, 0.85]', () => {
    expect(clampSplitRatio(0)).toBe(SPLIT_RATIO_MIN)
    expect(clampSplitRatio(1)).toBe(SPLIT_RATIO_MAX)
    setSplitRatio(2)
    expect(getSplitRatio()).toBe(SPLIT_RATIO_MAX)
  })
})

describe('table columns', () => {
  it('defaults to nothing hidden and no custom widths', () => {
    expect(getTableColumns()).toEqual({ hidden: [], widths: {} })
  })

  it('round-trips hidden columns + widths', () => {
    setTableColumns({ hidden: ['proxy', 'browser'], widths: { url: 320 } })
    expect(getTableColumns()).toEqual({ hidden: ['proxy', 'browser'], widths: { url: 320 } })
  })

  it('round-trips custom order and the seededStats marker', () => {
    setTableColumns({ hidden: [], widths: {}, order: ['url', 'proxy'], seededStats: true })
    expect(getTableColumns()).toEqual({ hidden: [], widths: {}, order: ['url', 'proxy'], seededStats: true })
  })

  it('omits order/seededStats when absent', () => {
    setTableColumns({ hidden: [], widths: {} })
    expect(getTableColumns()).toEqual({ hidden: [], widths: {} })
  })

  it('ignores malformed stored data', () => {
    localStorage.setItem('panoptly.tableColumns', '"nope"')
    expect(getTableColumns()).toEqual({ hidden: [], widths: {} })
  })
})

import {
  getRailCollapsed, setRailCollapsed,
  getInspectorCollapsed, setInspectorCollapsed,
  getChromeVisible, setChromeVisible,
  getShowProxyLabels, setShowProxyLabels,
  collectWorkspaceUiState, applyWorkspaceUiState,
  getExportSelection, setExportSelection,
} from '../uiState'
import { DEFAULT_EXPORT_SELECTION } from '../../../../shared/workspaceExport'

describe('persisted view toggles + side-panel collapse', () => {
  it('round-trips the collapse + visibility toggles with sensible defaults', () => {
    expect(getRailCollapsed()).toBe(false)
    expect(getChromeVisible()).toBe(true) // chrome shown by default
    expect(getShowProxyLabels()).toBe(false)
    setRailCollapsed(true); setInspectorCollapsed(true); setChromeVisible(false); setShowProxyLabels(true)
    expect(getRailCollapsed()).toBe(true)
    expect(getInspectorCollapsed()).toBe(true)
    expect(getChromeVisible()).toBe(false)
    expect(getShowProxyLabels()).toBe(true)
  })
})

describe('workspace UI-state round-trip (apply → collect)', () => {
  it('writes a snapshot to localStorage that collects back equal', () => {
    applyWorkspaceUiState({
      viewMode: 'table',
      splitRatio: 0.4,
      gridSizing: { mode: 'pages', dir: 'horizontal' },
      cols: 5, rows: 3,
      railWidth: 200, railCollapsed: true,
      inspectorWidth: 300, inspectorCollapsed: false,
      chromeVisible: false, showProxyLabels: true,
      table: { hidden: ['cpu'], order: ['url', 'proxy'], widths: { url: 120 } },
      emulation: {
        mode: 'desktop',
        viewportWidth: 1440,
        identity: { geoPosture: 'spoof', geoSource: { kind: 'preset', presetId: 'us-ny' } },
      },
    })
    const out = collectWorkspaceUiState()
    expect(out.viewMode).toBe('table')
    expect(out.splitRatio).toBeCloseTo(0.4)
    expect(out.gridSizing).toEqual({ mode: 'pages', dir: 'horizontal' })
    expect(out.cols).toBe(5)
    expect(out.railCollapsed).toBe(true)
    expect(out.chromeVisible).toBe(false)
    expect(out.showProxyLabels).toBe(true)
    expect(out.table).toEqual({ hidden: ['cpu'], order: ['url', 'proxy'], widths: { url: 120 } })
    expect(out.emulation).toEqual({
      mode: 'desktop',
      viewportWidth: 1440,
      identity: { geoPosture: 'spoof', geoSource: { kind: 'preset', presetId: 'us-ny' } },
    })
  })

  it('ignores an absent field (keeps the current value)', () => {
    setViewMode('split')
    applyWorkspaceUiState({ splitRatio: 0.3 }) // no viewMode
    expect(getViewMode('grid')).toBe('split')
  })
})

describe('remembered export selection', () => {
  it('defaults to everything on and round-trips, merging new fields on', () => {
    expect(getExportSelection(DEFAULT_EXPORT_SELECTION)).toEqual(DEFAULT_EXPORT_SELECTION)
    setExportSelection({ ...DEFAULT_EXPORT_SELECTION, passwords: false })
    expect(getExportSelection(DEFAULT_EXPORT_SELECTION).passwords).toBe(false)
    // A field missing from the stored blob falls back to "on" (the default).
    localStorage.setItem('panoptly.exportSelection', JSON.stringify({ urls: false }))
    const merged = getExportSelection(DEFAULT_EXPORT_SELECTION)
    expect(merged.urls).toBe(false)
    expect(merged.nicknames).toBe(true) // new field defaults on
  })
})
