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

  it('warns that passwords won’t persist, using "system credential store" (never "keychain")', () => {
    const t = startupNoticeToasts({ settingsReset: false, credStoreUnavailable: true })
    expect(t).toHaveLength(1)
    const text = (t[0].message + ' ' + (t[0].description ?? '')).toLowerCase()
    expect(text).toContain('system credential store')
    expect(text).not.toContain('keychain') // N33 — Apple trademark, wrong on Windows
  })

  it('surfaces both notices at once', () => {
    expect(startupNoticeToasts({ settingsReset: true, credStoreUnavailable: true })).toHaveLength(2)
  })
})
