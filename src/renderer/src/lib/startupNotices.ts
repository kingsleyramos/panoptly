import type { StartupNotices } from '../../../shared/types'

export interface StartupToast {
  kind: 'warning' | 'error'
  message: string
  description?: string
}

/**
 * Boot-time toasts. Only the settings-reset case is a true startup notice
 * (rare, and it fires before any cells/parked dock exist, so it can't overlap
 * UI). The "no credential store" case is surfaced contextually instead — where
 * credentials are actually entered (MissingCredsDialog) — because an
 * unconditional startup toast nagged on every launch of a keychain-less machine
 * and, being a persistent overlay, blocked the bottom parked-cells dock.
 */
export function startupNoticeToasts(n: StartupNotices): StartupToast[] {
  const out: StartupToast[] = []
  if (n.settingsReset)
    out.push({
      kind: 'warning',
      message: 'Your settings file was unreadable — starting with defaults.',
    })
  if (n.credsReset)
    out.push({
      kind: 'error',
      message: 'Saved proxy passwords could not be read — you may need to re-enter them.',
      description: 'The credential store was corrupt or unreadable and was reset.',
    })
  return out
}
