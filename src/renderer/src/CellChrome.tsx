import React, { useState, useEffect, useRef } from 'react'
import {
  ChevronLeft, ChevronRight, RotateCcw, X, ChevronDown,
  RefreshCw, CheckCircle, Wifi, WifiOff,
} from 'lucide-react'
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
  const [reloadDropdown, setReloadDropdown] = useState(false)
  const [relaunchDropdown, setRelaunchDropdown] = useState(false)
  const reloadRef = useRef<HTMLDivElement>(null)
  const relaunchRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!focused && navState?.url !== undefined) setUrlInput(navState.url)
  }, [navState?.url, focused])

  useEffect(() => {
    if (!reloadDropdown && !relaunchDropdown) return
    const h = (e: MouseEvent): void => {
      if (reloadDropdown && reloadRef.current && !reloadRef.current.contains(e.target as Node)) setReloadDropdown(false)
      if (relaunchDropdown && relaunchRef.current && !relaunchRef.current.contains(e.target as Node)) setRelaunchDropdown(false)
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [reloadDropdown, relaunchDropdown])

  const reload = (mode: ReloadMode = 'normal'): void => {
    window.panoptly.cell.reload(slotIndex, mode); setReloadDropdown(false)
  }

  const commitUrl = (): void => {
    const raw = urlInput.trim(); if (!raw) return
    const url = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`
    window.panoptly.cell.loadUrl(slotIndex, url); setFocused(false)
  }

  const isDead = proxyVerified?.dead === true
  const ipLabel = proxyVerified
    ? (isDead ? 'Unreachable' : [proxyVerified.ip, proxyVerified.geo].filter(Boolean).join(' · '))
    : '…'
  const ipColor = proxyVerified ? (isDead ? '#ef4444' : '#22c55e') : '#4a4a6a'

  return (
    <div style={{
      height: CELL_CHROME_HEIGHT,
      display: 'flex', alignItems: 'center', gap: 2, padding: '0 3px',
      background: isDead ? '#1a0a0a' : '#10101e',
      borderBottom: `1px solid ${isDead ? '#4a1a1a' : '#1e1e30'}`,
      flexShrink: 0, overflow: 'hidden',
    }}>
      <NavBtn onClick={() => window.panoptly.cell.navigateBack(slotIndex)} disabled={!navState?.canGoBack} title="Back">
        <ChevronLeft size={13} />
      </NavBtn>
      <NavBtn onClick={() => window.panoptly.cell.navigateForward(slotIndex)} disabled={!navState?.canGoForward} title="Forward">
        <ChevronRight size={13} />
      </NavBtn>

      {/* Reload split button */}
      <div style={{ position: 'relative', display: 'flex' }} ref={reloadRef}>
        <NavBtn onClick={() => reload('normal')} title="Reload" style={{ borderRadius: '3px 0 0 3px', borderRight: '1px solid #2a2a4a' }}>
          {navState?.isLoading ? <X size={12} /> : <RotateCcw size={12} />}
        </NavBtn>
        <NavBtn onClick={() => setReloadDropdown(o => !o)} title="Reload options" style={{ borderRadius: '0 3px 3px 0', padding: '0 3px' }}>
          <ChevronDown size={9} />
        </NavBtn>
        {reloadDropdown && (
          <Dropdown>
            {RELOAD_MODES.map(({ mode, label }) => (
              <DropdownItem key={mode} onClick={() => reload(mode)}>{label}</DropdownItem>
            ))}
          </Dropdown>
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

      {/* IP badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}
        title={proxyVerified ? `IP: ${proxyVerified.ip}\nLocation: ${proxyVerified.geo}` : 'Verifying…'}>
        {proxyVerified
          ? isDead
            ? <WifiOff size={11} color="#ef4444" />
            : <Wifi size={11} color="#22c55e" />
          : null}
        <span style={{ color: ipColor, fontSize: 10, maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: isDead ? 700 : 400 }}>
          {ipLabel}
        </span>
      </div>

      {/* Re-verify */}
      <NavBtn onClick={() => window.panoptly.cell.verify(slotIndex)} title="Re-verify proxy">
        <CheckCircle size={11} />
      </NavBtn>

      {/* Relaunch split button */}
      <div style={{ position: 'relative', display: 'flex' }} ref={relaunchRef}>
        <NavBtn onClick={() => setRelaunchDropdown(o => !o)} title="Relaunch options">
          <RefreshCw size={11} />
        </NavBtn>
        {relaunchDropdown && (
          <Dropdown style={{ right: 0, left: 'auto' }}>
            <DropdownItem onClick={() => { setRelaunchDropdown(false); window.panoptly.cell.launch(slotIndex, '', navState?.url ?? '', false) }}>
              Fresh session (clean)
            </DropdownItem>
            <DropdownItem onClick={() => { setRelaunchDropdown(false); window.panoptly.cell.launch(slotIndex, '', navState?.url ?? '', true) }}>
              Reuse session (keep cookies)
            </DropdownItem>
          </Dropdown>
        )}
      </div>

      {/* Close */}
      <NavBtn onClick={() => window.panoptly.cell.close(slotIndex)} title="Close cell" style={{ color: '#6b3a3a' }}>
        <X size={12} />
      </NavBtn>
    </div>
  )
}

function NavBtn({ children, onClick, disabled, title, style }: {
  children: React.ReactNode; onClick: () => void; disabled?: boolean; title?: string; style?: React.CSSProperties
}): JSX.Element {
  return (
    <button onClick={onClick} disabled={disabled} title={title} style={{
      height: 22, minWidth: 22, padding: '0 4px', background: 'none',
      border: '1px solid transparent', borderRadius: 3,
      color: disabled ? '#3a3a5a' : '#8888b8',
      cursor: disabled ? 'default' : 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1,
      ...style,
    }}>{children}</button>
  )
}

function Dropdown({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }): JSX.Element {
  return (
    <div style={{
      position: 'absolute', top: '100%', left: 0, zIndex: 100,
      background: '#1a1a2e', border: '1px solid #2a2a4a', borderRadius: 4,
      minWidth: 200, boxShadow: '0 4px 12px rgba(0,0,0,0.5)', overflow: 'hidden',
      ...style,
    }}>{children}</div>
  )
}

function DropdownItem({ children, onClick }: { children: React.ReactNode; onClick: () => void }): JSX.Element {
  return (
    <button onClick={onClick} style={{
      display: 'block', width: '100%', padding: '6px 10px', background: 'none',
      border: 'none', color: '#c8c8e8', fontSize: 12, textAlign: 'left', cursor: 'pointer', whiteSpace: 'nowrap',
    }}
      onMouseEnter={e => (e.currentTarget.style.background = '#2a2a4a')}
      onMouseLeave={e => (e.currentTarget.style.background = 'none')}
    >{children}</button>
  )
}
