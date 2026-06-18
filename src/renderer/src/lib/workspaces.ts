/**
 * Named workspaces (M18) — a one-click saved arrangement (grid + cells + layout),
 * stored locally. The actual grid/cell snapshot is a `SessionFile` produced by
 * main (`session.snapshot`) and restored by main (`session.restore`); this module
 * just persists the named list. Pure helpers are unit-tested.
 */

import * as React from 'react'
import type { SessionFile } from '../../../shared/types'

export interface Workspace {
  id: string
  name: string
  savedAt: number
  data: SessionFile
}

const KEY = 'panoptly.workspaces'

export function makeWorkspaceId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }
}

/** Insert or replace a workspace **by name** (case-insensitive), newest first. */
export function upsertWorkspaceByName(
  list: Workspace[],
  name: string,
  data: SessionFile,
  now = Date.now(),
): Workspace[] {
  const trimmed = name.trim()
  const existing = list.find((w) => w.name.toLowerCase() === trimmed.toLowerCase())
  const next: Workspace = existing
    ? { ...existing, name: trimmed, data, savedAt: now }
    : { id: makeWorkspaceId(), name: trimmed, data, savedAt: now }
  return [next, ...list.filter((w) => w.id !== next.id)].sort((a, b) => b.savedAt - a.savedAt)
}

export function deleteWorkspace(list: Workspace[], id: string): Workspace[] {
  return list.filter((w) => w.id !== id)
}

function isWorkspace(v: unknown): v is Workspace {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  return (
    typeof o.id === 'string' &&
    typeof o.name === 'string' &&
    typeof o.savedAt === 'number' &&
    !!o.data &&
    typeof o.data === 'object'
  )
}

export function loadWorkspaces(): Workspace[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw === null) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isWorkspace).sort((a, b) => b.savedAt - a.savedAt)
  } catch {
    return []
  }
}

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
  const [workspaces, setWorkspaces] = React.useState<Workspace[]>(() => loadWorkspaces())
  const saveAs = React.useCallback((name: string, data: SessionFile): void => {
    if (!name.trim()) return
    setWorkspaces((cur) => {
      const next = upsertWorkspaceByName(cur, name, data)
      saveWorkspaces(next)
      return next
    })
  }, [])
  const remove = React.useCallback((id: string): void => {
    setWorkspaces((cur) => {
      const next = deleteWorkspace(cur, id)
      saveWorkspaces(next)
      return next
    })
  }, [])
  return { workspaces, saveAs, remove }
}
