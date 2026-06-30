/**
 * Main-owned named-workspace store. Persists the named-workspace list as a
 * plain `userData/workspaces.json` — replacing the renderer's localStorage so
 * the data is a first-class file (backed up, inspectable) and consistent with
 * the rest of main-owned state. Each workspace's `data` is a redacted SessionFile,
 * so no proxy passwords are stored here.
 */

import { app } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import type { SessionFile } from '../shared/types'
import {
  type Workspace,
  upsertWorkspaceByName,
  deleteWorkspace,
  sanitizeWorkspaces,
} from '../shared/workspaces'
import { redactProxy } from '../shared/proxyCreds'
import { log } from './log'

// L-6: defense-in-depth — re-run proxy redaction before writing to disk even
// though callers are expected to pass already-redacted data. Mirrors proxyPoolStore's
// redactLines pattern; a future caller that forgets to redact won't write a password.
function redactSessionFile(file: SessionFile): SessionFile {
  return {
    ...file,
    cells: file.cells.map((c) => ({ ...c, proxy: redactProxy(c.proxy) })),
  }
}

function storePath(): string {
  return join(app.getPath('userData'), 'workspaces.json')
}

function load(): Workspace[] {
  try {
    if (existsSync(storePath())) {
      return sanitizeWorkspaces(JSON.parse(readFileSync(storePath(), 'utf-8')))
    }
  } catch (err) {
    log.error('store.load', 'workspaces file corrupt — starting empty', { err: String(err) })
  }
  return []
}

function persist(list: Workspace[]): void {
  try {
    writeFileSync(storePath(), JSON.stringify(list, null, 2), 'utf-8')
  } catch (err) {
    log.error('store.write', 'workspaces write failed', { err: String(err) })
  }
}

export function listWorkspaces(): Workspace[] {
  return load()
}

export function saveWorkspace(name: string, data: SessionFile): Workspace[] {
  if (!name.trim()) return load()
  const next = upsertWorkspaceByName(load(), name, redactSessionFile(data))
  persist(next)
  return next
}

export function removeWorkspace(id: string): Workspace[] {
  const next = deleteWorkspace(load(), id)
  persist(next)
  return next
}
