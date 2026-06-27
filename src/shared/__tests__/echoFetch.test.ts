import { describe, it, expect } from 'vitest'
import { ECHO_CLIENT_UA, ECHO_HEADERS, isBrowserUa } from '../echoFetch'
import { DEFAULT_IP_ECHO_URL } from '../constants'

// The browser UAs the app sends for real page navigation. ipapi.co's Cloudflare
// 403s these on the echo endpoint, which is why the echo fetch must NOT use them.
const REAL_DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const REAL_MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

// Regression guard for the "direct Exit IP stuck on Verifying…" bug: ipapi.co is
// behind Cloudflare, which 403s browser-like User-Agents on the echo endpoint. The
// echo fetch must therefore present a non-browser, API-client UA. These tests fail
// loudly if anyone swaps the echo UA back to a browser string (the original bug).
describe('echo verification fetch headers', () => {
  it('uses a non-browser (API-client) User-Agent', () => {
    expect(isBrowserUa(ECHO_CLIENT_UA)).toBe(false)
    expect(isBrowserUa(ECHO_HEADERS['User-Agent'])).toBe(false)
  })

  it('does NOT reuse the browser navigation UAs (those get Cloudflare-403ed)', () => {
    expect(ECHO_CLIENT_UA).not.toBe(REAL_DESKTOP_UA)
    expect(ECHO_CLIENT_UA).not.toBe(REAL_MOBILE_UA)
    // sanity: the guard actually recognises real browser UAs
    expect(isBrowserUa(REAL_DESKTOP_UA)).toBe(true)
    expect(isBrowserUa(REAL_MOBILE_UA)).toBe(true)
  })

  it('asks for JSON', () => {
    expect(ECHO_HEADERS.Accept).toBe('application/json')
  })

  it('defaults to the ipapi.co endpoint', () => {
    expect(DEFAULT_IP_ECHO_URL).toBe('https://ipapi.co/json/')
  })
})
