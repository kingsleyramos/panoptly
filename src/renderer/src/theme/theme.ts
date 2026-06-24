import {
  type BrandVariants,
  type Theme,
  createDarkTheme,
  createLightTheme,
} from '@fluentui/react-components'
import {
  type SurfacePalette,
  darkPalette,
  lightPalette,
  FONT_UI,
  FONT_MONO,
} from './tokens'

/**
 * Token *bridge* (incremental migration).
 *
 * Until each surface is rebuilt on the custom component library, the remaining
 * Fluent components are recoloured by overriding Fluent's core neutral
 * surface / text / stroke tokens (and the font families) with the new design
 * palette. This makes the whole app adopt the new look immediately — even the
 * not-yet-migrated screens — so the app stays coherent and shippable through
 * the branch chain. The bridge is deleted in the final de-Fluent stage.
 *
 * Only the high-impact tokens are mapped; Fluent derives the rest. The brand
 * (blue) is left to Fluent's ramp since it already matches the accent closely.
 */
function bridgeTokens(p: SurfacePalette): Partial<Theme> {
  return {
    fontFamilyBase: FONT_UI,
    fontFamilyMonospace: FONT_MONO,

    // Neutral backgrounds — bg1 is the most common surface (toolbar, panels,
    // table, dialogs); cell is the closest single match.
    colorNeutralBackground1: p.cell,
    colorNeutralBackground1Hover: p.btnh,
    colorNeutralBackground1Pressed: p.btn,
    colorNeutralBackground1Selected: p.cellhead,
    colorNeutralBackground2: p.cellhead,
    colorNeutralBackground3: p.panel,
    colorNeutralBackground4: p.page,
    colorNeutralBackground5: p.page,
    colorNeutralBackground6: p.page,
    colorSubtleBackgroundHover: p.btnh,
    colorSubtleBackgroundPressed: p.btn,

    // Text ramp.
    colorNeutralForeground1: p.text,
    colorNeutralForeground2: p.dim,
    colorNeutralForeground3: p.dim,
    colorNeutralForeground4: p.faint,

    // Strokes.
    colorNeutralStroke1: p.border,
    colorNeutralStroke2: p.borders,
    colorNeutralStroke3: p.borders,
  }
}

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

export const panoptlyLightTheme: Theme = {
  ...createLightTheme(panoptlyBrand),
  ...bridgeTokens(lightPalette),
}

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
  // (The bridge darkens row surfaces to #1d2128, which only raises this contrast.)
  colorStatusSuccessForeground1: '#5EBA5E',
  ...bridgeTokens(darkPalette),
}

export type ThemeMode = 'dark' | 'light'
