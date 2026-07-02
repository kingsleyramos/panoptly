import type { Cell, GridLayout, WorkspaceUiState } from './cell';
import type { AppSettings } from './settings';
import type { ExportPreset, WorkspaceExportSelection } from '../workspaceExport';

export interface SessionFile {
  /** 1 = original; 2 = workspace snapshot (per-cell label/name/mute/override + the
   *  view/table/emulation state). Readers accept both; writers emit 2. */
  version: 1 | 2
  layout: GridLayout
  mobileEmulation: boolean
  /** The view/table chrome state (snapshot v2). Absent in v1 / partial saves. */
  ui?: WorkspaceUiState
  /** Tier-1 (behavioral) app settings that travel with the workspace, applied on
   *  Open (cascade over app defaults). Machine-resource settings (governor RAM
   *  limits, restore-on-startup, onboarding) are deliberately excluded — see
   *  TIER2_SETTING_KEYS. Absent when the user unticks "App settings" on save. */
  settings?: Partial<AppSettings>
  cells: Array<
    Pick<
      Cell,
      | 'id' | 'slotIndex' | 'state' | 'partition' | 'persistent' | 'proxy' | 'url'
      | 'parkReason' | 'parkDetail' | 'label' | 'defaultName' | 'muted' | 'override'
      | 'locationOverride'
    >
  >
  /** Named Launch presets that travel with this workspace (NAV-01). Absent when
   *  the user unticks "Presets" on save, or on an older file. */
  presets?: LaunchPreset[]
}

/**
 * A named Launch preset — a snapshot of the three Launch-sheet paste columns
 * (labels / URLs / proxies), stored INSIDE the workspace file so it travels with
 * it (unlike the old global proxy pools). Each column is newline-joined text,
 * applied verbatim into the sheet. Proxy lines carry passwords like cell proxies
 * (embedded on save, redacted on an Export-strip).
 */
export interface LaunchPreset {
  id: string
  name: string
  labels: string
  urls: string
  proxies: string
}

/** Restore a named workspace from a previously-snapshotted SessionFile. */
export interface WorkspaceRestoreArgs { file: SessionFile }
export interface WorkspaceExportArgs { preset: ExportPreset }
/** Export Workspace modal: the per-field selection the user ticked. */
export interface WorkspaceExportSelectionArgs { selection: WorkspaceExportSelection }
export interface WorkspaceSaveArgs { name: string; data: SessionFile }
export interface WorkspaceDeleteArgs { id: string }
export interface PoolSaveArgs { name: string; proxies: string[] }
export interface PoolRenameArgs { id: string; name: string }
export interface PoolDeleteArgs { id: string }

/** Save (add or overwrite-by-name) a Launch preset from the current sheet columns. */
export interface PresetSaveArgs { name: string; labels: string; urls: string; proxies: string }
export interface PresetDeleteArgs { id: string }
