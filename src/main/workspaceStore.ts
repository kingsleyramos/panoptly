/**
 * Main-owned named-workspace store (A). Persists the named-workspace list as a
 * plain `userData/workspaces.json` — replacing the renderer's localStorage so
 * the data is a first-class file (backed up, inspectable) and consistent with
 * the rest of main-owned state. Each workspace's `data` is a redacted SessionFile
 * (A0), so no proxy passwords are stored here.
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

function storePath(): string {
  return join(app.getPath('userData'), 'workspaces.json')
}

function load(): Workspace[] {
  try {
    if (existsSync(storePath())) {
      return sanitizeWorkspaces(JSON.parse(readFileSync(storePath(), 'utf-8')))
    }
  } catch {
    /* corrupt/unreadable — start empty rather than crash */
  }
  return []
}

function persist(list: Workspace[]): void {
  try {
    writeFileSync(storePath(), JSON.stringify(list, null, 2), 'utf-8')
  } catch {
    /* best-effort */
  }
}

export function listWorkspaces(): Workspace[] {
  return load()
}

export function saveWorkspace(name: string, data: SessionFile): Workspace[] {
  if (!name.trim()) return load()
  const next = upsertWorkspaceByName(load(), name, data)
  persist(next)
  return next
}

export function removeWorkspace(id: string): Workspace[] {
  const next = deleteWorkspace(load(), id)
  persist(next)
  return next
}
