/**
 * URL scheme allow-listing. A privacy/proxy tool should only ever load the
 * http(s) targets the user chose. Anything that becomes
 * a navigation target (an imported cell `url`, a `loadURL` argument) or a fetched
 * settings URL (`ipEchoUrl`/`defaultUrl`) is restricted here — `file://`,
 * `chrome://`, `data:`, `javascript:`, `blob:`, etc. from an untrusted shared file
 * or a poisoned setting are out of scope and are dropped to a safe fallback.
 *
 * Pure (no Electron/fs) so both main and the unit suite can use it.
 */

/** True only for http(s) URLs (no about:blank — for fetched/echo settings URLs). */
export function isHttpUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false
  let proto: string
  try {
    proto = new URL(url.trim()).protocol
  } catch {
    return false
  }
  return proto === 'http:' || proto === 'https:'
}

/** True for http(s) URLs and the literal `about:blank` (an empty/idle cell). */
export function isSafeWebUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false
  if (url.trim().toLowerCase() === 'about:blank') return true
  return isHttpUrl(url)
}

/**
 * Return the url if it is a safe navigation target, else `fallback`
 * (default `about:blank`). Use at every `loadURL` choke point.
 */
export function sanitizeWebUrl(url: unknown, fallback = 'about:blank'): string {
  return isSafeWebUrl(url) ? (url as string).trim() : fallback
}

/** A host that never traverses a REMOTE proxy: loopback, RFC-1918 LAN, or
 *  link-local. An HTTP echo to one of these can't be transparently rewritten by the
 *  proxy under test (it isn't in the path) — and it's how the offline test harness
 *  points the echo at a local stub. */
function isLocalEchoHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (h === 'localhost' || h.endsWith('.localhost') || h === '::1') return true
  return (
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    /^169\.254\./.test(h)
  )
}

/**
 * M-5: an echo URL is trusted only if a transparent/forwarding proxy can't read or
 * rewrite its response — i.e. HTTPS (TLS the proxy can't MITM without a trusted cert),
 * OR plain HTTP but to a LOCAL host (loopback / LAN / link-local) the remote proxy
 * isn't in the path of. A public HTTP echo is rejected so a user override (or a
 * malicious settings file) can't point verification at a MITM-able endpoint.
 */
export function isTrustedEchoUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false
  let u: URL
  try {
    u = new URL(url.trim())
  } catch {
    return false
  }
  if (u.protocol === 'https:') return true
  return u.protocol === 'http:' && isLocalEchoHost(u.hostname)
}
