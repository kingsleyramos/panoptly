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
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components'
import {
  EXPORT_FIELDS,
  DEFAULT_EXPORT_SELECTION,
  type WorkspaceExportSelection,
} from '../../../shared/workspaceExport'

export interface ExportWorkspaceDialogProps {
  open: boolean
  onClose: () => void
}

const useStyles = makeStyles({
  surface: { maxWidth: '440px' },
  summary: { color: tokens.colorNeutralForeground3, display: 'block', marginBottom: tokens.spacingVerticalM },
  fields: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS },
  note: { color: tokens.colorNeutralForeground3, display: 'block', marginTop: tokens.spacingVerticalM },
})

/**
 * C4 — Export Workspace. Tick exactly which non-secret fields travel into a
 * shareable workspace file; the grid layout + cells always travel so it can be
 * reopened, and passwords are never written to any file. Export… hands the
 * selection to main, which prompts for the destination.
 */
export function ExportWorkspaceDialog({ open, onClose }: ExportWorkspaceDialogProps): JSX.Element {
  const styles = useStyles()
  const [sel, setSel] = useState<WorkspaceExportSelection>(DEFAULT_EXPORT_SELECTION)

  // Reset to "everything on" each time the dialog opens.
  useEffect(() => {
    if (open) setSel(DEFAULT_EXPORT_SELECTION)
  }, [open])

  const included = [
    'grid layout',
    'cells',
    ...EXPORT_FIELDS.filter((f) => sel[f.key]).map((f) => f.label.toLowerCase()),
  ]

  const onExport = (): void => {
    void window.panoptly.session.exportWorkspaceSelection(sel)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(_e, d) => { if (!d.open) onClose() }}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>Export Workspace</DialogTitle>
          <DialogContent>
            <Text size={200} className={styles.summary}>
              Exports {included.join(', ')} to a workspace file you can reopen or share.
            </Text>
            <div className={styles.fields}>
              {EXPORT_FIELDS.map((f) => (
                <Checkbox
                  key={f.key}
                  checked={sel[f.key]}
                  onChange={(_e, d) => setSel((p) => ({ ...p, [f.key]: !!d.checked }))}
                  label={<InfoLabel info={f.tooltip}>{f.label}</InfoLabel>}
                />
              ))}
            </div>
            <Text size={200} className={styles.note}>
              The grid layout and cells are always included. Proxy passwords are never written to any file.
            </Text>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={onClose}>Cancel</Button>
            <Button appearance="primary" onClick={onExport}>Export…</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
