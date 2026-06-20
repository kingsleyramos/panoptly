/**
 * Import-with-missing-creds (A). Opening a SHARED workspace carries proxy
 * endpoints but no passwords (those live in the keychain). On a machine whose
 * keychain lacks them, the app reports the gap so the user can re-enter, and a
 * re-entered password resolves it. Proves the main-side round-trip.
 *
 * Run: npx playwright test missing-creds
 */
import { test, expect } from './fixtures'
import type { SessionFile, ProxyCredNeed } from '../../src/shared/types'

// A "shared" workspace file: an authed proxy ENDPOINT (no password) on a slot.
const sharedFile: SessionFile = {
  version: 1,
  layout: { columnWeights: [1, 1], rowWeights: [1], gap: 4 },
  mobileEmulation: false,
  cells: [
    {
      id: 'cell-0',
      slotIndex: 0,
      state: 'parked',
      partition: 'p0',
      persistent: false,
      proxy: { host: '203.0.113.5', port: 8080, username: 'alice', valid: true, raw: 'alice@203.0.113.5:8080' },
      url: 'https://example.com',
    },
  ],
}

const missing = (win: import('@playwright/test').Page): Promise<ProxyCredNeed[]> =>
  win.evaluate(() => window.panoptly.proxy.missingCreds())

test('restoring a shared workspace flags missing proxy creds; setCred resolves them', async ({ mainWindow }) => {
  await mainWindow.evaluate((f) => window.panoptly.session.restore(f), sharedFile)

  // The authed proxy has no password on this machine → reported as missing.
  const before = await missing(mainWindow)
  expect(before).toContainEqual({ host: '203.0.113.5', port: 8080, username: 'alice' })

  // Re-enter it → stored in the keychain → no longer missing.
  await mainWindow.evaluate(() => window.panoptly.proxy.setCred('203.0.113.5', 8080, 'alice', 'recovered-pw'))
  const after = await missing(mainWindow)
  expect(after.find((n) => n.username === 'alice' && n.host === '203.0.113.5')).toBeUndefined()
})
