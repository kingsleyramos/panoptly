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
    const history = wc.navigationHistory;
    mainWindow?.webContents.send(IPC.CELL_NAV_STATE, {
        slotIndex,
        url: wc.getURL(),
        canGoBack: history.canGoBack(),
        canGoForward: history.canGoForward(),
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
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
         background: #141414; color: #d4d4d4; padding: 28px 32px 36px;
         font-size: 13px; line-height: 1.65; }
  h1 { font-size: 18px; font-weight: 700; color: #f0f0f0; margin-bottom: 4px; letter-spacing: -0.01em; }
  .subtitle { font-size: 12px; color: #666; margin-bottom: 28px; }
  h2 { font-size: 11px; font-weight: 700; color: #888; letter-spacing: 0.06em; text-transform: uppercase;
       margin: 28px 0 10px; border-bottom: 1px solid #2a2a2a; padding-bottom: 6px; }
  p { color: #bbb; margin-bottom: 8px; }
  ul, ol { padding-left: 18px; margin-bottom: 10px; }
  li { color: #bbb; margin-bottom: 4px; }
  b, strong { color: #e0e0e0; font-weight: 600; }
  code { background: #1e1e1e; border: 1px solid #333; padding: 1px 6px; border-radius: 4px;
         font-size: 11px; color: #9cdcfe; font-family: 'Cascadia Code', 'Consolas', monospace; }
  pre { background: #1a1a1a; border: 1px solid #2e2e2e; padding: 12px 16px; border-radius: 6px;
        font-size: 11px; color: #9cdcfe; margin: 8px 0 12px; font-family: 'Cascadia Code', 'Consolas', monospace;
        line-height: 1.6; }
  .row { display: flex; gap: 12px; margin-bottom: 6px; align-items: baseline; }
  .label { color: #c8c8c8; font-weight: 600; min-width: 160px; flex-shrink: 0; font-size: 12px; }
  kbd { display: inline-block; background: #1e1e1e; border: 1px solid #444; border-bottom-width: 2px;
        padding: 1px 6px; border-radius: 4px; font-size: 10px; font-family: monospace; color: #ccc; }
  .green { color: #4ade80; } .amber { color: #fbbf24; } .red { color: #f87171; } .blue { color: #60a5fa; }
  .tip { background: #1a1f2e; border: 1px solid #2a3448; border-left: 3px solid #3b82f6;
         padding: 8px 12px; border-radius: 4px; margin: 10px 0; font-size: 12px; color: #94a3b8; }
  footer { margin-top: 32px; color: #3a3a3a; font-size: 11px; border-top: 1px solid #222; padding-top: 14px; }
  a { color: #60a5fa; text-decoration: none; }
</style>
</head>
<body>
<h1><span style="color:#f59e0b">Pan</span>optly</h1>
<div class="subtitle">User Guide · v0.2</div>

<h2>What is Panoptly?</h2>
<p>A multi-browser grid tool that opens many fully isolated browser sessions in one window.
Each cell has its own proxy, cookies, and session — completely separate from every other cell.
Use it to test websites across many proxy exit IPs simultaneously.</p>

<h2>Quick Start</h2>
<ol>
  <li>Set <b>Rows</b> and <b>Cols</b> in the toolbar to define your grid size.</li>
  <li>Type a URL in the <b>Quick Launch</b> URL field (e.g. <code>https://example.com</code>).</li>
  <li>Click <b>⚡ Quick Launch</b> to open that URL in every empty cell.</li>
  <li>Or use the Config panel: import proxies + URLs, then click <b>Launch / Navigate All</b>.</li>
</ol>

<h2>Menu Bar</h2>
<div class="row"><span class="label">File → Save Session</span><span>Saves the current grid layout, proxies, and URLs to a JSON file. <kbd>Ctrl+S</kbd></span></div>
<div class="row"><span class="label">File → Load Session</span><span>Restores a saved session — cells come back as parked/dormant. <kbd>Ctrl+O</kbd></span></div>
<div class="row"><span class="label">File → Export</span><span>Export results to CSV, TSV, or JSON, or copy IPs/data to clipboard. <kbd>Ctrl+Shift+I</kbd> copies IPs.</span></div>
<div class="row"><span class="label">Edit → Settings</span><span>Configure the IP Echo URL used for proxy verification. <kbd>Ctrl+,</kbd></span></div>
<div class="row"><span class="label">Grid → Verify All</span><span>Re-run proxy verification for every live cell. <kbd>Ctrl+Shift+E</kbd></span></div>
<div class="row"><span class="label">Grid → Reload All</span><span>Reload all live cells (normal or hard reload). <kbd>Ctrl+Shift+R</kbd></span></div>
<div class="row"><span class="label">Grid → Presets</span><span>Jump to a common grid layout: 1×1, 2×3, 3×4, 5×6. <kbd>Ctrl+1–6</kbd></span></div>
<div class="row"><span class="label">View → Proxy Labels</span><span>Toggle proxy nickname labels visible in the grid cells.</span></div>
<div class="row"><span class="label">View → Cell Browser Bars</span><span>Show or hide the per-cell browser chrome strip (back/forward/reload/URL) on every cell.</span></div>
<div class="row"><span class="label">View → Toggle Fullscreen</span><span>Enter or leave fullscreen.</span></div>
<div class="row"><span class="label">Help → User Guide</span><span>Opens this window. <kbd>F1</kbd></span></div>
<p style="margin-top:8px">Click a top-bar menu to open it; while one is open, hovering another menu name switches straight to it.</p>

<h2>Toolbar</h2>
<div class="row"><span class="label">Rows / Cols</span><span>Grid dimensions. Change and press <kbd>Enter</kbd> to resize. Shrinking parks excess cells; growing remounts them.</span></div>
<div class="row"><span class="label">Grid preset (⠿)</span><span>Pick a common grid size from the dropdown. Shows rows × cols and description.</span></div>
<div class="row"><span class="label">Config toggle</span><span>Opens or closes the Config panel. The panel is resizable — drag the amber dot handle.</span></div>
<div class="row"><span class="label">Proxy field</span><span>Single proxy for Quick Launch. Formats: <code>user:pass@host:port</code> · <code>host:port:user:pass</code> · <code>host:port</code></span></div>
<div class="row"><span class="label">URL field</span><span>URL to load when Quick Launch is triggered. Press <kbd>Enter</kbd> to launch.</span></div>
<div class="row"><span class="label">⚡ Quick Launch</span><span>Proxy filled → launch/relaunch every slot. No proxy → navigate live cells, launch empty ones.</span></div>

<h2>Config Panel</h2>
<p>Drag the amber dot handle below it to resize. The toolbar contains:</p>
<ul>
  <li><b>Proxies ▾</b> — Bulk import: paste one proxy per line. Line 0 → slot 0, etc.</li>
  <li><b>URLs ▾</b> — Same, but for URLs.</li>
  <li><b>Filter dropdowns</b> — Filter the table by IP/Geo, Proxy Status, URL, or Browser state.</li>
  <li><b>Mute All / Verify All / Reload All / Close All</b> — Batch operations on all live cells.</li>
  <li><b>Launch / Navigate All</b> — Apply every configured proxy + URL to its slot.</li>
</ul>
<p>The table shows every grid slot:</p>
<ul>
  <li><b>#</b> — Slot index (0-based). Click to sort.</li>
  <li><b>Proxy</b> — Editable inline. Press <kbd>Enter</kbd> to relaunch with the new proxy.</li>
  <li><b>IP / Geo</b> — Verified exit IP and location. Click to copy the IP.</li>
  <li><b>Proxy Status</b> — <span class="green">Verified</span> · <span class="red">Unreachable</span> (hover for reason) · <span class="amber">Checking…</span></li>
  <li><b>URL</b> — Editable. Press <kbd>Enter</kbd> to navigate the live cell immediately.</li>
  <li><b>Browser</b> — The page load state (see below): <span class="blue">● idle</span> · <span class="amber">● loading</span> · <span class="green">● live</span> · <span class="red">● error</span></li>
  <li><b>Actions</b> — Back / Forward / <b>Reload</b> (left-click; shows <b>Stop</b> while loading) / Mute / Close. Right-click Reload for hard-reload and relaunch options. Empty slots show a Launch button.</li>
</ul>
<p><b>Hover highlight:</b> hover a table row → the matching grid cell gets an amber outline, and vice versa.</p>

<h2>Browser Status</h2>
<p>The <b>Browser</b> column (and the cell's load state) reflects <b>only the page navigation lifecycle</b> — it is completely independent of the proxy. Proxy health is shown separately in the <b>Proxy Status</b> column and the cell's WiFi/Shield badge.</p>
<div class="row"><span class="label"><span class="blue">● idle</span></span><span>The browser is open but no page has been loaded yet (e.g. launched without a URL, or a blank cell).</span></div>
<div class="row"><span class="label"><span class="amber">● loading</span></span><span>A page is currently loading.</span></div>
<div class="row"><span class="label"><span class="green">● live</span></span><span>The current page finished loading successfully.</span></div>
<div class="row"><span class="label"><span class="red">● error</span></span><span>Navigation failed (DNS, connection, or proxy-level failure that stopped the page from loading).</span></div>

<h2>Per-Cell Browser Chrome</h2>
<p>Each live cell has a compact strip at the top (toggle it for all cells via <b>View → Cell Browser Bars</b>):</p>
<ul>
  <li><b>← →</b> — Back and Forward navigation.</li>
  <li><b>↺ Reload</b> — Left-click to reload (it becomes <b>✕ Stop</b> while the page is loading). <b>Right-click</b> for the full menu: Reload · Hard reload (ignore cache) · Hard reload + clear cookies · Clear all &amp; reload · Relaunch (fresh session) · Relaunch (reuse session).</li>
  <li><b>URL bar</b> — Current URL. Edit and press <kbd>Enter</kbd> to navigate.</li>
  <li><b>WiFi / ShieldOff icon + IP</b> — Proxy exit IP. <span class="green">WiFi</span> = verified. <span class="red">ShieldOff</span> = failed (hover for reason). Click to copy IP. <span style="color:#666">—</span> = no proxy configured.</li>
  <li><b>Speaker icon</b> — Mute/unmute this cell. Amber = muted. Audio is suppressed without pausing the page.</li>
  <li><b>✕ Close</b> — Close the cell and destroy its session.</li>
</ul>
<div class="tip"><b>Reload vs Relaunch:</b> Reload re-fetches the page in the same browser session (cookies and storage intact). Relaunch tears down and recreates the cell's browser — "fresh" starts from a clean session, "reuse" keeps the existing cookies/storage.</div>

<h2>Exporting Data</h2>
<p>Use <b>File → Export</b> from the menu bar. Options:</p>
<ul>
  <li>Export CSV / TSV / JSON — all rows or live-only — saved via a native file dialog.</li>
  <li>Copy IPs to clipboard — tab-separated: IP, Geo, Label/Proxy. <kbd>Ctrl+Shift+I</kbd></li>
  <li>Copy as TSV — paste directly into Google Sheets or Excel.</li>
</ul>
<div class="tip">The Config panel must be open to export (it holds the live session data).</div>

<h2>Audio</h2>
<p>Each cell plays audio independently. Mute controls:</p>
<ul>
  <li><b>Cell chrome</b> — Speaker icon mutes/unmutes that cell.</li>
  <li><b>Config panel Actions column</b> — Speaker icon per row.</li>
  <li><b>Mute All / Unmute All</b> — Smart toggle in the Config panel toolbar.</li>
</ul>
<p>A muted cell shows the speaker icon in amber in its browser chrome strip.</p>

<h2>Proxy Formats</h2>
<pre>user:pass@host:port      (recommended)
host:port:user:pass      (colon-separated)
host:port                (unauthenticated)</pre>

<h2>Proxy Verification</h2>
<p>Each cell fetches the <b>IP Echo URL</b> (default: <code>https://ipapi.co/json/</code>) through its proxy to confirm it works and reveal the exit IP. Change the URL via <b>Edit → Settings</b>.</p>
<p><b>Automatic checking</b> — verification runs on its own; you don't need to trigger it manually:</p>
<ul>
  <li>Starts automatically once a proxy value is present (a short debounce after you finish typing/editing the proxy field).</li>
  <li><span class="red">Unreachable</span> proxies are retried frequently (about every 30 seconds) in case they recover.</li>
  <li><span class="green">Verified</span> proxies are re-checked occasionally (about every 3 minutes) to catch drops.</li>
  <li>Empty proxy fields are never checked — the status shows <b>—</b>.</li>
</ul>
<p>You can still force an immediate re-check of every live cell with <b>Grid → Verify All</b> (<kbd>Ctrl+Shift+E</kbd>).</p>
<p>Proxy Status values: <span class="green">Verified</span> (working, IP shown) · <span class="red">Unreachable</span> (failed — hover for the reason) · <span class="amber">Checking…</span> (verification in progress) · <b>—</b> (no proxy configured).</p>

<h2>Parked Cells</h2>
<p>When the grid shrinks, excess cells are <b>parked</b> — session preserved, browser suspended.
A tray at the bottom shows parked cells: <b>Remount</b> restores a cell to an open slot; <b>✕</b> removes it permanently.
Expanding the grid auto-remounts parked cells.</p>

<h2>Save / Load Sessions</h2>
<p>Sessions are JSON files containing the grid layout, proxies, and URLs. Parked cells are included. Default save location: <code>%APPDATA%\\Panoptly\\sessions\\</code></p>

<footer>Panoptly · Press F1 to reopen this guide · Close window when done.</footer>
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
                {
                    label: 'Export',
                    submenu: [
                        {
                            label: 'Export CSV (all rows)',
                            click: () =>
                                mainWindow?.webContents.send(
                                    IPC.TRIGGER_EXPORT,
                                    'csv-all',
                                ),
                        },
                        {
                            label: 'Export CSV (live only)',
                            click: () =>
                                mainWindow?.webContents.send(
                                    IPC.TRIGGER_EXPORT,
                                    'csv-live',
                                ),
                        },
                        {
                            label: 'Export TSV (all rows)',
                            click: () =>
                                mainWindow?.webContents.send(
                                    IPC.TRIGGER_EXPORT,
                                    'tsv-all',
                                ),
                        },
                        {
                            label: 'Export JSON (all rows)',
                            click: () =>
                                mainWindow?.webContents.send(
                                    IPC.TRIGGER_EXPORT,
                                    'json-all',
                                ),
                        },
                        {type: 'separator'},
                        {
                            label: 'Copy IPs to Clipboard',
                            accelerator: 'CmdOrCtrl+Shift+I',
                            click: () =>
                                mainWindow?.webContents.send(
                                    IPC.TRIGGER_EXPORT,
                                    'copy-ips',
                                ),
                        },
                        {
                            label: 'Copy as TSV (for spreadsheet)',
                            click: () =>
                                mainWindow?.webContents.send(
                                    IPC.TRIGGER_EXPORT,
                                    'copy-tsv',
                                ),
                        },
                    ],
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
                    accelerator: 'CmdOrCtrl+',
                    click: () => {
                        mainWindow?.webContents.send(IPC.OPEN_SETTINGS);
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
                {
                    label: 'Proxy Labels',
                    click: () => {
                        mainWindow?.webContents.send(IPC.TOGGLE_PROXY_LABELS);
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
            const bounds = getCellViewBounds(cell.slotIndex);
            if (bounds) cell.view.setBounds(bounds);
            mainWindow.contentView.addChildView(cell.view);
        }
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
