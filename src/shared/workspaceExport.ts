/**
 * Workspace export presets.
 *
 * A "Workspace" is the single saved-arrangement concept (it replaces the old
 * Save Session + named Workspaces, and a proxy-only workspace is the old Pool).
 * Exporting writes a `*.panoptly-workspace.json` file you can share; every proxy
 * password is already stripped upstream, so no export ever carries a secret —
 * these presets only choose WHICH non-secret fields travel.
 */

import type { SessionFile, AppSettings } from './types'

/** File extension for shared workspaces. */
export const WORKSPACE_EXT = 'panoptly-workspace.json'

// ── Settings tiering (two-tier, VS Code / JetBrains model) ───────────────────
// Behavioral settings (Tier 1) travel in the workspace file and cascade over the
// app defaults on Open. Machine-resource settings (Tier 2) are tied to the install
// — the memory-governor RAM limits, restore-on-startup, and onboarding flag — and
// are NEVER written to a portable file; they stay per-machine. So a workspace from a
// 64 GB box can't force its memory caps onto a 16 GB laptop.
export const TIER2_SETTING_KEYS: ReadonlyArray<keyof AppSettings> = [
  'memGovernorEnabled',
  'memMaxAwakeCells',
  'memRamWarnMb',
  'memRamBudgetMb',
  'memSystemPct',
  'restoreOnStartup',
  'onboardingSeen',
]

/** The Tier-1 (portable, behavioral) slice of the settings — everything except the
 *  machine-resource keys. */
export function tier1Settings(s: AppSettings): Partial<AppSettings> {
  const out: Partial<AppSettings> = { ...s }
  for (const k of TIER2_SETTING_KEYS) delete out[k]
  return out
}

/** Sanitise a restored file's settings to the Tier-1 slice before applying it, so a
 *  malicious/old file can never push machine-resource settings onto this install. */
export function restorableSettings(s: Partial<AppSettings> | undefined): Partial<AppSettings> {
  if (!s || typeof s !== 'object') return {}
  const out: Partial<AppSettings> = { ...s }
  for (const k of TIER2_SETTING_KEYS) delete out[k]
  return out
}

export type ExportPreset = 'full' | 'share' | 'proxies'

export interface ExportPresetMeta {
  id: ExportPreset
  label: string
  description: string
}

/**
 * UI metadata for the Save Workspace presets — each subtitle spells out what
 * travels, especially that the share-safe preset excludes credentials.
 * Passwords are never written to any file regardless of preset.
 */
export const EXPORT_PRESETS: ExportPresetMeta[] = [
  { id: 'share', label: 'Share-safe (layout + URLs)', description: 'Layout and URLs only; no proxy endpoints or passwords leave your machine' },
  { id: 'full', label: 'Whole setup', description: 'Layout, URLs, and proxy endpoints; passwords are never included' },
  { id: 'proxies', label: 'Proxies only', description: 'Just the proxy endpoints (host:port): a reusable set, no passwords' },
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

// ── Granular export selection (Export Workspace… modal) ──────────────────────
// The modal lets the user tick exactly which non-secret fields travel, replacing
// the fixed presets at the UI. The grid layout and the cell skeleton are always
// included (a workspace file must carry them to reopen); passwords are never
// written by any path (redacted upstream in buildSessionFile).

export interface WorkspaceExportSelection {
  /** Each cell's URL. */
  urls: boolean
  /** Each cell's proxy endpoint (host:port:user) — never the password. */
  proxies: boolean
  /** The grid's mobile-emulation flag. */
  emulation: boolean
}

export interface ExportFieldMeta {
  key: keyof WorkspaceExportSelection
  label: string
  /** Tooltip shown next to the checkbox in the modal. */
  tooltip: string
}

/** The toggleable fields shown in the Export Workspace modal (+ their tooltips). */
export const EXPORT_FIELDS: ExportFieldMeta[] = [
  { key: 'urls', label: 'Cell URLs', tooltip: "Each cell's web address, so it reopens on the same page." },
  { key: 'proxies', label: 'Proxy endpoints', tooltip: "Each cell's proxy host, port and username. Passwords are never written to any file." },
  { key: 'emulation', label: 'Mobile emulation', tooltip: 'Whether the grid renders pages in mobile-device emulation mode.' },
]

/** Everything on — the default a user sees when opening the Export modal. */
export const DEFAULT_EXPORT_SELECTION: WorkspaceExportSelection = {
  urls: true,
  proxies: true,
  emulation: true,
}

/**
 * Apply a field selection to the full snapshot. Layout + the cell skeleton always
 * travel; unticked fields are stripped from every cell (URL / proxy) or reset
 * (emulation). Returns a new SessionFile to write.
 */
export function applyWorkspaceSelection(
  file: SessionFile,
  sel: WorkspaceExportSelection,
): SessionFile {
  return {
    ...file,
    mobileEmulation: sel.emulation ? file.mobileEmulation : false,
    cells: file.cells.map((c) => ({
      ...c,
      url: sel.urls ? c.url : undefined,
      proxy: sel.proxies ? c.proxy : undefined,
    })),
  }
}
