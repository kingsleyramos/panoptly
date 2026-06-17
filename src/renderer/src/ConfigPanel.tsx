import React, { useState, useEffect, useRef, useCallback } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, RotateCcw, X, Plus } from 'lucide-react'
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
  cells: CellInfo[]
  navStates: Map<number, CellNavStatePayload>
  slotStatuses: Map<number, CellStatus>
  proxyVerified: Map<number, CellProxyVerifiedPayload>
  hoveredSlot: number | null
  onHoverSlot: (slot: number | null) => void
  onApply: (rows: RowEntry[]) => void
  onCloseCell: (slotIndex: number) => void
}

const STATUS_DOT: Record<CellStatus, { color: string; label: string }> = {
  idle:    { color: '#6b7280', label: 'idle' },
  loading: { color: '#f59e0b', label: 'loading' },
  live:    { color: '#22c55e', label: 'live' },
  dead:    { color: '#ef4444', label: 'error' },   // "dead" → "error" is more intuitive
  error:   { color: '#ef4444', label: 'error' },
}

// ── Numbered textarea ──────────────────────────────────────────────────────

function NumberedTextarea({
  value, onChange, placeholder, minLines = 6,
}: {
  value: string; onChange: (v: string) => void; placeholder?: string; minLines?: number
}): JSX.Element {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const numbersRef = useRef<HTMLDivElement>(null)

  const lines = value.split('\n')
  const lineCount = Math.max(lines.length, minLines)

  const syncScroll = (): void => {
    if (textareaRef.current && numbersRef.current) {
      numbersRef.current.scrollTop = textareaRef.current.scrollTop
    }
  }

  return (
    <div style={{ display: 'flex', border: '1px solid #2a2a4a', borderRadius: 4, overflow: 'hidden', flex: 1 }}>
      <div ref={numbersRef} style={{
        background: '#181828', color: '#4a4a6a', padding: '4px 6px',
        fontSize: 11, lineHeight: '18px', minWidth: 28, textAlign: 'right',
        fontFamily: 'monospace', overflowY: 'hidden', flexShrink: 0,
        userSelect: 'none', pointerEvents: 'none',
      }}>
        {Array.from({ length: lineCount }, (_, i) => (
          <div key={i}>{i}</div>
        ))}
      </div>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={e => onChange(e.target.value)}
        onScroll={syncScroll}
        placeholder={placeholder}
        spellCheck={false}
        style={{
          flex: 1, background: '#1e1e3a', color: '#c8c8e8', border: 'none',
          outline: 'none', padding: '4px 6px', fontSize: 11,
          fontFamily: 'monospace', lineHeight: '18px', resize: 'none',
        }}
      />
    </div>
  )
}

// ── Import popover ─────────────────────────────────────────────────────────

function ImportPopover({
  title, value, onChange, onClose, onApply, placeholder,
}: {
  title: string; value: string; onChange: (v: string) => void
  onClose: () => void; onApply: () => void; placeholder?: string
}): JSX.Element {
  return (
    <div style={{
      position: 'absolute', top: 36, left: 0, zIndex: 200,
      background: '#12122a', border: '1px solid #3a3a6a', borderRadius: 6,
      boxShadow: '0 8px 24px rgba(0,0,0,0.6)', padding: 12, width: 360,
      display: 'flex', flexDirection: 'column', gap: 8,
      maxHeight: 210,  // stay within config panel area, above the grid cells
    }}>
      <div style={{ color: '#c8c8e8', fontWeight: 600, fontSize: 13 }}>{title}</div>
      <div style={{ color: '#6b7280', fontSize: 11 }}>
        One entry per line. Line 0 → slot 0, line 1 → slot 1, etc.
      </div>
      <div style={{ display: 'flex', height: 200 }}>
        <NumberedTextarea value={value} onChange={onChange} placeholder={placeholder} minLines={8} />
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button onClick={onClose} style={cancelBtnStyle}>Cancel</button>
        <button onClick={onApply} style={applyBtnStyle}>Apply to Table</button>
      </div>
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────

export default function ConfigPanel({
  totalSlots, cells, navStates, slotStatuses, proxyVerified,
  hoveredSlot, onHoverSlot, onApply, onCloseCell,
}: Props): JSX.Element {
  // Per-row proxy and URL values — the table is the primary editor
  const [proxyValues, setProxyValues] = useState<string[]>([])
  const [urlValues, setUrlValues] = useState<string[]>([])

  // Import popovers
  const [showProxyImport, setShowProxyImport] = useState(false)
  const [showUrlImport, setShowUrlImport] = useState(false)
  const [importProxyText, setImportProxyText] = useState('')
  const [importUrlText, setImportUrlText] = useState('')

  // IP Echo URL (moved here from toolbar)
  const [ipEchoUrl, setIpEchoUrl] = useState(DEFAULT_IP_ECHO_URL)

  // Sort / filter
  type SortCol = '#' | 'proxyStatus' | 'browserStatus' | 'url'
  type SortDir = 'asc' | 'desc'
  const [sortCol, setSortCol] = useState<SortCol>('#')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [filterProxyStatus, setFilterProxyStatus] = useState<string>('all')
  const [filterBrowserStatus, setFilterBrowserStatus] = useState<string>('all')
  const [filterUrl, setFilterUrl] = useState<string>('all')

  const toggleSort = (col: SortCol): void => {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortCol(col); setSortDir('asc') }
  }

  const sortArrow = (col: SortCol): string =>
    sortCol !== col ? ' ↕' : sortDir === 'asc' ? ' ↑' : ' ↓'

  // Keep per-row arrays sized to totalSlots
  useEffect(() => {
    setProxyValues(prev => {
      const next = [...prev]
      while (next.length < totalSlots) next.push('')
      return next.slice(0, totalSlots)
    })
    setUrlValues(prev => {
      const next = [...prev]
      while (next.length < totalSlots) next.push('')
      return next.slice(0, totalSlots)
    })
  }, [totalSlots])

  // Sync import textarea from current row values when opening
  const openProxyImport = (): void => {
    setImportProxyText(proxyValues.join('\n'))
    setShowProxyImport(true)
    setShowUrlImport(false)
  }
  const openUrlImport = (): void => {
    setImportUrlText(urlValues.join('\n'))
    setShowUrlImport(true)
    setShowProxyImport(false)
  }

  const applyProxyImport = (): void => {
    const lines = importProxyText.split('\n')
    setProxyValues(prev => {
      const next = [...prev]
      lines.forEach((l, i) => { if (i < totalSlots) next[i] = l.trim() })
      return next
    })
    setShowProxyImport(false)
  }

  const applyUrlImport = (): void => {
    const lines = importUrlText.split('\n')
    setUrlValues(prev => {
      const next = [...prev]
      lines.forEach((l, i) => { if (i < totalSlots) next[i] = l.trim() })
      return next
    })
    setShowUrlImport(false)
  }

  // Cell state helpers
  const cellMap = new Map(cells.map(c => [c.slotIndex, c]))

  const isLive = (i: number): boolean => cellMap.get(i)?.state === 'live'

  // Inline proxy edit: Enter → relaunch cell with new proxy
  const commitProxy = useCallback((i: number, raw: string): void => {
    const proxy = parseProxyLine(raw)
    if (!raw.trim()) return
    if (!proxy.valid) return
    const url = urlValues[i] || navStates.get(i)?.url || 'about:blank'
    window.panoptly.cell.launch(i, raw, url)
  }, [urlValues, navStates])

  // Inline URL edit: Enter → navigate if live, else just store
  const commitUrl = useCallback((i: number, url: string): void => {
    if (!url.trim()) return
    const normalized = url.startsWith('http') ? url : `https://${url}`
    if (isLive(i)) {
      window.panoptly.cell.loadUrl(i, normalized)
    }
    setUrlValues(prev => { const next = [...prev]; next[i] = normalized; return next })
  }, [cells])

  const handleApplyAll = (): void => {
    const rows: RowEntry[] = Array.from({ length: totalSlots }, (_, i) => ({
      slotIndex: i,
      proxy: proxyValues[i] ? parseProxyLine(proxyValues[i]) : null,
      url: urlValues[i] || navStates.get(i)?.url || '',
      status: slotStatuses.get(i) ?? 'idle',
    }))
    onApply(rows)
  }

  const handleIpEchoChange = (val: string): void => {
    setIpEchoUrl(val)
    window.panoptly.settings.setIpEchoUrl(val)
  }

  // Build table rows
  const allRows = Array.from({ length: totalSlots }, (_, i) => {
    const live         = isLive(i)
    const status       = live ? (slotStatuses.get(i) ?? 'idle') : null
    const currentUrl   = live ? (navStates.get(i)?.url ?? '') : ''
    const rawProxy     = proxyValues[i] ?? ''
    const parsedProxy  = rawProxy ? parseProxyLine(rawProxy) : null
    const verification = live ? proxyVerified.get(i) : undefined
    const displayUrl   = urlValues[i] || currentUrl
    const proxyStatusKey = verification ? (verification.dead ? 'unreachable' : 'verified') : (live ? 'checking' : 'none')
    const browserStatusKey = status ?? 'empty'
    const urlKey = displayUrl || 'none'
    return { i, live, status, currentUrl, rawProxy, parsedProxy, verification, displayUrl, proxyStatusKey, browserStatusKey, urlKey }
  })

  // Collect unique values for filter dropdowns
  const uniqueProxyStatuses = ['all', ...new Set(allRows.map(r => r.proxyStatusKey))]
  const uniqueBrowserStatuses = ['all', ...new Set(allRows.map(r => r.browserStatusKey))]
  const uniqueUrls = ['all', ...new Set(allRows.map(r => r.urlKey).filter(u => u && u !== 'none'))]

  // Apply filters
  let tableRows = allRows.filter(r => {
    if (filterProxyStatus !== 'all' && r.proxyStatusKey !== filterProxyStatus) return false
    if (filterBrowserStatus !== 'all' && r.browserStatusKey !== filterBrowserStatus) return false
    if (filterUrl !== 'all' && r.urlKey !== filterUrl) return false
    return true
  })

  // Apply sort
  tableRows = [...tableRows].sort((a, b) => {
    let cmp = 0
    if (sortCol === '#')             cmp = a.i - b.i
    else if (sortCol === 'proxyStatus')   cmp = a.proxyStatusKey.localeCompare(b.proxyStatusKey)
    else if (sortCol === 'browserStatus') cmp = a.browserStatusKey.localeCompare(b.browserStatusKey)
    else if (sortCol === 'url')      cmp = a.urlKey.localeCompare(b.urlKey)
    return sortDir === 'asc' ? cmp : -cmp
  })

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#0c0c1e', borderBottom: '1px solid #2a2a4a' }}
      onClick={() => { setShowProxyImport(false); setShowUrlImport(false) }}>

      {/* ── Header toolbar ─────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', flexShrink: 0, borderBottom: '1px solid #1a1a30', position: 'relative' }}
        onClick={e => e.stopPropagation()}>

        {/* Import buttons */}
        <div style={{ position: 'relative' }}>
          <button onClick={openProxyImport} style={{ ...toolBtnStyle, display:'flex', alignItems:'center', gap:4 }}>
            Proxies <ChevronDown size={12} />
          </button>
          {showProxyImport && (
            <ImportPopover
              title="Import Proxies"
              value={importProxyText}
              onChange={setImportProxyText}
              onClose={() => setShowProxyImport(false)}
              onApply={applyProxyImport}
              placeholder={'user:pass@host:port\nhost:port:user:pass\nhost:port'}
            />
          )}
        </div>

        <div style={{ position: 'relative' }}>
          <button onClick={openUrlImport} style={{ ...toolBtnStyle, display:'flex', alignItems:'center', gap:4 }}>
            URLs <ChevronDown size={12} />
          </button>
          {showUrlImport && (
            <ImportPopover
              title="Import URLs"
              value={importUrlText}
              onChange={setImportUrlText}
              onClose={() => setShowUrlImport(false)}
              onApply={applyUrlImport}
              placeholder={'https://example.com\nhttps://other.com'}
            />
          )}
        </div>

        <div style={{ width: 1, height: 20, background: '#2a2a4a' }} />

        <label style={labelStyle}>IP Echo</label>
        <input value={ipEchoUrl} onChange={e => handleIpEchoChange(e.target.value)}
          title="URL fetched through each cell's proxy to verify the exit IP. Must return JSON with an 'ip' field."
          style={{ ...inputStyle, width: 190 }} />

        <div style={{ flex: 1 }} />
        <button onClick={handleApplyAll} style={{ ...applyBtnStyle, padding: '6px 24px', fontSize: 14 }}>
          Apply All to Grid
        </button>
      </div>

      {/* ── Filter row ─────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 12px', flexShrink: 0, borderBottom: '1px solid #1a1a30', background: '#0a0a18' }}>
        <span style={{ color: '#4a4a6a', fontSize: 11 }}>Filter:</span>
        <FilterSelect label="Proxy Status" value={filterProxyStatus} options={uniqueProxyStatuses} onChange={setFilterProxyStatus} />
        <FilterSelect label="Browser" value={filterBrowserStatus} options={uniqueBrowserStatuses} onChange={setFilterBrowserStatus} />
        <FilterSelect label="URL" value={filterUrl} options={uniqueUrls.map(u => u.length > 40 ? u.slice(0,38)+'…' : u)} rawOptions={uniqueUrls} onChange={setFilterUrl} />
        {(filterProxyStatus !== 'all' || filterBrowserStatus !== 'all' || filterUrl !== 'all') && (
          <button onClick={() => { setFilterProxyStatus('all'); setFilterBrowserStatus('all'); setFilterUrl('all') }}
            style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: 11, cursor: 'pointer', textDecoration: 'underline' }}>
            clear filters
          </button>
        )}
        <span style={{ color: '#3a3a5a', fontSize: 11, marginLeft: 'auto' }}>
          {tableRows.length} / {totalSlots} rows
        </span>
      </div>

      {/* ── Table ──────────────────────────────────────────────── */}
      <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ color: '#5a5a8a', borderBottom: '1px solid #1e1e30', background: '#0c0c1e', position: 'sticky', top: 0, zIndex: 5 }}>
              <SortTh col="#" current={sortCol} dir={sortDir} onSort={toggleSort}>#</SortTh>
              <th style={thStyle}>Proxy</th>
              <th style={thStyle}>IP / Geo</th>
              <SortTh col="proxyStatus" current={sortCol} dir={sortDir} onSort={toggleSort}>Proxy Status</SortTh>
              <SortTh col="url" current={sortCol} dir={sortDir} onSort={toggleSort}>URL</SortTh>
              <SortTh col="browserStatus" current={sortCol} dir={sortDir} onSort={toggleSort}>Browser</SortTh>
              <th style={{ ...thStyle, minWidth: 140 }}>Quick Actions</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map(({ i, live, status, currentUrl, rawProxy, parsedProxy, verification, displayUrl }) => {
              const proxyValid = parsedProxy?.valid ?? false
              const proxyDisplay = parsedProxy
                ? (proxyValid ? `${parsedProxy.host}:${parsedProxy.port}` : parsedProxy.raw)
                : ''
              const proxyTitle = parsedProxy && !proxyValid
                ? `Invalid proxy — expected:\n  user:pass@host:port\n  host:port:user:pass`
                : parsedProxy?.username ? `${parsedProxy.host}:${parsedProxy.port} (authenticated)` : undefined

              const v = verification
              const geoDisplay = v && !v.dead ? [v.ip, v.geo].filter(Boolean).join('  ') : '—'
              const proxyStatusLabel = v
                ? (v.dead ? 'Unreachable' : 'Verified')
                : (live ? 'Checking…' : '—')
              const proxyStatusColor = v
                ? (v.dead ? '#ef4444' : '#22c55e')
                : (live ? '#f59e0b' : '#3a3a5a')
              const failTooltip = v?.dead
                ? 'Proxy verification failed.\nThe exit IP echo request could not be completed — the proxy may be unreachable, require different credentials, or block the verification endpoint.'
                : undefined

              const isHovered = hoveredSlot === i
              const dot = status ? STATUS_DOT[status] : null

              return (
                <tr
                  key={i}
                  onMouseEnter={() => onHoverSlot(i)}
                  onMouseLeave={() => onHoverSlot(null)}
                  style={{
                    borderBottom: '1px solid #14142a',
                    background: isHovered ? 'rgba(0, 229, 255, 0.10)' : undefined,
                    outline: isHovered ? '1px solid rgba(0, 229, 255, 0.25)' : undefined,
                    outlineOffset: '-1px',
                    transition: 'background 0.1s',
                  }}
                >
                  {/* # */}
                  <td style={{ ...tdStyle, color: '#5a5a8a', width: 28 }}>{i}</td>

                  {/* Proxy (editable) */}
                  <td style={{ ...tdStyle, minWidth: 160 }} title={proxyTitle}>
                    <input
                      value={rawProxy}
                      onChange={e => setProxyValues(prev => { const n=[...prev]; n[i]=e.target.value; return n })}
                      onKeyDown={e => e.key === 'Enter' && commitProxy(i, rawProxy)}
                      onBlur={() => { /* just store, don't auto-relaunch on blur */ }}
                      placeholder="host:port or user:pass@host:port"
                      title={proxyTitle ?? 'Enter proxy — press Enter to relaunch cell with this proxy'}
                      style={{
                        ...cellInputStyle,
                        color: parsedProxy ? (proxyValid ? '#c8c8e8' : '#ef4444') : '#6b7280',
                        width: '100%', minWidth: 150,
                      }}
                    />
                  </td>

                  {/* IP / Geo */}
                  <td style={{ ...tdStyle, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#a0c0e8' }}
                    title={v && !v.dead ? `IP: ${v.ip}\nLocation: ${v.geo}` : failTooltip}>
                    {geoDisplay}
                  </td>

                  {/* Proxy Status */}
                  <td style={tdStyle} title={failTooltip}>
                    <span style={{ color: proxyStatusColor, fontWeight: v?.dead ? 700 : 400, cursor: failTooltip ? 'help' : 'default' }}>
                      {proxyStatusLabel !== '—' ? `● ${proxyStatusLabel}` : '—'}
                    </span>
                  </td>

                  {/* URL (editable) */}
                  <td style={{ ...tdStyle, minWidth: 180 }}>
                    <input
                      value={displayUrl}
                      onChange={e => setUrlValues(prev => { const n=[...prev]; n[i]=e.target.value; return n })}
                      onKeyDown={e => e.key === 'Enter' && commitUrl(i, displayUrl)}
                      placeholder="https://..."
                      title={live ? 'Press Enter to navigate this cell to the URL' : 'Press Enter to store URL (use Apply to launch)'}
                      style={{
                        ...cellInputStyle,
                        color: live ? '#a0c0ff' : '#6b7280',
                        width: '100%', minWidth: 170,
                      }}
                    />
                  </td>

                  {/* Browser Status */}
                  <td style={{ ...tdStyle, width: 70 }}>
                    {dot ? (
                      <span style={{ color: dot.color }}>● {dot.label}</span>
                    ) : (
                      <span style={{ color: '#3a3a5a' }}>empty</span>
                    )}
                  </td>

                  {/* Quick Actions */}
                  <td style={{ ...tdStyle, padding: '2px 6px', whiteSpace: 'nowrap' }}>
                    {live ? (
                      <div style={{ display: 'flex', gap: 3 }}>
                        <ActionBtn onClick={() => window.panoptly.cell.navigateBack(i)} title="Back"><ChevronLeft size={12} /></ActionBtn>
                        <ActionBtn onClick={() => window.panoptly.cell.navigateForward(i)} title="Forward"><ChevronRight size={12} /></ActionBtn>
                        <ActionBtn onClick={() => window.panoptly.cell.reload(i, 'normal')} title="Reload"><RotateCcw size={11} /></ActionBtn>
                        <ActionBtn onClick={() => onCloseCell(i)} title="Close cell" danger><X size={11} /></ActionBtn>
                      </div>
                    ) : (
                      <ActionBtn
                        onClick={() => window.panoptly.cell.launch(i, rawProxy, displayUrl || 'about:blank')}
                        title="Launch this cell"
                      ><Plus size={11} style={{ marginRight:2 }} />Launch</ActionBtn>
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

// ── Small action button ────────────────────────────────────────────────────

function SortTh({ col, current, dir, onSort, children }: {
  col: string; current: string; dir: string; onSort: (c: string) => void; children: React.ReactNode
}): JSX.Element {
  const active = col === current
  return (
    <th
      style={{ ...thStyle, cursor: 'pointer', userSelect: 'none', color: active ? '#a0a0e8' : '#5a5a8a', whiteSpace: 'nowrap' }}
      onClick={() => onSort(col)}
    >
      {children}
      <span style={{ fontSize: 9, marginLeft: 3 }}>{active ? (dir === 'asc' ? '▲' : '▼') : '⇅'}</span>
    </th>
  )
}

function FilterSelect({ label, value, options, rawOptions, onChange }: {
  label: string; value: string; options: string[]; rawOptions?: string[]; onChange: (v: string) => void
}): JSX.Element {
  const raw = rawOptions ?? options
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      title={`Filter by ${label}`}
      style={{ background: '#1e1e3a', border: '1px solid #2a2a4a', borderRadius: 3, color: value !== 'all' ? '#00e5ff' : '#6b7280', fontSize: 11, padding: '2px 4px', cursor: 'pointer', outline: 'none' }}
    >
      {options.map((opt, i) => (
        <option key={raw[i] ?? opt} value={raw[i] ?? opt}>{opt === 'all' ? `All ${label}s` : opt}</option>
      ))}
    </select>
  )
}

function ActionBtn({ children, onClick, title, danger }: {
  children: React.ReactNode; onClick: () => void; title?: string; danger?: boolean
}): JSX.Element {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick} title={title}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        background: hov ? (danger ? '#3a1a1a' : '#2a2a4a') : 'none',
        border: `1px solid ${danger ? '#3a1a1a' : '#2a2a4a'}`, borderRadius: 3,
        color: hov ? (danger ? '#ef4444' : '#c8c8e8') : (danger ? '#7f3a3a' : '#6b7280'),
        fontSize: 11, padding: '1px 5px', cursor: 'pointer', lineHeight: 1.4,
      }}
    >{children}</button>
  )
}

// ── Styles ─────────────────────────────────────────────────────────────────

const labelStyle: React.CSSProperties = { color: '#6b7280', fontSize: 12, whiteSpace: 'nowrap' }
const inputStyle: React.CSSProperties = {
  background: '#1e1e3a', border: '1px solid #2a2a4a', borderRadius: 4,
  color: '#c8c8e8', fontSize: 12, padding: '3px 6px', outline: 'none',
}
const cellInputStyle: React.CSSProperties = {
  background: 'transparent', border: '1px solid transparent', borderRadius: 3,
  fontSize: 11, fontFamily: 'monospace', padding: '1px 4px', outline: 'none',
  boxSizing: 'border-box',
}
const toolBtnStyle: React.CSSProperties = {
  padding: '4px 10px', background: '#1e1e3a', border: '1px solid #3a3a5a',
  borderRadius: 4, color: '#c8c8e8', fontSize: 12, cursor: 'pointer',
}
const applyBtnStyle: React.CSSProperties = {
  padding: '5px 16px', background: '#4f46e5', border: 'none', borderRadius: 4,
  color: '#fff', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap',
}
const cancelBtnStyle: React.CSSProperties = {
  padding: '4px 12px', background: 'none', border: '1px solid #3a3a5a',
  borderRadius: 4, color: '#8888b8', fontSize: 12, cursor: 'pointer',
}
const thStyle: React.CSSProperties = {
  padding: '4px 8px', fontWeight: 600, fontSize: 11, textAlign: 'left',
}
const tdStyle: React.CSSProperties = { padding: '2px 8px', color: '#a0a0c0' }
