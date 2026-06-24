import { describe, it, expect } from 'vitest'
import { computeGridLayout, computeLayout } from '../../shared/layout'

const base = {
  cols: 3,
  rows: 2,
  columnWeights: [1, 1, 1],
  rowWeights: [1, 1],
  cellW: 300,
  cellH: 200,
  gap: 8,
  areaW: 900,
  areaH: 400,
  scrollLeft: 0,
  scrollTop: 0,
}

describe('computeGridLayout', () => {
  it('fit mode delegates to computeLayout and marks every slot visible', () => {
    const out = computeGridLayout({ ...base, mode: 'fit' })
    const expected = computeLayout(base.columnWeights, base.rowWeights, base.gap, base.areaW, base.areaH)
    expect(out.rects).toEqual(expected)
    expect(out.contentW).toBe(base.areaW)
    expect(out.contentH).toBe(base.areaH)
    expect(out.visible.every(Boolean)).toBe(true)
    expect(out.scrollLeft).toBe(0)
    expect(out.scrollTop).toBe(0)
  })

  it('horizontal mode locks column width and overflows horizontally', () => {
    // 3 cols × 300 + 2×8 gap = 916 > area 900 → scrollable sideways.
    const out = computeGridLayout({ ...base, mode: 'horizontal', areaW: 900 })
    expect(out.contentW).toBe(3 * 300 + 2 * 8)
    expect(out.contentH).toBe(base.areaH) // height fits (not locked)
    expect(out.rects[0].width).toBe(300)
    // Row height is distributed to fill the area (not the fixed 200).
    expect(out.rects[0].height).toBeGreaterThan(180)
  })

  it('clamps scroll to the content overflow', () => {
    const out = computeGridLayout({ ...base, mode: 'horizontal', scrollLeft: 99999 })
    const maxScroll = 3 * 300 + 2 * 8 - 900
    expect(out.scrollLeft).toBe(maxScroll)
    // First column is scrolled fully off the left → not visible.
    expect(out.visible[0]).toBe(false)
  })

  it('free mode locks both axes and reports two-axis overflow', () => {
    const out = computeGridLayout({ ...base, mode: 'free', areaW: 500, areaH: 300 })
    expect(out.contentW).toBe(3 * 300 + 2 * 8)
    expect(out.contentH).toBe(2 * 200 + 1 * 8)
    expect(out.rects[0]).toMatchObject({ x: 0, y: 0, width: 300, height: 200 })
    // Bottom-right cell sits outside a 500×300 viewport.
    expect(out.visible[out.visible.length - 1]).toBe(false)
  })

  it('vertical mode locks row height and fits column width', () => {
    const out = computeGridLayout({ ...base, mode: 'vertical', areaH: 300 })
    expect(out.contentH).toBe(2 * 200 + 1 * 8)
    expect(out.contentW).toBe(base.areaW)
    expect(out.rects[0].height).toBe(200)
    expect(out.rects[0].width).toBeGreaterThan(280) // ~ (900-16)/3
  })
})
