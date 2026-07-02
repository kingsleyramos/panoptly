/**
 * Proxy-credential redaction helpers.
 *
 * A password must never cross the IPC boundary into the renderer: main redacts it
 * from every ProxyConfig that leaves the trust boundary. A redacted line is still
 * a valid proxy line (`[scheme://][user@]host:port`), so the renderer round-trips
 * it on relaunch and main re-attaches the password from its in-memory session
 * cache (proxyCredCache). These same helpers back the Export "untick Passwords"
 * share-safe file. (DLG-08: at rest, passwords now live in the workspace file, not
 * an OS keychain.)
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

/** True if this proxy carries a secret to remember in the session cache. */
export function proxyHasSecret(proxy: ProxyConfig | undefined): proxy is ProxyConfig {
  return !!proxy?.valid && !!proxy.username && !!proxy.password
}
