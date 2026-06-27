import { useState, useEffect } from 'react'
import { InfoIcon, WarningIcon } from '../ui/icons'
import { Dialog, DialogContent, Button, Checkbox, Tooltip } from '../ui'
import {
  EXPORT_FIELDS,
  DEFAULT_EXPORT_SELECTION,
  type WorkspaceExportSelection,
} from '../../../shared/workspaceExport'
import { getExportSelection, setExportSelection } from '../lib/uiState'
import './exportDialog.css'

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

  // Restore the remembered selection each time the dialog opens (everything-on by
  // default, including newly-added fields).
  useEffect(() => {
    if (open) setSel(getExportSelection(DEFAULT_EXPORT_SELECTION))
  }, [open])

  const setField = (key: keyof WorkspaceExportSelection, checked: boolean): void =>
    setSel((p) => ({ ...p, [key]: checked }))

  const included = [
    'grid layout',
    'cells',
    'view layout',
    ...EXPORT_FIELDS.filter((f) => sel[f.key]).map((f) => f.label.toLowerCase()),
  ]

  const onExport = (): void => {
    setExportSelection(sel) // remember the choice for next time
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
        <span className="export-dialog__summary">
          Exports {included.join(', ')} to a workspace file you can reopen or share.
        </span>
        <div className="export-dialog__fields">
          {EXPORT_FIELDS.map((f) => (
            <label key={f.key} className="export-dialog__field-row">
              <Checkbox
                aria-label={f.label}
                checked={sel[f.key]}
                onCheckedChange={(c) => setField(f.key, c === true)}
              />
              <span className="export-dialog__label">
                {f.label}
                <Tooltip content={f.tooltip}>
                  <span className="export-dialog__info-icon" tabIndex={0} role="img" aria-label="More info">
                    <InfoIcon size={13} />
                  </span>
                </Tooltip>
              </span>
            </label>
          ))}
        </div>
        {sel.passwords && (
          <div className="export-dialog__warning" role="alert">
            <WarningIcon size={15} className="export-dialog__warning-icon" />
            <span>
              <b>Proxy passwords will be written in cleartext.</b> Anyone who opens this file can read
              them. Untick “Proxy passwords” to keep secrets in your system credential store (whoever
              opens it re-enters them).
            </span>
          </div>
        )}
        <span className="export-dialog__note">
          The grid layout, cells, and your view/table layout are always included. Machine-resource
          settings (memory limits, window size) are never saved.
        </span>
      </DialogContent>
    </Dialog>
  )
}
