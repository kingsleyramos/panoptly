/**
 * Real-IP leak detection for proxy verification.
 *
 * A cell leaks when its traffic egresses on the user's REAL public IP instead of
 * the proxy's exit IP. The robust signal is a direct comparison: fetch the exit IP
 * the cell actually presents to the internet, fetch the machine's real IP
 * independently (direct, no proxy), and compare. Equal ⇒ the proxy isn't masking ⇒
 * leak. This catches a proxy that silently failed and fell back to direct, a
 * transparent/misconfigured proxy, and a proxy that simply isn't carrying traffic —
 * none of which a config-only check ("is a proxy line set?") can see.
 *
 * Pure + dependency-free so it unit-tests without Electron.
 */

/** Canonicalize an IP for equality: trim + lowercase (IPv6 hex). Returns '' for a
 *  blank/whitespace input so two unknown IPs never compare equal. */
export function normalizeIp(ip: string | undefined | null): string {
  return (ip ?? '').trim().toLowerCase()
}

/** True when two IPs are the same non-empty address. A blank on either side is
 *  never a match (we must not treat "unknown == unknown" as a leak). */
export function ipsEqual(a: string | undefined | null, b: string | undefined | null): boolean {
  const na = normalizeIp(a)
  return na !== '' && na === normalizeIp(b)
}

export interface EgressVerdict {
  /** True ⇒ traffic is on the real IP (no proxy, or a proxy that leaked). */
  direct: boolean
  /** True ⇒ the exit-vs-real comparison was actually performed (real IP known). */
  leakChecked: boolean
}

/**
 * Decide whether a cell's egress is direct (unmasked), given its verified exit IP
 * and the machine's real IP. `hasProxy` is the cell's configuration.
 *
 * - No proxy configured  → always direct, and trivially "checked" (the exit IP IS
 *   the real IP by definition).
 * - Proxy configured, real IP unknown → cannot prove leak-free: direct=false but
 *   leakChecked=false so the UI flags it as unverified rather than a clean pass.
 * - Proxy configured, real IP known → direct = (exit IP equals real IP) = leak.
 */
export function evaluateEgress(opts: {
  hasProxy: boolean
  exitIp: string
  realIp: string | null | undefined
}): EgressVerdict {
  const { hasProxy, exitIp, realIp } = opts
  if (!hasProxy) return { direct: true, leakChecked: true }
  // M-5: a proxied cell with no usable exit IP (the echo failed, or its `ip` field
  // was forged to a non-IP and dropped to '') can't be PROVEN masked — flag it
  // unverified rather than letting a blank exit IP read as a confident "no leak".
  if (normalizeIp(exitIp) === '') return { direct: false, leakChecked: false }
  if (normalizeIp(realIp) === '') return { direct: false, leakChecked: false }
  return { direct: ipsEqual(exitIp, realIp), leakChecked: true }
}
