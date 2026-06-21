import type { StartupNotices } from '../../../shared/types'

export interface StartupToast {
  kind: 'warning' | 'error'
  message: string
  description?: string
}

/**
 * N23 — map boot-time conditions to user-facing toasts. A corrupt settings file
 * is reset to defaults and a missing OS credential backend silently drops
 * password persistence; neither used to tell the user anything.
 *
 * Trademark (N33): never say "keychain" (Apple mark; on Windows it's the
 * Credential Manager) — say "system credential store".
 */
export function startupNoticeToasts(n: StartupNotices): StartupToast[] {
  const out: StartupToast[] = []
  if (n.settingsReset)
    out.push({
      kind: 'warning',
      message: 'Your settings file was unreadable — starting with defaults.',
    })
  if (n.credStoreUnavailable)
    out.push({
      kind: 'warning',
      message: 'Proxy passwords won’t be saved on this device.',
      description:
        'No system credential store is available, so any passwords you enter are kept only for this session.',
    })
  return out
}
