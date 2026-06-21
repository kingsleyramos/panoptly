import { describe, it, expect } from 'vitest'
import { FILE_MENU } from '../../shared/menuCommands'

// C4 / D2 — one workspace persistence model. The File-menu labels are a single
// shared source so the renderer and native menus can't drift (N38). Standard
// desktop document commands (Save / Save As / Open), the arrangement and the
// results each get their own export command named by object, dialog-opening
// commands carry the "…" ellipsis (M10), and "session" is reserved for the
// cookie store (no command here uses it).
describe('menuCommands — shared File-menu source (C4)', () => {
  it('uses standard Save / Save As document commands on the conventional accelerators', () => {
    expect(FILE_MENU.save).toBe('Save')
    expect(FILE_MENU.saveAs).toBe('Save As…')
    expect(FILE_MENU.saveAccelerator).toBe('CmdOrCtrl+S')
    expect(FILE_MENU.saveAsAccelerator).toBe('CmdOrCtrl+Shift+S')
    expect(FILE_MENU.openAccelerator).toBe('CmdOrCtrl+O')
  })

  it('names the two exports by object (workspace vs results), distinctly', () => {
    expect(FILE_MENU.exportWorkspace).toBe('Export Workspace…')
    expect(FILE_MENU.exportData).toBe('Export Results…')
    expect(FILE_MENU.exportWorkspace).not.toBe(FILE_MENU.exportData)
  })

  it('puts the "…" ellipsis on every dialog/modal-opening command (M10)', () => {
    for (const label of [FILE_MENU.saveAs, FILE_MENU.exportWorkspace, FILE_MENU.openWorkspace, FILE_MENU.exportData]) {
      expect(label.endsWith('…')).toBe(true)
    }
    // Save writes the bound file silently (no dialog) — no ellipsis.
    expect(FILE_MENU.save.endsWith('…')).toBe(false)
  })

  it('reserves "session" for the cookie store — no persistence command says it', () => {
    const labels = [
      FILE_MENU.workspaces,
      FILE_MENU.save,
      FILE_MENU.saveAs,
      FILE_MENU.exportWorkspace,
      FILE_MENU.openWorkspace,
      FILE_MENU.exportData,
    ]
    for (const label of labels) {
      expect(label.toLowerCase()).not.toContain('session')
    }
  })
})
