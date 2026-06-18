import { describe, it, expect } from 'vitest'
import {
  computeViewportEmulation,
  clampViewportWidth,
  VIEWPORT_MIN,
  VIEWPORT_MAX,
} from '../../shared/emulation'

describe('computeViewportEmulation', () => {
  it('shrinks a wide desktop viewport to fit a smaller cell', () => {
    const r = computeViewportEmulation(1440, 480, 800)
    expect(r).not.toBeNull()
    expect(r!.width).toBe(1440)
    expect(r!.scale).toBeCloseTo(480 / 1440, 5) // 0.3333…
    // emulated height fills the cell once scaled back down
    expect(r!.height).toBe(Math.round(800 / (480 / 1440))) // 2400
  })

  it('caps scale at 1 — never magnifies when the cell is wider than the viewport', () => {
    const r = computeViewportEmulation(1280, 1600, 900)
    expect(r!.scale).toBe(1)
    expect(r!.height).toBe(900)
    expect(r!.width).toBe(1280)
  })

  it('returns null when no viewport is requested', () => {
    expect(computeViewportEmulation(0, 480, 800)).toBeNull()
    expect(computeViewportEmulation(-100, 480, 800)).toBeNull()
  })

  it('returns null when the cell has no area', () => {
    expect(computeViewportEmulation(1440, 0, 800)).toBeNull()
    expect(computeViewportEmulation(1440, 480, 0)).toBeNull()
  })

  it('rounds the emulated width', () => {
    expect(computeViewportEmulation(1440.6, 500, 500)!.width).toBe(1441)
  })
})

describe('clampViewportWidth', () => {
  it('passes 0 / non-positive through as auto', () => {
    expect(clampViewportWidth(0)).toBe(0)
    expect(clampViewportWidth(-5)).toBe(0)
    expect(clampViewportWidth(NaN)).toBe(0)
  })
  it('clamps to the supported range', () => {
    expect(clampViewportWidth(100)).toBe(VIEWPORT_MIN)
    expect(clampViewportWidth(99999)).toBe(VIEWPORT_MAX)
    expect(clampViewportWidth(1440)).toBe(1440)
  })
})
