// Element locators for Mirror mode click/type mirroring (Phase M, M17.4+).
//
// A multi-proxy grid shows *different content per cell by design*, so we can't
// replay a click at the leader's pixel. Instead we capture *which element* the
// leader hit as a stable CSS path, and each follower re-resolves that path in
// its own DOM and clicks the corresponding spot — so layout/zoom/viewport
// differences map correctly. These helpers are DOM-based but environment-pure
// (jsdom-testable); the agent owns the actual capture/replay wiring.

/** Escape an id/class for use in a selector (CSS.escape with a safe fallback). */
function esc(s: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(s)
  return s.replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`)
}

/**
 * Build a reasonably-stable CSS selector path for an element. Prefers a unique
 * `#id` (shortest + most robust); otherwise walks up to the nearest id-bearing
 * ancestor (or the root), disambiguating siblings with `:nth-of-type`.
 */
export function cssPath(el: Element | null): string {
  if (!el || el.nodeType !== 1) return ''
  if (el.id) return `#${esc(el.id)}`

  const parts: string[] = []
  let node: Element | null = el
  const root = el.ownerDocument?.documentElement ?? null

  while (node && node.nodeType === 1 && node !== root) {
    if (node.id) {
      parts.unshift(`#${esc(node.id)}`)
      return parts.join(' > ')
    }
    let seg = node.tagName.toLowerCase()
    const parent: Element | null = node.parentElement
    if (parent) {
      const sameTag = Array.from(parent.children).filter(
        (c) => c.tagName === node!.tagName,
      )
      if (sameTag.length > 1) {
        seg += `:nth-of-type(${sameTag.indexOf(node) + 1})`
      }
    }
    parts.unshift(seg)
    node = parent
  }
  return parts.join(' > ')
}

export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/** Where inside an element a point sits, as fractions (0..1) of its box. */
export function relativePoint(
  rect: Rect,
  clientX: number,
  clientY: number,
): { relX: number; relY: number } {
  return {
    relX: rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5,
    relY: rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5,
  }
}

/** Resolve a fractional point back to viewport pixels against a follower's box. */
export function absolutePoint(
  rect: Rect,
  relX: number,
  relY: number,
): { x: number; y: number } {
  return {
    x: rect.left + relX * rect.width,
    y: rect.top + relY * rect.height,
  }
}
