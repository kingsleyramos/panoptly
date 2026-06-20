import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'
import { startContentServer, type ContentServer } from './servers'
import type { CellsCdp } from './fixtures'
import {
  setGridSize,
  launchBatch,
  setMirrorMode,
  setMirrorLeader,
  mirrorNav,
  closeCell,
  installMirrorCapture,
  getMirror,
} from './helpers'

/**
 * QA-M — Mirror / Co-pilot mode. Automates the *mechanism* (ghost moves, follower
 * input receives the action, scroll syncs, missing elements no-op, mode auto-
 * exits); the *feel* (glide smoothness, where it strains) is left to the manual
 * pass. The leader is driven over CDP; followers are observed via their DOM.
 */

let content: ContentServer
test.beforeAll(async () => {
  content = await startContentServer()
})
test.afterAll(async () => {
  await content.close()
})

/** Launch two cells on the content page, enter mirror with slot 0 as leader. */
async function twoCellMirror(
  mainWindow: Page,
  cells: CellsCdp,
  opts: { followerNoBtn?: boolean } = {},
): Promise<{ leader: Page; follower: Page }> {
  await installMirrorCapture(mainWindow)
  await setGridSize(mainWindow, 1, 2)
  const followerUrl = opts.followerNoBtn ? `${content.url}m1-nobtn` : `${content.url}m1`
  await launchBatch(mainWindow, [
    { slotIndex: 0, proxyLine: '', url: `${content.url}m0` },
    { slotIndex: 1, proxyLine: '', url: followerUrl },
  ])
  const leader = await cells.waitForCell('m0')
  const follower = await cells.waitForCell('m1')
  await setMirrorMode(mainWindow, true)
  await setMirrorLeader(mainWindow, 0)
  await expect.poll(() => getMirror(mainWindow).then((m) => m.enabled)).toBe(true)
  return { leader, follower }
}

const ghostOpacity = (p: Page): Promise<string> =>
  p.evaluate(() => {
    const g = document.querySelector('[data-panoptly-ghost]')
    return g ? getComputedStyle(g).opacity : 'none'
  })

test.describe('Mirror / Co-pilot mode', () => {
  // QA-M.1.1 — the entry control is gated on ≥ 2 live cells.
  test('mirror toggle is disabled below two live cells, enabled at two', async ({
    mainWindow,
    cells,
  }) => {
    const btn = mainWindow.getByRole('button', { name: 'Mirror / Co-pilot mode' })
    await expect(btn).toBeDisabled()

    await setGridSize(mainWindow, 1, 2)
    await launchBatch(mainWindow, [
      { slotIndex: 0, proxyLine: '', url: `${content.url}m0` },
      { slotIndex: 1, proxyLine: '', url: `${content.url}m1` },
    ])
    await cells.waitForCell('m0')
    await cells.waitForCell('m1')
    await expect(btn).toBeEnabled()
  })

  // QA-M.2 — a ghost cursor appears in the follower when the leader moves, and
  // fades when the cursor leaves the leader window.
  test('cursor: a follower ghost appears on leader move and fades on leave', async ({
    mainWindow,
    cells,
  }) => {
    const { leader, follower } = await twoCellMirror(mainWindow, cells)
    await expect.poll(() => follower.locator('[data-panoptly-ghost]').count()).toBe(1)

    await leader.mouse.move(40, 50)
    await leader.mouse.move(120, 130)
    await expect.poll(() => ghostOpacity(follower)).toBe('1')

    // Cursor leaves the leader window → ghost fades out in the follower.
    await leader.evaluate(() =>
      window.dispatchEvent(new MouseEvent('mouseout', { relatedTarget: null })),
    )
    await expect.poll(() => ghostOpacity(follower)).toBe('0')
  })

  // QA-M.3.1 — scrolling the leader scrolls the follower (relative position).
  test('scroll: the follower follows the leader', async ({ mainWindow, cells }) => {
    const { leader, follower } = await twoCellMirror(mainWindow, cells)
    await leader.evaluate(() => window.scrollTo(0, 1500))
    await expect.poll(() => follower.evaluate(() => window.scrollY)).toBeGreaterThan(200)
  })

  // QA-M.4.1 — clicking an element on the leader clicks the same element in the
  // follower (trusted delivery fires the page's real handler).
  test('click: the same element is clicked in the follower', async ({ mainWindow, cells }) => {
    const { leader, follower } = await twoCellMirror(mainWindow, cells)
    await leader.click('#btn')
    await expect.poll(() => follower.locator('#out').textContent()).toBe('clicked')
    expect(await leader.locator('#out').textContent()).toBe('clicked')
  })

  // QA-M.4.3 / M.8.2 — an element only present on the leader is skipped in the
  // follower: no error, the follower simply does nothing.
  test('click: a missing element in the follower no-ops gracefully', async ({
    mainWindow,
    cells,
  }) => {
    const { leader, follower } = await twoCellMirror(mainWindow, cells, { followerNoBtn: true })
    await leader.click('#btn')
    expect(await leader.locator('#out').textContent()).toBe('clicked')
    // Give any (erroneous) delivery time to land, then confirm the follower
    // never changed and has no button.
    await mainWindow.waitForTimeout(400)
    expect(await follower.locator('#btn').count()).toBe(0)
    expect(await follower.locator('#out').textContent()).toBe('idle')
  })

  // QA-M.5.1 — typing in the leader's field mirrors into the follower's field.
  test('typing: text mirrors into the follower field', async ({ mainWindow, cells }) => {
    const { leader, follower } = await twoCellMirror(mainWindow, cells)
    await leader.click('#field')
    await leader.keyboard.type('hello')
    await expect.poll(() => follower.locator('#field').inputValue()).toBe('hello')
  })

  // QA-M.6.1 — a mirrored nav action applies to every live cell.
  test('nav broadcast: back applies to every cell', async ({ mainWindow, cells }) => {
    const { leader, follower } = await twoCellMirror(mainWindow, cells)
    // Add a second history entry per cell (distinct marker, no 'm0'/'m1' overlap).
    await mainWindow.evaluate((u) => window.panoptly.cell.loadUrl(0, u), `${content.url}n0`)
    await mainWindow.evaluate((u) => window.panoptly.cell.loadUrl(1, u), `${content.url}n1`)
    await expect.poll(() => leader.url()).toContain('n0')
    await expect.poll(() => follower.url()).toContain('n1')

    await mirrorNav(mainWindow, 'back')
    await expect.poll(() => leader.url()).toContain('m0')
    await expect.poll(() => follower.url()).toContain('m1')
  })

  // QA-M.7.4 — closing cells until one remains auto-exits the mode.
  test('auto-exit: dropping below two live cells leaves mirror mode', async ({
    mainWindow,
    cells,
  }) => {
    await twoCellMirror(mainWindow, cells)
    await expect.poll(() => getMirror(mainWindow).then((m) => m.enabled)).toBe(true)
    await closeCell(mainWindow, 1)
    await expect.poll(() => getMirror(mainWindow).then((m) => m.enabled)).toBe(false)
  })
})
