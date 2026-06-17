import React, { useEffect, useState, useCallback } from 'react'
import { computeLayout } from '../../shared/layout'
import { CHROME_HEIGHT, CELL_CHROME_HEIGHT, CONFIG_PANEL_HEIGHT } from '../../shared/constants'
import CellChrome from './CellChrome'
import ConfigPanel from './ConfigPanel'
import ParkedTray from './ParkedTray'
import type { RowEntry } from './ConfigPanel'
import type {
  GridStatePayload, CellInfo, CellNavStatePayload,
  CellStatus, CellProxyVerifiedPayload, ParkedCellInfo, StatsPayload,
} from '../../shared/types'

const DEFAULT_COLS = 15
const DEFAULT_ROWS = 2
const DEFAULT_GAP = 4

function useWindowSize(): { width: number; height: number } {
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight })
  useEffect(() => {
    const h = (): void => setSize({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', h); return () => window.removeEventListener('resize', h)
  }, [])
  return size
}

export default function App(): JSX.Element {
  const { width, height } = useWindowSize()
  const [gridState, setGridState] = useState<GridStatePayload>({ rows: DEFAULT_ROWS, cols: DEFAULT_COLS, gap: DEFAULT_GAP, cells: [] })
  const [rowInput, setRowInput] = useState(String(DEFAULT_ROWS))
  const [colInput, setColInput] = useState(String(DEFAULT_COLS))
  const [proxyLine, setProxyLine] = useState('')
  const [launchUrl, setLaunchUrl] = useState('https://example.com')
  const [navStates, setNavStates] = useState<Map<number, CellNavStatePayload>>(new Map())
  const [slotStatuses, setSlotStatuses] = useState<Map<number, CellStatus>>(new Map())
  const [proxyVerified, setProxyVerified] = useState<Map<number, CellProxyVerifiedPayload>>(new Map())
  const [parkedCells, setParkedCells] = useState<ParkedCellInfo[]>([])
  const [panelOpen, setPanelOpen] = useState(false)
  const [stats, setStats] = useState<StatsPayload>({ cpuPercent: 0, ramMb: 0 })
  const [mobileEmulation, setMobileEmulation] = useState(false)

  useEffect(() => {
    // Pull current state immediately on mount — did-finish-load fires before React
    // effects register, so the push is often missed. This invoke fills that gap.
    window.panoptly.getGridState().then(d => {
      setGridState(d); setRowInput(String(d.rows)); setColInput(String(d.cols))
    })
    return window.panoptly.on.gridStateUpdate((d) => {
      setGridState(d); setRowInput(String(d.rows)); setColInput(String(d.cols))
    })
  }, [])
  useEffect(() => window.panoptly.on.cellNavState((d) => {
    setNavStates(prev => new Map(prev).set(d.slotIndex, d))
  }), [])
  useEffect(() => window.panoptly.on.cellStatusUpdate((d) => {
    const idx = parseInt(d.cellId.replace('cell-', ''), 10)
    if (!isNaN(idx)) setSlotStatuses(prev => new Map(prev).set(idx, d.status))
  }), [])
  useEffect(() => window.panoptly.on.cellProxyVerified((d) => {
    setProxyVerified(prev => new Map(prev).set(d.slotIndex, d))
  }), [])
  useEffect(() => window.panoptly.on.parkedTrayUpdate((d) => {
    setParkedCells(d.cells)
  }), [])
  useEffect(() => window.panoptly.on.statsUpdate((d) => setStats(d)), [])
  useEffect(() => window.panoptly.on.mobileEmulationState((d) => setMobileEmulation(d.enabled)), [])

  // Computed from state — must be declared BEFORE any useCallback that references it
  // in its dependency array, otherwise the deps are evaluated while cellMap is still
  // in the temporal dead zone, throwing ReferenceError and blanking the screen.
  const cellMap = new Map<number, CellInfo>(gridState.cells.map(c => [c.slotIndex, c]))
  const occupiedSlots = new Set(Array.from(cellMap.values()).filter(c => c.state === 'live').map(c => c.slotIndex))

  const toggleMobile = useCallback((): void => {
    const next = !mobileEmulation
    window.panoptly.settings.setMobileEmulation(next)
  }, [mobileEmulation])

  const togglePanel = useCallback((): void => {
    const next = !panelOpen; setPanelOpen(next)
    window.panoptly.panel.setHeight(next ? CONFIG_PANEL_HEIGHT : 0)
  }, [panelOpen])

  const applyGridSize = useCallback((): void => {
    const rows = Math.max(1, Math.min(parseInt(rowInput, 10) || DEFAULT_ROWS, 20))
    const cols = Math.max(1, Math.min(parseInt(colInput, 10) || DEFAULT_COLS, 30))
    window.panoptly.grid.setSize(rows, cols)
  }, [rowInput, colInput])

  // Used by empty-slot "+" buttons for per-slot quick launch
  const launchSlot = useCallback((slotIndex: number): void => {
    window.panoptly.cell.launch(slotIndex, proxyLine, launchUrl)
  }, [proxyLine, launchUrl])

  // "Launch All" — applies the toolbar proxy+URL to every slot:
  //   • proxy provided  → launch/relaunch ALL slots with that proxy (replaces existing session)
  //   • no proxy        → navigate live cells; launch empty cells with direct connection
  const launchAll = useCallback((): void => {
    const total = gridState.rows * gridState.cols
    for (let i = 0; i < total; i++) {
      if (proxyLine.trim()) {
        window.panoptly.cell.launch(i, proxyLine, launchUrl)
      } else {
        const state = cellMap.get(i)?.state
        if (!state || state === 'empty') {
          window.panoptly.cell.launch(i, '', launchUrl)
        } else {
          window.panoptly.cell.loadUrl(i, launchUrl)
        }
      }
    }
  }, [proxyLine, launchUrl, gridState.rows, gridState.cols, cellMap])

  // "Apply to Grid" (config panel):
  //   • valid proxy row → launch/relaunch that slot with the proxy
  //   • URL-only row    → navigate live cell OR launch empty cell with direct connection
  const handleApply = useCallback((rows: RowEntry[]): void => {
    for (const row of rows) {
      if (row.proxy?.valid) {
        window.panoptly.cell.launch(row.slotIndex, row.proxy.raw, row.url || 'about:blank')
      } else if (row.url) {
        const state = cellMap.get(row.slotIndex)?.state
        if (!state || state === 'empty') {
          window.panoptly.cell.launch(row.slotIndex, '', row.url)
        } else {
          window.panoptly.cell.loadUrl(row.slotIndex, row.url)
        }
      }
    }
  }, [cellMap])

  const currentPanelHeight = panelOpen ? CONFIG_PANEL_HEIGHT : 0
  const cellAreaHeight = height - CHROME_HEIGHT - currentPanelHeight

  const slotRects = computeLayout(
    Array(gridState.cols).fill(1), Array(gridState.rows).fill(1),
    gridState.gap, width, cellAreaHeight,
  )
  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#0a0a14' }}>

      {/* ── Global toolbar ──────────────────────────────────────── */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: CHROME_HEIGHT,
        display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px',
        background: '#0f0f23', borderBottom: '1px solid #2a2a4a', zIndex: 10,
      }}>
        <span style={{ color: '#e8e8e8', fontWeight: 700, fontSize: 15, marginRight: 4, whiteSpace: 'nowrap' }}>Panoptly</span>
        <label style={labelStyle}>Rows</label>
        <input value={rowInput} onChange={e => setRowInput(e.target.value)}
          onBlur={applyGridSize} onKeyDown={e => e.key === 'Enter' && applyGridSize()}
          style={{ ...inputStyle, width: 44 }} type="number" min={1} max={20} />
        <label style={labelStyle}>Cols</label>
        <input value={colInput} onChange={e => setColInput(e.target.value)}
          onBlur={applyGridSize} onKeyDown={e => e.key === 'Enter' && applyGridSize()}
          style={{ ...inputStyle, width: 44 }} type="number" min={1} max={30} />
        <div style={{ width: 1, height: 28, background: '#2a2a4a', margin: '0 4px' }} />
        <input placeholder="proxy" value={proxyLine} onChange={e => setProxyLine(e.target.value)} style={{ ...inputStyle, flex: 1 }} />
        <input placeholder="URL" value={launchUrl} onChange={e => setLaunchUrl(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && launchSlot(0)} style={{ ...inputStyle, flex: 2 }} />
        <button onClick={launchAll} style={btnStyle} title="Launch all slots with this proxy + URL">⚡ Launch All</button>
        <div style={{ flex: 1 }} />

        {/* Live stats: CPU + RAM summed across all processes via app.getAppMetrics() */}
        <span style={{ color: '#5a5a8a', fontSize: 11, whiteSpace: 'nowrap' }}>
          CPU {stats.cpuPercent.toFixed(1)}% · RAM {stats.ramMb.toFixed(0)} MB
        </span>

        <div style={{ width: 1, height: 28, background: '#2a2a4a', margin: '0 4px' }} />

        {/* Mobile emulation toggle */}
        <button onClick={toggleMobile} title="Toggle mobile emulation (UA + device)"
          style={{ ...btnStyle, background: mobileEmulation ? '#1e4a3a' : '#1e1e3a', border: `1px solid ${mobileEmulation ? '#22c55e' : '#3a3a5a'}`, color: mobileEmulation ? '#22c55e' : '#6b7280' }}>
          📱 Mobile
        </button>

        <button onClick={() => window.panoptly.session.save()} style={{ ...btnStyle, background: '#1e3a1e' }}>💾 Save</button>
        <button onClick={() => window.panoptly.session.load()} style={{ ...btnStyle, background: '#1e2a3a' }}>📂 Load</button>
        <button onClick={togglePanel}
          style={{ ...btnStyle, background: panelOpen ? '#1e1e4a' : '#4f46e5', border: panelOpen ? '1px solid #4f46e5' : 'none' }}>
          ☰ Config
        </button>
      </div>

      {/* ── Config panel drawer ──────────────────────────────────── */}
      {panelOpen && (
        <div style={{ position: 'absolute', top: CHROME_HEIGHT, left: 0, right: 0, height: CONFIG_PANEL_HEIGHT, zIndex: 9 }}>
          <ConfigPanel
            totalSlots={gridState.rows * gridState.cols}
            cells={gridState.cells}
            navStates={navStates}
            slotStatuses={slotStatuses}
            proxyVerified={proxyVerified}
            onApply={handleApply}
            onCloseCell={(slotIndex) => window.panoptly.cell.close(slotIndex)}
          />
        </div>
      )}

      {/* ── Slot grid overlay ────────────────────────────────────── */}
      <div style={{ position: 'absolute', top: CHROME_HEIGHT + currentPanelHeight, left: 0, right: 0, bottom: 0 }}>
        {slotRects.map((rect, i) => {
          const info = cellMap.get(i)
          const isLive = info?.state === 'live'
          return (
            <div key={i} style={{
              position: 'absolute', left: rect.x, top: rect.y, width: rect.width, height: rect.height,
              boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
              border: '1px solid #1a1a2c', background: '#0d0d1a',
            }}>
              {isLive ? (
                <CellChrome slotIndex={i} navState={navStates.get(i)} proxyVerified={proxyVerified.get(i)} />
              ) : (
                <div style={{ height: CELL_CHROME_HEIGHT, flexShrink: 0, background: '#0c0c1c', borderBottom: '1px solid #1e1e30', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <button onClick={() => launchSlot(i)} title={`Launch cell ${i}`} style={plusBtnStyle}>+</button>
                </div>
              )}
              <div style={{ flex: 1, background: isLive ? 'transparent' : '#080810' }} />
            </div>
          )
        })}
      </div>

      {/* ── Parked cell tray ─────────────────────────────────────── */}
      <ParkedTray cells={parkedCells} totalSlots={gridState.rows * gridState.cols} occupiedSlots={occupiedSlots} />
    </div>
  )
}

const labelStyle: React.CSSProperties = { color: '#6b7280', fontSize: 12, whiteSpace: 'nowrap' }
const inputStyle: React.CSSProperties = {
  padding: '4px 6px', background: '#1e1e3a', border: '1px solid #3a3a5a',
  borderRadius: 4, color: '#e8e8e8', fontSize: 13, outline: 'none', minWidth: 0,
}
const btnStyle: React.CSSProperties = {
  padding: '5px 14px', background: '#4f46e5', border: 'none', borderRadius: 4,
  color: '#fff', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap',
}
const plusBtnStyle: React.CSSProperties = {
  background: 'none', border: '1px solid #2a2a4a', borderRadius: 3,
  color: '#3a3a5a', fontSize: 16, width: 24, height: 24, cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
}
