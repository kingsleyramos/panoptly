import { useState } from 'react'
import { Dialog, DialogContent, Button, Input } from '../ui'
import type { ProxyCredNeed } from '../../../shared/types'
import s from './missingCredsDialog.module.css'

export interface MissingCredsDialogProps {
  /** Proxies (host:port:user) whose password isn't on this machine. Empty = closed. */
  needs: ProxyCredNeed[]
  /** No OS credential store available: re-entered passwords won't persist, so warn here. */
  credStoreUnavailable?: boolean
  onClose: () => void
}

const keyOf = (n: ProxyCredNeed): string => `${n.host}:${n.port}:${n.username}`

/**
 * Prompt to re-enter proxy passwords after opening a shared workspace. Shared
 * workspace files carry proxy endpoints but never the password (it lives in the
 * OS keychain), so on a new machine the secret is absent. Entering it here stores
 * it in this machine's keychain; skipping leaves the cells parked until you add it.
 */
export function MissingCredsDialog({ needs, credStoreUnavailable = false, onClose }: MissingCredsDialogProps): JSX.Element {
  const [pw, setPw] = useState<Record<string, string>>({})

  const save = async (): Promise<void> => {
    for (const n of needs) {
      const p = pw[keyOf(n)]
      if (p) await window.panoptly.proxy.setCred(n.host, n.port, n.username, p)
    }
    onClose()
  }

  return (
    <Dialog open={needs.length > 0} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Re-enter proxy passwords"
        width={520}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Skip</Button>
            <Button
              variant="primary"
              disabled={!needs.some((n) => (pw[keyOf(n)] ?? '').length > 0)}
              onClick={() => void save()}
            >
              Save passwords
            </Button>
          </>
        }
      >
        <span className={s['missing-creds__lede']}>
          This workspace uses {needs.length} authenticated prox
          {needs.length === 1 ? 'y' : 'ies'} whose password isn&apos;t stored on
          this machine. Enter {needs.length === 1 ? 'it' : 'them'} to use these
          cells — or skip and add later (the cells stay parked until then).
        </span>
        {credStoreUnavailable && (
          <span className={s['missing-creds__no-store']}>
            No system credential store is available on this device, so any
            password you enter here is kept only for this session — it won&apos;t
            persist after you quit.
          </span>
        )}
        {needs.map((n) => (
          <div key={keyOf(n)} className={s['missing-creds__row']}>
            <span className={s['missing-creds__endpoint']} title={`${n.username}@${n.host}:${n.port}`}>
              {n.username}@{n.host}:{n.port}
            </span>
            <Input
              type="password"
              placeholder="Password"
              aria-label={`Password for ${n.username}@${n.host}:${n.port}`}
              value={pw[keyOf(n)] ?? ''}
              onChange={(e) => setPw((sx) => ({ ...sx, [keyOf(n)]: e.target.value }))}
            />
          </div>
        ))}
      </DialogContent>
    </Dialog>
  )
}
