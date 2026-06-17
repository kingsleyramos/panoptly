import {
    app,
    BrowserWindow,
    ipcMain,
    WebContentsView,
    session as electronSession,
    dialog,
    Menu,
    screen,
} from 'electron';
import type {WebContents, Session} from 'electron';
import {join} from 'path';
import {mkdir, writeFile, readFile} from 'fs/promises';
import {IPC} from '../shared/ipc';
import {parseProxyLine} from '../shared/proxyParser';
import {computeLayout, defaultWeights} from '../shared/layout';
import {
    CHROME_HEIGHT,
    CELL_CHROME_HEIGHT,
    DEFAULT_IP_ECHO_URL,
    DEFAULT_GRID_GAP,
    GRID_DRAG_HANDLE_HEIGHT,
    GRID_OUTER_PAD,
    GRID_TOP_PAD,
} from '../shared/constants';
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
    GridStatePayload,
    CellInfo,
    PanelHeightArgs,
    SetIpEchoUrlArgs,
    VerifyCellArgs,
    ParkedCellInfo,
    ParkedTrayPayload,
    ParkedRemountArgs,
    ParkedDestroyArgs,
    SessionFile,
    CellState,
    StatsPayload,
    SetMobileEmulationArgs,
    MobileEmulationStatePayload,
    ReloadAllArgs,
    ExportResultsArgs,
    CellSetMutedArgs,
    CellsLaunchBatchArgs,
    BatchLaunchItem,
} from '../shared/types';

// Mobile user-agent string used when emulation is enabled (§4)
const MOBILE_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const DEFAULT_COLS = 3;
const DEFAULT_ROWS = 2;

// ── State ─────────────────────────────────────────────────────────────────

let gridCols = DEFAULT_COLS;
let gridRows = DEFAULT_ROWS;
let columnWeights = defaultWeights(DEFAULT_COLS);
let rowWeights = defaultWeights(DEFAULT_ROWS);
const gap = DEFAULT_GRID_GAP;
let panelHeight = 0;
let cellChromeVisible = true; // when false, WebContentsViews fill the full cell height
let ipEchoUrl = DEFAULT_IP_ECHO_URL;
let mobileEmulation = false; // managed in M9

interface ActiveCell {
    view: WebContentsView;
    partition: string;
    persistent: boolean;
    slotIndex: number;
    status: CellStatusUpdatePayload['status'];
    proxy?: ProxyConfig;
    muted: boolean; // current audio mute state — persisted per cell
}

interface ParkedCell {
    partition: string;
    persistent: boolean;
    originalSlotIndex: number;
    lastUrl?: string;
    proxy?: ProxyConfig;
}

let mainWindow: BrowserWindow | null = null;
const activeCells = new Map<number, ActiveCell>();
const parkedCells = new Map<string, ParkedCell>();
const sessionCredentials = new Map<
    string,
    {username: string; password: string}
>();

// ── Sessions directory ────────────────────────────────────────────────────

function sessionsDir(): string {
    return join(app.getPath('userData'), 'sessions');
}

// ── Proxy auth ────────────────────────────────────────────────────────────

app.on('login', (event, webContents, _details, authInfo, callback) => {
    if (!authInfo.isProxy) return;
    const ses = webContents.session;
    for (const [partition, creds] of sessionCredentials) {
        if (electronSession.fromPartition(partition) === ses) {
            event.preventDefault();
            callback(creds.username, creds.password);
            return;
        }
    }
});

// ── Proxy verification ────────────────────────────────────────────────────

async function verifyProxy(slotIndex: number, ses: Session): Promise<void> {
    let result: CellProxyVerifiedPayload;

    try {
        const res = await Promise.race([
            ses.fetch(ipEchoUrl),
            new Promise<never>((_, rej) =>
                setTimeout(() => rej(new Error('__TIMEOUT__')), 12000),
            ),
        ]);

        if (!res.ok) {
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
            const ip = (data['ip'] ??
                data['query'] ??
                data['ipAddress'] ??
                '') as string;
            const country = (data['country_name'] ??
                data['country'] ??
                data['countryCode'] ??
                data['country_code'] ??
                '') as string;
            const region = (data['region'] ??
                data['regionName'] ??
                '') as string;
            const city = (data['city'] ?? '') as string;
            const geo = [city, region, country].filter(Boolean).join(', ');
            result = {slotIndex, ip, geo, dead: false};
        }
    } catch (err) {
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

    mainWindow?.webContents.send(IPC.CELL_PROXY_VERIFIED, result);
}

// ── Layout ────────────────────────────────────────────────────────────────

function getSlotRects(): ReturnType<typeof computeLayout> {
    if (!mainWindow) return [];
    const [w, h] = mainWindow.getContentSize();
    const gridTopOffset =
        (panelHeight > 0 ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;
    // Leave edge padding around the grid, plus room for the resize handle when the panel is open.
    const rects = computeLayout(
        columnWeights,
        rowWeights,
        gap,
        w - GRID_OUTER_PAD * 2,
        h - CHROME_HEIGHT - panelHeight - gridTopOffset - GRID_OUTER_PAD,
    );
    return rects.map((r) => ({
        x: r.x + GRID_OUTER_PAD,
        y: r.y + gridTopOffset,
        width: r.width,
        height: r.height,
    }));
}

function getCellViewBounds(slotIndex: number): Electron.Rectangle | null {
    const rects = getSlotRects();
    const rect = rects[slotIndex];
    if (!rect) return null;
    const cch = cellChromeVisible ? CELL_CHROME_HEIGHT : 0;
    // Inset 1px on each side so the React cell border is not covered by the native WebContentsView.
    // Without this inset the WCV is flush with the cell edges and the CSS border is invisible.
    return {
        x: rect.x + 1,
        y: rect.y + CHROME_HEIGHT + panelHeight + cch,
        width: Math.max(0, rect.width - 2),
        height: Math.max(0, rect.height - cch - 1),
    };
}

function layoutAllCells(): void {
    for (const cell of activeCells.values()) {
        const b = getCellViewBounds(cell.slotIndex);
        if (b) cell.view.setBounds(b);
    }
}

function buildGridState(): GridStatePayload {
    const cells: CellInfo[] = [];
    const total = gridRows * gridCols;
    for (let i = 0; i < total; i++) {
        const a = activeCells.get(i);
        cells.push({
            slotIndex: i,
            state: a ? 'live' : 'empty',
            status: a?.status ?? 'idle',
            label: a?.proxy?.label,
            proxy: a?.proxy,
            muted: a?.muted ?? false,
        });
    }
    return {rows: gridRows, cols: gridCols, gap, cells};
}

function pushGridState(): void {
    mainWindow?.webContents.send(IPC.GRID_STATE_UPDATE, buildGridState());
}

function pushParkedTray(): void {
    const cells: ParkedCellInfo[] = Array.from(parkedCells.values()).map(
        (p) => ({
            partition: p.partition,
            originalSlotIndex: p.originalSlotIndex,
            persistent: p.persistent,
            lastUrl: p.lastUrl,
        }),
    );
    mainWindow?.webContents.send(IPC.PARKED_TRAY_UPDATE, {
        cells,
    } as ParkedTrayPayload);
}

function pushNavState(slotIndex: number, wc: WebContents): void {
    mainWindow?.webContents.send(IPC.CELL_NAV_STATE, {
        slotIndex,
        url: wc.getURL(),
        canGoBack: wc.canGoBack(),
        canGoForward: wc.canGoForward(),
        isLoading: wc.isLoading(),
    } as CellNavStatePayload);
}

// ── Cell lifecycle helpers ────────────────────────────────────────────────

function parkCell(slotIndex: number): void {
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
    });
    activeCells.delete(slotIndex);
}

async function remountCell(
    partition: string,
    targetSlotIndex: number,
): Promise<void> {
    if (!mainWindow) return;
    const parked = parkedCells.get(partition);
    if (!parked) return;

    const ses = electronSession.fromPartition(partition);
    const view = new WebContentsView({
        webPreferences: {
            session: ses,
            contextIsolation: true,
            nodeIntegration: false,
        },
    });
    const bounds = getCellViewBounds(targetSlotIndex);
    if (bounds) view.setBounds(bounds);
    mainWindow.contentView.addChildView(view);

    const cell: ActiveCell = {
        view,
        partition,
        persistent: parked.persistent,
        slotIndex: targetSlotIndex,
        status: 'loading',
        proxy: parked.proxy,
        muted: false,
    };
    activeCells.set(targetSlotIndex, cell);
    parkedCells.delete(partition);

    const wc = view.webContents;
    const nav = (): void => pushNavState(targetSlotIndex, wc);
    wc.on('did-start-loading', nav);
    wc.on('did-stop-loading', nav); // needed: wc.isLoading() only becomes false here, not at did-finish-load
    wc.on('did-finish-load', nav);
    wc.on('did-navigate', nav);
    wc.on('did-navigate-in-page', nav);
    wc.on('did-start-loading', () => {
        cell.status = 'loading';
        pushGridState();
    });
    wc.on('did-finish-load', () => {
        cell.status = 'live';
        pushGridState();
    });
    wc.on('did-stop-loading', () => {
        if (cell.status === 'loading') {
            cell.status = 'live';
            pushGridState();
        }
    });
    // errorCode -3 = ERR_ABORTED: fired on every redirect (HTTP→HTTPS, www→non-www), not a real failure
    wc.on('did-fail-load', (_e, errorCode) => {
        if (errorCode !== -3) {
            cell.status = 'dead';
            pushGridState();
        }
    });

    if (mobileEmulation) applyMobileEmulation(wc, true);

    if (parked.lastUrl) {
        cell.status = 'loading';
        wc.loadURL(parked.lastUrl).catch(() => {
            cell.status = 'dead';
            pushGridState();
        });
    } else {
        cell.status = 'idle';
    }
    pushGridState();
    pushParkedTray();
}

function destroyAllActive(): void {
    for (const [, cell] of activeCells) {
        mainWindow?.contentView.removeChildView(cell.view);
        cell.view.webContents.close();
    }
    activeCells.clear();
}

// ── Mobile emulation ──────────────────────────────────────────────────────

// §4: mobile emulation — mobile UA + enableDeviceEmulation per cell webContents
function applyMobileEmulation(wc: WebContents, enabled: boolean): void {
    if (enabled) {
        wc.setUserAgent(MOBILE_UA);
        wc.enableDeviceEmulation({
            screenPosition: 'mobile',
            screenSize: {width: 390, height: 844}, // iPhone 14 Pro
            viewPosition: {x: 0, y: 0},
            screenScaleFactor: 0,
            viewSize: {width: 0, height: 0},
            scale: 1,
        });
    } else {
        wc.setUserAgent('');
        wc.disableDeviceEmulation();
    }
}

function applyMobileEmulationToAll(enabled: boolean): void {
    for (const cell of activeCells.values()) {
        applyMobileEmulation(cell.view.webContents, enabled);
    }
}

// ── Stats polling ─────────────────────────────────────────────────────────

let statsIntervalId: ReturnType<typeof setInterval> | null = null;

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
        mainWindow?.webContents.send(IPC.STATS_UPDATE, {
            cpuPercent,
            ramMb,
        } as StatsPayload);
    }, 2000);
}

// ── Save / Load ───────────────────────────────────────────────────────────

async function saveSession(): Promise<void> {
    if (!mainWindow) return;

    // Non-lossy warning if parked cells exist (§7)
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
        title: 'Save Session',
        defaultPath: join(dir, 'session.json'),
        filters: [{name: 'Panoptly Session', extensions: ['json']}],
    });
    if (!filePath) return;

    const cells: SessionFile['cells'] = [
        ...Array.from(activeCells.values()).map((c) => ({
            id: `cell-${c.slotIndex}`,
            slotIndex: c.slotIndex,
            state: 'live' as CellState,
            partition: c.partition,
            persistent: c.persistent,
            proxy: c.proxy,
            url: c.view.webContents.getURL() || undefined,
        })),
        ...Array.from(parkedCells.values()).map((p) => ({
            id: `cell-${p.originalSlotIndex}`,
            slotIndex: p.originalSlotIndex,
            state: 'parked' as CellState,
            partition: p.partition,
            persistent: p.persistent,
            proxy: p.proxy,
            url: p.lastUrl,
        })),
    ];

    const file: SessionFile = {
        version: 1,
        layout: {columnWeights, rowWeights, gap},
        mobileEmulation,
        cells,
    };

    await writeFile(filePath, JSON.stringify(file, null, 2), 'utf-8');
}

async function loadSession(): Promise<void> {
    if (!mainWindow) return;

    const {filePaths} = await dialog.showOpenDialog(mainWindow, {
        title: 'Load Session',
        defaultPath: sessionsDir(),
        filters: [{name: 'Panoptly Session', extensions: ['json']}],
        properties: ['openFile'],
    });
    if (!filePaths || filePaths.length === 0) return;

    const raw = await readFile(filePaths[0], 'utf-8');
    const file = JSON.parse(raw) as SessionFile;

    if (file.version !== 1) {
        dialog.showErrorBox('Load failed', 'Unsupported session file version.');
        return;
    }

    // Destroy all current cells
    destroyAllActive();
    parkedCells.clear();
    sessionCredentials.clear();

    // Restore grid layout
    gridCols = file.layout.columnWeights.length;
    gridRows = file.layout.rowWeights.length;
    columnWeights = file.layout.columnWeights;
    rowWeights = file.layout.rowWeights;
    mobileEmulation = file.mobileEmulation;

    // All saved cells come back as parked / dormant — never auto-navigated (§8)
    for (const c of file.cells) {
        if (c.state === 'empty') continue;
        parkedCells.set(c.partition, {
            partition: c.partition,
            persistent: c.persistent,
            originalSlotIndex: c.slotIndex,
            lastUrl: c.url,
            proxy: c.proxy,
        });
        // Restore proxy credentials if available
        if (c.proxy?.username && c.proxy?.password) {
            sessionCredentials.set(c.partition, {
                username: c.proxy.username,
                password: c.proxy.password,
            });
        }
    }

    pushGridState();
    pushParkedTray();
}

// ── Window ────────────────────────────────────────────────────────────────

function openHelpWindow(): void {
    const win = new BrowserWindow({
        width: 720,
        height: 820,
        title: 'Panoptly — User Guide',
        parent: mainWindow ?? undefined,
        webPreferences: {contextIsolation: true, nodeIntegration: false},
        autoHideMenuBar: true,
    });
    const html = Buffer.from(HELP_HTML).toString('base64');
    win.loadURL(`data:text/html;base64,${html}`);
}

const HELP_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width"/>
<title>Panoptly — User Guide</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: system-ui, sans-serif; background: #12122a; color: #c8c8e8;
         padding: 24px 28px; font-size: 13px; line-height: 1.6; }
  h1 { font-size: 20px; color: #e8e8ff; margin-bottom: 20px; }
  h2 { font-size: 14px; color: #9090e0; margin: 20px 0 6px;
       border-bottom: 1px solid #2a2a4a; padding-bottom: 4px; }
  p, li { color: #b0b0d0; margin-bottom: 4px; }
  ul, ol { padding-left: 20px; margin-bottom: 8px; }
  li { margin-bottom: 3px; }
  code { background: #1e1e3a; padding: 1px 5px; border-radius: 3px;
         font-size: 11px; color: #c0d0ff; font-family: monospace; }
  pre { background: #0a0a1e; padding: 10px 14px; border-radius: 4px;
        font-size: 11px; color: #c0d0ff; margin: 8px 0; font-family: monospace; line-height: 1.5; }
  b { color: #c8c8ff; }
  .row { display: flex; gap: 10px; margin-bottom: 4px; }
  .label { color: #8888c8; font-weight: 600; min-width: 140px; flex-shrink: 0; }
  .green { color: #22c55e; } .amber { color: #f59e0b; } .red { color: #ef4444; }
  footer { margin-top: 24px; color: #3a3a6a; font-size: 11px; border-top: 1px solid #2a2a3a; padding-top: 12px; }
</style>
</head>
<body>
<h1>Panoptly — User Guide</h1>

<h2>What is Panoptly?</h2>
<p>A QA tool that shows a grid of fully-functional, independently-proxied browsers in one window.
Each cell is a real browser with its own proxy, cookies, and session — completely isolated from every other cell.
Use it to test websites across many proxy exit IPs simultaneously.</p>

<h2>Quick Start</h2>
<ol>
  <li>Set <b>Rows</b> and <b>Cols</b> in the toolbar to size your grid.</li>
  <li>Type a URL in the toolbar URL field (e.g. <code>https://example.com</code>).</li>
  <li>Click the <b>Quick Launch</b> button (lightning bolt icon) to open that URL in every cell.</li>
  <li>Or click the grid icon button to open the Config panel → use <b>Proxies ▾</b> / <b>URLs ▾</b> to import, then <b>Apply All to Grid</b>.</li>
</ol>

<h2>Toolbar (left → right)</h2>
<div class="row"><span class="label">Rows / Cols</span><span>Grid dimensions. Change and press Enter to resize instantly. Shrinking parks excess cells; growing remounts them.</span></div>
<div class="row"><span class="label">Proxy field</span><span>Single proxy line for Quick Launch. Formats: <code>user:pass@host:port</code> · <code>host:port:user:pass</code> · <code>host:port</code></span></div>
<div class="row"><span class="label">URL field</span><span>URL to load when using Quick Launch.</span></div>
<div class="row"><span class="label">⚡ Quick Launch</span><span>Proxy filled → launch/relaunch every slot with that proxy. No proxy → navigate live cells; launch empty cells directly.</span></div>
<div class="row"><span class="label">Mobile (phone icon)</span><span>Toggles mobile emulation: iPhone user-agent + 390×844 viewport. Turns green when enabled.</span></div>
<div class="row"><span class="label">Save (disk icon)</span><span>Save grid layout, proxies, and URLs to a JSON file.</span></div>
<div class="row"><span class="label">Load (folder icon)</span><span>Load a saved session — cells return as parked/dormant for you to activate.</span></div>
<div class="row"><span class="label">Grid icon button</span><span>Opens/closes the Config panel below the toolbar.</span></div>
<div class="row"><span class="label">? (circle) icon</span><span>Opens this user guide. Also available via Help menu or F1.</span></div>

<h2>Config Panel</h2>
<p>Open with the grid icon button in the toolbar. The panel is <b>resizable</b> — drag the handle at the bottom edge to adjust height.</p>
<p>The single toolbar row contains:</p>
<ul>
  <li><b>Proxies ▾</b> — Opens a numbered import list. Paste proxies one per line; line 0 → slot 0.</li>
  <li><b>URLs ▾</b> — Same but for URLs.</li>
  <li><b>Filter dropdowns</b> — Filter the table by Proxy Status, Browser status, or URL.</li>
  <li><b>Gear icon (⚙)</b> — Opens IP Echo URL settings.</li>
  <li><b>Apply All to Grid</b> — Fans every configured proxy + URL out to the matching slot.</li>
</ul>
<p>The table always shows <b>every grid slot</b>:</p>
<ul>
  <li><b>#</b> — Slot index (0-based). Click header to sort.</li>
  <li><b>Proxy</b> — Editable inline. Press Enter to relaunch the cell with the new proxy.</li>
  <li><b>IP / Geo</b> — Verified exit IP and location (City, Region, Country).</li>
  <li><b>Proxy Status</b> — <span class="green">● Verified</span> · <span class="red">● Unreachable</span> (hover for reason) · <span class="amber">● Checking…</span></li>
  <li><b>URL</b> — Editable inline. Press Enter to navigate the live cell immediately.</li>
  <li><b>Browser</b> — <span class="green">● live</span> · <span class="amber">● loading</span> · <span class="red">● error</span> · empty</li>
  <li><b>Actions</b> — Back / Forward / Reload / Mute(🔊) / Close icons for live cells; Launch button for empty slots.</li>
</ul>
<p><b>Hover highlight:</b> hover a table row → the matching browser cell gets a <span style="color:#22d3ee">cyan</span> border, and vice versa.</p>

<h2>Per-Cell Browser Chrome</h2>
<p>Each live cell has a compact strip at the top (32 px):</p>
<ul>
  <li><b>Left/Right chevron icons</b> — Back and Forward navigation.</li>
  <li><b>Rotate icon</b> — Reload. Click the chevron-down next to it for: Hard reload · Hard + clear cookies · Clear all &amp; reload.</li>
  <li><b>URL bar</b> — Shows current page URL. Edit and press Enter to navigate.</li>
  <li><b>WiFi / WiFi-off icon + IP text</b> — Verified proxy exit IP. WiFi-off = verification failed (hover for reason). Click to copy IP.</li>
  <li><b>Speaker icon (Volume2 / VolumeX)</b> — Mute or unmute audio for this cell. Turns amber when muted. The page keeps running — audio is suppressed, not paused.</li>
  <li><b>Check-circle icon</b> — Re-run proxy verification for this cell.</li>
  <li><b>Refresh icon</b> — Relaunch dropdown: <i>Fresh session</i> (clean, no cookies) or <i>Reuse session</i> (keeps cookies).</li>
  <li><b>X icon</b> — Close the cell completely (destroys session).</li>
</ul>

<h2>Audio</h2>
<p>Each browser cell plays audio by default — Electron WebContentsViews are full Chromium renderers with standard Web Audio support. With many cells open this can get loud.</p>
<p>Mute controls are available in three places:</p>
<ul>
  <li><b>Cell chrome</b> — Speaker icon mutes/unmutes that individual cell.</li>
  <li><b>Config panel Quick Actions column</b> — Speaker icon per table row.</li>
  <li><b>Config panel batch ops</b> — <b>Mute All</b> / <b>Unmute All</b> smart toggle affects every live cell at once.</li>
</ul>
<p>A <b>VolumeX badge</b> appears next to the slot number in the top-right corner of each muted cell so you can see audio state at a glance without opening the config panel. Unmuting restores audio instantly without reloading the page.</p>

<h2>Proxy Formats</h2>
<pre>user:pass@host:port      (@ separator — recommended)
host:port:user:pass      (colon separated)
host:port                (unauthenticated / direct)</pre>
<p>Invalid lines are flagged per-row and skipped — they never fail the whole batch.</p>

<h2>Proxy Verification</h2>
<p>On launch, each cell fetches the <b>IP Echo URL</b> (default: <code>https://ipapi.co/json/</code>) through its own
proxy session to confirm the proxy works and reveal its exit IP. Results appear in the cell chrome and Config
table. Click the <b>check-circle icon</b> in the cell chrome to re-verify manually. Change the IP Echo URL via the
<b>gear icon (⚙)</b> in the Config panel toolbar.</p>

<h2>Parked Cells</h2>
<p>When the grid shrinks, excess cells are <b>parked</b> — session preserved, browser suspended.
A tray at the bottom lists parked cells: the <b>Remount</b> button (rotate icon) restores a cell; the <b>X button</b> removes it permanently.
Growing the grid back auto-remounts parked cells at their original slots.</p>

<h2>Save / Load Sessions</h2>
<p>The <b>Save</b> button (disk icon) writes a <code>.json</code> file: grid layout + proxies + URLs. Parked cells are included (non-lossy).
The <b>Load</b> button (folder icon) restores a session — all cells come back as parked/dormant for you to activate.
Default location: <code>%APPDATA%\\Panoptly\\sessions\\</code></p>

<footer>Panoptly v0.1.0 · Close this window when done.</footer>
</body>
</html>`;

let appMenu: Electron.Menu | null = null;
let cellHoverInterval: ReturnType<typeof setInterval> | null = null;
let lastCellHover: number | null = -1; // -1 = uninitialized, null = no cell, n = slot index

function startCellHoverPolling(): void {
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
                mainWindow.webContents.send(IPC.CELL_HOVER, {slotIndex: null});
            }
            return;
        }
        const rects = getSlotRects();
        let found: number | null = null;
        for (let i = 0; i < rects.length; i++) {
            const r = rects[i];
            if (
                relX >= r.x &&
                relX < r.x + r.width &&
                relY >= r.y &&
                relY < r.y + r.height
            ) {
                found = i;
                break;
            }
        }
        if (found !== lastCellHover) {
            lastCellHover = found;
            mainWindow.webContents.send(IPC.CELL_HOVER, {slotIndex: found});
        }
    }, 50);
}

function createWindow(): void {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        title: 'Panoptly',
        frame: false,
        webPreferences: {
            preload: join(__dirname, '../preload/index.js'),
            contextIsolation: true,
            nodeIntegration: false,
        },
    });
    if (process.env['ELECTRON_RENDERER_URL'])
        mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
    else mainWindow.loadFile(join(__dirname, '../renderer/index.html'));

    // Debounce resize: the native event fires at monitor refresh rate (60-144fps).
    // Each call does setBounds × N cells + IPC serialisation — far too often.
    // 8ms debounce keeps layout feeling instant while capping at ~125fps max.
    let resizeDebounce: ReturnType<typeof setTimeout> | null = null;
    mainWindow.on('resize', () => {
        if (resizeDebounce) clearTimeout(resizeDebounce);
        resizeDebounce = setTimeout(() => {
            layoutAllCells();
            pushGridState();
            resizeDebounce = null;
        }, 8);
    });

    mainWindow.on('maximize', () =>
        mainWindow?.webContents.send(IPC.WINDOW_MAXIMIZED_CHANGE, true),
    );
    mainWindow.on('unmaximize', () =>
        mainWindow?.webContents.send(IPC.WINDOW_MAXIMIZED_CHANGE, false),
    );

    startCellHoverPolling();

    // Clear stats interval when window is closed to prevent dangling timers
    mainWindow.on('closed', () => {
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
        mainWindow?.webContents.send(IPC.MOBILE_EMULATION_STATE, {
            enabled: mobileEmulation,
        } as MobileEmulationStatePayload);
    });
    startStatsPolling();

    // Native menu bar with Help entry
    const menu = Menu.buildFromTemplate([
        {
            label: 'File',
            submenu: [
                {
                    label: 'Save Session',
                    accelerator: 'CmdOrCtrl+S',
                    click: () => saveSession(),
                },
                {
                    label: 'Load Session',
                    accelerator: 'CmdOrCtrl+O',
                    click: () => loadSession(),
                },
                {type: 'separator'},
                {role: 'quit'},
            ],
        },
        {
            label: 'Edit',
            submenu: [
                {
                    label: 'Settings…',
                    accelerator: 'CmdOrCtrl+,',
                    click: () => {
                        dialog.showMessageBox(mainWindow!, {
                            type: 'info',
                            title: 'Settings',
                            message: 'IP Echo URL',
                            detail: `Current: ${ipEchoUrl}\n\nThe IP Echo URL is fetched through each cell's proxy to verify its exit IP. It must return JSON with an "ip" field.\n\nDefault: https://ipapi.co/json/\n\nTo change: edit the value in the Config panel (☰ button) or type it here.`,
                            buttons: ['OK'],
                        });
                    },
                },
            ],
        },
        {
            label: 'Grid',
            submenu: [
                {
                    label: 'Verify All Proxies',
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
                    label: 'Reload All Cells',
                    accelerator: 'CmdOrCtrl+Shift+R',
                    click: () => {
                        for (const cell of activeCells.values())
                            cell.view.webContents.reload();
                    },
                },
                {
                    label: 'Hard Reload All Cells',
                    accelerator: 'CmdOrCtrl+Shift+F5',
                    click: () => {
                        for (const cell of activeCells.values())
                            cell.view.webContents.reloadIgnoringCache();
                    },
                },
                {type: 'separator'},
                // Grid size presets — accessible from menu bar for keyboard-driven workflows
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
                    label: '2×3 Grid (default)',
                    accelerator: 'CmdOrCtrl+2',
                    click: () => {
                        gridCols = 3;
                        gridRows = 2;
                        columnWeights = defaultWeights(3);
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
                    click: () => openHelpWindow(),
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
ipcMain.handle(IPC.OPEN_HELP, () => openHelpWindow());

// WebContentsViews always composite above the renderer; temporarily remove them
// so React popovers/dropdowns can be seen, then restore with correct bounds.
ipcMain.handle(IPC.CELLS_HIDE, (): void => {
    if (!mainWindow) return;
    for (const cell of activeCells.values()) {
        mainWindow.contentView.removeChildView(cell.view);
    }
});

ipcMain.handle(IPC.CELLS_SHOW, (): void => {
    if (!mainWindow) return;
    for (const cell of activeCells.values()) {
        const bounds = getCellViewBounds(cell.slotIndex);
        if (bounds) cell.view.setBounds(bounds);
        mainWindow.contentView.addChildView(cell.view);
    }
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
        for (const cell of activeCells.values()) {
            const wc = cell.view.webContents;
            const ses = wc.session;
            switch (args.mode) {
                case 'normal':
                    wc.reload();
                    break;
                case 'hard':
                    wc.reloadIgnoringCache();
                    break;
                case 'hard-clear-cookies':
                    await ses.clearStorageData({storages: ['cookies']});
                    wc.reloadIgnoringCache();
                    break;
                case 'clear-all':
                    await ses.clearStorageData({
                        storages: [
                            'cookies',
                            'localstorage',
                            'indexdb',
                            'serviceworkers',
                            'caches',
                        ],
                    });
                    wc.reloadIgnoringCache();
                    break;
            }
        }
    },
);

ipcMain.handle(IPC.CELLS_CLOSE_ALL, (): void => {
    if (!mainWindow) return;
    // Snapshot keys first — modifying the map while iterating is unsafe
    const slots = Array.from(activeCells.keys());
    for (const slotIndex of slots) {
        const cell = activeCells.get(slotIndex);
        if (!cell) continue;
        mainWindow.contentView.removeChildView(cell.view);
        cell.view.webContents.close();
        activeCells.delete(slotIndex);
        sessionCredentials.delete(cell.partition);
    }
    pushGridState();
    pushParkedTray();
});
// ── Staggered batch launch ────────────────────────────────────────────────
// Launches cells in waves of `concurrency` with `delayMs` between each wave.
// This prevents all sessions hitting their proxies simultaneously, which can
// trigger rate-limiting on shared proxy endpoints or verification APIs.

async function launchOneCell(
    item: BatchLaunchItem,
    event: Electron.IpcMainInvokeEvent,
): Promise<void> {
    if (!mainWindow) return;
    const {slotIndex, proxyLine, url, reuseSession = false} = item;

    // Inline of CELL_LAUNCH logic to avoid double IPC overhead
    const proxy = parseProxyLine(proxyLine);
    const partition = reuseSession
        ? `persist:cell-${slotIndex}`
        : `cell-${slotIndex}-${Date.now()}`;
    const cellId = `cell-${slotIndex}`;

    const existing = activeCells.get(slotIndex);
    if (existing) {
        mainWindow.contentView.removeChildView(existing.view);
        existing.view.webContents.close();
        activeCells.delete(slotIndex);
        sessionCredentials.delete(existing.partition);
    }

    const ses = electronSession.fromPartition(partition);
    if (proxy.valid) {
        await ses.setProxy({proxyRules: `${proxy.host}:${proxy.port}`});
        if (proxy.username && proxy.password)
            sessionCredentials.set(partition, {
                username: proxy.username,
                password: proxy.password,
            });
    }

    const view = new WebContentsView({
        webPreferences: {
            session: ses,
            contextIsolation: true,
            nodeIntegration: false,
        },
    });
    const bounds = getCellViewBounds(slotIndex);
    if (bounds) view.setBounds(bounds);
    mainWindow.contentView.addChildView(view);

    const cell: ActiveCell = {
        view,
        partition,
        persistent: reuseSession,
        slotIndex,
        status: 'loading',
        proxy: proxy.valid ? proxy : undefined,
        muted: false,
    };
    activeCells.set(slotIndex, cell);

    const wc = view.webContents;
    const pushStatus = (status: ActiveCell['status']): void => {
        cell.status = status;
        event.sender.send(IPC.CELL_STATUS_UPDATE, {
            cellId,
            status,
        } as CellStatusUpdatePayload);
        pushGridState();
    };
    const nav = (): void => pushNavState(slotIndex, wc);
    wc.on('did-start-loading', nav);
    wc.on('did-stop-loading', nav);
    wc.on('did-finish-load', nav);
    wc.on('did-navigate', nav);
    wc.on('did-navigate-in-page', nav);
    wc.on('did-start-loading', () => pushStatus('loading'));
    wc.on('did-finish-load', () => pushStatus('live'));
    wc.on('did-stop-loading', () => {
        if (cell.status === 'loading') pushStatus('live');
    });
    wc.on('did-fail-load', (_e, errorCode) => {
        if (errorCode !== -3) pushStatus('dead');
    });

    if (mobileEmulation) applyMobileEmulation(wc, true);

    pushStatus('loading');
    wc.loadURL(url || 'about:blank').catch(() => pushStatus('dead'));
    verifyProxy(slotIndex, ses);
}

ipcMain.handle(
    IPC.CELLS_LAUNCH_BATCH,
    async (event, args: CellsLaunchBatchArgs): Promise<void> => {
        const {items, concurrency, delayMs} = args;
        // Process in waves of `concurrency` items, waiting `delayMs` between waves
        for (let i = 0; i < items.length; i += concurrency) {
            const wave = items.slice(i, i + concurrency);
            await Promise.all(wave.map((item) => launchOneCell(item, event)));
            if (i + concurrency < items.length && delayMs > 0) {
                await new Promise<void>((resolve) =>
                    setTimeout(resolve, delayMs),
                );
            }
        }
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

ipcMain.handle(
    IPC.SET_CELL_CHROME_VISIBLE,
    (_e, args: {visible: boolean}): void => {
        cellChromeVisible = args.visible;
        layoutAllCells(); // reposition all live cells with new effective chrome height
        pushGridState();
    },
);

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
    async (_e, args: ExportResultsArgs): Promise<boolean> => {
        if (!mainWindow) return false;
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
        if (!filePath) return false;
        await writeFile(filePath, args.content, 'utf-8');
        return true;
    },
);

// Renderer calls this on mount so it gets current state even if it missed the
// did-finish-load push (which fires before React effects register listeners).
ipcMain.handle(IPC.GET_GRID_STATE, (): GridStatePayload => buildGridState());
ipcMain.handle(IPC.SET_IP_ECHO_URL, (_e, a: SetIpEchoUrlArgs): void => {
    ipEchoUrl = a.url || DEFAULT_IP_ECHO_URL;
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
ipcMain.handle(IPC.SESSION_SAVE, async (): Promise<void> => {
    await saveSession();
});
ipcMain.handle(IPC.SESSION_LOAD, async (): Promise<void> => {
    await loadSession();
});

ipcMain.handle(
    IPC.SET_MOBILE_EMULATION,
    (_e, args: SetMobileEmulationArgs): void => {
        mobileEmulation = args.enabled;
        applyMobileEmulationToAll(mobileEmulation);
        mainWindow?.webContents.send(IPC.MOBILE_EMULATION_STATE, {
            enabled: mobileEmulation,
        } as MobileEmulationStatePayload);
    },
);

ipcMain.handle(IPC.CELL_CLOSE, (_e, a: CellCloseArgs): void => {
    const cell = activeCells.get(a.slotIndex);
    if (!cell) return;
    mainWindow?.contentView.removeChildView(cell.view);
    cell.view.webContents.close();
    activeCells.delete(a.slotIndex);
    sessionCredentials.delete(cell.partition);
    pushGridState();
    pushParkedTray();
});

ipcMain.handle(IPC.GRID_SET_SIZE, (_e, args: GridSetSizeArgs): void => {
    const newCols = Math.max(1, Math.min(args.cols, 30));
    const newRows = Math.max(1, Math.min(args.rows, 20));
    const newSlotCount = newCols * newRows;
    const oldSlotCount = gridCols * gridRows;

    if (newSlotCount < oldSlotCount) {
        for (const slotIndex of Array.from(activeCells.keys())) {
            if (slotIndex >= newSlotCount) parkCell(slotIndex);
        }
    }

    gridCols = newCols;
    gridRows = newRows;
    columnWeights = defaultWeights(newCols);
    rowWeights = defaultWeights(newRows);
    layoutAllCells();

    if (newSlotCount > oldSlotCount) {
        const remountPromises: Promise<void>[] = [];
        for (const [partition, parked] of parkedCells) {
            if (
                parked.originalSlotIndex < newSlotCount &&
                !activeCells.has(parked.originalSlotIndex)
            )
                remountPromises.push(
                    remountCell(partition, parked.originalSlotIndex),
                );
        }
        Promise.all(remountPromises).then(() => {
            pushGridState();
            pushParkedTray();
        });
        return;
    }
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
    parkedCells.delete(a.partition);
    sessionCredentials.delete(a.partition);
    pushParkedTray();
});

ipcMain.handle(
    IPC.CELL_LAUNCH,
    async (event, args: CellLaunchArgs): Promise<CellLaunchResult> => {
        if (!mainWindow) throw new Error('No main window');
        const {slotIndex, proxyLine, url, reuseSession = false} = args;
        const proxy = parseProxyLine(proxyLine);
        const partition = reuseSession
            ? `persist:cell-${slotIndex}`
            : `cell-${slotIndex}-${Date.now()}`;
        const cellId = `cell-${slotIndex}`;

        const existing = activeCells.get(slotIndex);
        if (existing) {
            mainWindow.contentView.removeChildView(existing.view);
            existing.view.webContents.close();
            activeCells.delete(slotIndex);
            sessionCredentials.delete(existing.partition);
        }

        const ses = electronSession.fromPartition(partition);
        if (proxy.valid) {
            await ses.setProxy({proxyRules: `${proxy.host}:${proxy.port}`});
            if (proxy.username && proxy.password)
                sessionCredentials.set(partition, {
                    username: proxy.username,
                    password: proxy.password,
                });
        }

        const view = new WebContentsView({
            webPreferences: {
                session: ses,
                contextIsolation: true,
                nodeIntegration: false,
            },
        });
        const bounds = getCellViewBounds(slotIndex);
        if (bounds) view.setBounds(bounds);
        mainWindow.contentView.addChildView(view);

        const cell: ActiveCell = {
            view,
            partition,
            persistent: reuseSession,
            slotIndex,
            status: 'loading',
            proxy: proxy.valid ? proxy : undefined,
            muted: false,
        };
        activeCells.set(slotIndex, cell);

        const wc = view.webContents;
        const pushStatus = (status: ActiveCell['status']): void => {
            cell.status = status;
            event.sender.send(IPC.CELL_STATUS_UPDATE, {
                cellId,
                status,
            } as CellStatusUpdatePayload);
            pushGridState();
        };
        const nav = (): void => pushNavState(slotIndex, wc);
        wc.on('did-start-loading', nav);
        wc.on('did-stop-loading', nav);
        wc.on('did-finish-load', nav);
        wc.on('did-navigate', nav);
        wc.on('did-navigate-in-page', nav);
        wc.on('did-start-loading', () => pushStatus('loading'));
        wc.on('did-finish-load', () => pushStatus('live'));
        wc.on('did-stop-loading', () => {
            if (cell.status === 'loading') pushStatus('live');
        });
        wc.on('did-fail-load', (_e, errorCode) => {
            if (errorCode !== -3) pushStatus('dead');
        });

        // Apply mobile emulation to this cell if the global toggle is on (§4)
        if (mobileEmulation) applyMobileEmulation(wc, true);

        pushStatus('loading');
        wc.loadURL(url).catch(() => pushStatus('dead'));
        verifyProxy(slotIndex, ses);
        return {cellId};
    },
);

ipcMain.handle(IPC.CELL_NAVIGATE_BACK, (_e, a: CellNavArgs): void => {
    activeCells.get(a.slotIndex)?.view.webContents.goBack();
});
ipcMain.handle(IPC.CELL_NAVIGATE_FORWARD, (_e, a: CellNavArgs): void => {
    activeCells.get(a.slotIndex)?.view.webContents.goForward();
});
ipcMain.handle(IPC.CELL_LOAD_URL, (_e, a: CellLoadUrlArgs): void => {
    activeCells
        .get(a.slotIndex)
        ?.view.webContents.loadURL(a.url)
        .catch(() => {});
});
ipcMain.handle(
    IPC.CELL_RELOAD,
    async (_e, args: CellReloadArgs): Promise<void> => {
        const cell = activeCells.get(args.slotIndex);
        if (!cell) return;
        const wc = cell.view.webContents;
        const ses = wc.session;
        switch (args.mode) {
            case 'normal':
                wc.reload();
                break;
            case 'hard':
                wc.reloadIgnoringCache();
                break;
            case 'hard-clear-cookies':
                await ses.clearStorageData({storages: ['cookies']});
                wc.reloadIgnoringCache();
                break;
            case 'clear-all':
                await ses.clearStorageData({
                    storages: [
                        'cookies',
                        'localstorage',
                        'indexdb',
                        'serviceworkers',
                        'caches',
                    ],
                });
                wc.reloadIgnoringCache();
                break;
        }
    },
);

app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
