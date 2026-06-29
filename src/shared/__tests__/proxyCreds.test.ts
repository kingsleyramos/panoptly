import { describe, it, expect } from 'vitest'
import { credKey, redactRaw, redactProxy, redactProxyLine, proxyHasSecret, proxyNeedsCred } from '../proxyCreds'
import type { ProxyConfig } from '../types'

const authed: ProxyConfig = {
  host: '1.2.3.4', port: 8080, username: 'user', password: 's3cret',
  raw: 'user:s3cret@1.2.3.4:8080', valid: true, label: 'US West',
}
const plain: ProxyConfig = { host: '5.6.7.8', port: 9000, raw: '5.6.7.8:9000', valid: true }

describe('credKey', () => {
  it('keys on host:port:user (the identity, not the secret)', () => {
    expect(credKey('1.2.3.4', 8080, 'user')).toBe('1.2.3.4:8080:user')
    expect(credKey('1.2.3.4', 8080)).toBe('1.2.3.4:8080:')
  })
})

describe('redactRaw', () => {
  it('rebuilds the line without the password, keeping the username', () => {
    expect(redactRaw(authed)).toBe('user@1.2.3.4:8080')
  })
  it('leaves a plain proxy as host:port', () => {
    expect(redactRaw(plain)).toBe('5.6.7.8:9000')
  })
  it('preserves a non-default scheme', () => {
    expect(redactRaw({ ...authed, scheme: 'socks5' })).toBe('socks5://user@1.2.3.4:8080')
  })
})

describe('redactProxy', () => {
  it('strips password + cred-bearing raw (the at-rest / IPC redaction)', () => {
    const r = redactProxy(authed)!
    expect(r.password).toBeUndefined()
    expect('password' in r).toBe(false) // key dropped entirely, not just undefined
    expect(r.raw).toBe('user@1.2.3.4:8080')
    expect(JSON.stringify(r)).not.toContain('s3cret')
    // identity + display fields survive
    expect(r.host).toBe('1.2.3.4')
    expect(r.username).toBe('user')
    expect(r.label).toBe('US West')
    expect(r.valid).toBe(true)
  })
  it('round-trips: the redacted raw still parses to the same identity', () => {
    // (parseProxyLine('user@host:port') → {username, password: undefined}) so main
    // can re-hydrate the password from the keychain by credKey.
    const r = redactProxy(authed)!
    expect(r.raw).toBe(`${r.username}@${r.host}:${r.port}`)
  })
  it('passes through undefined', () => {
    expect(redactProxy(undefined)).toBeUndefined()
  })
})

describe('redactProxyLine (M7 — pool .txt/.csv export must not write a password)', () => {
  it('drops the password from every credentialed format, keeps the identity', () => {
    expect(redactProxyLine('user:s3cret@1.2.3.4:8080')).toBe('user@1.2.3.4:8080')
    expect(redactProxyLine('1.2.3.4:8080:user:s3cret')).toBe('user@1.2.3.4:8080')
    expect(redactProxyLine('socks5://user:s3cret@1.2.3.4:1080')).toBe('socks5://user@1.2.3.4:1080')
  })
  it('leaves password-free and pass-through lines unchanged', () => {
    expect(redactProxyLine('5.6.7.8:9000')).toBe('5.6.7.8:9000') // no creds
    expect(redactProxyLine('user@1.2.3.4:8080')).toBe('user@1.2.3.4:8080') // already redacted
    expect(redactProxyLine('# a comment')).toBe('# a comment') // unparseable → passthrough
    expect(redactProxyLine('not a proxy')).toBe('not a proxy')
  })
  it('never emits the secret for any credentialed input', () => {
    for (const line of ['user:s3cret@1.2.3.4:8080', '1.2.3.4:8080:user:s3cret', 'socks5://u:s3cret@h:1']) {
      expect(redactProxyLine(line)).not.toContain('s3cret')
    }
  })
})

describe('proxyHasSecret', () => {
  it('is true only for a valid proxy with username + password', () => {
    expect(proxyHasSecret(authed)).toBe(true)
    expect(proxyHasSecret(plain)).toBe(false)
    expect(proxyHasSecret({ ...authed, password: undefined })).toBe(false)
    expect(proxyHasSecret(undefined)).toBe(false)
  })
})

describe('proxyNeedsCred (drives the shared-import password prompt)', () => {
  it('is true for an authed proxy whose password is absent', () => {
    expect(proxyNeedsCred({ ...authed, password: undefined })).toBe(true)
  })
  it('is false once the password is present, or when there is no username', () => {
    expect(proxyNeedsCred(authed)).toBe(false)
    expect(proxyNeedsCred(plain)).toBe(false)
    expect(proxyNeedsCred(undefined)).toBe(false)
  })
  it('is false for a credential-less-by-design proxy (noPassword, L-3)', () => {
    // host:port:user with no password field — never had a secret, so no prompt
    const credLess: ProxyConfig = { ...authed, password: undefined, noPassword: true }
    expect(proxyNeedsCred(credLess)).toBe(false)
  })
})
