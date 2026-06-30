import { describe, it, expect } from 'vitest'
import { proxyRulesFor, FAILCLOSED_PROXY } from '../proxyRules'
import type { ProxyConfig } from '../types'

function proxy(overrides: Partial<ProxyConfig> = {}): ProxyConfig {
  return {
    host: 'proxy.example.com',
    port: 8080,
    raw: 'proxy.example.com:8080',
    valid: true,
    ...overrides,
  }
}

describe('proxyRulesFor', () => {
  it('defaults to bare host:port for plain HTTP', () => {
    expect(proxyRulesFor(proxy())).toBe('proxy.example.com:8080')
  })

  it('omits ,direct by default (fail-closed)', () => {
    const rule = proxyRulesFor(proxy())
    expect(rule).not.toContain(',direct')
  })

  it('appends ,direct when allowDirectFallback is true', () => {
    expect(proxyRulesFor(proxy(), true)).toBe('proxy.example.com:8080,direct')
  })

  it('uses scheme:// prefix for socks5', () => {
    expect(proxyRulesFor(proxy({ scheme: 'socks5' }))).toBe('socks5://proxy.example.com:8080')
  })

  it('uses scheme:// prefix for socks4', () => {
    expect(proxyRulesFor(proxy({ scheme: 'socks4' }))).toBe('socks4://proxy.example.com:8080')
  })

  it('uses scheme:// prefix for https', () => {
    expect(proxyRulesFor(proxy({ scheme: 'https' }))).toBe('https://proxy.example.com:8080')
  })

  it('socks5 with direct fallback', () => {
    expect(proxyRulesFor(proxy({ scheme: 'socks5' }), true)).toBe('socks5://proxy.example.com:8080,direct')
  })

  it('explicit http scheme is treated as plain (no prefix)', () => {
    // http scheme falls through to the bare host:port path
    expect(proxyRulesFor(proxy({ scheme: 'http' }))).toBe('proxy.example.com:8080')
  })
})

describe('FAILCLOSED_PROXY', () => {
  it('routes to a dead loopback port', () => {
    expect(FAILCLOSED_PROXY.proxyRules).toBe('http://127.0.0.1:1')
  })

  it('includes <-loopback> bypass rule to prevent direct egress on loopback', () => {
    expect(FAILCLOSED_PROXY.proxyBypassRules).toBe('<-loopback>')
  })
})
