import { useCallback, useEffect, useState } from 'react'

/** Which action the workspace field-selection dialog performs when confirmed. */
export type WorkspaceDialogMode = 'export' | 'saveAs'

export interface ExportDialogs {
  exportWorkspaceOpen: boolean
  /** 'export' = shareable copy; 'saveAs' = Save As (prompt + bind the path). */
  workspaceDialogMode: WorkspaceDialogMode
  openExportWorkspace: () => void
  closeExportWorkspace: () => void
  exportResultsOpen: boolean
  openExportResults: () => void
  closeExportResults: () => void
}

/**
 * Open-state for the two export modals (Export Workspace / Export Results). The
 * workspace dialog is shared by Export… and Save As… (and the first-ever Save) — its
 * `workspaceDialogMode` decides the title + which IPC fires on confirm. All open from
 * the in-app controls and from the main-process menu.
 */
export function useExportDialogs(): ExportDialogs {
  const [exportWorkspaceOpen, setExportWorkspaceOpen] = useState(false)
  const [workspaceDialogMode, setWorkspaceDialogMode] = useState<WorkspaceDialogMode>('export')
  const [exportResultsOpen, setExportResultsOpen] = useState(false)

  useEffect(
    () =>
      window.panoptly.on.openExportWorkspace(() => {
        setWorkspaceDialogMode('export')
        setExportWorkspaceOpen(true)
      }),
    [],
  )
  useEffect(
    () =>
      window.panoptly.on.openSaveWorkspaceAs(() => {
        setWorkspaceDialogMode('saveAs')
        setExportWorkspaceOpen(true)
      }),
    [],
  )
  useEffect(() => window.panoptly.on.openExportResults(() => setExportResultsOpen(true)), [])

  return {
    exportWorkspaceOpen,
    workspaceDialogMode,
    openExportWorkspace: useCallback(() => {
      setWorkspaceDialogMode('export')
      setExportWorkspaceOpen(true)
    }, []),
    closeExportWorkspace: useCallback(() => setExportWorkspaceOpen(false), []),
    exportResultsOpen,
    openExportResults: useCallback(() => setExportResultsOpen(true), []),
    closeExportResults: useCallback(() => setExportResultsOpen(false), []),
  }
}
