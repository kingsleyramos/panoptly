import { describe, it, expect } from 'vitest'
import { deviceBadgeVisible } from '../deviceBadge'

describe('deviceBadgeVisible', () => {
  it('hides the badge when there is no per-cell override', () => {
    expect(deviceBadgeVisible(undefined, 'off')).toBe(false)
    expect(deviceBadgeVisible(undefined, 'desktop')).toBe(false)
    expect(deviceBadgeVisible(undefined, 'mobile')).toBe(false)
  })

  it('hides the badge when the override MATCHES the global mode (the redundant case)', () => {
    // Pinning Desktop while the global is already Desktop renders like every
    // sibling — no badge, or it would just repeat the toolbar's global mode.
    expect(deviceBadgeVisible('desktop', 'desktop')).toBe(false)
    expect(deviceBadgeVisible('mobile', 'mobile')).toBe(false)
    expect(deviceBadgeVisible('off', 'off')).toBe(false)
  })

  it('shows the badge when the override DIFFERS from the global mode', () => {
    expect(deviceBadgeVisible('mobile', 'desktop')).toBe(true)
    expect(deviceBadgeVisible('desktop', 'mobile')).toBe(true)
    // Global "Auto" (off): any explicit pin differs and disambiguates.
    expect(deviceBadgeVisible('desktop', 'off')).toBe(true)
    expect(deviceBadgeVisible('mobile', 'off')).toBe(true)
  })
})
