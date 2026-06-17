// Heights that define the UI chrome areas.
// Both main process (setBounds) and renderer (CSS layout) import from here
// so they can never drift apart — satisfying §3 rule 3.

/** Height of the global React toolbar at the top of the window. */
export const CHROME_HEIGHT = 60

/** Height of the per-cell chrome strip (back/fwd/reload/URL bar) inside each slot. */
export const CELL_CHROME_HEIGHT = 32

/** Height of the config panel drawer when open. */
export const CONFIG_PANEL_HEIGHT = 260

// §4: configurable IP-echo endpoint for proxy verification.
// The request is made through the cell's own session so it reflects the exit IP.
export const DEFAULT_IP_ECHO_URL = 'https://ipapi.co/json/'
