import { describe, it, expect } from 'vitest'
import { getProxyErrorLabel, getProxyErrorMessage } from '../../../renderer/src/lib/proxyErrorMessages'
import type { CellProxyVerifiedPayload } from '../../../shared/types'

function dead(errorType?: CellProxyVerifiedPayload['errorType'], errorDetail?: string): CellProxyVerifiedPayload {
  return { slotIndex: 0, ip: '', geo: '', dead: true, errorType, errorDetail }
}

describe('getProxyErrorLabel', () => {
  it('returns empty string when proxy is not dead', () => {
    const alive: CellProxyVerifiedPayload = { slotIndex: 0, ip: '1.2.3.4', geo: 'US', dead: false }
    expect(getProxyErrorLabel(alive)).toBe('')
  })

  it('returns "Timed out" for timeout errors', () => {
    expect(getProxyErrorLabel(dead('timeout'))).toBe('Timed out')
  })

  it('returns "Auth failed" for auth errors', () => {
    expect(getProxyErrorLabel(dead('auth'))).toBe('Auth failed')
  })

  it('returns the errorDetail for http errors', () => {
    expect(getProxyErrorLabel(dead('http', 'HTTP 502'))).toBe('HTTP 502')
  })

  it('returns "HTTP error" when errorType is http but no detail', () => {
    expect(getProxyErrorLabel(dead('http'))).toBe('HTTP error')
  })

  it('returns "Unreachable" for network errors', () => {
    expect(getProxyErrorLabel(dead('network'))).toBe('Unreachable')
  })

  it('returns "Failed" when dead with no errorType', () => {
    expect(getProxyErrorLabel(dead())).toBe('Failed')
  })
})

describe('getProxyErrorMessage', () => {
  it('returns empty string when proxy is not dead', () => {
    const alive: CellProxyVerifiedPayload = { slotIndex: 0, ip: '1.2.3.4', geo: 'US', dead: false }
    expect(getProxyErrorMessage(alive)).toBe('')
  })

  it('contains "timed out" for timeout errors', () => {
    const msg = getProxyErrorMessage(dead('timeout'))
    expect(msg.toLowerCase()).toContain('timed out')
  })

  it('contains "407" or "credentials" guidance for auth errors', () => {
    const msg = getProxyErrorMessage(dead('auth'))
    expect(msg.toLowerCase()).toMatch(/407|403|auth|credentials|password/i)
  })

  it('includes errorDetail in http error message', () => {
    const msg = getProxyErrorMessage(dead('http', 'HTTP 502'))
    expect(msg).toContain('HTTP 502')
  })

  it('contains network guidance for network errors', () => {
    const msg = getProxyErrorMessage(dead('network'))
    expect(msg.toLowerCase()).toMatch(/host|port|unreachable|network/i)
  })

  it('is a multi-line string with actionable advice', () => {
    const msg = getProxyErrorMessage(dead('timeout'))
    expect(msg).toContain('\n')
    expect(msg.toLowerCase()).toMatch(/try:|retry|verify|settings/i)
  })

  it('returns a generic message when dead with no errorType', () => {
    const msg = getProxyErrorMessage(dead())
    expect(msg.length).toBeGreaterThan(0)
  })
})
