import { describe, it, expect } from 'vitest'
import { GRID_PRESETS } from '../../../renderer/src/lib/gridPresets'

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

  it('all rows and cols are positive integers', () => {
    GRID_PRESETS.forEach(p => {
      expect(Number.isInteger(p.rows)).toBe(true)
      expect(Number.isInteger(p.cols)).toBe(true)
    })
  })
})
