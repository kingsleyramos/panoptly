import { describe, it, expect } from 'vitest'
import { rememberCred, lookupCred, resolveProxyCreds } from '../proxyCredCache'
import type { ProxyConfig } from '../../shared/types'

const authed = (password?: string): ProxyConfig => ({
  host: '203.0.113.50', port: 8080, username: 'puser', password, valid: true, raw: '',
})

// DLG-08: passwords persist in the workspace file at rest; this in-memory cache
// only handles RUNTIME re-attachment (the renderer round-trips redacted lines).
describe('proxyCredCache', () => {
  it('remembers a secret and re-attaches it to a redacted round-trip line', () => {
    rememberCred(authed('s3cret'))
    // A redacted line comes back from the renderer with no password…
    const redacted = authed(undefined)
    resolveProxyCreds(redacted)
    // …and the cache fills it back in by host:port:user.
    expect(redacted.password).toBe('s3cret')
  })

  it('resolveProxyCreds remembers a proxy that arrives WITH a password', () => {
    resolveProxyCreds(authed('fromPaste'))
    expect(lookupCred(authed(undefined))).toBe('fromPaste')
  })

  it('does not invent a password for an unknown endpoint', () => {
    const unknown: ProxyConfig = { host: 'nope.example', port: 1, username: 'u', valid: true, raw: '' }
    resolveProxyCreds(unknown)
    expect(unknown.password).toBeUndefined()
  })

  it('ignores credential-less proxies', () => {
    const plain: ProxyConfig = { host: 'h', port: 2, valid: true, raw: '' }
    resolveProxyCreds(plain) // no username → nothing to do
    expect(plain.password).toBeUndefined()
    expect(lookupCred(plain)).toBeUndefined()
  })
})
