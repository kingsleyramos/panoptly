import { useEffect } from 'react'
import { startupNoticeToasts } from '../lib/startupNotices'
import { toast } from '../notifications/store'

/**
 * Fire the one-time boot toasts on first mount (e.g. a settings file that had to
 * be reset to defaults). DLG-08 removed the proxy-credential notices — passwords
 * now live in the workspace file, so there is no keychain to be missing/reset.
 */
export function useStartupNotices(): void {
  useEffect(() => {
    window.panoptly
      .getStartupNotices()
      .then((n) => {
        for (const t of startupNoticeToasts(n))
          toast[t.kind](t.message, t.description ? { description: t.description } : undefined)
      })
      .catch(() => {})
  }, [])
}
