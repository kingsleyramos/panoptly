/**
 * CSP enforcement (#44) — runtime proof the packaged renderer's
 * Content-Security-Policy is actually *served and applied*, not just present in
 * source.
 *
 * The app ships NO `<meta http-equiv="Content-Security-Policy">`; it sends the
 * policy as a response header via session.webRequest.onHeadersReceived, but ONLY
 * on the production (file://) load path — the dev server (ELECTRON_RENDERER_URL)
 * is deliberately skipped for HMR/eval. The E2E fixture launches the BUILT app
 * (loadFile, no ELECTRON_RENDERER_URL), so this is the production path.
 *
 * electron-security.spec.ts only greps for a <meta> CSP, so it reads csp=false —
 * a false negative for THIS (header) delivery mechanism. This spec closes that
 * gap two ways:
 *   1. Inspect the real Content-Security-Policy *response header* on the document
 *      and assert the locked-down directives (no 'unsafe-eval'/'unsafe-inline' in
 *      script-src; default-src/object-src/base-uri/frame-src/form-action tight).
 *   2. Prove it is *enforced* in the page's main world: an injected inline
 *      <script> never runs and raises a `securitypolicyviolation`.
 *
 * NB on eval(): a direct `eval()` inside Playwright's `page.evaluate` runs in an
 * ISOLATED world (like an extension content script), where CSP's 'unsafe-eval'
 * restriction does NOT apply — so an "eval ran" result there is a harness
 * artifact, NOT an app weakness. The trustworthy enforcement signal is a real
 * main-world inline <script> element, which IS governed by the page CSP.
 *
 * Measurement only — NO app-code changes. Run: npx playwright test csp-enforcement
 */
import { test, expect } from './fixtures'

test('production renderer is served a locked-down CSP header and enforces it', async ({ mainWindow }) => {
  test.setTimeout(60_000)

  // ── 1) The real response header on the renderer document ──
  let documentCsp: string | null = null
  mainWindow.on('response', async (resp) => {
    if (documentCsp) return
    if (resp.request().resourceType() === 'document') {
      documentCsp = (await resp.allHeaders())['content-security-policy'] ?? null
    }
  })
  await mainWindow.reload().catch(() => {})
  await mainWindow.waitForLoadState('domcontentloaded').catch(() => {})
  // The app bundle must still mount under the policy (proves it isn't over-tight).
  await mainWindow.waitForFunction(() => document.body.childElementCount > 0, { timeout: 15_000 })

  console.log(`[csp] header=${documentCsp}`)
  expect(documentCsp, 'a CSP response header is served on the document').toBeTruthy()
  const csp = documentCsp!
  // Script execution is locked down — no eval, no arbitrary inline, no remote.
  expect(csp, "script-src present").toMatch(/script-src[^;]*'self'/)
  expect(csp, "no 'unsafe-eval' in the policy").not.toContain('unsafe-eval')
  expect(/script-src[^;]*'unsafe-inline'/.test(csp), "no 'unsafe-inline' in script-src").toBe(false)
  expect(csp, "script-src is hash-pinned for the inline bootstrap").toMatch(/script-src[^;]*'sha256-/)
  // Ambient hardening directives.
  expect(csp).toContain("default-src 'self'")
  expect(csp).toContain("object-src 'none'")
  expect(csp).toContain("base-uri 'none'")
  expect(csp).toContain("frame-src 'none'")
  expect(csp).toContain("form-action 'none'")
  expect(csp).toContain("connect-src 'self'")

  // ── 2) Behavioural enforcement in the page's MAIN world ──
  const probe = await mainWindow.evaluate(async () => {
    const violations: string[] = []
    const onViol = (e: SecurityPolicyViolationEvent): void =>
      void violations.push(e.violatedDirective || e.effectiveDirective || 'unknown')
    document.addEventListener('securitypolicyviolation', onViol)

    // A non-hashed inline <script> element runs in the main world ⇒ governed by
    // the page CSP. With no 'unsafe-inline' (and a hash that won't match), it must
    // not execute.
    ;(window as unknown as { __cspInlineRan?: boolean }).__cspInlineRan = false
    const s = document.createElement('script')
    s.textContent = 'window.__cspInlineRan = true'
    document.head.appendChild(s)
    s.remove()
    await new Promise((r) => setTimeout(r, 50))

    document.removeEventListener('securitypolicyviolation', onViol)
    const meta = document.querySelector('meta[http-equiv="Content-Security-Policy" i]')
    return {
      inlineRan: (window as unknown as { __cspInlineRan?: boolean }).__cspInlineRan === true,
      violations,
      viaMeta: Boolean(meta),
    }
  })

  console.log(`[csp] inlineRan=${probe.inlineRan} violations=[${probe.violations.join(',')}] viaMeta=${probe.viaMeta}`)
  expect(probe.inlineRan, "injected inline <script> did not run — no 'unsafe-inline'").toBe(false)
  expect(probe.violations.length, 'a live CSP raised securitypolicyviolation events').toBeGreaterThan(0)
  expect(probe.viaMeta, 'CSP is delivered via response header, not <meta>').toBe(false)
})
