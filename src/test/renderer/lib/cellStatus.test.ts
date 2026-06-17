import { describe, it, expect } from 'vitest'
import { getDisplayStatus, STATUS_COLOR } from '../../../renderer/src/lib/cellStatus'
import type { CellProxyVerifiedPayload } from '../../../shared/types'

const verified: CellProxyVerifiedPayload = { slotIndex: 0, ip: '1.2.3.4', geo: 'US', dead: false }
const dead: CellProxyVerifiedPayload     = { slotIndex: 0, ip: '', geo: '', dead: true }

describe('getDisplayStatus', () => {

  describe('empty slot (not live)', () => {
    it('returns empty when not live and no status', () => {
      expect(getDisplayStatus(undefined, undefined, false)).toBe('empty')
    })

    it('returns empty even if stale status exists in the map', () => {
      // Simulates a cell that was closed — slotStatuses may still have 'live'
      expect(getDisplayStatus('live', verified, false)).toBe('empty')
    })
  })

  describe('error takes highest priority', () => {
    it('returns error when browser status is dead', () => {
      expect(getDisplayStatus('dead', verified, true)).toBe('error')
    })

    it('returns error when browser status is error', () => {
      expect(getDisplayStatus('error', undefined, true)).toBe('error')
    })

    it('returns error when proxy verification is dead regardless of browser status', () => {
      expect(getDisplayStatus('live', dead, true)).toBe('error')
    })

    it('returns error when both browser and proxy are dead', () => {
      expect(getDisplayStatus('dead', dead, true)).toBe('error')
    })
  })

  describe('loading state', () => {
    it('returns loading when browser is loading', () => {
      expect(getDisplayStatus('loading', undefined, true)).toBe('loading')
    })

    it('returns loading when browser is loading even if proxy is verified', () => {
      expect(getDisplayStatus('loading', verified, true)).toBe('loading')
    })
  })

  describe('live state', () => {
    it('returns live when browser is live and proxy is verified', () => {
      expect(getDisplayStatus('live', verified, true)).toBe('live')
    })
  })

  describe('idle state (live but not yet verified)', () => {
    it('returns idle when browser is live and no verification yet', () => {
      expect(getDisplayStatus('live', undefined, true)).toBe('idle')
    })
  })
})

describe('STATUS_COLOR', () => {
  it('has distinct colors for all five states', () => {
    const colors = Object.values(STATUS_COLOR)
    expect(new Set(colors).size).toBe(5)
  })

  it('empty state is transparent', () => {
    expect(STATUS_COLOR.empty).toBe('transparent')
  })

  it('error state is a red color', () => {
    expect(STATUS_COLOR.error).toMatch(/^#[0-9a-f]{6}$/i)
    // red channel should be dominant — we just verify it's a valid hex
    expect(STATUS_COLOR.error.toLowerCase()).toContain('dc') // #dc2626
  })
})
