import type { StartupNotices } from '../../../shared/types'

export interface StartupToast {
  kind: 'warning' | 'error'
  message: string
  description?: string
}

/**
 * N23 — boot-time toasts. Only the settings-reset case is a true startup notice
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
  return out
}
