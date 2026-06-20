import { describe, it, expect } from 'vitest'
import { throttleRateFor, ACTIVE_CPU_RATE, THROTTLED_CPU_RATE } from '../../shared/throttle'

// #45 — throttle decides a CDP CPU multiplier per cell (the lever that actually
// works on visible renderers; setFrameRate is offscreen-only).
describe('throttleRateFor', () => {
  it('runs every cell at full speed when the toggle is off', () => {
    expect(throttleRateFor({ enabled: false, mirror: false, activeSlot: 0, cellSlot: 1 })).toBe(ACTIVE_CPU_RATE)
  })

  it('throttles idle cells but keeps the active (hovered/soloed) cell full-speed', () => {
    expect(throttleRateFor({ enabled: true, mirror: false, activeSlot: 2, cellSlot: 2 })).toBe(ACTIVE_CPU_RATE)
    expect(throttleRateFor({ enabled: true, mirror: false, activeSlot: 2, cellSlot: 5 })).toBe(THROTTLED_CPU_RATE)
  })

  it('throttles all cells when none is active (nothing hovered/soloed)', () => {
    expect(throttleRateFor({ enabled: true, mirror: false, activeSlot: null, cellSlot: 0 })).toBe(THROTTLED_CPU_RATE)
  })

  it('pauses throttling entirely while mirroring (followers stay glassy)', () => {
    expect(throttleRateFor({ enabled: true, mirror: true, activeSlot: 0, cellSlot: 9 })).toBe(ACTIVE_CPU_RATE)
  })

  it('uses a multiplier > 1 for the throttled rate', () => {
    expect(THROTTLED_CPU_RATE).toBeGreaterThan(1)
  })
})
