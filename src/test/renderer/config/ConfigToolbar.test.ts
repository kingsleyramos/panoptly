import { describe, it, expect } from 'vitest'
import { filterLabel, closeAllLabel } from '../../../renderer/src/config/ConfigToolbar'

describe('filterLabel (#29 — active filter pills keep the column name)', () => {
  it('shows just the placeholder when no filter is active', () => {
    expect(filterLabel({ values: [] }, 'Proxy Status')).toBe('Proxy Status')
  })

  it('prefixes the column name on a single active value', () => {
    expect(filterLabel({ values: ['verified'] }, 'Proxy Status')).toBe('Proxy Status: verified')
  })

  it('shows placeholder + count for multiple values', () => {
    expect(filterLabel({ values: ['a', 'b'] }, 'Browser')).toBe('Browser (2)')
  })

  it('truncates a long single value but still keeps the column name', () => {
    const out = filterLabel({ values: ['x'.repeat(40)] }, 'URL', 10)
    expect(out.startsWith('URL: ')).toBe(true)
    expect(out.endsWith('…')).toBe(true)
  })
})

describe('closeAllLabel (#26 — armed Confirm-Close names the count)', () => {
  it('reads "Close All" when idle', () => {
    expect(closeAllLabel(false, 12)).toBe('Close All')
  })

  it('reads "Confirm Close (N)" when armed', () => {
    expect(closeAllLabel(true, 12)).toBe('Confirm Close (12)')
  })

  // N6 — with a filter active, label + confirm count reflect the filtered scope.
  it('names the filtered scope when a filter is active', () => {
    expect(closeAllLabel(false, 12, true, 3)).toBe('Close 3 filtered')
    expect(closeAllLabel(true, 12, true, 3)).toBe('Confirm Close (3)')
  })
})
