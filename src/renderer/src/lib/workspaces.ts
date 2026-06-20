/**
 * Named workspaces (M18 → A). The list is now owned by main
 * (`userData/workspaces.json`, via `window.panoptly.workspace.*`); this module
 * provides the React hook and a one-time migration from the legacy localStorage
 * store. Pure helpers live in `shared/workspaces` and are re-exported here for
 * existing call sites + tests.
 */

import * as React from 'react'
import type { SessionFile } from '../../../shared/types'
import {
  type Workspace,
  makeWorkspaceId,
  upsertWorkspaceByName,
  deleteWorkspace,
  sanitizeWorkspaces,
} from '../../../shared/workspaces'

export type { Workspace }
export { makeWorkspaceId, upsertWorkspaceByName, deleteWorkspace }

/** Legacy localStorage key (pre-A); read once to migrate into the main store. */
const KEY = 'panoptly.workspaces'

/** Read the legacy localStorage list (used only for the one-time migration). */
export function loadWorkspaces(): Workspace[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw === null) return []
    return sanitizeWorkspaces(JSON.parse(raw) as unknown)
  } catch {
    return []
  }
}

/** Write the legacy localStorage list (kept for back-compat + tests). */
export function saveWorkspaces(list: Workspace[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* best-effort */
  }
}

export interface UseWorkspaces {
  workspaces: Workspace[]
  saveAs: (name: string, data: SessionFile) => void
  remove: (id: string) => void
}

export function useWorkspaces(): UseWorkspaces {
  const [workspaces, setWorkspaces] = React.useState<Workspace[]>([])

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      // One-time migration: lift any legacy localStorage workspaces into the
      // main-owned store, then drop the localStorage key so it never re-runs.
      const legacy = loadWorkspaces()
      if (legacy.length > 0) {
        for (const w of legacy) await window.panoptly.workspace.save(w.name, w.data)
        try {
          localStorage.removeItem(KEY)
        } catch {
          /* ignore */
        }
      }
      const list = await window.panoptly.workspace.list()
      if (!cancelled) setWorkspaces(list)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const saveAs = React.useCallback((name: string, data: SessionFile): void => {
    if (!name.trim()) return
    void window.panoptly.workspace.save(name, data).then(setWorkspaces)
  }, [])

  const remove = React.useCallback((id: string): void => {
    void window.panoptly.workspace.delete(id).then(setWorkspaces)
  }, [])

  return { workspaces, saveAs, remove }
}
