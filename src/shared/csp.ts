/**
 * Content-Security-Policy for the packaged (file://) renderer (#44).
 *
 * Defense-in-depth on top of contextIsolation + sandbox. The renderer document
 * loads only the bundled app (no remote content; the proxied browsers are
 * separate WebContentsViews on their own sessions), so the policy can be tight:
 *   - script-src 'self' + a SHA-256 of the index.html inline bootstrap (no
 *     'unsafe-inline', no 'unsafe-eval', no remote script);
 *   - style-src 'unsafe-inline' is unavoidable — Griffel (Fluent's CSS-in-JS)
 *     injects <style> at runtime and components use inline style attributes;
 *   - everything else locked to 'self' / 'none'.
 *
 * The inline-script hash is derived from the actual index.html at startup, so it
 * can never drift out of sync with the file the browser hashes.
 */

import { createHash } from 'node:crypto'

/** SHA-256 (base64) CSP source token for an inline <script> body. */
export function inlineScriptHash(body: string): string {
  return `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`
}

/** Bodies of attribute-less <script>…</script> (i.e. inline) blocks in the HTML. */
export function inlineScriptBodies(html: string): string[] {
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1])
}

/** Build the renderer CSP, allowing each inline bootstrap script via its hash. */
export function buildRendererCSP(indexHtml: string): string {
  const scriptHashes = inlineScriptBodies(indexHtml).map(inlineScriptHash)
  return [
    "default-src 'self'",
    `script-src 'self'${scriptHashes.length ? ' ' + scriptHashes.join(' ') : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-src 'none'",
    "form-action 'none'",
  ].join('; ')
}
