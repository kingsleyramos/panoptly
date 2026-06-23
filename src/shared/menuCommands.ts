/**
 * Single source of truth for File-menu command labels + accelerators, shared by
 * the renderer menu ([AppShell.tsx]) and the native application menu
 * ([main/index.ts]) so the two can't drift again (N38 / M10 — "one shared label
 * source for the native menu").
 *
 * Persistence model (D2 — one workspace model): a **Workspace** is the saved
 * arrangement. Standard desktop document commands — **Save** (Ctrl+S, current
 * file) and **Save As…** (Ctrl+Shift+S, new file) write the whole workspace;
 * **Export Workspace…** opens a modal to pick which fields travel, then a save
 * dialog; **Open Workspace…** (Ctrl+O) reads one back. The per-cell results table
 * is a separate object: **Export Results…** (its own modal — pick columns +
 * format). Named in-app quick-reopen lives under **Workspaces**. The word
 * "session" is reserved for the per-cell cookie store, so no command here uses it.
 */

/**
 * Legacy results-export format tokens for the `export:trigger` IPC (native/test
 * entry point). The UI now uses the Export Results modal (columns + format), but
 * this enum is kept so `export:trigger` keeps working: the renderer translates a
 * token into a {format, columns, liveOnly} spec. Clipboard variants were dropped
 * (a full results table is too large to copy — save to file instead).
 */
export type ExportFormat = 'csv-all' | 'csv-live' | 'tsv-all' | 'json-all'

/**
 * Canonical File-menu command labels + accelerators. Commands that open a file
 * dialog carry the "…" ellipsis (M10). `CmdOrCtrl` is the Electron accelerator
 * token; the renderer shows the platform-rendered hint ("Ctrl+S").
 */
export const FILE_MENU = {
  newSession: 'New session…',
  workspaces: 'Workspaces',
  save: 'Save',
  saveAs: 'Save As…',
  exportWorkspace: 'Export Workspace…',
  openWorkspace: 'Open Workspace…',
  exportData: 'Export Results…',
  /** Quick action — copy just the verified exit IPs (small, so clipboard is fine). */
  copyIps: 'Copy exit IPs',
  quit: 'Exit', // P17 — Windows convention is "Exit", not "Quit"
  saveAccelerator: 'CmdOrCtrl+S',
  saveAsAccelerator: 'CmdOrCtrl+Shift+S',
  openAccelerator: 'CmdOrCtrl+O',
  copyIpsAccelerator: 'CmdOrCtrl+Shift+I',
  /** Display hints for the renderer menu (native owns the real accelerators). */
  saveHint: 'Ctrl+S',
  saveAsHint: 'Ctrl+Shift+S',
  openHint: 'Ctrl+O',
  copyIpsHint: 'Ctrl+Shift+I',
} as const

/** Token the native "Copy exit IPs" item sends over `export:trigger`. */
export const COPY_IPS_TOKEN = 'copy-ips'
