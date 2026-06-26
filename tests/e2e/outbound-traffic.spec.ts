/**
 * Outbound-traffic / privacy pass. A proxy tool must make NO network calls except
 * to the proxies/endpoints the user configured. The main process is instrumented
 * to record EVERY outbound request (Chromium session.webRequest on the default +
 * all cell sessions, plus Node dns.lookup/net.connect); a normal session is then
 * driven (launch → verify → navigate). Every outbound host is listed, and any
 * non-loopback destination (analytics/telemetry/crash/update call-home) is flagged.
 * Deterministic, offline, measurement only — NO app-code changes.
 *
 * Findings APPEND a PRIV block to the security-findings file. Run: npx playwright test outbound-traffic
 */
import { test, expect } from './fixtures'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'
import { verifyCell, loadCell } from './resilience-helpers'
import { startContentServer } from './servers'
import {
  installNetMonitor, readNetEvents, attachPartitions, isLoopback, isKnownTracker, scanBundleHosts,
  resetAcc, pushMeasure, pushFinding, pushNote, pushHost, appendPrivBlock,
} from './privacy-helpers'

const livePartitions = (w: import('@playwright/test').Page): Promise<string[]> =>
  w.evaluate(async () => (await window.panoptly.session.snapshot()).cells.filter((c) => c.state === 'live').map((c) => c.partition))

test('a normal session contacts only configured (loopback) destinations — no call-home', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(120_000)
  resetAcc()
  const srv = await startContentServer()
  const proxy = await startProxy('ok')
  try {
    // Monitor must be installed BEFORE any cell launches (the fromPartition hook
    // attaches a recorder to each cell session as it is created).
    await installNetMonitor(electronApp)

    // ── Drive a normal session: launch → verify → navigate ──
    await setGrid(mainWindow, 2, 2)
    await delay(300)
    for (let i = 0; i < 3; i++) await launchCell(mainWindow, i, proxy.hostPort, `${srv.url}page${i}`)
    await waitForLive(mainWindow, 3)
    // Cells use timestamped partitions; attach the recorder to each, then drive
    // fresh loads/verify/navigate so their traffic is captured.
    await attachPartitions(electronApp, await livePartitions(mainWindow))
    for (let i = 0; i < 3; i++) await loadCell(mainWindow, i, `${srv.url}reload${i}?t=${Date.now()}`)
    await delay(800)
    for (let i = 0; i < 3; i++) await verifyCell(mainWindow, i).catch(() => {})
    await delay(1500)
    await loadCell(mainWindow, 0, `${srv.url}nav-elsewhere?t=${Date.now()}`) // navigate a cell
    await delay(2000) // let all requests flush

    const events = await readNetEvents(electronApp)

    // ── Aggregate by host ──
    const byHost = new Map<string, { count: number; schemes: Set<string>; vias: Set<string> }>()
    for (const e of events) {
      const g = byHost.get(e.host) ?? { count: 0, schemes: new Set<string>(), vias: new Set<string>() }
      g.count++; g.schemes.add(e.scheme); g.vias.add(e.via)
      byHost.set(e.host, g)
    }
    const hosts = [...byHost.entries()].map(([host, g]) => ({
      host, count: g.count, schemes: [...g.schemes].join('/'), vias: [...g.vias].join(','),
      loopback: isLoopback(host),
    })).sort((a, b) => Number(a.loopback) - Number(b.loopback) || b.count - a.count)

    const unexpected = hosts.filter((h) => !h.loopback)
    for (const h of hosts) pushHost(h.host, h.count, h.schemes, h.vias, h.loopback ? 'EXPECTED (loopback)' : 'UNEXPECTED')

    record('Live session', `total outbound requests captured`, `${events.length} requests to ${hosts.length} host(s)`, 'INFO')
    record('Live session', 'every destination is a configured loopback host', unexpected.length === 0 ? `yes — only [${hosts.map((h) => h.host).join(', ')}]` : `NO — non-loopback: [${unexpected.map((h) => h.host).join(', ')}]`, unexpected.length === 0 ? 'PASS' : 'FAIL')

    for (const h of unexpected) {
      const tracker = isKnownTracker(h.host)
      pushFinding({
        title: tracker ? `Call-home to a known tracker/telemetry host (${h.host})` : `Unexpected outbound connection to ${h.host}`,
        severity: tracker ? 'high' : 'medium', effort: 'M', confidence: 'high',
        detail: `During a normal session (launch/verify/navigate) the app contacted ${h.host} (${h.count}×, ${h.schemes}, via ${h.vias}) — a destination the user did not configure. A privacy-focused proxy tool should make NO calls beyond the configured proxies/endpoints.${tracker ? ' Host matches a known analytics/telemetry/crash/update provider.' : ''}`,
      })
    }

    // ── Static corroboration: external URL literals compiled into main/preload ──
    const bundleFiles = ['out/main', 'out/preload'].flatMap((d) =>
      existsSync(d) ? readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => path.join(d, f)) : [])
    const bundleHosts = scanBundleHosts(bundleFiles)
    const externalLiterals = bundleHosts.filter((h) => !h.benign && !isLoopback(h.host))
    record('Static scan', 'external URL literals in main/preload bundles', bundleHosts.length === 0 ? 'none' : `[${bundleHosts.map((h) => `${h.host}${h.benign ? '(config)' : '(!)'}`).join(', ')}]`, externalLiterals.length === 0 ? 'PASS' : 'FAIL')
    for (const h of externalLiterals) pushFinding({
      title: `External URL literal compiled into a privileged bundle (${h.host})`,
      severity: 'medium', effort: 'M', confidence: 'medium',
      detail: `${h.host} appears as a hardcoded URL in ${h.files.join(', ')} (main/preload). Not necessarily called during the session, but a potential call-home destination worth confirming it is user-configured/opt-in.`,
    })
    pushNote('Benign literals (config defaults / namespaces, not call-homes): the IP-echo default `https://ipapi.co/json/` (user-overridable via settings.setIpEchoUrl; the fixture points it at a loopback stub) and the default launch URL `https://example.com` (a browse target, only loaded if the user navigates there).')
    pushNote('Dependencies are Fluent UI + React only — no analytics/telemetry/crash-report/auto-update SDKs (electron-updater, Sentry, GA, etc.) are present (package.json + source grep).')
    pushNote(`Captured vias: ${[...new Set(events.map((e) => e.via))].join(', ') || '(none)'}.`)

    console.log(`[outbound] requests=${events.length} hosts=[${hosts.map((h) => `${h.host}:${h.count}`).join(' ')}] unexpected=${unexpected.length} bundleExternal=${externalLiterals.length}`)
    expect(events.length, 'the monitor captured outbound traffic (cells did load)').toBeGreaterThan(0)
    expect(unexpected.map((h) => h.host), 'no unexpected (non-loopback) destinations').toEqual([])
    expect(externalLiterals.map((h) => h.host), 'no unexpected external URL literals in main/preload').toEqual([])
  } finally {
    await srv.close()
  }
})

test.afterAll(() => {
  appendPrivBlock()
  console.log('[priv] appended Outbound-traffic section to qa/security-findings.md')
})

function record(scenario: string, check: string, observed: string, verdict: 'PASS' | 'FAIL' | 'INFO'): void {
  pushMeasure({ scenario, check, observed, verdict })
}
