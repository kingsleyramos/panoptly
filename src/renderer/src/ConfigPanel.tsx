import React, { useState, useMemo } from 'react'
import { parseProxyLine } from '../../shared/proxyParser'
import { DEFAULT_IP_ECHO_URL } from '../../shared/constants'
import type { CellStatus, ProxyConfig } from '../../shared/types'

interface RowEntry {
  slotIndex: number
  proxy: ProxyConfig | null
  url: string
  status: CellStatus
}

interface Props {
  totalSlots: number
  slotStatuses: Map<number, CellStatus>
  onApply: (rows: RowEntry[]) => void
}

const STATUS_DOT: Record<CellStatus, { color: string; label: string }> = {
  idle:    { color: '#6b7280', label: 'idle' },
  loading: { color: '#f59e0b', label: 'loading' },
  live:    { color: '#22c55e', label: 'live' },
  dead:    { color: '#ef4444', label: 'dead' },
  error:   { color: '#ef4444', label: 'error' },
}

export default function ConfigPanel({ totalSlots, slotStatuses, onApply }: Props): JSX.Element {
  const [proxyText, setProxyText] = useState('')
  const [urlText, setUrlText] = useState('')
  const [useSingleUrl, setUseSingleUrl] = useState(true)
  const [singleUrl, setSingleUrl] = useState('https://example.com')
  const [ipEchoUrl, setIpEchoUrl] = useState(DEFAULT_IP_ECHO_URL)

  const rows = useMemo((): RowEntry[] => {
    const proxyLines = proxyText.split('\n').map(l => l.trim()).filter(Boolean)
    const urlLines = urlText.split('\n').map(l => l.trim()).filter(Boolean)
    // When proxies are empty, generate a row per slot so a URL-only Apply can
    // navigate all live cells without needing a proxy to be specified.
    const rowCount = proxyLines.length > 0
      ? proxyLines.length
      : (useSingleUrl ? totalSlots : urlLines.length)
    return Array.from({ length: Math.max(rowCount, 1) }, (_, i) => {
      const raw = proxyLines[i] ?? ''
      const proxy = raw ? parseProxyLine(raw) : null
      const url = useSingleUrl ? singleUrl : (urlLines[i] ?? '')
      return { slotIndex: i, proxy, url, status: slotStatuses.get(i) ?? 'idle' }
    }).slice(0, totalSlots)
  }, [proxyText, urlText, useSingleUrl, singleUrl, slotStatuses, totalSlots])

  const handleApply = (): void => {
    onApply(rows)
  }

  const handleIpEchoChange = (val: string): void => {
    setIpEchoUrl(val)
    window.panoptly.settings.setIpEchoUrl(val)
  }

  const validCount = rows.filter(r => r.proxy?.valid).length
  const invalidCount = rows.filter(r => r.proxy && !r.proxy.valid).length

  return (
    <div style={{
      height: '100%', display: 'flex', flexDirection: 'column',
      background: '#0c0c1e', borderBottom: '1px solid #2a2a4a',
      padding: '8px 12px', gap: 8, overflow: 'hidden',
    }}>
      {/* Input row */}
      <div style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={labelStyle}>Proxies (one per line)</label>
          <textarea value={proxyText} onChange={e => setProxyText(e.target.value)}
            placeholder={'user:pass@host:port\nhost:port:user:pass\nhost:port'}
            style={{ ...textareaStyle, height: 68 }} spellCheck={false} />
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={labelStyle}>URLs</label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#8888b8', fontSize: 12, cursor: 'pointer' }}>
              <input type="checkbox" checked={useSingleUrl} onChange={e => setUseSingleUrl(e.target.checked)}
                style={{ accentColor: '#4f46e5' }} />
              One URL for all
            </label>
          </div>
          {useSingleUrl ? (
            <input value={singleUrl} onChange={e => setSingleUrl(e.target.value)}
              placeholder="https://example.com"
              style={{ ...inputStyle, height: 68, alignSelf: 'flex-start', width: '100%', boxSizing: 'border-box' }} />
          ) : (
            <textarea value={urlText} onChange={e => setUrlText(e.target.value)}
              placeholder={'https://example.com\nhttps://other.com'}
              style={{ ...textareaStyle, height: 68 }} spellCheck={false} />
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={labelStyle}>IP Echo URL</label>
          <input value={ipEchoUrl} onChange={e => handleIpEchoChange(e.target.value)}
            style={{ ...inputStyle, width: 220, boxSizing: 'border-box' }} />

          <div style={{ color: '#6b7280', fontSize: 11, whiteSpace: 'nowrap' }}>
            {validCount} valid
            {invalidCount > 0 && <span style={{ color: '#ef4444' }}> · {invalidCount} invalid</span>}
          </div>
          <button onClick={handleApply} style={applyBtnStyle}>Apply to Grid</button>
        </div>
      </div>

      {/* Status table */}
      <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ color: '#5a5a8a', textAlign: 'left', borderBottom: '1px solid #1e1e30' }}>
              <th style={thStyle}>#</th>
              <th style={thStyle}>Proxy</th>
              <th style={thStyle}>URL</th>
              <th style={thStyle}>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const dot = STATUS_DOT[row.status]
              const proxyValid = row.proxy?.valid ?? false
              const proxyDisplay = row.proxy
                ? (proxyValid ? `${row.proxy.host}:${row.proxy.port}` : row.proxy.raw)
                : '—'

              return (
                <tr key={row.slotIndex} style={{ borderBottom: '1px solid #14142a' }}>
                  <td style={tdStyle}>{row.slotIndex}</td>
                  <td style={tdStyle}>
                    {row.proxy ? (
                      <span style={{ color: proxyValid ? '#c8c8e8' : '#ef4444' }}>
                        {proxyValid ? '' : '✗ '}{proxyDisplay}
                        {proxyValid && row.proxy.username && <span style={{ color: '#5a5a8a' }}> (auth)</span>}
                      </span>
                    ) : <span style={{ color: '#3a3a5a' }}>—</span>}
                  </td>
                  <td style={{ ...tdStyle, color: '#8888b8', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {row.url || '—'}
                  </td>
                  <td style={tdStyle}>
                    <span style={{ color: dot.color }}>● {dot.label}</span>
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

export type { RowEntry }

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
  color: '#fff', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap',
}
const thStyle: React.CSSProperties = {
  padding: '2px 8px', fontWeight: 600, fontSize: 11,
  position: 'sticky', top: 0, background: '#0c0c1e',
}
const tdStyle: React.CSSProperties = {
  padding: '3px 8px', color: '#a0a0c0', fontFamily: 'monospace',
}
