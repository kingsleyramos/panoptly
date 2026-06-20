/**
 * Workspace export presets (A — persistence/sharing unification).
 *
 * A "Workspace" is the single saved-arrangement concept (it replaces the old
 * Save Session + named Workspaces, and a proxy-only workspace is the old Pool).
 * Exporting writes a `*.panoptly-workspace.json` file you can share; A0 already
 * stripped every proxy password upstream, so no export ever carries a secret —
 * these presets only choose WHICH non-secret fields travel.
 */

import type { SessionFile } from './types'

/** File extension for shared workspaces (sign-off). */
export const WORKSPACE_EXT = 'panoptly-workspace.json'

export type ExportPreset = 'full' | 'share' | 'proxies'

export interface ExportPresetMeta {
  id: ExportPreset
  label: string
  description: string
}

/** UI metadata for the export menu; `share` is the safe default for sharing. */
export const EXPORT_PRESETS: ExportPresetMeta[] = [
  { id: 'share', label: 'Share-safe (layout + URLs)', description: 'No proxies — nothing about your provider leaves' },
  { id: 'full', label: 'Whole setup', description: 'Layout, URLs, and proxy endpoints (passwords never included)' },
  { id: 'proxies', label: 'Proxies only', description: 'Just the proxy endpoints — a reusable set' },
]

/** Apply a preset to the full snapshot, returning a new SessionFile to write. */
export function applyExportPreset(file: SessionFile, preset: ExportPreset): SessionFile {
  switch (preset) {
    case 'full':
      return file
    case 'share':
      // Layout + URLs, drop every proxy.
      return { ...file, cells: file.cells.map((c) => ({ ...c, proxy: undefined })) }
    case 'proxies':
      // Only the proxied cells, endpoints only — drop URLs (the old "pool").
      return {
        ...file,
        cells: file.cells.filter((c) => c.proxy).map((c) => ({ ...c, url: undefined })),
      }
    default:
      return file
  }
}
