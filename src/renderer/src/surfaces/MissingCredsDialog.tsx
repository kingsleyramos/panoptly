import { useState } from 'react'
import {
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Input,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components'
import type { ProxyCredNeed } from '../../../shared/types'

export interface MissingCredsDialogProps {
  /** Proxies (host:port:user) whose password isn't on this machine. Empty = closed. */
  needs: ProxyCredNeed[]
  onClose: () => void
}

const useStyles = makeStyles({
  surface: { maxWidth: '520px' },
  lede: { color: tokens.colorNeutralForeground2, marginBottom: tokens.spacingVerticalM, display: 'block' },
  row: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalM, marginBottom: tokens.spacingVerticalS },
  endpoint: {
    flex: 1,
    minWidth: 0,
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground2,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
})

const keyOf = (n: ProxyCredNeed): string => `${n.host}:${n.port}:${n.username}`

/**
 * Prompt to re-enter proxy passwords after opening a SHARED workspace (A). Shared
 * workspace files carry proxy endpoints but never the password (it lives in the
 * OS keychain), so on a new machine the secret is absent. Entering it here stores
 * it in this machine's keychain; skipping leaves the cells parked until you add it.
 */
export function MissingCredsDialog({ needs, onClose }: MissingCredsDialogProps): JSX.Element {
  const styles = useStyles()
  const [pw, setPw] = useState<Record<string, string>>({})

  const save = async (): Promise<void> => {
    for (const n of needs) {
      const p = pw[keyOf(n)]
      if (p) await window.panoptly.proxy.setCred(n.host, n.port, n.username, p)
    }
    onClose()
  }

  return (
    <Dialog open={needs.length > 0} onOpenChange={(_e, d) => { if (!d.open) onClose() }}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>Re-enter proxy passwords</DialogTitle>
          <DialogContent>
            <Text className={styles.lede} size={200}>
              This workspace uses {needs.length} authenticated prox
              {needs.length === 1 ? 'y' : 'ies'} whose password isn&apos;t stored on
              this machine. Enter {needs.length === 1 ? 'it' : 'them'} to use these
              cells — or skip and add later (the cells stay parked until then).
            </Text>
            {needs.map((n) => (
              <div key={keyOf(n)} className={styles.row}>
                <Text className={styles.endpoint} title={`${n.username}@${n.host}:${n.port}`}>
                  {n.username}@{n.host}:{n.port}
                </Text>
                <Input
                  type="password"
                  placeholder="Password"
                  aria-label={`Password for ${n.username}@${n.host}:${n.port}`}
                  value={pw[keyOf(n)] ?? ''}
                  onChange={(_e, d) => setPw((s) => ({ ...s, [keyOf(n)]: d.value }))}
                />
              </div>
            ))}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={onClose}>Skip</Button>
            <Button
              appearance="primary"
              disabled={!needs.some((n) => (pw[keyOf(n)] ?? '').length > 0)}
              onClick={() => void save()}
            >
              Save passwords
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
