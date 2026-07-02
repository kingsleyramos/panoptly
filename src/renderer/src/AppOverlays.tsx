import type { AppSettings, ProxyCredNeed } from '../../shared/types'
import type { ResultsExportSpec } from './lib/exportData'
import { DEFAULT_IP_ECHO_URL } from '../../shared/constants'
import { SettingsDialog } from './surfaces/SettingsDialog'
import { HelpDialog } from './surfaces/HelpDialog'
import { ResetGridDialog } from './surfaces/ResetGridDialog'
import { StarterDialog } from './surfaces/StarterDialog'
import { MissingCredsDialog } from './surfaces/MissingCredsDialog'
import { ExportWorkspaceDialog } from './surfaces/ExportWorkspaceDialog'
import { ExportResultsDialog } from './surfaces/ExportResultsDialog'
import { ImportSheet } from './surfaces/ImportSheet'
import { PanoptlyToaster } from './toast/Toaster'

/** One existing-cell row handed to the Import sheet (name + proxy + current URL). */
export interface ImportExistingCell {
  label: string
  proxyLine: string
  url: string
}

export interface AppOverlaysProps {
  // Settings
  settingsOpen: boolean
  appSettings: AppSettings
  settingsTab?: Parameters<typeof SettingsDialog>[0]['initialTab']
  onSaveSettings: (s: AppSettings) => void
  onCloseSettings: () => void
  themeMode: Parameters<typeof SettingsDialog>[0]['themeMode']
  onToggleTheme: () => void
  credStoreUnavailable: boolean
  onOpenUserGuide: () => void
  // Reset grid
  resetConfirmOpen: boolean
  resetCellCount: number
  resetParkedCount: number
  onConfirmReset: () => void
  onCloseReset: () => void
  // Export / Save As (shared field-selection dialog)
  exportWorkspaceOpen: boolean
  workspaceDialogMode: import('./hooks/useExportDialogs').WorkspaceDialogMode
  workspaceCellCount: number
  onCloseExportWorkspace: () => void
  exportResultsOpen: boolean
  onCloseExportResults: () => void
  onExportResults: (spec: ResultsExportSpec) => void
  // Help
  helpOpen: boolean
  onCloseHelp: () => void
  // Missing proxy creds
  credNeeds: ProxyCredNeed[]
  onClearCredNeeds: () => void
  // Import
  importOpen: boolean
  onCloseImport: () => void
  gridRows: number
  gridCols: number
  importExistingCells: ImportExistingCell[]
  importDefaultUrl: string
  onApplyImport: Parameters<typeof ImportSheet>[0]['onApply']
  // First-run starter
  starterOpen: boolean
  onDismissStarter: () => void
  onStarterSameUrl: () => void
  onStarterImportList: () => void
  onStarterSetupProxies: () => void
}

/**
 * The app's modal/overlay layer — every dialog + sheet that floats over the shell
 * and content (Settings, Reset-grid confirm, Export Workspace/Results, Help, missing
 * proxy creds, Import, the first-run Starter) plus the toast stack. Extracted from
 * App so its render reads as shell → content → overlays.
 */
export function AppOverlays(props: AppOverlaysProps): JSX.Element {
  return (
    <>
      {/* ── Settings ─────────────────────────────────────────────── */}
      <SettingsDialog
        open={props.settingsOpen}
        initial={props.appSettings}
        defaultIpEchoUrl={DEFAULT_IP_ECHO_URL}
        onSave={props.onSaveSettings}
        onClose={props.onCloseSettings}
        initialTab={props.settingsTab}
        themeMode={props.themeMode}
        onToggleTheme={props.onToggleTheme}
        credStoreUnavailable={props.credStoreUnavailable}
        onOpenUserGuide={props.onOpenUserGuide}
      />

      {/* ── Reset-grid confirmation ──────────────────────────────── */}
      <ResetGridDialog
        open={props.resetConfirmOpen}
        cellCount={props.resetCellCount}
        parkedCount={props.resetParkedCount}
        onConfirm={props.onConfirmReset}
        onClose={props.onCloseReset}
      />

      <ExportWorkspaceDialog
        open={props.exportWorkspaceOpen}
        onClose={props.onCloseExportWorkspace}
        mode={props.workspaceDialogMode}
        cellCount={props.workspaceCellCount}
      />
      <ExportResultsDialog
        open={props.exportResultsOpen}
        onClose={props.onCloseExportResults}
        onExport={props.onExportResults}
      />

      {/* ── User guide ───────────────────────────────────────────── */}
      <HelpDialog open={props.helpOpen} onClose={props.onCloseHelp} />

      {/* ── Re-enter proxy passwords after a shared-workspace open ── */}
      <MissingCredsDialog
        needs={props.credNeeds}
        credStoreUnavailable={props.credStoreUnavailable}
        onClose={props.onClearCredNeeds}
      />

      {/* ── Open a list of URLs ──────────────────────────────────── */}
      <ImportSheet
        open={props.importOpen}
        onClose={props.onCloseImport}
        gridRows={props.gridRows}
        gridCols={props.gridCols}
        existingCells={props.importExistingCells}
        defaultUrl={props.importDefaultUrl}
        onApply={props.onApplyImport}
      />

      {/* ── First-run starter ────────────────────────────────────── */}
      <StarterDialog
        open={props.starterOpen}
        onDismiss={props.onDismissStarter}
        onSameUrl={props.onStarterSameUrl}
        onImportList={props.onStarterImportList}
        onSetupProxies={props.onStarterSetupProxies}
      />

      {/* ── Toasts — bottom-right stack ──────────────────────────── */}
      <PanoptlyToaster />
    </>
  )
}
