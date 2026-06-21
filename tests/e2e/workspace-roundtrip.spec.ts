/**
 * Workspace model (A) — the share/reopen lifecycle that Round-1 unified Save
 * Session + named Workspaces + Pools into. Three behaviours the docs promise but
 * that lacked end-to-end coverage:
 *
 *   1. Save a workspace, reopen it one-click → cells come back PARKED (a saved
 *      arrangement never auto-launches live, even though it was saved live).
 *   2. The export → import file round-trip preserves layout + URLs + proxy
 *      endpoints (and still never carries a password).
 *   3. Each selective-export preset writes exactly its documented fields, and a
 *      preset file re-imports cleanly.
 *
 * Complements workspace-export.spec.ts (redaction focus) and workspaces-store.spec.ts
 * (store round-trip) — this one is about the user-visible reopen/share lifecycle.
 *
 * Deterministic + offline: cells load the loopback IP-echo stub; the native save
 * dialog is stubbed to a temp path. Run: npx playwright test workspace-roundtrip
 */
import { test, expect } from './fixtures'
import { existsSync, readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { ElectronApplication, Page } from '@playwright/test'
import { setGrid, launchCell, waitForLive, liveCount, parkedCount, delay } from './perf-helpers'
import { parkedCells } from './helpers'
import { credLine, leaksSecret, stubSaveDialog } from './credential-helpers'
import { EXPORT_PRESETS, type ExportPreset } from '../../src/shared/workspaceExport'
import type { SessionFile } from '../../src/shared/types'
import type { Workspace } from '../../src/shared/workspaces'

const tmpFile = (name: string): string =>
  path.join(mkdtempSync(path.join(tmpdir(), 'ws-rt-')), name)

async function waitFile(fp: string, timeoutMs = 8000): Promise<string | null> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if (existsSync(fp) && readFileSync(fp, 'utf-8').length > 0) return readFileSync(fp, 'utf-8')
    if (Date.now() > deadline) return null
    await delay(150)
  }
}

/** Export the current workspace with `preset` to a temp file; return its parsed JSON. */
async function exportToFile(
  app: ElectronApplication,
  win: Page,
  preset: ExportPreset,
): Promise<{ raw: string; file: SessionFile } | null> {
  const fp = tmpFile(`${preset}.panoptly-workspace.json`)
  await stubSaveDialog(app, fp)
  await win.evaluate((p) => window.panoptly.session.exportWorkspace(p as ExportPreset), preset)
  const raw = await waitFile(fp)
  return raw === null ? null : { raw, file: JSON.parse(raw) as SessionFile }
}

/** Poll until the live snapshot reflects every expected URL marker (nav committed). */
async function snapshotHasUrls(win: Page, markers: string[]): Promise<void> {
  await expect
    .poll(
      async () => {
        const snap = (await win.evaluate(() => window.panoptly.session.snapshot())) as SessionFile
        return markers.every((m) => snap.cells.some((c) => (c.url ?? '').includes(m)))
      },
      { timeout: 12_000 },
    )
    .toBe(true)
}

test('a saved workspace reopens PARKED — nothing comes back live', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(90_000)
  await setGrid(mainWindow, 1, 2)
  await delay(300)
  await launchCell(mainWindow, 0, '', `${ipEcho.url}?ws0`)
  await launchCell(mainWindow, 1, '', `${ipEcho.url}?ws1`)
  await waitForLive(mainWindow, 2)
  await snapshotHasUrls(mainWindow, ['?ws0', '?ws1'])

  // Save the current (live) arrangement under a name — the WorkspacesMenu "Save".
  const afterSave = (await mainWindow.evaluate(async () => {
    const snap = await window.panoptly.session.snapshot()
    return window.panoptly.workspace.save('Reopen WS', snap)
  })) as Workspace[]
  const ws = afterSave.find((w) => w.name === 'Reopen WS')
  expect(ws, 'workspace was saved').toBeTruthy()

  // Reopen it one-click (the WorkspacesMenu onLoad path: restore the saved data).
  await mainWindow.evaluate(
    (id) =>
      window.panoptly.workspace
        .list()
        .then((list) => window.panoptly.session.restore(list.find((w) => w.id === id)!.data)),
    ws!.id,
  )

  // The promise of the feature: a reopened workspace is dormant. Nothing live;
  // both cells parked with their URLs preserved for a manual relaunch.
  await expect.poll(() => liveCount(mainWindow)).toBe(0)
  expect(await parkedCount(mainWindow)).toBe(2)
  const parked = await parkedCells(mainWindow)
  const urls = parked.map((p) => p.lastUrl ?? '')
  expect(urls.some((u) => u.includes('?ws0'))).toBe(true)
  expect(urls.some((u) => u.includes('?ws1'))).toBe(true)
})

test('export → import file round-trip preserves layout, URLs and proxy endpoints (parked, no password)', async ({
  ipEcho,
  electronApp,
  mainWindow,
}) => {
  test.setTimeout(90_000)
  const proxy = credLine('203.0.113.9', 8080) // creduser:<canary>@203.0.113.9:8080
  await setGrid(mainWindow, 1, 2)
  await delay(300)
  // Cell 0 carries an authed proxy; the page is loopback so it loads regardless
  // (Chromium bypasses the proxy for loopback — the cell goes live either way).
  await launchCell(mainWindow, 0, proxy, `${ipEcho.url}?rt0`)
  await launchCell(mainWindow, 1, '', `${ipEcho.url}?rt1`)
  await waitForLive(mainWindow, 2)
  await snapshotHasUrls(mainWindow, ['?rt0', '?rt1'])

  // Export the whole setup to a file…
  const out = await exportToFile(electronApp, mainWindow, 'full')
  expect(out, 'full export produced a file').not.toBeNull()
  expect(leaksSecret(out!.raw), 'export never carries the password').toBe(false)
  const exportedProxyCell = out!.file.cells.find((c) => c.proxy)
  expect(exportedProxyCell?.proxy?.host).toBe('203.0.113.9')
  expect(exportedProxyCell?.proxy?.password, 'endpoint only, no password').toBeUndefined()

  // …then import that exact file back. It must restore the arrangement parked.
  const ok = await mainWindow.evaluate((f) => window.panoptly.session.restore(f), out!.file)
  expect(ok, 'the exported file is a valid, restorable workspace').toBe(true)

  await expect.poll(() => liveCount(mainWindow)).toBe(0)
  expect(await parkedCount(mainWindow)).toBe(2)
  const restored = (await mainWindow.evaluate(() => window.panoptly.session.snapshot())) as SessionFile
  const urls = restored.cells.map((c) => c.url ?? '')
  expect(urls.some((u) => u.includes('?rt0'))).toBe(true)
  expect(urls.some((u) => u.includes('?rt1'))).toBe(true)
  // The proxy endpoint survived the file round-trip (host kept, password absent).
  const restoredProxyCell = restored.cells.find((c) => c.proxy)
  expect(restoredProxyCell?.proxy?.host).toBe('203.0.113.9')
  expect(restoredProxyCell?.proxy?.password).toBeUndefined()
})

test('each selective-export preset writes exactly its documented fields and re-imports cleanly', async ({
  ipEcho,
  electronApp,
  mainWindow,
}) => {
  test.setTimeout(90_000)
  await setGrid(mainWindow, 1, 2)
  await delay(300)
  await launchCell(mainWindow, 0, credLine('203.0.113.10', 3128), `${ipEcho.url}?p0`)
  await launchCell(mainWindow, 1, '', `${ipEcho.url}?p1`)
  await waitForLive(mainWindow, 2)
  await snapshotHasUrls(mainWindow, ['?p0', '?p1'])

  // The export menu offers exactly three presets — no "advanced pick" / custom
  // field selector exists (see qa/round2/new-feature-findings.md). Lock that
  // surface so adding/removing a preset is a deliberate, reviewed change.
  expect(EXPORT_PRESETS.map((p) => p.id).sort()).toEqual(['full', 'proxies', 'share'])

  // full — layout + URLs + proxy ENDPOINTS (never a password).
  const full = await exportToFile(electronApp, mainWindow, 'full')
  expect(full).not.toBeNull()
  expect(leaksSecret(full!.raw)).toBe(false)
  expect(full!.file.cells.some((c) => c.proxy?.host === '203.0.113.10')).toBe(true)
  expect(full!.file.cells.some((c) => (c.url ?? '').includes('?p0'))).toBe(true)
  expect(full!.file.cells.every((c) => !c.proxy?.password)).toBe(true)

  // share — layout + URLs, every proxy stripped (nothing about the provider leaves).
  const share = await exportToFile(electronApp, mainWindow, 'share')
  expect(share).not.toBeNull()
  expect(share!.file.cells.every((c) => !c.proxy)).toBe(true)
  expect(share!.file.cells.some((c) => (c.url ?? '').includes('?p0'))).toBe(true)
  expect(share!.file.cells.some((c) => (c.url ?? '').includes('?p1'))).toBe(true)

  // proxies — only the proxied cells, endpoints only, URLs dropped (the old "pool").
  const onlyProxies = await exportToFile(electronApp, mainWindow, 'proxies')
  expect(onlyProxies).not.toBeNull()
  expect(onlyProxies!.file.cells.length).toBe(1)
  expect(onlyProxies!.file.cells.every((c) => c.proxy && !c.url)).toBe(true)
  expect(leaksSecret(onlyProxies!.raw)).toBe(false)

  // Every preset is itself a valid, restorable workspace file.
  for (const out of [full!, share!, onlyProxies!]) {
    expect(await mainWindow.evaluate((f) => window.panoptly.session.restore(f), out.file)).toBe(true)
  }
})
