// Heights that define the UI chrome areas.
// Both main process (setBounds) and renderer (CSS layout) import from here
// so they can never drift apart — satisfying §3 rule 3.

/** Height of the global React toolbar at the top of the window. */
export const CHROME_HEIGHT = 60

/** Height of the per-cell chrome strip (back/fwd/reload/URL bar) inside each slot. */
export const CELL_CHROME_HEIGHT = 32

/** Height of the config panel drawer when open. */
export const CONFIG_PANEL_HEIGHT = 260

/** Horizontal padding on left + right edges of the grid area (px). */
export const GRID_OUTER_PAD = 4

/** Extra vertical space between the drag handle and the first row of cells (px). */
export const GRID_TOP_PAD = 10

export const DEFAULT_IP_ECHO_URL = 'https://ipapi.co/json/'
