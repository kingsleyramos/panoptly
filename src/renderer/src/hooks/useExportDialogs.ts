import { useCallback, useEffect, useState } from 'react'

export interface ExportDialogs {
  exportWorkspaceOpen: boolean
  openExportWorkspace: () => void
  closeExportWorkspace: () => void
  exportResultsOpen: boolean
  openExportResults: () => void
  closeExportResults: () => void
}

/**
 * Open-state for the two export modals (Export Workspace / Export Results). Both
 * can be opened from the in-app controls and from the main-process menu (the
 * `openExportWorkspace` / `openExportResults` IPC).
 */
export function useExportDialogs(): ExportDialogs {
  const [exportWorkspaceOpen, setExportWorkspaceOpen] = useState(false)
  const [exportResultsOpen, setExportResultsOpen] = useState(false)

  useEffect(() => window.panoptly.on.openExportWorkspace(() => setExportWorkspaceOpen(true)), [])
  useEffect(() => window.panoptly.on.openExportResults(() => setExportResultsOpen(true)), [])

  return {
    exportWorkspaceOpen,
    openExportWorkspace: useCallback(() => setExportWorkspaceOpen(true), []),
    closeExportWorkspace: useCallback(() => setExportWorkspaceOpen(false), []),
    exportResultsOpen,
    openExportResults: useCallback(() => setExportResultsOpen(true), []),
    closeExportResults: useCallback(() => setExportResultsOpen(false), []),
  }
}
