import { useState, useEffect, type CSSProperties } from 'react'
import { Info } from 'lucide-react'
import { Dialog, DialogContent, Button, Checkbox, RadioGroup, Tooltip } from '../ui'
import {
  RESULT_COLUMNS,
  RESULT_FORMATS,
  ALL_RESULT_COLUMNS,
  type ResultColumnKey,
  type ResultFormat,
  type ResultsExportSpec,
} from '../lib/exportData'

export interface ExportResultsDialogProps {
  open: boolean
  onClose: () => void
  /** Run the export (owned by ConfigPanel, which holds the row data). */
  onExport: (spec: ResultsExportSpec) => void
}

const summary: CSSProperties = { color: 'var(--dim)', display: 'block', marginBottom: 14, font: '12px/1.45 var(--font-ui)' }
const section: CSSProperties = { marginTop: 14 }
const sectionLabel: CSSProperties = { display: 'block', marginBottom: 6, color: 'var(--text)', font: '600 12.5px/1.2 var(--font-ui)' }
const cols: CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 14, rowGap: 8 }
const checkRow: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', font: '12.5px/1.3 var(--font-ui)', color: 'var(--text)' }
const labelText: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 5 }
const infoIcon: CSSProperties = { display: 'inline-flex', color: 'var(--faint)', cursor: 'help' }

/** Small info affordance matching the shared form fields (Tooltip + info glyph). */
function InfoTip({ text }: { text: string }): JSX.Element {
  return (
    <Tooltip content={text}>
      <span style={infoIcon} tabIndex={0} role="img" aria-label="More info">
        <Info size={13} />
      </span>
    </Tooltip>
  )
}

function allChecked(): Record<ResultColumnKey, boolean> {
  return Object.fromEntries(ALL_RESULT_COLUMNS.map((k) => [k, true])) as Record<ResultColumnKey, boolean>
}

/**
 * C4 — Export Results. Pick which columns + which file format, then Save to file.
 * The row data lives in ConfigPanel, so the actual write is delegated via
 * `onExport`. Clipboard was intentionally dropped — a full table is too large.
 */
export function ExportResultsDialog({ open, onClose, onExport }: ExportResultsDialogProps): JSX.Element {
  const [cols_, setCols] = useState<Record<ResultColumnKey, boolean>>(allChecked)
  const [format, setFormat] = useState<ResultFormat>('csv')
  const [liveOnly, setLiveOnly] = useState(false)

  // Reset to a clean default each time the dialog opens.
  useEffect(() => {
    if (open) {
      setCols(allChecked())
      setFormat('csv')
      setLiveOnly(false)
    }
  }, [open])

  const selectedColumns = ALL_RESULT_COLUMNS.filter((k) => cols_[k])
  const canExport = selectedColumns.length > 0

  const save = (): void => {
    if (!canExport) return
    onExport({ columns: selectedColumns, format, liveOnly })
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Export Results"
        width={460}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" disabled={!canExport} onClick={save}>Save to file…</Button>
          </>
        }
      >
        <span style={summary}>
          Exports a table of each cell&apos;s exit IP, location and status: the
          {' '}{selectedColumns.length} ticked column{selectedColumns.length === 1 ? '' : 's'}
          {' '}as a {format.toUpperCase()} file.
        </span>

        <span style={sectionLabel}>Columns</span>
        <div style={cols}>
          {RESULT_COLUMNS.map((c) => (
            <label key={c.key} style={checkRow}>
              <Checkbox
                checked={cols_[c.key]}
                aria-label={c.label}
                onCheckedChange={(checked) => setCols((p) => ({ ...p, [c.key]: checked }))}
              />
              <span style={labelText}>
                {c.label}
                {c.tooltip && <InfoTip text={c.tooltip} />}
              </span>
            </label>
          ))}
        </div>

        <div style={section}>
          <label style={checkRow}>
            <Checkbox
              checked={liveOnly}
              aria-label="Only live cells"
              onCheckedChange={setLiveOnly}
            />
            <span style={labelText}>
              Only live cells
              <InfoTip text="Skip empty slots: only export cells that have launched." />
            </span>
          </label>
        </div>

        <div style={section}>
          <span style={sectionLabel} id="export-results-format">Format</span>
          <RadioGroup
            aria-label="Format"
            value={format}
            onValueChange={(v) => setFormat(v as ResultFormat)}
            options={RESULT_FORMATS.map((f) => ({ value: f.id, label: f.label }))}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
