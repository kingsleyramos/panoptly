// Heights that define the UI chrome areas.
// Both main process (setBounds) and renderer (CSS layout) import from here
// so they can never drift apart.

/** Top toolbar (identity, launch, batch, emulation, mirror, theme, window). */
export const TOOLBAR_HEIGHT = 52;
/** View bar below the toolbar (view toggle, presets, label, status legend).
 *  36px: the design's 37px overlapped the chrome's bottom border by 1px. */
export const VIEWBAR_HEIGHT = 36;
/** Total height of the global React chrome at the top of the window. Imported by
 *  both the main process (native cell bounds) and the renderer (grid top), so
 *  the two can never drift. */
export const CHROME_HEIGHT = TOOLBAR_HEIGHT + VIEWBAR_HEIGHT;

/** Height of the per-cell chrome strip (status dot, name, actions) inside each
 *  slot. 28px per the design (CellCard header). */
export const CELL_CHROME_HEIGHT = 28;

/** Always-visible status bar on each cell's left edge (green/amber/red/blue). */
export const CELL_STATUS_BAR_WIDTH = 3;

/** Always-visible app-wide bottom status bar (governor · CPU · RAM). */
export const STATUS_BAR_HEIGHT = 28;

/** Per-cell footer strip (geo · exit IP · device) shown when chrome is visible.
 *  22px per the design (CellCard footer). */
export const CELL_FOOTER_HEIGHT = 22;

/** Default height of the top panel drawer (e.g. the Split-view table pane). */
export const CONFIG_PANEL_HEIGHT = 260;

/** Width of the left workspace rail when expanded (px). */
export const RAIL_WIDTH = 212;

/** Width of the right inspector panel when expanded (px). */
export const INSPECTOR_WIDTH = 304;

/** Width of a collapsed rail / inspector strip (px). Each side panel collapses
 *  to a 26px strip with an expand chevron, not to zero — so the strip stays as a
 *  persistent affordance + edge inset. */
export const SIDEBAR_COLLAPSED_WIDTH = 26;

/** Height of the bulk-action bar shown in grid select mode (px). It docks above
 *  the status bar and reserves a bottom inset so the native cells stay visible. */
export const BULK_BAR_HEIGHT = 50;

/** Height of the memory-governor detail panel that expands inline above the
 *  status row when "Gov · N/M awake" is clicked (the status bar grows).
 *  Reserved as a bottom inset so native cells move up, not under it. */
export const GOV_PANEL_HEIGHT = 22;

/** Default spacing between grid cells (px). */
export const DEFAULT_GRID_GAP = 4;

/** Thickness (px) of the Pages-mode pager strip (right rail / bottom strip).
 *  Reserved as a grid inset so the native cell views never sit under it. */
export const GRID_PAGER_THICKNESS = 34;

/** Thickness (px) of the Snap-scroll position indicator strip. */
export const GRID_SCROLLBAR_THICKNESS = 8;

/** Spacing (px) between the cells and the pager / snap-scroll indicator. */
export const GRID_SCROLL_GAP = 10;

/** Horizontal padding on left + right edges of the grid area (px). */
export const GRID_OUTER_PAD = 4;

/** Height of the resize handle between the top panel and the grid (px). */
export const GRID_DRAG_HANDLE_HEIGHT = 10;

/** Vertical padding above the first row of cells, after any resize handle (px). */
export const GRID_TOP_PAD = GRID_OUTER_PAD;

/** Height of the editable URL bar shown under the chrome ONLY on the expanded
 *  (soloed) cell, so an expanded cell is navigable. Reserved in the native view
 *  bounds (getSoloViewBounds) and rendered by the renderer's solo tile. */
export const SOLO_URL_BAR_HEIGHT = 34;

// IP-echo endpoint for proxy/direct verification. Returns
// {ip, city, region, country(2-letter), country_code, …}, normalized by
// parseEchoResponse. ipapi.co is behind Cloudflare and 403s browser-like
// User-Agents — the echo fetch must use the API-client UA (ECHO_CLIENT_UA in
// main/index.ts), never a browser UA, or the direct Exit IP comes back blank.
export const DEFAULT_IP_ECHO_URL = 'https://ipapi.co/json/';

// ── App settings defaults ──────────────────────────────────────────────────
// Single source of truth for launch/grid defaults, consumed by the settings
// store (main) and the renderer. Concurrency/delay were previously hardcoded
// in the renderer; they now flow from here through the settings store.

export const DEFAULT_LAUNCH_URL = 'https://example.com';
export const DEFAULT_GRID_ROWS = 2;
export const DEFAULT_GRID_COLS = 2;
export const DEFAULT_LAUNCH_CONCURRENCY = 5; // max parallel launches per wave
export const DEFAULT_LAUNCH_DELAY_MS = 300; // ms between waves (avoids proxy rate-limit)

// User-agent strings used when emulation is forced to mobile or desktop.
export const MOBILE_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
export const DESKTOP_UA =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

/**
 * Permissions denied to every cell session. Note: `geolocation` here is the
 * native Permissions API — it does NOT affect the JS navigator.geolocation spoof
 * (which is injected at document-start via buildGeoInjection), so both paths are
 * necessary and independent.
 */
export const DENIED_CELL_PERMISSIONS = new Set<string>([
    'media', // camera + microphone
    'geolocation',
    'notifications',
    'midi',
    'midiSysex',
    'pointerLock',
    'openExternal',
    'display-capture',
    'persistent-storage',
    'idle-detection',
    'serial',
    'hid',
    'usb',
    'clipboard-read',
    'window-management',
]);

export const DEFAULT_APP_SETTINGS: import('./types').AppSettings = {
  ipEchoUrl: DEFAULT_IP_ECHO_URL,
  defaultUrl: DEFAULT_LAUNCH_URL,
  defaultRows: DEFAULT_GRID_ROWS,
  defaultCols: DEFAULT_GRID_COLS,
  defaultSessionMode: 'persistent',
  cellDensity: 'cozy', // default look (== the pre-density metrics)
  launchConcurrency: DEFAULT_LAUNCH_CONCURRENCY,
  launchDelayMs: DEFAULT_LAUNCH_DELAY_MS,
  reloadConcurrency: 6, // reload in waves of 6 by default
  reloadDelayMs: 0, // 0 = reload all at once (no stagger) by default
  disableWebRtc: true,
  proxyFallbackDirect: false, // fail-closed by default; no direct fallback
  proxyEnforcementWarn: false, // off by default; loud red ⚠ DIRECT when on
  clearCookiesOnLaunch: false,
  blockImages: false,
  restoreOnStartup: true, // recover the last grid after an accidental close
  crashAutoRecover: true, // auto-reload a crashed cell by default
  crashMaxRetries: 2, // up to 2 auto-reloads before leaving it crashed
  crashRetryDelayMs: 3000, // 3s, then 6s, then give up (backoff)
  memGovernorEnabled: false, // opt-in
  memMaxAwakeCells: 12, // cap awake cells when the governor is on
  memRamWarnMb: 0, // 0 = no RAM warning
  memRamBudgetMb: 0, // Phase 2 — 0 = no RAM-budget auto-park
  memSystemPct: 0, // Phase 2 — 0 = no system-memory auto-park
  onboardingSeen: false,
  newCellLabelMode: 'number' as const,
  activeCellNameMode: 'hostname' as const,
  notificationLimit: 10, // rail keeps the last 10 notifications by default
};
