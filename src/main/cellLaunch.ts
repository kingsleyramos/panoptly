/**
 * Cell launch + native-view lifecycle — how a proxied cell is BORN, WIRED, and
 * TORN DOWN. This is the orchestration layer that sits on top of the cellLifecycle
 * helpers (park / dispose / crash / status) and the cellHardening + cellEmulation
 * controls:
 *
 *   claimSlot       — atomically tear down + dispose any current occupant of a slot,
 *                     then bump its generation so in-flight launches/remounts bail
 *   createCellView  — build the WebContentsView + ActiveCell, composite into the window
 *   wireCellEvents  — wire status / nav / load-error / crash / emulation listeners
 *   wireEmulation   — UA + popup containment + scheme allow-list + per-frame identity
 *   launchCell      — the single launch path (CELL_LAUNCH + CELLS_LAUNCH_BATCH)
 *   remountCell      — bring a PARKED cell back live (re-applies its proxy — C-1)
 *   destroyAllActive — tear down every live cell (workspace open / restore)
 *
 * The window is read via getMainWindow() (appWindow.ts); index.ts owns it. All the
 * concurrency guards (generation token + slotSuperseded re-check after each await,
 * CONC-1/2/3) and the C-1 restore-path proxy re-apply are preserved exactly.
 */

import {WebContentsView, session as electronSession} from 'electron';
import type {Session, WebContents} from 'electron';
import {join} from 'path';
import {getMainWindow} from './appWindow';
import {
    activeCells, parkedCells, placeholderCells,
    sessionCredentials, rememberProxyCreds,
    bumpSlotGeneration, slotSuperseded,
} from './cellRegistry';
import type {ActiveCell} from './cellRegistry';
import {
    disposeCellSession, awaitPendingSessionClear,
    freshCellPartition, pushCellStatus,
    wireLoadErrorCapture, wireCrashDetection,
} from './cellLifecycle';
import {
    verifiedCountryBySlot, frameReady,
    emulationUserAgent, effectiveDevice,
    syncCellEmulation, applyCellIdentity, applyClientHints,
} from './cellEmulation';
import {applySessionHardening, maybeClearCookies} from './cellHardening';
import {verifyProxy} from './proxyVerify';
import {pushGridState} from './gridStateBuilder';
import {getCellViewBounds} from './gridLayout';
import {pushNavState, onCellNavigated, clearVerified, pushParkedTray} from './rendererPush';
import {mirrorMode, sendAgentStateTo} from './mirror';
import {getSettings} from './settingsStore';
import {resolveProxyCreds} from './proxyCredCache';
import {parseProxyLine} from '../shared/proxyParser';
import {proxyRulesFor, FAILCLOSED_PROXY} from '../shared/proxyRules';
import {sanitizeWebUrl, isSafeWebUrl} from '../shared/urlSafety';
import type {ProxyConfig, BatchLaunchItem, CellLaunchResult} from '../shared/types';

// The per-cell mirror agent injected into every cell's web view.
const CELL_AGENT_PRELOAD = join(__dirname, '../preload/cellAgent.js');

// ── Per-slot serialization (concurrency root-cause #1 + #2) ─────────────────

/** Atomically CLAIM a slot for a NEW occupant: tear down + dispose any active cell
 *  currently in it (the single owner of this teardown — previously copy-pasted into
 *  launchOneCell / CELL_LAUNCH / CELL_CREATE_PLACEHOLDER, and MISSING from
 *  remountCell = security H-1 / CONC-3), then bump the generation so any in-flight
 *  launch/remount holding an older token bails. Returns the new token, which the
 *  caller re-checks via slotSuperseded() after each await before committing. */
export function claimSlot(slotIndex: number): number {
    const existing = activeCells.get(slotIndex);
    if (existing) {
        getMainWindow()?.contentView.removeChildView(existing.view);
        if (!existing.view.webContents.isDestroyed()) existing.view.webContents.close();
        // Clear the old session's data (no-op for persistent — keeps its cookies).
        disposeCellSession(existing.partition, existing.persistent);
        activeCells.delete(slotIndex);
        sessionCredentials.delete(existing.partition);
    }
    verifiedCountryBySlot.delete(slotIndex); // M-13: a new occupant re-derives its own proxy country
    return bumpSlotGeneration(slotIndex);
}

/** Create the WebContentsView + ActiveCell for a slot and composite it into the
 *  window. The shared view-creation block used by launch AND remount (A-2). */
export function createCellView(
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
    getMainWindow()?.contentView.addChildView(view);
    const cell: ActiveCell = {view, partition, persistent, slotIndex, status: 'loading', proxy, muted};
    if (muted) view.webContents.setAudioMuted(true); // restore a saved mute on (re)mount
    return cell;
}

/** Wire the per-cell webContents event listeners (status, nav, load-error, crash,
 *  emulation). The shared event-wiring block used by launch AND remount (A-2/M-8) —
 *  did-navigate routes through onCellNavigated so the main-frame HTTP status is
 *  recorded on EVERY launch path (CELL_LAUNCH had dropped it). */
export function wireCellEvents(cell: ActiveCell): void {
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
    wireChromeShortcuts(wc);
}

/**
 * Standard browser keyboard shortcuts on a focused cell's page (the cell you
 * clicked into), intercepted before the page sees them so they act like Chrome:
 *   reload            Ctrl/Cmd+R, F5
 *   hard reload       Ctrl/Cmd+Shift+R, Ctrl+F5
 *   back / forward    Alt+left/right (win/linux), Cmd+left/right (mac)
 * Everything else falls through to the page untouched.
 */
function wireChromeShortcuts(wc: WebContents): void {
    const backFwdIsMeta = process.platform === 'darwin';
    wc.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown' || wc.isDestroyed()) return;
        const key = input.key.toLowerCase();
        const mod = input.control || input.meta; // Ctrl (win/linux) or Cmd (mac)
        if ((mod && key === 'r') || key === 'f5') {
            event.preventDefault();
            if (input.shift || (input.control && key === 'f5')) wc.reloadIgnoringCache();
            else wc.reload();
            return;
        }
        const navMod = backFwdIsMeta ? input.meta : input.alt;
        if (navMod && key === 'arrowleft') {
            event.preventDefault();
            if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
        } else if (navMod && key === 'arrowright') {
            event.preventDefault();
            if (wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
        }
    });
}

// Call once per freshly created cell WebContents: sets the initial UA and
// defers device metrics until the first frame commits.
export function wireEmulation(wc: WebContents, slotIndex: number): void {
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

export async function remountCell(
    partition: string,
    targetSlotIndex: number,
): Promise<void> {
    if (!getMainWindow()) return;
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
    if (!getMainWindow() || slotSuperseded(targetSlotIndex, token)) {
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

export function destroyAllActive(): void {
    for (const [, cell] of activeCells) {
        getMainWindow()?.contentView.removeChildView(cell.view);
        cell.view.webContents.close();
        disposeCellSession(cell.partition, cell.persistent);
    }
    activeCells.clear();
}

/**
 * The single launch path (A-2/M-8): both the single-cell `CELL_LAUNCH` handler and
 * the staggered `CELLS_LAUNCH_BATCH` go through here, so the two near-identical
 * bodies that had silently diverged (CELL_LAUNCH dropped the HTTP-status capture)
 * can't drift again. Concurrency-safe: the slot is claimed up-front, all awaits run
 * BEFORE the view exists / is in activeCells, and a generation-token re-check aborts
 * the build if a close/park/relaunch raced the awaits (CONC-1/CONC-2/M-10).
 */
export async function launchCell(item: BatchLaunchItem): Promise<CellLaunchResult> {
    const {slotIndex, proxyLine, url, reuseSession = false} = item;
    const cellId = `cell-${slotIndex}`;
    if (!getMainWindow()) return {cellId};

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
    if (!getMainWindow() || slotSuperseded(slotIndex, token)) return {cellId};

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
