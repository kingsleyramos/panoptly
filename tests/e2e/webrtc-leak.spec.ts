import { test, expect } from './fixtures'
import { installVerifiedSink } from './resilience-helpers'

/**
 * TC-E6 — WebRTC actual-leak probe (security H-3).
 *
 * The inspector's "WebRTC no leak" check used to be green purely from the
 * `disableWebRtc` SETTING — it never looked at the cell. H-3 replaces that with a
 * real in-cell measurement: verifyProxy opens an RTCPeerConnection in the cell,
 * gathers ICE candidates, and reports any that expose a REAL (non-mDNS) IP. This
 * spec drives that probe and asserts no real/private address leaks out-of-band of
 * the proxy. No external STUN server is stood up (per the privacy-tool decision) —
 * with Chrome's mDNS host obfuscation + the proxy guard, the probe surfaces nothing.
 *
 * A PROXIED cell is used so verifyProxy doesn't short-circuit on the direct-IP
 * cache (which would skip the probe). The echo stays on loopback — this spec is
 * about the WebRTC candidate surface, not the proxy traffic path.
 */
test('TC-E6: the in-cell WebRTC probe surfaces no real IP (no leak)', async ({
  mainWindow,
  cells,
  ipEcho,
  startProxy,
}) => {
  test.setTimeout(60_000)
  const proxy = await startProxy('ok')
  await installVerifiedSink(mainWindow) // captures the FULL verify payload incl. webrtc fields

  await mainWindow.evaluate(
    (a) =>
      window.panoptly.launchBatch({
        items: [{ slotIndex: 0, proxyLine: a.p, url: a.u }],
        concurrency: 1,
        delayMs: 0,
      }),
    { u: ipEcho.url, p: proxy.hostPort },
  )

  // Wait until the cell's frame is actually loaded (the probe needs a live frame),
  // then re-verify so the WebRTC probe runs with the frame ready.
  await cells.waitForCell('/json')
  await mainWindow.evaluate(() => window.panoptly.cell.verify(0))

  const readWebrtc = (): Promise<{ webrtcChecked?: boolean; webrtcLeak?: boolean; webrtcExposedIps?: string[] } | undefined> =>
    mainWindow.evaluate(() => {
      const m = (window as unknown as { __resilVerified?: Record<number, unknown> }).__resilVerified
      return m?.[0] as { webrtcChecked?: boolean; webrtcLeak?: boolean; webrtcExposedIps?: string[] } | undefined
    })

  // The probe ran (frame was ready)…
  await expect.poll(() => readWebrtc().then((v) => v?.webrtcChecked), { timeout: 25_000 }).toBe(true)
  const v = await readWebrtc()
  // …and it surfaced NO real IP — the guard + mDNS keep WebRTC from exposing one.
  expect(v?.webrtcLeak, 'WebRTC did not leak a real IP').toBe(false)
  expect(v?.webrtcExposedIps, 'no real IP appeared in any ICE candidate').toEqual([])
})
