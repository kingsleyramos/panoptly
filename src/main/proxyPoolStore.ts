/**
 * Main-owned proxy-pool store. Persists named proxy sets as
 * `userData/proxy-pools.json`, replacing the renderer localStorage.
 *
 * DLG-08: lines are stored VERBATIM (with any password), like the workspace file —
 * passwords persist in files now, not an OS keychain. Each secret is also
 * remembered in the session cache on save so a redacted round-trip re-attaches
 * during the run. So the pool file is credential-bearing; keep it private.
 */

import { app } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import { parseProxyLine } from '../shared/proxyParser'
import { resolveProxyCreds } from './proxyCredCache'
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
 * Remember each valid line's secret in the session cache, and keep the line
 * verbatim (with its password) for the pool file — passwords persist in files now
 * (DLG-08). Unparseable lines pass through unchanged.
 */
function rememberLines(proxies: string[]): string[] {
  return proxies.map((line) => {
    const p = parseProxyLine(line)
    if (p.valid) resolveProxyCreds(p)
    return line
  })
}

export function listPools(): ProxyPool[] {
  return load()
}

export function savePool(name: string, proxies: string[]): ProxyPool[] {
  if (!name.trim() || proxies.length === 0) return load()
  const next = upsertPoolByName(load(), name, rememberLines(proxies))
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
