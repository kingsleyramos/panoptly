/**
 * Saved proxy pools — reusable named sets of proxy lines.
 *
 * The list is owned by main (`userData/proxy-pools.json`, via
 * `window.panoptly.proxyPool.*`), which stores lines verbatim, passwords included
 * (DLG-08 — the pool file is credential-bearing, like the workspace file). This
 * module provides the React hook; pure helpers live in `shared/proxyPools` and are
 * re-exported here for existing call sites + tests.
 */

import * as React from 'react'
import {
  type ProxyPool,
  makePoolId,
  upsertPoolByName,
  renamePool,
  deletePool,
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

// ── React hook ──────────────────────────────────────────────────────────────

export interface UseProxyPools {
  pools: ProxyPool[]
  /** Save `proxies` under `name`, overwriting a same-named pool. */
  saveAs: (name: string, proxies: string[]) => void
  rename: (id: string, name: string) => void
  remove: (id: string) => void
}

/** Proxy-pool store backed by the main process (userData/proxy-pools.json). */
export function useProxyPools(): UseProxyPools {
  const [pools, setPools] = React.useState<ProxyPool[]>([])

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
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
