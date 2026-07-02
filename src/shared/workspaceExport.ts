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
import { redactRaw } from './proxyCreds'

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

/** Blank the proxy column of every launch preset (its labels/URLs are not
 *  sensitive). Presets ride IN the SessionFile (NAV-01), so an export that drops
 *  cell proxies must drop preset proxies too, or the endpoints/passwords would
 *  leak straight back through `...file`. */
function stripPresetProxies(presets: SessionFile['presets']): SessionFile['presets'] {
  return presets?.map((p) => ({ ...p, proxies: '' }))
}

/** Apply a preset to the full snapshot, returning a new SessionFile to write. */
export function applyExportPreset(file: SessionFile, preset: ExportPreset): SessionFile {
  switch (preset) {
    case 'full':
      // The whole backup — presets travel with their proxy lines intact.
      return file
    case 'share':
      // Layout + URLs, drop every proxy (cells and preset bundles alike).
      return {
        ...file,
        presets: stripPresetProxies(file.presets),
        cells: file.cells.map((c) => ({ ...c, proxy: undefined })),
      }
    case 'proxies':
      // Only the proxied cells, endpoints only — drop URLs (the old "pool"). The
      // preset bundles aren't cells; keep them out so no preset password rides along.
      return {
        ...file,
        presets: stripPresetProxies(file.presets),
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
  /** Each cell's display name (inline rename + frozen default). */
  nicknames: boolean
  /** Each cell's URL. */
  urls: boolean
  /** Each cell's proxy endpoint (host:port:user). */
  proxies: boolean
  /** Proxy PASSWORDS — written to the file in cleartext (off by default in the UI's
   *  warning sense, but defaulted on per the owner's request). Only meaningful when
   *  `proxies` is also on. */
  passwords: boolean
  /** Emulation: the mobile flag, the global viewport/location, and per-cell overrides. */
  emulation: boolean
  /** Each cell's session mode (persistent vs fresh cookie store). */
  sessionMode: boolean
  /** Tier-1 (behavioral) app settings. */
  settings: boolean
}

export type ExportFieldGroup = 'cells' | 'settings'

export interface ExportFieldMeta {
  key: keyof WorkspaceExportSelection
  label: string
  /** Which section the chip sits in (the modal's two groups). */
  group: ExportFieldGroup
  /** Tooltip shown next to the checkbox in the modal. */
  tooltip: string
  /** Render with a security warning (e.g. passwords in cleartext). */
  danger?: boolean
}

/** The toggleable fields shown in the Save/Export Workspace modal, grouped. The grid
 *  layout, cell skeleton, and the view/table layout always travel unless unticked
 *  here; passwords are the one security-sensitive field. */
export const EXPORT_FIELDS: ExportFieldMeta[] = [
  { key: 'nicknames', label: 'Nicknames', group: 'cells', tooltip: "Each cell's display name (your rename, or the default #)." },
  { key: 'urls', label: 'URLs', group: 'cells', tooltip: "Each cell's web address, so it reopens on the same page." },
  { key: 'proxies', label: 'Proxies (host:port)', group: 'cells', tooltip: "Each cell's proxy host, port and username." },
  { key: 'passwords', label: 'Passwords', group: 'cells', tooltip: 'Writes proxy passwords into the file IN CLEARTEXT, so it opens elsewhere without re-entry. Anyone with the file can read them.', danger: true },
  { key: 'emulation', label: 'Emulation & viewport', group: 'cells', tooltip: 'Mobile flag, global viewport/location, and per-cell viewport/zoom/device/location overrides.' },
  { key: 'sessionMode', label: 'Session mode', group: 'cells', tooltip: 'Whether each cell uses a persistent or fresh cookie store.' },
  { key: 'settings', label: 'App settings', group: 'settings', tooltip: 'Behavioral settings (launch, privacy, density, label modes). Machine-resource settings — memory limits, window size — are never saved.' },
]

/** The modal's two section headings (in order). */
export const EXPORT_GROUPS: { id: ExportFieldGroup; label: string }[] = [
  { id: 'cells', label: 'Cells & layout' },
  { id: 'settings', label: 'App settings' },
]

/** Everything on — the default (per the owner: every option checked, incl. passwords). */
export const DEFAULT_EXPORT_SELECTION: WorkspaceExportSelection = {
  nicknames: true,
  urls: true,
  proxies: true,
  passwords: true,
  emulation: true,
  sessionMode: true,
  settings: true,
}

/**
 * Apply a field selection to the full snapshot. The grid layout, cell skeleton, and
 * the view/table UI state always travel; unticked fields are stripped from every cell
 * (name / URL / proxy / session mode), or reset (emulation / settings). Passwords are
 * gated at build time (buildSessionFile), but stripped here too as a safety net.
 * Returns a new SessionFile to write.
 */
export function applyWorkspaceSelection(
  file: SessionFile,
  sel: WorkspaceExportSelection,
): SessionFile {
  return {
    ...file,
    mobileEmulation: sel.emulation ? file.mobileEmulation : false,
    ui: sel.emulation ? file.ui : file.ui ? { ...file.ui, emulation: undefined } : file.ui,
    settings: sel.settings ? file.settings : undefined,
    // Presets carry proxy lines (NAV-01) — honor the Proxies tick for them too, or
    // the endpoints would leak through `...file`. Passwords are already gated at
    // build time (buildSessionFile with includePasswords: sel.passwords).
    presets: sel.proxies ? file.presets : stripPresetProxies(file.presets),
    cells: file.cells.map((c) => ({
      ...c,
      label: sel.nicknames ? c.label : undefined,
      defaultName: sel.nicknames ? c.defaultName : undefined,
      url: sel.urls ? c.url : undefined,
      proxy: sel.proxies
        ? sel.passwords
          ? c.proxy
          : // strip the password AND rebuild the raw line without it (the embedded
            // `user:pass@host` would otherwise leak it even with password unset).
            c.proxy && { ...c.proxy, password: undefined, raw: redactRaw(c.proxy) }
        : undefined,
      override: sel.emulation ? c.override : undefined,
      locationOverride: sel.emulation ? c.locationOverride : undefined, // M-13
      persistent: sel.sessionMode ? c.persistent : false,
    })),
  }
}
