import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, SpinnerIcon } from '../ui/icons'
import { Dialog, DialogContent, Button, Input, Pill, SegmentedControl, Tooltip, cx } from '../ui'
import {
  buildImportCells,
  applyProbeResults,
  alignEditLines,
  type ImportCell,
  type ImportEditLine,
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
  /** Current cells (display order) — pre-fill the columns so the sheet edits the
   *  live grid in place; extra lines append. */
  existingCells: ImportEditLine[]
  onApply: (lines: ImportEditLine[], opts: ImportOptions) => void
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
    <div className={s['import-sheet__col']}>
      <div className={s['import-sheet__col-head']}>
        <span className={s['import-sheet__col-title']}>
          {title}
          {optional && <span className={s['import-sheet__col-opt']}> (optional)</span>}
          {help && (
            <Tooltip content={help}>
              <span className={s['import-sheet__help']} role="img" aria-label={`${title} help`}>?</span>
            </Tooltip>
          )}
        </span>
        <span className={s['import-sheet__line-count']}>
          {lineCount} line{lineCount !== 1 ? 's' : ''}
        </span>
      </div>
      <div className={s['import-sheet__col-box']}>
        <div ref={gutRef} className={s['import-sheet__gutter']} aria-hidden>{gutter}</div>
        <textarea
          ref={taRef}
          className={s['import-sheet__textarea']}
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
export function ImportSheet({ open, onClose, gridRows, gridCols, existingCells, onApply }: ImportSheetProps): JSX.Element {
  const [labels, setLabels] = useState('')
  const [proxies, setProxies] = useState('')
  const [urls, setUrls] = useState('')
  const [gridMode, setGridMode] = useState<'auto' | 'manual'>('auto')
  const [manualRows, setManualRows] = useState(gridRows)
  const [manualCols, setManualCols] = useState(gridCols)
  const [results, setResults] = useState<ProxyTestResult[] | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [sortKey, setSortKey] = useState<PvSortKey>('index')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [colsH, setColsH] = useState(168)
  const bodyRef = useRef<HTMLDivElement>(null)
  const toggleSort = (k: PvSortKey): void => {
    if (k === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(k)
      setSortDir('asc')
    }
  }

  const onDividerMouseDown = (e: React.MouseEvent): void => {
    e.preventDefault()
    const startY = e.clientY
    const startH = colsH
    const onMove = (ev: MouseEvent): void => {
      const next = Math.max(80, Math.min(420, startH + (ev.clientY - startY)))
      setColsH(next)
    }
    const onUp = (): void => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  // Pre-fill the columns from the CURRENT cells each time the sheet opens, so it
  // mirrors the live grid: line i edits cell i in place, extra lines at the
  // bottom append. Re-pulls on open (not while editing) so it reflects the grid.
  useEffect(() => {
    if (!open) return
    setLabels(existingCells.map((c) => c.label).join('\n'))
    setProxies(existingCells.map((c) => c.proxyLine).join('\n'))
    setUrls(existingCells.map((c) => c.url).join('\n'))
    setManualRows(gridRows); setManualCols(gridCols)
    setResults(null); setVerifying(false)
    setSortKey('index'); setSortDir('asc')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const clearAll = (): void => {
    setLabels(''); setProxies(''); setUrls('')
    setResults(null); setVerifying(false)
    setSortKey('index'); setSortDir('asc')
  }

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
  // Every parsed cell needs a slot — those WITH a URL launch, those WITHOUT
  // become placeholders ("NO URL SET"). No-URL no longer blocks launching.
  const count = cells.length

  // The per-screen window: manual sets it; auto keeps the current grid. C×R is
  // not a capacity, so every parsed cell launches regardless of the window.
  const grid = gridMode === 'manual'
    ? { rows: manualRows, cols: manualCols }
    : { rows: gridRows, cols: gridCols }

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

  const apply = (): void => {
    // Line-aligned (not buildImportCells, which drops blanks) so line i maps to
    // grid cell i for edit-in-place; extra lines append.
    const lines = alignEditLines(labels, proxies, urls)
    onApply(lines, { mode: gridMode, rows: manualRows, cols: manualCols })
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
        description="Each line is one isolated cell (label · proxy · URL). The columns are pre-filled with your current cells — edit a line to change that cell, add lines at the bottom to launch more."
        width={1240}
        className={s['import-sheet']}
        footer={
          <>
            <span className={s['import-sheet__summary']} title={summary}>{summary}</span>
            <Button
              variant="subtle"
              className={cx(verified && s['import-sheet__verified-button'])}
              disabled={verifying || proxyN === 0}
              iconLeft={verifying ? <SpinnerIcon size={14} className={s['import-sheet__spinner']} /> : verified ? <CheckIcon size={14} /> : undefined}
              onClick={verify}
            >
              {verifying ? 'Verifying…' : verified ? 'Proxies verified' : 'Verify proxies'}
            </Button>
            <Button variant="subtle" disabled={urlN === 0 && proxyN === 0 && labelN === 0} onClick={clearAll}>Clear all</Button>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" disabled={count === 0} onClick={apply}>
              Apply
            </Button>
          </>
        }
      >
        <div className={s['import-sheet__body']} ref={bodyRef}>
          {/* Toolbar: the per-screen grid window (C×R is no longer a capacity, so
              there is no grow-to-fit or over-capacity policy — every cell launches
              and they page / scroll). */}
          <div className={s['import-sheet__toolbar']}>
            <div className={s['import-sheet__tool-group']}>
              <span className={s['import-sheet__tool-label']}>GRID</span>
              <SegmentedControl
                aria-label="Grid mode"
                value={gridMode}
                onValueChange={setGridMode}
                options={[
                  { value: 'auto', label: 'Keep current' },
                  { value: 'manual', label: 'R × C' },
                ]}
              />
              {gridMode === 'manual' && (
                <span className={s['import-sheet__manual-inputs']}>
                  <Input mono type="number" min={1} max={20} className={s['import-sheet__number-input']} aria-label="Grid rows"
                    value={manualRows} onChange={(e) => setManualRows(clampDim(e.target.value, 20))} />
                  <span className={s['import-sheet__dim-x']}>×</span>
                  <Input mono type="number" min={1} max={30} className={s['import-sheet__number-input']} aria-label="Grid columns"
                    value={manualCols} onChange={(e) => setManualCols(clampDim(e.target.value, 30))} />
                </span>
              )}
              <span className={s['import-sheet__grid-chip']}>{grid.rows}×{grid.cols} per screen</span>
            </div>
          </div>

          {/* Three paste columns */}
          <div className={s['import-sheet__cols']} style={{ height: colsH }}>
            <PasteColumn title="Labels" value={labels} onChange={setLabels} />
            <span className={s['import-sheet__col-resize']} aria-hidden><span /></span>
            <PasteColumn title="Proxies" help={PROXY_HELP} value={proxies} onChange={setProxies} />
            <span className={s['import-sheet__col-resize']} aria-hidden><span /></span>
            <PasteColumn title="URLs" help={URL_HELP} value={urls} onChange={setUrls} />
          </div>

          {/* Drag handle between the paste area and the preview table. */}
          <div
            className={s['import-sheet__vertical-divider']}
            role="separator"
            aria-label="Resize: drag to adjust textarea / table split"
            onMouseDown={onDividerMouseDown}
          />

          {/* Preview table */}
          <div className={s['import-sheet__preview']}>
            <div className={cx(s['import-sheet__preview-row'], s['import-sheet__preview-head'])}>
              {PV_COLS.map((col) => (
                <button
                  key={col.key}
                  type="button"
                  className={s['import-sheet__preview-sort']}
                  aria-label={`Sort by ${col.label === '#' ? 'cell number' : col.label.toLowerCase()}`}
                  onClick={() => toggleSort(col.key)}
                >
                  {col.label}
                  {/* Hide the caret on the natural #-ascending order so the
                      default preview matches the mock; show it once sorted. */}
                  {sortKey === col.key && !(col.key === 'index' && sortDir === 'asc') && (
                    <span className={s['import-sheet__preview-sort-arrow']}>
                      {sortDir === 'asc' ? <ArrowUpIcon size={10} /> : <ArrowDownIcon size={10} />}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className={s['import-sheet__preview-body']}>
              {count === 0 ? (
                <div className={s['import-sheet__preview-empty']}>Paste proxies and a URL to preview the cells that will launch.</div>
              ) : (
                sortedCells.map((c) => (
                  <div className={s['import-sheet__preview-row']} key={c.index}>
                    <span className={s['import-sheet__preview-num']}>{String(c.index).padStart(2, '0')}</span>
                    <span className={cx(s['import-sheet__preview-label'], !c.label && s['import-sheet__muted'])}>{c.label || '—'}</span>
                    <span className={cx(s['import-sheet__preview-proxy'], !c.host && s['import-sheet__muted'])}>{c.host || '—'}</span>
                    <span className={cx(s['import-sheet__preview-url'], !c.display && s['import-sheet__muted'])}>{c.display || '—'}</span>
                    <span>{c.type ? <Pill variant="soft">{c.type}</Pill> : <span className={s['import-sheet__muted']}>—</span>}</span>
                    <span className={cx(s['import-sheet__preview-geo'], !c.cc && s['import-sheet__muted'])}>{c.cc || '—'}</span>
                    <span><span className={cx(s['import-sheet__stat'], s[`import-sheet__stat--${STATUS_TONE[c.status]}`])}>{statusLabel(c)}</span></span>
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
