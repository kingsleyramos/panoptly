/**
 * Panoptly design tokens — the custom, cross-platform design language that
 * replaces Fluent UI's Windows-native vocabulary.
 *
 * These values are the single source of truth for the palette. They are emitted
 * as CSS custom properties in `tokens.css` (consumed by the custom component
 * library via `var(--…)`) and also imported here in TypeScript so the temporary
 * Fluent token *bridge* (`theme.ts`) and any JS that needs raw colour values
 * (status maps, canvas painting) can read the same numbers.
 *
 * Extracted 1:1 from the `Panoptly Workspace` prototype. Surface names match the
 * prototype's own tokens (chrome / rail / panel / canvas / cell / cellhead / …)
 * so the design is easy to cross-reference during the migration.
 */

/** App theme mode (drives <html data-theme> + the design-token CSS vars). */
export type ThemeMode = 'dark' | 'light'

export interface SurfacePalette {
  /** App backdrop behind everything. */
  page: string
  /** Top toolbar. */
  chrome: string
  /** Toolbar raised elements (inputs, the view bar). */
  chrome2: string
  /** Left workspace rail. */
  rail: string
  /** Inspector + dialog surfaces. */
  panel: string
  /** Grid backdrop the cells sit on. */
  canvas: string
  /** Cell body. */
  cell: string
  /** Cell 32px chrome strip. */
  cellhead: string
  /** Strong dividers / focused borders. */
  border: string
  /** Soft dividers between rows/sections. */
  borders: string
  /** Primary text. */
  text: string
  /** Secondary / label text. */
  dim: string
  /** Tertiary / placeholder text. */
  faint: string
  /** Resting button fill. */
  btn: string
  /** Hovered button fill. */
  btnh: string
  /** Popover / modal drop shadow. */
  shadow: string
}

/** Dark theme (default). */
export const darkPalette: SurfacePalette = {
  page: '#0d0f13',
  chrome: '#1b1e24',
  chrome2: '#202329',
  rail: '#181b20',
  panel: '#181b20',
  canvas: '#0f1217',
  cell: '#1d2128',
  cellhead: '#23272f',
  border: '#2a2f37',
  borders: '#262b33',
  text: '#e7ebf2',
  dim: '#9aa3b1',
  faint: '#646d7a',
  btn: '#2a2f38',
  btnh: '#343b46',
  shadow: '0 30px 90px rgba(0, 0, 0, 0.55)',
}

/** Light theme. */
export const lightPalette: SurfacePalette = {
  page: '#fafbfc',
  chrome: '#f6f7f9',
  chrome2: '#eeeef2',
  rail: '#f0f1f5',
  panel: '#f8f9fc',
  canvas: '#dcdfe8',
  cell: '#ffffff',
  cellhead: '#f3f4f7',
  border: '#c8ccd4',
  borders: '#dde0e8',
  text: '#191d25',
  dim: '#4d5768',
  faint: '#8c95a4',
  btn: '#ffffff',
  btnh: '#e9ebf0',
  shadow: '0 24px 64px rgba(0, 0, 0, 0.18)',
}

/**
 * Brand accent. Blue per the prototype default; a single token by design, so a
 * future re-brand (e.g. gold) is one change here + the CSS var in tokens.css.
 */
export const ACCENT = '#3b9bff'
export const ACCENT_RGB = '59, 155, 255'
/** Darker accent for solid fills with white text (AA-safe; the bright accent is not). */
export const ACCENT_STRONG = '#1f6feb'

/**
 * Semantic status palette — kept theme-stable (saturated enough to read on both
 * the dark and light cell surfaces). `loading` doubles as the "verifying /
 * in-progress / caution" amber. `unverified` reuses the accent for "live but not
 * yet proxy-verified" (the blue left-edge bar state).
 */
export const statusColors = {
  live: '#3fb950',
  loading: '#f3a52a',
  idle: '#9aa3b1',
  dead: '#f85149',
  crashed: '#a371f7',
  unverified: ACCENT,
} as const

export type StatusKey = keyof typeof statusColors

/** Font stacks. IBM Plex Mono for data/labels/IPs; system stack for UI text. */
export const FONT_UI =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
export const FONT_MONO = "'IBM Plex Mono', ui-monospace, 'Cascadia Code', monospace"
