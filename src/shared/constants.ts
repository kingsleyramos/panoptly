// Heights that define the UI chrome areas.
// Both main process (setBounds) and renderer (CSS layout) import from here
// so they can never drift apart — satisfying §3 rule 3.

/** Height of the global React toolbar at the top of the window. */
export const CHROME_HEIGHT = 80;
export const TOOLBAR_ROW_HEIGHT = 40;

/** Height of the per-cell chrome strip (back/fwd/reload/URL bar) inside each slot. */
export const CELL_CHROME_HEIGHT = 34;

/** Height of the config panel drawer when open. */
export const CONFIG_PANEL_HEIGHT = 260;

/** Default spacing between grid cells (px). */
export const DEFAULT_GRID_GAP = 4;

/** Horizontal padding on left + right edges of the grid area (px). */
export const GRID_OUTER_PAD = 4;

/** Height of the resize handle between the config panel and the grid (px). */
export const GRID_DRAG_HANDLE_HEIGHT = 10;

/** Vertical padding above the first row of cells, after any resize handle (px). */
export const GRID_TOP_PAD = GRID_OUTER_PAD;

export const DEFAULT_IP_ECHO_URL = 'https://ipapi.co/json/';
