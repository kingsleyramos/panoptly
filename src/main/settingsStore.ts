import { app } from 'electron'
import { existsSync, readFileSync } from 'fs'
import { writeFile, mkdir } from 'fs/promises'
import { join, dirname } from 'path'
import { DEFAULT_APP_SETTINGS } from '../shared/constants'
import type { AppSettings, AppSettingsPatch } from '../shared/types'
import { mergeSettings, sanitizeSettings } from './settingsSchema'
import { log } from './log'

/**
 * Tiny persistent settings store (JSON under userData). Loaded lazily on first
 * access — which always happens after `app` is ready — merged over defaults so
 * unknown/missing keys degrade gracefully, and written back debounced so rapid
 * `set` calls (e.g. typing) collapse into one disk write.
 *
 * Validation lives in `settingsSchema` (pure, unit-tested); this owns IO + cache.
 * It is the foundation the rest of the app reads from — defaults, the launch
 * pipeline, and the proxy pool.
 */

let cache: AppSettings = { ...DEFAULT_APP_SETTINGS }
let loaded = false
let writeTimer: ReturnType<typeof setTimeout> | null = null
// True when an EXISTING settings file failed to parse and we reset to defaults.
// The renderer surfaces this once on startup so the reset isn't silent.
let settingsWasReset = false

function filePath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

export function loadSettings(): AppSettings {
  if (loaded) return cache
  try {
    const p = filePath()
    if (existsSync(p)) cache = mergeSettings(JSON.parse(readFileSync(p, 'utf-8')))
  } catch {
    // An existing file we couldn't read/parse — the user's config is now gone.
    cache = { ...DEFAULT_APP_SETTINGS }
    settingsWasReset = true
  }
  loaded = true
  return cache
}

/** Did startup reset a corrupt/unreadable settings file to defaults? */
export function wasSettingsReset(): boolean {
  return settingsWasReset
}

export function getSettings(): AppSettings {
  return loaded ? cache : loadSettings()
}

export function setSettings(patch: AppSettingsPatch): AppSettings {
  cache = { ...getSettings(), ...sanitizeSettings(patch) }
  schedulePersist()
  return cache
}

function schedulePersist(): void {
  if (writeTimer) clearTimeout(writeTimer)
  writeTimer = setTimeout(() => void persist(), 250)
}

async function persist(): Promise<void> {
  writeTimer = null
  try {
    const p = filePath()
    await mkdir(dirname(p), { recursive: true })
    await writeFile(p, JSON.stringify(cache, null, 2), 'utf-8')
  } catch (err) {
    log.error('store.write', 'settings write failed', { err: String(err) })
  }
}
