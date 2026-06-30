import { describe, it, expect } from 'vitest'
import { parseProxyLine } from '../proxyParser'

describe('scheme prefixes (M16)', () => {
  it('parses a socks5 prefix with credentials', () => {
    const r = parseProxyLine('socks5://user:pass@host.com:1080')
    expect(r.valid).toBe(true)
    expect(r.scheme).toBe('socks5')
    expect(r.host).toBe('host.com')
    expect(r.port).toBe(1080)
    expect(r.username).toBe('user')
    expect(r.password).toBe('pass')
    expect(r.raw).toBe('socks5://user:pass@host.com:1080') // raw keeps the prefix
  })
  it('parses socks4 / https prefixes (colon format too)', () => {
    expect(parseProxyLine('socks4://1.2.3.4:1080').scheme).toBe('socks4')
    expect(parseProxyLine('https://host:8443:u:p').scheme).toBe('https')
    expect(parseProxyLine('https://host:8443:u:p').username).toBe('u')
  })
  it('is case-insensitive on the scheme', () => {
    expect(parseProxyLine('SOCKS5://host:1080').scheme).toBe('socks5')
  })
  it('omits scheme for plain HTTP (back-compat) and explicit http://', () => {
    expect(parseProxyLine('host:8080').scheme).toBeUndefined()
    expect(parseProxyLine('http://host:8080').scheme).toBeUndefined()
    expect(parseProxyLine('http://host:8080').host).toBe('host')
  })
  it('does not treat a password\'s :// as a scheme', () => {
    const r = parseProxyLine('user:p@host.com:8080')
    expect(r.scheme).toBeUndefined()
    expect(r.valid).toBe(true)
  })
})

describe('parseProxyLine', () => {

  // ── @ format ───────────────────────────────────────────────────────────

  describe('@ format  (user:pass@host:port)', () => {
    it('parses a fully authenticated proxy', () => {
      const r = parseProxyLine('myuser:mypass@proxy.example.com:8080')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('proxy.example.com')
      expect(r.port).toBe(8080)
      expect(r.username).toBe('myuser')
      expect(r.password).toBe('mypass')
      expect(r.raw).toBe('myuser:mypass@proxy.example.com:8080')
    })

    it('handles IP address as host', () => {
      const r = parseProxyLine('u:p@192.168.1.1:3128')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('192.168.1.1')
      expect(r.port).toBe(3128)
    })

    it('handles @ in password by splitting on last @', () => {
      const r = parseProxyLine('user:p@$$w0rd@host.com:9090')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('host.com')
      expect(r.port).toBe(9090)
      expect(r.username).toBe('user')
      expect(r.password).toBe('p@$$w0rd')
    })

    it('handles username with no password', () => {
      const r = parseProxyLine('onlyuser@host.com:1080')
      expect(r.valid).toBe(true)
      expect(r.username).toBe('onlyuser')
      expect(r.password).toBeUndefined()
    })

    it('rejects missing port after @', () => {
      const r = parseProxyLine('user:pass@host.com')
      expect(r.valid).toBe(false)
    })

    it('rejects non-numeric port after @', () => {
      const r = parseProxyLine('u:p@host.com:abc')
      expect(r.valid).toBe(false)
    })

    it('rejects port out of valid range (0)', () => {
      const r = parseProxyLine('u:p@host.com:0')
      expect(r.valid).toBe(false)
    })

    it('rejects port out of valid range (65536)', () => {
      const r = parseProxyLine('u:p@host.com:65536')
      expect(r.valid).toBe(false)
    })

    it('accepts boundary port 1', () => {
      const r = parseProxyLine('u:p@h.com:1')
      expect(r.valid).toBe(true)
      expect(r.port).toBe(1)
    })

    it('accepts boundary port 65535', () => {
      const r = parseProxyLine('u:p@h.com:65535')
      expect(r.valid).toBe(true)
      expect(r.port).toBe(65535)
    })
  })

  // ── colon format ────────────────────────────────────────────────────────

  describe('colon format  (host:port  or  host:port:user:pass)', () => {
    it('parses unauthenticated host:port', () => {
      const r = parseProxyLine('proxy.example.com:8080')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('proxy.example.com')
      expect(r.port).toBe(8080)
      expect(r.username).toBeUndefined()
      expect(r.password).toBeUndefined()
    })

    it('parses host:port:user:pass', () => {
      const r = parseProxyLine('proxy.example.com:8080:alice:secret')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('proxy.example.com')
      expect(r.port).toBe(8080)
      expect(r.username).toBe('alice')
      expect(r.password).toBe('secret')
    })

    it('parses IP:port:user:pass', () => {
      const r = parseProxyLine('10.0.0.1:3128:bob:hunter2')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('10.0.0.1')
      expect(r.port).toBe(3128)
      expect(r.username).toBe('bob')
    })

    it('rejects when host is missing', () => {
      const r = parseProxyLine(':8080')
      expect(r.valid).toBe(false)
    })

    it('rejects non-numeric port', () => {
      const r = parseProxyLine('host.com:notaport')
      expect(r.valid).toBe(false)
    })

    it('rejects a single token with no colon', () => {
      const r = parseProxyLine('justahostname')
      expect(r.valid).toBe(false)
    })
  })

  // ── IPv6 hosts (L-2) ────────────────────────────────────────────────────

  describe('bracketed IPv6 hosts (L-2)', () => {
    it('parses [addr]:port in colon format', () => {
      const r = parseProxyLine('[2001:db8::1]:8080')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('2001:db8::1')
      expect(r.port).toBe(8080)
      expect(r.username).toBeUndefined()
    })

    it('parses [addr]:port:user:pass in colon format', () => {
      const r = parseProxyLine('[2001:db8::1]:8080:alice:secret')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('2001:db8::1')
      expect(r.port).toBe(8080)
      expect(r.username).toBe('alice')
      expect(r.password).toBe('secret')
    })

    it('parses user:pass@[addr]:port in @ format', () => {
      const r = parseProxyLine('alice:secret@[2001:db8::1]:1080')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('2001:db8::1')
      expect(r.port).toBe(1080)
      expect(r.username).toBe('alice')
    })

    it('parses socks5://[addr]:port with scheme', () => {
      const r = parseProxyLine('socks5://[::1]:1080')
      expect(r.valid).toBe(true)
      expect(r.scheme).toBe('socks5')
      expect(r.host).toBe('::1')
      expect(r.port).toBe(1080)
    })

    it('rejects unclosed bracket', () => {
      const r = parseProxyLine('[2001:db8::1:8080')
      expect(r.valid).toBe(false)
    })

    it('rejects bracket with no port separator', () => {
      const r = parseProxyLine('[2001:db8::1]8080')
      expect(r.valid).toBe(false)
    })
  })

  // ── Credential-less colon format (L-3) ──────────────────────────────────

  describe('credential-less colon format (L-3)', () => {
    it('sets noPassword when host:port:user has no password field', () => {
      const r = parseProxyLine('proxy.example.com:8080:alice')
      expect(r.valid).toBe(true)
      expect(r.username).toBe('alice')
      expect(r.password).toBeUndefined()
      expect(r.noPassword).toBe(true)
    })

    it('does NOT set noPassword when password is present', () => {
      const r = parseProxyLine('proxy.example.com:8080:alice:secret')
      expect(r.noPassword).toBeUndefined()
    })

    it('does NOT set noPassword for plain host:port (no username at all)', () => {
      const r = parseProxyLine('proxy.example.com:8080')
      expect(r.noPassword).toBeUndefined()
    })
  })

  // ── Edge cases ───────────────────────────────────────────────────────────

  describe('edge cases', () => {
    it('returns valid:false for empty string', () => {
      const r = parseProxyLine('')
      expect(r.valid).toBe(false)
    })

    it('trims leading/trailing whitespace before parsing', () => {
      const r = parseProxyLine('  host.com:8080  ')
      expect(r.valid).toBe(true)
      expect(r.host).toBe('host.com')
    })

    it('preserves raw input on the result', () => {
      const input = 'host.com:9000:user:pass'
      const r = parseProxyLine(input)
      expect(r.raw).toBe(input)
    })

    it('preserves raw input even when invalid', () => {
      const input = 'not-a-proxy'
      const r = parseProxyLine(input)
      expect(r.raw).toBe(input)
      expect(r.valid).toBe(false)
    })

    it('returns consistent shape (all fields present) for invalid input', () => {
      const r = parseProxyLine('garbage')
      expect(r).toHaveProperty('host')
      expect(r).toHaveProperty('port')
      expect(r).toHaveProperty('raw')
      expect(r).toHaveProperty('valid')
    })
  })
})
