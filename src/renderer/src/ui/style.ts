import type { CSSProperties } from 'react'

/**
 * Merge CSS custom properties into a React style object. React's CSSProperties
 * type doesn't allow arbitrary `--var` keys, so this builds the merged object
 * and casts once, keeping component call sites clean and type-safe.
 */
export function withVars(
  style: CSSProperties | undefined,
  vars: Record<string, string | number | undefined>,
): CSSProperties {
  const out: Record<string, string | number> = {}
  for (const [k, v] of Object.entries(vars)) if (v !== undefined) out[k] = v
  return { ...style, ...out } as CSSProperties
}
