/**
 * Pure proxy-pool helpers, shared by the renderer hook and the main-owned store
 * (A). A pool is a named set of proxy lines. The lines are stored **redacted**
 * (endpoints only) by main — passwords go to the keychain — so the on-disk pool
 * file carries no secrets.
 */

export interface ProxyPool {
  id: string
  name: string
  /** Proxy lines (endpoint-only once stored by main; passwords live in the keychain). */
  proxies: string[]
  /** Epoch ms of the last save — used to sort most-recent-first. */
  updatedAt: number
}

/**
 * Normalise free-form pasted / imported text into proxy lines: split on any
 * newline style, trim, drop blank lines + comments (`#` / `//`) and the csv header.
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
        l.toLowerCase() !== 'proxy',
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

/** Insert or replace a pool **by name** (case-insensitive); newest-updated first. */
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
  return [next, ...pools.filter((p) => p.id !== next.id)].sort((a, b) => b.updatedAt - a.updatedAt)
}

export function renamePool(pools: ProxyPool[], id: string, name: string): ProxyPool[] {
  const trimmed = name.trim()
  if (!trimmed) return pools
  return pools.map((p) => (p.id === id ? { ...p, name: trimmed } : p))
}

export function deletePool(pools: ProxyPool[], id: string): ProxyPool[] {
  return pools.filter((p) => p.id !== id)
}

export function isPool(v: unknown): v is ProxyPool {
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

/** Validate + normalize a parsed blob into a sorted ProxyPool[] (newest first). */
export function sanitizePools(parsed: unknown): ProxyPool[] {
  if (!Array.isArray(parsed)) return []
  return parsed.filter(isPool).sort((a, b) => b.updatedAt - a.updatedAt)
}
