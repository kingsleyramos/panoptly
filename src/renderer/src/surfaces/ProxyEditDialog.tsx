import { useState, useEffect } from 'react'
import { Dialog, DialogContent, Button, Input } from '../ui'
import { Field } from './fields'
import { parseProxyLine } from '../../../shared/proxyParser'

export interface ProxyEditDialogProps {
  open: boolean
  slotIndex: number
  /** The cell's current proxy line, used to pre-fill the field. */
  currentProxy: string
  /** Apply the edited proxy line — the caller relaunches the cell through it. */
  onApply: (proxyLine: string) => void
  onClose: () => void
}

/**
 * Fix a failed cell's proxy in place, without opening the full Table view.
 * Pre-filled with the cell's current proxy; Save relaunches the cell through
 * the new one.
 */
export function ProxyEditDialog({ open, slotIndex, currentProxy, onApply, onClose }: ProxyEditDialogProps): JSX.Element {
  const [value, setValue] = useState(currentProxy)
  // Re-seed whenever the dialog (re)opens, so it always reflects the live proxy.
  useEffect(() => {
    if (open) setValue(currentProxy)
  }, [open, currentProxy])

  const trimmed = value.trim()
  const valid = trimmed.length > 0 && parseProxyLine(trimmed).valid

  const apply = (): void => {
    if (!valid) return
    onApply(trimmed)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title={`Edit proxy (cell ${slotIndex + 1})`}
        width={460}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" disabled={!valid} onClick={apply}>Save &amp; relaunch</Button>
          </>
        }
      >
        <Field
          label="Proxy"
          hint="Saving relaunches this cell through the new proxy with a fresh session (cookies are cleared)."
          error={trimmed && !valid ? 'Expected user:pass@host:port or host:port' : undefined}
        >
          <Input
            mono
            value={value}
            placeholder="user:pass@host:port"
            aria-label={`Proxy for cell ${slotIndex + 1}`}
            invalid={!!trimmed && !valid}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') apply() }}
          />
        </Field>
      </DialogContent>
    </Dialog>
  )
}
