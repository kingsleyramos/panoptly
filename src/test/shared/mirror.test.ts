import { describe, it, expect } from 'vitest'
import {
  lerp,
  smoothingAlpha,
  stepValue,
  distance,
  CursorSmoother,
  normalize,
  denormalize,
  clamp01,
} from '../../shared/mirror'

describe('lerp', () => {
  it('interpolates and clamps t', () => {
    expect(lerp(0, 10, 0.5)).toBe(5)
    expect(lerp(0, 10, -1)).toBe(0)
    expect(lerp(0, 10, 2)).toBe(10)
  })
})

describe('smoothingAlpha', () => {
  it('is 1 (snap) when tau<=0 or hugely past the time constant', () => {
    expect(smoothingAlpha(16, 0)).toBe(1)
    expect(smoothingAlpha(1000, 10)).toBeCloseTo(1, 3)
  })
  it('is 0 when no time elapsed', () => {
    expect(smoothingAlpha(0, 90)).toBe(0)
  })
  it('is frame-rate independent: two 8ms steps ≈ one 16ms step', () => {
    const tau = 90
    const oneBig = smoothingAlpha(16, tau)
    const a = smoothingAlpha(8, tau)
    // composing two small eases should land at the same remaining fraction
    const composed = 1 - (1 - a) * (1 - a)
    expect(composed).toBeCloseTo(oneBig, 6)
  })
  it('stays within [0,1]', () => {
    expect(smoothingAlpha(16, 90)).toBeGreaterThan(0)
    expect(smoothingAlpha(16, 90)).toBeLessThan(1)
  })
})

describe('stepValue', () => {
  it('moves a fraction toward target', () => {
    expect(stepValue(0, 100, 0.25)).toBe(25)
    expect(stepValue(0, 100, 1)).toBe(100)
    expect(stepValue(0, 100, 0)).toBe(0)
  })
})

describe('distance', () => {
  it('computes euclidean distance', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  })
})

describe('CursorSmoother', () => {
  it('glides toward target over frames without overshoot', () => {
    const s = new CursorSmoother({ tauMs: 90, start: { x: 0, y: 0 } })
    s.setTarget({ x: 1, y: 0 })
    let last = 0
    for (let i = 0; i < 5; i++) {
      const p = s.tick(16)
      expect(p.x).toBeGreaterThanOrEqual(last) // monotonic, never overshoots
      expect(p.x).toBeLessThanOrEqual(1)
      last = p.x
    }
    expect(last).toBeGreaterThan(0) // actually moved
  })

  it('eventually settles exactly on target (snap epsilon kills the asymptote)', () => {
    const s = new CursorSmoother({ tauMs: 90, start: { x: 0, y: 0 } })
    s.setTarget({ x: 1, y: 1 })
    for (let i = 0; i < 200; i++) s.tick(16)
    expect(s.position()).toEqual({ x: 1, y: 1 })
  })

  it('snap() jumps immediately and marks visible', () => {
    const s = new CursorSmoother({ start: { x: 0, y: 0 } })
    s.snap({ x: 0.7, y: 0.3 })
    expect(s.position()).toEqual({ x: 0.7, y: 0.3 })
    expect(s.isVisible()).toBe(true)
  })

  it('setTarget shows the cursor; hide() hides it', () => {
    const s = new CursorSmoother()
    expect(s.isVisible()).toBe(false)
    s.setTarget({ x: 0.2, y: 0.2 })
    expect(s.isVisible()).toBe(true)
    s.hide()
    expect(s.isVisible()).toBe(false)
  })

  it('a zero-dt tick does not move', () => {
    const s = new CursorSmoother({ start: { x: 0.1, y: 0.1 } })
    s.setTarget({ x: 0.9, y: 0.9 })
    expect(s.tick(0)).toEqual({ x: 0.1, y: 0.1 })
  })

  it('isSettled tracks whether motion remains (drives idle rAF suspension)', () => {
    const s = new CursorSmoother({ tauMs: 90, start: { x: 0, y: 0 } })
    expect(s.isSettled()).toBe(true) // starts at rest
    s.setTarget({ x: 1, y: 1 })
    expect(s.isSettled()).toBe(false) // motion pending
    for (let i = 0; i < 200; i++) s.tick(16)
    expect(s.isSettled()).toBe(true) // arrived
    s.snap({ x: 0.2, y: 0.2 })
    expect(s.isSettled()).toBe(true) // snap lands immediately
  })
})

describe('normalize / denormalize / clamp01', () => {
  it('round-trips', () => {
    expect(normalize(640, 1280)).toBe(0.5)
    expect(denormalize(0.5, 1280)).toBe(640)
  })
  it('is divide-by-zero safe', () => {
    expect(normalize(640, 0)).toBe(0)
  })
  it('clamps to the visible surface', () => {
    expect(clamp01(-0.2)).toBe(0)
    expect(clamp01(1.4)).toBe(1)
    expect(clamp01(0.3)).toBe(0.3)
  })
})
