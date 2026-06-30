/**
 * Main-owned proxy-pool store. Persists named proxy sets as
 * `userData/proxy-pools.json`, replacing the renderer localStorage.
 *
 * Critically, lines are stored **redacted** (endpoint-only): on save, each line's
 * password is moved into the OS keychain (resolveProxyCreds) and the stored line
 * is rebuilt without it. So the pool file — like session/workspace files — never
 * holds a cleartext credential, and a reloaded pool re-hydrates its passwords on
 * launch by host:port:user (the same path session restore uses).
 */

import { app } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import { parseProxyLine } from '../shared/proxyParser'
import { redactRaw } from '../shared/proxyCreds'
import { resolveProxyCreds } from './credStore'
import {
  type ProxyPool,
  upsertPoolByName,
  renamePool,
  deletePool,
  sanitizePools,
} from '../shared/proxyPools'
import { log } from './log'

function storePath(): string {
  return join(app.getPath('userData'), 'proxy-pools.json')
}

function load(): ProxyPool[] {
  try {
    if (existsSync(storePath())) {
      return sanitizePools(JSON.parse(readFileSync(storePath(), 'utf-8')))
    }
  } catch (err) {
    log.error('store.load', 'proxy-pools file corrupt — starting empty', { err: String(err) })
  }
  return []
}

function persist(list: ProxyPool[]): void {
  try {
    writeFileSync(storePath(), JSON.stringify(list, null, 2), 'utf-8')
  } catch (err) {
    log.error('store.write', 'proxy-pools write failed', { err: String(err) })
  }
}

/**
 * Move each line's secret into the keychain and return the endpoint-only line.
 * Unparseable lines are kept verbatim (there's no secret to extract).
 */
function redactLines(proxies: string[]): string[] {
  return proxies.map((line) => {
    const p = parseProxyLine(line)
    if (!p.valid) return line
    resolveProxyCreds(p) // store the password in the keychain
    return redactRaw(p)
  })
}

export function listPools(): ProxyPool[] {
  return load()
}

export function savePool(name: string, proxies: string[]): ProxyPool[] {
  if (!name.trim() || proxies.length === 0) return load()
  const next = upsertPoolByName(load(), name, redactLines(proxies))
  persist(next)
  return next
}

export function renamePoolById(id: string, name: string): ProxyPool[] {
  const next = renamePool(load(), id, name)
  persist(next)
  return next
}

export function removePool(id: string): ProxyPool[] {
  const next = deletePool(load(), id)
  persist(next)
  return next
}
