import { describe, it, expect } from 'vitest'
import { GRID_PRESETS, gridShortcut } from '../../../renderer/src/lib/gridPresets'

describe('GRID_PRESETS', () => {
  it('is non-empty', () => {
    expect(GRID_PRESETS.length).toBeGreaterThan(0)
  })

  it('every preset has a label, rows, cols, and description', () => {
    GRID_PRESETS.forEach(p => {
      expect(p.label).toBeTruthy()
      expect(p.rows).toBeGreaterThan(0)
      expect(p.cols).toBeGreaterThan(0)
      expect(p.description).toBeTruthy()
    })
  })

  it('label matches rows×cols', () => {
    GRID_PRESETS.forEach(p => {
      expect(p.label).toBe(`${p.rows}×${p.cols}`)
    })
  })

  it('presets are ordered by ascending cell count', () => {
    const counts = GRID_PRESETS.map(p => p.rows * p.cols)
    for (let i = 1; i < counts.length; i++) {
      expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1])
    }
  })

  it('no two presets have the same rows×cols combination', () => {
    const keys = GRID_PRESETS.map(p => `${p.rows}x${p.cols}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('has exactly one preset tagged "default"', () => {
    const defaults = GRID_PRESETS.filter(p => p.tag === 'default')
    expect(defaults).toHaveLength(1)
  })

  it('the default preset is 2×3', () => {
    const def = GRID_PRESETS.find(p => p.tag === 'default')!
    expect(def.rows).toBe(2)
    expect(def.cols).toBe(3)
  })

  // #25 — surface the Grid-menu accelerators (Ctrl+1/2/3/6) on the popover
  // presets. The mapping must match the main-process menu accelerators.
  it('maps the accelerated grid sizes to their Ctrl+N shortcut', () => {
    expect(gridShortcut(1, 1)).toBe('Ctrl+1')
    expect(gridShortcut(2, 3)).toBe('Ctrl+2')
    expect(gridShortcut(3, 4)).toBe('Ctrl+3')
    expect(gridShortcut(5, 6)).toBe('Ctrl+6')
  })

  it('returns undefined for grid sizes without an accelerator', () => {
    expect(gridShortcut(1, 2)).toBeUndefined()
    expect(gridShortcut(4, 5)).toBeUndefined()
  })

  it('all rows and cols are positive integers', () => {
    GRID_PRESETS.forEach(p => {
      expect(Number.isInteger(p.rows)).toBe(true)
      expect(Number.isInteger(p.cols)).toBe(true)
    })
  })
})
