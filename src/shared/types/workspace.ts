import type { Cell, GridLayout, WorkspaceUiState } from './cell';
import type { AppSettings } from './settings';
import type { ExportPreset, WorkspaceExportSelection } from '../workspaceExport';

export interface SessionFile {
  /** 1 = original; 2 = workspace snapshot (per-cell label/name/mute/override + the
   *  view/table/emulation state); 3 = decoupled identity (per-cell identityOverride +
   *  global emulation.identity). Readers accept all three (v1/v2 migrate the legacy
   *  locationId/locationOverride strings); writers emit 3. */
  version: 1 | 2 | 3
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
      | 'identityOverride'
    > & {
      /** Legacy (v1/v2): a built-in location id; migrated to identityOverride on read. */
      locationOverride?: string
    }
  >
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

/** A proxy whose password isn't in the keychain (e.g. a shared workspace). */
export interface ProxyCredNeed { host: string; port: number; username: string }
export interface ProxySetCredArgs { host: string; port: number; username: string; password: string }
