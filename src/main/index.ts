import {
    app,
    BrowserWindow,
    ipcMain,
    dialog,
    Menu,
    screen,
    shell,
} from 'electron';
import {join} from 'path';
import {mkdir, writeFile, readFile} from 'fs/promises';
import {writeFileSync, readFileSync, existsSync} from 'fs';
import {IPC} from '../shared/ipc';
import {parseProxyLine} from '../shared/proxyParser';
import {defaultWeights} from '../shared/layout';
import {clampViewportWidth} from '../shared/emulation';
import {findLocation} from '../shared/locations';
import {buildRendererCSP} from '../shared/csp';
import {sanitizeWebUrl} from '../shared/urlSafety';
import {resolveProxyCreds} from './proxyCredCache';
import {applyExportPreset, applyWorkspaceSelection, restorableSettings, WORKSPACE_EXT, type ExportPreset, type WorkspaceExportSelection} from '../shared/workspaceExport';
import {FILE_MENU, COPY_IPS_TOKEN} from '../shared/menuCommands';
import {listWorkspaces, saveWorkspace, removeWorkspace} from './workspaceStore';
import type {Workspace} from '../shared/workspaces';
import {
    CHROME_HEIGHT,
    STATUS_BAR_HEIGHT,
    DEFAULT_IP_ECHO_URL,
    GRID_DRAG_HANDLE_HEIGHT,
    GRID_OUTER_PAD,
    GRID_TOP_PAD,
    GRID_PAGER_THICKNESS,
    GRID_SCROLLBAR_THICKNESS,
    GRID_SCROLL_GAP,
} from '../shared/constants';
import {isValidSessionFile, normalizeParkReason} from '../shared/sessionFile';
import {loadSettings, getSettings, setSettings, wasSettingsReset, flushSettings} from './settingsStore';
import {
    type ParkedCell,
    type ActiveCell,
    activeCells, errorHiddenSlots, parkedCells, placeholderCells,
    sessionCredentials, proxyAuth,
    rememberProxyCreds, bumpSlotGeneration,
} from './cellRegistry';
import {
    setGridCols,
    setGridRows,
    setColumnWeights,
    setRowWeights,
    panelHeight,
    setLatestUiState,
} from './gridState';
import {testProxyLine, verifyProxy} from './proxyVerify';
import {setMainWindow} from './appWindow';
import {
    registerSyncCellEmulation,
    layoutAllCells, cellOrder, cellCount,
    gridLayout, getSlotRects,
    getCellViewBounds, getSoloViewBounds,
} from './gridLayout';
import {
    safeSend, clearVerified,
    httpStatusBySlot,
    pushParkedTray,
} from './rendererPush';
import {
    emulationMode, setEmulationMode,
    viewportWidth, setViewportWidth,
    locationId, setLocationId,
    cellOverrides, cellLocationOverride, verifiedCountryBySlot,
    syncCellEmulation,
} from './cellEmulation';
import {
    lastCellHover, setLastCellHover,
    reconcileMirrorLeader,
} from './mirror';
import {pushGridState} from './gridStateBuilder';
import {
    reapplyProxyRulesToLiveCells, reapplyWebRtcPolicyToLiveCells,
    reloadOneCell,
} from './cellHardening';
import {buildSessionFile, currentGridPresetColumns} from './workspaceSnapshot';
import {listPresets, savePreset, deletePreset, setPresets, migratePoolsToPresets} from './launchPresets';
import {claimSlot, launchCell, remountCell, destroyAllActive} from './cellLaunch';
import {startStatsPolling, stopStatsPolling, registerStatsGovernorActions} from './stats';
import {registerMirrorHandlers} from './ipc/registerMirrorHandlers';
import {registerEmulationHandlers, registerEmulationPushGridState} from './ipc/registerEmulationHandlers';
import {registerCellUtilHandlers} from './ipc/registerCellUtilHandlers';
import {registerGridHandlers} from './ipc/registerGridHandlers';
import {registerCellActionHandlers} from './ipc/registerCellActionHandlers';
import {
    labelBySlot, defaultLabelBySlot,
    disposeCellSession,
    crashRetries,
    clearSoloIfGone, parkCell, enforceMemGovernor,
    registerCellLifecyclePushGridState,
} from './cellLifecycle';
import {log} from './log';
import {loadWindowState, setWindowState, flushWindowState} from './windowStateStore';
import type {WindowBounds} from './windowStateStore';
import type {
    CellLaunchArgs,
    CellLaunchResult,
    CellReloadArgs,
    CellCloseArgs,
    SetIpEchoUrlArgs,
    AppSettingsPatch,
    VerifyCellArgs,
    ParkReason,
    ParkedRemountArgs,
    ParkedDestroyArgs,
    SessionFile,
    WorkspaceUiState,
    WorkspaceRestoreArgs,
    EmulationMode,
    EmulationModeStatePayload,
    ViewportStatePayload,
    LocationStatePayload,
    ProxyTestResult,
    ProxiesTestArgs,
    WorkspaceExportArgs,
    WorkspaceExportSelectionArgs,
    WorkspaceSaveArgs,
    WorkspaceDeleteArgs,
    LaunchPreset,
    PresetSaveArgs,
    PresetSaveCurrentArgs,
    PresetDeleteArgs,
    ReloadAllArgs,
    ReloadManyArgs,
    ExportResultsArgs,
    CellCreatePlaceholderArgs,
    CellPlaceholderSetArgs,
    CellsLaunchBatchArgs,
    BatchLaunchItem,
    StartupNotices,
    ReloadMode,
} from '../shared/types';

// emulationMode, viewportWidth, locationId, cellOverrides, cellLocationOverride,
// verifiedCountryBySlot, effectiveLocation, effectiveDevice → cellEmulation.ts

// mirrorMode, mirrorLeaderSlot, lastCellHover → mirror.ts

// ── State ─────────────────────────────────────────────────────────────────
// index.ts OWNS the main window: it's created in createWindow() and published to
// appWindow.ts (setMainWindow) so non-owner modules (gridLayout / rendererPush /
// cellLifecycle) can read it via getMainWindow() instead of an injection setter.
let mainWindow: BrowserWindow | null = null;
// gridLayout still needs the post-layout emulation re-sync (cellEmulation imports
// layoutAllCells from gridLayout, so gridLayout can't import syncCellEmulation back).
registerSyncCellEmulation((wc, b, i) => syncCellEmulation(wc, b, i));

// safeSend → rendererPush.ts

// ── Sessions directory ────────────────────────────────────────────────────

function sessionsDir(): string {
    return join(app.getPath('userData'), 'sessions');
}

// The auto-saved snapshot of the last arrangement, restored on next launch when
// the "Restore last session on startup" setting is on.
function lastSessionPath(): string {
    return join(app.getPath('userData'), 'last-session.json');
}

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
// directIpCache / realIpInFlight / networkSignature / directIpCacheFresh /
// getRealPublicIp / testProxyLine / verifyProxy → proxyVerify.ts.
// clearVerified → rendererPush.ts (alongside safeSend).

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
// cellOrder / cellCount / gridLayout / getSlotRects / getCellViewBounds /
// getSoloViewBounds / layoutAllCells → gridLayout.ts.
// nextSlotIndex, freshCellPartition → cellLifecycle.ts
// buildGridState / pushGridState → gridStateBuilder.ts

// Inject pushGridState into cellLifecycle.ts (it can't import gridStateBuilder —
// gridStateBuilder reads cellLifecycle's label maps, which would be circular).
registerCellLifecyclePushGridState(() => pushGridState());
// Inject pushGridState into the emulation IPC handlers.
registerEmulationPushGridState(() => pushGridState());

// Capture per-cell page-load failures so the UI can show *why* a page didn't load
// (e.g. a proxy that fails auth → ERR_TOO_MANY_RETRIES). Remembers the Chromium
// errorCode + description on a real main-frame failure, and clears it on the next
// load attempt / success. Added as extra listeners so it composes with each launch
// path's existing status wiring.
// wireLoadErrorCapture, crashRetries, maybeAutoRecover, wireCrashDetection,
// labelBySlot, defaultLabelBySlot, frozenDefaultName,
// inFlightSessionClears, disposeCellSession, awaitPendingSessionClear,
// freshCellPartition → cellLifecycle.ts

// ── Cell launch + native-view lifecycle → cellLaunch.ts ─────────────────────
// claimSlot, createCellView, wireCellEvents, wireEmulation, launchCell,
// remountCell, destroyAllActive — how a proxied cell is born, wired, and torn
// down. pushCellStatus → cellLifecycle.ts.

// parkCell, enforceMemGovernor → cellLifecycle.ts
// Register parkCell + pushGridState into the stats governor (now imported from cellLifecycle).
registerStatsGovernorActions(
    (slot, reason, detail) => parkCell(slot, reason, detail ?? ''),
    () => pushGridState(),
);

// memBreachStreak, lastGovernorParkAt, governorPressureTick,
// statsIntervalId, memWarnActive, startStatsPolling → stats.ts

// remountCell, destroyAllActive, wireEmulation → cellLaunch.ts
// emulationUserAgent, syncCellEmulation, applyClientHints, applyEmulationToAll,
// applyCellIdentity, probeCellWebRtc, frameReady → cellEmulation.ts

// Mirror: mirrorMode, mirrorLeaderSlot, lastCellHover, slotForWebContents,
// agentStateFor, sendAgentStateTo, pushMirrorState, reconcileMirrorLeader,
// setMirrorMode, setMirrorLeader, mirrorBroadcastNav, relayLeaderStream,
// deliverTrustedClick, deliverTrustedKey → mirror.ts

// ── Location override ─────────────────────────────────────────────────────────
// Spoof the browser's Geolocation API + Accept-Language to a chosen city, so
// every cell "appears" elsewhere. This is the *browser* location signal only —
// IP-based geolocation still follows each cell's proxy exit IP.


// ── Stats polling → stats.ts ──────────────────────────────────────────────

// ── Save / Load ───────────────────────────────────────────────────────────

// proxyWithPassword, buildSessionFile → workspaceSnapshot.ts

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
    // Launch presets travel with the workspace (NAV-01). Only replace them when the
    // file actually carries a `presets` field — an older file (undefined) must not
    // wipe presets just migrated from the legacy pools.
    if (file.presets !== undefined) {
        setPresets(file.presets);
        safeSend(IPC.PRESETS_UPDATE, listPresets()); // the rail re-lists on restore
    }

    setGridCols(file.layout.columnWeights.length);
    setGridRows(file.layout.rowWeights.length);
    setColumnWeights(file.layout.columnWeights);
    setRowWeights(file.layout.rowWeights);
    // Prefer the full render mode from ui.emulation (captures DESKTOP, which the
    // legacy boolean mobileEmulation can't represent); fall back to it for old files.
    const savedMode = file.ui?.emulation?.mode;
    setEmulationMode(
        savedMode === 'mobile' || savedMode === 'desktop' || savedMode === 'off'
            ? savedMode
            : file.mobileEmulation
              ? 'mobile'
              : 'off',
    );
    // Restore the global viewport + location so they're authoritative on this side
    // too (the renderer re-applies them on reload, but cells relaunch from here).
    setViewportWidth(clampViewportWidth(file.ui?.emulation?.viewportWidth ?? 0));
    const savedLoc = file.ui?.emulation?.locationId ?? null;
    setLocationId(findLocation(savedLoc) ? savedLoc : null);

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
    // DLG-08: a restored workspace carries its own proxy passwords (they persist
    // in the file), so there is no cross-machine "re-enter password" case anymore.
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
// lastCellHover → mirror.ts (imported above)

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
                setLastCellHover(null);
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
            setLastCellHover(found);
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
    setMainWindow(mainWindow); // publish to appWindow.ts for non-owner modules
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
        stopStatsPolling();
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
                        setGridCols(1);
                        setGridRows(1);
                        setColumnWeights(defaultWeights(1));
                        setRowWeights(defaultWeights(1));
                        layoutAllCells();
                        pushGridState();
                    },
                },
                {
                    label: '2×2 Grid (default)',
                    accelerator: 'CmdOrCtrl+2',
                    click: () => {
                        setGridCols(2);
                        setGridRows(2);
                        setColumnWeights(defaultWeights(2));
                        setRowWeights(defaultWeights(2));
                        layoutAllCells();
                        pushGridState();
                    },
                },
                {
                    label: '3×4 Grid',
                    accelerator: 'CmdOrCtrl+3',
                    click: () => {
                        setGridCols(4);
                        setGridRows(3);
                        setColumnWeights(defaultWeights(4));
                        setRowWeights(defaultWeights(3));
                        layoutAllCells();
                        pushGridState();
                    },
                },
                {
                    label: '5×6 Grid (bulk)',
                    accelerator: 'CmdOrCtrl+6',
                    click: () => {
                        setGridCols(6);
                        setGridRows(5);
                        setColumnWeights(defaultWeights(6));
                        setRowWeights(defaultWeights(5));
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

// pushSoloState → rendererPush.ts
// clearSoloIfGone → cellLifecycle.ts
// CELL_OPEN_DEVTOOLS, CELL_SOLO → ipc/registerCellUtilHandlers.ts
registerCellUtilHandlers();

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

// Reload a set of cells in waves of `reloadConcurrency`, pausing `reloadDelayMs`
// between waves (mirrors the staggered launch). Default delay 0 → all at once, so
// existing behaviour is unchanged until the user opts into staggering. Each reload
// re-checks its own cell is still live (CONC-7).
async function reloadCellsStaggered(cells: ActiveCell[], mode: ReloadMode): Promise<void> {
    const {reloadConcurrency, reloadDelayMs} = getSettings();
    const conc = Math.max(1, reloadConcurrency);
    for (let i = 0; i < cells.length; i += conc) {
        const wave = cells.slice(i, i + conc);
        await Promise.all(wave.map((cell) => reloadOneCell(cell, mode)));
        if (i + conc < cells.length && reloadDelayMs > 0) {
            await new Promise<void>((resolve) => setTimeout(resolve, reloadDelayMs));
        }
    }
}

ipcMain.handle(
    IPC.CELLS_RELOAD_ALL,
    async (_e, args: ReloadAllArgs): Promise<void> => {
        // Snapshot the cells (a close during a clear await must not mutate the map
        // mid-iteration).
        await reloadCellsStaggered(Array.from(activeCells.values()), args.mode);
    },
);

ipcMain.handle(
    IPC.CELLS_RELOAD_MANY,
    async (_e, args: ReloadManyArgs): Promise<void> => {
        // Resolve the requested slots to their live cells (skip any already closed),
        // then reload them staggered by the same reload settings.
        const cells = args.slots
            .map((slot) => activeCells.get(slot))
            .filter((c): c is ActiveCell => c !== undefined);
        await reloadCellsStaggered(cells, args.mode);
    },
);

// CELLS_STOP_ALL → ipc/registerCellActionHandlers.ts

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

// applyWebRtcPolicy, applySessionHardening, reapplyProxyRulesToLiveCells,
// reapplyWebRtcPolicyToLiveCells, maybeClearCookies, reloadOneCell → cellHardening.ts
// WEBRTC_PROBE, probeCellWebRtc, cdpAttached, applyCellIdentity → cellEmulation.ts

// launchCell (the single launch path for CELL_LAUNCH + CELLS_LAUNCH_BATCH) → cellLaunch.ts

// A batch launch in progress, so CELLS_LAUNCH_CANCEL can stop the remaining
// waves (already-launched cells stay — cancel is non-destructive). `wake` lets
// cancel cut short the inter-wave delay instead of sitting it out.
let activeBatch: {cancelled: boolean; wake?: () => void} | null = null;

ipcMain.handle(IPC.CELLS_LAUNCH_CANCEL, (): void => {
    if (activeBatch) {
        activeBatch.cancelled = true;
        activeBatch.wake?.();
    }
});

ipcMain.handle(
    IPC.CELLS_LAUNCH_BATCH,
    async (_event, args: CellsLaunchBatchArgs): Promise<void> => {
        const {items, concurrency, delayMs} = args;
        const batch: {cancelled: boolean; wake?: () => void} = {cancelled: false};
        activeBatch = batch;
        // Only a multi-wave launch is cancellable (a single wave all starts at
        // once) — the renderer shows its Cancel banner on this signal.
        const multiWave = items.length > concurrency;
        let done = 0;
        const pushProgress = (active: boolean): void => {
            if (multiWave) safeSend(IPC.LAUNCH_PROGRESS, {total: items.length, done, active});
        };
        pushProgress(true);
        try {
            // Process in waves of `concurrency`, waiting `delayMs` between waves.
            for (let i = 0; i < items.length; i += concurrency) {
                if (batch.cancelled) break;
                const wave = items.slice(i, i + concurrency);
                await Promise.all(wave.map((item) => launchCell(item)));
                done += wave.length;
                pushProgress(true);
                if (i + concurrency < items.length && delayMs > 0) {
                    // Interruptible wait — cancel wakes it immediately.
                    await new Promise<void>((resolve) => {
                        const t = setTimeout(resolve, delayMs);
                        batch.wake = () => { clearTimeout(t); resolve(); };
                    });
                    batch.wake = undefined;
                }
            }
        } finally {
            if (activeBatch === batch) activeBatch = null;
            pushProgress(false); // clear the banner
        }
        enforceMemGovernor(); // park the excess once the batch settles
    },
);

// CELL_SET_MUTED, CELL_SET_LABEL → ipc/registerCellActionHandlers.ts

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

// CELL_PARK, CELL_SET_BODY_VISIBLE → ipc/registerCellActionHandlers.ts
// SET_CELL_CHROME_VISIBLE → ipc/registerGridHandlers.ts

// Renderer pushes its current view/table UI state (debounced) so a workspace save
// (incl. the auto-save on close, when the renderer may already be gone) captures it.
ipcMain.on(IPC.UI_STATE_PUSH, (_e, ui: WorkspaceUiState): void => {
    if (ui && typeof ui === 'object') setLatestUiState(ui);
});

// CELLS_MUTE_ALL, CELLS_UNMUTE_ALL → ipc/registerCellActionHandlers.ts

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

// Grid layout / sizing / paging / panel + side insets / cell-chrome visibility:
// GET_GRID_STATE, GRID_SET_WEIGHTS, GRID_SET_SIZING, GRID_SET_PAGE,
// GRID_SET_SCROLL, GRID_SET_SIZE, PANEL_HEIGHT_CHANGE, SIDE_INSETS_CHANGE,
// SET_CELL_CHROME_VISIBLE → ipc/registerGridHandlers.ts
registerGridHandlers();
// CELL_SET_MUTED/LABEL/PARK/SET_BODY_VISIBLE, CELLS_MUTE/UNMUTE/STOP_ALL,
// CELL_NAVIGATE_BACK/FORWARD, CELL_LOAD_URL → ipc/registerCellActionHandlers.ts
registerCellActionHandlers();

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
// PANEL_HEIGHT_CHANGE, SIDE_INSETS_CHANGE → ipc/registerGridHandlers.ts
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

// Launch presets (NAV-01). Save / delete mutate the in-memory list and auto-save it
// into last-session.json (so a preset survives a restart even without an explicit
// workspace Save); the list also rides every workspace Save / Export / snapshot.
ipcMain.handle(IPC.PRESET_LIST, (): LaunchPreset[] => listPresets());
ipcMain.handle(IPC.PRESET_SAVE, (_e, a: PresetSaveArgs): LaunchPreset[] => {
    const next = savePreset(a.name, {labels: a.labels, urls: a.urls, proxies: a.proxies});
    persistLastSession();
    safeSend(IPC.PRESETS_UPDATE, next); // keep the rail + any open sheet in sync
    return next;
});
// "Save current grid as preset" (workspace rail): main snapshots the live cells'
// columns WITH proxy passwords (the renderer only ever sees redacted lines).
ipcMain.handle(IPC.PRESET_SAVE_CURRENT, (_e, a: PresetSaveCurrentArgs): LaunchPreset[] => {
    const next = savePreset(a.name, currentGridPresetColumns());
    persistLastSession();
    safeSend(IPC.PRESETS_UPDATE, next);
    return next;
});
ipcMain.handle(IPC.PRESET_DELETE, (_e, a: PresetDeleteArgs): LaunchPreset[] => {
    const next = deletePreset(a.id);
    persistLastSession();
    safeSend(IPC.PRESETS_UPDATE, next);
    return next;
});

// The renderer pulls the auto-saved last session on mount to restore it (parked).
ipcMain.handle(IPC.SESSION_GET_LAST, (): SessionFile | null => readLastSession());

// Boot-time notices the renderer toasts once on first mount. getSettings()
// ensures the (cached) settings load has run so the reset flag is populated.
ipcMain.handle(IPC.STARTUP_NOTICES, (): StartupNotices => {
    getSettings();
    return {
        settingsReset: wasSettingsReset(),
    };
});

// ── Emulation + Mirror + cell-util IPC → ipc/ files ──────────────────────
// SET_EMULATION_MODE, SET_VIEWPORT_WIDTH, SET_LOCATION,
// SET_CELL_OVERRIDE, SET_CELL_LOCATION → ipc/registerEmulationHandlers.ts
// MIRROR_* / CELL_AGENT_CLICK → ipc/registerMirrorHandlers.ts
// CELL_OPEN_DEVTOOLS, CELL_SOLO → ipc/registerCellUtilHandlers.ts
registerEmulationHandlers();
registerMirrorHandlers();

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

// GRID_SET_SIZE → ipc/registerGridHandlers.ts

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

// CELL_NAVIGATE_BACK, CELL_NAVIGATE_FORWARD, CELL_LOAD_URL → ipc/registerCellActionHandlers.ts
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
    // One-time: fold any legacy global proxy pools into Launch presets (NAV-01).
    // Runs before the renderer's last-session restore, which keeps them if that
    // file predates presets, or replaces them if it carries its own.
    migratePoolsToPresets();
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
}).catch((err) => {
    log.error('app.startup', 'startup failed', { err: String(err) });
});
// Make sure a coalesced settings write isn't lost on a fast exit. The debounced
// settings store has no quit-flush of its own (CONC-6) — a setting changed in the
// last 250 ms before quit would otherwise be dropped.
app.on('before-quit', () => {
    flushSettings();
});
app.on('window-all-closed', () => {
    flushSettings();
    if (process.platform !== 'darwin') app.quit();
});
