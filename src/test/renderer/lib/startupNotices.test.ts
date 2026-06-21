import { describe, it, expect } from 'vitest'
import { startupNoticeToasts } from '../../../renderer/src/lib/startupNotices'

// N23 — a corrupt settings reset and a missing OS credential store are both
// silent today; map each boot condition to a clear toast. The user-facing
// strings (and the N33 "no 'keychain' trademark" rule) are the regression-prone
// part, so they're pinned here.
describe('startupNoticeToasts (N23 — surface silent boot conditions)', () => {
  it('is empty when nothing is wrong', () => {
    expect(startupNoticeToasts({ settingsReset: false, credStoreUnavailable: false })).toEqual([])
  })

  it('warns when the settings file was unreadable and reset', () => {
    const t = startupNoticeToasts({ settingsReset: true, credStoreUnavailable: false })
    expect(t).toHaveLength(1)
    expect(t[0].message).toMatch(/settings file was unreadable/i)
  })

  // The "no credential store" case is intentionally NOT a startup toast (it
  // nagged every launch + blocked the bottom dock); it's surfaced in the
  // MissingCredsDialog instead. So it adds nothing to the startup toasts.
  it('does not emit a startup toast for a missing credential store', () => {
    expect(startupNoticeToasts({ settingsReset: false, credStoreUnavailable: true })).toEqual([])
  })

  it('emits only the settings-reset toast when both conditions hold', () => {
    const t = startupNoticeToasts({ settingsReset: true, credStoreUnavailable: true })
    expect(t).toHaveLength(1)
    expect(t[0].message).toMatch(/settings file was unreadable/i)
  })
})
