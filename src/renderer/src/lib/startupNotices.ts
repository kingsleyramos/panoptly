import type { StartupNotices } from '../../../shared/types'

export interface StartupToast {
  kind: 'warning' | 'error'
  message: string
  description?: string
}

/**
 * Boot-time toasts, fired once on first mount. Currently just the settings-reset
 * case (rare, and it fires before any cells/parked dock exist, so it can't
 * overlap UI).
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
