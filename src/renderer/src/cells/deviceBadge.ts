import type { EmulationMode } from '../../../shared/types'

/**
 * Whether a cell's footer MOB/DSK badge should show.
 *
 * Only when the cell has an explicit device override AND that override differs
 * from the global emulation mode. A pin that matches the global mode renders
 * identically to every un-pinned sibling, so a badge there would just repeat the
 * mode the toolbar already states (and its "overrides the global default"
 * tooltip would be a lie). GRID-08.
 *
 * Note this is deliberately NOT the same as the inspector's "device is
 * overridden" flag, which means "this cell has an explicit value I can reset to
 * Inherit" — that one is true for any pin, matching-or-not, because you're
 * editing the override there, not flagging a visual difference.
 */
export function deviceBadgeVisible(
  overrideDevice: EmulationMode | undefined,
  globalMode: EmulationMode,
): boolean {
  return overrideDevice !== undefined && overrideDevice !== globalMode
}
