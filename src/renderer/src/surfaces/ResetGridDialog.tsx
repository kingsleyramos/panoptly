import { Dialog, DialogContent, Button } from '../ui'
import './resetGridDialog.css'

export interface ResetGridDialogProps {
  open: boolean
  /** How many cells exist now (for the confirm copy). */
  cellCount: number
  /** How many of those are parked (their saved sessions are also destroyed). */
  parkedCount: number
  onConfirm: () => void
  onClose: () => void
}

/** Confirm before resetting the grid to a blank workspace (closes every cell,
 *  parked cells included — their saved sessions are destroyed too).
 *  Reached from the Launch button's chevron menu — destructive + irreversible. */
export function ResetGridDialog({ open, cellCount, parkedCount, onConfirm, onClose }: ResetGridDialogProps): JSX.Element {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Reset grid?"
        width={440}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="danger" onClick={onConfirm}>Reset grid</Button>
          </>
        }
      >
        <p className="reset-grid-dialog__text">
          This closes{' '}
          <strong className="reset-grid-dialog__emphasis">
            {cellCount === 0 ? 'every cell' : `all ${cellCount} cell${cellCount !== 1 ? 's' : ''}`}
          </strong>
          {parkedCount > 0 && (
            <>
              , including <strong className="reset-grid-dialog__emphasis">{parkedCount} parked</strong> — their saved
              sessions are deleted
            </>
          )}
          , and empties the grid. This can&apos;t be undone. Your workspace name, app settings, and saved
          workspace <em>files</em> are untouched.
        </p>
      </DialogContent>
    </Dialog>
  )
}
