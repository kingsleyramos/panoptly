import { describe, it, expect, beforeEach } from 'vitest'
import {
  pushRecentUrl,
  getRecentUrls,
  setLastGrid,
  getLastGrid,
  setPanelOpen,
  getPanelOpen,
  getTableColumns,
  setTableColumns,
} from '../../../renderer/src/lib/uiState'

beforeEach(() => localStorage.clear())

describe('pushRecentUrl', () => {
  it('inserts most-recent-first and dedups', () => {
    pushRecentUrl('https://a.com')
    pushRecentUrl('https://b.com')
    pushRecentUrl('https://a.com') // moves a back to the front
    expect(getRecentUrls()).toEqual(['https://a.com', 'https://b.com'])
  })

  it('caps the list length', () => {
    for (let i = 0; i < 30; i++) pushRecentUrl(`https://x${i}.com`)
    expect(getRecentUrls()).toHaveLength(20)
    expect(getRecentUrls()[0]).toBe('https://x29.com')
  })

  it('ignores blank input', () => {
    pushRecentUrl('   ')
    expect(getRecentUrls()).toEqual([])
  })
})

describe('last grid', () => {
  it('round-trips', () => {
    setLastGrid(3, 4)
    expect(getLastGrid()).toEqual({ rows: 3, cols: 4 })
  })

  it('returns null when unset', () => {
    expect(getLastGrid()).toBeNull()
  })
})

describe('panel open', () => {
  it('round-trips and falls back to the provided default', () => {
    expect(getPanelOpen(true)).toBe(true)
    setPanelOpen(false)
    expect(getPanelOpen(true)).toBe(false)
  })
})

describe('table columns', () => {
  it('defaults to nothing hidden and no custom widths', () => {
    expect(getTableColumns()).toEqual({ hidden: [], widths: {} })
  })

  it('round-trips hidden columns + widths', () => {
    setTableColumns({ hidden: ['proxy', 'browser'], widths: { url: 320 } })
    expect(getTableColumns()).toEqual({ hidden: ['proxy', 'browser'], widths: { url: 320 } })
  })

  it('round-trips custom order and the seededStats marker', () => {
    setTableColumns({ hidden: [], widths: {}, order: ['url', 'proxy'], seededStats: true })
    expect(getTableColumns()).toEqual({ hidden: [], widths: {}, order: ['url', 'proxy'], seededStats: true })
  })

  it('omits order/seededStats when absent', () => {
    setTableColumns({ hidden: [], widths: {} })
    expect(getTableColumns()).toEqual({ hidden: [], widths: {} })
  })

  it('ignores malformed stored data', () => {
    localStorage.setItem('panoptly.tableColumns', '"nope"')
    expect(getTableColumns()).toEqual({ hidden: [], widths: {} })
  })
})
