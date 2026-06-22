import {
  type BrandVariants,
  type Theme,
  createDarkTheme,
  createLightTheme,
} from '@fluentui/react-components'

/**
 * Panoptly brand ramp — Fluent communication blue.
 *
 * Blue reads as the precise, technical, "Microsoft-native" identity that suits
 * an operator console. Amber is intentionally NOT the brand here; it lives in
 * the semantic status palette as the "verifying / caution / in-progress" color.
 *
 * 16-step BrandVariants (slots 10–160) feed createDark/LightTheme, which derive
 * every brand token (fills, hovers, links, selection, focus) from this ramp.
 */
export const panoptlyBrand: BrandVariants = {
  10: '#020305',
  20: '#111723',
  30: '#16263D',
  40: '#193253',
  50: '#1B3F6A',
  60: '#1B4C82',
  70: '#18599B',
  80: '#0F6CBD',
  90: '#2886DE',
  100: '#479EF5',
  110: '#62ABF5',
  120: '#77B7F7',
  130: '#96C6FA',
  140: '#B4D6FA',
  150: '#CFE4FA',
  160: '#EBF3FC',
}

export const panoptlyLightTheme: Theme = createLightTheme(panoptlyBrand)

/**
 * #8 — Fluent's default dark danger foreground (#dc626d) measures only 4.16:1 on
 * the alternating table-row surface (colorNeutralBackground1 = #292929), failing
 * WCAG AA for normal text. It's the colour of red table statuses + invalid-proxy
 * text. Lighten it to ≈5.2:1 so danger text passes on every dark row surface.
 * (Success/warning already pass; the filled danger badge uses its own on-brand
 * foreground, so this only affects danger text + icons.)
 */
export const panoptlyDarkTheme: Theme = {
  ...createDarkTheme(panoptlyBrand),
  colorStatusDangerForeground1: '#E57E85',
  // P13 — Fluent's dark success foreground (#54b054) is 5.34:1 on the resting row
  // (#292929) but dips to 4.31:1 on the lighter hover row (#383838), failing AA for
  // the "Verified" text. #5EBA5E clears 4.5:1 on the hover surface (~4.83:1) and
  // stays comfortably above on resting rows + the cell-chrome verified badge.
  colorStatusSuccessForeground1: '#5EBA5E',
}

export type ThemeMode = 'dark' | 'light'
