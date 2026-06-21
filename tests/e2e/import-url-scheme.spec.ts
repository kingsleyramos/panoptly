/**
 * Import hardening — URL scheme allow-listing on a shared/imported workspace (A).
 *
 * Threat model: a malicious or careless *shared workspace file*. A cell's `url`
 * field is persisted verbatim and, when the parked cell is remounted, handed
 * straight to `webContents.loadURL()` (src/main/index.ts:677, remountCell) with
 * NO scheme validation. `isValidSessionFile` (1134) checks version/layout/cells
 * shape only — it never inspects `url`. So an imported file can drive a cell to
 * `file://` (local-file display / load attacker-controlled local content),
 * `chrome://` (privileged internal pages), or other non-web schemes the user
 * never typed.
 *
 * Blast radius is limited (cells are sandboxed: contextIsolation on, nodeIntegration
 * off, webSecurity on — see electron-security.spec.ts), so this is defense-in-depth,
 * not RCE. But a privacy/proxy tool should only ever browse http(s) targets the
 * user chose; arbitrary-scheme navigation from an untrusted file is an input-
 * validation gap worth closing. Recommendation (qa/round2/security-findings.md):
 * sanitize `url` on import — allow only http/https (+ about:blank), drop the rest.
 *
 * FIXED (M8/H1, Round-2 C2): restoreSessionFile now sanitizes each imported `url`
 * (sanitizeWebUrl → http(s)/about:blank only) and every loadURL choke point
 * re-checks, so a non-web scheme is dropped before remount. Was a flag-on-fix
 * `test.fail()`; now a normal passing assertion.
 * Run: npx playwright test import-url-scheme
 */
import { test, expect } from './fixtures'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { SessionFile } from '../../src/shared/types'

const SAFE_SCHEMES = /^(https?:|about:blank)/i

// Read the URLs of all live cell webContents from main (the CDP `cells` fixture
// only surfaces http(s) pages, so it can't see a file://-loaded cell).
const liveCellUrls = (app: import('@playwright/test').ElectronApplication): Promise<string[]> =>
  app.evaluate(({ webContents }) =>
    webContents
      .getAllWebContents()
      .map((w) => w.getURL())
      .filter((u) => u && !u.includes('index.html') && !u.startsWith('devtools://')),
  )

test('imported workspace with a non-web url scheme is sanitized before remount', async ({ electronApp, mainWindow }) => {
  test.setTimeout(60_000)

  const canary = path.join(mkdtempSync(path.join(tmpdir(), 'evil-')), 'secret.html')
  writeFileSync(canary, '<html><body>LOCAL-FILE-CANARY</body></html>', 'utf-8')
  const fileUrl = 'file:///' + canary.replace(/\\/g, '/')

  for (const target of [fileUrl, 'chrome://gpu']) {
    const malicious: SessionFile = {
      version: 1,
      layout: { columnWeights: [1], rowWeights: [1], gap: 4 },
      mobileEmulation: false,
      cells: [{ id: 'cell-0', slotIndex: 0, state: 'parked', partition: 'evil-0', persistent: false, url: target }],
    }
    const restored = await mainWindow.evaluate((f) => window.panoptly.session.restore(f), malicious)
    expect(restored, 'a structurally-valid file still imports').toBe(true)
    await mainWindow.evaluate(() => window.panoptly.parked.remount('evil-0', 0))
    await mainWindow.waitForTimeout(1500)

    const loaded = await liveCellUrls(electronApp)
    console.log(`[import-scheme] target=${target} loaded=${JSON.stringify(loaded)}`)
    // DESIRED: the remounted cell never lands on a non-web scheme.
    for (const u of loaded) {
      expect(SAFE_SCHEMES.test(u), `remounted cell must not load a non-web scheme (${u})`).toBe(true)
    }
  }
})

// N21/S3 — an imported (untrusted) file must not be able to force a disk-backed
// `persist:` session the user never opted into. A NON-persistent cell carrying a
// persist: partition is reminted to a fresh in-memory name on import.
test('imported non-persistent cell cannot force a persist: partition', async ({ mainWindow }) => {
  test.setTimeout(60_000)
  const malicious: SessionFile = {
    version: 1,
    layout: { columnWeights: [1], rowWeights: [1], gap: 4 },
    mobileEmulation: false,
    cells: [{ id: 'cell-0', slotIndex: 0, state: 'parked', partition: 'persist:cell-0', persistent: false, url: 'https://example.com' }],
  }
  const restored = await mainWindow.evaluate((f) => window.panoptly.session.restore(f), malicious)
  expect(restored, 'a structurally-valid file still imports').toBe(true)
  const snap = (await mainWindow.evaluate(() => window.panoptly.session.snapshot())) as SessionFile
  const cell = snap.cells.find((c) => c.slotIndex === 0)
  expect(cell, 'imported cell present').toBeTruthy()
  console.log(`[import-partition] partition=${cell?.partition}`)
  expect(cell!.partition.startsWith('persist:'), `partition=${cell!.partition}`).toBe(false)
})
