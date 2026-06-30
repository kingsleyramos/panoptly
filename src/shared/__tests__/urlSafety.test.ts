import { describe, it, expect } from 'vitest'
import { isHttpUrl, isSafeWebUrl, sanitizeWebUrl, isTrustedEchoUrl } from '../urlSafety'

// Hardening guards (S1/S4): only http(s) targets the user chose may load; an
// untrusted shared file or poisoned setting must not drive file://, chrome://,
// data:, javascript:, blob: etc.
const DANGEROUS = [
  'file:///C:/Users/x/secret.html',
  'file:///etc/passwd',
  'chrome://gpu',
  'chrome://settings',
  'devtools://devtools/bundled/inspector.html',
  'data:text/html,<script>alert(1)</script>',
  'javascript:alert(1)',
  'blob:https://x/abc',
  'view-source:https://example.com',
  'about:config',
  'ftp://host/file',
]

describe('isHttpUrl', () => {
  it('accepts http and https only', () => {
    expect(isHttpUrl('http://example.com')).toBe(true)
    expect(isHttpUrl('https://example.com/path?q=1')).toBe(true)
    expect(isHttpUrl('  https://example.com  ')).toBe(true)
  })
  it('rejects about:blank, dangerous schemes, bare hosts and non-strings', () => {
    expect(isHttpUrl('about:blank')).toBe(false)
    expect(isHttpUrl('example.com')).toBe(false) // no scheme
    expect(isHttpUrl('')).toBe(false)
    expect(isHttpUrl(null)).toBe(false)
    expect(isHttpUrl(undefined)).toBe(false)
    expect(isHttpUrl(42 as unknown)).toBe(false)
    for (const u of DANGEROUS) expect(isHttpUrl(u), u).toBe(false)
  })
})

describe('isSafeWebUrl', () => {
  it('accepts http(s) and about:blank (any case/whitespace)', () => {
    expect(isSafeWebUrl('http://example.com')).toBe(true)
    expect(isSafeWebUrl('https://example.com')).toBe(true)
    expect(isSafeWebUrl('about:blank')).toBe(true)
    expect(isSafeWebUrl('About:Blank')).toBe(true)
    expect(isSafeWebUrl('  about:blank ')).toBe(true)
  })
  it('rejects every dangerous scheme', () => {
    for (const u of DANGEROUS) expect(isSafeWebUrl(u), u).toBe(false)
    expect(isSafeWebUrl('')).toBe(false)
    expect(isSafeWebUrl(null)).toBe(false)
  })
})

describe('sanitizeWebUrl', () => {
  it('returns safe urls unchanged (trimmed)', () => {
    expect(sanitizeWebUrl('https://example.com')).toBe('https://example.com')
    expect(sanitizeWebUrl('  http://x ')).toBe('http://x')
    expect(sanitizeWebUrl('about:blank')).toBe('about:blank')
  })
  it('drops unsafe urls to the fallback', () => {
    for (const u of DANGEROUS) expect(sanitizeWebUrl(u)).toBe('about:blank')
    expect(sanitizeWebUrl('file:///etc/passwd', '')).toBe('')
    expect(sanitizeWebUrl(null)).toBe('about:blank')
  })
})

describe('isTrustedEchoUrl (M-5)', () => {
  it('accepts HTTPS anywhere', () => {
    expect(isTrustedEchoUrl('https://ipapi.co/json/')).toBe(true)
    expect(isTrustedEchoUrl('https://1.2.3.4/json')).toBe(true)
  })
  it('accepts HTTP only to a local / LAN / loopback host (the proxy is not in its path)', () => {
    expect(isTrustedEchoUrl('http://127.0.0.1:8080/json/')).toBe(true)
    expect(isTrustedEchoUrl('http://localhost:9/x')).toBe(true)
    expect(isTrustedEchoUrl('http://192.168.1.50:3000/json/')).toBe(true)
    expect(isTrustedEchoUrl('http://10.0.0.5/json')).toBe(true)
    expect(isTrustedEchoUrl('http://172.16.4.4/json')).toBe(true)
  })
  it('rejects a PUBLIC HTTP echo (a forwarding proxy could rewrite it)', () => {
    expect(isTrustedEchoUrl('http://ipapi.co/json/')).toBe(false)
    expect(isTrustedEchoUrl('http://8.8.8.8/json')).toBe(false)
    expect(isTrustedEchoUrl('http://172.32.0.1/json')).toBe(false) // outside 172.16/12
    expect(isTrustedEchoUrl('about:blank')).toBe(false)
    expect(isTrustedEchoUrl(null)).toBe(false)
  })
})
