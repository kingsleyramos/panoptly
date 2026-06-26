/**
 * Workspace export presets. Proves the unified "Export workspace" writes the
 * right shape per preset and never leaks a proxy password (password redaction
 * holds through the export). Reuses the credential-safety canary + dialog stub.
 *
 * Run: npx playwright test workspace-export
 */
import { test, expect } from './fixtures'
import { existsSync, readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setGrid, launchCell, waitForLive } from './perf-helpers'
import { startContentServer } from './servers'
import { credLine, leaksSecret, stubSaveDialog, delay } from './credential-helpers'
import type { SessionFile } from '../../src/shared/types'
import type { ExportPreset } from '../../src/shared/workspaceExport'

const tmp = (name: string): string => path.join(mkdtempSync(path.join(tmpdir(), 'wsx-')), name)

async function waitFile(fp: string, timeoutMs = 8000): Promise<string | null> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if (existsSync(fp) && readFileSync(fp, 'utf-8').length > 0) return readFileSync(fp, 'utf-8')
    if (Date.now() > deadline) return null
    await delay(150)
  }
}

async function exportWith(
  electronApp: import('@playwright/test').ElectronApplication,
  win: import('@playwright/test').Page,
  preset: ExportPreset,
): Promise<{ raw: string; file: SessionFile } | null> {
  const fp = tmp('ws.panoptly-workspace.json')
  await stubSaveDialog(electronApp, fp)
  await win.evaluate((p) => window.panoptly.session.exportWorkspace(p as ExportPreset), preset)
  const raw = await waitFile(fp)
  return raw === null ? null : { raw, file: JSON.parse(raw) as SessionFile }
}

test('export workspace presets write the right shape and never leak a password', async ({
  electronApp,
  mainWindow,
  startProxy,
}) => {
  test.setTimeout(90_000)
  const srv = await startContentServer()
  const proxy = await startProxy('ok')
  try {
    const [host, port] = proxy.hostPort.split(':')
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    await launchCell(mainWindow, 0, credLine(host, Number(port)), `${srv.url}?wsx`)
    await waitForLive(mainWindow, 1)
    // Wait until the snapshot reflects the committed URL before exporting.
    await expect
      .poll(
        async () => {
          const snap = (await mainWindow.evaluate(() => window.panoptly.session.snapshot())) as SessionFile
          return snap.cells.some((c) => (c.url ?? '').includes('?wsx'))
        },
        { timeout: 10_000 },
      )
      .toBe(true)

    // share — layout + URLs, no proxies at all.
    const share = await exportWith(electronApp, mainWindow, 'share')
    expect(share, 'share export produced a file').not.toBeNull()
    expect(leaksSecret(share!.raw)).toBe(false)
    expect(share!.file.cells.every((c) => !c.proxy)).toBe(true)
    expect(share!.file.cells.some((c) => (c.url ?? '').includes('?wsx'))).toBe(true)

    // full — keeps the proxy ENDPOINT (host:port) but never the password.
    const full = await exportWith(electronApp, mainWindow, 'full')
    expect(full, 'full export produced a file').not.toBeNull()
    expect(leaksSecret(full!.raw)).toBe(false)
    const proxied = full!.file.cells.find((c) => c.proxy)
    expect(proxied?.proxy?.host).toBe(host)
    expect(proxied?.proxy?.password).toBeUndefined()

    // proxies — only proxied cells, endpoints only (no URL).
    const onlyProxies = await exportWith(electronApp, mainWindow, 'proxies')
    expect(onlyProxies, 'proxies export produced a file').not.toBeNull()
    expect(leaksSecret(onlyProxies!.raw)).toBe(false)
    expect(onlyProxies!.file.cells.every((c) => c.proxy && !c.url)).toBe(true)
  } finally {
    await srv.close()
  }
})
