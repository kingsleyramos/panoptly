/**
 * In-memory proxy-credential cache (session-only) — DLG-08.
 *
 * The OS-encrypted on-disk credential store is gone: proxy passwords now persist
 * in the WORKSPACE FILE (the portable-workspace model — a file you can move to
 * another machine and open with everything intact). What stays is the RUNTIME
 * re-attachment the app still needs: the renderer only ever holds REDACTED proxy
 * lines (no password) and round-trips them on relaunch (e.g. the inspector's
 * Relaunch sends the cell's redacted `raw`), so main re-hydrates the secret by
 * `host:port:user` from this map.
 *
 * Populated from a pasted `user:pass@host:port` line and from a loaded workspace
 * file. NEVER written to disk here — the workspace file is the only at-rest copy —
 * and passwords still never cross the IPC boundary into the renderer.
 */

import type { ProxyConfig } from '../shared/types'
import { credKey } from '../shared/proxyCreds'

const cache: Record<string, string> = {}

/** Remember a proxy's secret for the session. No-op for credential-less proxies. */
export function rememberCred(proxy: ProxyConfig): void {
  if (!proxy.valid || !proxy.username || !proxy.password) return
  cache[credKey(proxy.host, proxy.port, proxy.username)] = proxy.password
}

/** Look up a remembered secret by host:port:user. */
export function lookupCred(proxy: ProxyConfig): string | undefined {
  if (!proxy.username) return undefined
  return cache[credKey(proxy.host, proxy.port, proxy.username)]
}

/**
 * Make `proxy` carry its secret for the runtime (login handler), mutating it in
 * place: a proxy that arrived WITH a password (fresh paste, or a workspace line)
 * is remembered; one that arrived WITHOUT (a redacted line round-tripped from the
 * renderer) is re-hydrated from the cache. Safe to call on any proxy.
 */
export function resolveProxyCreds(proxy: ProxyConfig | undefined): void {
  if (!proxy?.valid || !proxy.username) return
  if (proxy.password) {
    rememberCred(proxy)
  } else {
    const pw = lookupCred(proxy)
    if (pw) proxy.password = pw
  }
}
