import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildRendererCSP, inlineScriptBodies, inlineScriptHash } from '../../shared/csp'

// #44 — restrictive CSP for the packaged renderer.
describe('buildRendererCSP', () => {
  const html = `<html><head>
    <script>window.__x = 1</script>
    <script type="module" src="./assets/app.js"></script>
    <style>.a{}</style>
  </head></html>`

  it('locks default/object/base/frame down and keeps style inline (Griffel)', () => {
    const csp = buildRendererCSP(html)
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'none'")
    expect(csp).toContain("frame-src 'none'")
    expect(csp).toContain("style-src 'self' 'unsafe-inline'")
  })

  it("script-src is 'self' + the inline-script hash, with no 'unsafe-inline'/'unsafe-eval'", () => {
    const csp = buildRendererCSP(html)
    const scriptSrc = csp.split('; ').find((d) => d.startsWith('script-src'))!
    expect(scriptSrc).toContain("'self'")
    expect(scriptSrc).toContain("'sha256-")
    expect(scriptSrc).not.toContain("'unsafe-inline'")
    expect(scriptSrc).not.toContain("'unsafe-eval'")
  })

  it('only hashes attribute-less inline scripts (not the external module bundle)', () => {
    const bodies = inlineScriptBodies(html)
    expect(bodies).toEqual(['window.__x = 1'])
  })

  // Guard against drift: the CSP must always allow the REAL index.html bootstrap
  // script, or the packaged app's pre-paint theme/splash setup would be blocked.
  it('allows the actual index.html inline bootstrap script', () => {
    const indexHtml = readFileSync(join(__dirname, '../../renderer/index.html'), 'utf8')
    const bodies = inlineScriptBodies(indexHtml)
    expect(bodies.length).toBeGreaterThanOrEqual(1)
    const csp = buildRendererCSP(indexHtml)
    for (const body of bodies) {
      expect(csp).toContain(inlineScriptHash(body))
    }
  })
})
