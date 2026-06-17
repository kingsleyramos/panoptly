import React, { useEffect, useState } from 'react'
import type { CellStatus } from '../../shared/types'

// Must match CHROME_HEIGHT in src/main/index.ts — this is the height reserved for
// the React toolbar so that WebContentsView cells start below it (§3 rule 3).
const CHROME_HEIGHT = 60

const STATUS_COLOR: Record<CellStatus, string> = {
  idle: '#6b7280',
  loading: '#f59e0b',
  live: '#22c55e',
  dead: '#ef4444',
  error: '#ef4444',
}

export default function App(): JSX.Element {
  const [proxyLine, setProxyLine] = useState('')
  const [url, setUrl] = useState('https://example.com')
  const [cellStatus, setCellStatus] = useState<CellStatus>('idle')

  useEffect(() => {
    return window.panoptly.on.cellStatusUpdate((data) => {
      setCellStatus(data.status)
    })
  }, [])

  const handleLaunch = (): void => {
    setCellStatus('loading')
    window.panoptly.cell.launch(proxyLine, url).catch(() => setCellStatus('error'))
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#0f0f1a' }}>

      {/* Toolbar — height must equal CHROME_HEIGHT so WebContentsViews start below */}
      <div style={{
        height: CHROME_HEIGHT,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '0 12px',
        background: '#0f0f23',
        borderBottom: '1px solid #2a2a4a',
      }}>
        <span style={{ color: '#e8e8e8', fontWeight: 700, fontSize: 15, marginRight: 4, whiteSpace: 'nowrap' }}>
          Panoptly
        </span>

        <input
          placeholder="proxy  (user:pass@host:port  or  host:port:user:pass)"
          value={proxyLine}
          onChange={e => setProxyLine(e.target.value)}
          style={inputStyle}
        />

        <input
          placeholder="URL"
          value={url}
          onChange={e => setUrl(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleLaunch()}
          style={{ ...inputStyle, flex: 2 }}
        />

        <button onClick={handleLaunch} style={btnStyle}>Launch</button>

        <span style={{ color: STATUS_COLOR[cellStatus], fontSize: 13, whiteSpace: 'nowrap' }}>
          ● {cellStatus}
        </span>
      </div>

      {/* Cell area — native WebContentsViews are overlaid here by the main process.
          This div is a visual placeholder only; no CSS positions the cells. */}
      <div style={{ flex: 1, background: '#111827' }} />
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  flex: 1,
  padding: '4px 8px',
  background: '#1e1e3a',
  border: '1px solid #3a3a5a',
  borderRadius: 4,
  color: '#e8e8e8',
  fontSize: 13,
  outline: 'none',
  minWidth: 0,
}

const btnStyle: React.CSSProperties = {
  padding: '5px 16px',
  background: '#4f46e5',
  border: 'none',
  borderRadius: 4,
  color: '#fff',
  fontSize: 13,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
}
