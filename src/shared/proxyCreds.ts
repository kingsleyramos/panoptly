/**
 * Proxy-credential helpers (OS-encrypted credential keychain).
 *
 * Passwords must never be written to disk (session/workspace files, localStorage)
 * or cross the IPC boundary into the renderer. Main keeps them in an OS-encrypted
 * keychain (safeStorage) keyed by `host:port:user`, and redacts the password from
 * every ProxyConfig that leaves the trust boundary. A redacted line is still a
 * valid proxy line (`[scheme://][user@]host:port`), so the renderer can round-trip
 * it on relaunch and main re-hydrates the password from the keychain by key.
 */

import type { ProxyConfig } from './types'
import { parseProxyLine } from './proxyParser'

/** Keychain key for a proxy's secret. Username is part of the identity, not the secret. */
export function credKey(host: string, port: number, username?: string): string {
  return `${host}:${port}:${username ?? ''}`
}

/**
 * Redact one proxy line for export: a parseable line is rebuilt WITHOUT its
 * password (`[scheme://][user@]host:port`); a comment or unparseable line passes
 * through unchanged. Keeps the pool-file export (.txt/.csv) password-free while it
 * still round-trips on import — main re-hydrates the secret from the keychain.
 */
export function redactProxyLine(line: string): string {
  const proxy = parseProxyLine(line)
  return proxy.valid && proxy.password ? redactRaw(proxy) : line
}

/** Rebuild a proxy line from its structured fields WITHOUT the password. */
export function redactRaw(proxy: Pick<ProxyConfig, 'host' | 'port' | 'username' | 'scheme'>): string {
  const scheme = proxy.scheme ? `${proxy.scheme}://` : ''
  const user = proxy.username ? `${proxy.username}@` : ''
  return `${scheme}${user}${proxy.host}:${proxy.port}`
}

/**
 * A copy of the proxy safe to persist / send to the renderer: no `password`, and
 * `raw` rebuilt without the secret. Plain (credential-less) proxies are returned
 * unchanged in shape (raw stays `host:port`).
 */
export function redactProxy(proxy: ProxyConfig | undefined): ProxyConfig | undefined {
  if (!proxy) return proxy
  // Drop the password KEY entirely (not just set it undefined) so it never
  // appears on the serialized object.
  const { password: _drop, ...rest } = proxy
  void _drop
  return { ...rest, raw: redactRaw(proxy) }
}

/** True if this proxy carries a secret that must be moved into the keychain. */
export function proxyHasSecret(proxy: ProxyConfig | undefined): proxy is ProxyConfig {
  return !!proxy?.valid && !!proxy.username && !!proxy.password
}

/**
 * True if a proxy is usable but its password is missing — e.g. after opening a
 * shared workspace on a machine whose keychain doesn't have the secret. Drives
 * the "re-enter password" prompt.
 *
 * Returns false for proxies that are intentionally credential-less (`noPassword`
 * set by the parser when the colon format has a username but no password field,
 * e.g. `host:port:user`) — those never had a password to begin with.
 */
export function proxyNeedsCred(proxy: ProxyConfig | undefined): boolean {
  return !!proxy?.valid && !!proxy.username && !proxy.password && !proxy.noPassword
}
