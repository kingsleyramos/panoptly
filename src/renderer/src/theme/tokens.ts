/**
 * Panoptly design tokens — TypeScript-side constants.
 *
 * The canonical source of truth for the palette is the design system's CSS
 * (`theme/tokens.css`, mirroring `docs/design/project/tokens/*`). The custom
 * component library reads colours via `var(--…)`. This module only re-exports
 * the few values JS needs as literals (status colours for any canvas/status
 * map, the accent, the font stacks) — kept in lockstep with the CSS tokens.
 *
 * Surface hexes are NOT duplicated here anymore: they live solely in the CSS so
 * there is a single source of truth for them.
 */

/** App theme mode (drives <html data-theme> + the design-token CSS vars). */
export type ThemeMode = 'dark' | 'light'

/**
 * Brand accent. Blue per the design (a single token); a future re-brand is one
 * change here + the `--color-accent` var in tokens.css.
 */
export const ACCENT = '#3b9bff'
export const ACCENT_RGB = '59, 155, 255'
/** Darker accent for solid fills with white text (AA-safe; the bright accent is not). */
export const ACCENT_STRONG = '#1f6feb'

/**
 * Semantic status palette — canonical design values, shared across both themes
 * (saturated enough to read on dark and light cell surfaces). `loading` doubles
 * as the "verifying / in-progress / caution" amber; `unverified` reuses the
 * accent for "live but not yet proxy-verified" (the blue left-edge bar state).
 */
export const statusColors = {
  live: '#33c46b',
  loading: '#f3a52a',
  idle: '#7b8694',
  dead: '#ff5a52',
  crashed: '#cf5ce8',
  unverified: ACCENT,
} as const

export type StatusKey = keyof typeof statusColors

/** Font stacks. IBM Plex Mono for data/labels/IPs; system stack for UI text. */
export const FONT_UI =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
export const FONT_MONO = "'IBM Plex Mono', 'Fira Code', ui-monospace, monospace"
