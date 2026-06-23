import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Checkbox,
  InfoLabel,
  Label,
  RadioGroup,
  Radio,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components'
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

const useStyles = makeStyles({
  surface: { maxWidth: '460px' },
  summary: { color: tokens.colorNeutralForeground3, display: 'block', marginBottom: tokens.spacingVerticalM },
  section: { marginTop: tokens.spacingVerticalM },
  sectionLabel: { display: 'block', marginBottom: tokens.spacingVerticalXS, fontWeight: tokens.fontWeightSemibold },
  cols: { display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS },
})

function allChecked(): Record<ResultColumnKey, boolean> {
  return Object.fromEntries(ALL_RESULT_COLUMNS.map((k) => [k, true])) as Record<ResultColumnKey, boolean>
}

/**
 * C4 — Export Results. Pick which columns + which file format, then Save to file.
 * The row data lives in ConfigPanel, so the actual write is delegated via
 * `onExport`. Clipboard was intentionally dropped — a full table is too large.
 */
export function ExportResultsDialog({ open, onClose, onExport }: ExportResultsDialogProps): JSX.Element {
  const styles = useStyles()
  const [cols, setCols] = useState<Record<ResultColumnKey, boolean>>(allChecked)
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

  const selectedColumns = ALL_RESULT_COLUMNS.filter((k) => cols[k])
  const canExport = selectedColumns.length > 0

  const save = (): void => {
    if (!canExport) return
    onExport({ columns: selectedColumns, format, liveOnly })
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(_e, d) => { if (!d.open) onClose() }}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>Export Results</DialogTitle>
          <DialogContent>
            <Text size={200} className={styles.summary}>
              Exports a table of each cell&apos;s exit IP, location and status — the
              {' '}{selectedColumns.length} ticked column{selectedColumns.length === 1 ? '' : 's'}
              {' '}as a {format.toUpperCase()} file.
            </Text>

            <Label className={styles.sectionLabel}>Columns</Label>
            <div className={styles.cols}>
              {RESULT_COLUMNS.map((c) => (
                <Checkbox
                  key={c.key}
                  checked={cols[c.key]}
                  onChange={(_e, d) => setCols((p) => ({ ...p, [c.key]: !!d.checked }))}
                  label={c.tooltip ? <InfoLabel info={c.tooltip}>{c.label}</InfoLabel> : c.label}
                />
              ))}
            </div>

            <div className={styles.section}>
              <Checkbox
                checked={liveOnly}
                onChange={(_e, d) => setLiveOnly(!!d.checked)}
                label={<InfoLabel info="Skip empty slots — only export cells that have launched.">Only live cells</InfoLabel>}
              />
            </div>

            <div className={styles.section}>
              <Label className={styles.sectionLabel} id="export-results-format">Format</Label>
              <RadioGroup
                aria-labelledby="export-results-format"
                layout="horizontal"
                value={format}
                onChange={(_e, d) => setFormat(d.value as ResultFormat)}
              >
                {RESULT_FORMATS.map((f) => (
                  <Radio key={f.id} value={f.id} label={f.label} />
                ))}
              </RadioGroup>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={onClose}>Cancel</Button>
            <Button appearance="primary" disabled={!canExport} onClick={save}>Save to file…</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
