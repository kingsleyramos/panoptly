import * as React from 'react'

/**
 * Shared app-chrome helpers used across the toolbar / view bar and their
 * controls. Kept in one place so the window-drag regions and the window-control
 * IPC stay consistent wherever a control opts in/out of dragging the frame.
 */

/** Marks an element as part of the OS window-drag region (frameless window). */
export const drag = { WebkitAppRegion: 'drag' } as React.CSSProperties
/** Opts an interactive element OUT of the drag region so clicks/inputs work. */
export const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

/** True on macOS — switches the traffic-light controls / hides the Windows ones. */
export const isMac = typeof navigator !== 'undefined' && navigator.userAgent.includes('Macintosh')

/** Window-control IPC (minimize / maximize / close / full screen). */
export const w = (): typeof window.panoptly.window => window.panoptly.window
