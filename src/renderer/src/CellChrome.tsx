import React, { useState, useEffect, useCallback } from 'react'
import {
  ChevronLeft, ChevronRight, RotateCcw, X,
  Wifi, ShieldOff, Volume2, VolumeX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useCellOverlay } from './hooks/useCellOverlay'
import { getProxyErrorLabel, getProxyErrorMessage } from './lib/proxyErrorMessages'
import { CELL_CHROME_HEIGHT } from '../../shared/constants'
import type { CellNavStatePayload, CellProxyVerifiedPayload, ReloadMode } from '../../shared/types'

interface Props {
  slotIndex: number
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  muted?: boolean
  hasProxy?: boolean
}

export default function CellChrome({ slotIndex, navState, proxyVerified, muted = false, hasProxy = false }: Props): JSX.Element {
  const [urlInput, setUrlInput] = useState(navState?.url ?? '')
  const [focused, setFocused] = useState(false)
  const [reloadOpen, setReloadOpen] = useState(false)
  const overlayDropdown = useCellOverlay()

  const handleReloadOpenChange = useCallback((open: boolean) => {
    setReloadOpen(open)
    overlayDropdown(open)
  }, [overlayDropdown])

  useEffect(() => {
    if (!focused && navState?.url !== undefined) setUrlInput(navState.url)
  }, [navState?.url, focused])

  const commitUrl = (): void => {
    const raw = urlInput.trim(); if (!raw) return
    const url = raw.startsWith('http') ? raw : `https://${raw}`
    window.panoptly.cell.loadUrl(slotIndex, url); setFocused(false)
  }

  const reload = (mode: ReloadMode): void => {
    void window.panoptly.cell.reload(slotIndex, mode)
  }

  const isDead = proxyVerified?.dead === true
  const ipLabel = proxyVerified && !isDead
    ? [proxyVerified.ip, proxyVerified.geo].filter(Boolean).join(' · ')
    : proxyVerified ? getProxyErrorLabel(proxyVerified)
    : '…'

  const proxyTitle = proxyVerified
    ? isDead
      ? getProxyErrorMessage(proxyVerified)
      : `${proxyVerified.ip} · ${proxyVerified.geo} — click to copy`
    : 'Verifying proxy…'

  return (
    <div
      style={{ height: CELL_CHROME_HEIGHT }}
      className={cn(
        'flex items-center gap-1 px-1.5 shrink-0 border-b',
        isDead ? 'bg-destructive/8 border-destructive/20' : muted ? 'bg-amber-500/5 border-border/60' : 'bg-card/80 border-border/60',
      )}
    >
      {/* Back */}
      <Button
        variant="ghost" size="iconXs"
        title="Back"
        disabled={!navState?.canGoBack}
        onClick={() => window.panoptly.cell.navigateBack(slotIndex)}
      >
        <ChevronLeft className="h-3 w-3" />
      </Button>

      {/* Forward */}
      <Button
        variant="ghost" size="iconXs"
        title="Forward"
        disabled={!navState?.canGoForward}
        onClick={() => window.panoptly.cell.navigateForward(slotIndex)}
      >
        <ChevronRight className="h-3 w-3" />
      </Button>

      {/* Reload / Stop / Relaunch — left click = default action, right click = all options */}
      <DropdownMenu open={reloadOpen} onOpenChange={handleReloadOpenChange}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost" size="iconXs"
            title={navState?.isLoading ? 'Stop (right-click for more)' : 'Reload (right-click for more)'}
            onPointerDown={(e) => { if (e.button === 0) e.preventDefault() }}
            onClick={() => reload('normal')}
            onContextMenu={(e) => { e.preventDefault(); handleReloadOpenChange(true) }}
          >
            {navState?.isLoading ? <X className="h-3 w-3" /> : <RotateCcw className="h-3 w-3" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuItem onClick={() => reload('normal')}>Reload</DropdownMenuItem>
          <DropdownMenuItem onClick={() => reload('hard')}>Hard reload (ignore cache)</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => reload('hard-clear-cookies')}>Hard reload + clear cookies</DropdownMenuItem>
          <DropdownMenuItem onClick={() => reload('clear-all')}>Clear all &amp; reload</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => window.panoptly.cell.launch(slotIndex, '', navState?.url ?? '', false)}>
            Relaunch — fresh session
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => window.panoptly.cell.launch(slotIndex, '', navState?.url ?? '', true)}>
            Relaunch — reuse session
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* URL bar */}
      <Input
        value={urlInput}
        onChange={e => setUrlInput(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); if (navState?.url) setUrlInput(navState.url) }}
        onKeyDown={e => { if (e.key === 'Enter') commitUrl() }}
        className="h-6 flex-1 min-w-0 text-[11px] px-2.5 bg-input/70 border-border/60 rounded-sm focus-visible:ring-0 focus-visible:border-primary/70"
        placeholder="URL"
      />

      {/* IP / geo badge — click to copy IP; shows "—" when no proxy configured */}
      {!hasProxy ? (
        <span className='text-[11px] text-muted-foreground/40 px-1 shrink-0 select-none'>—</span>
      ) : (
        <button
          title={proxyTitle}
          onClick={() => {
            if (!proxyVerified || isDead) return
            navigator.clipboard.writeText(proxyVerified.ip).catch(() => {})
          }}
          className={cn(
            'flex items-center gap-1 shrink-0 rounded-sm px-1 transition-colors',
            isDead
              ? 'text-destructive cursor-default'
              : proxyVerified
                ? 'text-[hsl(var(--success))] text-[11px] max-w-[96px] truncate cursor-pointer hover:bg-[hsl(var(--success))]/10'
                : 'text-muted-foreground text-[11px] cursor-default',
          )}
        >
          {isDead
            ? <ShieldOff className="h-3 w-3 shrink-0" />
            : proxyVerified
              ? <Wifi className="h-2.5 w-2.5 shrink-0" />
              : null}
          {!isDead && ipLabel}
        </button>
      )}

      {/* Mute / unmute */}
      <Button
        variant="ghost" size="iconXs"
        title={muted ? 'Unmute this cell' : 'Mute this cell'}
        aria-label={muted ? 'Unmute this cell' : 'Mute this cell'}
        className={muted ? 'text-amber-400 hover:text-amber-300' : ''}
        onClick={() => window.panoptly.cell.setMuted(slotIndex, !muted)}
      >
        {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
      </Button>

      {/* Close */}
      <Button
        variant="ghost" size="iconXs"
        title="Close cell"
        aria-label="Close cell"
        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
        onClick={() => window.panoptly.cell.close(slotIndex)}
      >
        <X className="h-3 w-3" />
      </Button>
    </div>
  )
}
