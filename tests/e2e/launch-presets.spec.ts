/**
 * Launch presets (NAV-01) — named snapshots of the three Launch-sheet columns
 * (labels / URLs / proxies). They replaced the old global proxy-pool store: the
 * list is owned by main and rides IN the workspace file, so a preset survives a
 * restart (last-session) and travels with a saved/exported workspace. Because a
 * preset carries proxy lines with passwords (like a cell), the export paths must
 * redact them.
 *
 * Covers: the save/list/delete store round-trip, that presets travel in a session
 * snapshot and return on restore, and that a share / proxy-stripped export never
 * leaks a preset's proxy endpoint or password.
 *
 * Run: npx playwright test launch-presets
 */
import { test, expect } from './fixtures'
import { existsSync, readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { credLine, leaksSecret, stubSaveDialog, delay } from './credential-helpers'
import { setGrid, launchCell, waitForLive } from './perf-helpers'
import { DEFAULT_EXPORT_SELECTION } from '../../src/shared/workspaceExport'
import type { SessionFile, LaunchPreset } from '../../src/shared/types'

const tmpFile = (name: string): string => path.join(mkdtempSync(path.join(tmpdir(), 'preset-')), name)

async function waitFile(fp: string, timeoutMs = 8000): Promise<string | null> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if (existsSync(fp) && readFileSync(fp, 'utf-8').length > 0) return readFileSync(fp, 'utf-8')
    if (Date.now() > deadline) return null
    await delay(150)
  }
}

test('preset store round-trips: save is an upsert-by-name, delete removes', async ({ mainWindow }) => {
  const saved: LaunchPreset[] = await mainWindow.evaluate(() =>
    window.panoptly.preset.save('Set A', 'lab1\nlab2', 'https://a.test\nhttps://b.test', 'h1:1\nh2:2'),
  )
  const p = saved.find((x) => x.name === 'Set A')!
  expect(p, 'preset saved').toBeTruthy()
  expect(p.labels).toBe('lab1\nlab2')
  expect(p.urls).toBe('https://a.test\nhttps://b.test')
  expect(p.proxies).toBe('h1:1\nh2:2')

  // Save under the same name (different case) overwrites the same identity — no dupe.
  const again: LaunchPreset[] = await mainWindow.evaluate(() =>
    window.panoptly.preset.save('set a', '', 'https://c.test', ''),
  )
  expect(again.filter((x) => x.name.toLowerCase() === 'set a')).toHaveLength(1)
  expect(again.find((x) => x.id === p.id)!.urls).toBe('https://c.test')

  // list() reflects the store; delete removes by id.
  expect((await mainWindow.evaluate(() => window.panoptly.preset.list())).some((x) => x.id === p.id)).toBe(true)
  const afterDelete: LaunchPreset[] = await mainWindow.evaluate((id) => window.panoptly.preset.delete(id), p.id)
  expect(afterDelete.some((x) => x.id === p.id)).toBe(false)
})

test('save-current snapshots the live grid WITH proxy passwords (rail Save current grid)', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(90_000)
  await setGrid(mainWindow, 1, 2)
  await delay(300)
  const proxy = credLine('198.51.100.9', 8080) // creduser:<canary>@198.51.100.9:8080
  await launchCell(mainWindow, 0, proxy, `${ipEcho.url}?sc0`)
  await waitForLive(mainWindow, 1)

  // The renderer only ever sees redacted proxy lines, so this MUST snapshot on the
  // main side (which resolves the password from the session cred cache).
  const saved: LaunchPreset[] = await mainWindow.evaluate(() => window.panoptly.preset.saveCurrent('Snap'))
  const p = saved.find((x) => x.name === 'Snap')!
  expect(p, 'preset saved from the grid').toBeTruthy()
  expect(p.proxies, 'the proxy line kept its password').toContain('198.51.100.9')
  expect(leaksSecret(p.proxies), 'password embedded (this is the credential-bearing store)').toBe(true)
})

test('a preset travels in the session snapshot and comes back on restore', async ({ mainWindow }) => {
  const proxy = credLine('198.51.100.7', 8080) // creduser:<canary>@198.51.100.7:8080
  await mainWindow.evaluate((pl) => window.panoptly.preset.save('Carried', 'lab', 'https://x.test', pl), proxy)

  // The internal snapshot (what a named workspace Save / last-session auto-save
  // writes) embeds the preset with its password — the workspace file is
  // credential-bearing by design (DLG-08).
  const snap = (await mainWindow.evaluate(() => window.panoptly.session.snapshot())) as SessionFile
  const carried = snap.presets?.find((p) => p.name === 'Carried')
  expect(carried, 'preset is in the snapshot').toBeTruthy()
  expect(carried!.proxies).toContain('198.51.100.7')

  // Wipe the store, then restore the snapshot — the preset returns.
  await mainWindow.evaluate(async () => {
    for (const p of await window.panoptly.preset.list()) await window.panoptly.preset.delete(p.id)
  })
  expect(await mainWindow.evaluate(() => window.panoptly.preset.list())).toHaveLength(0)

  await mainWindow.evaluate((f) => window.panoptly.session.restore(f), snap)
  const restored = (await mainWindow.evaluate(() => window.panoptly.preset.list())) as LaunchPreset[]
  const back = restored.find((p) => p.name === 'Carried')
  expect(back, 'preset restored from the snapshot').toBeTruthy()
  expect(back!.proxies).toContain('198.51.100.7')

  // Clean up so later tests / the rail assertion start from a known store.
  await mainWindow.evaluate(async () => {
    for (const p of await window.panoptly.preset.list()) await window.panoptly.preset.delete(p.id)
  })
})

test('exports never leak a preset proxy: share drops it, unticking Proxies drops it, full keeps the endpoint but not the password', async ({
  electronApp,
  mainWindow,
}) => {
  const proxy = credLine('203.0.113.55', 3128) // creduser:<canary>@203.0.113.55:3128
  await mainWindow.evaluate((pl) => window.panoptly.preset.save('Sharable', 'lab', 'https://y.test', pl), proxy)

  // share — layout + URLs only; a preset's proxy column is blanked entirely.
  const shareFp = tmpFile('share.panoptly-workspace.json')
  await stubSaveDialog(electronApp, shareFp)
  await mainWindow.evaluate(() => window.panoptly.session.exportWorkspace('share'))
  const shareRaw = await waitFile(shareFp)
  expect(shareRaw, 'share export written').not.toBeNull()
  expect(leaksSecret(shareRaw!), 'no password in share export').toBe(false)
  const shareFile = JSON.parse(shareRaw!) as SessionFile
  const sharePreset = shareFile.presets?.find((p) => p.name === 'Sharable')
  expect(sharePreset, 'preset still present (its label/URL are not secret)').toBeTruthy()
  expect(sharePreset!.proxies, 'share drops the preset proxy endpoint').toBe('')
  expect(shareRaw!.includes('203.0.113.55'), 'no preset endpoint in share export').toBe(false)

  // Granular: everything ticked EXCEPT Proxies → the preset proxy column is blanked.
  const noProxyFp = tmpFile('noproxy.panoptly-workspace.json')
  await stubSaveDialog(electronApp, noProxyFp)
  await mainWindow.evaluate(
    (sel) => window.panoptly.session.exportWorkspaceSelection(sel),
    { ...DEFAULT_EXPORT_SELECTION, proxies: false, passwords: false },
  )
  const noProxyRaw = await waitFile(noProxyFp)
  expect(noProxyRaw, 'no-proxy export written').not.toBeNull()
  expect(leaksSecret(noProxyRaw!)).toBe(false)
  expect(noProxyRaw!.includes('203.0.113.55'), 'unticking Proxies drops the preset endpoint').toBe(false)

  // full — the whole backup keeps the preset endpoint, still never the password.
  const fullFp = tmpFile('full.panoptly-workspace.json')
  await stubSaveDialog(electronApp, fullFp)
  await mainWindow.evaluate(
    (sel) => window.panoptly.session.exportWorkspaceSelection(sel),
    { ...DEFAULT_EXPORT_SELECTION, passwords: false },
  )
  const fullRaw = await waitFile(fullFp)
  expect(fullRaw, 'full export written').not.toBeNull()
  expect(leaksSecret(fullRaw!), 'password redacted even in a full export with Passwords off').toBe(false)
  const fullFile = JSON.parse(fullRaw!) as SessionFile
  const fullPreset = fullFile.presets?.find((p) => p.name === 'Sharable')
  expect(fullPreset, 'preset kept in full export').toBeTruthy()
  expect(fullPreset!.proxies.includes('203.0.113.55'), 'full keeps the preset endpoint').toBe(true)
})

test('a saved preset shows up as a row in the workspace rail', async ({ mainWindow }) => {
  const rail = mainWindow.getByTestId('workspace-rail')
  await expect(rail, 'rail is expanded by default').toBeVisible()
  await mainWindow.evaluate(() =>
    window.panoptly.preset.save('Rail Row', 'a\nb\nc', 'https://a.test\nhttps://b.test\nhttps://c.test', ''),
  )
  // The rail subscribes to the PRESETS_UPDATE push, so the row appears with no reload —
  // this proves the main→renderer preset wiring end to end.
  await expect(rail.getByText('Rail Row')).toBeVisible()
})
