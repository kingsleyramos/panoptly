import { useState, useEffect } from 'react'
import { InfoIcon } from '../ui/icons'
import { Dialog, DialogContent, Button, Checkbox, RadioGroup, Tooltip } from '../ui'
import {
  RESULT_COLUMNS,
  RESULT_FORMATS,
  ALL_RESULT_COLUMNS,
  type ResultColumnKey,
  type ResultFormat,
  type ResultsExportSpec,
} from '../lib/exportData'
import { getResultsExportPrefs, setResultsExportPrefs } from '../lib/uiState'
import './exportDialog.css'

export interface ExportResultsDialogProps {
  open: boolean
  onClose: () => void
  /** Run the export (owned by ConfigPanel, which holds the row data). */
  onExport: (spec: ResultsExportSpec) => void
}

/** Small info affordance matching the shared form fields (Tooltip + info glyph). */
function InfoTip({ text }: { text: string }): JSX.Element {
  return (
    <Tooltip content={text}>
      <span className="export-dialog__info-icon" tabIndex={0} role="img" aria-label="More info">
        <InfoIcon size={13} />
      </span>
    </Tooltip>
  )
}

function allChecked(): Record<ResultColumnKey, boolean> {
  return Object.fromEntries(ALL_RESULT_COLUMNS.map((k) => [k, true])) as Record<ResultColumnKey, boolean>
}

/**
 * Export Results. Pick which columns and which file format, then Save to file.
 * The row data lives in ConfigPanel, so the actual write is delegated via
 * `onExport`. Clipboard was intentionally dropped — a full table is too large.
 */
export function ExportResultsDialog({ open, onClose, onExport }: ExportResultsDialogProps): JSX.Element {
  const [cols_, setCols] = useState<Record<ResultColumnKey, boolean>>(allChecked)
  const [format, setFormat] = useState<ResultFormat>('csv')
  const [liveOnly, setLiveOnly] = useState(false)

  // Reseed from the remembered choice each time the dialog opens (DLG-03) —
  // a repeated export doesn't have to re-tick the same columns every run.
  useEffect(() => {
    if (open) {
      const prefs = getResultsExportPrefs({ cols: allChecked(), format: 'csv', liveOnly: false })
      setCols({ ...allChecked(), ...prefs.cols })
      setFormat(prefs.format)
      setLiveOnly(prefs.liveOnly)
    }
  }, [open])

  const selectedColumns = ALL_RESULT_COLUMNS.filter((k) => cols_[k])
  const canExport = selectedColumns.length > 0

  const save = (): void => {
    if (!canExport) return
    setResultsExportPrefs({ cols: cols_, format, liveOnly })
    onExport({ columns: selectedColumns, format, liveOnly })
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Export results"
        width={460}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" disabled={!canExport} onClick={save}>Save to file…</Button>
          </>
        }
      >
        <span className="export-dialog__summary">
          Exports a table of each cell&apos;s exit IP, location and status: the
          {' '}{selectedColumns.length} ticked column{selectedColumns.length === 1 ? '' : 's'}
          {' '}as a {format.toUpperCase()} file.
        </span>

        <span className="export-dialog__section-label">Columns</span>
        <div className="export-dialog__cols">
          {RESULT_COLUMNS.map((c) => (
            <label key={c.key} className="export-dialog__check-row">
              <Checkbox
                checked={cols_[c.key]}
                aria-label={c.label}
                onCheckedChange={(checked) => setCols((p) => ({ ...p, [c.key]: checked }))}
              />
              <span className="export-dialog__label">
                {c.label}
                {c.tooltip && <InfoTip text={c.tooltip} />}
              </span>
            </label>
          ))}
        </div>

        <div className="export-dialog__section">
          <label className="export-dialog__check-row">
            <Checkbox
              checked={liveOnly}
              aria-label="Only live cells"
              onCheckedChange={setLiveOnly}
            />
            <span className="export-dialog__label">
              Only live cells
              <InfoTip text="Skip empty slots: only export cells that have launched." />
            </span>
          </label>
        </div>

        <div className="export-dialog__section">
          <span className="export-dialog__section-label" id="export-results-format">Format</span>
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
