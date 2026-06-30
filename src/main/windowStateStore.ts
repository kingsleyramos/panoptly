import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs'
import { writeFile, mkdir } from 'fs/promises'
import { join, dirname } from 'path'
import { log } from './log'

export interface WindowBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface PersistedWindowState {
  bounds?: WindowBounds
  maximized?: boolean
}

/**
 * Remembers the main window's size/position across launches (JSON under
 * userData). Writes are debounced during resize/move; a synchronous flush on
 * window close guarantees the final geometry survives quit.
 */

let cache: PersistedWindowState = {}
let loaded = false
let timer: ReturnType<typeof setTimeout> | null = null

function filePath(): string {
  return join(app.getPath('userData'), 'window-state.json')
}

function sanitize(raw: unknown): PersistedWindowState {
  const out: PersistedWindowState = {}
  if (raw && typeof raw === 'object') {
    const r = raw as Record<string, unknown>
    const b = r.bounds as Record<string, unknown> | undefined
    if (b && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(b[k]))) {
      out.bounds = {
        x: b.x as number,
        y: b.y as number,
        width: b.width as number,
        height: b.height as number,
      }
    }
    if (typeof r.maximized === 'boolean') out.maximized = r.maximized
  }
  return out
}

export function loadWindowState(): PersistedWindowState {
  if (loaded) return cache
  try {
    if (existsSync(filePath())) cache = sanitize(JSON.parse(readFileSync(filePath(), 'utf-8')))
  } catch {
    cache = {}
  }
  loaded = true
  return cache
}

export function setWindowState(patch: Partial<PersistedWindowState>): void {
  cache = { ...cache, ...patch }
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void persist(), 400)
}

/** Synchronous final write — call on window close before the app can quit. */
export function flushWindowState(): void {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  try {
    const p = filePath()
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(cache, null, 2), 'utf-8')
  } catch (err) {
    log.error('store.write', 'window-state sync write failed', { err: String(err) })
  }
}

async function persist(): Promise<void> {
  timer = null
  try {
    const p = filePath()
    await mkdir(dirname(p), { recursive: true })
    await writeFile(p, JSON.stringify(cache, null, 2), 'utf-8')
  } catch (err) {
    log.error('store.write', 'window-state write failed', { err: String(err) })
  }
}
