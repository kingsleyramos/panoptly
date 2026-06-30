/**
 * IPC handler registration for emulation mode, viewport, and location.
 *
 * Moved here from index.ts:
 *   SET_EMULATION_MODE, SET_VIEWPORT_WIDTH, SET_LOCATION
 *   SET_CELL_OVERRIDE, SET_CELL_LOCATION
 *
 * SET_CELL_OVERRIDE and SET_CELL_LOCATION call pushGridState (still in
 * index.ts).  Injected via registerEmulationPushGridState.
 */

import {ipcMain} from 'electron';
import {IPC} from '../../shared/ipc';
import {
    emulationMode, viewportWidth, locationId,
    setEmulationMode, setViewportWidth, setLocationId,
    cellOverrides, cellLocationOverride,
    effectiveDevice, emulationUserAgent,
    syncCellEmulation, applyEmulationToAll, applyCellIdentity,
} from '../cellEmulation';
import {activeCells} from '../cellRegistry';
import {soloedSlot} from '../gridState';
import {getSoloViewBounds, getCellViewBounds} from '../gridLayout';
import {safeSend} from '../rendererPush';
import {findLocation} from '../../shared/locations';
import {clampViewportWidth} from '../../shared/emulation';
import type {
    SetEmulationModeArgs, EmulationModeStatePayload,
    SetViewportWidthArgs, ViewportStatePayload,
    SetLocationArgs, LocationStatePayload,
    CellSetLocationArgs,
    CellOverridePatch,
} from '../../shared/types';

// ── Dependency injection ──────────────────────────────────────────────────

let _pushGridState: () => void = () => {};

/** Register the pushGridState callback (still in index.ts).
 *  Call before registerEmulationHandlers: `registerEmulationPushGridState(() => pushGridState())`. */
export function registerEmulationPushGridState(fn: () => void): void {
    _pushGridState = fn;
}

// ── Handler registration ──────────────────────────────────────────────────

export function registerEmulationHandlers(): void {
    ipcMain.handle(
        IPC.SET_EMULATION_MODE,
        (_e, args: SetEmulationModeArgs): void => {
            setEmulationMode(args.mode);
            applyEmulationToAll();
            safeSend(IPC.EMULATION_MODE_STATE, {
                mode: emulationMode,
            } as EmulationModeStatePayload);
        },
    );

    ipcMain.handle(
        IPC.SET_VIEWPORT_WIDTH,
        (_e, args: SetViewportWidthArgs): void => {
            setViewportWidth(clampViewportWidth(args.width));
            applyEmulationToAll();
            safeSend(IPC.VIEWPORT_STATE, {
                width: viewportWidth,
            } as ViewportStatePayload);
        },
    );

    ipcMain.handle(IPC.SET_LOCATION, (_e, args: SetLocationArgs): void => {
        // Only accept ids we know; anything else clears the override.
        setLocationId(findLocation(args.locationId) ? args.locationId : null);
        // Geo spoof applies to live cells immediately; Accept-Language takes effect
        // on each cell's next request/reload (the header handler reads it live).
        for (const cell of activeCells.values()) {
            void applyCellIdentity(cell.view.webContents, cell.slotIndex);
        }
        safeSend(IPC.LOCATION_STATE, {
            locationId,
        } as LocationStatePayload);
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
        _pushGridState(); // reflect the override's ◆ marker in the inspector
    });

    // M-13: set (or clear) a cell's per-cell location override. null/unknown ⇒ reset to
    // AUTO (match its proxy) / inherit the global override.
    ipcMain.handle(IPC.SET_CELL_LOCATION, (_e, a: CellSetLocationArgs): void => {
        if (a.locationId && findLocation(a.locationId)) cellLocationOverride.set(a.slotIndex, a.locationId);
        else cellLocationOverride.delete(a.slotIndex);
        const cell = activeCells.get(a.slotIndex);
        if (cell && !cell.view.webContents.isDestroyed()) applyCellIdentity(cell.view.webContents, a.slotIndex);
        _pushGridState();
    });
}
