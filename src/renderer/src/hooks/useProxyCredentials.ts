import { useCallback, useEffect, useState } from 'react'
import { startupNoticeToasts } from '../lib/startupNotices'
import { toast } from '../toast/Toaster'
import type { ProxyCredNeed } from '../../../shared/types'

export interface ProxyCredentials {
  /** Proxies whose password isn't on this machine (after a shared-file restore). */
  credNeeds: ProxyCredNeed[]
  /** Dismiss the re-enter-credentials prompt. */
  clearCredNeeds: () => void
  /** True when the OS has no credential store (re-entered passwords won't persist). */
  credStoreUnavailable: boolean
}

/**
 * Proxy-credential availability, surfaced in the missing-creds dialog. After a
 * restore, main reports proxies whose password isn't on this machine (a shared
 * file); and on boot we learn whether the OS credential store exists, plus any
 * one-time startup toasts (e.g. a settings file that had to be reset).
 */
export function useProxyCredentials(): ProxyCredentials {
  const [credNeeds, setCredNeeds] = useState<ProxyCredNeed[]>([])
  const [credStoreUnavailable, setCredStoreUnavailable] = useState(false)

  useEffect(() => window.panoptly.on.proxyMissingCreds((needs) => setCredNeeds(needs)), [])

  // Surface otherwise-silent boot conditions: a settings file that was reset
  // because it couldn't be read (a one-time toast), and a missing OS credential
  // store (held in state, shown contextually in the missing-creds dialog).
  useEffect(() => {
    window.panoptly
      .getStartupNotices()
      .then((n) => {
        setCredStoreUnavailable(n.credStoreUnavailable)
        for (const t of startupNoticeToasts(n))
          toast[t.kind](t.message, t.description ? { description: t.description } : undefined)
      })
      .catch(() => {})
  }, [])

  return { credNeeds, clearCredNeeds: useCallback(() => setCredNeeds([]), []), credStoreUnavailable }
}
