import { describe, it, expect } from 'vitest'
import { densityMetrics, densityVars } from '../density'
import type { CellDensity } from '../density'

describe('densityMetrics', () => {
  it('returns distinct metrics for each known density', () => {
    const compact = densityMetrics('compact')
    const cozy = densityMetrics('cozy')
    const roomy = densityMetrics('roomy')
    expect(compact.chromeH).toBeLessThan(cozy.chromeH)
    expect(cozy.chromeH).toBeLessThan(roomy.chromeH)
  })

  it('falls back to cozy for an unknown density', () => {
    const cozy = densityMetrics('cozy')
    const unknown = densityMetrics('unknown' as CellDensity)
    expect(unknown).toEqual(cozy)
  })
})

describe('densityVars', () => {
  const EXPECTED_KEYS = [
    '--cell-header-h',
    '--cell-footer-h',
    '--cell-name-font',
    '--cell-header-pad',
    '--cell-footer-font',
    '--table-row-h',
    '--table-font',
    '--table-head-font',
  ]

  it('emits all required CSS custom properties', () => {
    const vars = densityVars('cozy')
    for (const key of EXPECTED_KEYS) {
      expect(vars).toHaveProperty(key)
    }
  })

  it('values are px strings matching the metrics', () => {
    const m = densityMetrics('compact')
    const vars = densityVars('compact')
    expect(vars['--cell-header-h']).toBe(`${m.chromeH}px`)
    expect(vars['--cell-footer-h']).toBe(`${m.footerH}px`)
    expect(vars['--table-row-h']).toBe(`${m.tableRowH}px`)
  })

  it('uses cozy metrics when density is unknown', () => {
    const cozy = densityVars('cozy')
    const unknown = densityVars('unknown' as CellDensity)
    expect(unknown).toEqual(cozy)
  })
})
