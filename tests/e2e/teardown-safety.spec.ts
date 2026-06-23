/**
 * N22 — teardown safety (hardening). A cell's WebContents event (dom-ready /
 * did-navigate → pushNavState, or the dom-ready layout pass → getCellViewBounds →
 * getSlotRects → getContentSize) can fire AFTER the view (or the window) has been
 * destroyed. The handlers used to touch a destroyed wc / a gone window and throw
 * an UNCAUGHT main-process exception — Electron's "A JavaScript error occurred in
 * the main process / Object has been destroyed" dialog.
 *
 * Guarantee (standing test): a close/relaunch storm that races those events
 * against teardown produces NO uncaught main-process exception. Offline,
 * deterministic seed. NO app-code changes here. If a guard regresses, the storm
 * trips it and this test flags. See src/main/index.ts getSlotRects / pushNavState
 * / the dom-ready handler.
 */
import { test, expect } from './fixtures'
import { setGrid, launchCell, closeCell, closeAll, delay, startBusyServer } from './perf-helpers'

test('N22: close/relaunch storm throws no uncaught main-process exception', async ({ electronApp, mainWindow }) => {
  test.setTimeout(120_000)

  // Record main-process uncaught exceptions. Our listener coexists with Electron's
  // default handler (which would still dialog); it just lets us assert on them.
  await electronApp.evaluate(() => {
    const g = globalThis as unknown as { __n22?: string[] }
    if (!g.__n22) {
      g.__n22 = []
      process.on('uncaughtException', (e: unknown) => {
        const err = e as { stack?: string } | undefined
        g.__n22!.push(String((err && err.stack) || e))
      })
    }
  })

  const busy = await startBusyServer()
  try {
    await setGrid(mainWindow, 2, 3)
    await delay(300)

    // Deterministic LCG so the storm is reproducible run-to-run. Fire-and-forget
    // (no await) launch / relaunch-mid-load / close on 6 slots so dom-ready and
    // did-navigate events queue and then fire on a wc/view being torn down.
    let seed = 98765
    const rnd = (): number => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    for (let i = 0; i < 48; i++) {
      const slot = Math.floor(rnd() * 6)
      const r = rnd()
      if (r < 0.5) void launchCell(mainWindow, slot, '', `${busy.busyUrl}?n22-${i}`).catch(() => {})
      else if (r < 0.78) void launchCell(mainWindow, slot, '', `${busy.url}?n22r-${i}`).catch(() => {}) // relaunch (likely mid-load)
      else void closeCell(mainWindow, slot).catch(() => {})
      await delay(30) // tight, overlapping
    }
    await delay(500)
    await closeAll(mainWindow)
    await delay(1500) // let any queued events drain onto the now-gone wcs

    const exc = await electronApp.evaluate(
      () => (globalThis as unknown as { __n22?: string[] }).__n22 ?? [],
    )
    const destroyed = exc.filter((s) => /Object has been destroyed/i.test(s))

    expect(
      destroyed,
      `teardown threw "Object has been destroyed":\n${destroyed.join('\n---\n')}`,
    ).toEqual([])
    expect(
      exc,
      `unexpected main-process exception(s) during teardown storm:\n${exc.join('\n---\n')}`,
    ).toEqual([])
  } finally {
    await busy.close()
  }
})
