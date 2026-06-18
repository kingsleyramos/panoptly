import { describe, it, expect } from 'vitest'
import { shiftWeights } from '../../../renderer/src/cells/GridResizers'

describe('shiftWeights', () => {
  it('moves weight from one cell to its neighbor, preserving the pair sum', () => {
    const next = shiftWeights([1, 1, 1], 0, 0.1) // +0.1 * total(3) = +0.3
    expect(next[0]).toBeCloseTo(1.3)
    expect(next[1]).toBeCloseTo(0.7)
    expect(next[2]).toBe(1)
    expect(next[0] + next[1]).toBeCloseTo(2)
  })

  it('only touches the two adjacent cells', () => {
    expect(shiftWeights([1, 2, 3, 4], 1, 0)).toEqual([1, 2, 3, 4]) // no shift
  })

  it('clamps so a cell cannot collapse past the minimum', () => {
    const hi = shiftWeights([1, 1], 0, 0.9) // would overshoot → clamp
    expect(hi[0]).toBeCloseTo(1.85)
    expect(hi[1]).toBeCloseTo(0.15)
    const lo = shiftWeights([1, 1], 0, -0.9)
    expect(lo[0]).toBeCloseTo(0.15)
    expect(lo[1]).toBeCloseTo(1.85)
  })
})
