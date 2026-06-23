/**
 * Proxy-pool sharing (A0 + A) — the safe-by-default sharing model:
 *
 *   • A shared pool file carries proxy ENDPOINTS (host:port + username) but NEVER
 *     a password — the secret stays in the OS keychain (redactProxy strips it on
 *     every boundary).
 *   • There is no opt-in "export WITH credentials" path: every export preset is
 *     redacted, so sharing can't accidentally ship a secret. (The QA plan asked
 *     for an explicit credentialed export + warning; it does not exist — see
 *     qa/round2/new-feature-findings.md. This locks the redacted-only invariant.)
 *   • Importing an endpoints-only pool PROMPTS to re-enter the password (a missing
 *     keychain secret), rather than erroring or silently running unauthenticated.
 *
 * Deterministic + offline; the authed proxy is never contacted (the page is
 * loopback). Run: npx playwright test proxy-sharing
 */
import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'
import { credLine, leaksSecret, stubSaveDialog, CRED_USER } from './credential-helpers'
import { tmpdir } from 'node:os'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { ExportPreset } from '../../src/shared/workspaceExport'
import type { SessionFile, ProxyCredNeed } from '../../src/shared/types'

const tmpFile = (name: string): string =>
  path.join(mkdtempSync(path.join(tmpdir(), 'pool-share-')), name)

async function exportPreset(
  app: import('@playwright/test').ElectronApplication,
  win: Page,
  preset: ExportPreset,
): Promise<{ raw: string; file: SessionFile }> {
  const fp = tmpFile(`${preset}.json`)
  await stubSaveDialog(app, fp)
  await win.evaluate((p) => window.panoptly.session.exportWorkspace(p as ExportPreset), preset)
  for (let i = 0; i < 50 && !(existsSync(fp) && readFileSync(fp, 'utf-8').length); i++) await delay(150)
  const raw = readFileSync(fp, 'utf-8')
  return { raw, file: JSON.parse(raw) as SessionFile }
}

test('a shared pool file carries proxy endpoints + usernames but never a password', async ({
  ipEcho,
  electronApp,
  mainWindow,
}) => {
  test.setTimeout(90_000)
  await setGrid(mainWindow, 1, 2)
  await delay(300)
  // An authed proxy on slot 0; the loopback page loads regardless of it.
  await launchCell(mainWindow, 0, credLine('198.51.100.7', 8080), `${ipEcho.url}?share`)
  await launchCell(mainWindow, 1, '', `${ipEcho.url}?plain`)
  await waitForLive(mainWindow, 2)
  await expect
    .poll(async () => {
      const s = (await mainWindow.evaluate(() => window.panoptly.session.snapshot())) as SessionFile
      return s.cells.some((c) => c.proxy?.host === '198.51.100.7')
    })
    .toBe(true)

  // "Proxies only" is the shareable pool — endpoints, no layout-specific URLs.
  const { raw, file } = await exportPreset(electronApp, mainWindow, 'proxies')
  expect(leaksSecret(raw), 'no canary password anywhere in the file').toBe(false)
  expect(raw.includes('password'), 'no password key in the JSON').toBe(false)

  const shared = file.cells.filter((c) => c.proxy)
  expect(shared.length, 'only the proxied cell travels').toBe(1)
  const proxy = shared[0].proxy!
  expect(proxy.host).toBe('198.51.100.7')
  expect(proxy.port).toBe(8080)
  expect(proxy.username, 'the username is part of the endpoint identity, kept').toBe(CRED_USER)
  expect(proxy.password, 'the secret is NOT shared').toBeUndefined()
  expect(proxy.raw).toBe(`${CRED_USER}@198.51.100.7:8080`)
  expect(shared[0].url, 'a pool carries no URLs').toBeUndefined()
})

test('there is no credentialed export — every preset is redacted (no way to ship the secret)', async ({
  ipEcho,
  electronApp,
  mainWindow,
}) => {
  test.setTimeout(90_000)
  await setGrid(mainWindow, 1, 1)
  await delay(300)
  await launchCell(mainWindow, 0, credLine('203.0.113.44', 8080), `${ipEcho.url}?creds`)
  await waitForLive(mainWindow, 1)
  await expect
    .poll(async () => {
      const s = (await mainWindow.evaluate(() => window.panoptly.session.snapshot())) as SessionFile
      return s.cells.some((c) => c.proxy?.host === '203.0.113.44')
    })
    .toBe(true)

  // Whatever the user picks, the password never leaves. There is no "include
  // credentials" toggle — redacted-only is the whole sharing contract.
  for (const preset of ['full', 'share', 'proxies'] as ExportPreset[]) {
    const { raw } = await exportPreset(electronApp, mainWindow, preset)
    expect(leaksSecret(raw), `${preset} export must not leak the password`).toBe(false)
  }
})

// The renderer's prompt is driven by the PROXY_MISSING_CREDS_PUSH event that main
// fires after a restore that left a usable-but-passwordless proxy. Capture it so
// we assert the actual prompt trigger (not just the pull API missing-creds.spec covers).
function installMissingCredsCapture(win: Page): Promise<void> {
  return win.evaluate(() => {
    const w = window as unknown as { __missing: ProxyCredNeed[] | null }
    w.__missing = null
    window.panoptly.on.proxyMissingCreds((needs) => {
      w.__missing = needs
    })
  })
}
const lastMissingPush = (win: Page): Promise<ProxyCredNeed[] | null> =>
  win.evaluate(() => (window as unknown as { __missing: ProxyCredNeed[] | null }).__missing)

// A shared "endpoints-only" pool: an authed proxy with a username but no password
// (the password was never on this machine's keychain), exactly what the proxies
// export above would produce on another box.
const sharedPool: SessionFile = {
  version: 1,
  layout: { columnWeights: [1], rowWeights: [1], gap: 4 },
  mobileEmulation: false,
  cells: [
    {
      id: 'cell-0',
      slotIndex: 0,
      state: 'parked',
      partition: 'pool-0',
      persistent: false,
      proxy: { host: '198.51.100.22', port: 3128, username: 'shareduser', valid: true, raw: 'shareduser@198.51.100.22:3128' },
    },
  ],
}

test('importing an endpoints-only pool PROMPTS for the password — it does not error', async ({ mainWindow }) => {
  await installMissingCredsCapture(mainWindow)

  // Importing the shared pool must succeed (not throw / not return false)…
  const ok = await mainWindow.evaluate((f) => window.panoptly.session.restore(f), sharedPool)
  expect(ok, 'a passwordless shared pool still imports').toBe(true)

  // …and it must surface the gap so the UI can prompt, both via the push event
  // (the prompt trigger) and the pull API.
  await expect.poll(() => lastMissingPush(mainWindow)).not.toBeNull()
  const pushed = (await lastMissingPush(mainWindow))!
  expect(pushed).toContainEqual({ host: '198.51.100.22', port: 3128, username: 'shareduser' })

  const pulled = (await mainWindow.evaluate(() =>
    window.panoptly.proxy.missingCreds(),
  )) as ProxyCredNeed[]
  expect(pulled).toContainEqual({ host: '198.51.100.22', port: 3128, username: 'shareduser' })

  // Re-entering the password resolves the prompt (keychain now has it).
  await mainWindow.evaluate(() =>
    window.panoptly.proxy.setCred('198.51.100.22', 3128, 'shareduser', 'reentered-pw'),
  )
  const after = (await mainWindow.evaluate(() => window.panoptly.proxy.missingCreds())) as ProxyCredNeed[]
  expect(after.find((n) => n.host === '198.51.100.22' && n.username === 'shareduser')).toBeUndefined()
})
