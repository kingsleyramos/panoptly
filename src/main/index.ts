import {
    app,
    BrowserWindow,
    ipcMain,
    WebContentsView,
    session as electronSession,
    net,
    dialog,
    Menu,
    screen,
    shell,
} from 'electron';
import type {WebContents, Session} from 'electron';
import {join} from 'path';
import {totalmem, freemem, networkInterfaces} from 'os';
import {mkdir, writeFile, readFile} from 'fs/promises';
import {writeFileSync, readFileSync, existsSync} from 'fs';
import {IPC} from '../shared/ipc';
import {parseProxyLine} from '../shared/proxyParser';
import {computeGridLayout, defaultWeights, scrollGutter, type LayoutMode, type GridDir} from '../shared/layout';
import {densityMetrics} from '../shared/density';
import {computeViewportEmulation, clampViewportWidth} from '../shared/emulation';
import {findLocation, locationForCountry, buildGeoInjection, buildLanguageInjection} from '../shared/locations';
import {buildClientHintsInjection, alignClientHintHeaders} from '../shared/uaHints';
import {buildRendererCSP} from '../shared/csp';
import {redactProxy, proxyNeedsCred} from '../shared/proxyCreds';
import {parseEchoResponse} from '../shared/echoParse';
import {ECHO_HEADERS} from '../shared/echoFetch';
import {evaluateEgress} from '../shared/leakCheck';
import {sanitizeWebUrl, isSafeWebUrl} from '../shared/urlSafety';
import {resolveProxyCreds, setProxyCred, isCredStoreAvailable, flushCreds, wasCredsReset} from './credStore';
import {applyExportPreset, applyWorkspaceSelection, tier1Settings, restorableSettings, WORKSPACE_EXT, type ExportPreset, type WorkspaceExportSelection} from '../shared/workspaceExport';
import {FILE_MENU, COPY_IPS_TOKEN} from '../shared/menuCommands';
import {listWorkspaces, saveWorkspace, removeWorkspace} from './workspaceStore';
import type {Workspace} from '../shared/workspaces';
import {listPools, savePool, renamePoolById, removePool} from './proxyPoolStore';
import type {ProxyPool} from '../shared/proxyPools';
import {
    CHROME_HEIGHT,
    STATUS_BAR_HEIGHT,
    DEFAULT_IP_ECHO_URL,
    DEFAULT_GRID_GAP,
    GRID_DRAG_HANDLE_HEIGHT,
    GRID_OUTER_PAD,
    GRID_TOP_PAD,
    GRID_PAGER_THICKNESS,
    GRID_SCROLLBAR_THICKNESS,
    GRID_SCROLL_GAP,
} from '../shared/constants';
import {loadSettings, getSettings, setSettings, wasSettingsReset, flushSettings} from './settingsStore';
import {log} from './log';
import {loadWindowState, setWindowState, flushWindowState} from './windowStateStore';
import type {WindowBounds} from './windowStateStore';
import type {
    CellLaunchArgs,
    CellLaunchResult,
    CellStatusUpdatePayload,
    CellNavStatePayload,
    CellProxyVerifiedPayload,
    ProxyConfig,
    CellNavArgs,
    CellReloadArgs,
    CellLoadUrlArgs,
    CellCloseArgs,
    GridSetSizeArgs,
    GridSetWeightsArgs,
    GridSetSizingArgs,
    GridSetPageArgs,
    GridSetScrollArgs,
    GridStatePayload,
    CellInfo,
    PanelHeightArgs,
    SideInsetsArgs,
    SetBodyVisibleArgs,
    SetIpEchoUrlArgs,
    AppSettingsPatch,
    VerifyCellArgs,
    ParkedCellInfo,
    ParkReason,
    ParkedTrayPayload,
    ParkedRemountArgs,
    ParkedDestroyArgs,
    SessionFile,
    WorkspaceUiState,
    WorkspaceRestoreArgs,
    CellState,
    StatsPayload,
    MemWarningPayload,
    CellStat,
    CellStatsPayload,
    EmulationMode,
    SetEmulationModeArgs,
    EmulationModeStatePayload,
    SetViewportWidthArgs,
    ViewportStatePayload,
    SetLocationArgs,
    CellSetLocationArgs,
    LocationStatePayload,
    ProxyTestResult,
    ProxiesTestArgs,
    CellOverridePatch,
    WorkspaceExportArgs,
    WorkspaceExportSelectionArgs,
    WorkspaceSaveArgs,
    WorkspaceDeleteArgs,
    PoolSaveArgs,
    PoolRenameArgs,
    PoolDeleteArgs,
    ProxyCredNeed,
    ProxySetCredArgs,
    MirrorStatePayload,
    MirrorAgentState,
    MirrorSetModeArgs,
    MirrorSetLeaderArgs,
    MirrorNavArgs,
    MirrorCursorSample,
    MirrorScrollSample,
    MirrorClickSample,
    MirrorClickDeliver,
    MirrorKeySample,
    MirrorKeyDeliver,
    ReloadAllArgs,
    ReloadMode,
    ExportResultsArgs,
    CellSetMutedArgs,
    CellSetLabelArgs,
    CellCreatePlaceholderArgs,
    CellPlaceholderSetArgs,
    CellsLaunchBatchArgs,
    BatchLaunchItem,
    StartupNotices,
} from '../shared/types';

// User-agent strings used when emulation is forced.
const MOBILE_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const DESKTOP_UA =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const DEFAULT_COLS = 2;
const DEFAULT_ROWS = 2;

// Build the Chromium proxyRules string, honouring an optional scheme.
// Plain HTTP keeps the bare `host:port` form; socks5/socks4/https get a prefix
// (socks5 resolves DNS remotely, which avoids a local DNS leak).
function proxyRulesFor(p: ProxyConfig, allowDirectFallback = false): string {
    const scheme = p.scheme ?? 'http';
    const base =
        scheme === 'http'
            ? `${p.host}:${p.port}`
            : `${scheme}://${p.host}:${p.port}`;
    // Opt-in only: a trailing `,direct` makes Chromium fall back to a DIRECT
    // connection when the proxy fails. OFF by default keeps the cell fail-closed.
    return allowDirectFallback ? `${base},direct` : base;
}

// Fail-closed proxy config for a cell whose proxy was SPECIFIED but won't parse.
// Route every request through a guaranteed-dead proxy (a closed loopback port).
// proxyBypassRules `<-loopback>` is Chromium syntax for "remove loopback from the
// default bypass list" — without it, localhost requests bypass the dead proxy and
// reach the network directly. With it, EVERY request fails rather than silently
// falling back to DIRECT and egressing on the real IP. The cell loads nothing and
// never verifies. (An empty proxy line is the separate, deliberate "direct" case
// and is left untouched — it gets a passive warning.)
const FAILCLOSED_PROXY = {
    proxyRules: 'http://127.0.0.1:1',
    proxyBypassRules: '<-loopback>',
};

// ── State ─────────────────────────────────────────────────────────────────

let gridCols = DEFAULT_COLS;
let gridRows = DEFAULT_ROWS;
let columnWeights = defaultWeights(DEFAULT_COLS);
let rowWeights = defaultWeights(DEFAULT_ROWS);
const gap = DEFAULT_GRID_GAP;
// Grid sizing mode (the ▦ Fit ▾ menu). C×R (gridCols×gridRows) is the per-screen
// WINDOW; the cell count N is independent. 'fit' shows all N on one screen
// (rows auto-grow); 'pages' flips whole C×R screens; 'scroll' snap-scrolls. The
// page + scroll offset are renderer-owned and synced here so the native views
// track the DOM. A native WebContentsView can't be clipped — only positioned or
// hidden — so off-page / scrolled-off cells have their view hidden.
let gridSizingMode: LayoutMode = 'fit';
let gridDir: GridDir = 'vertical';
let gridPage = 0;
let gridScrollLeft = 0;
let gridScrollTop = 0;
let panelHeight = 0;
let sideInsetLeft = 0; // px reserved on the left for the workspace rail
let sideInsetRight = 0; // px reserved on the right for the inspector
let sideInsetBottom = 0; // px reserved at the bottom for the select-mode bulk-action bar
let cellChromeVisible = true; // when false, WebContentsViews fill the full cell height
// Latest view/table UI state pushed by the renderer (debounced), folded into any
// workspace save so the file reproduces the layout on another machine.
let latestUiState: WorkspaceUiState = {};
let emulationMode: EmulationMode = 'off'; // off | mobile | desktop
let viewportWidth = 0; // 0 = auto (no viewport emulation); >0 = render at this width, scaled to fit
// The ALL-CELLS location override (the global picker). null = AUTO: each cell
// auto-spoofs an identity matching its OWN proxy's exit country (M-13). A location
// id forces every cell (without a per-cell override) to that city.
let locationId: string | null = null;
// Per-cell overrides on top of the global emulation defaults, keyed by slot.
// viewportWidth: undefined = inherit global, 0 = force auto, >0 = fixed width.
// device: undefined = inherit global emulationMode, else forces this cell's class.
const cellOverrides = new Map<number, {viewportWidth?: number; zoomFactor?: number; device?: EmulationMode}>();
// M-13: a per-cell location override (a built-in location id) — for locale testing.
// Present → this cell uses that city; absent → it inherits the global override, else
// AUTO from its proxy country. Reset = delete the entry.
const cellLocationOverride = new Map<number, string>();
// The proxy exit country (2-letter) last seen for a slot, used to AUTO-derive that
// cell's location. Set from verifyProxy; absent ⇒ unknown ⇒ no auto spoof.
const verifiedCountryBySlot = new Map<number, string>();

/** The effective location for a cell (M-13): per-cell override > global override >
 *  AUTO from the cell's verified proxy country > none. */
function effectiveLocation(slotIndex: number): ReturnType<typeof findLocation> {
    const override = cellLocationOverride.get(slotIndex);
    if (override) return findLocation(override);
    if (locationId) return findLocation(locationId);
    return locationForCountry(verifiedCountryBySlot.get(slotIndex));
}

/** The effective device class for a cell: its per-cell override, or the global. */
function effectiveDevice(slotIndex: number): EmulationMode {
    return cellOverrides.get(slotIndex)?.device ?? emulationMode;
}
let soloedSlot: number | null = null; // slot expanded to fill the whole grid area
// Mirror / Co-pilot mode. Transient (never persisted across restart).
let mirrorMode = false;
let mirrorLeaderSlot: number | null = null; // the cell whose input drives the rest

interface ActiveCell {
    view: WebContentsView;
    partition: string;
    persistent: boolean;
    slotIndex: number;
    status: CellStatusUpdatePayload['status'];
    proxy?: ProxyConfig;
    muted: boolean; // current audio mute state — persisted per cell
    // Last main-frame navigation failure (did-fail-load), cleared on the next
    // successful load. Surfaced per-cell so the user sees *why* a page didn't load.
    loadError?: {code: number; description: string};
    // HTTP status of the latest top-level navigation's FINAL response, used to
    // flag a page that "loaded" but is actually an error (e.g. a proxy 502/504
    // error page or a server 4xx/5xx). Reset on each new navigation.
    mainFrameStatus?: number;
    // A net-level navigation failure (did-fail-load: DNS/refused/proxy/cert, no HTTP
    // status) just fired. Chromium then commits its own error document, which fires
    // did-finish-load too — without this flag that event would reset the cell to
    // 'live' and wipe the error. Cleared when a fresh navigation starts.
    navFailed?: boolean;
}

interface ParkedCell {
    partition: string;
    persistent: boolean;
    originalSlotIndex: number;
    lastUrl?: string;
    proxy?: ProxyConfig;
    /** Why this cell was parked (manual vs which governor trigger). */
    reason: ParkReason;
    /** The specific governor condition that triggered an auto-park (cap value /
     *  breached RAM-system threshold). Absent for a manual park. */
    detail?: string;
    /** Restored audio-mute state, applied when the cell (re)mounts. */
    muted?: boolean;
}

let mainWindow: BrowserWindow | null = null;

// Single choke point for every renderer push. A queued event (a cell wc event, a
// stats interval, or an IPC reply) can fire after the window/renderer is torn
// down at quit; `mainWindow?.…` guards null but not *destroyed*, so the raw send
// throws an uncaught "Object has been destroyed". Route all sends here so none can
// throw during teardown. (Mirrors the same destroyed-window guards in
// getSlotRects/pushNavState/dom-ready, which the status-push sends had missed.)
function safeSend(channel: string, ...args: unknown[]): void {
    // This must NEVER throw — it runs from queued events during teardown. Check the
    // window is alive BEFORE touching `.webContents` (the getter itself throws
    // "Object has been destroyed" on a destroyed window), and wrap the whole thing
    // so a window/renderer torn down between the check and the send can't escape.
    try {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        const wc = mainWindow.webContents;
        if (!wc.isDestroyed()) wc.send(channel, ...args);
    } catch {
        /* window/renderer gone mid-send — drop it */
    }
}

const activeCells = new Map<number, ActiveCell>();
// Per-slot generation token (concurrency root-cause #1). EVERY operation that
// claims, replaces, or releases a slot bumps it; an async launch/remount captures
// the token at entry and bails after its awaits if the slot was re-claimed or
// released in the meantime — so a close / park / relaunch that races an in-flight
// launch can't be silently overwritten by the stale launch resuming on a doomed
// cell (CONC-1/CONC-2/M-10), and a relaunched slot can't be painted with the old
// proxy's verify result (CONC-4). See claimSlot / slotSuperseded.
const slotGeneration = new Map<number, number>();
/** Slots whose native body is hidden so a designed DOM error state covers it. */
const errorHiddenSlots = new Set<number>();
const parkedCells = new Map<string, ParkedCell>();
/** Configured-but-not-launched cells (no WebContentsView). A no-URL import row
 *  lands here; assigning a URL launches it (then it leaves this map). Kept in a
 *  SEPARATE map from activeCells so every live-cell path (governor, mirror, mute,
 *  solo, persistence) never sees a view-less cell. */
interface PlaceholderCell {
    slotIndex: number;
    proxyRaw?: string;
    proxy?: ProxyConfig;
    label?: string;
    url?: string;
}
const placeholderCells = new Map<number, PlaceholderCell>();
const sessionCredentials = new Map<
    string,
    {username: string; password: string}
>();

// Proxy auth keyed by `host:port`. Unlike sessionCredentials (keyed by session
// partition), this lets the `login` handler answer an auth challenge from
// `session.fetch` too — those challenges arrive with a null `webContents`, so we
// can't recover the session, but `authInfo` always gives us the proxy host:port.
const proxyAuth = new Map<string, {username: string; password: string}>();

/** Register a cell/test proxy's credentials for both lookup paths. */
function rememberProxyCreds(partition: string, proxy?: ProxyConfig): void {
    if (!proxy?.username || !proxy?.password) return;
    const creds = {username: proxy.username, password: proxy.password};
    sessionCredentials.set(partition, creds);
    proxyAuth.set(`${proxy.host}:${proxy.port}`, creds);
}

// ── Sessions directory ────────────────────────────────────────────────────

function sessionsDir(): string {
    return join(app.getPath('userData'), 'sessions');
}

// The auto-saved snapshot of the last arrangement, restored on next launch when
// the "Restore last session on startup" setting is on.
function lastSessionPath(): string {
    return join(app.getPath('userData'), 'last-session.json');
}

// The per-cell mirror agent injected into every cell's web view.
const CELL_AGENT_PRELOAD = join(__dirname, '../preload/cellAgent.js');

// ── Proxy auth ────────────────────────────────────────────────────────────

app.on('login', (event, _webContents, _details, authInfo, callback) => {
    if (!authInfo.isProxy) return;
    // When a real webContents is present (normal browsing), resolve via the
    // per-session credentials first — avoids cross-wiring cells that share a
    // proxy host:port but use different usernames (rotating residential creds).
    let creds: {username: string; password: string} | undefined;
    if (_webContents && !_webContents.isDestroyed()) {
        for (const cell of activeCells.values()) {
            if (cell.view.webContents === _webContents) {
                creds = sessionCredentials.get(cell.partition);
                break;
            }
        }
    }
    // Fall back to host:port for session.fetch (proxy verification) — those
    // arrive with a null webContents; authInfo always has the proxy host:port.
    creds ??= proxyAuth.get(`${authInfo.host}:${authInfo.port}`);
    if (creds) {
        event.preventDefault();
        callback(creds.username, creds.password);
    }
});

// ── Proxy verification ────────────────────────────────────────────────────

// The machine's real (unmasked) public IP, fetched DIRECTLY (no proxy) via the
// echo service. It's the reference for leak detection AND the answer for no-proxy
// cells (they all exit on this one IP). Hitting the echo per-cell rate-limits it,
// so it's cached with a short TTL.
// CONC-5: the cache also carries a network signature (the set of active interface
// addresses). A proxy/VPN/network flip changes that set, so the cached real IP from
// network-A must NOT be compared against exit IPs on network-B for up to a minute —
// the comment "re-fetched if the network changes" was aspirational (nothing watched
// the network). A cache entry is only valid while its `netSig` still matches.
let directIpCache: {result: CellProxyVerifiedPayload; at: number; netSig: string} | null = null;
let realIpInFlight: Promise<string | null> | null = null;
const DIRECT_IP_TTL_MS = 60_000;

/** A signature of the machine's current network identity: the sorted set of active
 *  (non-internal) interface addresses. Changes on a VPN connect/disconnect or a
 *  network switch — the events that invalidate a cached real IP (CONC-5). */
function networkSignature(): string {
    const addrs: string[] = [];
    for (const ifaces of Object.values(networkInterfaces())) {
        for (const ni of ifaces ?? []) {
            if (!ni.internal) addrs.push(`${ni.family}:${ni.address}`);
        }
    }
    return addrs.sort().join(',');
}

/** True if `directIpCache` is present, within TTL, AND still on the same network. */
function directIpCacheFresh(): boolean {
    return (
        !!directIpCache &&
        Date.now() - directIpCache.at < DIRECT_IP_TTL_MS &&
        directIpCache.netSig === networkSignature()
    );
}

/** Fetch (or reuse) the machine's real public IP — a DIRECT echo fetch over
 *  net.fetch, never through a cell's proxy. Concurrent callers share one in-flight
 *  request so N proxied cells verifying at once don't each hit the echo. Returns
 *  null if the real IP can't be determined (offline / echo down), in which case a
 *  leak can't be proven either way. */
async function getRealPublicIp(): Promise<string | null> {
    if (directIpCacheFresh() && directIpCache!.result.ip) {
        return directIpCache!.result.ip;
    }
    if (realIpInFlight) return realIpInFlight;
    realIpInFlight = (async () => {
        try {
            const res = await Promise.race([
                net.fetch(getSettings().ipEchoUrl, {headers: ECHO_HEADERS}),
                new Promise<never>((_, rej) =>
                    setTimeout(() => rej(new Error('__TIMEOUT__')), 12000),
                ),
            ]);
            if (!res.ok) return null;
            const data = (await res.json()) as Record<string, unknown>;
            const parsed = parseEchoResponse(data);
            if (!parsed.ip) return null;
            // Seed the direct cache so no-proxy cells reuse this real IP too.
            directIpCache = {
                result: {slotIndex: -1, ...parsed, dead: false, direct: true, leakChecked: true},
                at: Date.now(),
                netSig: networkSignature(),
            };
            return parsed.ip;
        } catch (err) {
            // A failed real-IP fetch silently downgrades leak detection to
            // leakChecked:false ("can't prove either way"). Log so a field
            // report of "my IP leaked" has the fetch error for diagnosis.
            log.warn('leak.realip', 'real-IP fetch failed — leak detection downgraded', { err: String(err) })
            return null;
        } finally {
            realIpInFlight = null;
        }
    })();
    return realIpInFlight;
}

async function verifyProxy(slotIndex: number, ses: Session): Promise<void> {
    let result: CellProxyVerifiedPayload;
    // CONC-4: capture the cell that asked for this verification. The fetch below can
    // take up to 12 s; if the slot is closed+relaunched (or a parked cell remounted
    // there) during that window the producing cell is replaced by a NEW ActiveCell
    // object, so we must NOT paint the new cell's footer with this (old proxy's) exit
    // IP + a green "verified" badge. Every push goes through deliver(), which drops
    // the result unless the slot still holds the SAME cell. (Session identity is
    // insufficient: fromPartition('cell-N') returns the same Session across relaunches.)
    const cellAtEntry = activeCells.get(slotIndex);
    const deliver = (payload: CellProxyVerifiedPayload): void => {
        if (activeCells.get(slotIndex) === cellAtEntry) safeSend(IPC.CELL_PROXY_VERIFIED, payload);
    };
    // Configuration: does this cell have a proxy line at all? A no-proxy cell
    // fetches the echo DIRECTLY, so its result IS the user's REAL IP. A proxied
    // cell's exit IP is compared against the real IP below to detect a leak.
    const configuredDirect = !cellAtEntry?.proxy?.raw;

    if (configuredDirect && directIpCacheFresh()) {
        deliver({...directIpCache!.result, slotIndex});
        return;
    }
    // For direct cells use net.fetch (main-process privileged network) rather than
    // the cell's partitioned session — ses.fetch on a freshly-created partition is
    // unreliable (rate-limit / cert fingerprint differences) while net.fetch goes
    // through Electron's own stack and reliably returns the machine's real IP. Both
    // paths send the API-client UA (ECHO_HEADERS): a browser UA gets Cloudflare-403'd
    // by ipapi.co, which is what left the Exit IP blank. The proxied fetch must still
    // traverse the proxy, so the header override rides on ses.fetch — it changes only
    // the UA, not the route (the exit IP still reflects the proxy).
    const fetchFn = configuredDirect
        ? (url: string) => net.fetch(url, { headers: ECHO_HEADERS })
        : (url: string) => ses.fetch(url, { headers: ECHO_HEADERS });

    try {
        const started = Date.now();
        const res = await Promise.race([
            fetchFn(getSettings().ipEchoUrl),
            new Promise<never>((_, rej) =>
                setTimeout(() => rej(new Error('__TIMEOUT__')), 12000),
            ),
        ]);
        const latencyMs = Date.now() - started;

        if (!res.ok) {
            // For direct cells a failing echo service doesn't mean the connection
            // is broken — return the last-known cache so the exit IP stays visible,
            // flagged `stale` (M-12) so the UI shows it isn't freshly confirmed (the
            // network/VPN may have changed within the TTL).
            if (configuredDirect && directIpCache) {
                deliver({...directIpCache.result, slotIndex, stale: true});
                return;
            }
            // 407 = Proxy Authentication Required, 403 = Forbidden (wrong creds)
            const isAuthError = res.status === 407 || res.status === 403;
            result = {
                slotIndex,
                ip: '',
                geo: '',
                dead: true,
                errorType: isAuthError ? 'auth' : 'http',
                errorDetail: `HTTP ${res.status}`,
            };
        } else {
            const data = (await res.json()) as Record<string, unknown>;
            const {ip, geo, countryCode, city} = parseEchoResponse(data);
            // Leak detection: compare the cell's exit IP against the machine's real
            // IP. For a no-proxy cell it's direct by definition (and IS the real IP).
            // For a proxied cell, fetch the real IP independently and compare — equal
            // means the proxy isn't masking (leak). `direct` reflects actual egress,
            // not config; `hasProxy` (renderer) tells intentional-direct from leak.
            const realIp = configuredDirect ? ip : await getRealPublicIp();
            const {direct, leakChecked} = evaluateEgress({
                hasProxy: !configuredDirect,
                exitIp: ip,
                realIp,
            });
            result = {slotIndex, ip, geo, countryCode, city, latencyMs, dead: false, direct, leakChecked};
            // Cache a successful direct result so sibling direct cells reuse it,
            // tagged with the current network signature (CONC-5).
            if (configuredDirect && ip) directIpCache = {result, at: Date.now(), netSig: networkSignature()};
        }
    } catch (err) {
        // For direct cells a transient network error doesn't mean the IP changed —
        // return the last-known cache so the exit IP stays visible during the blip,
        // flagged `stale` (M-12) so the UI shows it isn't freshly confirmed.
        if (configuredDirect && directIpCache) {
            deliver({...directIpCache.result, slotIndex, stale: true});
            return;
        }
        const msg = err instanceof Error ? err.message : String(err);
        const isTimeout = msg === '__TIMEOUT__';
        result = {
            slotIndex,
            ip: '',
            geo: '',
            dead: true,
            errorType: isTimeout ? 'timeout' : 'network',
            errorDetail: isTimeout ? 'Timed out after 12s' : msg,
        };
    }

    // H-3: fold in a real WebRTC measurement when the cell has a loaded frame, so
    // the "WebRTC no leak" check reflects an actual probe (any real IP a candidate
    // exposed) instead of the global setting. No external STUN / no phone-home.
    const wc = cellAtEntry?.view.webContents;
    if (wc && !wc.isDestroyed() && frameReady.has(wc)) {
        const exposed = await probeCellWebRtc(wc);
        result.webrtcChecked = true;
        result.webrtcExposedIps = exposed;
        result.webrtcLeak = exposed.length > 0;
    }
    // M-13: remember a PROXIED cell's exit country so its identity can AUTO-match its
    // own proxy, and re-apply the identity if that just changed it. Gated on the cell
    // being configured with a proxy (configuredDirect=false) — a no-proxy cell is
    // intentionally on the real location and isn't auto-spoofed.
    if (activeCells.get(slotIndex) === cellAtEntry) {
        const cc = !result.dead && !configuredDirect ? (result.countryCode ?? '') : '';
        const prevCc = verifiedCountryBySlot.get(slotIndex) ?? '';
        if (cc) verifiedCountryBySlot.set(slotIndex, cc);
        else verifiedCountryBySlot.delete(slotIndex);
        if (cc !== prevCc && wc && !wc.isDestroyed()) applyCellIdentity(wc, slotIndex);
    }
    deliver(result);
    // Retain a verify record for diagnostics — the exact data a "leaked my IP"
    // field report needs (which exit IP was seen vs the real IP comparison).
    log.info('cell.verify', 'proxy verified', {
        slot: slotIndex,
        direct: result.direct,
        leakChecked: result.leakChecked,
        dead: result.dead,
        ip: result.ip,
    });
}

/** H-2: drop a slot's previous verify verdict in the renderer so the inspector shows
 *  "Verifying…" instead of the prior cell's stale "WORKING / IP" badge. Sent at the
 *  start of every (re)launch (before the async verify lands) and on close. */
function clearVerified(slotIndex: number): void {
    safeSend(IPC.CELL_PROXY_VERIFIED, {slotIndex, ip: '', geo: '', dead: false, cleared: true});
}

// ── Pre-launch proxy health test ─────────────────────────────────────────────
// Probe a proxy on a throwaway session before committing a cell to it. Mirrors
// verifyProxy's fetch/parse but returns a standalone result + latency instead of
// pushing to a slot, and cleans up its temporary session + credentials.
async function testProxyLine(line: string): Promise<ProxyTestResult> {
    const proxy = parseProxyLine(line);
    if (!proxy.valid) return {line, ok: false, error: 'invalid'};
    resolveProxyCreds(proxy); // hydrate a redacted line's password from the keychain

    const partition = `proxytest-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
    const ses = electronSession.fromPartition(partition);
    try {
        await ses.setProxy({proxyRules: proxyRulesFor(proxy, getSettings().proxyFallbackDirect)});
        rememberProxyCreds(partition, proxy);

        const started = Date.now();
        const res = await Promise.race([
            ses.fetch(getSettings().ipEchoUrl, {headers: ECHO_HEADERS}),
            new Promise<never>((_, rej) =>
                setTimeout(() => rej(new Error('__TIMEOUT__')), 12000),
            ),
        ]);
        const latencyMs = Date.now() - started;

        if (!res.ok) {
            const isAuth = res.status === 407 || res.status === 403;
            return {line, ok: false, error: isAuth ? 'auth' : 'http', latencyMs};
        }
        const data = (await res.json()) as Record<string, unknown>;
        const {ip, geo, countryCode} = parseEchoResponse(data);
        return {line, ok: true, ip, geo, countryCode, latencyMs};
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {line, ok: false, error: msg === '__TIMEOUT__' ? 'timeout' : 'network'};
    } finally {
        sessionCredentials.delete(partition);
        try {
            await ses.clearStorageData();
        } catch {
            /* best-effort cleanup */
        }
    }
}

ipcMain.handle(
    IPC.PROXIES_TEST,
    async (_e, args: ProxiesTestArgs): Promise<ProxyTestResult[]> => {
        const lines = args.lines.map((l) => l.trim()).filter(Boolean);
        const results: ProxyTestResult[] = [];
        const CONCURRENCY = 5; // bounded so we don't hammer a shared echo endpoint
        for (let i = 0; i < lines.length; i += CONCURRENCY) {
            const wave = lines.slice(i, i + CONCURRENCY);
            results.push(...(await Promise.all(wave.map(testProxyLine))));
        }
        return results;
    },
);

// ── Layout ────────────────────────────────────────────────────────────────

/** The existing cells (active + not-yet-launched placeholders) in display order
 *  (ascending slot index). Cells are PACKED to the front: a closed middle cell
 *  drops out and the rest shift forward, so empties only ever sit at the end.
 *  C×R is just the per-screen window, so the count is independent of it. */
function cellOrder(): number[] {
    // Active, placeholder, AND parked cells each occupy a slot. A parked cell stays
    // in place (its originalSlotIndex) instead of being packed away, so it's part of
    // the display order. Dedup via a Set so a slot can never be emitted twice.
    const slots = new Set<number>();
    for (const i of activeCells.keys()) slots.add(i);
    for (const i of placeholderCells.keys()) slots.add(i);
    for (const pk of parkedCells.values()) slots.add(pk.originalSlotIndex);
    return [...slots].sort((a, b) => a - b);
}
/** Number of cells that exist (the packed display count) — active + placeholder + parked. */
function cellCount(): number {
    return cellOrder().length;
}
/** Next slot index for an appended cell — one past the highest existing index,
 *  so new cells land at the END of the display order (never in a closed gap, and
 *  never on a slot a parked cell still holds). */
function nextSlotIndex(): number {
    let max = -1;
    for (const i of activeCells.keys()) if (i > max) max = i;
    for (const i of placeholderCells.keys()) if (i > max) max = i;
    for (const pk of parkedCells.values()) if (pk.originalSlotIndex > max) max = pk.originalSlotIndex;
    return max + 1;
}

/** Area-relative grid layout (rects already page/scroll-offset + per-slot
 *  visibility), via the same computeGridLayout the renderer uses so the two
 *  never drift. */
function gridLayout(): ReturnType<typeof computeGridLayout> {
    const count = cellCount();
    const base = {
        mode: gridSizingMode,
        dir: gridDir,
        cols: gridCols,
        rows: gridRows,
        count,
        gap,
        page: gridPage,
        scroll: gridDir === 'horizontal' ? gridScrollLeft : gridScrollTop,
    };
    if (!mainWindow || mainWindow.isDestroyed()) {
        return computeGridLayout({ ...base, areaW: 0, areaH: 0 });
    }
    const [w, h] = mainWindow.getContentSize();
    const gridTopOffset = (panelHeight > 0 ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;
    // Reserve a strip (+ spacing) for the pager (Pages) / snap indicator (Snap-
    // scroll) so a native view never sits under or flush against it. Same helper
    // the renderer uses → aligned.
    const sg = scrollGutter(gridSizingMode, gridDir, count, gridCols, gridRows, GRID_PAGER_THICKNESS, GRID_SCROLLBAR_THICKNESS, GRID_SCROLL_GAP);
    return computeGridLayout({
        ...base,
        areaW: w - GRID_OUTER_PAD * 2 - sideInsetLeft - sideInsetRight - sg.right,
        areaH: h - CHROME_HEIGHT - panelHeight - gridTopOffset - GRID_OUTER_PAD - STATUS_BAR_HEIGHT - sideInsetBottom - sg.bottom,
    });
}

/** Per-slot rects (offset to window coords) + visibility, indexed by slot. */
function getSlotRects(): Array<{ x: number; y: number; width: number; height: number; visible: boolean }> {
    // getContentSize() throws on a destroyed window; the null check alone misses
    // the destroyed-but-non-null case a queued teardown event can hit.
    if (!mainWindow || mainWindow.isDestroyed()) return [];
    const gridTopOffset = (panelHeight > 0 ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;
    return gridLayout().cells.map((r) => ({
        x: r.x + GRID_OUTER_PAD + sideInsetLeft,
        y: r.y + gridTopOffset,
        width: r.width,
        height: r.height,
        visible: r.visible,
    }));
}

/** Px the native cell view is inset on each border-bearing edge so it never sits
 *  over the cell tile's 1px (rounded) border. See getCellViewBounds. */
const CELL_VIEW_INSET = 2;

function getCellViewBounds(slotIndex: number): Electron.Rectangle | null {
    // Cells are packed to the front, so a slot's native view sits at its display
    // POSITION (its rank in the sorted order), not at its raw slot index.
    const pos = cellOrder().indexOf(slotIndex);
    if (pos < 0) return null;
    const rects = getSlotRects();
    const rect = rects[pos];
    if (!rect) return null;
    const dm = densityMetrics(getSettings().cellDensity);
    const cch = cellChromeVisible ? dm.chromeH : 0;
    const cfh = cellChromeVisible ? dm.footerH : 0;
    // Inset CELL_VIEW_INSET (2px) on every border-bearing edge. The cell tile has a
    // 1px border + rounded corners; a single-px inset left the square native view
    // poking over the (rounded) border on fractional-DPI displays. 2px guarantees a
    // hairline of cell background between the border and the web content. The top is
    // cleared by the chrome when visible (max(cch,2)); the footer clears the bottom.
    const topOff = Math.max(cch, CELL_VIEW_INSET)
    return {
        x: rect.x + CELL_VIEW_INSET,
        y: rect.y + CHROME_HEIGHT + panelHeight + topOff,
        width: Math.max(0, rect.width - CELL_VIEW_INSET * 2),
        height: Math.max(0, rect.height - topOff - cfh - CELL_VIEW_INSET),
    };
}

/** Full grid-area bounds for the soloed (expanded) cell — one cell filling everything. */
function getSoloViewBounds(): Electron.Rectangle | null {
    // getContentSize() throws on a destroyed window (twin of getSlotRects).
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    const [w, h] = mainWindow.getContentSize();
    const gridTopOffset =
        (panelHeight > 0 ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;
    const dm = densityMetrics(getSettings().cellDensity);
    const cch = cellChromeVisible ? dm.chromeH : 0;
    const cfh = cellChromeVisible ? dm.footerH : 0;
    const areaW = w - GRID_OUTER_PAD * 2 - sideInsetLeft - sideInsetRight;
    const areaH = h - CHROME_HEIGHT - panelHeight - gridTopOffset - GRID_OUTER_PAD - STATUS_BAR_HEIGHT - sideInsetBottom;
    const topOff = Math.max(cch, CELL_VIEW_INSET)
    return {
        x: GRID_OUTER_PAD + sideInsetLeft + CELL_VIEW_INSET,
        y: CHROME_HEIGHT + panelHeight + gridTopOffset + topOff,
        width: Math.max(0, areaW - CELL_VIEW_INSET * 2),
        height: Math.max(0, areaH - topOff - cfh - CELL_VIEW_INSET),
    };
}

function layoutAllCells(): void {
    const solo = soloedSlot !== null && activeCells.has(soloedSlot);
    // One layout pass for visibility (a fixed sizing mode hides cells scrolled
    // partly off-screen — Electron WebContentsViews have no clip rect, so a
    // partially-visible native view would otherwise spill over the chrome/rail).
    const layout = solo ? null : gridLayout();
    const order = solo ? [] : cellOrder();
    for (const cell of activeCells.values()) {
        const i = cell.slotIndex;
        // Cells are packed: a view sits at its display POSITION. Off-page (Pages)
        // or scrolled-off (Snap-scroll) → hide it (a native view can't be clipped).
        const pos = order.indexOf(i);
        const scrolledOff = layout != null && (pos < 0 || layout.cells[pos]?.visible !== true);
        if ((solo && i !== soloedSlot) || errorHiddenSlots.has(i) || scrolledOff) {
            cell.view.setVisible(false); // soloed-away, showing a DOM error, or scrolled off
        } else {
            cell.view.setVisible(true);
            const b = solo ? getSoloViewBounds() : getCellViewBounds(i);
            if (b) {
                cell.view.setBounds(b);
                // Re-sync device metrics + zoom: viewport scale depends on cell size.
                syncCellEmulation(cell.view.webContents, b, i);
            }
        }
    }
}

function buildGridState(): GridStatePayload {
    const cells: CellInfo[] = [];
    // Parked cells hold their original slot (keep-in-place); index them by slot so
    // the display-order loop can emit a 'parked' tile where a live one used to be.
    const parkedBySlot = new Map<number, ParkedCell>();
    for (const pk of parkedCells.values()) parkedBySlot.set(pk.originalSlotIndex, pk);
    // Emit only the cells that exist, packed in display order (no gap entries) —
    // the renderer lays them out contiguously and pads the tail with EMPTY pads.
    for (const i of cellOrder()) {
        const a = activeCells.get(i);
        const p = a ? undefined : placeholderCells.get(i);
        const pk = a || p ? undefined : parkedBySlot.get(i);
        // 1-based display position — matches the table # and seeds the frozen default name.
        const pos = cells.length + 1;
        const proxyLabel = a ? a.proxy?.label : p ? (p.label ?? p.proxy?.label) : pk ? pk.proxy?.label : undefined;
        cells.push({
            slotIndex: i,
            state: a ? 'live' : p ? 'placeholder' : pk ? 'parked' : 'empty',
            status: a?.status ?? 'idle',
            // Real name: inline rename > proxy label. The frozen default (defaultName)
            // is the number-mode fallback, kept separate so 'dash' mode can show '–'.
            label: labelBySlot.get(i) ?? proxyLabel,
            defaultName: frozenDefaultName(i, pos),
            // The renderer never receives the password/cred-bearing raw; it gets
            // host:port (+ username/label) and round-trips that, while main keeps
            // the secret in the keychain.
            proxy: redactProxy(a?.proxy ?? p?.proxy ?? pk?.proxy),
            // A placeholder's configured URL, or a parked cell's last-loaded URL
            // (live cells report theirs via nav-state).
            url: p?.url ?? pk?.lastUrl,
            muted: a?.muted ?? false,
            persistent: a?.persistent ?? pk?.persistent ?? false,
            loadError: a?.loadError,
            crashAttempt: a?.status === 'crashed' ? (crashRetries.get(i) ?? 0) : undefined,
            override: a ? cellOverrides.get(i) : undefined,
            // M-13: per-cell location override + the location actually applied.
            locationOverride: a ? cellLocationOverride.get(i) : undefined,
            effectiveLocationLabel: a ? (effectiveLocation(i)?.label ?? undefined) : undefined,
            // Why a parked cell was set aside — drives the in-grid parked card.
            parkReason: pk?.reason,
            // The specific governor condition (cap / breached threshold), if any.
            parkDetail: pk?.detail,
            // Parked cell's partition — the parked card's Activate/Delete target it.
            partition: pk?.partition,
        });
    }
    return {rows: gridRows, cols: gridCols, gap, cells};
}

function pushGridState(): void {
    safeSend(IPC.GRID_STATE_UPDATE, buildGridState());
    reconcileMirrorLeader(); // keep the mirror leader valid as cells change
}

// Capture per-cell page-load failures so the UI can show *why* a page didn't load
// (e.g. a proxy that fails auth → ERR_TOO_MANY_RETRIES). Remembers the Chromium
// errorCode + description on a real main-frame failure, and clears it on the next
// load attempt / success. Added as extra listeners so it composes with each launch
// path's existing status wiring.
function wireLoadErrorCapture(wc: WebContents, cell: ActiveCell): void {
    const clear = (): void => {
        // Reset the load-failure bookkeeping the moment a load (re)starts or
        // succeeds, so it can never linger out of sync with the table (which
        // reads cell.loadError). A flaky proxy that fails-then-recovers must end
        // up consistent: page shown, no error, status live. (Load failures show
        // Chromium's own error page — we no longer inject a DOM overlay.)
        cell.mainFrameStatus = undefined;
        cell.navFailed = false;
        if (cell.loadError) {
            cell.loadError = undefined;
            pushGridState();
        }
    };
    // Record the top-level navigation's FINAL HTTP status. onCompleted fires only
    // for the response that actually committed (redirects go through
    // onBeforeRedirect, never onCompleted), so this can't false-flag a redirect.
    // `wc.session` is this cell's own partition; re-running on relaunch replaces
    // the prior listener (Electron allows one per event per session).
    wc.session.webRequest.onCompleted({urls: ['*://*/*']}, (details) => {
        if (cell.view.webContents !== wc) return; // stale listener after a relaunch
        if (details.resourceType === 'mainFrame') cell.mainFrameStatus = details.statusCode;
    });
    wc.on('did-start-loading', clear);
    wc.on('did-finish-load', () => {
        // A page can "finish loading" and still be an HTTP error — a proxy 502/504
        // error page, or a server 4xx/5xx — which the did-fail-load path never sees
        // (a document *did* load). Mark those failed instead of letting the launch
        // path's inline `did-finish-load → live` stand (this handler is wired AFTER
        // it, so it has the last word). A cell that didn't reach its page must read
        // as failed in the status row, not as a healthy 'live'.
        const s = cell.mainFrameStatus;
        if (typeof s === 'number' && s >= 400) {
            cell.loadError = {code: s, description: `HTTP ${s}`};
            cell.status = 'dead';
            pushGridState();
            safeSend(IPC.CELL_STATUS_UPDATE, {
                cellId: `cell-${cell.slotIndex}`,
                status: 'dead',
            } as CellStatusUpdatePayload);
            // The server's own 4xx/5xx page is left visible (Chromium default).
        } else if (cell.navFailed) {
            // A net-level failure already fired did-fail-load (loadError + 'dead' +
            // the error page). The error document Chromium committed fires this event
            // too; keep the failure rather than let the launch handler's 'live' win.
            cell.status = 'dead';
            pushGridState();
            safeSend(IPC.CELL_STATUS_UPDATE, {
                cellId: `cell-${cell.slotIndex}`,
                status: 'dead',
            } as CellStatusUpdatePayload);
        } else {
            clear();
        }
    });
    wc.on('did-fail-load', (_e, errorCode, errorDescription, url, isMainFrame) => {
        // -3 = ERR_ABORTED (fires on every redirect); ignore subframe failures.
        if (errorCode === -3 || isMainFrame === false) return;
        // An empty cell (no URL typed yet) is a blank page, not a failure — never
        // surface an error for about:blank / empty / ERR_INVALID_URL (-300).
        const failedUrl = String(url || '');
        if (!failedUrl || failedUrl === 'about:blank' || errorCode === -300) return;
        const description = String(errorDescription || '');
        cell.loadError = {code: errorCode, description};
        cell.navFailed = true; // keep this through the error document's did-finish-load
        cell.status = 'dead'; // shows as "error" in the UI
        pushGridState();
        // Chromium commits its own error document for the failure — leave it visible.
    });
}

// Detect a cell whose renderer process died or hung. Without this a crashed cell
// keeps reporting a stale 'live' and shows a blank native view with no way back;
// mark it 'crashed' so the chrome surfaces the state + a Relaunch. Wired on every
// cell-creation path (launch / relaunch / remount).
// Auto-recover a crashed cell by reloading its renderer, bounded by
// `crashMaxRetries` with exponential backoff (so a hard-crashing page can't loop
// forever). Per-slot attempt count: reset when a fresh wc is wired (a manual
// relaunch / new launch / remount) and on a successful load.
const crashRetries = new Map<number, number>();

function maybeAutoRecover(wc: WebContents, cell: ActiveCell): void {
    const s = getSettings();
    if (!s.crashAutoRecover) return;
    const attempts = crashRetries.get(cell.slotIndex) ?? 0;
    if (attempts >= s.crashMaxRetries) return;
    crashRetries.set(cell.slotIndex, attempts + 1);
    pushGridState(); // surface the new attempt count on the crashed overlay
    const delay = s.crashRetryDelayMs * Math.pow(2, attempts); // 3s → 6s → …
    setTimeout(() => {
        // Bail if the slot was relaunched onto a new wc, or closed/destroyed.
        if (cell.view.webContents !== wc || wc.isDestroyed()) return;
        if (cell.status !== 'crashed') return; // already recovered some other way
        try {
            cell.status = 'loading';
            safeSend(IPC.CELL_STATUS_UPDATE, {
                cellId: `cell-${cell.slotIndex}`,
                status: 'loading',
            } as CellStatusUpdatePayload);
            wc.reload();
        } catch {
            /* renderer not reloadable in this state — leave it crashed */
        }
    }, delay);
}

function wireCrashDetection(wc: WebContents, cell: ActiveCell): void {
    crashRetries.delete(cell.slotIndex); // fresh wc → fresh retry budget
    const markCrashed = (): void => {
        // Ignore a stale listener if the slot was already relaunched onto a new wc.
        if (cell.view.webContents !== wc) return;
        cell.status = 'crashed';
        pushGridState();
        safeSend(IPC.CELL_STATUS_UPDATE, {
            cellId: `cell-${cell.slotIndex}`,
            status: 'crashed',
        } as CellStatusUpdatePayload);
        maybeAutoRecover(wc, cell);
    };
    wc.on('render-process-gone', markCrashed);
    wc.on('unresponsive', markCrashed);
}

function pushParkedTray(): void {
    const cells: ParkedCellInfo[] = Array.from(parkedCells.values()).map(
        (p) => ({
            partition: p.partition,
            originalSlotIndex: p.originalSlotIndex,
            persistent: p.persistent,
            lastUrl: p.lastUrl,
            reason: p.reason,
            detail: p.detail,
        }),
    );
    safeSend(IPC.PARKED_TRAY_UPDATE, {
        cells,
    } as ParkedTrayPayload);
}

// Last main-frame HTTP status per slot (the table's Request-result column).
// Captured from did-navigate's httpResponseCode; overwritten on each navigation,
// so a relaunched slot self-corrects on its first nav (no cross-cell stale leak).
const httpStatusBySlot = new Map<number, number>();

// Per-slot label override (inline table rename). Independent of the proxy label
// so a cell can be renamed even without a proxy; survives a proxy-edit relaunch
// and a park/remount, and is cleared only when the slot is closed.
const labelBySlot = new Map<number, string>();

// Frozen default cell name: a cell's display position (#) AT CREATION, captured once
// per slot and then held (it does NOT keep following the live position). After
// deletes the live # moves on while this name stays put, so two cells can share a
// default name, told apart by their live #. Kept SEPARATE from `label` (real
// rename/proxy names) so the renderer can still honour 'dash' mode (show '–' for an
// unnamed cell) instead of the number. In-memory like labelBySlot (labels aren't
// persisted to the session file today); cleared when the slot is closed.
const defaultLabelBySlot = new Map<number, string>();

/** The frozen position-at-creation default name for a slot — captured the first time
 *  the slot is seen, at its current display position `pos`, then returned as-is. */
function frozenDefaultName(slot: number, pos: number): string {
    let d = defaultLabelBySlot.get(slot);
    if (d === undefined) {
        d = String(pos);
        defaultLabelBySlot.set(slot, d);
    }
    return d;
}

/** did-navigate handler: record the main-frame HTTP status, then push nav state.
 *  Electron supplies code ≤ 0 when it has none (e.g. about:blank) — ignore those
 *  so the column keeps the last real code rather than flashing a 0. */
function onCellNavigated(slotIndex: number, wc: WebContents, code: number): void {
    if (typeof code === 'number' && code > 0) httpStatusBySlot.set(slotIndex, code);
    pushNavState(slotIndex, wc);
}

function pushNavState(slotIndex: number, wc: WebContents): void {
    // A queued nav event can fire after the cell's wc (or the window) is torn
    // down; reading navigationHistory/getURL on a destroyed wc throws an uncaught
    // main-process exception. Bail if either is gone.
    if (wc.isDestroyed() || !mainWindow || mainWindow.isDestroyed()) return;
    const history = wc.navigationHistory;
    safeSend(IPC.CELL_NAV_STATE, {
        slotIndex,
        url: wc.getURL(),
        canGoBack: history.canGoBack(),
        canGoForward: history.canGoForward(),
        isLoading: wc.isLoading(),
        httpStatus: httpStatusBySlot.get(slotIndex),
        pageTitle: wc.getTitle(),
    } as CellNavStatePayload);
}

// ── Cell lifecycle helpers ────────────────────────────────────────────────

// Free a torn-down cell's session. Electron registers every partition passed to
// fromPartition() and never reclaims the Session object, and clearStorageData()
// empties the data but does NOT release that object. So the old per-launch unique
// name (`cell-<slot>-<ts>`) minted a fresh, permanently-retained session every
// launch — unbounded main-process RSS. The fix is to REUSE a bounded name per slot
// (see freshCellPartition); this teardown then clears the reused session's cache +
// storage so the next occupant of that name starts clean and no data lingers.
// Persistent (`persist:`) partitions are kept intentionally so a reuse-launch (or
// remount) still finds its cookies.
// L-8c: a teardown's un-awaited cache/storage clear can land AFTER a fast same-slot
// relaunch has already reused the `cell-<slot>` partition, wiping a sliver of the
// NEW session. Track the in-flight clear per partition so a reuse can await it first.
const inFlightSessionClears = new Map<string, Promise<void>>();

function disposeCellSession(partition: string, persistent: boolean): void {
    if (persistent) return;
    const ses = electronSession.fromPartition(partition);
    const clear = Promise.allSettled([ses.clearCache(), ses.clearStorageData()]).then(() => {});
    inFlightSessionClears.set(partition, clear);
    void clear.finally(() => {
        if (inFlightSessionClears.get(partition) === clear) inFlightSessionClears.delete(partition);
    });
}

/** L-8c: await any in-flight teardown clear for `partition` so a reused session name
 *  starts clean and the previous occupant's clear can't wipe the new session. */
async function awaitPendingSessionClear(partition: string): Promise<void> {
    const pending = inFlightSessionClears.get(partition);
    if (pending) await pending;
}

// Pick a bounded, reusable partition name for a non-persistent ("fresh") cell.
// Reusing `cell-<slot>` across launch/close cycles caps the number of distinct
// Session objects at the grid size instead of growing one per launch. A name
// currently held by an active OR parked cell is skipped so a fresh launch can
// never share another live/preserved cell's session — isolation is kept while the
// common launch/close cycle (no parking) always reuses the single `cell-<slot>`.
function freshCellPartition(slotIndex: number): string {
    const inUse = new Set<string>();
    for (const c of activeCells.values()) inUse.add(c.partition);
    for (const p of parkedCells.keys()) inUse.add(p);
    let name = `cell-${slotIndex}`;
    for (let k = 1; inUse.has(name); k++) name = `cell-${slotIndex}-r${k}`;
    return name;
}

// ── Per-slot serialization (concurrency root-cause #1 + #2) ─────────────────

/** Bump a slot's generation token. Returns the new value. Called by every path
 *  that claims (claimSlot) or releases (close/park/close-all) a slot. */
function bumpSlotGeneration(slotIndex: number): number {
    const next = (slotGeneration.get(slotIndex) ?? 0) + 1;
    slotGeneration.set(slotIndex, next);
    return next;
}

/** True if the slot was re-claimed or released since `token` was captured — i.e.
 *  an in-flight launch/remount that resumed after an await must abort + unwind. */
function slotSuperseded(slotIndex: number, token: number): boolean {
    return slotGeneration.get(slotIndex) !== token;
}

/** Atomically CLAIM a slot for a NEW occupant: tear down + dispose any active cell
 *  currently in it (the single owner of this teardown — previously copy-pasted into
 *  launchOneCell / CELL_LAUNCH / CELL_CREATE_PLACEHOLDER, and MISSING from
 *  remountCell = security H-1 / CONC-3), then bump the generation so any in-flight
 *  launch/remount holding an older token bails. Returns the new token, which the
 *  caller re-checks via slotSuperseded() after each await before committing. */
function claimSlot(slotIndex: number): number {
    const existing = activeCells.get(slotIndex);
    if (existing) {
        mainWindow?.contentView.removeChildView(existing.view);
        if (!existing.view.webContents.isDestroyed()) existing.view.webContents.close();
        // Clear the old session's data (no-op for persistent — keeps its cookies).
        disposeCellSession(existing.partition, existing.persistent);
        activeCells.delete(slotIndex);
        sessionCredentials.delete(existing.partition);
    }
    verifiedCountryBySlot.delete(slotIndex); // M-13: a new occupant re-derives its own proxy country
    return bumpSlotGeneration(slotIndex);
}

/** Push a cell's status to the renderer (per-cell + full grid). Module-level so
 *  launch and remount share ONE status-push path (wireCellEvents uses it too). */
function pushCellStatus(cell: ActiveCell, status: ActiveCell['status']): void {
    cell.status = status;
    safeSend(IPC.CELL_STATUS_UPDATE, {
        cellId: `cell-${cell.slotIndex}`,
        status,
    } as CellStatusUpdatePayload);
    pushGridState();
}

/** Create the WebContentsView + ActiveCell for a slot and composite it into the
 *  window. The shared view-creation block used by launch AND remount (A-2). */
function createCellView(
    ses: Session,
    partition: string,
    slotIndex: number,
    persistent: boolean,
    proxy: ProxyConfig | undefined,
    muted: boolean,
): ActiveCell {
    const view = new WebContentsView({
        webPreferences: {
            session: ses,
            contextIsolation: true,
            nodeIntegration: false,
            preload: CELL_AGENT_PRELOAD, // mirror agent
        },
    });
    const bounds = getCellViewBounds(slotIndex);
    if (bounds) view.setBounds(bounds);
    mainWindow?.contentView.addChildView(view);
    const cell: ActiveCell = {view, partition, persistent, slotIndex, status: 'loading', proxy, muted};
    if (muted) view.webContents.setAudioMuted(true); // restore a saved mute on (re)mount
    return cell;
}

/** Wire the per-cell webContents event listeners (status, nav, load-error, crash,
 *  emulation). The shared event-wiring block used by launch AND remount (A-2/M-8) —
 *  did-navigate routes through onCellNavigated so the main-frame HTTP status is
 *  recorded on EVERY launch path (CELL_LAUNCH had dropped it). */
function wireCellEvents(cell: ActiveCell): void {
    const wc = cell.view.webContents;
    const slotIndex = cell.slotIndex;
    const nav = (): void => pushNavState(slotIndex, wc);
    wc.on('did-start-loading', nav);
    wc.on('did-stop-loading', nav); // needed: wc.isLoading() only becomes false here, not at did-finish-load
    wc.on('did-finish-load', nav);
    wc.on('did-navigate', (_e, _u, code) => onCellNavigated(slotIndex, wc, code));
    wc.on('did-navigate-in-page', nav);
    wc.on('page-title-updated', nav);
    wc.on('did-start-loading', () => pushCellStatus(cell, 'loading'));
    wc.on('did-finish-load', () => pushCellStatus(cell, 'live'));
    wc.on('did-stop-loading', () => {
        if (cell.status === 'loading') pushCellStatus(cell, 'live');
    });
    wc.on('did-fail-load', (_e, errorCode, _desc, _url, isMainFrame) => {
        // Main-frame only — a failing subframe must not flag the cell.
        // -3 = benign ERR_ABORTED (fired on every redirect), not a real failure.
        if (errorCode !== -3 && isMainFrame !== false) pushCellStatus(cell, 'dead');
    });
    wireLoadErrorCapture(wc, cell);
    wireCrashDetection(wc, cell);
    wireEmulation(wc, slotIndex);
}

function parkCell(slotIndex: number, reason: ParkReason, detail?: string): void {
    const cell = activeCells.get(slotIndex);
    if (!cell) return;
    const lastUrl = cell.view.webContents.getURL();
    mainWindow?.contentView.removeChildView(cell.view);
    cell.view.webContents.close();
    parkedCells.set(cell.partition, {
        partition: cell.partition,
        persistent: cell.persistent,
        originalSlotIndex: slotIndex,
        lastUrl: lastUrl || undefined,
        proxy: cell.proxy,
        reason,
        detail,
    });
    activeCells.delete(slotIndex);
    bumpSlotGeneration(slotIndex); // an in-flight launch/remount for this slot must bail
    clearSoloIfGone();
    // CONC-9: keep the mirror leader valid the moment a cell leaves, coupled to the
    // close itself rather than waiting for a caller's pushGridState (an agent message
    // in flight when the leader parks could otherwise stream to a gone leader).
    reconcileMirrorLeader();
}

// Memory governor (hard cap): when enabled and live cells exceed the cap,
// auto-park the excess (oldest-launched first; `activeCells` is insertion-ordered).
// Park-only by design, so it can never flap — the user restores from the tray.
// Called after a batch launch and when settings change.
function enforceMemGovernor(): void {
    const s = getSettings();
    if (!s.memGovernorEnabled) return;
    const max = Math.max(1, s.memMaxAwakeCells);
    const overBy = activeCells.size - max;
    if (overBy <= 0) return;
    const detail = `Awake-cell cap of ${max} reached (${activeCells.size} running)`;
    for (const slot of [...activeCells.keys()].slice(0, overBy)) parkCell(slot, 'governor-cap', detail);
    layoutAllCells();
    pushGridState();
    pushParkedTray();
}

// Soft RAM-budget + system-pressure auto-park, driven by the 2s stats tick.
// Anti-flap by design: park-only (the user restores from the tray), ONE cell per
// action (oldest-launched), gated by a ~10s sustained breach + a ~25s cooldown so
// a single GC spike or the lag after a park can't cause it to thrash.
let memBreachStreak = 0;
let lastGovernorParkAt = 0; // epoch ms (main may use Date.now())
function governorPressureTick(ramMb: number): void {
    const s = getSettings();
    if (!s.memGovernorEnabled) return;
    if (s.memRamBudgetMb <= 0 && s.memSystemPct <= 0) return; // soft governor disabled
    const sysTotal = totalmem();
    const sysPct = sysTotal > 0 ? ((sysTotal - freemem()) / sysTotal) * 100 : 0;
    const overBudget = s.memRamBudgetMb > 0 && ramMb > s.memRamBudgetMb;
    const overSystem = s.memSystemPct > 0 && sysPct > s.memSystemPct;
    if (!(overBudget || overSystem)) {
        memBreachStreak = 0;
        return;
    }
    memBreachStreak += 1;
    if (memBreachStreak < 5) return; // ~10s sustained before acting (ignore spikes)
    if (Date.now() - lastGovernorParkAt < 25000) return; // cooldown — let a park settle
    const oldest = activeCells.keys().next().value as number | undefined;
    if (oldest === undefined) {
        memBreachStreak = 0;
        return; // nothing left to park
    }
    // Name the exact threshold that was breached (RAM budget and/or system %), so
    // the parked card explains the condition rather than just "the governor".
    const breaches: string[] = [];
    if (overBudget) breaches.push(`RAM budget ${s.memRamBudgetMb} MB exceeded (${Math.round(ramMb)} MB)`);
    if (overSystem) breaches.push(`system memory over ${s.memSystemPct}% (${Math.round(sysPct)}%)`);
    parkCell(oldest, 'governor-pressure', breaches.join(' · '));
    layoutAllCells();
    pushGridState();
    pushParkedTray();
    lastGovernorParkAt = Date.now();
    memBreachStreak = 0; // require a fresh sustained breach before the next park
    safeSend(IPC.MEM_WARNING, {
        ramMb: Math.round(ramMb),
        thresholdMb: overBudget ? s.memRamBudgetMb : Math.round(ramMb),
        autoParked: true,
    } as MemWarningPayload);
}

async function remountCell(
    partition: string,
    targetSlotIndex: number,
): Promise<void> {
    if (!mainWindow) return;
    const parked = parkedCells.get(partition);
    if (!parked) return;
    // Claim the parked entry synchronously, BEFORE the first await, so a concurrent
    // second remount of the same partition finds it gone and bails (double-remount
    // guard). Then claim the TARGET slot: claimSlot tears down any active occupant
    // there — the eviction remountCell used to skip (security H-1 / CONC-3) — and
    // bumps the slot generation so a racing launch/close is detected after the await.
    parkedCells.delete(partition);
    const token = claimSlot(targetSlotIndex);
    clearVerified(targetSlotIndex); // H-2: drop any prior verdict on this slot → "Verifying…"

    const ses = electronSession.fromPartition(partition);
    await awaitPendingSessionClear(partition); // L-8c: let any prior teardown clear settle first
    // C-1 (CRITICAL): a cell's proxy is RUNTIME session state — it is NOT persisted
    // with the partition and NOT implied by reusing a `persist:` name, so it must be
    // re-applied on every remount, exactly as launchCell does, BEFORE any navigation.
    // Without this, a cell restored on startup / via Open-workspace (and an in-run
    // "Activate parked" onto a brand-new process) egresses on the user's REAL IP while
    // the UI still labels it proxied — and verifyProxy never ran to catch it. The
    // valid / specified-but-invalid / no-proxy split mirrors launch.
    const proxy = parked.proxy;
    if (proxy?.valid) {
        await ses.setProxy({proxyRules: proxyRulesFor(proxy, getSettings().proxyFallbackDirect)});
        rememberProxyCreds(partition, proxy);
    } else if (proxy?.raw && proxy.raw.trim()) {
        // Proxy was specified but won't parse: fail closed, never the real IP.
        await ses.setProxy(FAILCLOSED_PROXY);
    }
    // The setProxy await yields; if the slot was closed or re-claimed (another
    // remount/launch) meanwhile, abort and re-park so the cell isn't lost — the
    // user's newer action owns this slot now (CONC-1/CONC-2/CONC-3).
    if (!mainWindow || slotSuperseded(targetSlotIndex, token)) {
        parkedCells.set(partition, parked);
        pushParkedTray();
        return;
    }

    const cell = createCellView(
        ses,
        partition,
        targetSlotIndex,
        parked.persistent,
        parked.proxy,
        parked.muted ?? false,
    );
    activeCells.set(targetSlotIndex, cell);
    wireCellEvents(cell);
    applySessionHardening(ses, cell.view.webContents, targetSlotIndex);

    const wc = cell.view.webContents;
    applyCellIdentity(wc, targetSlotIndex); // M-2/M-4/H-4: locale/timezone now, geo/language on dom-ready
    // Defense-in-depth: only ever load an http(s)/about:blank target, even though
    // restoreSessionFile already sanitized any imported url.
    const safeLastUrl = sanitizeWebUrl(parked.lastUrl, '');
    if (safeLastUrl) {
        pushCellStatus(cell, 'loading');
        wc.loadURL(safeLastUrl).catch(() => pushCellStatus(cell, 'dead'));
    } else {
        cell.status = 'idle';
    }
    // C-1: run leak detection on the restore path too. verifyProxy fetches the echo
    // through the cell's (now-proxied) session and compares the exit IP to the real
    // IP — without this call a restored cell that IS leaking would never be checked.
    verifyProxy(targetSlotIndex, ses);
    pushGridState();
    pushParkedTray();
}

function destroyAllActive(): void {
    for (const [, cell] of activeCells) {
        mainWindow?.contentView.removeChildView(cell.view);
        cell.view.webContents.close();
        disposeCellSession(cell.partition, cell.persistent);
    }
    activeCells.clear();
}

// ── Rendering emulation ───────────────────────────────────────────────────

// Device-metric emulation (enable/disableDeviceEmulation) hard-crashes the
// process when called on a WebContents that has no live render frame yet — i.e.
// a freshly created view before its first load. So we gate those calls on
// `frameReady` (set on the first `dom-ready`) and only `disable` the ones we
// actually `enabled` (`deviceEmulated`). The user-agent override has no such
// restriction and is set immediately, before the first request goes out.
const frameReady = new WeakSet<WebContents>();
const deviceEmulated = new WeakSet<WebContents>();
// Last-applied emulation params per cell, so a resize tick can skip the
// (expensive) enableDeviceEmulation call when nothing actually changed.
const lastEmuSig = new WeakMap<WebContents, string>();

function emulationUserAgent(mode: EmulationMode): string {
    return mode === 'mobile' ? MOBILE_UA : mode === 'desktop' ? DESKTOP_UA : '';
}

// Build the device-emulation parameters for a cell from the global emulation
// mode + viewport width + the cell's current pixel bounds. Mobile keeps its
// fixed device metric; otherwise a viewport width, if set, scales the page to fit
// the cell. Returns null when no emulation should be active.
function emulationParams(
    mode: EmulationMode,
    vw: number,
    b: Electron.Rectangle | null,
): Electron.Parameters | null {
    if (mode === 'mobile') {
        return {
            screenPosition: 'mobile',
            screenSize: {width: 390, height: 844}, // iPhone 14 Pro
            viewPosition: {x: 0, y: 0},
            deviceScaleFactor: 0, // 0 = use the device default
            viewSize: {width: 0, height: 0},
            scale: 1,
        };
    }
    if (b) {
        const vp = computeViewportEmulation(vw, b.width, b.height);
        if (vp) {
            return {
                screenPosition: 'desktop',
                screenSize: {width: vp.width, height: vp.height},
                viewPosition: {x: 0, y: 0},
                deviceScaleFactor: 0, // 0 = use the device default
                viewSize: {width: 0, height: 0},
                scale: vp.scale,
            };
        }
    }
    return null;
}

// Apply (or clear) device-metric emulation for one cell at its current bounds.
// No-op until the frame is ready — enable/disableDeviceEmulation crash on a WC
// with no committed render frame. Re-applied from `dom-ready` (wireEmulation)
// and on every relayout (layoutAllCells), so the scale tracks cell resizes.
function syncCellEmulation(
    wc: WebContents,
    b: Electron.Rectangle | null,
    slotIndex: number,
): void {
    if (wc.isDestroyed()) return;
    const ov = cellOverrides.get(slotIndex);
    // Page zoom — safe regardless of frame state.
    try {
        wc.setZoomFactor(ov?.zoomFactor ?? 1);
    } catch {
        /* zoom unsupported in this state — ignore */
    }
    if (!frameReady.has(wc)) return;
    // Per-cell viewport + device override the global defaults (undefined = inherit).
    const vw = ov?.viewportWidth ?? viewportWidth;
    const p = emulationParams(effectiveDevice(slotIndex), vw, b);
    if (p) {
        // Only re-emulate when the computed params changed (a drag fires
        // layoutAllCells every ~8 ms; most ticks don't change the size class).
        const sig = JSON.stringify(p);
        if (lastEmuSig.get(wc) !== sig) {
            wc.enableDeviceEmulation(p);
            deviceEmulated.add(wc);
            lastEmuSig.set(wc, sig);
        }
    } else if (deviceEmulated.has(wc)) {
        wc.disableDeviceEmulation();
        deviceEmulated.delete(wc);
        lastEmuSig.delete(wc);
    }
}

// M-3: override navigator.userAgentData in the cell so it agrees with the emulated
// UA (mobile=Safari → none; desktop=Chrome/Windows → matching). Needs a live frame;
// re-injected per navigation (the page context resets). The Sec-CH-UA* REQUEST
// headers are aligned separately in applySessionHardening's onBeforeSendHeaders.
function applyClientHints(wc: WebContents, slotIndex: number): void {
    if (wc.isDestroyed() || !frameReady.has(wc)) return;
    const src = buildClientHintsInjection(effectiveDevice(slotIndex));
    if (!src) return;
    void wc.executeJavaScript(src, true).catch(() => { /* page navigated mid-inject */ });
}

// Call once per freshly created cell WebContents: sets the initial UA and
// defers device metrics until the first frame commits.
function wireEmulation(wc: WebContents, slotIndex: number): void {
    wc.setUserAgent(emulationUserAgent(effectiveDevice(slotIndex)));
    // Keep popups inside the cell: a target=_blank / window.open (e.g. a search
    // result) navigates this same cell instead of spawning a stray native
    // window. Everything stays proxied and inside the grid. M-9: route the popup
    // URL through the SAME sanitizeWebUrl allow-list every other loadURL uses,
    // instead of a looser inline regex.
    wc.setWindowOpenHandler(({url}) => {
        const safe = sanitizeWebUrl(url, '');
        if (safe) wc.loadURL(safe).catch(() => {});
        return {action: 'deny'};
    });
    // M-9: re-check the scheme allow-list on a loaded page's OWN top-level
    // navigations (link click, location.href=, meta-refresh) too — block anything
    // that isn't http(s)/about:blank rather than trusting the page post-load.
    wc.on('will-navigate', (e, url) => {
        if (!isSafeWebUrl(url)) e.preventDefault();
    });
    wc.on('dom-ready', () => {
        // dom-ready can fire during teardown; bail before touching wc or computing
        // layout (getCellViewBounds → getSlotRects) on a gone window.
        if (wc.isDestroyed()) return;
        frameReady.add(wc);
        syncCellEmulation(wc, getCellViewBounds(slotIndex), slotIndex);
        void applyCellIdentity(wc, slotIndex); // M-2/M-4/H-4: re-assert geo/locale/timezone/language per navigation
        applyClientHints(wc, slotIndex); // M-3: keep navigator.userAgentData consistent with the emulated UA
        if (mirrorMode) sendAgentStateTo(wc, slotIndex); // re-arm the mirror agent
    });
}

// Re-apply UA to every live cell after a mode change, then relayout so device
// metrics (which depend on each cell's bounds) are recomputed in one place.
function applyEmulationToAll(): void {
    for (const cell of activeCells.values()) {
        if (!cell.view.webContents.isDestroyed())
            // A cell with a device override keeps its own UA, not the global one.
            cell.view.webContents.setUserAgent(emulationUserAgent(effectiveDevice(cell.slotIndex)));
    }
    layoutAllCells();
}

// ── Mirror / Co-pilot mode ──────────────────────────────────────────────────
// One leader cell drives the others. The renderer paints the leader highlight /
// follower badges / mode banner; nav actions broadcast to every live cell; and
// the cell agents stream the leader's cursor for a gliding ghost on each
// follower.

/** Reverse-lookup the slot index for a cell's webContents (agent IPC sender). */
function slotForWebContents(wc: WebContents): number | null {
    for (const cell of activeCells.values()) {
        if (cell.view.webContents === wc) return cell.slotIndex;
    }
    return null;
}

/** Pick a sensible leader: the hovered live cell, else the lowest live slot. */
function defaultLeaderSlot(): number | null {
    if (lastCellHover !== null && activeCells.has(lastCellHover)) return lastCellHover;
    const slots = Array.from(activeCells.keys()).sort((a, b) => a - b);
    return slots.length ? slots[0] : null;
}

/** The role payload for one cell's agent (main owns the leader truth). */
function agentStateFor(slotIndex: number): MirrorAgentState {
    return {
        enabled: mirrorMode,
        isLeader: mirrorMode && slotIndex === mirrorLeaderSlot,
    };
}

/** Push the current role to one cell's agent (used on dom-ready / READY ping). */
function sendAgentStateTo(wc: WebContents, slotIndex: number): void {
    if (wc.isDestroyed()) return;
    wc.send(IPC.MIRROR_AGENT_STATE, agentStateFor(slotIndex));
}

/** Push mode + leader to the renderer (UI) and to every cell agent (role). */
function pushMirrorState(): void {
    safeSend(IPC.MIRROR_STATE, {
        enabled: mirrorMode,
        leaderSlot: mirrorLeaderSlot,
    } as MirrorStatePayload);
    for (const cell of activeCells.values()) {
        sendAgentStateTo(cell.view.webContents, cell.slotIndex);
    }
}

/** Keep the leader valid as cells come and go; exit cleanly if too few remain. */
function reconcileMirrorLeader(): void {
    if (!mirrorMode) return;
    // Mirroring needs a leader + at least one follower — drop below two live
    // cells and we exit the mode rather than sit in a useless state.
    if (activeCells.size < 2) {
        setMirrorMode(false);
        return;
    }
    if (mirrorLeaderSlot === null || !activeCells.has(mirrorLeaderSlot)) {
        mirrorLeaderSlot = defaultLeaderSlot();
        pushMirrorState();
    }
}

function setMirrorMode(enabled: boolean): void {
    mirrorMode = enabled;
    mirrorLeaderSlot = enabled ? defaultLeaderSlot() : null;
    pushMirrorState();
}

function setMirrorLeader(slotIndex: number): void {
    if (!mirrorMode || !activeCells.has(slotIndex)) return;
    mirrorLeaderSlot = slotIndex;
    pushMirrorState();
}

/** Apply a nav action to every live cell (mirror-mode broadcast). */
function mirrorBroadcastNav(args: MirrorNavArgs): void {
    for (const cell of activeCells.values()) {
        const wc = cell.view.webContents;
        if (wc.isDestroyed()) continue;
        try {
            switch (args.action) {
                case 'back':
                    if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
                    break;
                case 'forward':
                    if (wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
                    break;
                case 'reload':
                    wc.reload();
                    break;
                case 'load-url':
                    if (args.url) wc.loadURL(args.url).catch(() => {});
                    break;
            }
        } catch {
            /* a cell mid-teardown can throw — skip it */
        }
    }
}

/**
 * Relay an interaction sample from the leader agent to every follower agent on
 * the given channel. Shared by the cursor and scroll streams — same plumbing,
 * different payload: verify the sender is the leader, then fan out to followers.
 */
function relayLeaderStream(
    sender: WebContents,
    channel: string,
    sample: unknown,
): void {
    if (!mirrorMode || mirrorLeaderSlot === null) return;
    if (slotForWebContents(sender) !== mirrorLeaderSlot) return; // ignore non-leader
    for (const cell of activeCells.values()) {
        if (cell.slotIndex === mirrorLeaderSlot) continue; // don't echo to the leader
        const wc = cell.view.webContents;
        if (wc.isDestroyed()) continue;
        wc.send(channel, sample);
    }
}

/**
 * Deliver a *trusted* click into a follower at its own resolved pixel point.
 * sendInputEvent is a main-only, coordinate-based API whose events carry
 * `isTrusted: true`, so sites that ignore synthetic `.click()` still react.
 * Only followers receive injected clicks; the leader clicks for real.
 */
function deliverTrustedClick(wc: WebContents, d: MirrorClickDeliver): void {
    if (wc.isDestroyed()) return;
    const base = {
        x: Math.round(d.x),
        y: Math.round(d.y),
        button: d.button,
        clickCount: d.clickCount || 1,
    } as const;
    try {
        wc.sendInputEvent({type: 'mouseDown', ...base});
        wc.sendInputEvent({type: 'mouseUp', ...base});
    } catch {
        /* view torn down mid-deliver — skip */
    }
}

/**
 * Deliver a *trusted* keystroke into a follower — keyDown, a `char` for printable
 * keys (so text actually enters the field), then keyUp. `keyCode` takes the DOM
 * key value ('a', 'Enter', 'Backspace', ' ', …).
 */
function deliverTrustedKey(wc: WebContents, d: MirrorKeyDeliver): void {
    if (wc.isDestroyed()) return;
    const mods = d.modifiers;
    try {
        wc.sendInputEvent({type: 'keyDown', keyCode: d.key, modifiers: mods});
        if (d.key.length === 1) {
            wc.sendInputEvent({type: 'char', keyCode: d.key, modifiers: mods});
        }
        wc.sendInputEvent({type: 'keyUp', keyCode: d.key, modifiers: mods});
    } catch {
        /* view torn down mid-deliver — skip */
    }
}

// ── Location override ─────────────────────────────────────────────────────────
// Spoof the browser's Geolocation API + Accept-Language to a chosen city, so
// every cell "appears" elsewhere. This is the *browser* location signal only —
// IP-based geolocation still follows each cell's proxy exit IP.


// ── Stats polling ─────────────────────────────────────────────────────────

let statsIntervalId: ReturnType<typeof setInterval> | null = null;

let memWarnActive = false; // true while RAM is over the warning threshold

function startStatsPolling(): void {
    if (statsIntervalId) return;
    statsIntervalId = setInterval(() => {
        const metrics = app.getAppMetrics();
        const cpuPercent = metrics.reduce(
            (s, m) => s + m.cpu.percentCPUUsage,
            0,
        );
        const ramMb =
            metrics.reduce((s, m) => s + m.memory.workingSetSize, 0) / 1024;
        safeSend(IPC.STATS_UPDATE, {
            cpuPercent,
            ramMb,
        } as StatsPayload);

        // RAM warning: alert once when app RAM crosses the user's threshold;
        // re-arm only after it drops well under (hysteresis, so it doesn't spam).
        const warnMb = getSettings().memRamWarnMb;
        if (warnMb > 0 && ramMb >= warnMb) {
            if (!memWarnActive) {
                memWarnActive = true;
                safeSend(IPC.MEM_WARNING, {
                    ramMb: Math.round(ramMb),
                    thresholdMb: warnMb,
                } as MemWarningPayload);
            }
        } else if (ramMb < warnMb * 0.9) {
            memWarnActive = false;
        }

        // Soft RAM-budget / system-pressure governor (this 2s tick).
        governorPressureTick(ramMb);

        // Per-cell stats: map each cell's OS process to its metrics. Cells that
        // share a renderer process report that process's totals (Chromium may
        // coalesce processes), which is the honest figure for that process.
        const byPid = new Map(metrics.map((m) => [m.pid, m]));
        const cellStats: CellStat[] = [];
        for (const cell of activeCells.values()) {
            const wc = cell.view.webContents;
            if (wc.isDestroyed()) continue;
            let pid = 0;
            try {
                pid = wc.getOSProcessId();
            } catch {
                continue;
            }
            const m = byPid.get(pid);
            if (!m) continue;
            cellStats.push({
                slotIndex: cell.slotIndex,
                ramMb: m.memory.workingSetSize / 1024,
                cpuPercent: m.cpu.percentCPUUsage,
            });
        }
        safeSend(IPC.CELL_STATS_UPDATE, {
            stats: cellStats,
        } as CellStatsPayload);
    }, 2000);
}

// ── Save / Load ───────────────────────────────────────────────────────────

// Serialize the current grid + cells into a SessionFile. Shared by file-based
// Save (saveSession) and the in-app named workspaces.
// A proxy serialized WITH its password (re-hydrated from the keychain) for the
// "include passwords" export option — the raw line carries `user:pass@host:port` so
// the file opens elsewhere with no re-entry. SECURITY: writes the secret in cleartext.
function proxyWithPassword(proxy: ProxyConfig | undefined): ProxyConfig | undefined {
    if (!proxy) return proxy;
    const p: ProxyConfig = {...proxy};
    resolveProxyCreds(p); // fill p.password from the keychain (mutates p)
    if (!p.username) return p; // credential-less proxy — nothing to embed
    const scheme = p.scheme ? `${p.scheme}://` : '';
    const auth = `${p.username}${p.password ? ':' + p.password : ''}@`;
    return {...p, raw: `${scheme}${auth}${p.host}:${p.port}`};
}

function buildSessionFile(opts?: {includePasswords?: boolean}): SessionFile {
    // Passwords are stripped (keychain-only) by default; the export-with-selection
    // path opts in. serialize() picks the right proxy shape per cell.
    const serializeProxy = opts?.includePasswords ? proxyWithPassword : redactProxy;
    const cells: SessionFile['cells'] = [
        ...Array.from(activeCells.values()).map((c) => ({
            id: `cell-${c.slotIndex}`,
            slotIndex: c.slotIndex,
            state: 'live' as CellState,
            partition: c.partition,
            persistent: c.persistent,
            // Never write the password/cred-bearing raw to disk; the secret lives
            // in the OS keychain, re-hydrated by host:port:user on restore.
            proxy: serializeProxy(c.proxy),
            url: c.view.webContents.getURL() || undefined,
            // Per-cell display name (inline rename + frozen position default) so the
            // grid/table names survive save/restore.
            label: labelBySlot.get(c.slotIndex),
            defaultName: defaultLabelBySlot.get(c.slotIndex),
            muted: c.muted || undefined,
            override: cellOverrides.get(c.slotIndex),
            locationOverride: cellLocationOverride.get(c.slotIndex), // M-13
        })),
        ...Array.from(parkedCells.values()).map((p) => ({
            id: `cell-${p.originalSlotIndex}`,
            slotIndex: p.originalSlotIndex,
            state: 'parked' as CellState,
            partition: p.partition,
            persistent: p.persistent,
            proxy: serializeProxy(p.proxy),
            url: p.lastUrl,
            // Persist WHY it was parked so a manually-parked cell comes back parked
            // (with its reason); live cells carry no reason and reopen live.
            parkReason: p.reason,
            parkDetail: p.detail,
            label: labelBySlot.get(p.originalSlotIndex),
            defaultName: defaultLabelBySlot.get(p.originalSlotIndex),
            override: cellOverrides.get(p.originalSlotIndex),
            locationOverride: cellLocationOverride.get(p.originalSlotIndex), // M-13
        })),
    ];
    return {
        version: 2,
        layout: {columnWeights, rowWeights, gap},
        mobileEmulation: emulationMode === 'mobile',
        // The view/table chrome state, so opening this file reproduces the layout.
        ui: latestUiState,
        // Tier-1 (behavioral) settings travel; machine-resource settings stay local.
        settings: tier1Settings(getSettings()),
        cells,
    };
}

// Structural validation of a parsed session file. Run BEFORE any live state is
// mutated: a malformed version:1 file (e.g. layout:null) used to pass the bare
// version check, then throw while indexing file.layout AFTER destroyAllActive()
// had already wiped the working grid — silent data loss with no undo.
function isValidSessionFile(file: unknown): file is SessionFile {
    if (!file || typeof file !== 'object') return false;
    const f = file as Record<string, unknown>;
    if (f.version !== 1 && f.version !== 2) return false;
    const layout = f.layout as Record<string, unknown> | null;
    if (!layout || typeof layout !== 'object') return false;
    const positiveFiniteArray = (v: unknown): boolean =>
        Array.isArray(v) && v.length > 0 &&
        v.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0);
    if (!positiveFiniteArray(layout.columnWeights) || !positiveFiniteArray(layout.rowWeights)) return false;
    // Clamp the grid: reject a hostile/garbage file claiming a grid bigger than the
    // app supports (matches the GRID_SET_SIZE 30×20 bound) before it mints that many
    // sessions/views.
    if ((layout.columnWeights as unknown[]).length > 30 || (layout.rowWeights as unknown[]).length > 20) return false;
    if (!Array.isArray(f.cells)) return false;
    return true;
}

/** Coerce a (possibly legacy / untrusted) saved park reason to a current one.
 *  Old files used a now-removed 'restored' reason; anything not a real governor
 *  reason falls back to 'manual' (the user is the only non-governor parker). */
function normalizeParkReason(r: unknown): ParkReason {
    return r === 'governor-cap' || r === 'governor-pressure' ? r : 'manual';
}

// Restore a SessionFile. Cells that were LIVE at save time reopen LIVE (relaunched
// immediately) — closing/reopening the app never parks. Cells that were PARKED
// come back parked, keeping their reason (manual / governor). Returns false
// (without touching live state) on an unsupported version OR a malformed file.
function restoreSessionFile(file: SessionFile): boolean {
    if (!isValidSessionFile(file)) return false;

    destroyAllActive();
    parkedCells.clear();
    sessionCredentials.clear();
    // Per-slot maps aren't tied to a view, so clear them explicitly before the restore
    // re-seeds them from the file (else stale state lingers on a reused slot).
    labelBySlot.clear();
    defaultLabelBySlot.clear();
    cellOverrides.clear();
    cellLocationOverride.clear(); // M-13
    verifiedCountryBySlot.clear();

    gridCols = file.layout.columnWeights.length;
    gridRows = file.layout.rowWeights.length;
    columnWeights = file.layout.columnWeights;
    rowWeights = file.layout.rowWeights;
    // Prefer the full render mode from ui.emulation (captures DESKTOP, which the
    // legacy boolean mobileEmulation can't represent); fall back to it for old files.
    const savedMode = file.ui?.emulation?.mode;
    emulationMode =
        savedMode === 'mobile' || savedMode === 'desktop' || savedMode === 'off'
            ? savedMode
            : file.mobileEmulation
              ? 'mobile'
              : 'off';
    // Restore the global viewport + location so they're authoritative on this side
    // too (the renderer re-applies them on reload, but cells relaunch from here).
    viewportWidth = clampViewportWidth(file.ui?.emulation?.viewportWidth ?? 0);
    const savedLoc = file.ui?.emulation?.locationId ?? null;
    locationId = findLocation(savedLoc) ? savedLoc : null;

    // Cells that were live become pending parked entries that relaunchRestoredCells
    // mounts immediately (so they never render as a parked card). Parked cells go
    // straight into the parked map and stay there.
    const toRelaunch: ParkedCell[] = [];
    // CONC-3: a malformed/hostile file can list two cells with the SAME slotIndex.
    // Without dedupe, both would later remount onto that slot (the second evicting
    // the first via claimSlot, or two parked entries colliding). Keep the FIRST
    // occurrence per slot and drop the rest at import.
    const seenSlots = new Set<number>();
    for (const c of file.cells) {
        if (c.state === 'empty') continue;
        // An imported cell is fully untrusted input. Drop a cell with a garbage slot
        // index rather than minting a `cell-undefined` partition.
        if (typeof c.slotIndex !== 'number' || !Number.isInteger(c.slotIndex) || c.slotIndex < 0)
            continue;
        if (seenSlots.has(c.slotIndex)) continue;
        seenSlots.add(c.slotIndex);
        // Migrate an old cleartext file's embedded password into the keychain, or
        // re-hydrate a redacted file's password from it.
        resolveProxyCreds(c.proxy);
        // Don't let an imported file force a disk-backed (`persist:`) session the
        // user never opted into: a non-persistent cell must not carry a persist:
        // partition. Remint to a fresh in-memory name in that case.
        let partition =
            typeof c.partition === 'string' && c.partition
                ? c.partition
                : `cell-${c.slotIndex}`;
        if (!c.persistent && /^persist:/i.test(partition)) partition = `cell-${c.slotIndex}`;
        // A shared file's `url` is loaded verbatim on remount; allow only
        // http(s)/about:blank, drop non-web schemes (file://, chrome://, …).
        const lastUrl = sanitizeWebUrl(c.url, '') || undefined;
        const wasParked = c.state === 'parked';
        const entry: ParkedCell = {
            partition,
            persistent: c.persistent,
            originalSlotIndex: c.slotIndex,
            lastUrl,
            proxy: c.proxy,
            reason: wasParked ? normalizeParkReason(c.parkReason) : 'manual',
            detail: wasParked ? c.parkDetail : undefined,
        };
        rememberProxyCreds(partition, c.proxy);
        // Re-seed the per-slot display names (inline rename + frozen position default)
        // so restored cells keep their names. Trimmed-empty → leave unset.
        if (typeof c.label === 'string' && c.label.trim()) labelBySlot.set(c.slotIndex, c.label);
        if (typeof c.defaultName === 'string' && c.defaultName.trim())
            defaultLabelBySlot.set(c.slotIndex, c.defaultName);
        // Per-cell emulation override is a slot map remountCell reads on mount.
        if (c.override && typeof c.override === 'object') cellOverrides.set(c.slotIndex, c.override);
        // M-13: a per-cell location override, validated against the built-in list (an
        // untrusted file can't inject an unknown id) — absent ⇒ the cell auto-matches.
        if (typeof c.locationOverride === 'string' && findLocation(c.locationOverride))
            cellLocationOverride.set(c.slotIndex, c.locationOverride);
        // Mute rides on the entry; remountCell applies it once the webContents exists.
        if (c.muted === true) entry.muted = true;
        if (wasParked) parkedCells.set(partition, entry);
        else toRelaunch.push(entry);
    }

    pushGridState();
    pushParkedTray();
    // If the restored file came from another machine (shared workspace), some
    // proxies will have a username but no keychain password; tell the renderer so
    // it can prompt to re-enter them. Empty list ⇒ the renderer shows nothing.
    safeSend(IPC.PROXY_MISSING_CREDS_PUSH, collectMissingCreds());
    // Reopen the cells that were live, immediately (staggered so we don't spawn
    // every native view at once). Fire-and-forget: a slow load must not block the
    // restore from returning. The governor still applies once they settle.
    void relaunchRestoredCells(toRelaunch);
    return true;
}

/** Remount the restored-live cells in waves (mirrors the batch-launch concurrency/
 *  delay), then let the governor cap the result — so reopening the app honours the
 *  awake-cell cap exactly like a fresh batch launch would. Each cell is seeded into
 *  the parked map only at the moment it's remounted, so it never flashes a parked
 *  card on the way to live. */
async function relaunchRestoredCells(specs: ParkedCell[]): Promise<void> {
    if (specs.length === 0) return;
    const s = getSettings();
    const concurrency = Math.max(1, s.launchConcurrency);
    const delayMs = Math.max(0, s.launchDelayMs);
    for (let i = 0; i < specs.length; i += concurrency) {
        const wave = specs.slice(i, i + concurrency);
        await Promise.all(
            wave.map((entry) => {
                parkedCells.set(entry.partition, entry);
                return remountCell(entry.partition, entry.originalSlotIndex);
            }),
        );
        if (i + concurrency < specs.length && delayMs > 0) {
            await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
        }
    }
    enforceMemGovernor(); // park the excess once the restored batch settles
}

/** Live/parked proxies usable but missing their password (shared-workspace import). */
function collectMissingCreds(): ProxyCredNeed[] {
    const seen = new Set<string>();
    const out: ProxyCredNeed[] = [];
    const consider = (proxy?: ProxyConfig): void => {
        if (!proxyNeedsCred(proxy) || !proxy?.username) return;
        const key = `${proxy.host}:${proxy.port}:${proxy.username}`;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({host: proxy.host, port: proxy.port, username: proxy.username});
    };
    for (const c of activeCells.values()) consider(c.proxy);
    for (const p of parkedCells.values()) consider(p.proxy);
    return out;
}

// ── Auto-restore ──────────────────────────────────────────────────────────────

// Synchronously snapshot the current arrangement to `last-session.json` so it
// survives quit. Called from the window 'close' handler (alongside the window
// geometry flush). Best-effort: a failed write must never block the quit.
function persistLastSession(): void {
    try {
        writeFileSync(
            lastSessionPath(),
            JSON.stringify(buildSessionFile(), null, 2),
            'utf-8',
        );
    } catch {
        // ignore — auto-restore is a convenience, not a guarantee
    }
}

// Read the on-disk last-session snapshot (auto-saved on close), or null when the
// setting is off / there's nothing to restore. The renderer pulls this on mount
// and restores via restoreSessionFile — cells that were live reopen **live**
// (relaunched immediately), and only cells the user had manually parked (or the
// governor parked) come back parked. Reopening the app never parks on its own.
function readLastSession(): SessionFile | null {
    if (!getSettings().restoreOnStartup) return null;
    const p = lastSessionPath();
    if (!existsSync(p)) return null;
    try {
        return JSON.parse(readFileSync(p, 'utf-8')) as SessionFile;
    } catch {
        return null; // corrupt/old snapshot — start clean rather than crash
    }
}

// The file the current workspace is bound to (set by Save As / Open). Standard
// desktop document state: Save writes here silently, Save As rebinds it, New
// session clears it (so the next Save prompts).
let currentWorkspacePath: string | null = null;

// Save (Ctrl+S): write the whole workspace to the bound file (full, lossless). The
// first time (no bound file yet) it routes to the Save As field-selection dialog.
async function saveSession(): Promise<void> {
    if (!mainWindow) return;
    if (!currentWorkspacePath) {
        safeSend(IPC.OPEN_SAVE_WORKSPACE_AS);
        return;
    }
    // Surface write failures (disk full / read-only / bad path) instead of letting
    // the invoke reject silently — the user could otherwise believe it saved when
    // it did not. The in-memory grid is untouched by save: no data loss.
    try {
        await writeFile(currentWorkspacePath, JSON.stringify(buildSessionFile(), null, 2), 'utf-8');
    } catch (err) {
        dialog.showErrorBox(
            'Save failed',
            `Could not save the workspace file:\n${err instanceof Error ? err.message : String(err)}`,
        );
    }
}

// Save As (Ctrl+Shift+S): always prompt for a path, write the whole workspace,
// and bind the current file to it. First Save routes here too.
async function saveSessionAs(): Promise<void> {
    if (!mainWindow) return;

    // Non-lossy warning if parked cells exist — shown on the explicit dialog path
    // (Save As / first Save), not on silent re-saves of a bound file.
    if (parkedCells.size > 0) {
        const n = parkedCells.size;
        const resp = dialog.showMessageBoxSync(mainWindow, {
            type: 'question',
            message: `${n} parked cell${n !== 1 ? 's' : ''} will be saved as parked. Continue?`,
            buttons: ['Continue', 'Cancel'],
            defaultId: 0,
            cancelId: 1,
        });
        if (resp === 1) return;
    }

    const dir = sessionsDir();
    await mkdir(dir, {recursive: true});

    const {filePath} = await dialog.showSaveDialog(mainWindow, {
        title: 'Save Workspace As',
        defaultPath: currentWorkspacePath ?? join(dir, 'workspace.json'),
        filters: [{name: 'Panoptly Workspace', extensions: ['json']}],
    });
    if (!filePath) return;

    try {
        await writeFile(filePath, JSON.stringify(buildSessionFile(), null, 2), 'utf-8');
        currentWorkspacePath = filePath;
    } catch (err) {
        dialog.showErrorBox(
            'Save failed',
            `Could not save the workspace file:\n${err instanceof Error ? err.message : String(err)}`,
        );
    }
}

// Save As with the per-field selection from the dialog: same path-binding as Save As,
// but only the ticked fields travel (and passwords are embedded only when opted in).
async function saveSessionAsSelection(selection: WorkspaceExportSelection): Promise<void> {
    if (!mainWindow) return;
    if (parkedCells.size > 0) {
        const n = parkedCells.size;
        const resp = dialog.showMessageBoxSync(mainWindow, {
            type: 'question',
            message: `${n} parked cell${n !== 1 ? 's' : ''} will be saved as parked. Continue?`,
            buttons: ['Continue', 'Cancel'],
            defaultId: 0,
            cancelId: 1,
        });
        if (resp === 1) return;
    }
    const dir = sessionsDir();
    await mkdir(dir, {recursive: true});
    const {filePath} = await dialog.showSaveDialog(mainWindow, {
        title: 'Save Workspace As',
        defaultPath: currentWorkspacePath ?? join(dir, 'workspace.json'),
        filters: [{name: 'Panoptly Workspace', extensions: ['json']}],
    });
    if (!filePath) return;
    try {
        const file = applyWorkspaceSelection(buildSessionFile({includePasswords: selection.passwords}), selection);
        await writeFile(filePath, JSON.stringify(file, null, 2), 'utf-8');
        currentWorkspacePath = filePath;
    } catch (err) {
        dialog.showErrorBox(
            'Save failed',
            `Could not save the workspace file:\n${err instanceof Error ? err.message : String(err)}`,
        );
    }
}

// Export the current arrangement as a shareable *.panoptly-workspace.json file.
// Proxy passwords were already stripped upstream, so no export carries a secret.
// Same surfaced-error handling as saveSession. Two entry points: a legacy `preset`
// (back-compat IPC) and a per-field `selection` (the Export Workspace modal).
// Neither rebinds the current Save file — an export is a copy.
async function writeWorkspaceExport(data: SessionFile): Promise<void> {
    if (!mainWindow) return;
    const dir = sessionsDir();
    await mkdir(dir, {recursive: true});
    const {filePath} = await dialog.showSaveDialog(mainWindow, {
        title: 'Export Workspace',
        defaultPath: join(dir, `workspace.${WORKSPACE_EXT}`),
        filters: [{name: 'Panoptly Workspace', extensions: ['json']}],
    });
    if (!filePath) return;
    try {
        await writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
        dialog.showErrorBox(
            'Export failed',
            `Could not export the workspace:\n${err instanceof Error ? err.message : String(err)}`,
        );
    }
}

async function exportWorkspace(preset: ExportPreset): Promise<void> {
    await writeWorkspaceExport(applyExportPreset(buildSessionFile(), preset));
}

async function exportWorkspaceSelection(selection: WorkspaceExportSelection): Promise<void> {
    // Passwords are gated at build time (re-hydrated from the keychain only when the
    // user opted in); applyWorkspaceSelection then strips the other unticked fields.
    const file = buildSessionFile({includePasswords: selection.passwords});
    await writeWorkspaceExport(applyWorkspaceSelection(file, selection));
}

async function loadSession(): Promise<void> {
    if (!mainWindow) return;

    const {filePaths} = await dialog.showOpenDialog(mainWindow, {
        title: 'Open Workspace',
        defaultPath: sessionsDir(),
        filters: [{name: 'Panoptly Workspace', extensions: ['json']}],
        properties: ['openFile'],
    });
    if (!filePaths || filePaths.length === 0) return;

    // Guard the read + parse: a truncated/corrupt .json would otherwise throw an
    // uncaught error and reject the SESSION_LOAD invoke with no user feedback.
    let file: SessionFile;
    try {
        file = JSON.parse(await readFile(filePaths[0], 'utf-8')) as SessionFile;
    } catch {
        dialog.showErrorBox('Load failed', 'The session file could not be read or is not valid JSON.');
        return;
    }
    if (!restoreSessionFile(file)) {
        dialog.showErrorBox('Load failed', 'The session file is invalid or uses an unsupported version.');
        return;
    }
    // Bind the opened file so a subsequent Save (Ctrl+S) writes back to it.
    currentWorkspacePath = filePaths[0];
    // Cascade the file's Tier-1 (behavioral) settings over the app defaults; the
    // machine-resource settings (governor RAM limits, restore-on-startup, onboarding)
    // are stripped, so they stay local. Apply BEFORE the UI reload so it picks them up.
    const incoming = restorableSettings(file.settings);
    if (Object.keys(incoming).length > 0) {
        setSettings(incoming);
        enforceMemGovernor();
        layoutAllCells(); // density may have changed the chrome/footer insets
    }
    // Apply the opened file's view/table layout — the renderer writes it into its UI
    // state so the window reproduces how the workspace was left. (Auto-restore on
    // startup doesn't need this: the renderer's own localStorage already holds it.)
    if (file.ui && typeof file.ui === 'object') safeSend(IPC.UI_STATE_APPLY, file.ui);
}

// ── Window ────────────────────────────────────────────────────────────────

/** Show the in-app user guide — the renderer opens it as an overlay dialog. */
function showHelp(): void {
    safeSend('show-help');
}

let appMenu: Electron.Menu | null = null;
let cellHoverInterval: ReturnType<typeof setInterval> | null = null;
let lastCellHover: number | null = -1; // -1 = uninitialized, null = no cell, n = slot index

// Pause the 20 Hz hover poll while the window is blurred/minimised (it can't be
// hovered then), and resume on focus/restore. Idempotent start; safe stop.
function stopCellHoverPolling(): void {
    if (cellHoverInterval) {
        clearInterval(cellHoverInterval);
        cellHoverInterval = null;
    }
}

function startCellHoverPolling(): void {
    if (cellHoverInterval) return; // already running
    cellHoverInterval = setInterval(() => {
        if (!mainWindow) return;
        const cursor = screen.getCursorScreenPoint();
        const [wx, wy] = mainWindow.getPosition();
        const [, wh] = mainWindow.getSize();
        const relX = cursor.x - wx;
        const relY = cursor.y - wy - CHROME_HEIGHT - panelHeight;
        // Only check within the window bounds
        if (relX < 0 || relY < 0 || cursor.x - wx > wh) {
            // crude bound check
            if (lastCellHover !== null) {
                lastCellHover = null;
                safeSend(IPC.CELL_HOVER, {slotIndex: null});
            }
            return;
        }
        const rects = getSlotRects();
        const order = cellOrder();
        let found: number | null = null;
        for (let i = 0; i < rects.length; i++) {
            const r = rects[i];
            if (!r.visible) continue; // off-page / scrolled-off cells aren't hoverable
            if (
                relX >= r.x &&
                relX < r.x + r.width &&
                relY >= r.y &&
                relY < r.y + r.height
            ) {
                // rects are display positions — map back to the cell's slot index.
                found = order[i] ?? null;
                break;
            }
        }
        if (found !== lastCellHover) {
            lastCellHover = found;
            safeSend(IPC.CELL_HOVER, {slotIndex: found});
        }
    }, 50);
}

/** True if saved bounds intersect any connected display (avoids off-screen restore). */
function boundsVisible(b: WindowBounds): boolean {
    return screen.getAllDisplays().some((d) => {
        const wa = d.workArea;
        return (
            b.x < wa.x + wa.width &&
            b.x + b.width > wa.x &&
            b.y < wa.y + wa.height &&
            b.y + b.height > wa.y
        );
    });
}

function createWindow(): void {
    const savedWindow = loadWindowState();
    const winOpts: Electron.BrowserWindowConstructorOptions = {
        width: savedWindow.bounds?.width ?? 1400,
        height: savedWindow.bounds?.height ?? 900,
        // A floor so the top chrome (toolbar · status · stats · the frameless
        // min/max/close controls) can't be squeezed off the right edge.
        minWidth: 820,
        minHeight: 520,
        title: 'Panoptly',
        frame: false,
        // Start hidden and paint the dark app background so launch shows no white
        // flash; the window is revealed on `ready-to-show` (see below), by which
        // point the renderer has painted its splash.
        show: false,
        backgroundColor: '#141414',
        // NOTE: native Mica (`backgroundMaterial: 'mica'`) is intentionally not
        // enabled. It needs Windows 11 22H2+ (no-op on the current Win10 dev
        // target) and a transparent window, which repaints poorly behind the
        // native WebContentsView cells. Revisit once a Win11 target and
        // translucent app surfaces are validated end-to-end.
        webPreferences: {
            preload: join(__dirname, '../preload/index.js'),
            contextIsolation: true,
            nodeIntegration: false,
        },
    };
    // Restore position only if it lands on a connected display.
    if (savedWindow.bounds && boundsVisible(savedWindow.bounds)) {
        winOpts.x = savedWindow.bounds.x;
        winOpts.y = savedWindow.bounds.y;
    }
    mainWindow = new BrowserWindow(winOpts);
    if (savedWindow.maximized) mainWindow.maximize();
    // Reveal only once the first frame is painted — avoids the blank/white flash
    // while the renderer bundle loads. The renderer shows a splash until React mounts.
    mainWindow.once('ready-to-show', () => mainWindow?.show());
    // Dev convenience: open the main-window DevTools when launched with the
    // `--dev-tools` flag or the PANOPTLY_DEVTOOLS env var. Detached so the panel
    // doesn't shrink the content area or overlap the native WebContentsView cells.
    if (process.argv.includes('--dev-tools') || process.env['PANOPTLY_DEVTOOLS']) {
        mainWindow.webContents.once('did-finish-load', () =>
            mainWindow?.webContents.openDevTools({mode: 'detach'}),
        );
    }
    if (process.env['ELECTRON_RENDERER_URL']) {
        mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
    } else {
        // Production only: send a restrictive CSP on the renderer's (default)
        // session. Dev uses the Vite dev server, which needs a looser policy for
        // HMR/eval, so we skip it there. The proxied browsers run on their own
        // partitioned sessions and are unaffected. The inline-bootstrap script is
        // allowed by a hash derived from the shipped index.html.
        const indexPath = join(__dirname, '../renderer/index.html');
        const csp = buildRendererCSP(readFileSync(indexPath, 'utf8'));
        mainWindow.webContents.session.webRequest.onHeadersReceived(
            (
                details: Electron.OnHeadersReceivedListenerDetails,
                cb: (response: Electron.HeadersReceivedResponse) => void,
            ) => {
                cb({
                    responseHeaders: {
                        ...details.responseHeaders,
                        'Content-Security-Policy': [csp],
                    },
                });
            },
        );
        mainWindow.loadFile(indexPath);
    }

    // Debounce resize: the native event fires at monitor refresh rate (60-144fps).
    // Each call does setBounds × N cells + IPC serialisation — far too often.
    // 8ms debounce keeps layout feeling instant while capping at ~125fps max.
    let resizeDebounce: ReturnType<typeof setTimeout> | null = null;
    const persistWindowBounds = (): void => {
        if (!mainWindow) return;
        setWindowState({
            bounds: mainWindow.getNormalBounds(),
            maximized: mainWindow.isMaximized(),
        });
    };

    mainWindow.on('resize', () => {
        if (resizeDebounce) clearTimeout(resizeDebounce);
        resizeDebounce = setTimeout(() => {
            layoutAllCells();
            pushGridState();
            resizeDebounce = null;
        }, 8);
        persistWindowBounds();
    });
    mainWindow.on('move', persistWindowBounds);

    mainWindow.on('maximize', () => {
        safeSend(IPC.WINDOW_MAXIMIZED_CHANGE, true);
        persistWindowBounds();
    });
    mainWindow.on('unmaximize', () => {
        safeSend(IPC.WINDOW_MAXIMIZED_CHANGE, false);
        persistWindowBounds();
    });
    mainWindow.on('enter-full-screen', () => { safeSend(IPC.WINDOW_FULLSCREEN_CHANGE, true); });
    mainWindow.on('leave-full-screen', () => { safeSend(IPC.WINDOW_FULLSCREEN_CHANGE, false); });

    // Synchronous final write so the last geometry survives quit.
    mainWindow.on('close', () => {
        persistWindowBounds();
        flushWindowState();
        persistLastSession(); // snapshot for next-launch auto-restore
    });

    startCellHoverPolling();
    // Suspend the hover poll when the window can't be hovered.
    mainWindow.on('blur', stopCellHoverPolling);
    mainWindow.on('focus', startCellHoverPolling);
    mainWindow.on('minimize', stopCellHoverPolling);
    mainWindow.on('restore', startCellHoverPolling);
    mainWindow.on('hide', stopCellHoverPolling);
    mainWindow.on('show', startCellHoverPolling);

    // Clear stats interval when window is closed to prevent dangling timers
    mainWindow.on('closed', () => {
        stopCellHoverPolling();
        if (statsIntervalId) {
            clearInterval(statsIntervalId);
            statsIntervalId = null;
        }
        if (resizeDebounce) {
            clearTimeout(resizeDebounce);
            resizeDebounce = null;
        }
        if (cellHoverInterval) {
            clearInterval(cellHoverInterval);
            cellHoverInterval = null;
        }
    });
    mainWindow.webContents.on('did-finish-load', () => {
        pushGridState();
        pushParkedTray();
        safeSend(IPC.EMULATION_MODE_STATE, {
            mode: emulationMode,
        } as EmulationModeStatePayload);
        safeSend(IPC.VIEWPORT_STATE, {
            width: viewportWidth,
        } as ViewportStatePayload);
        safeSend(IPC.LOCATION_STATE, {
            locationId,
        } as LocationStatePayload);
    });
    startStatsPolling();

    // Native application menu (File / Cells / Layout / View / Help). Mirrors the
    // renderer's own menus and owns the keyboard accelerators.
    const menu = Menu.buildFromTemplate([
        {
            label: 'File',
            // Driven from the shared menu-command source so the native menu can't
            // drift from the renderer File menu again. Standard document commands
            // (Save / Save As / Open) own the accelerators; the two modal exports
            // (Export Workspace / Export Results) are renderer dialogs, so the
            // native items just ask the renderer to open them.
            submenu: [
                {
                    label: FILE_MENU.save,
                    accelerator: FILE_MENU.saveAccelerator,
                    click: () => saveSession(),
                },
                {
                    label: FILE_MENU.saveAs,
                    accelerator: FILE_MENU.saveAsAccelerator,
                    // Open the field-selection dialog (renderer) in Save As mode; the
                    // dialog calls back saveWorkspaceAsSelection to prompt + write.
                    click: () => safeSend(IPC.OPEN_SAVE_WORKSPACE_AS),
                },
                {
                    label: FILE_MENU.exportWorkspace,
                    click: () => safeSend(IPC.OPEN_EXPORT_WORKSPACE),
                },
                {
                    label: FILE_MENU.openWorkspace,
                    accelerator: FILE_MENU.openAccelerator,
                    click: () => loadSession(),
                },
                {type: 'separator'},
                {
                    label: FILE_MENU.exportData,
                    click: () => safeSend(IPC.OPEN_EXPORT_RESULTS),
                },
                {
                    label: FILE_MENU.copyIps,
                    accelerator: FILE_MENU.copyIpsAccelerator,
                    click: () => safeSend(IPC.TRIGGER_EXPORT, COPY_IPS_TOKEN),
                },
                {type: 'separator'},
                // Settings lives in the File menu.
                {
                    label: 'Settings…',
                    accelerator: 'CmdOrCtrl+,',
                    click: () => {
                        safeSend(IPC.OPEN_SETTINGS);
                    },
                },
                {type: 'separator'},
                // Windows convention is "Exit"; keep the macOS "Quit AppName".
                process.platform === 'darwin' ? {role: 'quit'} : {role: 'quit', label: 'Exit'},
            ],
        },
        {
            // Bulk cell actions live under "Cells"; the grid-size presets are under
            // "Layout" below, so the menus match the renderer.
            label: 'Cells',
            submenu: [
                {
                    label: 'Verify all proxies',
                    accelerator: 'CmdOrCtrl+Shift+E',
                    click: async () => {
                        const promises: Promise<void>[] = [];
                        for (const cell of activeCells.values()) {
                            promises.push(
                                verifyProxy(
                                    cell.slotIndex,
                                    cell.view.webContents.session,
                                ),
                            );
                        }
                        await Promise.all(promises);
                    },
                },
                {
                    label: 'Reload all cells',
                    accelerator: 'CmdOrCtrl+Shift+R',
                    click: () => {
                        for (const cell of activeCells.values())
                            cell.view.webContents.reload();
                    },
                },
                {
                    label: 'Hard reload all cells',
                    accelerator: 'CmdOrCtrl+Shift+F5',
                    click: () => {
                        for (const cell of activeCells.values())
                            cell.view.webContents.reloadIgnoringCache();
                    },
                },
            ],
        },
        {
            label: 'Layout',
            submenu: [
                // Grid-size presets — kept here so keyboard-driven workflows can
                // pick a size from the native menu (with accelerators).
                {
                    label: '1×1 Grid',
                    accelerator: 'CmdOrCtrl+1',
                    click: () => {
                        gridCols = 1;
                        gridRows = 1;
                        columnWeights = defaultWeights(1);
                        rowWeights = defaultWeights(1);
                        layoutAllCells();
                        pushGridState();
                    },
                },
                {
                    label: '2×2 Grid (default)',
                    accelerator: 'CmdOrCtrl+2',
                    click: () => {
                        gridCols = 2;
                        gridRows = 2;
                        columnWeights = defaultWeights(2);
                        rowWeights = defaultWeights(2);
                        layoutAllCells();
                        pushGridState();
                    },
                },
                {
                    label: '3×4 Grid',
                    accelerator: 'CmdOrCtrl+3',
                    click: () => {
                        gridCols = 4;
                        gridRows = 3;
                        columnWeights = defaultWeights(4);
                        rowWeights = defaultWeights(3);
                        layoutAllCells();
                        pushGridState();
                    },
                },
                {
                    label: '5×6 Grid (bulk)',
                    accelerator: 'CmdOrCtrl+6',
                    click: () => {
                        gridCols = 6;
                        gridRows = 5;
                        columnWeights = defaultWeights(6);
                        rowWeights = defaultWeights(5);
                        layoutAllCells();
                        pushGridState();
                    },
                },
            ],
        },
        {
            label: 'View',
            submenu: [
                {
                    label: 'Proxy Labels',
                    click: () => {
                        safeSend(IPC.TOGGLE_PROXY_LABELS);
                    },
                },
                {type: 'separator'},
                {role: 'resetZoom'},
                {role: 'zoomIn'},
                {role: 'zoomOut'},
                {type: 'separator'},
                {role: 'togglefullscreen'},
                {role: 'toggleDevTools'},
            ],
        },
        {
            label: 'Help',
            submenu: [
                {
                    label: 'User Guide',
                    accelerator: 'F1',
                    click: () => showHelp(),
                },
            ],
        },
    ]);
    Menu.setApplicationMenu(menu);
    appMenu = menu;
}

// ── Window controls ───────────────────────────────────────────────────────

ipcMain.handle(IPC.WINDOW_MINIMIZE, () => mainWindow?.minimize());
ipcMain.handle(IPC.WINDOW_MAXIMIZE, () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
});
ipcMain.handle(IPC.WINDOW_TOGGLE_FULLSCREEN, () => {
    if (!mainWindow) return;
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
});
ipcMain.handle(IPC.WINDOW_CLOSE, () => mainWindow?.close());
ipcMain.handle(
    IPC.WINDOW_IS_MAXIMIZED,
    () => mainWindow?.isMaximized() ?? false,
);
ipcMain.handle(IPC.WINDOW_SHOW_MENU, (_e, menuName: string) => {
    if (!appMenu || !mainWindow) return;
    const item = appMenu.items.find((i) => i.label === menuName);
    if (item?.submenu) item.submenu.popup({window: mainWindow});
});

// ── IPC ───────────────────────────────────────────────────────────────────

ipcMain.handle(IPC.PING, () => 'pong from main');
ipcMain.handle(IPC.OPEN_HELP, () => showHelp());

// WebContentsViews always composite above the renderer; temporarily remove them
// so React popovers/dropdowns can be seen, then restore with correct bounds.
// Reference-counted: cells stay hidden until every caller has released (depth=0).
// This prevents race conditions where a closing dropdown's showCells() fires
// after a settings modal's hideCells(), causing cells to flash back on top.
let cellHideDepth = 0;
ipcMain.handle(IPC.CELLS_HIDE, (): void => {
    cellHideDepth++;
    if (cellHideDepth === 1 && mainWindow) {
        for (const cell of activeCells.values()) {
            mainWindow.contentView.removeChildView(cell.view);
        }
    }
});

ipcMain.handle(IPC.CELLS_SHOW, (): void => {
    cellHideDepth = Math.max(0, cellHideDepth - 1);
    if (cellHideDepth === 0 && mainWindow) {
        for (const cell of activeCells.values()) {
            mainWindow.contentView.addChildView(cell.view);
        }
        layoutAllCells(); // re-applies solo visibility/bounds
    }
});

function pushSoloState(): void {
    safeSend(IPC.CELL_SOLO_STATE, {slotIndex: soloedSlot});
}

/** Reset solo if the expanded cell is no longer live (closed/parked). */
function clearSoloIfGone(): void {
    if (soloedSlot !== null && !activeCells.has(soloedSlot)) {
        soloedSlot = null;
        pushSoloState();
    }
}

ipcMain.handle(IPC.CELL_OPEN_DEVTOOLS, (_e, a: {slotIndex: number}): void => {
    const cell = activeCells.get(a.slotIndex);
    if (cell) cell.view.webContents.openDevTools({mode: 'detach'});
});

ipcMain.handle(IPC.CELL_SOLO, (_e, a: {slotIndex: number | null}): void => {
    soloedSlot =
        a.slotIndex !== null && activeCells.has(a.slotIndex) ? a.slotIndex : null;
    layoutAllCells();
    pushSoloState();
});

// ── Batch operations ──────────────────────────────────────────────────────

ipcMain.handle(IPC.CELLS_VERIFY_ALL, async (): Promise<void> => {
    // Re-run proxy verification for every live cell concurrently
    const promises: Promise<void>[] = [];
    for (const cell of activeCells.values()) {
        promises.push(
            verifyProxy(cell.slotIndex, cell.view.webContents.session),
        );
    }
    await Promise.all(promises);
});

ipcMain.handle(
    IPC.CELLS_RELOAD_ALL,
    async (_e, args: ReloadAllArgs): Promise<void> => {
        // Snapshot the cells (a close during a clear await must not mutate the map
        // mid-iteration); each reload re-checks its own cell is still live (CONC-7).
        await Promise.all(
            Array.from(activeCells.values()).map((cell) => reloadOneCell(cell, args.mode)),
        );
    },
);

// Stop loading on every cell that is still in-flight (the Reload-all button turns
// into a cancel/X while any cell is loading). webContents.stop() ends the load,
// which settles the cell out of the 'loading' status.
ipcMain.handle(IPC.CELLS_STOP_ALL, (): void => {
    for (const cell of activeCells.values()) {
        const wc = cell.view.webContents;
        if (wc.isLoading()) wc.stop();
    }
});

ipcMain.handle(IPC.CELLS_CLOSE_ALL, (): void => {
    if (!mainWindow) return;
    // Snapshot keys first — modifying the map while iterating is unsafe
    const slots = Array.from(activeCells.keys());
    for (const slotIndex of slots) {
        bumpSlotGeneration(slotIndex); // cancel any in-flight launch for this slot
        const cell = activeCells.get(slotIndex);
        if (!cell) continue;
        mainWindow.contentView.removeChildView(cell.view);
        cell.view.webContents.close();
        disposeCellSession(cell.partition, cell.persistent);
        activeCells.delete(slotIndex);
        sessionCredentials.delete(cell.partition);
    }
    // Parked cells are ACTIVE cells too — "close all" empties the whole grid, so
    // tear their saved sessions down as well (otherwise parked cards would linger).
    for (const pk of parkedCells.values()) {
        disposeCellSession(pk.partition, pk.persistent);
        sessionCredentials.delete(pk.partition);
    }
    parkedCells.clear();
    // Blank the workspace: also drop not-yet-launched placeholders and all the
    // per-slot side state, so the grid is truly empty (no gap cells left behind).
    placeholderCells.clear();
    labelBySlot.clear();
    defaultLabelBySlot.clear();
    cellOverrides.clear();
    cellLocationOverride.clear(); // M-13
    verifiedCountryBySlot.clear();
    crashRetries.clear();
    errorHiddenSlots.clear();
    clearSoloIfGone();
    pushGridState();
    pushParkedTray();
});
// ── Staggered batch launch ────────────────────────────────────────────────
// Launches cells in waves of `concurrency` with `delayMs` between each wave.
// This prevents all sessions hitting their proxies simultaneously, which can
// trigger rate-limiting on shared proxy endpoints or verification APIs.

/**
 * Per-launch session/webContents hardening driven by settings: stop WebRTC from
 * leaking the real IP around the proxy, and optionally block image/media for
 * speed. The block check is live (per request) so the toggle takes effect on the
 * next request without a relaunch.
 */
// Sensitive permissions denied to untrusted cell content by default. The Location
// feature spoofs geolocation by JS injection (it overrides the
// navigator.geolocation functions, see buildGeoInjection), NOT the native
// permission — so denying geolocation here does not affect that feature.
const DENIED_CELL_PERMISSIONS = new Set<string>([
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

/** Apply (or clear) the WebRTC IP-handling policy on one cell per the live
 *  disableWebRtc setting. One place so launch hardening and the H-5 live-re-apply
 *  stay consistent. 'default' is Chromium's normal policy (the off state).
 *  H-3: the failure is logged, not silently swallowed — a build where the policy
 *  can't be set leaves the cell less protected and the operator should know. */
function applyWebRtcPolicy(wc: WebContents): void {
    if (wc.isDestroyed()) return;
    try {
        wc.setWebRTCIPHandlingPolicy(getSettings().disableWebRtc ? 'disable_non_proxied_udp' : 'default');
    } catch (err) {
        log.warn('cell.webrtc', 'setWebRTCIPHandlingPolicy failed — WebRTC guard not applied', { err: String(err) });
    }
}

// H-3: an in-cell WebRTC measurement (no external STUN, no phone-home). Open an
// RTCPeerConnection, gather ICE candidates, and return any that expose a REAL
// (non-mDNS) IP. With the guard + Chrome's mDNS host obfuscation this is empty; a
// non-empty result means a real address leaked out-of-band of the proxy. Runs in
// the cell so it measures the actual page environment, replacing the old check that
// was green purely from the global setting. The candidate-string parse is pure.
const WEBRTC_PROBE = `(() => new Promise((resolve) => {
  const ips = new Set();
  let pc;
  try { pc = new RTCPeerConnection({ iceServers: [] }); } catch (e) { resolve([]); return; }
  const finish = () => { try { pc.close(); } catch (e) {} resolve(Array.from(ips)); };
  const V4 = /(25[0-5]|2[0-4]\\d|1?\\d?\\d)(\\.(25[0-5]|2[0-4]\\d|1?\\d?\\d)){3}/;
  const V6 = /([A-Fa-f0-9]{1,4}:){2,}[A-Fa-f0-9]{1,4}/;
  pc.onicecandidate = (e) => {
    if (!e.candidate) { finish(); return; }
    const addr = e.candidate.address || '';
    const str = e.candidate.candidate || '';
    if (/\\.local/i.test(addr) || /\\.local/i.test(str)) return; // mDNS host candidate — no real IP
    const m = (addr && (V4.test(addr) || V6.test(addr))) ? addr : ((str.match(V4) || str.match(V6) || [])[0]);
    if (m && m !== '0.0.0.0' && m !== '::') ips.add(m);
  };
  try {
    pc.createDataChannel('probe');
    pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(finish);
  } catch (e) { finish(); }
  setTimeout(finish, 1500);
}))()`;

/** Run the WebRTC probe in a cell and return the real IPs it exposed (empty = no
 *  leak). Best-effort: a torn-down / navigating frame resolves to []. */
async function probeCellWebRtc(wc: WebContents): Promise<string[]> {
    if (wc.isDestroyed()) return [];
    try {
        const ips = (await wc.executeJavaScript(WEBRTC_PROBE, true)) as unknown;
        return Array.isArray(ips) ? ips.filter((x): x is string => typeof x === 'string') : [];
    } catch (err) {
        log.warn('cell.webrtc', 'WebRTC probe failed', { err: String(err) });
        return [];
    }
}

// H-4: per-cell timezone override via CDP (Emulation.setTimezoneOverride), so a
// cell's JS clock (Intl.DateTimeFormat / Date) matches its spoofed location — a
// Tokyo proxy reporting an America/New_York timezone is a textbook proxy-detection
// signal. The debugger is attached lazily, ONLY when a location is in play, so the
// common no-location case stays untouched and there's no clash with an external CDP
// client unless a location is set. A failed attach (DevTools / external debugger
// already attached) is logged, not swallowed.
const cdpAttached = new WeakSet<WebContents>();

/** Apply the full non-IP identity (Intl locale + timezone + geo + navigator.language)
 *  to a cell so it is CONSISTENT with the spoofed location — anti-fraud scripts cross-
 *  check IP geo against timezone/locale/geo, so a mismatch deanonymizes even behind a
 *  perfect proxy (residual-risk #2). Two mechanisms:
 *   • Intl locale + timezone via CDP Emulation (engine-level, undetectable, passes
 *     THROUGH the cell's permission layer) — H-4 + M-4 (Intl part).
 *   • geo + navigator.language(s) via a JS shim — the geo shim is REQUIRED because the
 *     cell denies the geolocation permission (the engine override would be gated off),
 *     and it adds the navigator.language override (M-2 mechanism + M-4). Injected once
 *     the frame is ready and re-injected per navigation (the page context resets).
 *  Fire-and-forget; lazily attaches the debugger only when a location is in play.
 *  (NB: the JS shim runs at dom-ready, not document-start — a CDP Page-domain
 *  document-start script clashes with an external CDP client; the residual parse-time
 *  race is noted. M-13 will make the location per-cell.) */
function applyCellIdentity(wc: WebContents, slotIndex: number): void {
    if (wc.isDestroyed()) return;
    const loc = effectiveLocation(slotIndex); // M-13: per-cell override > global > auto-from-proxy
    if (loc || cdpAttached.has(wc)) {
        try {
            if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
            cdpAttached.add(wc);
            // Empty values clear the override when the location is cleared.
            void wc.debugger.sendCommand('Emulation.setTimezoneOverride', { timezoneId: loc?.timezone ?? '' })
                .catch((err) => log.warn('cell.identity', 'setTimezoneOverride failed', { slot: slotIndex, err: String(err) }));
            void wc.debugger.sendCommand('Emulation.setLocaleOverride', loc ? { locale: loc.locale } : {})
                .catch((err) => log.warn('cell.identity', 'setLocaleOverride failed', { slot: slotIndex, err: String(err) }));
        } catch (err) {
            log.warn('cell.identity', 'debugger attach failed — locale/timezone not spoofed', { slot: slotIndex, err: String(err) });
        }
    }
    // geo + navigator.language shim — needs a live frame (dom-ready); a launch-time
    // call (frame not ready) is a no-op here and the dom-ready call does the inject.
    if (loc && frameReady.has(wc) && !wc.isDestroyed()) {
        const source = `${buildGeoInjection(loc.lat, loc.lng)}\n${buildLanguageInjection(loc.locale)}`;
        void wc.executeJavaScript(source, true).catch(() => { /* page navigated away mid-inject */ });
    }
}

function applySessionHardening(ses: Session, wc: WebContents, slotIndex: number): void {
    applyWebRtcPolicy(wc);
    ses.webRequest.onBeforeRequest((details, cb) => {
        const block =
            getSettings().blockImages &&
            (details.resourceType === 'image' || details.resourceType === 'media');
        cb({cancel: block});
    });
    // Send a locale-matched Accept-Language when a location override is set.
    // Reads the live override at request time, so it tracks runtime changes for
    // every new request (already-loaded pages pick it up on their next reload).
    ses.webRequest.onBeforeSendHeaders((details, cb) => {
        const loc = effectiveLocation(slotIndex); // M-13: per-cell location (override > global > auto)
        const headers = details.requestHeaders;
        if (loc) {
            const lang = loc.locale.split('-')[0];
            headers['Accept-Language'] = `${loc.locale},${lang};q=0.9`;
        }
        // M-3: keep the Sec-CH-UA* client-hint headers from contradicting the emulated
        // UA (uses the global emulation mode, like Accept-Language uses the global
        // location; a per-cell device override is the noted edge).
        alignClientHintHeaders(headers, emulationMode);
        cb({requestHeaders: headers});
    });
    // Untrusted cell pages don't get to silently use Electron's permissive
    // defaults — deny the sensitive permission set both on request and on check.
    ses.setPermissionRequestHandler((_wc: WebContents | null, permission: string, cb: (granted: boolean) => void) => {
        cb(!DENIED_CELL_PERMISSIONS.has(permission));
    });
    ses.setPermissionCheckHandler((_wc: WebContents | null, permission: string) => !DENIED_CELL_PERMISSIONS.has(permission));
}

/** H-5: re-apply each live cell's proxy rules with the CURRENT proxyFallbackDirect
 *  setting. proxyRulesFor compiles `,direct` into the rule string at setProxy time,
 *  so flipping the DANGER direct-fallback toggle OFF (to "go fail-closed") must
 *  re-issue setProxy on already-live cells — otherwise they keep egressing direct on
 *  proxy failure until relaunched. Only valid-proxy cells are affected (a no-proxy
 *  cell stays direct; an invalid-but-specified cell is already fail-closed and the
 *  setting doesn't change that). Parked cells re-apply their proxy on remount (C-1). */
async function reapplyProxyRulesToLiveCells(): Promise<void> {
    const fallback = getSettings().proxyFallbackDirect;
    await Promise.all(
        Array.from(activeCells.values()).map((cell) => {
            const wc = cell.view.webContents;
            if (wc.isDestroyed() || !cell.proxy?.valid) return Promise.resolve();
            return wc.session.setProxy({proxyRules: proxyRulesFor(cell.proxy, fallback)}).catch(() => {});
        }),
    );
}

/** H-5: re-apply the WebRTC policy to every live cell so the disableWebRtc toggle
 *  changes already-running cells, not just future launches. */
function reapplyWebRtcPolicyToLiveCells(): void {
    for (const cell of activeCells.values()) applyWebRtcPolicy(cell.view.webContents);
}

/** Optionally start a launch cookie-free (privacy default; opt-in). */
async function maybeClearCookies(ses: Session): Promise<void> {
    if (getSettings().clearCookiesOnLaunch) {
        try {
            await ses.clearStorageData({storages: ['cookies']});
        } catch {
            /* best-effort */
        }
    }
}

/** Reload one cell per `mode` (CONC-7). The clear-then-reload modes await a storage
 *  clear; a CELL_CLOSE during that await can destroy the wc, so re-check the slot
 *  still holds THIS cell and the wc is alive before reloading, and wrap the whole
 *  thing in try/catch (the rest of the file guards these; the reload paths didn't). */
async function reloadOneCell(cell: ActiveCell, mode: ReloadMode): Promise<void> {
    const wc = cell.view.webContents;
    const ses = wc.session;
    const slot = cell.slotIndex;
    const stillLive = (): boolean => activeCells.get(slot) === cell && !wc.isDestroyed();
    try {
        switch (mode) {
            case 'normal':
                if (stillLive()) wc.reload();
                break;
            case 'hard':
                if (stillLive()) wc.reloadIgnoringCache();
                break;
            case 'hard-clear-cookies':
                await ses.clearStorageData({storages: ['cookies']});
                if (stillLive()) wc.reloadIgnoringCache();
                break;
            case 'clear-all':
                // Full clear: all storage types + HTTP cache. Matches
                // disposeCellSession's thoroughness so "clear all" isn't weaker
                // than closing and reopening the cell.
                await Promise.all([ses.clearStorageData(), ses.clearCache()]);
                if (stillLive()) wc.reloadIgnoringCache();
                break;
        }
    } catch (err) {
        log.warn('cell.reload', 'reload failed', {slot, mode, err: String(err)});
    }
}

/**
 * The single launch path (A-2/M-8): both the single-cell `CELL_LAUNCH` handler and
 * the staggered `CELLS_LAUNCH_BATCH` go through here, so the two near-identical
 * bodies that had silently diverged (CELL_LAUNCH dropped the HTTP-status capture)
 * can't drift again. Concurrency-safe: the slot is claimed up-front, all awaits run
 * BEFORE the view exists / is in activeCells, and a generation-token re-check aborts
 * the build if a close/park/relaunch raced the awaits (CONC-1/CONC-2/M-10).
 */
async function launchCell(item: BatchLaunchItem): Promise<CellLaunchResult> {
    const {slotIndex, proxyLine, url, reuseSession = false} = item;
    const cellId = `cell-${slotIndex}`;
    if (!mainWindow) return {cellId};

    const proxy = parseProxyLine(proxyLine);
    // Store a fresh secret in the keychain, or re-hydrate a redacted line's
    // password from it, so the login handler always has the creds.
    resolveProxyCreds(proxy);

    // Atomically claim the slot: tear down + dispose any current occupant BEFORE
    // choosing this launch's partition (so a non-reuse launch can reclaim the freed
    // `cell-<slot>` name), and capture a generation token to re-check after the
    // awaits below.
    const token = claimSlot(slotIndex);
    placeholderCells.delete(slotIndex); // launching replaces any placeholder here
    clearVerified(slotIndex); // H-2: drop the prior occupant's verdict → "Verifying…"

    const partition = reuseSession
        ? `persist:cell-${slotIndex}`
        : freshCellPartition(slotIndex);

    const ses = electronSession.fromPartition(partition);
    // L-8c: if the prior occupant of this reused partition is still clearing its
    // cache/storage, let that finish before we seed the new session.
    await awaitPendingSessionClear(partition);
    // Apply the proxy (+ optional opt-in cookie clear) NOW, while the cell is not yet
    // in activeCells or composited — so a close/park/relaunch racing these awaits is
    // caught by the slotSuperseded() check below with nothing to unwind, and there is
    // NO await left between activeCells.set and the load/verify. Isolation for a
    // reused `cell-<slot>` comes from clearing on TEARDOWN (the prior occupant's
    // teardown already wiped this name), not a hot-path clear here.
    if (proxy.valid) {
        await ses.setProxy({proxyRules: proxyRulesFor(proxy, getSettings().proxyFallbackDirect)});
        rememberProxyCreds(partition, proxy);
    } else if ((proxyLine ?? '').trim()) {
        // Proxy specified but unparseable: fail closed, never the real IP.
        await ses.setProxy(FAILCLOSED_PROXY);
    }
    await maybeClearCookies(ses);

    // If the user closed this slot, or another launch/remount re-claimed it, while we
    // awaited above, abort — don't build a view for a cell that was dismissed.
    if (!mainWindow || slotSuperseded(slotIndex, token)) return {cellId};

    const cell = createCellView(ses, partition, slotIndex, reuseSession, proxy.valid ? proxy : undefined, false);
    activeCells.set(slotIndex, cell);
    wireCellEvents(cell);
    applySessionHardening(ses, cell.view.webContents, slotIndex);

    const wc = cell.view.webContents;
    // Set the Intl-locale/timezone overrides before the first navigation; the geo +
    // navigator.language shim re-injects on each dom-ready (M-2/M-4/H-4).
    applyCellIdentity(wc, slotIndex);
    pushCellStatus(cell, 'loading');
    // An un-navigated cell shows a blank page, never an error — so an empty URL
    // skips navigation rather than loading about:blank.
    const safeUrl = sanitizeWebUrl(url, '');
    if (safeUrl) wc.loadURL(safeUrl).catch(() => pushCellStatus(cell, 'dead'));
    verifyProxy(slotIndex, ses);
    return {cellId};
}

ipcMain.handle(
    IPC.CELLS_LAUNCH_BATCH,
    async (_event, args: CellsLaunchBatchArgs): Promise<void> => {
        const {items, concurrency, delayMs} = args;
        // Process in waves of `concurrency` items, waiting `delayMs` between waves
        for (let i = 0; i < items.length; i += concurrency) {
            const wave = items.slice(i, i + concurrency);
            await Promise.all(wave.map((item) => launchCell(item)));
            if (i + concurrency < items.length && delayMs > 0) {
                await new Promise<void>((resolve) =>
                    setTimeout(resolve, delayMs),
                );
            }
        }
        enforceMemGovernor(); // park the excess once the batch settles
    },
);

// ── Audio mute ────────────────────────────────────────────────────────────

ipcMain.handle(IPC.CELL_SET_MUTED, (_e, args: CellSetMutedArgs): void => {
    const cell = activeCells.get(args.slotIndex);
    if (!cell) return;
    cell.view.webContents.setAudioMuted(args.muted);
    cell.muted = args.muted;
    pushGridState();
});

// Inline table rename: set (or, when blank, clear) the per-slot label override.
ipcMain.handle(IPC.CELL_SET_LABEL, (_e, args: CellSetLabelArgs): void => {
    if (!activeCells.has(args.slotIndex) && !placeholderCells.has(args.slotIndex)) return;
    const label = args.label.trim();
    if (label) labelBySlot.set(args.slotIndex, label);
    else labelBySlot.delete(args.slotIndex);
    pushGridState();
});

// Create a not-yet-launched placeholder cell (e.g. a no-URL import row).
ipcMain.handle(IPC.CELL_CREATE_PLACEHOLDER, (_e, a: CellCreatePlaceholderArgs): void => {
    // Replace anything already in this slot (a live cell or an older placeholder):
    // claimSlot tears down + disposes any active occupant AND bumps the slot
    // generation so an in-flight launch for this slot bails instead of resurrecting.
    claimSlot(a.slotIndex);
    const proxyRaw = a.proxyLine?.trim() || undefined;
    const proxy = proxyRaw ? parseProxyLine(proxyRaw) : undefined;
    resolveProxyCreds(proxy);
    placeholderCells.set(a.slotIndex, {
        slotIndex: a.slotIndex,
        proxyRaw,
        proxy, // kept even when invalid, for the proxy badge/footer
        label: a.label?.trim() || undefined,
        url: sanitizeWebUrl(a.url ?? '', '') || undefined,
    });
    pushGridState();
});

// Update a placeholder's config (inline edit). Assigning a URL launches it now.
ipcMain.handle(IPC.CELL_PLACEHOLDER_SET, async (_e, a: CellPlaceholderSetArgs): Promise<void> => {
    const p = placeholderCells.get(a.slotIndex);
    if (!p) return;
    if (a.label !== undefined) {
        const l = a.label.trim();
        if (l) labelBySlot.set(a.slotIndex, l);
        else labelBySlot.delete(a.slotIndex);
        p.label = l || undefined;
    }
    if (a.proxyLine !== undefined) {
        p.proxyRaw = a.proxyLine.trim() || undefined;
        p.proxy = p.proxyRaw ? parseProxyLine(p.proxyRaw) : undefined;
        resolveProxyCreds(p.proxy);
    }
    if (a.url !== undefined) {
        const url = sanitizeWebUrl(a.url, '');
        if (url) {
            // A URL was assigned → launch immediately (placeholder → live cell).
            // CONC-8: the launch args are captured synchronously and launchCell
            // claims the slot + deletes this placeholder synchronously before its
            // first await, so the placeholder→launch transition is atomic — a
            // concurrent edit/close during the await finds no placeholder and
            // no-ops, rather than mutating a now-orphaned object.
            await launchCell({slotIndex: a.slotIndex, proxyLine: p.proxyRaw ?? '', url, reuseSession: false});
            pushGridState();
            return; // launchCell already cleared the placeholder
        }
        p.url = undefined;
    }
    pushGridState();
});

// Manually park a live cell (the header park control) — suspend it to ~0 memory;
// it reappears in the parked tray and can be restored. Reuses the governor's path.
ipcMain.handle(IPC.CELL_PARK, (_e: unknown, slotIndex: number): void => {
    if (!activeCells.has(slotIndex)) return;
    parkCell(slotIndex, 'manual');
    pushGridState();
    pushParkedTray();
});

ipcMain.handle(IPC.CELL_SET_BODY_VISIBLE, (_e: unknown, a: SetBodyVisibleArgs): void => {
    if (a.visible) errorHiddenSlots.delete(a.slotIndex);
    else errorHiddenSlots.add(a.slotIndex);
    const cell = activeCells.get(a.slotIndex);
    if (!cell) return;
    const solo = soloedSlot !== null && activeCells.has(soloedSlot);
    if (a.visible && !(solo && cell.slotIndex !== soloedSlot)) {
        cell.view.setVisible(true);
        const b = solo ? getSoloViewBounds() : getCellViewBounds(cell.slotIndex);
        if (b) cell.view.setBounds(b);
    } else {
        cell.view.setVisible(false);
    }
});

ipcMain.handle(
    IPC.SET_CELL_CHROME_VISIBLE,
    (_e, args: {visible: boolean}): void => {
        cellChromeVisible = args.visible;
        layoutAllCells(); // reposition all live cells with new effective chrome height
        pushGridState();
    },
);

// Renderer pushes its current view/table UI state (debounced) so a workspace save
// (incl. the auto-save on close, when the renderer may already be gone) captures it.
ipcMain.on(IPC.UI_STATE_PUSH, (_e, ui: WorkspaceUiState): void => {
    if (ui && typeof ui === 'object') latestUiState = ui;
});

ipcMain.handle(IPC.CELLS_MUTE_ALL, (): void => {
    for (const cell of activeCells.values()) {
        cell.view.webContents.setAudioMuted(true);
        cell.muted = true;
    }
    pushGridState();
});

ipcMain.handle(IPC.CELLS_UNMUTE_ALL, (): void => {
    for (const cell of activeCells.values()) {
        cell.view.webContents.setAudioMuted(false);
        cell.muted = false;
    }
    pushGridState();
});

ipcMain.handle(
    IPC.EXPORT_RESULTS,
    // Return the saved path (not just a boolean) so the renderer can show it
    // + offer "Show in folder". null = the user cancelled the save dialog.
    async (_e, args: ExportResultsArgs): Promise<string | null> => {
        if (!mainWindow) return null;
        const {filePath} = await dialog.showSaveDialog(mainWindow, {
            title: 'Export Results',
            defaultPath: join(app.getPath('downloads'), args.filename),
            filters: [
                {
                    name: args.extension.toUpperCase(),
                    extensions: [args.extension],
                },
                {name: 'All Files', extensions: ['*']},
            ],
        });
        if (!filePath) return null;
        await writeFile(filePath, args.content, 'utf-8');
        return filePath;
    },
);

// Reveal an exported file in the OS file manager (from the success toast).
ipcMain.handle(IPC.REVEAL_PATH, (_e, p: string): void => {
    if (p) shell.showItemInFolder(p);
});

// Renderer calls this on mount so it gets current state even if it missed the
// did-finish-load push (which fires before React effects register listeners).
ipcMain.handle(IPC.GET_GRID_STATE, (): GridStatePayload => buildGridState());
ipcMain.handle(IPC.GRID_SET_WEIGHTS, (_e, a: GridSetWeightsArgs): void => {
    // Renderer owns the weights; only apply if they match the current grid.
    const okCol = a.columnWeights.length === gridCols && a.columnWeights.every((n) => Number.isFinite(n) && n > 0);
    const okRow = a.rowWeights.length === gridRows && a.rowWeights.every((n) => Number.isFinite(n) && n > 0);
    if (okCol) columnWeights = a.columnWeights;
    if (okRow) rowWeights = a.rowWeights;
    if (okCol || okRow) layoutAllCells();
});
ipcMain.handle(IPC.GRID_SET_SIZING, (_e, a: GridSetSizingArgs): void => {
    gridSizingMode = a.mode;
    gridDir = a.dir === 'horizontal' ? 'horizontal' : 'vertical';
    // A mode/direction change can move every cell — reset the page + scroll so
    // nothing is left stranded out of range (the renderer resets in lock-step).
    gridPage = 0;
    gridScrollLeft = 0;
    gridScrollTop = 0;
    layoutAllCells();
});
ipcMain.handle(IPC.GRID_SET_PAGE, (_e, a: GridSetPageArgs): void => {
    gridPage = Number.isFinite(a.page) ? Math.max(0, Math.floor(a.page)) : 0;
    layoutAllCells();
});
ipcMain.handle(IPC.GRID_SET_SCROLL, (_e, a: GridSetScrollArgs): void => {
    gridScrollLeft = Number.isFinite(a.scrollLeft) ? Math.max(0, a.scrollLeft) : 0;
    gridScrollTop = Number.isFinite(a.scrollTop) ? Math.max(0, a.scrollTop) : 0;
    layoutAllCells();
});
ipcMain.handle(IPC.SET_IP_ECHO_URL, (_e, a: SetIpEchoUrlArgs): void => {
    setSettings({ipEchoUrl: a.url || DEFAULT_IP_ECHO_URL});
});
ipcMain.handle(IPC.SETTINGS_GET, () => getSettings());
ipcMain.handle(IPC.SETTINGS_SET, async (_e, patch: AppSettingsPatch) => {
    setSettings(patch);
    enforceMemGovernor(); // apply a newly-lowered cap / just-enabled governor
    if (patch.cellDensity !== undefined) layoutAllCells(); // density changes the chrome/footer insets
    // H-5: a security toggle must change the posture of cells that are ALREADY live,
    // not just future launches — otherwise turning the DANGER direct-fallback OFF (or
    // the WebRTC guard ON) silently doesn't take effect until each cell is relaunched.
    if (patch.proxyFallbackDirect !== undefined) await reapplyProxyRulesToLiveCells();
    if (patch.disableWebRtc !== undefined) reapplyWebRtcPolicyToLiveCells();
});
ipcMain.handle(
    IPC.VERIFY_CELL,
    async (_e, a: VerifyCellArgs): Promise<void> => {
        const cell = activeCells.get(a.slotIndex);
        if (cell) await verifyProxy(a.slotIndex, cell.view.webContents.session);
    },
);
ipcMain.handle(IPC.PANEL_HEIGHT_CHANGE, (_e, a: PanelHeightArgs): void => {
    panelHeight = a.panelHeight;
    layoutAllCells();
    pushGridState();
});
ipcMain.handle(IPC.SIDE_INSETS_CHANGE, (_e: unknown, a: SideInsetsArgs): void => {
    sideInsetLeft = Math.max(0, a.left);
    sideInsetRight = Math.max(0, a.right);
    sideInsetBottom = Math.max(0, a.bottom);
    layoutAllCells();
    pushGridState();
});
ipcMain.handle(IPC.SESSION_SAVE, async (): Promise<void> => {
    await saveSession();
});
ipcMain.handle(IPC.SESSION_SAVE_AS, async (): Promise<void> => {
    await saveSessionAs();
});
ipcMain.handle(IPC.SESSION_LOAD, async (): Promise<void> => {
    await loadSession();
});
// Forget the bound Save file when the user starts a new session, so the next
// Save prompts (Save As) rather than silently overwriting the previous file.
ipcMain.handle(IPC.SESSION_NEW, (): void => {
    currentWorkspacePath = null;
});

// Named workspaces — snapshot current state to data / restore from data.
ipcMain.handle(IPC.WORKSPACE_SNAPSHOT, (): SessionFile => buildSessionFile());
ipcMain.handle(
    IPC.WORKSPACE_RESTORE,
    (_e, a: WorkspaceRestoreArgs): boolean => restoreSessionFile(a.file),
);
// Export the current workspace to a shareable file with a content preset
// (legacy/back-compat) or a per-field selection from the Export Workspace modal.
ipcMain.handle(
    IPC.WORKSPACE_EXPORT,
    async (_e, a: WorkspaceExportArgs): Promise<void> => exportWorkspace(a.preset),
);
ipcMain.handle(
    IPC.WORKSPACE_EXPORT_SELECTION,
    async (_e, a: WorkspaceExportSelectionArgs): Promise<void> =>
        exportWorkspaceSelection(a.selection),
);
ipcMain.handle(
    IPC.WORKSPACE_SAVE_AS_SELECTION,
    async (_e, a: WorkspaceExportSelectionArgs): Promise<void> =>
        saveSessionAsSelection(a.selection),
);
// Main-owned named-workspace store (userData/workspaces.json).
ipcMain.handle(IPC.WORKSPACE_LIST, (): Workspace[] => listWorkspaces());
ipcMain.handle(
    IPC.WORKSPACE_SAVE,
    (_e, a: WorkspaceSaveArgs): Workspace[] => saveWorkspace(a.name, a.data),
);
ipcMain.handle(
    IPC.WORKSPACE_DELETE,
    (_e, a: WorkspaceDeleteArgs): Workspace[] => removeWorkspace(a.id),
);
// Main-owned proxy-pool store (userData/proxy-pools.json, keychain-redacted).
ipcMain.handle(IPC.POOL_LIST, (): ProxyPool[] => listPools());
ipcMain.handle(IPC.POOL_SAVE, (_e, a: PoolSaveArgs): ProxyPool[] => savePool(a.name, a.proxies));
ipcMain.handle(IPC.POOL_RENAME, (_e, a: PoolRenameArgs): ProxyPool[] => renamePoolById(a.id, a.name));
ipcMain.handle(IPC.POOL_DELETE, (_e, a: PoolDeleteArgs): ProxyPool[] => removePool(a.id));

// Which live/parked proxies still need a password (keychain miss) — e.g. after
// opening a SHARED workspace — so the renderer can prompt for them, plus a setter
// that stores a re-entered password in the keychain and re-hydrates the cells.
ipcMain.handle(IPC.PROXY_MISSING_CREDS, (): ProxyCredNeed[] => collectMissingCreds());
ipcMain.handle(IPC.PROXY_SET_CRED, (_e, a: ProxySetCredArgs): void => {
    setProxyCred(a.host, a.port, a.username, a.password);
    // Re-hydrate any in-memory cell proxy that just gained its password.
    for (const c of activeCells.values()) resolveProxyCreds(c.proxy);
    for (const p of parkedCells.values()) resolveProxyCreds(p.proxy);
});
// The renderer pulls the auto-saved last session on mount to restore it (parked).
ipcMain.handle(IPC.SESSION_GET_LAST, (): SessionFile | null => readLastSession());

// Boot-time notices the renderer toasts once on first mount. getSettings()
// ensures the (cached) settings load has run so the reset flag is populated.
ipcMain.handle(IPC.STARTUP_NOTICES, (): StartupNotices => {
    getSettings();
    return {
        settingsReset: wasSettingsReset(),
        credStoreUnavailable: !isCredStoreAvailable(),
        credsReset: wasCredsReset(),
    };
});

ipcMain.handle(
    IPC.SET_EMULATION_MODE,
    (_e, args: SetEmulationModeArgs): void => {
        emulationMode = args.mode;
        applyEmulationToAll();
        safeSend(IPC.EMULATION_MODE_STATE, {
            mode: emulationMode,
        } as EmulationModeStatePayload);
    },
);

ipcMain.handle(
    IPC.SET_VIEWPORT_WIDTH,
    (_e, args: SetViewportWidthArgs): void => {
        viewportWidth = clampViewportWidth(args.width);
        applyEmulationToAll();
        safeSend(IPC.VIEWPORT_STATE, {
            width: viewportWidth,
        } as ViewportStatePayload);
    },
);


// ── Mirror / Co-pilot mode ──────────────────────────────────────────────────
ipcMain.handle(IPC.MIRROR_SET_MODE, (_e, a: MirrorSetModeArgs): void => {
    setMirrorMode(!!a.enabled);
});
ipcMain.handle(IPC.MIRROR_SET_LEADER, (_e, a: MirrorSetLeaderArgs): void => {
    setMirrorLeader(a.slotIndex);
});
ipcMain.handle(IPC.MIRROR_NAV, (_e, a: MirrorNavArgs): void => {
    if (mirrorMode) mirrorBroadcastNav(a);
});
// Cursor + scroll streams from a cell agent — relayed leader → followers
// (no renderer hop).
ipcMain.on(IPC.MIRROR_CURSOR_IN, (e, sample: MirrorCursorSample) => {
    relayLeaderStream(e.sender, IPC.MIRROR_CURSOR_OUT, sample);
});
ipcMain.on(IPC.MIRROR_SCROLL_IN, (e, sample: MirrorScrollSample) => {
    relayLeaderStream(e.sender, IPC.MIRROR_SCROLL_OUT, sample);
});
ipcMain.on(IPC.MIRROR_CLICK_IN, (e, sample: MirrorClickSample) => {
    relayLeaderStream(e.sender, IPC.MIRROR_CLICK_OUT, sample);
});
// A follower resolved the click in its own DOM → deliver the trusted event.
ipcMain.on(IPC.MIRROR_CLICK_DELIVER, (e, d: MirrorClickDeliver) => {
    if (!mirrorMode) return;
    const slot = slotForWebContents(e.sender);
    if (slot === null || slot === mirrorLeaderSlot) return; // followers only
    deliverTrustedClick(e.sender, d);
});
ipcMain.on(IPC.MIRROR_KEY_IN, (e, sample: MirrorKeySample) => {
    relayLeaderStream(e.sender, IPC.MIRROR_KEY_OUT, sample);
});
ipcMain.on(IPC.MIRROR_KEY_DELIVER, (e, d: MirrorKeyDeliver) => {
    if (!mirrorMode) return;
    const slot = slotForWebContents(e.sender);
    if (slot === null || slot === mirrorLeaderSlot) return; // followers only
    deliverTrustedKey(e.sender, d);
});
// A follower agent reports its cell was clicked → promote it to leader.
ipcMain.on(IPC.MIRROR_AGENT_PROMOTE, (e) => {
    const slot = slotForWebContents(e.sender);
    if (slot !== null) setMirrorLeader(slot);
});
// A press inside a cell's web body → select that cell in the renderer's inspector.
ipcMain.on(IPC.CELL_AGENT_CLICK, (e) => {
    const slot = slotForWebContents(e.sender);
    if (slot !== null) safeSend(IPC.CELL_SELECTED, slot);
});
// A freshly (re)injected agent asks for its current role (after a navigation).
ipcMain.on(IPC.MIRROR_AGENT_READY, (e) => {
    const slot = slotForWebContents(e.sender);
    if (slot !== null) sendAgentStateTo(e.sender, slot);
});

ipcMain.handle(IPC.SET_CELL_OVERRIDE, (_e, a: CellOverridePatch): void => {
    const cur = cellOverrides.get(a.slotIndex) ?? {};
    if ('viewportWidth' in a) {
        if (a.viewportWidth === null) delete cur.viewportWidth;
        else if (a.viewportWidth !== undefined)
            cur.viewportWidth = clampViewportWidth(a.viewportWidth); // 0 stays 0 (force auto)
    }
    if (a.zoomFactor !== undefined) {
        if (a.zoomFactor === 1) delete cur.zoomFactor; // 1 = reset to default
        else cur.zoomFactor = Math.max(0.25, Math.min(a.zoomFactor, 5));
    }
    if ('device' in a) {
        if (a.device === null || a.device === undefined) delete cur.device; // inherit global
        else cur.device = a.device;
    }
    if (cur.viewportWidth === undefined && cur.zoomFactor === undefined && cur.device === undefined)
        cellOverrides.delete(a.slotIndex);
    else cellOverrides.set(a.slotIndex, cur);

    const cell = activeCells.get(a.slotIndex);
    if (cell && !cell.view.webContents.isDestroyed()) {
        // A device change also flips the UA (takes effect on the cell's next request).
        if ('device' in a)
            cell.view.webContents.setUserAgent(emulationUserAgent(effectiveDevice(a.slotIndex)));
        const b =
            soloedSlot === a.slotIndex ? getSoloViewBounds() : getCellViewBounds(a.slotIndex);
        syncCellEmulation(cell.view.webContents, b, a.slotIndex);
    }
    pushGridState(); // reflect the override's ◆ marker in the inspector
});

// M-13: set (or clear) a cell's per-cell location override. null/unknown ⇒ reset to
// AUTO (match its proxy) / inherit the global override.
ipcMain.handle(IPC.SET_CELL_LOCATION, (_e, a: CellSetLocationArgs): void => {
    if (a.locationId && findLocation(a.locationId)) cellLocationOverride.set(a.slotIndex, a.locationId);
    else cellLocationOverride.delete(a.slotIndex);
    const cell = activeCells.get(a.slotIndex);
    if (cell && !cell.view.webContents.isDestroyed()) applyCellIdentity(cell.view.webContents, a.slotIndex);
    pushGridState();
});

ipcMain.handle(IPC.SET_LOCATION, (_e, args: SetLocationArgs): void => {
    // Only accept ids we know; anything else clears the override.
    locationId = findLocation(args.locationId) ? args.locationId : null;
    // Geo spoof applies to live cells immediately; Accept-Language takes effect
    // on each cell's next request/reload (the header handler reads it live).
    for (const cell of activeCells.values()) {
        void applyCellIdentity(cell.view.webContents, cell.slotIndex); // M-2/M-4/H-4: re-spoof identity on a runtime location change
    }
    safeSend(IPC.LOCATION_STATE, {
        locationId,
    } as LocationStatePayload);
});

ipcMain.handle(IPC.CELL_CLOSE, (_e, a: CellCloseArgs): void => {
    // Bump the slot generation up-front so a launch still in its pre-`set` await
    // window (no active cell to find yet) is cancelled instead of going live after
    // the user already closed it (CONC-1a). Harmless for placeholder/parked closes.
    bumpSlotGeneration(a.slotIndex);
    clearVerified(a.slotIndex); // H-2: drop the slot's verdict so a cell reusing it later starts clean
    cellLocationOverride.delete(a.slotIndex); // M-13: free the per-cell location choice with the slot
    verifiedCountryBySlot.delete(a.slotIndex);
    const cell = activeCells.get(a.slotIndex);
    if (!cell) {
        // A not-yet-launched placeholder has no browser to tear down.
        if (placeholderCells.delete(a.slotIndex)) {
            labelBySlot.delete(a.slotIndex);
            defaultLabelBySlot.delete(a.slotIndex);
            layoutAllCells(); // cells pack forward to fill the gap
            pushGridState();
            return;
        }
        // A parked cell is still an ACTIVE cell (it holds its slot) — closing it
        // drops its saved session, same as the parked card's Delete.
        const pk = [...parkedCells.values()].find((p) => p.originalSlotIndex === a.slotIndex);
        if (pk) {
            parkedCells.delete(pk.partition);
            labelBySlot.delete(a.slotIndex);
            defaultLabelBySlot.delete(a.slotIndex);
            sessionCredentials.delete(pk.partition);
            disposeCellSession(pk.partition, pk.persistent);
            layoutAllCells();
            pushGridState();
            pushParkedTray();
        }
        return;
    }
    mainWindow?.contentView.removeChildView(cell.view);
    cell.view.webContents.close();
    disposeCellSession(cell.partition, cell.persistent);
    activeCells.delete(a.slotIndex);
    labelBySlot.delete(a.slotIndex);
    defaultLabelBySlot.delete(a.slotIndex);
    sessionCredentials.delete(cell.partition);
    clearSoloIfGone();
    reconcileMirrorLeader(); // CONC-9: coupled to the close, not a later pushGridState
    // Closing a middle cell shifts the rest forward — reposition every remaining
    // native view to its new packed slot so there's no gap between active cells.
    layoutAllCells();
    pushGridState();
    pushParkedTray();
});

ipcMain.handle(IPC.GRID_SET_SIZE, (_e, args: GridSetSizeArgs): void => {
    // C×R is now the per-screen WINDOW, not total capacity. A smaller grid never
    // orphans cells (no auto-parking) — they just spread across more pages / a
    // longer scroll; a larger grid shows more per screen. Reset the page so a
    // shrink can't strand us past the new last page.
    gridCols = Math.max(1, Math.min(args.cols, 30));
    gridRows = Math.max(1, Math.min(args.rows, 20));
    columnWeights = defaultWeights(gridCols);
    rowWeights = defaultWeights(gridRows);
    gridPage = 0;
    layoutAllCells();
    pushGridState();
    pushParkedTray();
});

ipcMain.handle(
    IPC.PARKED_REMOUNT,
    async (_e, a: ParkedRemountArgs): Promise<void> => {
        await remountCell(a.partition, a.targetSlotIndex);
    },
);
ipcMain.handle(IPC.PARKED_DESTROY, (_e, a: ParkedDestroyArgs): void => {
    const pk = parkedCells.get(a.partition);
    if (!pk) return;
    parkedCells.delete(a.partition);
    labelBySlot.delete(pk.originalSlotIndex);
    defaultLabelBySlot.delete(pk.originalSlotIndex);
    sessionCredentials.delete(a.partition);
    // Free the (non-persistent) session's cache/storage on disk, mirroring CELL_CLOSE.
    disposeCellSession(a.partition, pk.persistent);
    // Parked cells keep their slot, so deleting one frees that slot — the remaining
    // cells pack forward. Relayout + push grid state so the in-grid parked card
    // actually disappears (a tray-only update never reaches the grid).
    layoutAllCells();
    pushGridState();
    pushParkedTray();
});

ipcMain.handle(
    IPC.CELL_LAUNCH,
    // Single-cell launch shares the ONE launch path (A-2/M-8). CellLaunchArgs is
    // structurally identical to BatchLaunchItem.
    async (_event, args: CellLaunchArgs): Promise<CellLaunchResult> => launchCell(args),
);

ipcMain.handle(IPC.CELL_NAVIGATE_BACK, (_e, a: CellNavArgs): void => {
    const history = activeCells.get(a.slotIndex)?.view.webContents
        .navigationHistory;
    if (history?.canGoBack()) history.goBack();
});
ipcMain.handle(IPC.CELL_NAVIGATE_FORWARD, (_e, a: CellNavArgs): void => {
    const history = activeCells.get(a.slotIndex)?.view.webContents
        .navigationHistory;
    if (history?.canGoForward()) history.goForward();
});
ipcMain.handle(IPC.CELL_LOAD_URL, (_e, a: CellLoadUrlArgs): void => {
    // Every loadURL choke point only accepts http(s)/about:blank.
    activeCells
        .get(a.slotIndex)
        ?.view.webContents.loadURL(sanitizeWebUrl(a.url))
        .catch((err) => log.warn('cell.load', 'CELL_LOAD_URL rejected', { slot: a.slotIndex, err: String(err) }));
});
ipcMain.handle(
    IPC.CELL_RELOAD,
    async (_e, args: CellReloadArgs): Promise<void> => {
        const cell = activeCells.get(args.slotIndex);
        if (cell) await reloadOneCell(cell, args.mode);
    },
);

// Global safety net: surface unhandled throws/rejections that would otherwise
// vanish silently in a packaged build (no terminal, no DevTools at startup).
process.on('uncaughtException', (err) => {
    log.error('process.uncaught', err.message, { stack: err.stack });
});
process.on('unhandledRejection', (reason) => {
    log.error('process.unhandled', String(reason));
});

app.whenReady().then(() => {
    // Test-only isolation hook: a no-op in any normal launch (only the E2E
    // harness sets PANOPTLY_USER_DATA). Redirects the per-user data dir so E2E
    // runs never read/write a developer's real settings, sessions, or cookies.
    // Set before loadSettings() since the settings path derives from userData.
    const testUserData = process.env['PANOPTLY_USER_DATA'];
    if (testUserData) app.setPath('userData', testUserData);
    loadSettings(); // hydrate persisted settings before the first window/launch
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
}).catch((err) => {
    log.error('app.startup', 'startup failed', { err: String(err) });
});
// Make sure a coalesced credential/settings write isn't lost on a fast exit. The
// debounced settings store has no quit-flush of its own (CONC-6) — a setting changed
// in the last 250 ms before quit would be dropped — so flush it alongside creds.
app.on('before-quit', () => {
    flushCreds();
    flushSettings();
});
app.on('window-all-closed', () => {
    flushCreds();
    flushSettings();
    if (process.platform !== 'darwin') app.quit();
});
