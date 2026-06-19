import { defineConfig } from '@playwright/test'

// E2E harness for the Electron app. We launch Electron ourselves (see
// tests/e2e/fixtures.ts) and drive cells over CDP, so no Playwright-managed
// browser is needed. One Electron instance at a time → a single worker and no
// parallelism, which also keeps the fixed remote-debugging port collision-free.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],
  timeout: 60_000,
  expect: {
    timeout: 15_000,
    // Visual-regression defaults (visual.spec.ts). Animations are already frozen
    // by the harness; a small per-pixel ratio absorbs sub-pixel antialiasing
    // without hiding real UI changes. Baselines are platform-specific (committed).
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide', scale: 'css' },
  },
})
