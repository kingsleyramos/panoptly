import React, { useEffect, useState, useCallback, useRef } from 'react'
import { Toaster } from 'sonner'
import { Zap, Smartphone, Save, FolderOpen, LayoutGrid, Grid2x2, HelpCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { computeLayout } from '../../shared/layout'
import { getDisplayStatus, STATUS_COLOR, STATUS_BG } from './lib/cellStatus'
import { CHROME_HEIGHT, CELL_CHROME_HEIGHT, CONFIG_PANEL_HEIGHT } from '../../shared/constants'
import { cn } from '@/lib/utils'
import CellChrome from './CellChrome'
import ConfigPanel from './ConfigPanel'
import ParkedTray from './ParkedTray'
import type { RowEntry } from './ConfigPanel'
import type {
  GridStatePayload, CellInfo, CellNavStatePayload,
  CellStatus, CellProxyVerifiedPayload, ParkedCellInfo, StatsPayload,
} from '../../shared/types'

const DEFAULT_COLS = 3
const DEFAULT_ROWS = 2
const DEFAULT_GAP  = 4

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
  // Open by default — the config panel is the primary workflow entry point
  const [panelOpen, setPanelOpen] = useState(true)
  const [stats, setStats] = useState<StatsPayload>({ cpuPercent: 0, ramMb: 0 })
  const [mobileEmulation, setMobileEmulation] = useState(false)
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null)
  const [panelHeightOverride, setPanelHeightOverride] = useState<number | null>(null)
  const dragRef = useRef<{ startY: number; startH: number } | null>(null)

  // ── IPC subscriptions ──────────────────────────────────────────────────

  useEffect(() => {
    window.panoptly.getGridState().then(d => {
      setGridState(d); setRowInput(String(d.rows)); setColInput(String(d.cols))
    })
    return window.panoptly.on.gridStateUpdate(d => {
      setGridState(d); setRowInput(String(d.rows)); setColInput(String(d.cols))
    })
  }, [])

  useEffect(() => window.panoptly.on.cellNavState(d => {
    setNavStates(prev => new Map(prev).set(d.slotIndex, d))
    if (!d.isLoading) {
      setSlotStatuses(prev => {
        const cur = prev.get(d.slotIndex)
        return cur === 'loading' ? new Map(prev).set(d.slotIndex, 'live') : prev
      })
    }
  }), [])

  useEffect(() => window.panoptly.on.cellStatusUpdate(d => {
    const idx = parseInt(d.cellId.replace('cell-', ''), 10)
    if (!isNaN(idx)) setSlotStatuses(prev => new Map(prev).set(idx, d.status))
  }), [])

  useEffect(() => window.panoptly.on.cellProxyVerified(d => {
    setProxyVerified(prev => new Map(prev).set(d.slotIndex, d))
  }), [])

  // Sync initial panel height to main process (panel starts open)
  useEffect(() => { window.panoptly.panel.setHeight(CONFIG_PANEL_HEIGHT) }, [])

  useEffect(() => window.panoptly.on.parkedTrayUpdate(d => setParkedCells(d.cells)), [])
  useEffect(() => window.panoptly.on.statsUpdate(d => setStats(d)), [])
  useEffect(() => window.panoptly.on.mobileEmulationState(d => setMobileEmulation(d.enabled)), [])

  // ── Derived state ──────────────────────────────────────────────────────

  const cellMap = new Map<number, CellInfo>(gridState.cells.map(c => [c.slotIndex, c]))
  const occupiedSlots = new Set(Array.from(cellMap.values()).filter(c => c.state === 'live').map(c => c.slotIndex))

  // Status summary counts — derived from live cell statuses
  const statusCounts = {
    live:    [...slotStatuses.values()].filter(s => s === 'live').length,
    loading: [...slotStatuses.values()].filter(s => s === 'loading').length,
    dead:    [...slotStatuses.values()].filter(s => s === 'dead' || s === 'error').length,
  }

  // ── Actions ────────────────────────────────────────────────────────────

  const applyGridSize = useCallback((): void => {
    const rows = Math.max(1, Math.min(parseInt(rowInput,  10) || DEFAULT_ROWS, 20))
    const cols = Math.max(1, Math.min(parseInt(colInput, 10) || DEFAULT_COLS, 30))
    window.panoptly.grid.setSize(rows, cols)
  }, [rowInput, colInput])

  const launchSlot = useCallback((slotIndex: number): void => {
    window.panoptly.cell.launch(slotIndex, proxyLine, launchUrl)
  }, [proxyLine, launchUrl])

  const quickLaunch = useCallback((): void => {
    const total = gridState.rows * gridState.cols
    for (let i = 0; i < total; i++) {
      if (proxyLine.trim()) {
        window.panoptly.cell.launch(i, proxyLine, launchUrl)
      } else {
        const state = cellMap.get(i)?.state
        if (!state || state === 'empty') window.panoptly.cell.launch(i, '', launchUrl)
        else window.panoptly.cell.loadUrl(i, launchUrl)
      }
    }
  }, [proxyLine, launchUrl, gridState.rows, gridState.cols, cellMap])

  const handleApply = useCallback((rows: RowEntry[]): void => {
    for (const row of rows) {
      if (row.proxy?.valid) {
        window.panoptly.cell.launch(row.slotIndex, row.proxy.raw, row.url || 'about:blank')
      } else if (row.url) {
        const state = cellMap.get(row.slotIndex)?.state
        if (!state || state === 'empty') window.panoptly.cell.launch(row.slotIndex, '', row.url)
        else window.panoptly.cell.loadUrl(row.slotIndex, row.url)
      }
    }
  }, [cellMap])

  const toggleMobile = useCallback((): void => {
    window.panoptly.settings.setMobileEmulation(!mobileEmulation)
  }, [mobileEmulation])

  const togglePanel = useCallback((): void => {
    const next = !panelOpen; setPanelOpen(next)
    window.panoptly.panel.setHeight(next ? (panelHeightOverride ?? CONFIG_PANEL_HEIGHT) : 0)
  }, [panelOpen, panelHeightOverride])

  const startDrag = useCallback((e: React.MouseEvent): void => {
    e.preventDefault()
    const currentH = panelHeightOverride ?? CONFIG_PANEL_HEIGHT
    dragRef.current = { startY: e.clientY, startH: currentH }
    const onMove = (ev: MouseEvent): void => {
      if (!dragRef.current) return
      const newH = Math.max(80, Math.min(dragRef.current.startH + (ev.clientY - dragRef.current.startY), height - CHROME_HEIGHT - 100))
      setPanelHeightOverride(newH)
      window.panoptly.panel.setHeight(newH)
    }
    const onUp = (): void => {
      dragRef.current = null
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }, [panelHeightOverride, height])

  // ── Layout ─────────────────────────────────────────────────────────────

  const currentPanelHeight = panelOpen ? (panelHeightOverride ?? CONFIG_PANEL_HEIGHT) : 0
  const cellAreaHeight = height - CHROME_HEIGHT - currentPanelHeight

  const slotRects = computeLayout(
    Array(gridState.cols).fill(1), Array(gridState.rows).fill(1),
    gridState.gap, width, cellAreaHeight,
  )

  return (
    <TooltipProvider delayDuration={500}>
      <div className="relative w-screen h-screen overflow-hidden bg-background">

        {/* ── Toolbar ─────────────────────────────────────────────── */}
        <div
          className="absolute top-0 left-0 right-0 z-10 flex items-center gap-1.5 px-3"
          style={{ backdropFilter: 'blur(16px) saturate(160%)', background: 'hsl(222 44% 6% / 0.85)', borderBottom: '1px solid hsl(222 38% 13%)' }}
          style={{ height: CHROME_HEIGHT }}
        >
          {/* Brand wordmark */}
          <span className="font-semibold text-[13px] tracking-tight mr-1">
            <span className="text-primary">Pan</span><span className="text-foreground">optly</span>
          </span>

          <Separator orientation="vertical" className="h-5" />

          {/* Grid size */}
          <Tip content="Number of rows">
            <span className="text-xs text-muted-foreground">Rows</span>
          </Tip>
          <Input value={rowInput} type="number" min={1} max={20}
            onChange={e => setRowInput(e.target.value)}
            onBlur={applyGridSize}
            onKeyDown={e => e.key === 'Enter' && applyGridSize()}
            className="h-6 w-12 text-xs text-center px-1" />

          <Tip content="Number of columns">
            <span className="text-xs text-muted-foreground">Cols</span>
          </Tip>
          <Input value={colInput} type="number" min={1} max={30}
            onChange={e => setColInput(e.target.value)}
            onBlur={applyGridSize}
            onKeyDown={e => e.key === 'Enter' && applyGridSize()}
            className="h-6 w-12 text-xs text-center px-1" />

          <Separator orientation="vertical" className="h-5" />

          {/* Proxy + URL + Quick Launch */}
          <Input placeholder="proxy  (user:pass@host:port)"
            value={proxyLine} onChange={e => setProxyLine(e.target.value)}
            className="h-6 flex-1 min-w-0 text-xs" />

          <Input placeholder="URL" value={launchUrl}
            onChange={e => setLaunchUrl(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && quickLaunch()}
            className="h-6 flex-[2] min-w-0 text-xs" />

          <Tip content={
            <span>
              <strong>Quick Launch</strong><br/>
              Proxy filled → launch/relaunch every slot with that proxy.<br/>
              No proxy → navigate live cells; launch empty cells directly.
            </span>
          }>
            <Button size="xs" onClick={quickLaunch} className="gap-1 shrink-0">
              <Zap className="h-3 w-3" /> Quick Launch
            </Button>
          </Tip>

          <div className="flex-1" />

          {/* Cell status summary — at-a-glance health across all slots */}
          {(statusCounts.live + statusCounts.loading + statusCounts.dead) > 0 && (
            <div className="flex items-center gap-2 text-[10px] tabular-nums whitespace-nowrap">
              {statusCounts.live > 0 && (
                <span className="text-[hsl(var(--success))]">● {statusCounts.live} live</span>
              )}
              {statusCounts.loading > 0 && (
                <span className="text-[hsl(var(--warning))]">● {statusCounts.loading} loading</span>
              )}
              {statusCounts.dead > 0 && (
                <span className="text-destructive">● {statusCounts.dead} dead</span>
              )}
            </div>
          )}

          <Separator orientation="vertical" className="h-4" />

          {/* Resource stats — less prominent, secondary info */}
          <span className="text-[10px] text-muted-foreground/40 whitespace-nowrap tabular-nums">
            {stats.cpuPercent.toFixed(1)}% · {stats.ramMb.toFixed(0)} MB
          </span>

          <Separator orientation="vertical" className="h-5" />

          {/* Mobile */}
          <Tip content={
            <span>
              <strong>Mobile Emulation</strong><br/>
              Switches to iPhone user-agent and 390×844 viewport.<br/>
              {mobileEmulation ? 'Currently ON — click to disable.' : 'Currently OFF — click to enable.'}
            </span>
          }>
            <Button size="xs" variant={mobileEmulation ? 'default' : 'outline'}
              className={cn('gap-1', mobileEmulation && 'bg-amber-500/15 text-amber-400 border-amber-500/40 hover:bg-amber-500/25')}
              onClick={toggleMobile}>
              <Smartphone className="h-3 w-3" /> Mobile
            </Button>
          </Tip>

          {/* Save / Load */}
          <Tip content="Save session to JSON file">
            <Button size="xs" variant="outline" className="gap-1" onClick={() => window.panoptly.session.save()}>
              <Save className="h-3 w-3" /> Save
            </Button>
          </Tip>
          <Tip content="Load a saved session — cells return as parked">
            <Button size="xs" variant="outline" className="gap-1" onClick={() => window.panoptly.session.load()}>
              <FolderOpen className="h-3 w-3" /> Load
            </Button>
          </Tip>

          {/* Config toggle */}
          <Tip content="Config panel — manage proxies and URLs">
            <Button size="xs"
              variant={panelOpen ? 'secondary' : 'default'}
              className="gap-1"
              onClick={togglePanel}>
              {panelOpen ? <Grid2x2 className="h-3 w-3" /> : <LayoutGrid className="h-3 w-3" />}
            </Button>
          </Tip>

          {/* Help */}
          <Tip content="User guide (also: Help menu or F1)">
            <Button size="iconXs" variant="ghost" onClick={() => window.panoptly.openHelp()}>
              <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </Tip>
        </div>

        {/* ── Config panel + drag handle ──────────────────────────── */}
        {panelOpen && (
          <>
            <div
              className="absolute left-0 right-0 z-[9]"
              style={{ top: CHROME_HEIGHT, height: currentPanelHeight }}
            >
              <ConfigPanel
                totalSlots={gridState.rows * gridState.cols}
                cells={gridState.cells}
                navStates={navStates}
                slotStatuses={slotStatuses}
                proxyVerified={proxyVerified}
                hoveredSlot={hoveredSlot}
                onHoverSlot={setHoveredSlot}
                onApply={handleApply}
                onCloseCell={slotIndex => window.panoptly.cell.close(slotIndex)}
              />
            </div>

            {/* Drag handle */}
            <div
              onMouseDown={startDrag}
              className="absolute left-0 right-0 z-20 flex items-center justify-center cursor-ns-resize"
              style={{ top: CHROME_HEIGHT + currentPanelHeight - 3, height: 6 }}
            >
              <div className="w-10 h-[3px] rounded-full bg-amber-500/30 hover:bg-amber-500/60 transition-colors" />
            </div>
          </>
        )}

        {/* ── Grid overlay ─────────────────────────────────────────── */}
        <div
          className="absolute left-0 right-0 bottom-0"
          style={{ top: CHROME_HEIGHT + currentPanelHeight }}
        >
          {slotRects.map((rect, i) => {
            const info = cellMap.get(i)
            const isLive = info?.state === 'live'
            const isHovered = hoveredSlot === i
            const displayStatus = getDisplayStatus(slotStatuses.get(i), proxyVerified.get(i), isLive)
            const accentColor = STATUS_COLOR[displayStatus]
            const bgTint = STATUS_BG[displayStatus]
            return (
              <div
                key={i}
                onMouseEnter={() => setHoveredSlot(i)}
                onMouseLeave={() => setHoveredSlot(null)}
                style={{ position: 'absolute', left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
                className={cn(
                  'flex flex-col box-border transition-all duration-150 relative overflow-hidden',
                  isLive ? 'bg-background' : 'bg-card',
                  bgTint,
                  isHovered
                    ? 'border-2 border-amber-400 shadow-[0_0_0_1px_rgb(251_191_36_/_0.35),0_0_20px_-2px_rgb(251_191_36_/_0.2)] z-[2]'
                    : 'border border-border/50 z-[1]',
                )}
              >
                {/* Left accent bar — 3px status strip, pulses when loading */}
                <div
                  className={cn(
                    'absolute left-0 top-0 bottom-0 w-[3px] z-10 transition-colors duration-300',
                    displayStatus === 'loading' && 'status-pulse',
                  )}
                  style={{ background: accentColor }}
                />

                {/* Status dot — small badge for dense grids where the bar alone may be missed */}
                {displayStatus !== 'empty' && (
                  <div
                    className={cn(
                      'absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full z-10 pointer-events-none shrink-0',
                      displayStatus === 'loading' && 'status-pulse',
                    )}
                    style={{ background: accentColor }}
                  />
                )}

                {/* Slot number + proxy label (if set) */}
                <div className="absolute top-1 right-1.5 flex flex-col items-end gap-0.5 z-10 pointer-events-none select-none max-w-[60%]">
                  <span className="text-[9px] font-mono text-muted-foreground/30 leading-none">#{i}</span>
                  {info?.label && (
                    <span className="text-[8px] text-amber-400/55 leading-none truncate italic">
                      {info.label}
                    </span>
                  )}
                </div>
                {isLive ? (
                  <CellChrome slotIndex={i} navState={navStates.get(i)} proxyVerified={proxyVerified.get(i)} />
                ) : (
                  <div
                    className="flex items-center justify-center bg-card/50 border-b border-border/60 shrink-0"
                    style={{ height: CELL_CHROME_HEIGHT }}
                  >
                    <Button size="iconXs" variant="ghost" className="text-muted-foreground/25 hover:text-muted-foreground/70"
                      title={`Launch slot ${i}`} onClick={() => launchSlot(i)}>
                      +
                    </Button>
                  </div>
                )}
                {/* Empty cell content */}
                {!isLive && (
                  <div className="flex-1 relative bg-dot-grid bg-background opacity-60">
                    {/* Zero-state hint on slot #0 when nothing is running yet */}
                    {i === 0 && occupiedSlots.size === 0 && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 opacity-100">
                        <p className="text-[10px] text-muted-foreground/50 text-center px-2 leading-relaxed">
                          Paste proxies in the<br/>Config panel, then<br/>click Apply All to Grid
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* ── Parked tray ──────────────────────────────────────────── */}
        <ParkedTray cells={parkedCells} totalSlots={gridState.rows * gridState.cols} occupiedSlots={occupiedSlots} />

        {/* Toast notifications — bottom-right, dark theme matching the app */}
        <Toaster
          position="bottom-right"
          theme="dark"
          toastOptions={{
            style: {
              background: 'hsl(222 42% 9%)',
              border: '1px solid hsl(222 38% 16%)',
              color: 'hsl(210 40% 96%)',
              fontSize: '12px',
            },
          }}
        />
      </div>
    </TooltipProvider>
  )
}

function Tip({ content, children }: { content: React.ReactNode; children: React.ReactElement }): JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className="text-xs max-w-52 leading-relaxed">{content}</TooltipContent>
    </Tooltip>
  )
}
