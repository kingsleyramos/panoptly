import { describe, it, expect } from 'vitest'
import { seedTableColumnPrefs, TABLE_COL_DEFS } from '../tableColumns'
import type { TableColumnPrefs } from '../../lib/uiState'

describe('TABLE_COL_DEFS', () => {
  it('has exactly one pinned column', () => {
    expect(TABLE_COL_DEFS.filter((c) => c.pinned)).toHaveLength(1)
  })

  it('has stat columns (ram, cpu) default-hidden', () => {
    const hiddenIds = TABLE_COL_DEFS.filter((c) => c.defaultHidden).map((c) => c.id)
    expect(hiddenIds).toContain('ram')
    expect(hiddenIds).toContain('cpu')
  })
})

describe('seedTableColumnPrefs', () => {
  const base: TableColumnPrefs = { hidden: [], widths: {}, seededStats: false }

  it('adds defaultHidden ids to the hidden list on first seed', () => {
    const result = seedTableColumnPrefs(base)
    const defaultHiddenIds = TABLE_COL_DEFS.filter((c) => c.defaultHidden).map((c) => c.id)
    for (const id of defaultHiddenIds) {
      expect(result.hidden).toContain(id)
    }
  })

  it('sets seededStats to true', () => {
    const result = seedTableColumnPrefs(base)
    expect(result.seededStats).toBe(true)
  })

  it('is idempotent: a second call returns the same prefs unchanged', () => {
    const first = seedTableColumnPrefs(base)
    const second = seedTableColumnPrefs(first)
    expect(second).toEqual(first)
  })

  it('preserves existing hidden columns', () => {
    const withExtra: TableColumnPrefs = { hidden: ['proxy'], widths: {}, seededStats: false }
    const result = seedTableColumnPrefs(withExtra)
    expect(result.hidden).toContain('proxy')
  })

  it('deduplicates already-hidden stat columns', () => {
    const alreadyHidden: TableColumnPrefs = { hidden: ['ram'], widths: {}, seededStats: false }
    const result = seedTableColumnPrefs(alreadyHidden)
    const ramCount = result.hidden.filter((id) => id === 'ram').length
    expect(ramCount).toBe(1)
  })
})
