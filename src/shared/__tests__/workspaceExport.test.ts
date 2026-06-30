import { describe, it, expect } from 'vitest'
import {
  applyExportPreset,
  applyWorkspaceSelection,
  EXPORT_PRESETS,
  EXPORT_FIELDS,
  DEFAULT_EXPORT_SELECTION,
  WORKSPACE_EXT,
  tier1Settings,
  restorableSettings,
  TIER2_SETTING_KEYS,
} from '../workspaceExport'
import { DEFAULT_APP_SETTINGS } from '../constants'
import type { SessionFile } from '../types'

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

// the Export Workspace modal's per-field selection. Layout + cells always
// travel; unticked fields are stripped; passwords never appear (redacted upstream).
describe('applyWorkspaceSelection', () => {
  it('defaults to everything on (incl. passwords), and offers a checkbox per field', () => {
    expect(DEFAULT_EXPORT_SELECTION).toEqual({
      nicknames: true, urls: true, proxies: true, passwords: true,
      emulation: true, sessionMode: true, settings: true,
    })
    expect(EXPORT_FIELDS.map((f) => f.key).sort()).toEqual(
      ['emulation', 'nicknames', 'passwords', 'proxies', 'sessionMode', 'settings', 'urls'],
    )
    // Every field carries a tooltip; passwords is flagged danger.
    expect(EXPORT_FIELDS.every((f) => f.tooltip.length > 0)).toBe(true)
    expect(EXPORT_FIELDS.find((f) => f.key === 'passwords')?.danger).toBe(true)
  })

  it('strips nicknames, session mode and settings when unticked', () => {
    const f: SessionFile = {
      ...file,
      settings: { disableWebRtc: false },
      cells: [{ ...file.cells[0], label: 'NYC', defaultName: '1', persistent: true }],
    }
    const sel = { ...DEFAULT_EXPORT_SELECTION, nicknames: false, sessionMode: false, settings: false }
    const out = applyWorkspaceSelection(f, sel)
    expect(out.cells[0].label).toBeUndefined()
    expect(out.cells[0].defaultName).toBeUndefined()
    expect(out.cells[0].persistent).toBe(false)
    expect(out.settings).toBeUndefined()
  })

  it('keeps the proxy password only when both proxies and passwords are ticked', () => {
    const withPw: SessionFile = {
      ...file,
      cells: [{ ...file.cells[0], proxy: { host: 'h', port: 1, username: 'u', password: 'secret', raw: 'u:secret@h:1', valid: true } }],
    }
    // passwords on → kept; off → stripped; proxies off → whole proxy gone.
    expect(applyWorkspaceSelection(withPw, { ...DEFAULT_EXPORT_SELECTION }).cells[0].proxy?.password).toBe('secret')
    expect(applyWorkspaceSelection(withPw, { ...DEFAULT_EXPORT_SELECTION, passwords: false }).cells[0].proxy?.password).toBeUndefined()
    expect(applyWorkspaceSelection(withPw, { ...DEFAULT_EXPORT_SELECTION, proxies: false }).cells[0].proxy).toBeUndefined()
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

  it('emits no password when passwords is unticked, even on a password-bearing file', () => {
    const withPw: SessionFile = {
      ...file,
      cells: [{ ...file.cells[0], proxy: { host: 'h', port: 1, username: 'u', password: 'secret', raw: 'u:secret@h:1', valid: true } }],
    }
    const out = applyWorkspaceSelection(withPw, { ...DEFAULT_EXPORT_SELECTION, passwords: false })
    expect(JSON.stringify(out)).not.toMatch(/secret/)
  })
})

// Audit #8: cross-version forward/backward compat.
// SessionFile.version: 1 | 2.  The only v2 addition is the `ui` block — all v1
// files are structurally valid v2 files (v2 is a strict superset). restorableSettings
// must behave identically regardless of version so a v1 workspace on a v2 app
// applies the same behavioral settings as a v2 workspace would.
describe('schema cross-version compatibility (audit #8)', () => {
  it('v1 file applies the same behavioral settings as a v2 file via restorableSettings', () => {
    // v1 file (no ui block, version:1)
    const v1Settings = { disableWebRtc: true, launchDelayMs: 200, memMaxAwakeCells: 99 }
    const v2Settings = { disableWebRtc: true, launchDelayMs: 200, memMaxAwakeCells: 99, restoreOnStartup: true }

    const fromV1 = restorableSettings(v1Settings)
    const fromV2 = restorableSettings(v2Settings)

    // Behavioral settings must survive in both
    expect(fromV1.disableWebRtc).toBe(true)
    expect(fromV1.launchDelayMs).toBe(200)
    expect(fromV2.disableWebRtc).toBe(true)
    expect(fromV2.launchDelayMs).toBe(200)

    // Machine-local keys must be stripped in both
    for (const k of TIER2_SETTING_KEYS) {
      expect(k in fromV1).toBe(false)
      expect(k in fromV2).toBe(false)
    }
  })

  it('restorableSettings on a file with no settings block returns {} (safe no-op)', () => {
    // A "share" preset strips the settings block entirely; restore must not throw.
    expect(restorableSettings(undefined)).toEqual({})
  })

  it('a hostile file cannot push Tier-2 machine-resource settings across versions', () => {
    // Simulate a crafted file (v1 or v2) that tries to force memory governor settings.
    const hostile = {
      memGovernorEnabled: false,
      memMaxAwakeCells: 9999,
      memRamBudgetMb: 99999,
      restoreOnStartup: false,
      onboardingSeen: false,
    }
    const safe = restorableSettings(hostile)
    // None of the Tier-2 keys survive
    for (const k of TIER2_SETTING_KEYS) expect(k in safe).toBe(false)
    // The result is empty (no behavioral keys in this hostile payload)
    expect(Object.keys(safe)).toHaveLength(0)
  })
})

describe('settings tiering (two-tier portability)', () => {
  it('tier1Settings keeps behavioral settings and drops every machine-resource key', () => {
    const t1 = tier1Settings(DEFAULT_APP_SETTINGS)
    for (const k of TIER2_SETTING_KEYS) expect(k in t1).toBe(false)
    // A representative behavioral setting survives.
    expect('disableWebRtc' in t1).toBe(true)
    expect('newCellLabelMode' in t1).toBe(true)
    expect('cellDensity' in t1).toBe(true)
  })

  it('restorableSettings strips machine-resource keys from an untrusted file', () => {
    const hostile = {
      disableWebRtc: false,
      memMaxAwakeCells: 999, // machine-resource — must NOT be applied
      restoreOnStartup: true, // machine — must NOT be applied
      onboardingSeen: false,
    }
    const safe = restorableSettings(hostile)
    expect(safe.disableWebRtc).toBe(false) // behavioral applies
    for (const k of TIER2_SETTING_KEYS) expect(k in safe).toBe(false)
  })

  it('restorableSettings tolerates missing / non-object input', () => {
    expect(restorableSettings(undefined)).toEqual({})
    expect(restorableSettings(null as never)).toEqual({})
  })
})
