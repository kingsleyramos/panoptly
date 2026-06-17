import React, { useState, useMemo } from 'react'
import { parseProxyLine } from '../../shared/proxyParser'
import { DEFAULT_IP_ECHO_URL } from '../../shared/constants'
import type {
  CellStatus, CellInfo, CellNavStatePayload, CellProxyVerifiedPayload, ProxyConfig,
} from '../../shared/types'

export interface RowEntry {
  slotIndex: number
  proxy: ProxyConfig | null
  url: string
  status: CellStatus
}

interface Props {
  totalSlots: number
  cells: CellInfo[]                                        // live / empty state per slot
  navStates: Map<number, CellNavStatePayload>              // current URL per live cell
  slotStatuses: Map<number, CellStatus>                    // loading / live / dead …
  proxyVerified: Map<number, CellProxyVerifiedPayload>     // IP echo results
  onApply: (rows: RowEntry[]) => void
  onCloseCell: (slotIndex: number) => void
}

const STATUS_DOT: Record<CellStatus, { color: string; label: string }> = {
  idle:    { color: '#6b7280', label: 'idle' },
  loading: { color: '#f59e0b', label: 'loading' },
  live:    { color: '#22c55e', label: 'live' },
  dead:    { color: '#ef4444', label: 'dead' },
  error:   { color: '#ef4444', label: 'error' },
}

export default function ConfigPanel({
  totalSlots, cells, navStates, slotStatuses, proxyVerified,
  onApply, onCloseCell,
}: Props): JSX.Element {
  const [proxyText, setProxyText] = useState('')
  const [urlText, setUrlText] = useState('')
  const [useSingleUrl, setUseSingleUrl] = useState(true)
  const [singleUrl, setSingleUrl] = useState('https://example.com')
  const [ipEchoUrl, setIpEchoUrl] = useState(DEFAULT_IP_ECHO_URL)

  const proxyLines = proxyText.split('\n').map(l => l.trim())
  const urlLines   = urlText.split('\n').map(l => l.trim()).filter(Boolean)

  // Build a fast lookup: slotIndex → CellInfo
  const cellMap = useMemo(
    () => new Map(cells.map(c => [c.slotIndex, c])),
    [cells],
  )

  // Table always shows ALL slots — the input textareas provide configured values
  // for empty rows; live cells show their actual live state.
  const tableRows = useMemo(() => Array.from({ length: totalSlots }, (_, i) => {
    const rawProxy      = proxyLines[i] ?? ''
    const parsedProxy   = rawProxy ? parseProxyLine(rawProxy) : null
    const configuredUrl = useSingleUrl ? singleUrl : (urlLines[i] ?? '')
    const cellState     = cellMap.get(i)?.state ?? 'empty'
    const isLive        = cellState === 'live'
    const status        = slotStatuses.get(i) ?? (isLive ? 'idle' : null)
    const currentUrl    = isLive ? (navStates.get(i)?.url ?? configuredUrl) : configuredUrl
    const verification  = proxyVerified.get(i)
    return { slotIndex: i, parsedProxy, configuredUrl, cellState, isLive, status, currentUrl, verification }
  }), [totalSlots, proxyLines.join('\n'), useSingleUrl, singleUrl, urlLines.join('\n'), cellMap, slotStatuses, navStates, proxyVerified])

  const validCount   = proxyLines.filter(l => l && parseProxyLine(l).valid).length
  const invalidCount = proxyLines.filter(l => l && !parseProxyLine(l).valid).length

  const handleApply = (): void => {
    const rows: RowEntry[] = tableRows.map(r => ({
      slotIndex: r.slotIndex,
      proxy: r.parsedProxy,
      url: r.configuredUrl,
      status: r.status ?? 'idle',
    }))
    onApply(rows)
  }

  const handleIpEchoChange = (val: string): void => {
    setIpEchoUrl(val)
    window.panoptly.settings.setIpEchoUrl(val)
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#0c0c1e', borderBottom: '1px solid #2a2a4a', padding: '8px 12px', gap: 8, overflow: 'hidden' }}>

      {/* ── Input row ────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>

        {/* Proxy textarea */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={labelStyle}>Proxies (one per line)</label>
          <textarea value={proxyText} onChange={e => setProxyText(e.target.value)}
            placeholder={'user:pass@host:port\nhost:port:user:pass\nhost:port'}
            style={{ ...textareaStyle, height: 68 }} spellCheck={false} />
        </div>

        {/* URL textarea / single URL */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={labelStyle}>URLs</label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#8888b8', fontSize: 12, cursor: 'pointer' }}>
              <input type="checkbox" checked={useSingleUrl} onChange={e => setUseSingleUrl(e.target.checked)} style={{ accentColor: '#4f46e5' }} />
              Same URL for all cells
            </label>
          </div>
          {useSingleUrl ? (
            <input value={singleUrl} onChange={e => setSingleUrl(e.target.value)}
              placeholder="https://example.com"
              style={{ ...inputStyle, width: '100%', boxSizing: 'border-box' }} />
          ) : (
            <textarea value={urlText} onChange={e => setUrlText(e.target.value)}
              placeholder={'https://example.com\nhttps://other.com'}
              style={{ ...textareaStyle, height: 68 }} spellCheck={false} />
          )}
        </div>

        {/* Settings + Apply */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 200 }}>
          <label style={labelStyle}>IP Echo URL</label>
          <input value={ipEchoUrl} onChange={e => handleIpEchoChange(e.target.value)}
            style={{ ...inputStyle, width: '100%', boxSizing: 'border-box' }} />
          <div style={{ color: '#6b7280', fontSize: 11 }}>
            {validCount > 0 && <span style={{ color: '#22c55e' }}>{validCount} valid</span>}
            {validCount > 0 && invalidCount > 0 && ' · '}
            {invalidCount > 0 && <span style={{ color: '#ef4444' }}>{invalidCount} invalid</span>}
          </div>
          <button onClick={handleApply} style={applyBtnStyle}>Apply to Grid</button>
        </div>
      </div>

      {/* ── Status table ─────────────────────────────────────────── */}
      <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ color: '#5a5a8a', borderBottom: '1px solid #1e1e30' }}>
              <th style={thStyle}>#</th>
              <th style={thStyle}>Proxy</th>
              <th style={thStyle}>IP / Geo</th>
              <th style={thStyle}>Proxy Status</th>
              <th style={thStyle}>URL</th>
              <th style={thStyle}>Browser Status</th>
              <th style={thStyle}></th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map(row => {
              const dot = row.status ? STATUS_DOT[row.status] : null
              const proxyValid = row.parsedProxy?.valid ?? false
              const proxyDisplay = row.parsedProxy
                ? (proxyValid
                    ? `${row.parsedProxy.host}:${row.parsedProxy.port}`
                    : row.parsedProxy.raw)
                : '—'

              // Proxy status tooltip
              const proxyTitle = row.parsedProxy && !proxyValid
                ? `Invalid proxy line: "${row.parsedProxy.raw}"\nExpected: user:pass@host:port  or  host:port:user:pass`
                : row.parsedProxy?.username
                  ? `${row.parsedProxy.host}:${row.parsedProxy.port} (authenticated)`
                  : undefined

              // IP/Geo cell
              const v = row.verification
              const ipDisplay = v
                ? v.dead
                  ? 'DEAD'
                  : [v.ip, v.geo].filter(Boolean).join(' · ') || '—'
                : row.isLive ? '…' : '—'
              const ipColor = v ? (v.dead ? '#ef4444' : '#22c55e') : '#4a4a6a'
              const ipTitle = v
                ? v.dead
                  ? 'Proxy verification failed — the IP-echo request could not be completed. The proxy may be unreachable, require different credentials, or be blocking the verification endpoint.'
                  : `Verified exit IP: ${v.ip}${v.geo ? `\nLocation: ${v.geo}` : ''}`
                : row.isLive ? 'Verifying…' : undefined

              // Proxy Status: separate from IP/Geo — shows verification outcome
              const proxyStatusDisplay = v
                ? v.dead
                  ? 'DEAD'
                  : 'verified'
                : row.isLive ? 'checking…' : '—'
              const proxyStatusColor = v
                ? v.dead ? '#ef4444' : '#22c55e'
                : row.isLive ? '#f59e0b' : '#3a3a5a'

              // IP / Geo: just the address + location, no dead/checking label
              const geoDisplay = v && !v.dead
                ? [v.ip, v.geo].filter(Boolean).join('  ') || '—'
                : '—'

              return (
                <tr key={row.slotIndex} style={{ borderBottom: '1px solid #14142a' }}>

                  {/* # */}
                  <td style={{ ...tdStyle, color: '#5a5a8a' }}>{row.slotIndex}</td>

                  {/* Proxy */}
                  <td style={tdStyle} title={proxyTitle}>
                    {row.parsedProxy ? (
                      <span style={{ color: proxyValid ? '#c8c8e8' : '#ef4444', fontFamily: 'monospace' }}>
                        {proxyValid ? '' : '✗ '}{proxyDisplay}
                        {proxyValid && row.parsedProxy.username && (
                          <span style={{ color: '#5a5a8a' }}> 🔑</span>
                        )}
                      </span>
                    ) : (
                      <span style={{ color: '#3a3a5a' }}>—</span>
                    )}
                  </td>

                  {/* IP / Geo */}
                  <td style={{ ...tdStyle, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    title={ipTitle}>
                    <span style={{ color: '#a0c0e8', cursor: ipTitle ? 'help' : 'default' }}>
                      {geoDisplay}
                    </span>
                  </td>

                  {/* Proxy Status */}
                  <td style={tdStyle} title={ipTitle}>
                    <span style={{ color: proxyStatusColor, fontWeight: v?.dead ? 700 : 400, cursor: ipTitle ? 'help' : 'default' }}>
                      {v?.dead ? '● DEAD' : proxyStatusDisplay !== '—' ? `● ${proxyStatusDisplay}` : '—'}
                    </span>
                  </td>

                  {/* URL — live cells show actual current URL in blue */}
                  <td style={{ ...tdStyle, maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    title={row.currentUrl || undefined}>
                    <span style={{ color: row.isLive ? '#a0c0ff' : '#6b7280' }}>
                      {row.currentUrl || '—'}
                    </span>
                  </td>

                  {/* Browser Status */}
                  <td style={tdStyle}>
                    {dot ? (
                      <span style={{ color: dot.color }}>● {dot.label}</span>
                    ) : (
                      <span style={{ color: '#3a3a5a' }}>empty</span>
                    )}
                  </td>

                  {/* Close */}
                  <td style={{ ...tdStyle, padding: '2px 8px' }}>
                    {row.isLive && (
                      <button
                        onClick={() => onCloseCell(row.slotIndex)}
                        title="Close this cell"
                        style={{ background: 'none', border: '1px solid #3a1a1a', borderRadius: 3, color: '#7f3a3a', fontSize: 11, padding: '1px 6px', cursor: 'pointer' }}
                        onMouseEnter={e => { e.currentTarget.style.background = '#3a1a1a'; e.currentTarget.style.color = '#ef4444' }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = '#7f3a3a' }}
                      >✕ close</button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const labelStyle: React.CSSProperties = { color: '#6b7280', fontSize: 12 }
const textareaStyle: React.CSSProperties = {
  background: '#1e1e3a', border: '1px solid #2a2a4a', borderRadius: 4,
  color: '#c8c8e8', fontSize: 12, fontFamily: 'monospace',
  padding: '4px 6px', resize: 'none', outline: 'none', width: '100%', boxSizing: 'border-box',
}
const inputStyle: React.CSSProperties = {
  background: '#1e1e3a', border: '1px solid #2a2a4a', borderRadius: 4,
  color: '#c8c8e8', fontSize: 12, padding: '4px 6px', outline: 'none',
}
const applyBtnStyle: React.CSSProperties = {
  padding: '6px 18px', background: '#4f46e5', border: 'none', borderRadius: 4,
  color: '#fff', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap', marginTop: 'auto',
}
const thStyle: React.CSSProperties = {
  padding: '2px 8px', fontWeight: 600, fontSize: 11, textAlign: 'left',
  position: 'sticky', top: 0, background: '#0c0c1e',
}
const tdStyle: React.CSSProperties = { padding: '3px 8px', color: '#a0a0c0', fontFamily: 'monospace' }
