import { describe, it, expect } from 'vitest'
import { shortPartition } from '../../../renderer/src/lib/parked'

// #28 — the parked tray showed raw partition ids (persist: prefix + epoch-ms).
describe('shortPartition', () => {
  it('drops the persist: prefix for a reused session', () => {
    expect(shortPartition('persist:cell-3')).toBe('cell-3')
  })

  it('collapses a fresh session timestamp to a short distinct suffix', () => {
    expect(shortPartition('cell-5-1234567890')).toBe('cell-5·7890')
  })

  it('keeps two fresh sessions of the same slot distinguishable', () => {
    expect(shortPartition('cell-2-1111')).not.toBe(shortPartition('cell-2-2222'))
  })

  it('passes through an unrecognized partition unchanged (minus persist:)', () => {
    expect(shortPartition('proxytest-abc')).toBe('proxytest-abc')
  })
})
