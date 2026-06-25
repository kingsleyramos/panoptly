import { describe, it, expect } from 'vitest'
import { computeGridLayout, pagesCount, scrollGutter, snapScrollable, type GridLayoutInput } from '../../shared/layout'

const base: GridLayoutInput = {
  mode: 'fit',
  dir: 'vertical',
  cols: 3,
  rows: 2,
  count: 6,
  gap: 8,
  areaW: 900,
  areaH: 400,
  page: 0,
  scroll: 0,
}
// colW = (900 - 8·2) / 3 = 294.67 ; rowH (R=2) = (400 - 8) / 2 = 196
const COLW = (900 - 8 * 2) / 3

describe('computeGridLayout — fit', () => {
  it('lays all N cells on one screen, rows auto-grow, every cell visible', () => {
    const out = computeGridLayout({ ...base, count: 6 })
    expect(out.cells).toHaveLength(6)
    expect(out.cells.every((c) => c.visible)).toBe(true)
    expect(out.cells[0].width).toBeCloseTo(COLW, 3)
    // 6 cells, 3 cols → 2 rows → rowH = (400-8)/2 = 196
    expect(out.cells[0].height).toBeCloseTo(196, 3)
    expect(out.empties).toHaveLength(0)
    expect(out.scrollable).toBe(false)
    expect(out.pageCount).toBe(1)
  })

  it('pads the trailing remainder with EMPTY pads; the lead pad sits at index === count', () => {
    const out = computeGridLayout({ ...base, count: 4 })
    expect(out.cells).toHaveLength(4)
    // 4 cells, 3 cols → 2 rows → 6 slots → 2 trailing empties at indices 4,5
    expect(out.empties.map((e) => e.index)).toEqual([4, 5])
    expect(out.leadEmptyIndex).toBe(4)
  })

  it('rows auto-grow with N (independent of the R window)', () => {
    const out = computeGridLayout({ ...base, count: 7 }) // 3 cols → 3 rows
    expect(out.cells[6].visible).toBe(true)
    // rowH = (400 - 2·8) / 3
    expect(out.cells[0].height).toBeCloseTo((400 - 2 * 8) / 3, 3)
  })
})

describe('computeGridLayout — pages', () => {
  it('shows exactly one C×R page; pageCount = ceil(N / per); off-page cells hidden', () => {
    const out = computeGridLayout({ ...base, mode: 'pages', count: 16, page: 0 })
    expect(out.pageCount).toBe(3) // ceil(16 / 6)
    expect(out.page).toBe(0)
    // page 0 = cells 0..5 visible, the rest hidden
    expect(out.cells.slice(0, 6).every((c) => c.visible)).toBe(true)
    expect(out.cells.slice(6).every((c) => !c.visible)).toBe(true)
    expect(out.scrollable).toBe(true)
  })

  it('clamps the page index and shows trailing EMPTY pads on the last page', () => {
    const out = computeGridLayout({ ...base, mode: 'pages', count: 16, page: 99 })
    expect(out.page).toBe(2) // clamped to pageCount-1
    // last page = cells 12..15 (4 real) + 2 empties (16,17)
    expect(out.cells.slice(12, 16).every((c) => c.visible)).toBe(true)
    expect(out.empties.map((e) => e.index)).toEqual([16, 17])
    expect(out.leadEmptyIndex).toBe(16)
  })

  it('horizontal direction fills column-major within the page', () => {
    const out = computeGridLayout({ ...base, mode: 'pages', dir: 'horizontal', count: 6, page: 0 })
    // local 0 → (r0,c0); local 1 → (r1,c0) for column-major (R=2 rows)
    expect(out.cells[0].y).toBeCloseTo(0, 3)
    expect(out.cells[1].y).toBeGreaterThan(0)
    expect(out.cells[1].x).toBeCloseTo(0, 3)
  })
})

describe('computeGridLayout — snap-scroll', () => {
  it('vertical derives an exact row height so R rows fill the view (zero slack)', () => {
    const out = computeGridLayout({ ...base, mode: 'scroll', dir: 'vertical', count: 10 })
    const rowH = (400 - 8) / 2 // R=2 rows fill 400 with 1 gap
    expect(out.rowH).toBeCloseTo(rowH, 6)
    // 2·rowH + 1·gap === areaH exactly
    expect(2 * out.rowH + 8).toBeCloseTo(400, 6)
    // 10 cells, 3 cols → 4 rows → content taller than the view → scrollable
    expect(out.contentH).toBeCloseTo(4 * rowH + 3 * 8, 4)
    expect(out.scrollable).toBe(true)
  })

  it('hides rows scrolled partly off-screen and clamps scroll to the overflow', () => {
    const out = computeGridLayout({ ...base, mode: 'scroll', dir: 'vertical', count: 12, scroll: 999999 })
    const maxScroll = out.contentH - 400
    expect(out.scroll).toBeCloseTo(maxScroll, 4)
    // Top row is scrolled fully above the viewport → not visible.
    expect(out.cells[0].visible).toBe(false)
  })

  it('horizontal derives an exact column width so C columns fill the view', () => {
    const out = computeGridLayout({ ...base, mode: 'scroll', dir: 'horizontal', count: 12 })
    expect(out.colW).toBeCloseTo(COLW, 6)
    expect(3 * out.colW + 2 * 8).toBeCloseTo(900, 6)
    expect(out.contentW).toBeGreaterThan(900) // 12 cells, 2 rows → 6 cols
  })
})

describe('pagesCount / snapScrollable / scrollGutter helpers', () => {
  it('pagesCount is ceil(N/per) for pages, 1 otherwise', () => {
    expect(pagesCount('pages', 16, 3, 2)).toBe(3)
    expect(pagesCount('pages', 6, 3, 2)).toBe(1)
    expect(pagesCount('fit', 99, 3, 2)).toBe(1)
    expect(pagesCount('scroll', 99, 3, 2)).toBe(1)
  })

  it('snapScrollable iff more lines than the window (area-independent)', () => {
    expect(snapScrollable('vertical', 7, 3, 2)).toBe(true) // ceil(7/3)=3 > 2 rows
    expect(snapScrollable('vertical', 6, 3, 2)).toBe(false) // ceil(6/3)=2 ≤ 2
    expect(snapScrollable('horizontal', 7, 2, 3)).toBe(true) // ceil(7/3)=3 > 2 cols
  })

  it('scrollGutter reserves thickness+gap on the scroll axis when it pages/scrolls', () => {
    // Pages (>1) → pager thickness + gap on the scroll axis.
    expect(scrollGutter('pages', 'vertical', 16, 3, 2, 34, 8, 10)).toEqual({ right: 44, bottom: 0 })
    expect(scrollGutter('pages', 'horizontal', 16, 3, 2, 34, 8, 10)).toEqual({ right: 0, bottom: 44 })
    // Snap-scroll (overflowing) → scrollbar thickness + gap.
    expect(scrollGutter('scroll', 'vertical', 99, 3, 2, 34, 8, 10)).toEqual({ right: 18, bottom: 0 })
    // Nothing reserved when it fits one screen / in Fit.
    expect(scrollGutter('pages', 'vertical', 6, 3, 2, 34, 8, 10)).toEqual({ right: 0, bottom: 0 })
    expect(scrollGutter('scroll', 'vertical', 6, 3, 2, 34, 8, 10)).toEqual({ right: 0, bottom: 0 })
    expect(scrollGutter('fit', 'vertical', 99, 3, 2, 34, 8, 10)).toEqual({ right: 0, bottom: 0 })
  })
})
