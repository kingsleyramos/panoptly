import { Dialog, DialogContent, Button } from '../ui'
import s from './resetGridDialog.module.css'

export interface ResetGridDialogProps {
  open: boolean
  /** How many cells exist now (for the confirm copy). */
  cellCount: number
  onConfirm: () => void
  onClose: () => void
}

/** Confirm before resetting the grid to a blank workspace (closes every cell).
 *  Reached from the Launch button's chevron menu — destructive + irreversible. */
export function ResetGridDialog({ open, cellCount, onConfirm, onClose }: ResetGridDialogProps): JSX.Element {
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
        <p className={s['reset-grid-dialog__text']}>
          This closes{' '}
          <strong className={s['reset-grid-dialog__emphasis']}>
            {cellCount === 0 ? 'every cell' : `all ${cellCount} cell${cellCount !== 1 ? 's' : ''}`}
          </strong>{' '}
          and empties the grid. This can&apos;t be undone. Nothing else changes — your workspace name,
          settings, parked cells, and saved sessions are untouched.
        </p>
      </DialogContent>
    </Dialog>
  )
}
