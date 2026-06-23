import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Dialog, DialogContent, Button, Textarea, Input, Pill, SegmentedControl, cx } from '../ui'
import { parseImportLines, importGrid, type ImportRow, type ImportOptions } from '../lib/launchPlan'
import s from './import.module.css'

export interface ImportSheetProps {
  open: boolean
  onClose: () => void
  /** Current grid — seeds Manual mode and the Auto fit summary. */
  gridRows: number
  gridCols: number
  /** Launch the parsed cells with the chosen grid + overflow policy. */
  onImport: (rows: ImportRow[], opts: ImportOptions) => void
}

const PLACEHOLDER = [
  'https://site.com  socks5://user:pass@host:port  persona-ny-01',
  'https://site.com  http://dc-eu.gateway.io:8080  persona-fra-01',
  'https://site.com',
].join('\n')

/**
 * "Launch from list" — the design's Import overlay (overlay:'import'). Paste one
 * line per cell (URL + optional proxy + optional label); Panoptly pairs each
 * line into its own isolated cell. A grid-mode toggle (Auto / Manual) with a
 * live fit summary and an overflow policy (Park extras / Expand grid) decide how
 * the grid is sized, and a parsed preview shows what will launch.
 */
export function ImportSheet({ open, onClose, gridRows, gridCols, onImport }: ImportSheetProps): JSX.Element {
  const [text, setText] = useState('')
  const [gridMode, setGridMode] = useState<'auto' | 'manual'>('auto')
  const [overflow, setOverflow] = useState<'park' | 'expand'>('park')
  const [manualRows, setManualRows] = useState(gridRows)
  const [manualCols, setManualCols] = useState(gridCols)

  // Reset to a clean sheet (seeded from the live grid) each time it opens.
  useEffect(() => {
    if (open) {
      setText('')
      setGridMode('auto')
      setOverflow('park')
      setManualRows(gridRows)
      setManualCols(gridCols)
    }
  }, [open, gridRows, gridCols])

  const rows = useMemo(() => parseImportLines(text), [text])
  const count = rows.length

  const fit = importGrid(count, { rows: gridRows, cols: gridCols }, gridMode, { rows: manualRows, cols: manualCols })
  const capacity = fit.rows * fit.cols
  const free = Math.max(0, capacity - count)
  const over = Math.max(0, count - capacity)

  const clampDim = (v: string, max: number): number => {
    const n = Math.round(Number(v))
    return Number.isFinite(n) ? Math.min(max, Math.max(1, n)) : 1
  }

  const launch = (): void => {
    if (count === 0) return
    onImport(rows, { mode: gridMode, rows: manualRows, cols: manualCols, overflow })
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Launch from list"
        description="Paste URLs and proxies — Panoptly pairs each line into its own isolated cell. Passwords go straight to the OS keychain."
        width={920}
        footer={
          <>
            <span className={s.footNote}>
              Broken proxies fail closed — cells never fall back to your real IP.
            </span>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" disabled={count === 0} onClick={launch}>
              {count > 0 ? `Launch ${count} cell${count !== 1 ? 's' : ''}` : 'Launch cells'}
            </Button>
          </>
        }
      >
        <div className={s.body}>
          <Textarea
            mono
            className={s.area}
            spellCheck={false}
            placeholder={PLACEHOLDER}
            aria-label="Paste URLs and proxies, one cell per line"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />

          <div className={s.controls}>
            <SegmentedControl
              aria-label="Grid mode"
              value={gridMode}
              onValueChange={setGridMode}
              options={[
                { value: 'auto', label: 'Auto' },
                { value: 'manual', label: 'Manual' },
              ]}
            />
            {gridMode === 'manual' && (
              <div className={s.manualInputs}>
                <Input
                  mono
                  type="number"
                  min={1}
                  max={20}
                  className={s.numInput}
                  aria-label="Grid rows"
                  value={manualRows}
                  onChange={(e) => setManualRows(clampDim(e.target.value, 20))}
                />
                <span className={s.dimX}>×</span>
                <Input
                  mono
                  type="number"
                  min={1}
                  max={30}
                  className={s.numInput}
                  aria-label="Grid columns"
                  value={manualCols}
                  onChange={(e) => setManualCols(clampDim(e.target.value, 30))}
                />
              </div>
            )}
            <span className={s.gridSummary}>→ {fit.rows}×{fit.cols}</span>
            <span className={s.fitText}>
              {capacity} cell{capacity !== 1 ? 's' : ''} fit · {free} free slot{free !== 1 ? 's' : ''}
            </span>

            <span className={s.spacer} />
            <span className={s.overflowLabel}>If cells &gt; grid capacity:</span>
            <div className={s.chips} role="group" aria-label="Overflow policy">
              <button
                type="button"
                className={cx(s.chip, overflow === 'park' && s.chipActive)}
                aria-pressed={overflow === 'park'}
                onClick={() => setOverflow('park')}
              >
                Park extras
              </button>
              <button
                type="button"
                className={cx(s.chip, overflow === 'expand' && s.chipActive)}
                aria-pressed={overflow === 'expand'}
                onClick={() => setOverflow('expand')}
              >
                Expand grid
              </button>
            </div>
          </div>

          {over > 0 && (
            <div className={s.banner} role="status">
              <AlertTriangle size={14} className={s.warnIcon} />
              {over} cell{over !== 1 ? 's' : ''} over the {fit.rows}×{fit.cols} grid.{' '}
              {overflow === 'park'
                ? 'The extras will not launch — choose Expand grid to launch all.'
                : 'The grid will grow to fit them all.'}
            </div>
          )}

          <div className={s.preview}>
            <div className={s.pvHead}>
              <span>#</span>
              <span>LABEL</span>
              <span>URL</span>
              <span>TYPE</span>
              <span>GEO</span>
              <span>PROXY</span>
            </div>
            <div className={s.pvBody}>
              {count === 0 ? (
                <div className={s.pvEmpty}>Paste at least one URL to preview the cells.</div>
              ) : (
                rows.map((r, i) => (
                  <div className={s.pvRow} key={i}>
                    <span className={s.pvNum}>{i + 1}</span>
                    <span className={cx(s.pvLabel, !r.label && s.muted)}>{r.label || '—'}</span>
                    <span className={s.pvUrl}>{r.display}</span>
                    <span>
                      {r.type ? <Pill variant="soft">{r.type}</Pill> : <span className={s.muted}>—</span>}
                    </span>
                    {/* Geo is unknown until the proxy is verified (as elsewhere). */}
                    <span className={cx(s.pvGeo, s.muted)}>—</span>
                    <span className={cx(s.pvProxy, !r.host && s.muted)}>{r.host || '—'}</span>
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
