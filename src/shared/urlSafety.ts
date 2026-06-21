/**
 * URL scheme allow-listing (S1 / S4 hardening — H1 / H4). A privacy/proxy tool
 * should only ever load the http(s) targets the user chose. Anything that becomes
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
