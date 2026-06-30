/**
 * Cell lifecycle helpers: slot naming, session cleanup, crash recovery,
 * status push, park, and the awake-cell hard cap (enforceMemGovernor).
 *
 * Moved here from index.ts:
 *   labelBySlot, defaultLabelBySlot (label Maps — exported; index.ts mutates them)
 *   crashRetries (exported; claimSlot in index.ts calls .delete on slot close)
 *   inFlightSessionClears (internal)
 *   nextSlotIndex, freshCellPartition, frozenDefaultName
 *   disposeCellSession, awaitPendingSessionClear
 *   wireLoadErrorCapture, maybeAutoRecover, wireCrashDetection, pushCellStatus
 *   clearSoloIfGone, parkCell, enforceMemGovernor
 *
 * Still in index.ts (pending further splits):
 *   claimSlot — calls mainWindow directly + needs registerCellLifecycleDeps
 *   createCellView, wireCellEvents, wireCrashDetection — need mainWindow
 *   wireEmulation, remountCell, destroyAllActive, launchCell — heavy; full split later
 *
 * parkCell and pushCellStatus call mainWindow (for removeChildView) and
 * pushGridState (still in index.ts).  Both are injected via
 * registerCellLifecycleDeps to avoid a circular import.
 */

import {session as electronSession} from 'electron';
import type {BrowserWindow, WebContents} from 'electron';
import {IPC} from '../shared/ipc';
import {
    activeCells, parkedCells, placeholderCells,
    bumpSlotGeneration,
} from './cellRegistry';
import type {ActiveCell} from './cellRegistry';
import {
    soloedSlot, setSoloedSlot,
} from './gridState';
import {reconcileMirrorLeader} from './mirror';
import {layoutAllCells} from './gridLayout';
import {pushParkedTray, pushSoloState, safeSend} from './rendererPush';
import {getSettings} from './settingsStore';
import type {
    ParkReason,
    CellStatusUpdatePayload,
} from '../shared/types';

// ── Dependency injection ──────────────────────────────────────────────────

type GetMainWindowFn = () => BrowserWindow | null;
type PushGridStateFn = () => void;
let _getMainWindow: GetMainWindowFn = () => null;
let _pushGridState: PushGridStateFn = () => {};

/** Register the two index.ts callbacks needed by the lifecycle helpers.
 *  Call once at startup: `registerCellLifecycleDeps(() => mainWindow, pushGridState)`. */
export function registerCellLifecycleDeps(
    mainWindowFn: GetMainWindowFn,
    pushGridStateFn: PushGridStateFn,
): void {
    _getMainWindow = mainWindowFn;
    _pushGridState = pushGridStateFn;
}

// ── Label maps (exported — index.ts mutates them) ─────────────────────────

/** Per-slot label override (inline table rename). Cleared on slot close. */
export const labelBySlot = new Map<number, string>();

/** Frozen default cell name: the display position at creation, captured once
 *  per slot and held (does NOT follow live position). */
export const defaultLabelBySlot = new Map<number, string>();

/** Return (or initialize) the frozen position-at-creation default name. */
export function frozenDefaultName(slot: number, pos: number): string {
    let d = defaultLabelBySlot.get(slot);
    if (d === undefined) {
        d = String(pos);
        defaultLabelBySlot.set(slot, d);
    }
    return d;
}

// ── Slot naming helpers ───────────────────────────────────────────────────

/** One past the highest slot index currently in use (active + parked + placeholder). */
export function nextSlotIndex(): number {
    let max = -1;
    for (const i of activeCells.keys()) if (i > max) max = i;
    for (const i of placeholderCells.keys()) if (i > max) max = i;
    for (const pk of parkedCells.values()) if (pk.originalSlotIndex > max) max = pk.originalSlotIndex;
    return max + 1;
}

/** Pick a bounded, reusable partition name for a non-persistent cell.
 *  Reusing `cell-<slot>` across launch/close cycles caps the number of distinct
 *  Session objects at the grid size instead of growing one per launch. A name
 *  currently held by an active OR parked cell is skipped so a fresh launch can
 *  never share another live/preserved cell's session. */
export function freshCellPartition(slotIndex: number): string {
    const inUse = new Set<string>();
    for (const c of activeCells.values()) inUse.add(c.partition);
    for (const p of parkedCells.keys()) inUse.add(p);
    let name = `cell-${slotIndex}`;
    for (let k = 1; inUse.has(name); k++) name = `cell-${slotIndex}-r${k}`;
    return name;
}

// ── Session cleanup ───────────────────────────────────────────────────────

// L-8c: a teardown's un-awaited cache/storage clear can land AFTER a fast same-slot
// relaunch has already reused the `cell-<slot>` partition, wiping a sliver of the
// NEW session. Track the in-flight clear per partition so a reuse can await it first.
const inFlightSessionClears = new Map<string, Promise<void>>();

export function disposeCellSession(partition: string, persistent: boolean): void {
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
export async function awaitPendingSessionClear(partition: string): Promise<void> {
    const pending = inFlightSessionClears.get(partition);
    if (pending) await pending;
}

// ── Crash retry tracking (exported — claimSlot in index.ts calls .delete) ─

/** Per-slot crash-retry attempt count. Reset when a fresh wc is wired or slot closes. */
export const crashRetries = new Map<number, number>();

// ── Load error capture ────────────────────────────────────────────────────

export function wireLoadErrorCapture(wc: WebContents, cell: ActiveCell): void {
    const clear = (): void => {
        cell.mainFrameStatus = undefined;
        cell.navFailed = false;
        if (cell.loadError) {
            cell.loadError = undefined;
            _pushGridState();
        }
    };
    wc.session.webRequest.onCompleted({urls: ['*://*/*']}, (details) => {
        if (cell.view.webContents !== wc) return;
        if (details.resourceType === 'mainFrame') cell.mainFrameStatus = details.statusCode;
    });
    wc.on('did-start-loading', clear);
    wc.on('did-finish-load', () => {
        const s = cell.mainFrameStatus;
        if (typeof s === 'number' && s >= 400) {
            cell.loadError = {code: s, description: `HTTP ${s}`};
            cell.status = 'dead';
            _pushGridState();
            safeSend(IPC.CELL_STATUS_UPDATE, {
                cellId: `cell-${cell.slotIndex}`,
                status: 'dead',
            } as CellStatusUpdatePayload);
        } else if (cell.navFailed) {
            cell.status = 'dead';
            _pushGridState();
            safeSend(IPC.CELL_STATUS_UPDATE, {
                cellId: `cell-${cell.slotIndex}`,
                status: 'dead',
            } as CellStatusUpdatePayload);
        } else {
            clear();
        }
    });
    wc.on('did-fail-load', (_e, errorCode, errorDescription, url, isMainFrame) => {
        if (errorCode === -3 || isMainFrame === false) return;
        const failedUrl = String(url || '');
        if (!failedUrl || failedUrl === 'about:blank' || errorCode === -300) return;
        const description = String(errorDescription || '');
        cell.loadError = {code: errorCode, description};
        cell.navFailed = true;
        cell.status = 'dead';
        _pushGridState();
    });
}

// ── Status push ───────────────────────────────────────────────────────────

/** Push a cell's status to the renderer (per-cell + full grid). Module-level so
 *  launch and remount share ONE status-push path (wireCellEvents uses it too). */
export function pushCellStatus(cell: ActiveCell, status: ActiveCell['status']): void {
    cell.status = status;
    safeSend(IPC.CELL_STATUS_UPDATE, {
        cellId: `cell-${cell.slotIndex}`,
        status,
    } as CellStatusUpdatePayload);
    _pushGridState();
}

// ── Crash recovery ────────────────────────────────────────────────────────

function maybeAutoRecover(wc: WebContents, cell: ActiveCell): void {
    const s = getSettings();
    if (!s.crashAutoRecover) return;
    const attempts = crashRetries.get(cell.slotIndex) ?? 0;
    if (attempts >= s.crashMaxRetries) return;
    crashRetries.set(cell.slotIndex, attempts + 1);
    _pushGridState();
    const delay = s.crashRetryDelayMs * Math.pow(2, attempts);
    setTimeout(() => {
        if (cell.view.webContents !== wc || wc.isDestroyed()) return;
        if (cell.status !== 'crashed') return;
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

export function wireCrashDetection(wc: WebContents, cell: ActiveCell): void {
    crashRetries.delete(cell.slotIndex);
    const markCrashed = (): void => {
        if (cell.view.webContents !== wc) return;
        cell.status = 'crashed';
        _pushGridState();
        safeSend(IPC.CELL_STATUS_UPDATE, {
            cellId: `cell-${cell.slotIndex}`,
            status: 'crashed',
        } as CellStatusUpdatePayload);
        maybeAutoRecover(wc, cell);
    };
    wc.on('render-process-gone', markCrashed);
    wc.on('unresponsive', markCrashed);
}

// ── Park helpers ──────────────────────────────────────────────────────────

export function clearSoloIfGone(): void {
    if (soloedSlot !== null && !activeCells.has(soloedSlot)) {
        setSoloedSlot(null);
        pushSoloState();
    }
}

export function parkCell(slotIndex: number, reason: ParkReason, detail?: string): void {
    const cell = activeCells.get(slotIndex);
    if (!cell) return;
    const lastUrl = cell.view.webContents.getURL();
    const win = _getMainWindow();
    win?.contentView.removeChildView(cell.view);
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
    bumpSlotGeneration(slotIndex);
    clearSoloIfGone();
    // CONC-9: keep the mirror leader valid the moment a cell leaves.
    reconcileMirrorLeader();
}

// Memory governor (hard cap): when enabled and live cells exceed the cap,
// auto-park the excess (oldest-launched first; `activeCells` is insertion-ordered).
// Park-only by design, so it can never flap — the user restores from the tray.
// Called after a batch launch and when settings change.
export function enforceMemGovernor(): void {
    const s = getSettings();
    if (!s.memGovernorEnabled) return;
    const max = Math.max(1, s.memMaxAwakeCells);
    const overBy = activeCells.size - max;
    if (overBy <= 0) return;
    const detail = `Awake-cell cap of ${max} reached (${activeCells.size} running)`;
    for (const slot of [...activeCells.keys()].slice(0, overBy)) parkCell(slot, 'governor-cap', detail);
    layoutAllCells();
    _pushGridState();
    pushParkedTray();
}
