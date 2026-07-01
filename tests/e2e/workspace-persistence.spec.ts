import { test, expect } from './fixtures'
import type { SessionFile } from '../../src/shared/types'

/**
 * Workspace persistence: everything the user customizes must survive Save → Open.
 * Covers the per-cell location override (M-13) and the global emulation render mode
 * (which the legacy `mobileEmulation` boolean couldn't represent for desktop).
 */
test('per-cell location override + global emulation mode persist in the workspace', async ({
  mainWindow,
  cells,
  startProxy,
  ipEcho,
}) => {
  test.setTimeout(60_000)
  const proxy = await startProxy('ok')

  await mainWindow.evaluate(() => window.panoptly.settings.setEmulationMode('desktop'))
  await mainWindow.evaluate(
    (a) => window.panoptly.launchBatch({ items: [{ slotIndex: 0, proxyLine: a.p, url: a.u }], concurrency: 1, delayMs: 0 }),
    { u: ipEcho.url, p: proxy.hostPort },
  )
  await cells.waitForCell('/json')
  await mainWindow.evaluate(() =>
    window.panoptly.cell.setIdentity(0, {
      geoPosture: 'spoof',
      geoSource: { kind: 'preset', presetId: 'fr-par' },
    }),
  )
  // Let the renderer's debounced UI-state push (incl. emulation mode) reach main.
  await mainWindow.waitForTimeout(600)

  // ── SAVED: the snapshot file carries both customizations ──
  const file = (await mainWindow.evaluate(() => window.panoptly.session.snapshot())) as SessionFile
  const savedGeo = file.cells.find((c) => c.slotIndex === 0)?.identityOverride?.geoSource
  expect(savedGeo).toEqual({ kind: 'preset', presetId: 'fr-par' })
  expect(file.ui?.emulation?.mode).toBe('desktop')

  // ── RESTORED: re-opening the file re-applies them ──
  await mainWindow.evaluate((f) => window.panoptly.session.restore(f as never), file).catch(() => {
    /* restore triggers a renderer reload; the IPC resolves first, ignore a teardown race */
  })
  const page = await cells.waitForCell('/json')
  // Per-cell location override → fr-FR; global desktop mode → Windows client hints.
  await expect.poll(() => page.evaluate(() => navigator.language), { timeout: 20_000 }).toBe('fr-FR')
  await expect
    .poll(
      () =>
        page.evaluate(
          () => (navigator as unknown as { userAgentData?: { platform: string } }).userAgentData?.platform ?? null,
        ),
      { timeout: 10_000 },
    )
    .toBe('Windows')
})
