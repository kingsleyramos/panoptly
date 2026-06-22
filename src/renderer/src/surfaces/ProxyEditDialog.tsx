import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Input,
  Field,
  makeStyles,
} from '@fluentui/react-components'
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

const useStyles = makeStyles({
  surface: { maxWidth: '460px' },
})

/**
 * M5 — fix a failed cell's proxy without a trip to the Advanced table. Pre-filled
 * with the cell's current proxy; Save relaunches the cell through the new one.
 */
export function ProxyEditDialog({ open, slotIndex, currentProxy, onApply, onClose }: ProxyEditDialogProps): JSX.Element {
  const styles = useStyles()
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
    <Dialog open={open} onOpenChange={(_e, d) => { if (!d.open) onClose() }}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>Edit proxy (cell {slotIndex + 1})</DialogTitle>
          <DialogContent>
            <Field
              label="Proxy"
              validationState={trimmed && !valid ? 'error' : 'none'}
              validationMessage={trimmed && !valid ? 'Expected user:pass@host:port or host:port' : undefined}
              hint="Saving relaunches this cell through the new proxy."
            >
              <Input
                value={value}
                placeholder="user:pass@host:port"
                aria-label={`Proxy for cell ${slotIndex + 1}`}
                onChange={(_e, d) => setValue(d.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') apply() }}
              />
            </Field>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={onClose}>Cancel</Button>
            <Button appearance="primary" disabled={!valid} onClick={apply}>
              Save &amp; relaunch
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
