import { test as base, _electron, chromium, expect } from '@playwright/test'
import type { ElectronApplication, Page, Browser } from '@playwright/test'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  startIpEchoStub,
  startTaggingProxy,
  type IpEchoStub,
  type TaggingProxy,
  type ProxyMode,
} from './servers'

// One Electron instance at a time (Playwright config pins workers:1), so a fixed
// remote-debugging port is safe and keeps the CDP URL predictable.
const CDP_PORT = 9222
const ROOT = process.cwd()

/** The dist binary — this repo's electron install has a stale path.txt, so the
 *  npm `require('electron')` path is wrong; resolve dist/electron.exe directly. */
function electronBinary(): string {
  const dist = path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe')
  if (existsSync(dist)) return dist
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('electron') as unknown as string
}

/** CDP handle giving real Playwright Pages for each WebContentsView cell. */
export interface CellsCdp {
  browser: Browser
  /** All current cell pages (excludes the main renderer window). */
  pages(): Page[]
  /** First cell page whose URL contains `match`, waiting until it appears. */
  waitForCell(match: string, timeoutMs?: number): Promise<Page>
}

interface Fixtures {
  ipEcho: IpEchoStub
  electronApp: ElectronApplication
  mainWindow: Page
  cells: CellsCdp
  /** Spin up a tagging proxy (auto-closed at test end). */
  startProxy: (mode?: ProxyMode) => Promise<TaggingProxy>
}

export const test = base.extend<Fixtures>({
  // Offline IP-echo stub — started before the app so we can point the app at it.
  ipEcho: async ({}, use) => {
    const stub = await startIpEchoStub()
    await use(stub)
    await stub.close()
  },

  electronApp: async ({ ipEcho }, use) => {
    const userDataDir = mkdtempSync(path.join(tmpdir(), 'panoptly-e2e-'))
    // Seed settings.json (read by settingsStore on app-ready, before the renderer
    // mounts) so the first-run StarterDialog never opens and the advanced config
    // panel is available — both required for deterministic UI-driven specs. Also
    // pin restoreOnStartup off so no auto-restore can leak between runs (the temp
    // dir is fresh anyway, but this makes the intent explicit).
    writeFileSync(
      path.join(userDataDir, 'settings.json'),
      JSON.stringify({ onboardingSeen: true, restoreOnStartup: false }),
      'utf-8',
    )
    const env = { ...process.env } as Record<string, string>
    delete env.ELECTRON_RUN_AS_NODE // else Electron boots as plain Node
    env.PANOPTLY_USER_DATA = userDataDir // isolate settings/sessions/cookies

    const app = await _electron.launch({
      executablePath: electronBinary(),
      cwd: ROOT,
      // --expose-gc lets the perf/leak specs force a main-process GC before
      // sampling RSS, so they measure retained memory rather than uncollected churn.
      args: ['.', `--remote-debugging-port=${CDP_PORT}`, '--remote-allow-origins=*', '--js-flags=--expose-gc'],
      env,
    })

    // Wait for the renderer's contextBridge API, then point IP-echo verification
    // at the offline stub so no test can reach the real ipapi.co.
    const win = await app.firstWindow()
    await win.waitForFunction(() => Boolean((window as Window & { panoptly?: unknown }).panoptly))
    await win.evaluate(
      (url) => (window as unknown as { panoptly: { settings: { setIpEchoUrl(u: string): Promise<void> } } })
        .panoptly.settings.setIpEchoUrl(url),
      ipEcho.url,
    )

    await use(app)
    await app.close()
    rmSync(userDataDir, { recursive: true, force: true })
  },

  mainWindow: async ({ electronApp }, use) => {
    await use(await electronApp.firstWindow())
  },

  cells: async ({ electronApp }, use) => {
    // electronApp guarantees the debug port is up; connect a second client to it.
    const browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`)
    const allPages = (): Page[] => browser.contexts().flatMap((c) => c.pages())
    const isCell = (p: Page): boolean => {
      const u = p.url()
      return u.startsWith('http://') || u.startsWith('https://')
    }
    const handle: CellsCdp = {
      browser,
      pages: () => allPages().filter(isCell),
      async waitForCell(match, timeoutMs = 15000) {
        const deadline = Date.now() + timeoutMs
        for (;;) {
          const hit = allPages().filter(isCell).find((p) => p.url().includes(match))
          if (hit) return hit
          if (Date.now() > deadline) throw new Error(`No cell page matching "${match}" within ${timeoutMs}ms`)
          await new Promise((r) => setTimeout(r, 250))
        }
      },
    }
    await use(handle)
    await browser.close()
  },

  startProxy: async ({}, use) => {
    const created: TaggingProxy[] = []
    await use(async (mode: ProxyMode = 'ok') => {
      const p = await startTaggingProxy(mode)
      created.push(p)
      return p
    })
    await Promise.all(created.map((p) => p.close()))
  },
})

export { expect }
