import { describe, it, expect } from 'vitest'
import { summarizeProxyTests, formatProxyTestResult } from '../../shared/proxyTest'
import type { ProxyTestResult } from '../../shared/types'

describe('summarizeProxyTests', () => {
  it('counts ok / failed / total', () => {
    const results: ProxyTestResult[] = [
      { line: 'a', ok: true, ip: '1.1.1.1', latencyMs: 100 },
      { line: 'b', ok: false, error: 'timeout' },
      { line: 'c', ok: true, ip: '2.2.2.2', latencyMs: 200 },
    ]
    expect(summarizeProxyTests(results)).toEqual({ total: 3, ok: 2, failed: 1 })
  })
  it('handles empty', () => {
    expect(summarizeProxyTests([])).toEqual({ total: 0, ok: 0, failed: 0 })
  })
})

describe('formatProxyTestResult', () => {
  it('shows ip + latency when ok', () => {
    expect(formatProxyTestResult({ line: 'a', ok: true, ip: '203.0.113.5', latencyMs: 412 })).toBe(
      '203.0.113.5 · 412 ms',
    )
  })
  it('falls back to "reachable" without an ip', () => {
    expect(formatProxyTestResult({ line: 'a', ok: true, latencyMs: 50 })).toBe('reachable · 50 ms')
  })
  it('maps error types to labels', () => {
    expect(formatProxyTestResult({ line: 'a', ok: false, error: 'invalid' })).toBe('invalid format')
    expect(formatProxyTestResult({ line: 'a', ok: false, error: 'auth' })).toBe('auth failed')
    expect(formatProxyTestResult({ line: 'a', ok: false, error: 'timeout' })).toBe('timed out')
    expect(formatProxyTestResult({ line: 'a', ok: false, error: 'network' })).toBe('unreachable')
  })
})
