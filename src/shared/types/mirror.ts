// ── Mirror / Co-pilot mode ──────────────────────────────────────────────────

/** Mirror mode state, pushed to the renderer and to each cell agent. */
export interface MirrorStatePayload {
  enabled: boolean
  /** The cell whose interactions drive the others; null when no live leader. */
  leaderSlot: number | null
}
export interface MirrorSetModeArgs { enabled: boolean }
export interface MirrorSetLeaderArgs { slotIndex: number }

/**
 * Per-cell role pushed to that cell's injected agent. Main computes
 * `isLeader` so the agent never needs to know its own slot index.
 */
export interface MirrorAgentState {
  enabled: boolean
  isLeader: boolean
}

/** A nav action performed in mirror mode, broadcast to every live cell. */
export interface MirrorNavArgs {
  action: 'back' | 'forward' | 'reload' | 'load-url'
  url?: string
}

/**
 * One cursor sample from the leader cell's agent. Coordinates are
 * normalized (0..1) to the leader's own viewport so each follower can map them
 * onto its own size; `visible` false means the pointer left the page.
 */
export interface MirrorCursorSample {
  x: number
  y: number
  visible: boolean
}

/**
 * One scroll sample from the leader. Sent as a fraction (0..1) of each
 * axis's scrollable range, so followers with different content height / viewport
 * land at the same *relative* position rather than the same pixel offset.
 */
export interface MirrorScrollSample {
  x: number
  y: number
}

export type MirrorMouseButton = 'left' | 'right' | 'middle'

/**
 * A click on the leader, captured by element so each follower can
 * re-resolve it in its own layout: a CSS-path `locator` + where inside that
 * element's box the click landed (`relX`/`relY`, 0..1) + button & clickCount.
 */
export interface MirrorClickSample {
  locator: string
  relX: number
  relY: number
  button: MirrorMouseButton
  clickCount: number
}

/**
 * A follower's resolved click, sent to main to deliver as a *trusted* input
 * event (`sendInputEvent`) at the follower's own pixel point.
 */
export interface MirrorClickDeliver {
  x: number
  y: number
  button: MirrorMouseButton
  clickCount: number
}

/** sendInputEvent modifier names we forward (subset). */
export type MirrorKeyModifier = 'shift' | 'control' | 'alt' | 'meta'

/**
 * A keystroke on the leader into an editable element. The follower
 * focuses the same element (by locator) and replays the key as trusted input.
 * IME / composition is out of scope for v1.
 */
export interface MirrorKeySample {
  locator: string
  key: string
  code: string
  modifiers: MirrorKeyModifier[]
}

/** A follower's keystroke to deliver via main's trusted `sendInputEvent`. */
export interface MirrorKeyDeliver {
  key: string
  code: string
  modifiers: MirrorKeyModifier[]
}
