/**
 * Pure named-workspace helpers, shared by the renderer hook and the main-process
 * userData store (A — persistence unification). A Workspace is a named, saved
 * arrangement; its `data` is a redacted SessionFile (A0 strips proxy passwords),
 * so the on-disk store carries no secrets.
 */

import type { SessionFile } from './types'

export interface Workspace {
  id: string
  name: string
  savedAt: number
  data: SessionFile
}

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

export function isWorkspace(v: unknown): v is Workspace {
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

/** Validate + normalize a parsed blob into a sorted Workspace[] (newest first). */
export function sanitizeWorkspaces(parsed: unknown): Workspace[] {
  if (!Array.isArray(parsed)) return []
  return parsed.filter(isWorkspace).sort((a, b) => b.savedAt - a.savedAt)
}
