import React, { useState, useEffect, useRef } from 'react'
import { CELL_CHROME_HEIGHT } from '../../shared/constants'
import type { CellNavStatePayload, CellProxyVerifiedPayload, ReloadMode } from '../../shared/types'

interface Props {
  slotIndex: number
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
}

const RELOAD_MODES: { mode: ReloadMode; label: string }[] = [
  { mode: 'normal',             label: 'Reload' },
  { mode: 'hard',               label: 'Hard reload (ignore cache)' },
  { mode: 'hard-clear-cookies', label: 'Hard reload + clear cookies' },
  { mode: 'clear-all',          label: 'Clear all & reload' },
]

export default function CellChrome({ slotIndex, navState, proxyVerified }: Props): JSX.Element {
  const [urlInput, setUrlInput] = useState(navState?.url ?? '')
  const [focused, setFocused] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!focused && navState?.url !== undefined) setUrlInput(navState.url)
  }, [navState?.url, focused])

  useEffect(() => {
    if (!dropdownOpen) return
    const handler = (e: MouseEvent): void => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node))
        setDropdownOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [dropdownOpen])

  const reload = (mode: ReloadMode = 'normal'): void => {
    window.panoptly.cell.reload(slotIndex, mode)
    setDropdownOpen(false)
  }

  const commitUrl = (): void => {
    const raw = urlInput.trim()
    if (!raw) return
    const url = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`
    window.panoptly.cell.loadUrl(slotIndex, url)
    setFocused(false)
  }

  // Dead proxy badge — shown prominently so it can never be mistaken for passing (§4)
  const isDead = proxyVerified?.dead === true
  const ipLabel = proxyVerified
    ? isDead
      ? 'DEAD'
      : [proxyVerified.ip, proxyVerified.geo].filter(Boolean).join(' · ')
    : '…'
  const ipColor = proxyVerified
    ? isDead ? '#ef4444' : '#22c55e'
    : '#4a4a6a'

  return (
    <div style={{
      height: CELL_CHROME_HEIGHT,
      display: 'flex', alignItems: 'center', gap: 2, padding: '0 4px',
      background: isDead ? '#1a0a0a' : '#10101e',
      borderBottom: `1px solid ${isDead ? '#4a1a1a' : '#1e1e30'}`,
      flexShrink: 0, overflow: 'hidden',
    }}>
      <NavBtn onClick={() => window.panoptly.cell.navigateBack(slotIndex)}
        disabled={!navState?.canGoBack} title="Back">←</NavBtn>

      <NavBtn onClick={() => window.panoptly.cell.navigateForward(slotIndex)}
        disabled={!navState?.canGoForward} title="Forward">→</NavBtn>

      {/* Reload split button */}
      <div style={{ position: 'relative', display: 'flex' }} ref={dropdownRef}>
        <NavBtn onClick={() => reload('normal')} title="Reload"
          style={{ borderRadius: '3px 0 0 3px', borderRight: '1px solid #2a2a4a' }}>
          {navState?.isLoading ? '✕' : '⟳'}
        </NavBtn>
        <NavBtn onClick={() => setDropdownOpen(o => !o)} title="Reload options"
          style={{ borderRadius: '0 3px 3px 0', padding: '0 3px', fontSize: 9 }}>▾</NavBtn>

        {dropdownOpen && (
          <div style={{
            position: 'absolute', top: '100%', left: 0, zIndex: 100,
            background: '#1a1a2e', border: '1px solid #2a2a4a', borderRadius: 4,
            minWidth: 220, boxShadow: '0 4px 12px rgba(0,0,0,0.5)', overflow: 'hidden',
          }}>
            {RELOAD_MODES.map(({ mode, label }) => (
              <button key={mode} onClick={() => reload(mode)} style={{
                display: 'block', width: '100%', padding: '6px 10px',
                background: 'none', border: 'none', color: '#c8c8e8',
                fontSize: 12, textAlign: 'left', cursor: 'pointer', whiteSpace: 'nowrap',
              }}
                onMouseEnter={e => (e.currentTarget.style.background = '#2a2a4a')}
                onMouseLeave={e => (e.currentTarget.style.background = 'none')}
              >{label}</button>
            ))}
          </div>
        )}
      </div>

      {/* URL bar */}
      <input
        value={urlInput}
        onChange={e => setUrlInput(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); if (navState?.url) setUrlInput(navState.url) }}
        onKeyDown={e => { if (e.key === 'Enter') commitUrl() }}
        style={{
          flex: 1, minWidth: 0, height: 22, padding: '0 6px',
          background: '#1e1e3a', border: '1px solid #2a2a4a', borderRadius: 3,
          color: '#d0d0f0', fontSize: 11, outline: 'none',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}
        placeholder="URL"
      />

      {/* IP / geo badge — or DEAD if proxy verification failed */}
      <span
        title={proxyVerified ? `IP: ${proxyVerified.ip}  Geo: ${proxyVerified.geo}` : 'Verifying...'}
        style={{
          color: ipColor, fontSize: 10, whiteSpace: 'nowrap',
          marginLeft: 2, fontWeight: isDead ? 700 : 400,
          flexShrink: 0, maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis',
        }}
      >
        {ipLabel}
      </span>

      {/* Re-verify button */}
      <NavBtn
        onClick={() => window.panoptly.cell.verify(slotIndex)}
        title="Re-verify proxy"
        style={{ fontSize: 10, padding: '0 3px' }}
      >✓</NavBtn>
    </div>
  )
}

function NavBtn({ children, onClick, disabled, title, style }: {
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
  title?: string
  style?: React.CSSProperties
}): JSX.Element {
  return (
    <button onClick={onClick} disabled={disabled} title={title} style={{
      height: 22, minWidth: 22, padding: '0 4px', background: 'none',
      border: '1px solid transparent', borderRadius: 3,
      color: disabled ? '#3a3a5a' : '#8888b8',
      fontSize: 13, cursor: disabled ? 'default' : 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1,
      ...style,
    }}>{children}</button>
  )
}
