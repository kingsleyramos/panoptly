/**
 * Named workspaces. The list is owned by main
 * (`userData/workspaces.json`, via `window.panoptly.workspace.*`); this module
 * provides the React hook. Pure helpers live in `shared/workspaces` and are
 * re-exported here for existing call sites + tests.
 */

import * as React from 'react'
import type { SessionFile } from '../../../shared/types'
import {
  type Workspace,
  makeWorkspaceId,
  upsertWorkspaceByName,
  deleteWorkspace,
} from '../../../shared/workspaces'

export type { Workspace }
export { makeWorkspaceId, upsertWorkspaceByName, deleteWorkspace }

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
