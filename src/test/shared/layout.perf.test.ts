/**
 * Performance regression tests for computeLayout.
 * These verify that the layout function stays fast even at large grid sizes.
 * They don't assert correctness (the unit tests do that) — only timing.
 */
import { describe, it, expect } from 'vitest'
import { computeLayout, defaultWeights } from '../../shared/layout'

describe('computeLayout performance', () => {
  it('completes a 10×30 grid (300 cells) in under 5ms', () => {
    const cols = defaultWeights(30)
    const rows = defaultWeights(10)
    const start = performance.now()
    for (let i = 0; i < 100; i++) {
      computeLayout(cols, rows, 4, 1400, 900)
    }
    const avg = (performance.now() - start) / 100
    // 100 iterations averaged — each should be well under 5ms
    expect(avg).toBeLessThan(5)
  })

  it('produces exactly rows×cols rects for any grid size', () => {
    const sizes = [[1,1],[2,3],[5,6],[10,30]]
    sizes.forEach(([r, c]) => {
      const rects = computeLayout(defaultWeights(c), defaultWeights(r), 4, 1400, 900)
      expect(rects).toHaveLength(r * c)
    })
  })
})
