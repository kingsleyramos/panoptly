import type { ReactNode } from 'react'
import { Dialog, DialogContent, Button } from '../ui'

export interface ConfirmDialogProps {
  open: boolean
  /** Dialog heading, phrased as a question (e.g. "Close cells?"). */
  title: string
  /** The confirm button's label — say what happens, with the count ("Close 6"). */
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
  /** The body — one or two short sentences on what is destroyed + reversibility. */
  children: ReactNode
  /** Red confirm button for irreversible/destructive actions (the default). */
  destructive?: boolean
  width?: number
}

/**
 * The app's one destructive-confirm surface (SEL-01 / COMP-01). A single shell
 * — Cancel + a labelled action button — so every "are you sure?" reads the same
 * (Reset grid, bulk Close, …) instead of each rolling its own. Callers supply
 * the count-bearing copy; this owns only the frame and the button policy.
 */
export function ConfirmDialog({
  open,
  title,
  confirmLabel,
  onConfirm,
  onClose,
  children,
  destructive = true,
  width = 440,
}: ConfirmDialogProps): JSX.Element {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title={title}
        width={width}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button>
          </>
        }
      >
        {children}
      </DialogContent>
    </Dialog>
  )
}
