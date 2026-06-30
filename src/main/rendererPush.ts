/**
 * Renderer push: the single safe-send choke point and the push helpers that
 * have no circular dependencies with the remaining index.ts state.
 *
 * safeSend requires a live reference to the BrowserWindow — call
 * registerMainWindow(() => mainWindow) once at startup.
 *
 * Moved here:
 *   safeSend, clearVerified, httpStatusBySlot, onCellNavigated,
 *   pushNavState, pushParkedTray, pushSoloState.
 *
 * Still in index.ts (pending future splits):
 *   buildGridState / pushGridState — need effectiveLocation, labelBySlot, etc.
 *   pushMirrorState / sendAgentStateTo / reconcileMirrorLeader — mirror.ts
 *   pushCellStatus — calls pushGridState
 */

import type {BrowserWindow, WebContents} from 'electron';
import {IPC} from '../shared/ipc';
import {parkedCells} from './cellRegistry';
import {soloedSlot} from './gridState';
import type {
    CellNavStatePayload,
    CellProxyVerifiedPayload,
    ParkedCellInfo,
    ParkedTrayPayload,
} from '../shared/types';

// ── Main-window registration ──────────────────────────────────────────────

type GetMainWindow = () => BrowserWindow | null;
let _getMainWindow: GetMainWindow = () => null;

/** Register a live getter for the main BrowserWindow.  Pass `() => mainWindow`. */
export function registerMainWindow(fn: GetMainWindow): void { _getMainWindow = fn; }

// ── safeSend ──────────────────────────────────────────────────────────────

/** Single choke point for every renderer push. A queued event (a cell wc event,
 *  a stats interval, or an IPC reply) can fire after the window/renderer is torn
 *  down at quit; `mainWindow?.…` guards null but not *destroyed*, so the raw send
 *  throws an uncaught "Object has been destroyed". Route all sends here so none can
 *  throw during teardown. (Mirrors the same destroyed-window guards in
 *  getSlotRects/pushNavState/dom-ready, which the status-push sends had missed.) */
export function safeSend(channel: string, ...args: unknown[]): void {
    // This must NEVER throw — it runs from queued events during teardown. Check the
    // window is alive BEFORE touching `.webContents` (the getter itself throws
    // "Object has been destroyed" on a destroyed window), and wrap the whole thing
    // so a window/renderer torn down between the check and the send can't escape.
    try {
        const win = _getMainWindow();
        if (!win || win.isDestroyed()) return;
        const wc = win.webContents;
        if (!wc.isDestroyed()) wc.send(channel, ...args);
    } catch {
        /* window/renderer gone mid-send — drop it */
    }
}

// ── Per-cell nav state ────────────────────────────────────────────────────

/** Last main-frame HTTP status per slot (the table's Request-result column).
 *  Captured from did-navigate's httpResponseCode; overwritten on each navigation,
 *  so a relaunched slot self-corrects on its first nav (no cross-cell stale leak). */
export const httpStatusBySlot = new Map<number, number>();

/** did-navigate handler: record the main-frame HTTP status, then push nav state.
 *  Electron supplies code ≤ 0 when it has none (e.g. about:blank) — ignore those
 *  so the column keeps the last real code rather than flashing a 0. */
export function onCellNavigated(slotIndex: number, wc: WebContents, code: number): void {
    if (typeof code === 'number' && code > 0) httpStatusBySlot.set(slotIndex, code);
    pushNavState(slotIndex, wc);
}

export function pushNavState(slotIndex: number, wc: WebContents): void {
    // A queued nav event can fire after the cell's wc (or the window) is torn
    // down; reading navigationHistory/getURL on a destroyed wc throws an uncaught
    // main-process exception. Bail if either is gone.
    const win = _getMainWindow();
    if (wc.isDestroyed() || !win || win.isDestroyed()) return;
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

// ── Parked tray ───────────────────────────────────────────────────────────

export function pushParkedTray(): void {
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

// ── Solo state ────────────────────────────────────────────────────────────

export function pushSoloState(): void {
    safeSend(IPC.CELL_SOLO_STATE, {slotIndex: soloedSlot});
}

// ── Proxy verified badge ──────────────────────────────────────────────────

/** H-2: drop a slot's previous verify verdict in the renderer so the inspector
 *  shows "Verifying…" instead of the prior cell's stale "WORKING / IP" badge.
 *  Sent at the start of every (re)launch (before the async verify lands) and on
 *  close. */
export function clearVerified(slotIndex: number): void {
    safeSend(IPC.CELL_PROXY_VERIFIED, {slotIndex, ip: '', geo: '', dead: false, cleared: true} as CellProxyVerifiedPayload);
}
