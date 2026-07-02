/**
 * In-memory Launch presets (NAV-01) — named snapshots of the three Launch-sheet
 * paste columns (labels / URLs / proxies). Held in main and round-tripped through
 * the WORKSPACE FILE (buildSessionFile includes them; restore + the last-session
 * auto-save populate them), so presets travel with a workspace and survive a
 * restart. A "Save as preset" writes here and triggers an auto-save. Proxy lines
 * carry passwords like cell proxies (redacted only on an Export-strip).
 *
 * This replaces the old global, proxy-only `proxy-pools.json` pools, whose launch
 * box no longer existed (a dead end). Those pools are migrated in once.
 */

import { app } from 'electron'
import { existsSync, readFileSync, renameSync } from 'fs'
import { join } from 'path'
import type { LaunchPreset } from '../shared/types'
import { log } from './log'

/** The one field-shape the migration reads out of a legacy `proxy-pools.json`. */
interface LegacyProxyPool {
  name?: string
  proxies?: string[]
}

let presets: LaunchPreset[] = []
let seq = 0
function nextId(): string {
  return `preset-${Date.now().toString(36)}-${(seq++).toString(36)}`
}

export function listPresets(): LaunchPreset[] {
  return presets
}

/** Save (add, or overwrite an existing preset of the same name) the current columns. */
export function savePreset(name: string, cols: { labels: string; urls: string; proxies: string }): LaunchPreset[] {
  const nm = name.trim()
  if (!nm) return presets
  const existing = presets.find((p) => p.name.toLowerCase() === nm.toLowerCase())
  if (existing) {
    existing.name = nm
    existing.labels = cols.labels
    existing.urls = cols.urls
    existing.proxies = cols.proxies
  } else {
    presets.push({ id: nextId(), name: nm, labels: cols.labels, urls: cols.urls, proxies: cols.proxies })
  }
  return presets
}

export function deletePreset(id: string): LaunchPreset[] {
  presets = presets.filter((p) => p.id !== id)
  return presets
}

/** Replace the in-memory presets (on a workspace / last-session restore). */
export function setPresets(next: LaunchPreset[] | undefined): void {
  presets = Array.isArray(next) ? next.map((p) => ({ ...p })) : []
}

/**
 * One-time migration of the legacy global proxy pools into presets. The old
 * `proxy-pools.json` pools were proxy-only and their launch box was gone (NAV-01
 * dead end), so each becomes a proxy-only preset (labels/urls blank). Runs once —
 * the source file is renamed afterward so it never re-imports — and only when no
 * presets already exist (a restored workspace's presets take precedence).
 */
export function migratePoolsToPresets(): void {
  if (presets.length > 0) return
  const src = join(app.getPath('userData'), 'proxy-pools.json')
  if (!existsSync(src)) return
  try {
    const pools = JSON.parse(readFileSync(src, 'utf-8')) as LegacyProxyPool[]
    if (Array.isArray(pools)) {
      for (const pool of pools) {
        if (pool?.name && Array.isArray(pool.proxies) && pool.proxies.length) {
          presets.push({ id: nextId(), name: pool.name, labels: '', urls: '', proxies: pool.proxies.join('\n') })
        }
      }
    }
    // Rename (not delete) so the migration can't re-run and the old data is recoverable.
    renameSync(src, `${src}.migrated`)
    if (presets.length) log.info('presets.migrate', `migrated ${presets.length} proxy pool(s) to launch presets`)
  } catch (err) {
    log.error('presets.migrate', 'proxy-pool migration failed', { err: String(err) })
  }
}
