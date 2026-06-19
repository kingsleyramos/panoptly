// Pure math for Mirror / Co-pilot mode (Phase M). Kept free of Electron, DOM,
// and React so it is unit-testable and shared by the leader (capture), main
// (the relay bus), and every follower (the gliding ghost cursor).
//
// The smoothness contract: the leader streams a sparse, possibly jittery series
// of cursor samples (rAF-coalesced); each follower advances its own cursor
// toward the newest target a little every frame, so it *glides* instead of
// teleporting. The step is frame-rate-independent exponential smoothing, so the
// glide feels identical at 60fps and 144fps and degrades gracefully if frames
// are dropped.

/** Linear interpolate from a to b by t (t is clamped to [0,1]). */
export function lerp(a: number, b: number, t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t
  return a + (b - a) * c
}

/**
 * Per-frame smoothing factor for a given frame delta and time constant.
 * `tauMs` is the e-folding time: larger = slower, heavier glide. Derived from
 * dt so the visual speed is independent of the actual frame rate:
 *   alpha = 1 - e^(-dt/tau)
 */
export function smoothingAlpha(dtMs: number, tauMs: number): number {
  if (tauMs <= 0) return 1 // no smoothing requested → snap
  if (dtMs <= 0) return 0
  const a = 1 - Math.exp(-dtMs / tauMs)
  return a < 0 ? 0 : a > 1 ? 1 : a
}

/** Advance one scalar toward target by the given alpha (0=hold, 1=snap). */
export function stepValue(current: number, target: number, alpha: number): number {
  return current + (target - current) * alpha
}

export interface Point {
  x: number
  y: number
}

/** Euclidean distance between two points. */
export function distance(a: Point, b: Point): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

/**
 * A single follower's gliding cursor. Holds its own animated position and eases
 * toward whatever target the leader most recently sent. Frame-rate-independent;
 * snaps the last sub-pixel gap so it actually arrives (exponential easing only
 * approaches asymptotically).
 *
 * Coordinates are normalized (0..1) relative to the follower's own surface, so
 * the same stream maps correctly onto cells of different size / zoom / viewport.
 */
export class CursorSmoother {
  private cur: Point
  private target: Point
  private tauMs: number
  /** Below this distance (in normalized units) we snap to kill the asymptote. */
  private snapEpsilon: number
  private visible = false

  constructor(opts: { tauMs?: number; snapEpsilon?: number; start?: Point } = {}) {
    this.tauMs = opts.tauMs ?? 90
    this.snapEpsilon = opts.snapEpsilon ?? 0.0008
    this.cur = opts.start ?? { x: 0.5, y: 0.5 }
    this.target = { ...this.cur }
  }

  /** Ease toward this point over subsequent frames. */
  setTarget(p: Point): void {
    this.target = { x: p.x, y: p.y }
    this.visible = true
  }

  /** Jump immediately (e.g. on click, so the press lands exactly on target). */
  snap(p: Point): void {
    this.cur = { x: p.x, y: p.y }
    this.target = { x: p.x, y: p.y }
    this.visible = true
  }

  /** Hide the ghost cursor (leader left the surface). */
  hide(): void {
    this.visible = false
  }

  isVisible(): boolean {
    return this.visible
  }

  /**
   * True when the cursor has reached its target (no motion left to animate).
   * Lets a follower suspend its rAF loop while idle — the key perf lever at
   * 20–30 cells, where N always-on animation loops would otherwise add up.
   */
  isSettled(): boolean {
    return this.cur.x === this.target.x && this.cur.y === this.target.y
  }

  /** Advance one frame; returns the smoothed position to render. */
  tick(dtMs: number): Point {
    const alpha = smoothingAlpha(dtMs, this.tauMs)
    let { x, y } = this.cur
    x = stepValue(x, this.target.x, alpha)
    y = stepValue(y, this.target.y, alpha)
    // Snap the final sub-pixel gap so the cursor truly settles on target.
    if (distance({ x, y }, this.target) < this.snapEpsilon) {
      x = this.target.x
      y = this.target.y
    }
    this.cur = { x, y }
    return { ...this.cur }
  }

  /** Current rendered position (no advance). */
  position(): Point {
    return { ...this.cur }
  }
}

// ── Normalization helpers ───────────────────────────────────────────────────
// The leader reports cursor/scroll in normalized units; each follower denorm-
// alizes against its own surface size. Division-by-zero-safe.

export function normalize(px: number, size: number): number {
  return size > 0 ? px / size : 0
}

export function denormalize(n: number, size: number): number {
  return n * size
}

/** Clamp a normalized coordinate into the visible [0,1] surface. */
export function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n
}
