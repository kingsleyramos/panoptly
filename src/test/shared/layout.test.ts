import { describe, it, expect } from 'vitest'
import { computeLayout, defaultWeights } from '../../shared/layout'

describe('computeLayout', () => {

  // ── Basic even grids ────────────────────────────────────────────────────

  describe('even grids with defaultWeights', () => {
    it('produces the correct number of rects for a 2×3 grid', () => {
      const rects = computeLayout([1,1,1], [1,1], 0, 300, 200)
      expect(rects).toHaveLength(6)
    })

    it('produces the correct number of rects for a 1×1 grid', () => {
      const rects = computeLayout([1], [1], 0, 300, 200)
      expect(rects).toHaveLength(1)
    })

    it('fills the full available area with no gap', () => {
      const rects = computeLayout([1,1], [1,1], 0, 200, 100)
      // Total of all widths per row should equal availableWidth
      const row0widths = [rects[0].width, rects[1].width]
      expect(row0widths.reduce((a, b) => a + b, 0)).toBe(200)
      // Total of all heights per col should equal availableHeight
      const col0heights = [rects[0].height, rects[2].height]
      expect(col0heights.reduce((a, b) => a + b, 0)).toBe(100)
    })

    it('all rects in an even grid have the same width', () => {
      const rects = computeLayout([1,1,1], [1,1], 0, 300, 200)
      const widths = rects.map(r => r.width)
      expect(new Set(widths).size).toBe(1)
    })

    it('all rects in an even grid have the same height', () => {
      const rects = computeLayout([1,1,1], [1,1], 0, 300, 200)
      const heights = rects.map(r => r.height)
      expect(new Set(heights).size).toBe(1)
    })

    it('first rect starts at (0, 0)', () => {
      const rects = computeLayout([1,1], [1,1], 0, 200, 100)
      expect(rects[0].x).toBe(0)
      expect(rects[0].y).toBe(0)
    })
  })

  // ── Gap handling ─────────────────────────────────────────────────────────

  describe('gap handling', () => {
    it('reduces usable area by (cols-1)*gap horizontally', () => {
      // 3 equal cols, gap=10, 300px → usable = 280 → each col = Math.round(280/3) = 93
      // Note: Math.round distributes 279 not 280 (3×93=279); rounding loss is known behavior.
      const rects = computeLayout([1,1,1], [1], 10, 300, 100)
      const totalWidth = rects.reduce((sum, r) => sum + r.width, 0)
      // Allow up to (numCols - 1) px of rounding loss
      expect(totalWidth).toBeGreaterThanOrEqual(278)
      expect(totalWidth).toBeLessThanOrEqual(280)
    })

    it('offsets rects by the gap', () => {
      const rects = computeLayout([1,1], [1], 20, 200, 100)
      // rect[1].x should be rect[0].x + rect[0].width + gap
      expect(rects[1].x).toBe(rects[0].x + rects[0].width + 20)
    })

    it('stacks rows with gap offset', () => {
      const rects = computeLayout([1], [1,1], 10, 100, 200)
      // row 1 starts after row 0 + gap
      expect(rects[1].y).toBe(rects[0].y + rects[0].height + 10)
    })

    it('handles zero gap correctly', () => {
      const rects = computeLayout([1,1], [1,1], 0, 100, 100)
      expect(rects[1].x).toBe(rects[0].x + rects[0].width)
    })
  })

  // ── Custom weights ────────────────────────────────────────────────────────

  describe('custom weights', () => {
    it('divides space proportionally for [2,1] column weights', () => {
      const rects = computeLayout([2,1], [1], 0, 300, 100)
      // Col 0 should be ~200px, col 1 ~100px
      expect(rects[0].width).toBe(200)
      expect(rects[1].width).toBe(100)
    })

    it('divides space proportionally for [1,3] row weights', () => {
      const rects = computeLayout([1], [1,3], 0, 100, 400)
      expect(rects[0].height).toBe(100)
      expect(rects[1].height).toBe(300)
    })

    it('handles unequal weights across both axes', () => {
      // 2 cols [1,2], 2 rows [1,1], 300x200, no gap
      const rects = computeLayout([1,2], [1,1], 0, 300, 200)
      expect(rects[0].width).toBe(100)   // 1/3 of 300
      expect(rects[1].width).toBe(200)   // 2/3 of 300
      expect(rects[0].height).toBe(100)  // equal rows
    })
  })

  // ── Edge / guard cases ────────────────────────────────────────────────────

  describe('edge and guard cases', () => {
    it('returns empty array when cols is 0', () => {
      expect(computeLayout([], [1,1], 0, 300, 200)).toHaveLength(0)
    })

    it('returns empty array when rows is 0', () => {
      expect(computeLayout([1,1], [], 0, 300, 200)).toHaveLength(0)
    })

    it('returns empty array when availableWidth is 0', () => {
      expect(computeLayout([1,1], [1], 0, 0, 100)).toHaveLength(0)
    })

    it('returns empty array when availableHeight is 0', () => {
      expect(computeLayout([1], [1,1], 0, 100, 0)).toHaveLength(0)
    })

    it('produces rects with positive dimensions for small area', () => {
      const rects = computeLayout([1,1,1], [1,1], 0, 60, 40)
      rects.forEach(r => {
        expect(r.width).toBeGreaterThan(0)
        expect(r.height).toBeGreaterThan(0)
      })
    })
  })
})

// ── defaultWeights ────────────────────────────────────────────────────────────

describe('defaultWeights', () => {
  it('returns an array of all 1s', () => {
    expect(defaultWeights(5)).toEqual([1,1,1,1,1])
  })

  it('returns empty array for count 0', () => {
    expect(defaultWeights(0)).toHaveLength(0)
  })

  it('returns a single 1 for count 1', () => {
    expect(defaultWeights(1)).toEqual([1])
  })
})
