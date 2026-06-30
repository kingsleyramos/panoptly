import { describe, it, expect } from 'vitest'
import {
  parseProxyFileText,
  dedupeProxies,
  poolToText,
  upsertPoolByName,
  renamePool,
  deletePool,
  type ProxyPool,
} from '../proxyPools'
import { sanitizePools } from '../../../../shared/proxyPools'

describe('parseProxyFileText', () => {
  it('splits on all newline styles and trims', () => {
    expect(parseProxyFileText('a\nb\r\nc\rd')).toEqual(['a', 'b', 'c', 'd'])
    expect(parseProxyFileText('  host:port  ')).toEqual(['host:port'])
  })
  it('drops blank lines and comments', () => {
    const text = 'host:1\n\n  \n# a comment\n// another\nhost:2'
    expect(parseProxyFileText(text)).toEqual(['host:1', 'host:2'])
  })
})

describe('dedupeProxies', () => {
  it('removes duplicates preserving first-seen order', () => {
    expect(dedupeProxies(['a', 'b', 'a', 'c', 'b'])).toEqual(['a', 'b', 'c'])
  })
})

describe('poolToText', () => {
  it('joins proxies one per line', () => {
    expect(poolToText({ proxies: ['a', 'b', 'c'] })).toBe('a\nb\nc')
  })
})

describe('upsertPoolByName', () => {
  it('inserts a new pool sorted most-recent-first', () => {
    const a = upsertPoolByName([], 'A', ['x'], 100)
    const b = upsertPoolByName(a, 'B', ['y'], 200)
    expect(b.map((p) => p.name)).toEqual(['B', 'A'])
    expect(b[0].proxies).toEqual(['y'])
  })
  it('overwrites a same-named pool (case-insensitive) instead of duplicating', () => {
    const a = upsertPoolByName([], 'Pool', ['x'], 100)
    const b = upsertPoolByName(a, 'pool', ['y', 'z'], 300)
    expect(b).toHaveLength(1)
    expect(b[0].id).toBe(a[0].id) // same identity preserved
    expect(b[0].name).toBe('pool')
    expect(b[0].proxies).toEqual(['y', 'z'])
    expect(b[0].updatedAt).toBe(300)
  })
  it('trims the name', () => {
    const a = upsertPoolByName([], '  Spaced  ', ['x'])
    expect(a[0].name).toBe('Spaced')
  })
})

describe('renamePool / deletePool', () => {
  const base: ProxyPool[] = [
    { id: '1', name: 'One', proxies: ['a'], updatedAt: 1 },
    { id: '2', name: 'Two', proxies: ['b'], updatedAt: 2 },
  ]
  it('renames by id, ignoring empty names', () => {
    expect(renamePool(base, '1', 'Uno')[0].name).toBe('Uno')
    expect(renamePool(base, '1', '   ')).toBe(base) // unchanged
  })
  it('deletes by id', () => {
    expect(deletePool(base, '1').map((p) => p.id)).toEqual(['2'])
  })
})

// sanitizePools guards the main store's persisted JSON (proxyPoolStore reads
// userData/proxy-pools.json through it), so its validation is covered directly.
describe('sanitizePools', () => {
  it('returns [] for non-array input', () => {
    expect(sanitizePools({ not: 'an array' })).toEqual([])
    expect(sanitizePools(null)).toEqual([])
  })
  it('keeps valid pools, newest first', () => {
    const out = sanitizePools([
      { id: '1', name: 'Old', proxies: ['a'], updatedAt: 100 },
      { id: '2', name: 'New', proxies: ['b', 'c'], updatedAt: 500 },
    ])
    expect(out.map((p) => p.name)).toEqual(['New', 'Old'])
    expect(out[0].proxies).toEqual(['b', 'c'])
  })
  it('drops entries that fail the shape check', () => {
    const out = sanitizePools([
      { id: '1', name: 'ok', proxies: ['a'], updatedAt: 1 },
      { id: '2', name: 'bad', proxies: [1, 2], updatedAt: 2 },
      { name: 'missing id', proxies: [], updatedAt: 3 },
    ])
    expect(out.map((p) => p.id)).toEqual(['1'])
  })
})
