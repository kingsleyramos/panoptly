import { describe, it, expect } from 'vitest'
import {
  applyExportPreset,
  applyWorkspaceSelection,
  EXPORT_PRESETS,
  EXPORT_FIELDS,
  DEFAULT_EXPORT_SELECTION,
  WORKSPACE_EXT,
} from '../../shared/workspaceExport'
import type { SessionFile } from '../../shared/types'

const file: SessionFile = {
  version: 1,
  layout: { columnWeights: [1, 1], rowWeights: [1], gap: 4 },
  mobileEmulation: false,
  cells: [
    { id: 'cell-0', slotIndex: 0, state: 'parked', partition: 'p0', persistent: false,
      proxy: { host: '1.2.3.4', port: 8080, username: 'u', raw: 'u@1.2.3.4:8080', valid: true }, url: 'https://a.com' },
    { id: 'cell-1', slotIndex: 1, state: 'parked', partition: 'p1', persistent: false,
      url: 'https://b.com' }, // no proxy
  ],
}

describe('applyExportPreset', () => {
  it('full keeps everything (passwords are already stripped upstream by A0)', () => {
    const out = applyExportPreset(file, 'full')
    expect(out).toEqual(file)
    expect(JSON.stringify(out)).not.toMatch(/password/)
  })

  it('share keeps layout + URLs but drops every proxy', () => {
    const out = applyExportPreset(file, 'share')
    expect(out.cells.every((c) => c.proxy === undefined)).toBe(true)
    expect(out.cells.map((c) => c.url)).toEqual(['https://a.com', 'https://b.com'])
    expect(out.layout).toEqual(file.layout)
  })

  it('proxies keeps only proxied cells, endpoints only (drops URLs) — the old pool', () => {
    const out = applyExportPreset(file, 'proxies')
    expect(out.cells).toHaveLength(1)
    expect(out.cells[0].proxy?.host).toBe('1.2.3.4')
    expect(out.cells[0].url).toBeUndefined()
  })

  it('exposes a share-safe default first in the preset list', () => {
    expect(EXPORT_PRESETS[0].id).toBe('share')
    expect(EXPORT_PRESETS.map((p) => p.id).sort()).toEqual(['full', 'proxies', 'share'])
  })

  it('uses the .panoptly-workspace.json extension', () => {
    expect(WORKSPACE_EXT).toBe('panoptly-workspace.json')
  })
})

// C4 — the Export Workspace modal's per-field selection. Layout + cells always
// travel; unticked fields are stripped; passwords never appear (redacted upstream).
describe('applyWorkspaceSelection', () => {
  it('defaults to everything on, and offers a checkbox per toggleable field', () => {
    expect(DEFAULT_EXPORT_SELECTION).toEqual({ urls: true, proxies: true, emulation: true })
    expect(EXPORT_FIELDS.map((f) => f.key).sort()).toEqual(['emulation', 'proxies', 'urls'])
    // Every field carries a tooltip for the modal.
    expect(EXPORT_FIELDS.every((f) => f.tooltip.length > 0)).toBe(true)
  })

  it('with everything on, keeps layout, URLs and proxy endpoints', () => {
    const out = applyWorkspaceSelection(file, DEFAULT_EXPORT_SELECTION)
    expect(out.layout).toEqual(file.layout)
    expect(out.cells.map((c) => c.url)).toEqual(['https://a.com', 'https://b.com'])
    expect(out.cells[0].proxy?.host).toBe('1.2.3.4')
  })

  it('drops URLs when urls is unticked (keeps the cell skeleton)', () => {
    const out = applyWorkspaceSelection(file, { urls: false, proxies: true, emulation: true })
    expect(out.cells.every((c) => c.url === undefined)).toBe(true)
    expect(out.cells).toHaveLength(file.cells.length)
    expect(out.cells[0].proxy?.host).toBe('1.2.3.4')
  })

  it('drops every proxy when proxies is unticked (the share-safe result)', () => {
    const out = applyWorkspaceSelection(file, { urls: true, proxies: false, emulation: true })
    expect(out.cells.every((c) => c.proxy === undefined)).toBe(true)
    expect(out.cells.map((c) => c.url)).toEqual(['https://a.com', 'https://b.com'])
  })

  it('resets mobileEmulation when emulation is unticked', () => {
    const on: SessionFile = { ...file, mobileEmulation: true }
    expect(applyWorkspaceSelection(on, { urls: true, proxies: true, emulation: false }).mobileEmulation).toBe(false)
    expect(applyWorkspaceSelection(on, { urls: true, proxies: true, emulation: true }).mobileEmulation).toBe(true)
  })

  it('never emits a password regardless of selection', () => {
    for (const sel of [DEFAULT_EXPORT_SELECTION, { urls: false, proxies: true, emulation: false }]) {
      expect(JSON.stringify(applyWorkspaceSelection(file, sel))).not.toMatch(/password/)
    }
  })
})
