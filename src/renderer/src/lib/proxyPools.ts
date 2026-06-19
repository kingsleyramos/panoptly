/**
 * Saved proxy pools (M9) — reusable named sets of proxy lines.
 *
 * A "pool" is just a named list of raw proxy lines the user can save once and
 * reload into the Proxies import box at any time. Pools persist in localStorage
 * (renderer-owned UI data, same store family as `uiState`). The parsing /
 * mutation helpers are pure so they can be unit-tested without a DOM.
 */

import * as React from 'react'

export interface ProxyPool {
  id: string
  name: string
  /** Raw proxy lines, exactly as the user pasted/imported them. */
  proxies: string[]
  /** Epoch ms of the last save — used to sort most-recent-first. */
  updatedAt: number
}

const KEY = 'panoptly.proxyPools'

// ── Pure helpers ────────────────────────────────────────────────────────────

/**
 * Normalise free-form pasted / imported text into proxy lines: split on any
 * newline style, trim each line, and drop blank lines and comments (`#` / `//`).
 * Comments let a `.txt` export carry headers without polluting the pool.
 */
export function parseProxyFileText(text: string): string[] {
  return text
    .split(/\r\n|\r|\n/)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l.length > 0 &&
        !l.startsWith('#') &&
        !l.startsWith('//') &&
        l.toLowerCase() !== 'proxy', // skip the .csv header we export
    )
}

/** Drop duplicate lines, preserving first-seen order. */
export function dedupeProxies(lines: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const l of lines) {
    if (seen.has(l)) continue
    seen.add(l)
    out.push(l)
  }
  return out
}

/** One pool back to import-box text (one proxy per line). */
export function poolToText(pool: Pick<ProxyPool, 'proxies'>): string {
  return pool.proxies.join('\n')
}

export function makePoolId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `pool-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }
}

/**
 * Insert a new pool or replace an existing one **by name** (case-insensitive),
 * so "Save" over an existing name overwrites rather than duplicating. Returns a
 * new array sorted most-recently-updated first.
 */
export function upsertPoolByName(
  pools: ProxyPool[],
  name: string,
  proxies: string[],
  now = Date.now(),
): ProxyPool[] {
  const trimmed = name.trim()
  const existing = pools.find((p) => p.name.toLowerCase() === trimmed.toLowerCase())
  const next: ProxyPool = existing
    ? { ...existing, name: trimmed, proxies, updatedAt: now }
    : { id: makePoolId(), name: trimmed, proxies, updatedAt: now }
  const others = pools.filter((p) => p.id !== next.id)
  return [next, ...others].sort((a, b) => b.updatedAt - a.updatedAt)
}

export function renamePool(pools: ProxyPool[], id: string, name: string): ProxyPool[] {
  const trimmed = name.trim()
  if (!trimmed) return pools
  return pools.map((p) => (p.id === id ? { ...p, name: trimmed } : p))
}

export function deletePool(pools: ProxyPool[], id: string): ProxyPool[] {
  return pools.filter((p) => p.id !== id)
}

// ── Persistence ─────────────────────────────────────────────────────────────

function isPool(v: unknown): v is ProxyPool {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  return (
    typeof o.id === 'string' &&
    typeof o.name === 'string' &&
    Array.isArray(o.proxies) &&
    o.proxies.every((x) => typeof x === 'string') &&
    typeof o.updatedAt === 'number'
  )
}

export function loadPools(): ProxyPool[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw === null) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isPool).sort((a, b) => b.updatedAt - a.updatedAt)
  } catch {
    return []
  }
}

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

/** Stateful proxy-pool store backed by localStorage; persists on every change. */
export function useProxyPools(): UseProxyPools {
  const [pools, setPools] = React.useState<ProxyPool[]>(() => loadPools())

  const saveAs = React.useCallback(
    (name: string, proxies: string[]): void => {
      if (!name.trim() || proxies.length === 0) return
      setPools((cur) => {
        const next = upsertPoolByName(cur, name, proxies)
        savePools(next)
        return next
      })
    },
    [],
  )
  const rename = React.useCallback(
    (id: string, name: string): void => setPools((cur) => {
      const next = renamePool(cur, id, name)
      savePools(next)
      return next
    }),
    [],
  )
  const remove = React.useCallback(
    (id: string): void => setPools((cur) => {
      const next = deletePool(cur, id)
      savePools(next)
      return next
    }),
    [],
  )

  return { pools, saveAs, rename, remove }
}
