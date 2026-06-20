/**
 * Saved proxy pools (M9 → A) — reusable named sets of proxy lines.
 *
 * The list is now owned by main (`userData/proxy-pools.json`, via
 * `window.panoptly.proxyPool.*`), which stores lines **redacted** (passwords go
 * to the OS keychain). This module provides the React hook + a one-time migration
 * from the legacy localStorage store; pure helpers live in `shared/proxyPools`
 * and are re-exported here for existing call sites + tests.
 */

import * as React from 'react'
import {
  type ProxyPool,
  makePoolId,
  upsertPoolByName,
  renamePool,
  deletePool,
  sanitizePools,
  parseProxyFileText,
  dedupeProxies,
  poolToText,
} from '../../../shared/proxyPools'

export type { ProxyPool }
export {
  makePoolId,
  upsertPoolByName,
  renamePool,
  deletePool,
  parseProxyFileText,
  dedupeProxies,
  poolToText,
}

/** Legacy localStorage key (pre-A); read once to migrate into the main store. */
const KEY = 'panoptly.proxyPools'

/** Read the legacy localStorage list (used only for the one-time migration). */
export function loadPools(): ProxyPool[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw === null) return []
    return sanitizePools(JSON.parse(raw) as unknown)
  } catch {
    return []
  }
}

/** Write the legacy localStorage list (kept for back-compat + tests). */
export function savePools(pools: ProxyPool[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(pools))
  } catch {
    // Best-effort — quota / availability errors are non-fatal.
  }
}

// ── React hook ──────────────────────────────────────────────────────────────

export interface UseProxyPools {
  pools: ProxyPool[]
  /** Save `proxies` under `name`, overwriting a same-named pool. */
  saveAs: (name: string, proxies: string[]) => void
  rename: (id: string, name: string) => void
  remove: (id: string) => void
}

/** Proxy-pool store backed by the main process (keychain-redacted at rest). */
export function useProxyPools(): UseProxyPools {
  const [pools, setPools] = React.useState<ProxyPool[]>([])

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      // One-time migration: lift any legacy localStorage pools into the main
      // store (which redacts them), then drop the localStorage key.
      const legacy = loadPools()
      if (legacy.length > 0) {
        for (const p of legacy) await window.panoptly.proxyPool.save(p.name, p.proxies)
        try {
          localStorage.removeItem(KEY)
        } catch {
          /* ignore */
        }
      }
      const list = await window.panoptly.proxyPool.list()
      if (!cancelled) setPools(list)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const saveAs = React.useCallback((name: string, proxies: string[]): void => {
    if (!name.trim() || proxies.length === 0) return
    void window.panoptly.proxyPool.save(name, proxies).then(setPools)
  }, [])
  const rename = React.useCallback((id: string, name: string): void => {
    void window.panoptly.proxyPool.rename(id, name).then(setPools)
  }, [])
  const remove = React.useCallback((id: string): void => {
    void window.panoptly.proxyPool.delete(id).then(setPools)
  }, [])

  return { pools, saveAs, rename, remove }
}
