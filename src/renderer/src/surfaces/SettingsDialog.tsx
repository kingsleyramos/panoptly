import * as React from 'react'
import {
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Field,
  Input,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components'
import { Dismiss24Regular } from '@fluentui/react-icons'

export interface SettingsDialogProps {
  open: boolean
  ipEchoUrl: string
  defaultIpEchoUrl: string
  onIpEchoUrlChange: (v: string) => void
  /** Persist + close (handled by the container). */
  onSave: () => void
  /** Dismiss without saving — also fires on Escape / backdrop / close button. */
  onClose: () => void
}

const useStyles = makeStyles({
  surface: { maxWidth: '460px' },
  hint: {
    display: 'block',
    marginTop: tokens.spacingVerticalS,
    color: tokens.colorNeutralForeground3,
    lineHeight: tokens.lineHeightBase200,
  },
  mono: { fontFamily: tokens.fontFamilyMonospace },
})

/**
 * IP Echo endpoint configuration. The container (`App`) owns the value and the
 * cell-visibility side effects; this surface is purely presentational so the
 * dialog stays a thin, reusable Fluent shell.
 */
export function SettingsDialog({
  open,
  ipEchoUrl,
  defaultIpEchoUrl,
  onIpEchoUrlChange,
  onSave,
  onClose,
}: SettingsDialogProps): JSX.Element {
  const styles = useStyles()

  return (
    <Dialog
      open={open}
      onOpenChange={(_e, d) => {
        if (!d.open) onClose()
      }}
    >
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle
            action={
              <Button
                appearance="subtle"
                aria-label="Close"
                icon={<Dismiss24Regular />}
                onClick={onClose}
              />
            }
          >
            Settings
          </DialogTitle>

          <DialogContent>
            <Field label="IP Echo URL">
              <Input
                value={ipEchoUrl}
                input={{ className: styles.mono }}
                onChange={(_e, d) => onIpEchoUrlChange(d.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSave()
                  if (e.key === 'Escape') onClose()
                }}
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
              />
            </Field>
            <Text size={200} className={styles.hint}>
              Fetched through each cell&apos;s proxy to verify its exit IP. The
              endpoint must return JSON containing an <code>ip</code> field.
            </Text>
          </DialogContent>

          <DialogActions>
            <Button appearance="subtle" onClick={() => onIpEchoUrlChange(defaultIpEchoUrl)}>
              Reset to default
            </Button>
            <Button appearance="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button appearance="primary" onClick={onSave}>
              Save
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
