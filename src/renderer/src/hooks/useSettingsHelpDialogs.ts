import { useCallback, useEffect, useState } from 'react'

export interface SettingsHelpDialogs {
  settingsOpen: boolean
  settingsTab: 'general' | 'performance'
  openSettings: () => Promise<void>
  closeSettings: () => void
  helpOpen: boolean
  openHelp: () => Promise<void>
  closeHelp: () => void
}

/**
 * Open/close state for the Settings and Help modals. Both hide the native cell
 * views while open (the views composite above the DOM and would otherwise occlude
 * the modal) and restore them on close, and both respond to the main-process
 * show-Settings / show-Help IPC (menu items / shortcuts).
 */
export function useSettingsHelpDialogs(): SettingsHelpDialogs {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<'general' | 'performance'>('general')
  const [helpOpen, setHelpOpen] = useState(false)

  const openSettings = useCallback(async () => {
    await window.panoptly.hideCells()
    setSettingsTab('general') // the gear always opens on General
    setSettingsOpen(true)
  }, [])
  const closeSettings = useCallback(() => {
    setSettingsOpen(false)
    void window.panoptly.showCells()
  }, [])
  useEffect(() => window.panoptly.on.showSettings(() => { void openSettings() }), [openSettings])

  // Help opens in-app (was a separate native window) — same hide-cells treatment.
  const openHelp = useCallback(async () => {
    await window.panoptly.hideCells()
    setHelpOpen(true)
  }, [])
  const closeHelp = useCallback(() => {
    setHelpOpen(false)
    void window.panoptly.showCells()
  }, [])
  useEffect(() => window.panoptly.on.showHelp(() => { void openHelp() }), [openHelp])

  return { settingsOpen, settingsTab, openSettings, closeSettings, helpOpen, openHelp, closeHelp }
}
