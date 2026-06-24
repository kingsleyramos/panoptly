import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Ban, Check, Loader2, ArrowUp, ArrowDown } from 'lucide-react'
import { Dialog, DialogContent, Button, Input, Pill, SegmentedControl, Switch, Tooltip, cx } from '../ui'
import {
  buildImportCells,
  applyProbeResults,
  launchableCells,
  hasPairingError,
  gridForCount,
  type ImportCell,
  type ImportRow,
  type ImportOptions,
  type ImportStatus,
} from '../lib/launchPlan'
import type { ProxyTestResult } from '../../../shared/types'
import s from './import.module.css'

const PROXY_HELP =
  'Supports HTTP, HTTPS, SOCKS4 and SOCKS5 proxies, with or without embedded credentials (passwords optional).'
const URL_HELP =
  'If a single URL is provided, it is applied to every row. Otherwise URLs pair line-by-line with each row.'

const STATUS_TONE: Record<ImportStatus, 'ok' | 'warn' | 'bad' | 'neutral'> = {
  ready: 'neutral',
  invalid: 'bad',
  duplicate: 'warn',
  'no-url': 'bad',
  live: 'ok',
  slow: 'warn',
  unreachable: 'bad',
  'timed-out': 'bad',
  auth: 'bad',
}
function statusLabel(c: ImportCell): string {
  switch (c.status) {
    case 'ready': return 'ready'
    case 'invalid': return 'invalid'
    case 'duplicate': return 'duplicate'
    case 'no-url': return 'no URL'
    case 'live': return `live · ${c.latencyMs}ms`
    case 'slow': return `slow · ${c.latencyMs}ms`
    case 'unreachable': return 'unreachable'
    case 'timed-out': return 'timed out'
    case 'auth': return 'auth error'
  }
}

const nonEmptyLines = (t: string): number => t.split('\n').filter((l) => l.trim() !== '').length

/** Preview columns, each click-to-sort. 'index' is the natural paste order. */
type PvSortKey = 'index' | 'label' | 'proxy' | 'url' | 'type' | 'geo' | 'status'
const PV_COLS: { key: PvSortKey; label: string }[] = [
  { key: 'index', label: '#' },
  { key: 'label', label: 'LABEL' },
  { key: 'proxy', label: 'PROXY' },
  { key: 'url', label: 'URL' },
  { key: 'type', label: 'TYPE' },
  { key: 'geo', label: 'GEO' },
  { key: 'status', label: 'STATUS' },
]
function pvSortValue(c: ImportCell, key: PvSortKey): string | number {
  switch (key) {
    case 'index': return c.index
    case 'label': return c.label ?? ''
    case 'proxy': return c.host ?? ''
    case 'url': return c.display ?? ''
    case 'type': return c.type ?? ''
    case 'geo': return c.cc ?? ''
    case 'status': return c.status
  }
}

export interface ImportSheetProps {
  open: boolean
  onClose: () => void
  gridRows: number
  gridCols: number
  onImport: (rows: ImportRow[], opts: ImportOptions) => void
}

/** A line-numbered mono paste column (Labels · Proxies · URLs) with a synced gutter. */
function PasteColumn({
  title,
  optional,
  help,
  value,
  onChange,
}: {
  title: string
  optional?: boolean
  help?: string
  value: string
  onChange: (v: string) => void
}): JSX.Element {
  const taRef = useRef<HTMLTextAreaElement>(null)
  const gutRef = useRef<HTMLDivElement>(null)
  const lineCount = value === '' ? 1 : value.split('\n').length
  const gutter = Array.from({ length: lineCount }, (_, i) => String(i + 1).padStart(2, '0')).join('\n')
  const sync = (): void => {
    if (gutRef.current && taRef.current) gutRef.current.scrollTop = taRef.current.scrollTop
  }
  return (
    <div className={s.col}>
      <div className={s.colHead}>
        <span className={s.colTitle}>
          {title}
          {optional && <span className={s.colOpt}> (optional)</span>}
          {help && (
            <Tooltip content={help}>
              <span className={s.help} role="img" aria-label={`${title} help`}>?</span>
            </Tooltip>
          )}
        </span>
        <span className={s.lineCount}>
          {lineCount} line{lineCount !== 1 ? 's' : ''}
        </span>
      </div>
      <div className={s.colBox}>
        <div ref={gutRef} className={s.gutter} aria-hidden>{gutter}</div>
        <textarea
          ref={taRef}
          className={s.ta}
          spellCheck={false}
          wrap="off"
          aria-label={`${title}${optional ? ' (optional)' : ''}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={sync}
        />
      </div>
    </div>
  )
}

/**
 * "Launch from list" — the v2 Import sheet. Three line-numbered paste columns
 * (Labels · Proxies · URLs) pair into one isolated cell each; a single URL or
 * proxy broadcasts to every row. A grid toolbar (Auto-fit / R×C + grow-to-fit +
 * overflow policy), an optional per-proxy **Verify** probe (resolving geo + a
 * live/slow/unreachable status), and a preview table show exactly what launches.
 */
export function ImportSheet({ open, onClose, gridRows, gridCols, onImport }: ImportSheetProps): JSX.Element {
  const [labels, setLabels] = useState('')
  const [proxies, setProxies] = useState('')
  const [urls, setUrls] = useState('')
  const [gridMode, setGridMode] = useState<'auto' | 'manual'>('auto')
  const [manualRows, setManualRows] = useState(gridRows)
  const [manualCols, setManualCols] = useState(gridCols)
  const [growToFit, setGrowToFit] = useState(true)
  const [overflow, setOverflow] = useState<'park' | 'expand'>('park')
  const [results, setResults] = useState<ProxyTestResult[] | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [sortKey, setSortKey] = useState<PvSortKey>('index')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const toggleSort = (k: PvSortKey): void => {
    if (k === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(k)
      setSortDir('asc')
    }
  }

  useEffect(() => {
    if (!open) return
    setLabels(''); setProxies(''); setUrls('')
    setGridMode('auto'); setManualRows(gridRows); setManualCols(gridCols)
    setGrowToFit(true); setOverflow('park'); setResults(null); setVerifying(false)
    setSortKey('index'); setSortDir('asc')
  }, [open, gridRows, gridCols])

  // Editing the inputs invalidates any prior probe — drop the results so the
  // STATUS column reverts to parse-time states until the user re-verifies.
  useEffect(() => { setResults(null) }, [labels, proxies, urls])

  const parseCells = useMemo(() => buildImportCells(labels, proxies, urls), [labels, proxies, urls])
  const cells = useMemo(() => (results ? applyProbeResults(parseCells, results) : parseCells), [parseCells, results])
  // Preview rows, sorted by the active column (ties keep paste order).
  const sortedCells = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1
    return [...cells].sort((a, b) => {
      const ka = pvSortValue(a, sortKey)
      const kb = pvSortValue(b, sortKey)
      const cmp = ka < kb ? -1 : ka > kb ? 1 : 0
      return cmp !== 0 ? cmp * dir : a.index - b.index
    })
  }, [cells, sortKey, sortDir])
  const count = cells.length
  const launchable = launchableCells(cells)
  const nLaunch = launchable.length
  const pairingError = hasPairingError(cells)

  const base = gridMode === 'manual'
    ? { rows: manualRows, cols: manualCols }
    : growToFit ? gridForCount(nLaunch || 1) : { rows: gridRows, cols: gridCols }
  const baseCap = base.rows * base.cols
  const grid = nLaunch > baseCap && overflow === 'expand' ? gridForCount(nLaunch) : base
  const over = Math.max(0, nLaunch - grid.rows * grid.cols)

  const clampDim = (v: string, max: number): number => {
    const n = Math.round(Number(v))
    return Number.isFinite(n) ? Math.min(max, Math.max(1, n)) : 1
  }

  const verify = async (): Promise<void> => {
    const lines = [...new Set(parseCells.map((c) => c.proxyLine).filter(Boolean))]
    if (lines.length === 0) return
    setVerifying(true)
    try {
      const r = await window.panoptly.testProxies(lines)
      setResults(r)
    } finally {
      setVerifying(false)
    }
  }

  const launch = (): void => {
    if (nLaunch === 0 || pairingError) return
    const rows: ImportRow[] = launchable.map((c) => ({
      url: c.url || 'about:blank',
      display: c.display,
      proxyLine: c.proxyLine,
      type: c.type,
      host: c.host,
      label: c.label,
    }))
    onImport(rows, { mode: gridMode, rows: manualRows, cols: manualCols, growToFit, overflow })
    onClose()
  }

  // Footer summary + per-status tallies.
  const urlN = nonEmptyLines(urls), proxyN = nonEmptyLines(proxies), labelN = nonEmptyLines(labels)
  const tally = (st: ImportStatus): number => cells.filter((c) => c.status === st).length
  const summaryBits = [
    `${urlN} URL${urlN !== 1 ? 's' : ''}`,
    `${proxyN} prox${proxyN !== 1 ? 'ies' : 'y'}`,
    `${labelN} label${labelN !== 1 ? 's' : ''}`,
    `${count} cell${count !== 1 ? 's' : ''}`,
  ]
  const tallyBits = ([
    ['live', tally('live')], ['slow', tally('slow')], ['unreachable', tally('unreachable')],
    ['timed out', tally('timed-out')], ['auth', tally('auth')], ['invalid', tally('invalid')],
    ['no URL', cells.filter((c) => c.status === 'no-url').length], ['duplicate', tally('duplicate')],
  ] as const).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`)
  const summary = [...summaryBits, ...tallyBits].join(' · ')

  const verified = results !== null

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Launch from list"
        description="Paste proxies and URLs — Panoptly pairs each row into its own isolated cell. Passwords go straight to the OS keychain."
        width={1240}
        className={s.sheet}
        footer={
          <>
            <span className={s.summary} title={summary}>{summary}</span>
            <Button
              variant="subtle"
              className={cx(verified && s.verifiedBtn)}
              disabled={verifying || proxyN === 0}
              iconLeft={verifying ? <Loader2 size={14} className={s.spin} /> : verified ? <Check size={14} /> : undefined}
              onClick={verify}
            >
              {verifying ? 'Verifying…' : verified ? 'Proxies verified' : 'Verify proxies'}
            </Button>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" disabled={nLaunch === 0 || pairingError} onClick={launch}>
              {nLaunch > 0 ? `Launch ${nLaunch} cell${nLaunch !== 1 ? 's' : ''}` : 'Launch cells'}
            </Button>
          </>
        }
      >
        <div className={s.body}>
          {/* Toolbar: grid mode · grow-to-fit · overflow policy */}
          <div className={s.toolbar}>
            <div className={s.toolGroup}>
              <span className={s.toolLabel}>GRID</span>
              <SegmentedControl
                aria-label="Grid mode"
                value={gridMode}
                onValueChange={setGridMode}
                options={[
                  { value: 'auto', label: 'Auto fit' },
                  { value: 'manual', label: 'R × C' },
                ]}
              />
              {gridMode === 'manual' && (
                <span className={s.manualInputs}>
                  <Input mono type="number" min={1} max={20} className={s.numInput} aria-label="Grid rows"
                    value={manualRows} onChange={(e) => setManualRows(clampDim(e.target.value, 20))} />
                  <span className={s.dimX}>×</span>
                  <Input mono type="number" min={1} max={30} className={s.numInput} aria-label="Grid columns"
                    value={manualCols} onChange={(e) => setManualCols(clampDim(e.target.value, 30))} />
                </span>
              )}
              <span className={s.gridChip}>→ {grid.rows}×{grid.cols}</span>
            </div>
            <span className={s.toolDivider} />
            <div className={s.toolGroup}>
              <span className={s.toolLabel}>GROW TO FIT</span>
              <Switch checked={growToFit} onCheckedChange={setGrowToFit} aria-label="Grow grid to fit all cells" disabled={gridMode === 'manual'} />
            </div>
            <div className={cx(s.toolGroup, s.toolRight)}>
              <span className={s.toolLabel}>IF OVER CAPACITY</span>
              <div className={s.chips} role="group" aria-label="Overflow policy">
                <button type="button" className={cx(s.chip, overflow === 'park' && s.chipActive)}
                  aria-pressed={overflow === 'park'} onClick={() => setOverflow('park')}>Park overflow</button>
                <button type="button" className={cx(s.chip, overflow === 'expand' && s.chipActive)}
                  aria-pressed={overflow === 'expand'} onClick={() => setOverflow('expand')}>Expand grid</button>
              </div>
            </div>
          </div>

          {/* Three paste columns */}
          <div className={s.cols}>
            <PasteColumn title="Labels" optional value={labels} onChange={setLabels} />
            <span className={s.colResize} aria-hidden><span /></span>
            <PasteColumn title="Proxies" help={PROXY_HELP} value={proxies} onChange={setProxies} />
            <span className={s.colResize} aria-hidden><span /></span>
            <PasteColumn title="URLs" help={URL_HELP} value={urls} onChange={setUrls} />
          </div>

          {/* Warnings */}
          {pairingError && (
            <div className={cx(s.banner, s.bannerBad)} role="alert">
              <Ban size={14} />
              A proxy row has no URL. Add a URL for every proxy (or a single URL to broadcast) to launch.
            </div>
          )}
          {!pairingError && over > 0 && (
            <div className={s.banner} role="status">
              <AlertTriangle size={14} className={s.warnIcon} />
              {over} cell{over !== 1 ? 's' : ''} over the {grid.rows}×{grid.cols} grid.{' '}
              {overflow === 'park' ? 'The extras will not launch — choose Expand grid to launch all.' : 'The grid will grow to fit them all.'}
            </div>
          )}

          {/* Preview table */}
          <div className={s.preview}>
            <div className={cx(s.pvRow, s.pvHead)}>
              {PV_COLS.map((col) => (
                <button
                  key={col.key}
                  type="button"
                  className={s.pvSort}
                  aria-label={`Sort by ${col.label === '#' ? 'cell number' : col.label.toLowerCase()}`}
                  onClick={() => toggleSort(col.key)}
                >
                  {col.label}
                  {/* Hide the caret on the natural #-ascending order so the
                      default preview matches the mock; show it once sorted. */}
                  {sortKey === col.key && !(col.key === 'index' && sortDir === 'asc') && (
                    <span className={s.pvSortArrow}>
                      {sortDir === 'asc' ? <ArrowUp size={10} /> : <ArrowDown size={10} />}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className={s.pvBody}>
              {count === 0 ? (
                <div className={s.pvEmpty}>Paste proxies and a URL to preview the cells that will launch.</div>
              ) : (
                sortedCells.map((c) => (
                  <div className={s.pvRow} key={c.index}>
                    <span className={s.pvNum}>{String(c.index).padStart(2, '0')}</span>
                    <span className={cx(s.pvLabel, !c.label && s.muted)}>{c.label || '—'}</span>
                    <span className={cx(s.pvProxy, !c.host && s.muted)}>{c.host || '—'}</span>
                    <span className={cx(s.pvUrl, !c.display && s.muted)}>{c.display || '—'}</span>
                    <span>{c.type ? <Pill variant="soft">{c.type}</Pill> : <span className={s.muted}>—</span>}</span>
                    <span className={cx(s.pvGeo, !c.cc && s.muted)}>{c.cc || '—'}</span>
                    <span><span className={cx(s.stat, s[`stat_${STATUS_TONE[c.status]}`])}>{statusLabel(c)}</span></span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
