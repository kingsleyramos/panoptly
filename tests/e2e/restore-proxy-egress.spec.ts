import { test, expect } from './fixtures'
import { nonLoopbackHost } from './helpers'
import {
  startTaggingProxy,
  startIpEchoStub,
  STUB_ECHO,
  type TaggingProxy,
  type IpEchoStub,
} from './servers'
import { installVerifiedSink, getVerified } from './resilience-helpers'
import { _electron, type ElectronApplication, type Page } from '@playwright/test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

/**
 * TC-E1 — restore preserves proxy egress (regression test for security **C-1**).
 *
 * C-1: a cell restored on startup / via Open-workspace (or "Activate parked" in a
 * fresh process) used to remount WITHOUT re-applying `ses.setProxy`, so it egressed
 * on the user's REAL IP while the UI still labelled it proxied — and `remountCell`
 * skipped `verifyProxy`, so the leak detector never even ran.
 *
 * This needs a REAL restart — a fresh OS process whose in-memory `Session` has no
 * proxy yet (the exact condition that makes a same-process "Activate" dodge the
 * bug) — so, like auto-restore.spec.ts, it manages its own Electron lifecycle.
 *
 * Discriminator: the IP-echo stub is bound to a NON-loopback interface and the cell
 * routes through a request-logging proxy. Chromium bypasses proxies for loopback,
 * so the ONLY way the restored cell's verify fetch reaches the echo THROUGH the
 * proxy (`proxy.requests` grows) is if `setProxy` was re-applied on remount. Without
 * the C-1 fix the fetch goes DIRECT (proxy.requests stays empty) and remountCell
 * never calls verifyProxy at all (no verified payload ever arrives). Either way the
 * unfixed code fails this test — that's the point.
 *
 * Skips cleanly offline (no non-loopback IPv4). Run: npx playwright test restore-proxy-egress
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

function seedSettings(dir: string, restoreOnStartup: boolean): void {
  writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({ onboardingSeen: true, restoreOnStartup }),
    'utf-8',
  )
}

interface SnapCell { slotIndex: number; state: string; partition: string; url?: string }

const cellAtSlot0 = async (win: Page): Promise<SnapCell | undefined> => {
  const file = (await win.evaluate(() => window.panoptly.session.snapshot())) as { cells: SnapCell[] }
  return file.cells.find((c) => c.slotIndex === 0 && c.state !== 'empty')
}

test.describe('restore preserves proxy egress (C-1)', () => {
  test('a restored proxied cell re-applies its proxy and is re-verified THROUGH it', async () => {
    const host = nonLoopbackHost()
    test.skip(host === null, 'No non-loopback IPv4 — cannot tell a real-IP egress from a proxied hit.')
    test.setTimeout(120_000)

    const dir = mkdtempSync(path.join(tmpdir(), 'panoptly-c1-'))
    let proxy: TaggingProxy | null = null
    let echo: IpEchoStub | null = null
    const apps: ElectronApplication[] = []
    try {
      proxy = await startTaggingProxy('ok')
      echo = await startIpEchoStub(STUB_ECHO, host!)

      // ── Process 1: launch a live proxied cell; confirm it verifies THROUGH the proxy.
      seedSettings(dir, true) // persistLastSession writes last-session.json on close
      const a1 = await launch(dir, echo.url)
      apps.push(a1.app)
      await installVerifiedSink(a1.win)
      await a1.win.evaluate(
        (a) =>
          window.panoptly.launchBatch({
            items: [{ slotIndex: 0, proxyLine: a.p, url: `${a.u}?c1-p1` }],
            concurrency: 1,
            delayMs: 0,
          }),
        { u: echo!.url, p: proxy.hostPort },
      )
      await expect
        .poll(() => getVerified(a1.win, 0).then((v) => v?.dead), { timeout: 25_000 })
        .toBe(false)
      expect((await getVerified(a1.win, 0))?.ip, 'process-1 exit IP is the proxied stub IP').toBe(
        STUB_ECHO.ip,
      )
      expect(proxy.requests.length, 'process-1 traffic traversed the proxy (sanity)').toBeGreaterThan(0)
      await a1.app.close() // writes last-session.json
      apps.pop()

      // ── Process 2: a FRESH process (new in-memory Session). Restore the snapshot
      //    and assert the restored cell's verify fetch traverses the proxy.
      const before = proxy.requests.length // count only post-restore traffic
      // Disable the app's own mount-time auto-restore and restore EXPLICITLY, so the
      // verified sink is installed before the verify fires (no capture race).
      seedSettings(dir, false)
      const a2 = await launch(dir, echo.url)
      apps.push(a2.app)
      await installVerifiedSink(a2.win)
      const file = JSON.parse(readFileSync(path.join(dir, 'last-session.json'), 'utf-8')) as unknown
      await a2.win.evaluate((f) => window.panoptly.session.restore(f as never), file)

      // The restored cell may come back live (relaunchRestoredCells) or parked
      // (depending on restore policy). Wait for it to appear, and if parked activate
      // it — the fresh-process remount is itself the C-1 path.
      await expect
        .poll(async () => (await cellAtSlot0(a2.win))?.state ?? 'none', { timeout: 20_000 })
        .not.toBe('none')
      const restored = await cellAtSlot0(a2.win)
      if (restored?.state === 'parked') {
        await a2.win.evaluate((p) => window.panoptly.parked.remount(p, 0), restored.partition)
      }

      // With the fix, remountCell re-applied the proxy AND ran verifyProxy through it.
      await expect
        .poll(() => getVerified(a2.win, 0).then((v) => v?.dead), { timeout: 25_000 })
        .toBe(false)
      expect((await getVerified(a2.win, 0))?.ip, 'restored cell exit IP is the proxied stub IP').toBe(
        STUB_ECHO.ip,
      )
      expect(
        proxy.requests.length - before,
        'C-1: the restored cell re-applied its proxy and re-verified THROUGH it (no real-IP egress)',
      ).toBeGreaterThan(0)
      await a2.app.close()
      apps.pop()
    } finally {
      await Promise.all(apps.map((a) => a.close().catch(() => {})))
      await proxy?.close()
      await echo?.close()
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
