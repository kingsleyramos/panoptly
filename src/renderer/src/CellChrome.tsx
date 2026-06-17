import React, { useState, useEffect, useRef } from 'react'
import {
  ChevronLeft, ChevronRight, RotateCcw, X, ChevronDown,
  RefreshCw, CheckCircle2, Wifi, ShieldOff, Volume2, VolumeX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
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
}

export default function CellChrome({ slotIndex, navState, proxyVerified, muted = false }: Props): JSX.Element {
  const [urlInput, setUrlInput] = useState(navState?.url ?? '')
  const [focused, setFocused] = useState(false)
  const overlayDropdown = useCellOverlay()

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
  // Dead: show short error label instead of "Unreachable" — more specific
  const ipLabel = proxyVerified && !isDead
    ? [proxyVerified.ip, proxyVerified.geo].filter(Boolean).join(' · ')
    : proxyVerified ? getProxyErrorLabel(proxyVerified)  // e.g. "Auth failed", "Timed out"
    : '…'

  // side="top" on all TooltipContent so they appear above the cell chrome,
  // not into the WebContentsView viewport area below which is a native overlay.
  return (
    <TooltipProvider delayDuration={900}>
      <div
        style={{ height: CELL_CHROME_HEIGHT }}
        className={cn(
          'flex items-center gap-1 px-1.5 shrink-0 border-b',
          isDead ? 'bg-destructive/8 border-destructive/20' : muted ? 'bg-amber-500/5 border-border/60' : 'bg-card/80 border-border/60',
        )}
      >
        {/* Back */}
        <Tip content="Back">
          <Button variant="ghost" size="iconXs" disabled={!navState?.canGoBack}
            onClick={() => window.panoptly.cell.navigateBack(slotIndex)}>
            <ChevronLeft className="h-3 w-3" />
          </Button>
        </Tip>

        {/* Forward */}
        <Tip content="Forward">
          <Button variant="ghost" size="iconXs" disabled={!navState?.canGoForward}
            onClick={() => window.panoptly.cell.navigateForward(slotIndex)}>
            <ChevronRight className="h-3 w-3" />
          </Button>
        </Tip>

        {/* Reload dropdown */}
        <DropdownMenu onOpenChange={overlayDropdown}>
          <Tip content="Reload">
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="iconXs">
                {navState?.isLoading ? <X className="h-3 w-3" /> : <RotateCcw className="h-3 w-3" />}
              </Button>
            </DropdownMenuTrigger>
          </Tip>
          <DropdownMenuContent align="start" className="w-52 text-xs">
            <DropdownMenuItem onClick={() => reload('normal')}>Reload</DropdownMenuItem>
            <DropdownMenuItem onClick={() => reload('hard')}>Hard reload (ignore cache)</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => reload('hard-clear-cookies')}>Hard reload + clear cookies</DropdownMenuItem>
            <DropdownMenuItem onClick={() => reload('clear-all')}>Clear all &amp; reload</DropdownMenuItem>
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

        {/* IP / geo badge — click to copy IP to clipboard */}
        <Tip content={
          proxyVerified
            ? isDead
              ? getProxyErrorMessage(proxyVerified)   // actionable multi-line message
              : `${proxyVerified.ip} · ${proxyVerified.geo}\nClick to copy IP`
            : 'Verifying proxy…'
        }>
          <button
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
        </Tip>

        {/* Mute / unmute this cell */}
        <Tip content={muted ? 'Unmute this cell' : 'Mute this cell'}>
          <Button
            variant="ghost" size="iconXs"
            aria-label={muted ? 'Unmute this cell' : 'Mute this cell'}
            className={muted ? 'text-amber-400 hover:text-amber-300' : ''}
            onClick={() => window.panoptly.cell.setMuted(slotIndex, !muted)}
          >
            {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
          </Button>
        </Tip>

        {/* Re-verify */}
        <Tip content="Re-verify proxy">
          <Button variant="ghost" size="iconXs" onClick={() => window.panoptly.cell.verify(slotIndex)}>
            <CheckCircle2 className="h-3 w-3" />
          </Button>
        </Tip>

        {/* Relaunch dropdown */}
        <DropdownMenu onOpenChange={overlayDropdown}>
          <Tip content="Relaunch options">
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="iconXs">
                <RefreshCw className="h-2.5 w-2.5" />
              </Button>
            </DropdownMenuTrigger>
          </Tip>
          <DropdownMenuContent align="end" className="w-52 text-xs">
            <DropdownMenuItem onClick={() => window.panoptly.cell.launch(slotIndex, '', navState?.url ?? '', false)}>
              Fresh session (clean)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.panoptly.cell.launch(slotIndex, '', navState?.url ?? '', true)}>
              Reuse session (keep cookies)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Close */}
        <Tip content="Close cell">
          <Button variant="ghost" size="iconXs" aria-label="Close cell"
            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            onClick={() => window.panoptly.cell.close(slotIndex)}>
            <X className="h-3 w-3" />
          </Button>
        </Tip>
      </div>
    </TooltipProvider>
  )
}

function Tip({ content, children }: { content: React.ReactNode; children: React.ReactElement }): JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top" className="text-xs max-w-64">{content}</TooltipContent>
    </Tooltip>
  )
}
