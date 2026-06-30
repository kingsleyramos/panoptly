import { describe, it, expect } from 'vitest'
import { normalizeIp, ipsEqual, evaluateEgress } from '../leakCheck'

describe('normalizeIp', () => {
  it('trims and lowercases', () => {
    expect(normalizeIp('  76.171.211.119 ')).toBe('76.171.211.119')
    expect(normalizeIp('2001:DB8::AB')).toBe('2001:db8::ab')
  })
  it('treats blank/nullish as empty', () => {
    expect(normalizeIp('')).toBe('')
    expect(normalizeIp('   ')).toBe('')
    expect(normalizeIp(undefined)).toBe('')
    expect(normalizeIp(null)).toBe('')
  })
})

describe('ipsEqual', () => {
  it('matches identical non-empty IPs (case/space-insensitive)', () => {
    expect(ipsEqual('1.2.3.4', '1.2.3.4')).toBe(true)
    expect(ipsEqual(' 1.2.3.4 ', '1.2.3.4')).toBe(true)
    expect(ipsEqual('2001:DB8::1', '2001:db8::1')).toBe(true)
  })
  it('does not match different IPs', () => {
    expect(ipsEqual('1.2.3.4', '5.6.7.8')).toBe(false)
  })
  it('never matches when either side is blank (two unknowns are NOT a leak)', () => {
    expect(ipsEqual('', '')).toBe(false)
    expect(ipsEqual('1.2.3.4', '')).toBe(false)
    expect(ipsEqual('', '1.2.3.4')).toBe(false)
    expect(ipsEqual(undefined, undefined)).toBe(false)
  })
})

describe('evaluateEgress', () => {
  it('no proxy → always direct, always checked (the exit IP IS the real IP)', () => {
    expect(evaluateEgress({ hasProxy: false, exitIp: '1.2.3.4', realIp: '1.2.3.4' }))
      .toEqual({ direct: true, leakChecked: true })
    // Even with an unknown real IP, a no-proxy cell is direct by definition.
    expect(evaluateEgress({ hasProxy: false, exitIp: '1.2.3.4', realIp: null }))
      .toEqual({ direct: true, leakChecked: true })
  })

  it('proxy + exit IP differs from real IP → masked (not direct), checked', () => {
    expect(evaluateEgress({ hasProxy: true, exitIp: '9.9.9.9', realIp: '1.2.3.4' }))
      .toEqual({ direct: false, leakChecked: true })
  })

  it('proxy + exit IP equals real IP → LEAK (direct), checked', () => {
    expect(evaluateEgress({ hasProxy: true, exitIp: '1.2.3.4', realIp: '1.2.3.4' }))
      .toEqual({ direct: true, leakChecked: true })
  })

  it('proxy + unknown real IP → cannot prove leak-free: not direct, NOT checked', () => {
    expect(evaluateEgress({ hasProxy: true, exitIp: '9.9.9.9', realIp: null }))
      .toEqual({ direct: false, leakChecked: false })
    expect(evaluateEgress({ hasProxy: true, exitIp: '9.9.9.9', realIp: '' }))
      .toEqual({ direct: false, leakChecked: false })
  })

  it('proxy + no usable exit IP (echo failed / forged to non-IP) → unverified, not "masked" (M-5)', () => {
    expect(evaluateEgress({ hasProxy: true, exitIp: '', realIp: '1.2.3.4' }))
      .toEqual({ direct: false, leakChecked: false })
    expect(evaluateEgress({ hasProxy: true, exitIp: '   ', realIp: '1.2.3.4' }))
      .toEqual({ direct: false, leakChecked: false })
  })
})
