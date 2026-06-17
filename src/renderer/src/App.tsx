import React, { useEffect, useState, useCallback } from 'react'
import { computeLayout } from '../../shared/layout'
import type { GridStatePayload, CellInfo } from '../../shared/types'

// Must match CHROME_HEIGHT in src/main/index.ts (§3 rule 3).
const CHROME_HEIGHT = 60
const DEFAULT_COLS = 15
const DEFAULT_ROWS = 2
const DEFAULT_GAP = 4

// ── Hooks ──────────────────────────────────────────────────────────────────

function useWindowSize(): { width: number; height: number } {
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight })
  useEffect(() => {
    const handler = (): void => setSize({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', handler)
    return () => window.removeEventListener('resize', handler)
  }, [])
  return size
}

// ── App ───────────────────────────────────────────────────────────────────

export default function App(): JSX.Element {
  const { width, height } = useWindowSize()

  // Grid dimensions — synced from main process via GRID_STATE_UPDATE
  const [gridState, setGridState] = useState<GridStatePayload>({
    rows: DEFAULT_ROWS,
    cols: DEFAULT_COLS,
    gap: DEFAULT_GAP,
    cells: [],
  })

  // Local input values for row/col controls
  const [rowInput, setRowInput] = useState(String(DEFAULT_ROWS))
  const [colInput, setColInput] = useState(String(DEFAULT_COLS))

  // Per-slot launch form state (proxy + url, shared across all empty slots)
  const [proxyLine, setProxyLine] = useState('')
  const [launchUrl, setLaunchUrl] = useState('https://example.com')

  // Subscribe to grid state pushed from main
  useEffect(() => {
    return window.panoptly.on.gridStateUpdate((data) => {
      setGridState(data)
      setRowInput(String(data.rows))
      setColInput(String(data.cols))
    })
  }, [])

  const applyGridSize = useCallback((): void => {
    const rows = Math.max(1, Math.min(parseInt(rowInput, 10) || DEFAULT_ROWS, 20))
    const cols = Math.max(1, Math.min(parseInt(colInput, 10) || DEFAULT_COLS, 30))
    window.panoptly.grid.setSize(rows, cols)
  }, [rowInput, colInput])

  const launchSlot = useCallback((slotIndex: number): void => {
    window.panoptly.cell.launch(slotIndex, proxyLine, launchUrl)
  }, [proxyLine, launchUrl])

  // Compute slot rects using the same function as main process (§3 rule 3)
  const cellAreaHeight = height - CHROME_HEIGHT
  const slotRects = computeLayout(
    Array(gridState.cols).fill(1),
    Array(gridState.rows).fill(1),
    gridState.gap,
    width,
    cellAreaHeight,
  )

  // Build a fast lookup: slotIndex -> CellInfo
  const cellMap = new Map<number, CellInfo>(gridState.cells.map(c => [c.slotIndex, c]))

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#0a0a14' }}>

      {/* ── Toolbar ─────────────────────────────────────────────────── */}
      <div style={{
        position: 'absolute',
        top: 0, left: 0, right: 0,
        height: CHROME_HEIGHT,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '0 12px',
        background: '#0f0f23',
        borderBottom: '1px solid #2a2a4a',
        zIndex: 10,
      }}>
        <span style={{ color: '#e8e8e8', fontWeight: 700, fontSize: 15, marginRight: 4, whiteSpace: 'nowrap' }}>
          Panoptly
        </span>

        {/* Grid size controls */}
        <label style={labelStyle}>Rows</label>
        <input
          value={rowInput}
          onChange={e => setRowInput(e.target.value)}
          onBlur={applyGridSize}
          onKeyDown={e => e.key === 'Enter' && applyGridSize()}
          style={{ ...inputStyle, width: 44 }}
          type="number" min={1} max={20}
        />
        <label style={labelStyle}>Cols</label>
        <input
          value={colInput}
          onChange={e => setColInput(e.target.value)}
          onBlur={applyGridSize}
          onKeyDown={e => e.key === 'Enter' && applyGridSize()}
          style={{ ...inputStyle, width: 44 }}
          type="number" min={1} max={30}
        />

        <div style={{ width: 1, height: 28, background: '#2a2a4a', margin: '0 4px' }} />

        {/* Launch inputs */}
        <input
          placeholder="proxy  (user:pass@host:port)"
          value={proxyLine}
          onChange={e => setProxyLine(e.target.value)}
          style={{ ...inputStyle, flex: 1 }}
        />
        <input
          placeholder="URL"
          value={launchUrl}
          onChange={e => setLaunchUrl(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && launchSlot(0)}
          style={{ ...inputStyle, flex: 2 }}
        />
        <button onClick={() => launchSlot(0)} style={btnStyle}>Launch →0</button>
      </div>

      {/* ── Grid overlay ─────────────────────────────────────────────── */}
      {/* Native WebContentsViews are drawn on top of this overlay by the OS
          compositor. This div provides visual slot guides for empty cells only. */}
      <div style={{ position: 'absolute', top: CHROME_HEIGHT, left: 0, right: 0, bottom: 0 }}>
        {slotRects.map((rect, i) => {
          const info = cellMap.get(i)
          const isLive = info?.state === 'live'

          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: rect.x,
                top: rect.y,
                width: rect.width,
                height: rect.height,
                boxSizing: 'border-box',
                border: '1px solid #1e1e30',
                background: isLive ? 'transparent' : '#0d0d1a',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {!isLive && (
                <button
                  onClick={() => launchSlot(i)}
                  title={`Launch cell ${i}`}
                  style={{
                    background: 'none',
                    border: '1px solid #2a2a4a',
                    borderRadius: 4,
                    color: '#3a3a5a',
                    fontSize: 18,
                    width: 32,
                    height: 32,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    lineHeight: 1,
                  }}
                >
                  +
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const labelStyle: React.CSSProperties = {
  color: '#6b7280',
  fontSize: 12,
  whiteSpace: 'nowrap',
}

const inputStyle: React.CSSProperties = {
  padding: '4px 6px',
  background: '#1e1e3a',
  border: '1px solid #3a3a5a',
  borderRadius: 4,
  color: '#e8e8e8',
  fontSize: 13,
  outline: 'none',
  minWidth: 0,
}

const btnStyle: React.CSSProperties = {
  padding: '5px 14px',
  background: '#4f46e5',
  border: 'none',
  borderRadius: 4,
  color: '#fff',
  fontSize: 13,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
}
