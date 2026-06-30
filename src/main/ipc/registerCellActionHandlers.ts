/**
 * IPC handler registration for per-cell + bulk cell ACTIONS that operate on
 * already-live cells — audio mute, navigation, inline rename, manual park,
 * body visibility, and stop-loading. None of these create or tear down a native
 * view, so none need the launch machinery (mainWindow / claimSlot / launchCell /
 * verifyProxy) that keeps the launch + lifecycle handlers in index.ts.
 *
 * Moved here from index.ts:
 *   CELL_SET_MUTED, CELLS_MUTE_ALL, CELLS_UNMUTE_ALL
 *   CELL_NAVIGATE_BACK, CELL_NAVIGATE_FORWARD, CELL_LOAD_URL
 *   CELL_SET_LABEL, CELL_PARK, CELL_SET_BODY_VISIBLE, CELLS_STOP_ALL
 *
 * No injection needed — pushGridState (gridStateBuilder) + parkCell
 * (cellLifecycle) are importable, and the rest are cellRegistry / gridState /
 * gridLayout / rendererPush / shared exports.
 */

import {ipcMain} from 'electron';
import {IPC} from '../../shared/ipc';
import {activeCells, placeholderCells, errorHiddenSlots} from '../cellRegistry';
import {soloedSlot} from '../gridState';
import {getSoloViewBounds, getCellViewBounds} from '../gridLayout';
import {pushGridState} from '../gridStateBuilder';
import {pushParkedTray} from '../rendererPush';
import {labelBySlot, parkCell} from '../cellLifecycle';
import {sanitizeWebUrl} from '../../shared/urlSafety';
import {log} from '../log';
import type {
    CellNavArgs,
    CellLoadUrlArgs,
    SetBodyVisibleArgs,
    CellSetMutedArgs,
    CellSetLabelArgs,
} from '../../shared/types';

export function registerCellActionHandlers(): void {
    // ── Audio mute ────────────────────────────────────────────────────────
    ipcMain.handle(IPC.CELL_SET_MUTED, (_e, args: CellSetMutedArgs): void => {
        const cell = activeCells.get(args.slotIndex);
        if (!cell) return;
        cell.view.webContents.setAudioMuted(args.muted);
        cell.muted = args.muted;
        pushGridState();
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

    // ── Navigation ────────────────────────────────────────────────────────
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

    // ── Inline rename ─────────────────────────────────────────────────────
    // Set (or, when blank, clear) the per-slot label override.
    ipcMain.handle(IPC.CELL_SET_LABEL, (_e, args: CellSetLabelArgs): void => {
        if (!activeCells.has(args.slotIndex) && !placeholderCells.has(args.slotIndex)) return;
        const label = args.label.trim();
        if (label) labelBySlot.set(args.slotIndex, label);
        else labelBySlot.delete(args.slotIndex);
        pushGridState();
    });

    // ── Manual park ───────────────────────────────────────────────────────
    // Manually park a live cell (the header park control) — suspend it to ~0
    // memory; it reappears in the parked tray and can be restored. Reuses the
    // governor's path.
    ipcMain.handle(IPC.CELL_PARK, (_e: unknown, slotIndex: number): void => {
        if (!activeCells.has(slotIndex)) return;
        parkCell(slotIndex, 'manual');
        pushGridState();
        pushParkedTray();
    });

    // ── Body visibility ───────────────────────────────────────────────────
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

    // ── Stop loading ──────────────────────────────────────────────────────
    // Stop loading on every cell that is still in-flight (the Reload-all button
    // turns into a cancel/X while any cell is loading). webContents.stop() ends
    // the load, which settles the cell out of the 'loading' status.
    ipcMain.handle(IPC.CELLS_STOP_ALL, (): void => {
        for (const cell of activeCells.values()) {
            const wc = cell.view.webContents;
            if (wc.isLoading()) wc.stop();
        }
    });
}
