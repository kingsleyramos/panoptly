/**
 * OS-encrypted proxy-credential store (A0 — #3).
 *
 * Passwords live here, never in cleartext on disk and never in the renderer.
 * Backed by Electron `safeStorage` (DPAPI on Windows / Keychain on macOS /
 * libsecret on Linux): a single encrypted blob in userData holds a
 * `host:port:user → password` map. If the OS has no encryption backend available
 * we keep creds in memory for the running session but refuse to write — better a
 * lost-on-quit password than a cleartext file.
 */

import { app, safeStorage } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import type { ProxyConfig } from '../shared/types'
import { credKey } from '../shared/proxyCreds'

let cache: Record<string, string> | null = null

function storePath(): string {
  return join(app.getPath('userData'), 'proxy-credentials.enc')
}

/**
 * N23 — is an OS credential backend available? When false, passwords are kept
 * in memory only (never written), so the renderer warns that they won't persist.
 */
export function isCredStoreAvailable(): boolean {
  try {
    return safeStorage.isEncryptionAvailable()
  } catch {
    return false
  }
}

function load(): Record<string, string> {
  if (cache) return cache
  cache = {}
  try {
    if (existsSync(storePath()) && safeStorage.isEncryptionAvailable()) {
      cache = JSON.parse(safeStorage.decryptString(readFileSync(storePath()))) as Record<string, string>
    }
  } catch {
    cache = {} // corrupt/unreadable blob — start empty rather than crash
  }
  return cache
}

function persist(): void {
  if (!cache) return
  try {
    if (!safeStorage.isEncryptionAvailable()) return // never write cleartext
    writeFileSync(storePath(), safeStorage.encryptString(JSON.stringify(cache)))
  } catch {
    /* best-effort; a failed write must not break a launch */
  }
}

// N1 — `rememberCred` used to encrypt+write the whole blob on every call, so a
// 1000-line credentialed import did ~1000 sync writes over a growing blob (≈O(n²),
// ~3.75 s UI freeze). Coalesce a burst into a single write: update the cache now,
// defer the encrypt+write to one `setImmediate` after the synchronous loop drains.
let pendingPersist: ReturnType<typeof setImmediate> | null = null
function schedulePersist(): void {
  if (pendingPersist) return
  pendingPersist = setImmediate(() => {
    pendingPersist = null
    persist()
  })
}

/**
 * Force any deferred write to disk now (call before quit so a coalesced burst
 * can't be lost on a fast exit).
 */
export function flushCreds(): void {
  if (pendingPersist) {
    clearImmediate(pendingPersist)
    pendingPersist = null
  }
  persist()
}

/** Store (or update) the secret for a proxy. No-op for credential-less proxies. */
export function rememberCred(proxy: ProxyConfig): void {
  if (!proxy.valid || !proxy.username || !proxy.password) return
  const s = load()
  const k = credKey(proxy.host, proxy.port, proxy.username)
  if (s[k] === proxy.password) return // unchanged — skip the encrypt+write
  s[k] = proxy.password
  schedulePersist()
}

/** Look up a stored secret by host:port:user. */
export function lookupCred(proxy: ProxyConfig): string | undefined {
  if (!proxy.username) return undefined
  return load()[credKey(proxy.host, proxy.port, proxy.username)]
}

/** Store a password the user re-entered for a known endpoint (A — shared import). */
export function setProxyCred(host: string, port: number, username: string, password: string): void {
  if (!username || !password) return
  rememberCred({ host, port, username, password, valid: true, raw: '' })
}

/**
 * Make `proxy` carry its secret for the in-memory runtime (login handler), and
 * keep the keychain in sync — without ever putting the secret on disk/IPC:
 *   - if the proxy arrived WITH a password (fresh launch, or migrating an old
 *     cleartext session file) → store it in the keychain;
 *   - if it arrived WITHOUT one (a redacted line round-tripped from the renderer,
 *     or a redacted session file) → re-hydrate it from the keychain.
 * Mutates `proxy` in place (filling `password`); safe to call on any proxy.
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
