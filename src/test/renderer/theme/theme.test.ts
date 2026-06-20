import { describe, it, expect } from 'vitest'
import { panoptlyDarkTheme } from '../../../renderer/src/theme/theme'

// ── WCAG contrast helpers ───────────────────────────────────────────────────
function channel(c: number): number {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
function luminance(hex: string): number {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}
function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

// #8 — dark danger TEXT must clear WCAG AA (4.5:1) on the real row surfaces it
// renders on (the alternating-row neutral backgrounds), not just token-vs-bg1.
describe('dark theme danger text contrast (#8)', () => {
  const danger = panoptlyDarkTheme.colorStatusDangerForeground1

  it('passes AA on the base + alternating dark row surfaces', () => {
    for (const bg of [
      panoptlyDarkTheme.colorNeutralBackground1,
      panoptlyDarkTheme.colorNeutralBackground2,
      '#292929', // the surface the manual UI passes measured (4.16:1 before the fix)
    ]) {
      expect(contrast(danger, bg)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('no longer uses the failing default (#dc626d)', () => {
    expect(danger.toLowerCase()).not.toBe('#dc626d')
  })
})
