import { describe, it, expect } from 'vitest'
import { startupNoticeToasts } from '../startupNotices'

// A corrupt settings reset is the one silent boot condition mapped to a toast.
// (DLG-08 removed the proxy-credential store, so there's no keychain-missing /
// creds-reset case anymore.) The user-facing string is regression-prone, so pin it.
const none: Parameters<typeof startupNoticeToasts>[0] = {
  settingsReset: false,
}

describe('startupNoticeToasts', () => {
  it('is empty when nothing is wrong', () => {
    expect(startupNoticeToasts(none)).toEqual([])
  })

  it('warns when the settings file was unreadable and reset', () => {
    const t = startupNoticeToasts({ ...none, settingsReset: true })
    expect(t).toHaveLength(1)
    expect(t[0].message).toMatch(/settings file was unreadable/i)
  })
})
