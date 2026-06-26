import { useState, useEffect } from 'react'
import { InfoIcon } from '../ui/icons'
import { Dialog, DialogContent, Button, Checkbox, Tooltip } from '../ui'
import {
  EXPORT_FIELDS,
  DEFAULT_EXPORT_SELECTION,
  type WorkspaceExportSelection,
} from '../../../shared/workspaceExport'
import s from './exportDialog.module.css'

export interface ExportWorkspaceDialogProps {
  open: boolean
  onClose: () => void
}

/**
 * Export Workspace. Tick exactly which non-secret fields travel into a
 * shareable workspace file; the grid layout and cells always travel so it can be
 * reopened, and passwords are never written to any file. Export… hands the
 * selection to the main process, which prompts for the destination.
 */
export function ExportWorkspaceDialog({ open, onClose }: ExportWorkspaceDialogProps): JSX.Element {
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
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Export Workspace"
        width={440}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={onExport}>Export…</Button>
          </>
        }
      >
        <span className={s['export-dialog__summary']}>
          Exports {included.join(', ')} to a workspace file you can reopen or share.
        </span>
        <div className={s['export-dialog__fields']}>
          {EXPORT_FIELDS.map((f) => (
            <label key={f.key} className={s['export-dialog__field-row']}>
              <Checkbox
                aria-label={f.label}
                checked={sel[f.key]}
                onCheckedChange={(c) => setSel((p) => ({ ...p, [f.key]: c }))}
              />
              <span className={s['export-dialog__label']}>
                {f.label}
                <Tooltip content={f.tooltip}>
                  <span className={s['export-dialog__info-icon']} tabIndex={0} role="img" aria-label="More info">
                    <InfoIcon size={13} />
                  </span>
                </Tooltip>
              </span>
            </label>
          ))}
        </div>
        <span className={s['export-dialog__note']}>
          The grid layout and cells are always included. Proxy passwords are never written to any file.
        </span>
      </DialogContent>
    </Dialog>
  )
}
