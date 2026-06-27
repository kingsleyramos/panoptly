import { useState, useEffect } from 'react'
import { InfoIcon, WarningIcon, CheckIcon } from '../ui/icons'
import { Dialog, DialogContent, Button, Tooltip, cx } from '../ui'
import {
  EXPORT_FIELDS,
  EXPORT_GROUPS,
  DEFAULT_EXPORT_SELECTION,
  type WorkspaceExportSelection,
} from '../../../shared/workspaceExport'
import { getExportSelection, setExportSelection } from '../lib/uiState'
import type { WorkspaceDialogMode } from '../hooks/useExportDialogs'
import './exportDialog.css'

export interface ExportWorkspaceDialogProps {
  open: boolean
  onClose: () => void
  /** 'export' = shareable copy; 'saveAs' = Save As (prompts + binds the file). */
  mode?: WorkspaceDialogMode
  /** Number of cells in the workspace, for the live preview. */
  cellCount?: number
}

/**
 * Save / Export Workspace. Two grouped sections of chips choose exactly which fields
 * travel into the file (everything on by default, the choice remembered). The grid
 * layout, cells, and view/table layout always travel; proxy passwords are the one
 * security-sensitive field (cleartext warning while ticked). Shared by Export… (a
 * shareable copy) and Save As… (prompts for a path + binds it).
 */
export function ExportWorkspaceDialog({ open, onClose, mode = 'export', cellCount = 0 }: ExportWorkspaceDialogProps): JSX.Element {
  const [sel, setSel] = useState<WorkspaceExportSelection>(DEFAULT_EXPORT_SELECTION)

  // Restore the remembered selection each time the dialog opens (everything-on by
  // default, including newly-added fields).
  useEffect(() => {
    if (open) setSel(getExportSelection(DEFAULT_EXPORT_SELECTION))
  }, [open])

  const isSaveAs = mode === 'saveAs'
  const toggle = (key: keyof WorkspaceExportSelection): void =>
    setSel((p) => ({ ...p, [key]: !p[key] }))

  const fieldCount = EXPORT_FIELDS.filter((f) => sel[f.key]).length

  const onConfirm = (): void => {
    setExportSelection(sel) // remember the choice for next time
    if (isSaveAs) void window.panoptly.session.saveWorkspaceAsSelection(sel)
    else void window.panoptly.session.exportWorkspaceSelection(sel)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title={isSaveAs ? 'Save Workspace As' : 'Export Workspace'}
        width={480}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={onConfirm}>{isSaveAs ? 'Save As…' : 'Export…'}</Button>
          </>
        }
      >
        <span className="export-dialog__summary">
          {isSaveAs
            ? 'Save the workspace to a file — choose what to include below.'
            : 'Save a shareable copy — choose what to include below.'}{' '}
          Grid layout, cells, and your view/table layout always travel.
        </span>

        {EXPORT_GROUPS.map((group) => {
          const fields = EXPORT_FIELDS.filter((f) => f.group === group.id)
          if (fields.length === 0) return null
          return (
            <div key={group.id} className="export-dialog__group">
              <span className="export-dialog__group-label">{group.label}</span>
              <div className="export-dialog__chips">
                {fields.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    role="checkbox"
                    aria-checked={sel[f.key]}
                    aria-label={f.label}
                    className={cx(
                      'export-dialog__chip',
                      sel[f.key] && 'export-dialog__chip--on',
                      f.danger && sel[f.key] && 'export-dialog__chip--danger',
                    )}
                    onClick={() => toggle(f.key)}
                  >
                    <span className="export-dialog__chip-box" aria-hidden>
                      {sel[f.key] && <CheckIcon size={10} />}
                    </span>
                    {f.label}
                    <Tooltip content={f.tooltip}>
                      <span className="export-dialog__info-icon" tabIndex={0} role="img" aria-label={`About ${f.label}`}>
                        <InfoIcon size={12} />
                      </span>
                    </Tooltip>
                  </button>
                ))}
              </div>
            </div>
          )
        })}

        {sel.passwords && (
          <div className="export-dialog__warning" role="alert">
            <WarningIcon size={15} className="export-dialog__warning-icon" />
            <span>
              <b>Proxy passwords will be written in cleartext.</b> Anyone who opens this file can read
              them. Untick “Passwords” to keep secrets in your system credential store (whoever opens
              it re-enters them).
            </span>
          </div>
        )}

        <div className="export-dialog__preview">
          Preview: <b>{cellCount} {cellCount === 1 ? 'cell' : 'cells'} × {fieldCount} {fieldCount === 1 ? 'field' : 'fields'}</b>
        </div>
        <span className="export-dialog__note">
          Machine-resource settings (memory limits, window size) are never saved.
        </span>
      </DialogContent>
    </Dialog>
  )
}
