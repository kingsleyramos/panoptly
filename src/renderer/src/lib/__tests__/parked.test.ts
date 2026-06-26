import { describe, it, expect } from 'vitest'
import { shortPartition, PARK_REASON_TEXT } from '../parked'

// A cell is only ever parked manually or by the memory governor — closing/reopening
// the app never parks, so the old 'restored' reason is gone.
describe('PARK_REASON_TEXT', () => {
  it('covers exactly manual + the two governor triggers (no "restored")', () => {
    expect(Object.keys(PARK_REASON_TEXT).sort()).toEqual([
      'governor-cap',
      'governor-pressure',
      'manual',
    ])
    expect(PARK_REASON_TEXT).not.toHaveProperty('restored')
  })

  it('names the memory governor on both auto-park reasons', () => {
    expect(PARK_REASON_TEXT['governor-cap']).toMatch(/memory governor/i)
    expect(PARK_REASON_TEXT['governor-pressure']).toMatch(/memory governor/i)
  })
})

// The parked tray showed raw partition ids (persist: prefix + epoch-ms).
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
