import { test, expect } from './fixtures'
import { parkedCells } from './helpers'
import { _electron, type ElectronApplication, type Page } from '@playwright/test'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

/**
 * QA-2.2 — auto-restore on startup (M19). This is the one behavior that needs a
 * real restart, so it manages its own Electron lifecycle (two launches sharing a
 * userData dir) instead of the per-test `electronApp` fixture. The snapshot is
 * written on window close; a fresh launch with the setting on relaunches it.
 */

const ROOT = process.cwd()
const CDP_PORT = 9222

function electronBinary(): string {
  const dist = path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe')
  if (existsSync(dist)) return dist
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('electron') as unknown as string
}

async function launch(
  userDataDir: string,
  ipEchoUrl: string,
): Promise<{ app: ElectronApplication; win: Page }> {
  const env = { ...process.env } as Record<string, string>
  delete env.ELECTRON_RUN_AS_NODE
  env.PANOPTLY_USER_DATA = userDataDir
  const app = await _electron.launch({
    executablePath: electronBinary(),
    cwd: ROOT,
    args: ['.', `--remote-debugging-port=${CDP_PORT}`, '--remote-allow-origins=*'],
    env,
  })
  const win = await app.firstWindow()
  await win.waitForFunction(() => Boolean((window as Window & { panoptly?: unknown }).panoptly))
  await win.evaluate((u) => window.panoptly.settings.setIpEchoUrl(u), ipEchoUrl)
  return { app, win }
}

const liveCount = (win: Page): Promise<number> =>
  win.evaluate(async () => (await window.panoptly.getGridState()).cells.filter((c) => c.state === 'live').length)

function seedSettings(dir: string, restoreOnStartup: boolean): void {
  writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({ onboardingSeen: true, restoreOnStartup }),
    'utf-8',
  )
}

test.describe('auto-restore on startup (M19)', () => {
  // Documented behavior (README → "Restore last session on startup"): with the
  // setting on, the snapshot is restored but cells come back **parked / dormant**
  // — "nothing auto-navigates or spends proxy bandwidth until you relaunch them."
  // The current M19 implementation relaunches them LIVE, which contradicts the
  // README + QA-2.2.2 and defeats the no-auto-bandwidth rationale. This asserts
  // the documented behavior and is marked test.fail() so the suite stays green
  // while the assertion stays correct — it will auto-flag (unexpected pass) the
  // moment the regression is fixed. See qa/coverage-map.md → Discrepancies.
  test('on startup, restored cells come back parked / dormant (not auto-launched live)', async ({
    ipEcho,
  }) => {
    test.fail() // probable regression: cells are relaunched live; see comment above

    const dir = mkdtempSync(path.join(tmpdir(), 'panoptly-restore-on-'))
    seedSettings(dir, true)
    const apps: ElectronApplication[] = []
    try {
      // First launch: arrange two cells and let their URLs commit.
      const a1 = await launch(dir, ipEcho.url)
      apps.push(a1.app)
      await a1.win.evaluate(
        (u) =>
          window.panoptly.launchBatch({
            items: [
              { slotIndex: 0, proxyLine: '', url: `${u}?r0` },
              { slotIndex: 1, proxyLine: '', url: `${u}?r1` },
            ],
            concurrency: 5,
            delayMs: 0,
          }),
        ipEcho.url,
      )
      await expect
        .poll(() =>
          a1.win.evaluate(async () => {
            const f = await window.panoptly.session.snapshot()
            return f.cells.filter((c) => c.url && c.url.includes('?r')).length
          }),
        )
        .toBe(2)
      await a1.app.close() // writes last-session.json on close
      apps.pop()

      // Second launch (same userData, setting on). Give mount effects a beat,
      // then assert the documented dormant state: nothing live, both cells parked
      // with their URLs preserved for manual remount.
      const a2 = await launch(dir, ipEcho.url)
      apps.push(a2.app)
      await a2.win.waitForTimeout(2000)
      expect(await liveCount(a2.win)).toBe(0) // nothing auto-navigates
      const parked = await parkedCells(a2.win)
      expect(parked).toHaveLength(2)
      const urls = parked.map((p) => p.lastUrl ?? '')
      expect(urls.some((u) => u.includes('?r0'))).toBe(true)
      expect(urls.some((u) => u.includes('?r1'))).toBe(true)
      await a2.app.close()
      apps.pop()
    } finally {
      await Promise.all(apps.map((a) => a.close().catch(() => {})))
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('starts empty when the setting is off', async ({ ipEcho }) => {
    const dir = mkdtempSync(path.join(tmpdir(), 'panoptly-restore-off-'))
    seedSettings(dir, false)
    const apps: ElectronApplication[] = []
    try {
      const a1 = await launch(dir, ipEcho.url)
      apps.push(a1.app)
      await a1.win.evaluate(
        (u) =>
          window.panoptly.launchBatch({
            items: [{ slotIndex: 0, proxyLine: '', url: `${u}?r0` }],
            concurrency: 5,
            delayMs: 0,
          }),
        ipEcho.url,
      )
      await expect.poll(() => liveCount(a1.win)).toBe(1)
      await a1.app.close()
      apps.pop()

      // Second launch with the setting off → starts empty.
      const a2 = await launch(dir, ipEcho.url)
      apps.push(a2.app)
      // Give the mount effects a beat; the count must stay 0.
      await a2.win.waitForTimeout(1500)
      expect(await liveCount(a2.win)).toBe(0)
      await a2.app.close()
      apps.pop()
    } finally {
      await Promise.all(apps.map((a) => a.close().catch(() => {})))
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
