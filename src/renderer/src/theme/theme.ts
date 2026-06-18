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
export const panoptlyDarkTheme: Theme = createDarkTheme(panoptlyBrand)

export type ThemeMode = 'dark' | 'light'
