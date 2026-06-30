import { describe, it, expect } from 'vitest'
import { startupNoticeToasts } from '../startupNotices'

// a corrupt settings reset and a missing OS credential store are both
// silent today; map each boot condition to a clear toast. The user-facing
// strings (and the N33 "no 'keychain' trademark" rule) are the regression-prone
// part, so they're pinned here.
const none: Parameters<typeof startupNoticeToasts>[0] = {
  settingsReset: false,
  credStoreUnavailable: false,
  credsReset: false,
}

describe('startupNoticeToasts (N23 — surface silent boot conditions)', () => {
  it('is empty when nothing is wrong', () => {
    expect(startupNoticeToasts(none)).toEqual([])
  })

  it('warns when the settings file was unreadable and reset', () => {
    const t = startupNoticeToasts({ ...none, settingsReset: true })
    expect(t).toHaveLength(1)
    expect(t[0].message).toMatch(/settings file was unreadable/i)
  })

  // The "no credential store" case is intentionally NOT a startup toast (it
  // nagged every launch + blocked the bottom dock); it's surfaced in the
  // MissingCredsDialog instead. So it adds nothing to the startup toasts.
  it('does not emit a startup toast for a missing credential store', () => {
    expect(startupNoticeToasts({ ...none, credStoreUnavailable: true })).toEqual([])
  })

  it('emits only the settings-reset toast when both conditions hold', () => {
    const t = startupNoticeToasts({ ...none, settingsReset: true, credStoreUnavailable: true })
    expect(t).toHaveLength(1)
    expect(t[0].message).toMatch(/settings file was unreadable/i)
  })

  it('emits an error toast when the credential blob was corrupt (L-5)', () => {
    const t = startupNoticeToasts({ ...none, credsReset: true })
    expect(t).toHaveLength(1)
    expect(t[0].kind).toBe('error')
    expect(t[0].message).toMatch(/proxy passwords could not be read/i)
  })

  it('emits both toasts when settings and creds both reset', () => {
    const t = startupNoticeToasts({ ...none, settingsReset: true, credsReset: true })
    expect(t).toHaveLength(2)
    expect(t.some((x) => x.message.match(/settings file/i))).toBe(true)
    expect(t.some((x) => x.message.match(/passwords could not be read/i))).toBe(true)
  })
})
