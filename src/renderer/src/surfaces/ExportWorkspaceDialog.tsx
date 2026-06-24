import { useState, useEffect } from 'react'
import { Info } from 'lucide-react'
import { Dialog, DialogContent, Button, Checkbox, Tooltip } from '../ui'
import {
  EXPORT_FIELDS,
  DEFAULT_EXPORT_SELECTION,
  type WorkspaceExportSelection,
} from '../../../shared/workspaceExport'

export interface ExportWorkspaceDialogProps {
  open: boolean
  onClose: () => void
}

const summary: React.CSSProperties = {
  color: 'var(--dim)',
  display: 'block',
  marginBottom: 14,
  font: '12px/1.45 var(--font-ui)',
}
const fields: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 }
const fieldRow: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }
const fieldLabel: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  color: 'var(--text)',
  font: '12.5px/1.3 var(--font-ui)',
}
const infoIcon: React.CSSProperties = { display: 'inline-flex', color: 'var(--faint)', cursor: 'help' }
const note: React.CSSProperties = {
  color: 'var(--dim)',
  display: 'block',
  marginTop: 14,
  font: '12px/1.45 var(--font-ui)',
}

/**
 * C4 — Export Workspace. Tick exactly which non-secret fields travel into a
 * shareable workspace file; the grid layout + cells always travel so it can be
 * reopened, and passwords are never written to any file. Export… hands the
 * selection to main, which prompts for the destination.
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
        <span style={summary}>
          Exports {included.join(', ')} to a workspace file you can reopen or share.
        </span>
        <div style={fields}>
          {EXPORT_FIELDS.map((f) => (
            <label key={f.key} style={fieldRow}>
              <Checkbox
                aria-label={f.label}
                checked={sel[f.key]}
                onCheckedChange={(c) => setSel((p) => ({ ...p, [f.key]: c }))}
              />
              <span style={fieldLabel}>
                {f.label}
                <Tooltip content={f.tooltip}>
                  <span style={infoIcon} tabIndex={0} role="img" aria-label="More info">
                    <Info size={13} />
                  </span>
                </Tooltip>
              </span>
            </label>
          ))}
        </div>
        <span style={note}>
          The grid layout and cells are always included. Proxy passwords are never written to any file.
        </span>
      </DialogContent>
    </Dialog>
  )
}
